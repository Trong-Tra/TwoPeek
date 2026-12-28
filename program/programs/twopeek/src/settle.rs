//! Closing a batch: settle it, claim from it, or carry sealed orders on.
use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::SysvarId;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::clearing::{self, Side};
use crate::error::TwoPeekError;
use crate::order::fork_survives;
use crate::route::routable;
use crate::state::*;

#[derive(Accounts)]
pub struct Settle<'info> {
    /// Anyone. Gets what is left of the forfeited bonds after the even split.
    #[account(mut)]
    pub settler: Signer<'info>,
    pub market: Box<Account<'info, Market>>,
    #[account(mut, has_one = market)]
    pub batch: Box<Account<'info, Batch>>,
    /// CHECK: the SlotHashes sysvar, read raw.
    #[account(address = SlotHashes::id())]
    pub slot_hashes: UncheckedAccount<'info>,
}

pub fn settle(ctx: Context<Settle>) -> Result<()> {
    let slot = Clock::get()?.slot;
    let market = &ctx.accounts.market;
    let batch = &mut ctx.accounts.batch;
    let w = market.schedule().window(batch.id).ok_or(TwoPeekError::NoSuchBatch)?;
    require!(batch.state == BATCH_OPEN, TwoPeekError::BatchClosed);
    require!(slot >= w.reveal_end, TwoPeekError::NotDone);
    require!(slot < w.reveal_end + SETTLE_WITHIN, TwoPeekError::Expired);

    if !fork_survives(market, batch.id, &ctx.accounts.slot_hashes)? {
        batch.state = BATCH_ROLLED;
        return Ok(());
    }

    let orders: Vec<clearing::Order> = batch
        .orders
        .iter()
        .map(|o| clearing::Order { side: if o.side == SIDE_BUY { Side::Buy } else { Side::Sell }, size: o.size, limit: o.limit })
        .collect();
    batch.long_side = NO_SIDE;
    if let Some(c) = clearing::clear(&orders) {
        batch.price = c.price;
        batch.volume = c.volume;
        for (o, f) in batch.orders.iter_mut().zip(c.fills) {
            o.fill = f;
        }
        let (d, s) = (clearing::demand_at(&orders, c.price), clearing::supply_at(&orders, c.price));
        if d != s {
            batch.long_side = if d > s { SIDE_BUY } else { SIDE_SELL };
        }
    } else if !orders.is_empty() && orders.iter().all(|o| o.side == orders[0].side) {
        // Only buyers, or only sellers: nothing to match, all of it can route.
        batch.long_side = if orders[0].side == Side::Buy { SIDE_BUY } else { SIDE_SELL };
    }
    let b: &Batch = batch;
    if b.orders.iter().any(|o| routable(b, o)) {
        batch.route_by = slot + ROUTE_WITHIN;
    }

    // Orders that never opened lose their bond to the orders that did.
    let revealed = batch.orders.len() as u64;
    let forfeits = (batch.commits as u64 - revealed) * market.bond;
    batch.bond_share = if revealed > 0 { forfeits / revealed } else { 0 };
    let tip = forfeits - batch.bond_share * revealed;
    if tip > 0 {
        **batch.to_account_info().try_borrow_mut_lamports()? -= tip;
        **ctx.accounts.settler.to_account_info().try_borrow_mut_lamports()? += tip;
    }
    batch.state = BATCH_SETTLED;
    Ok(())
}

#[derive(Accounts)]
pub struct Claim<'info> {
    pub market: Box<Account<'info, Market>>,
    #[account(mut, has_one = market, seeds = [b"batch", market.key().as_ref(), &commitment.batch.to_le_bytes()], bump = batch.bump)]
    pub batch: Box<Account<'info, Batch>>,
    /// Anyone can claim for you: tokens go to your own wallet, bond and rent
    /// back to whoever put them up.
    #[account(mut, has_one = market, has_one = owner, has_one = payer, close = payer)]
    pub commitment: Box<Account<'info, Commitment>>,
    /// CHECK: the commitment's owner, checked by has_one.
    pub owner: UncheckedAccount<'info>,
    /// CHECK: who put up the bond and rent, checked by has_one; gets them back.
    #[account(mut)]
    pub payer: UncheckedAccount<'info>,
    /// The owner's own token accounts: nowhere else can a claim pay.
    #[account(mut, token::mint = market.base_mint, token::authority = owner)]
    pub owner_base: Box<Account<'info, TokenAccount>>,
    #[account(mut, token::mint = market.quote_mint, token::authority = owner)]
    pub owner_quote: Box<Account<'info, TokenAccount>>,
    #[account(mut, seeds = [b"escrow", market.key().as_ref(), market.base_mint.as_ref()], bump)]
    pub base_escrow: Box<Account<'info, TokenAccount>>,
    #[account(mut, seeds = [b"escrow", market.key().as_ref(), market.quote_mint.as_ref()], bump)]
    pub quote_escrow: Box<Account<'info, TokenAccount>>,
    pub token_program: Program<'info, Token>,
}

