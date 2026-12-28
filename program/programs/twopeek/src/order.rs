//! Sealing and opening orders.
use anchor_lang::prelude::*;
use anchor_lang::solana_program::program_option::COption;
use anchor_lang::solana_program::sysvar::SysvarId;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::error::TwoPeekError;
use crate::state::*;

/// What the hash covers: `sha256(owner ‖ market ‖ side ‖ size LE ‖ limit LE ‖ salt)`.
pub fn order_hash(owner: &Pubkey, market: &Pubkey, side: u8, size: u64, limit: u64, salt: &[u8; 32]) -> [u8; 32] {
    solana_sha256_hasher::hashv(&[owner.as_ref(), market.as_ref(), &[side], &size.to_le_bytes(), &limit.to_le_bytes(), salt]).to_bytes()
}

/// Whether `slot` is on this fork, from the SlotHashes sysvar's raw data:
/// a u64 count, then (slot u64, hash [u8; 32]) entries, newest first.
pub fn produced(slot_hashes: &[u8], slot: u64) -> bool {
    let n = slot_hashes.get(..8).map(|b| u64::from_le_bytes(b.try_into().unwrap())).unwrap_or(0) as usize;
    let at = |i: usize| u64::from_le_bytes(slot_hashes[8 + i * 40..16 + i * 40].try_into().unwrap());
    if slot_hashes.len() < 8 + n * 40 {
        return false;
    }
    let (mut lo, mut hi) = (0usize, n);
    while lo < hi {
        let mid = (lo + hi) / 2;
        let s = at(mid);
        if s == slot {
            return true;
        }
        if s > slot {
            lo = mid + 1;
        } else {
            hi = mid;
        }
    }
    false
}

pub fn fork_survives(market: &Market, batch_id: u64, slot_hashes: &AccountInfo) -> Result<bool> {
    let s = market.schedule();
    let w = s.window(batch_id).ok_or(TwoPeekError::NoSuchBatch)?;
    let data = slot_hashes.try_borrow_data()?;
    Ok(w.both_turns_survive(&s, |slot| produced(&data, slot)))
}

#[derive(Accounts)]
#[instruction(batch_id: u64, hash: [u8; 32])]
pub struct Commit<'info> {
    /// The owner or their trading key; pays the bond and the rent, and gets both back.
    #[account(mut)]
    pub signer: Signer<'info>,
    /// CHECK: whose order this is; `trader` ties the signer to them.
    pub owner: UncheckedAccount<'info>,
    /// What the owner holds is checked when the order opens, not now: now
    /// nobody, the program included, knows the side or the size.
    #[account(seeds = [b"trader", owner.key().as_ref()], bump = trader.bump, constraint = trader.may_act(&signer.key()) @ TwoPeekError::NotYours)]
    pub trader: Account<'info, Trader>,
    pub market: Account<'info, Market>,
    #[account(
        init_if_needed,
        payer = signer,
        space = 8 + Batch::INIT_SPACE,
        seeds = [b"batch", market.key().as_ref(), &batch_id.to_le_bytes()],
        bump
    )]
    pub batch: Account<'info, Batch>,
    #[account(
        init,
        payer = signer,
        space = 8 + Commitment::INIT_SPACE,
        seeds = [b"commit", market.key().as_ref(), owner.key().as_ref(), hash.as_ref()],
        bump
    )]
    pub commitment: Account<'info, Commitment>,
    pub system_program: Program<'info, System>,
}