fn pay_out<'info>(a: &Claim<'info>, from: &Account<'info, TokenAccount>, to: &Account<'info, TokenAccount>, amount: u64) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    let m = &a.market;
    let sched = m.schedule_seed();
    let seeds: &[&[u8]] = &[b"market", m.base_mint.as_ref(), m.quote_mint.as_ref(), m.pool.as_ref(), &sched, &[m.bump]];
    token::transfer(
        CpiContext::new_with_signer(
            a.token_program.key(),
            Transfer { from: from.to_account_info(), to: to.to_account_info(), authority: m.to_account_info() },
            &[seeds],
        ),
        amount,
    )
}

fn move_lamports(from: &AccountInfo, to: &AccountInfo, amount: u64) -> Result<()> {
    **from.try_borrow_mut_lamports()? -= amount;
    **to.try_borrow_mut_lamports()? += amount;
    Ok(())
}

pub fn claim(ctx: Context<Claim>) -> Result<()> {
    let slot = Clock::get()?.slot;
    let a = &ctx.accounts;
    let m = &a.market;
    let b = &a.batch;
    let c = &a.commitment;
    let w = m.schedule().window(b.id).ok_or(TwoPeekError::NoSuchBatch)?;
    let expired = b.state == BATCH_OPEN && slot >= w.reveal_end + SETTLE_WITHIN;
    let undone = b.state != BATCH_OPEN || expired;
    require!(undone, TwoPeekError::NotDone);
    let settled = b.state == BATCH_SETTLED;
    // An order that may still be routed through Orca waits for that step.
    if c.state == REVEALED && settled && b.route_by != 0 && slot < b.route_by {
        require!(!routable(b, &b.orders[c.index as usize]), TwoPeekError::NotDone);
    }

    if c.state == SEALED {
        // Settled: the bond was forfeit and is already shared out. Rolled or
        // expired: nobody's fault, so it comes back.
        if !settled {
            move_lamports(&b.to_account_info(), &a.payer.to_account_info(), m.bond)?;
        }
        return Ok(());
    }

    let o = b.orders[c.index as usize];
    let lot = m.base_lot;
    // Filled only if the batch settled; otherwise everything locked comes back.
    let fill = if settled { o.fill } else { 0 };
    let (r_base, r_quote) = if settled { (o.routed_base, o.routed_quote) } else { (0, 0) };
    if o.side == SIDE_BUY {
        let locked = o.size * o.limit;
        let paid = fill * b.price + r_quote;
        pay_out(a, &a.quote_escrow, &a.owner_quote, locked - paid)?;
        pay_out(a, &a.base_escrow, &a.owner_base, fill * lot + r_base)?;
    } else {
        pay_out(a, &a.base_escrow, &a.owner_base, (o.size - fill) * lot - r_base)?;
        pay_out(a, &a.quote_escrow, &a.owner_quote, fill * b.price + r_quote)?;
    }
    if settled && b.bond_share > 0 {
        move_lamports(&b.to_account_info(), &a.payer.to_account_info(), b.bond_share)?;
    }
    Ok(())
}

#[derive(Accounts)]
#[instruction(to_batch: u64)]
pub struct Carry<'info> {
    /// The owner or their trading key.
    #[account(mut)]
    pub signer: Signer<'info>,
    /// CHECK: whose order this is; checked against the commitment.
    pub owner: UncheckedAccount<'info>,
    #[account(seeds = [b"trader", owner.key().as_ref()], bump = trader.bump, constraint = trader.may_act(&signer.key()) @ TwoPeekError::NotYours)]
    pub trader: Box<Account<'info, Trader>>,
    pub market: Box<Account<'info, Market>>,
    #[account(mut, has_one = market, seeds = [b"batch", market.key().as_ref(), &commitment.batch.to_le_bytes()], bump = from.bump)]
    pub from: Box<Account<'info, Batch>>,
    #[account(
        init_if_needed,
        payer = signer,
        space = 8 + Batch::INIT_SPACE,
        seeds = [b"batch", market.key().as_ref(), &to_batch.to_le_bytes()],
        bump
    )]
    pub to: Box<Account<'info, Batch>>,
    #[account(mut, has_one = market, has_one = owner)]
    pub commitment: Box<Account<'info, Commitment>>,
    pub system_program: Program<'info, System>,
}

/// Moves a sealed order out of a rolled batch into one whose reveal hasn't
/// started, bond and all. It stays sealed: nothing about it was ever opened.
pub fn carry(ctx: Context<Carry>, to_batch: u64) -> Result<()> {
    let slot = Clock::get()?.slot;
    let bump = ctx.bumps.to;
    let a = ctx.accounts;
    require!(a.commitment.state == SEALED, TwoPeekError::AlreadyOpen);
    require!(a.from.state == BATCH_ROLLED, TwoPeekError::NotRolled);
    require!(to_batch > a.from.id, TwoPeekError::NotLater);
    let w = a.market.schedule().window(to_batch).ok_or(TwoPeekError::NoSuchBatch)?;
    require!(slot < w.commit_end, TwoPeekError::NotLater);
    if a.to.market == Pubkey::default() {
        a.to.market = a.market.key();
        a.to.id = to_batch;
        a.to.bump = bump;
    }
    require!(a.to.state == BATCH_OPEN, TwoPeekError::BatchClosed);
    require!((a.to.commits as usize) < MAX_ORDERS, TwoPeekError::BatchFull);
    a.from.commits -= 1;
    a.to.commits += 1;
    move_lamports(&a.from.to_account_info(), &a.to.to_account_info(), a.market.bond)?;
    a.commitment.batch = to_batch;
    Ok(())
}