pub fn commit(ctx: Context<Commit>, batch_id: u64, hash: [u8; 32]) -> Result<()> {
    let slot = Clock::get()?.slot;
    let market = &ctx.accounts.market;
    let w = market.schedule().window(batch_id).ok_or(TwoPeekError::NoSuchBatch)?;
    require!(w.in_commit(slot), TwoPeekError::NotCommitting);
    let batch = &mut ctx.accounts.batch;
    if batch.market == Pubkey::default() {
        batch.market = market.key();
        batch.id = batch_id;
        batch.bump = ctx.bumps.batch;
    }
    require!(batch.state == BATCH_OPEN, TwoPeekError::BatchClosed);
    require!((batch.commits as usize) < MAX_ORDERS, TwoPeekError::BatchFull);
    batch.commits += 1;
    anchor_lang::system_program::transfer(
        CpiContext::new(
            ctx.accounts.system_program.key(),
            anchor_lang::system_program::Transfer { from: ctx.accounts.signer.to_account_info(), to: batch.to_account_info() },
        ),
        market.bond,
    )?;
    ctx.accounts.commitment.set_inner(Commitment {
        market: market.key(),
        owner: ctx.accounts.owner.key(),
        payer: ctx.accounts.signer.key(),
        batch: batch_id,
        hash,
        slot,
        state: SEALED,
        index: 0,
        bump: ctx.bumps.commitment,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct Reveal<'info> {
    pub signer: Signer<'info>,
    /// CHECK: whose order this is; checked against the commitment.
    pub owner: UncheckedAccount<'info>,
    #[account(seeds = [b"trader", owner.key().as_ref()], bump = trader.bump, constraint = trader.may_act(&signer.key()) @ TwoPeekError::NotYours)]
    pub trader: Box<Account<'info, Trader>>,
    pub market: Box<Account<'info, Market>>,
    /// The owner's own token accounts: the order's funds come from here.
    #[account(mut, token::mint = market.base_mint, token::authority = owner)]
    pub owner_base: Box<Account<'info, TokenAccount>>,
    #[account(mut, token::mint = market.quote_mint, token::authority = owner)]
    pub owner_quote: Box<Account<'info, TokenAccount>>,
    #[account(mut, seeds = [b"escrow", market.key().as_ref(), market.base_mint.as_ref()], bump)]
    pub base_escrow: Box<Account<'info, TokenAccount>>,
    #[account(mut, seeds = [b"escrow", market.key().as_ref(), market.quote_mint.as_ref()], bump)]
    pub quote_escrow: Box<Account<'info, TokenAccount>>,
    #[account(mut, seeds = [b"batch", market.key().as_ref(), &commitment.batch.to_le_bytes()], bump = batch.bump)]
    pub batch: Box<Account<'info, Batch>>,
    #[account(mut, has_one = owner, has_one = market, has_one = payer)]
    pub commitment: Box<Account<'info, Commitment>>,
    /// CHECK: who put up the bond, checked by has_one; gets it back now.
    #[account(mut)]
    pub payer: UncheckedAccount<'info>,
    /// CHECK: the SlotHashes sysvar, read raw (too big to deserialize whole).
    #[account(address = SlotHashes::id())]
    pub slot_hashes: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
}

pub fn reveal(ctx: Context<Reveal>, side: u8, size: u64, limit: u64, salt: [u8; 32]) -> Result<()> {
    let slot = Clock::get()?.slot;
    let a = &ctx.accounts;
    let market = &a.market;
    let c = &a.commitment;
    require!(c.state == SEALED, TwoPeekError::AlreadyOpen);
    let w = market.schedule().window(c.batch).ok_or(TwoPeekError::NoSuchBatch)?;
    require!(w.in_reveal(slot), TwoPeekError::NotRevealing);
    require!(a.batch.state == BATCH_OPEN, TwoPeekError::BatchClosed);
    require!(fork_survives(market, c.batch, &a.slot_hashes)?, TwoPeekError::BatchRolls);
    require!(side == SIDE_BUY || side == SIDE_SELL, TwoPeekError::BadOrder);
    require!(size > 0 && limit > 0, TwoPeekError::BadOrder);
    require!(order_hash(&a.owner.key(), &market.key(), side, size, limit, &salt) == c.hash, TwoPeekError::HashMismatch);
    require!(a.batch.orders.len() < MAX_ORDERS, TwoPeekError::BatchFull);

    // Lock what the order could spend, from the owner's wallet on their
    // approval: a buy its size at its limit, a sell its size.
    let (from, to, amount) = if side == SIDE_BUY {
        (&a.owner_quote, &a.quote_escrow, size.checked_mul(limit).ok_or(TwoPeekError::Overflow)?)
    } else {
        (&a.owner_base, &a.base_escrow, size.checked_mul(market.base_lot).ok_or(TwoPeekError::Overflow)?)
    };
    let approved = if from.delegate == COption::Some(a.trader.key()) { from.delegated_amount } else { 0 };
    require!(from.amount >= amount && approved >= amount, TwoPeekError::NotEnough);
    let okey = a.owner.key();
    let seeds: &[&[u8]] = &[b"trader", okey.as_ref(), &[a.trader.bump]];
    token::transfer(
        CpiContext::new_with_signer(
            a.token_program.key(),
            Transfer { from: from.to_account_info(), to: to.to_account_info(), authority: a.trader.to_account_info() },
            &[seeds],
        ),
        amount,
    )?;

    // The bond comes back now the order is open.
    let bond = market.bond;
    let batch_info = a.batch.to_account_info();
    **batch_info.try_borrow_mut_lamports()? -= bond;
    **a.payer.to_account_info().try_borrow_mut_lamports()? += bond;

    let batch = &mut ctx.accounts.batch;
    let index = batch.orders.len() as u8;
    batch.orders.push(BatchOrder { side, size, limit, fill: 0, routed_base: 0, routed_quote: 0 });
    let c = &mut ctx.accounts.commitment;
    c.state = REVEALED;
    c.index = index;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Pinned in lib/seal.test.ts too, so the app hashes exactly as the program does.
    #[test]
    fn order_hash_is_pinned() {
        let owner = Pubkey::new_from_array([1; 32]);
        let market = Pubkey::new_from_array([2; 32]);
        let h = order_hash(&owner, &market, 0, 150, 1_420_000, &[7; 32]);
        let hex: String = h.iter().map(|b| format!("{b:02x}")).collect();
        assert_eq!(hex, "a8d53aadfa8b8afc1703b4aa95dc95fbfa4ae2c6aad16f09a715ab44a11e0981");
    }

    #[test]
    fn produced_reads_slot_hashes() {
        let mut data = 3u64.to_le_bytes().to_vec();
        for s in [12u64, 10, 7] {
            data.extend_from_slice(&s.to_le_bytes());
            data.extend_from_slice(&[0; 32]);
        }
        assert!(produced(&data, 12) && produced(&data, 10) && produced(&data, 7));
        assert!(!produced(&data, 11) && !produced(&data, 13) && !produced(&data, 1));
        assert!(!produced(&[], 5));
    }
}
