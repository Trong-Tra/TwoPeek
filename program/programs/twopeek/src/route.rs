//! The second step after settle: the part of a batch no one inside it could
//! fill is swapped through the market's Orca Whirlpool, once, at one Orca
//! price shared by every order that takes part. Matched orders keep the batch
//! price; routed lots carry their own price, and the receipt shows both.
use anchor_lang::prelude::*;
use anchor_lang::solana_program::instruction::{AccountMeta, Instruction};
use anchor_lang::solana_program::program::invoke_signed;
use anchor_spl::token::{Token, TokenAccount};

use crate::error::TwoPeekError;
use crate::quote::{tolerated, Pool};
use crate::state::*;

const MIN_SQRT_PRICE: u128 = 4_295_048_016;
const MAX_SQRT_PRICE: u128 = 79_226_673_515_401_279_992_447_579_055;
const SWAP_V2: [u8; 8] = [43, 4, 237, 11, 26, 201, 30, 98];
const MEMO_PROGRAM: Pubkey = anchor_lang::pubkey!("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

/// A Whirlpool's two mints, from its raw account data.
pub fn pool_mints(data: &[u8]) -> Result<(Pubkey, Pubkey)> {
    require!(data.len() >= 245, TwoPeekError::WrongPool);
    let a = Pubkey::try_from(&data[101..133]).unwrap();
    let b = Pubkey::try_from(&data[181..213]).unwrap();
    Ok((a, b))
}

fn isqrt(n: u128) -> u128 {
    if n < 2 {
        return n;
    }
    let mut x = 1u128 << ((128 - n.leading_zeros()).div_ceil(2));
    loop {
        let y = (x + n / x) / 2;
        if y >= x {
            return x;
        }
        x = y;
    }
}

/// √(num / den) as Orca's Q64.64 sqrt price, clamped to Orca's range.
pub fn sqrt_price_x64(num: u128, den: u128) -> u128 {
    // q = num/den in Q64.64, saturating if it can't fit.
    let q = if num >> 64 == 0 { (num << 64) / den } else { (num / den).saturating_mul(1 << 64) };
    // √(q · 2^64): shift q up as far as fits (an even amount), root, shift the rest back.
    let k = (q.leading_zeros().min(64)) & !1;
    let s = isqrt(q << k) << ((64 - k) / 2);
    s.clamp(MIN_SQRT_PRICE, MAX_SQRT_PRICE)
}

/// Whether an order takes part in routing: on the side left unfilled, not
/// full, and (if the batch had a price) willing to trade at it.
pub fn routable(b: &Batch, o: &BatchOrder) -> bool {
    if b.long_side == NO_SIDE || o.side != b.long_side || o.fill >= o.size {
        return false;
    }
    b.price == 0 || if o.side == SIDE_BUY { o.limit >= b.price } else { o.limit <= b.price }
}

#[derive(Accounts)]
pub struct RouteLeftover<'info> {
    pub payer: Signer<'info>,
    #[account(has_one = pool)]
    pub market: Box<Account<'info, Market>>,
    #[account(mut, has_one = market)]
    pub batch: Box<Account<'info, Batch>>,
    #[account(mut, seeds = [b"escrow", market.key().as_ref(), market.base_mint.as_ref()], bump)]
    pub base_escrow: Box<Account<'info, TokenAccount>>,
    #[account(mut, seeds = [b"escrow", market.key().as_ref(), market.quote_mint.as_ref()], bump)]
    pub quote_escrow: Box<Account<'info, TokenAccount>>,
    /// CHECK: the market's own pool (has_one above); Orca checks the rest.
    #[account(mut)]
    pub pool: UncheckedAccount<'info>,
    /// CHECK: passed to Orca, which checks it.
    pub token_mint_a: UncheckedAccount<'info>,
    /// CHECK: passed to Orca, which checks it.
    pub token_mint_b: UncheckedAccount<'info>,
    /// CHECK: passed to Orca, which checks it.
    #[account(mut)]
    pub token_vault_a: UncheckedAccount<'info>,
    /// CHECK: passed to Orca, which checks it.
    #[account(mut)]
    pub token_vault_b: UncheckedAccount<'info>,
    /// CHECK: passed to Orca, which checks it.
    #[account(mut)]
    pub tick_array_0: UncheckedAccount<'info>,
    /// CHECK: passed to Orca, which checks it.
    #[account(mut)]
    pub tick_array_1: UncheckedAccount<'info>,
    /// CHECK: passed to Orca, which checks it.
    #[account(mut)]
    pub tick_array_2: UncheckedAccount<'info>,
    /// CHECK: passed to Orca, which checks it.
    #[account(mut)]
    pub oracle: UncheckedAccount<'info>,
    /// CHECK: the memo program, which swap_v2 takes.
    #[account(address = MEMO_PROGRAM)]
    pub memo_program: UncheckedAccount<'info>,
    /// CHECK: Orca Whirlpools.
    #[account(address = WHIRLPOOL_PROGRAM)]
    pub whirlpool_program: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
}

pub fn route_leftover(ctx: Context<RouteLeftover>) -> Result<()> {
    let slot = Clock::get()?.slot;
    let a = &ctx.accounts;
    let m = &a.market;
    let b = &a.batch;
    require!(b.state == BATCH_SETTLED && b.route_by != 0 && slot < b.route_by, TwoPeekError::NothingToRoute);
    let buy = b.long_side == SIDE_BUY;
    // The orders left over, most tolerant first: buyers paying most, sellers
    // asking least. Ties keep reveal order.
    let mut side: Vec<(usize, u64, u64)> = b.orders.iter().enumerate().filter(|(_, o)| routable(b, o)).map(|(i, o)| (i, o.size - o.fill, o.limit)).collect();
    require!(!side.is_empty(), TwoPeekError::NothingToRoute);
    side.sort_by(|x, y| if buy { y.2.cmp(&x.2) } else { x.2.cmp(&y.2) }.then(x.0.cmp(&y.0)));
    let lot = m.base_lot as u128;

    // Orca's price for them, fee and price impact included, worked out from
    // the pool: the largest group Orca can fill inside every member's
    // tolerance goes; the rest are left out and refunded at claim.
    let pool = Pool::read(&a.pool.try_borrow_data()?);
    let k = tolerated(pool, m.base_is_a, buy, lot, &side);
    if k == 0 {
        ctx.accounts.batch.route_by = 0;
        return Ok(());
    }
    let parts: Vec<(usize, u64)> = side[..k].iter().map(|x| (x.0, x.1)).collect();
    let units: u128 = parts.iter().map(|(_, u)| *u as u128).sum();
    // All of them at the strictest limit among them: what the group accepts.
    // Orca checks it, so nobody pays more (or gets less) than they allowed.
    let bound = u64::try_from(units * side[k - 1].2 as u128).map_err(|_| TwoPeekError::Overflow)?;
    // Buying base pays quote in; selling base pays base in. No price limit:
    // the threshold above is the one that counts.
    let a_to_b = if buy { !m.base_is_a } else { m.base_is_a };
    let sqrt_limit = if a_to_b { MIN_SQRT_PRICE } else { MAX_SQRT_PRICE };
    let base_amount = u64::try_from(units * lot).map_err(|_| TwoPeekError::Overflow)?;
    // Buy: exactly the missing base out, at most `bound` quote in.
    // Sell: exactly the base in, at least `bound` quote out.
    let (amount, threshold, specified_is_input) = (base_amount, bound, !buy);

    let (own_a, own_b) = if m.base_is_a { (&a.base_escrow, &a.quote_escrow) } else { (&a.quote_escrow, &a.base_escrow) };
    let mut data = SWAP_V2.to_vec();
    data.extend_from_slice(&amount.to_le_bytes());
    data.extend_from_slice(&threshold.to_le_bytes());
    data.extend_from_slice(&sqrt_limit.to_le_bytes());
    data.push(specified_is_input as u8);
    data.push(a_to_b as u8);
    data.push(0); // remaining_accounts_info: None
    let metas = vec![
        AccountMeta::new_readonly(a.token_program.key(), false),
        AccountMeta::new_readonly(a.token_program.key(), false),
        AccountMeta::new_readonly(MEMO_PROGRAM, false),
        AccountMeta::new_readonly(m.key(), true),
        AccountMeta::new(a.pool.key(), false),
        AccountMeta::new_readonly(a.token_mint_a.key(), false),
        AccountMeta::new_readonly(a.token_mint_b.key(), false),
        AccountMeta::new(own_a.key(), false),
        AccountMeta::new(a.token_vault_a.key(), false),
        AccountMeta::new(own_b.key(), false),
        AccountMeta::new(a.token_vault_b.key(), false),
        AccountMeta::new(a.tick_array_0.key(), false),
        AccountMeta::new(a.tick_array_1.key(), false),
        AccountMeta::new(a.tick_array_2.key(), false),
        AccountMeta::new(a.oracle.key(), false),
    ];
    let infos = vec![
        a.token_program.to_account_info(),
        a.token_program.to_account_info(),
        a.memo_program.to_account_info(),
        m.to_account_info(),
        a.pool.to_account_info(),
        a.token_mint_a.to_account_info(),
        a.token_mint_b.to_account_info(),
        own_a.to_account_info(),
        a.token_vault_a.to_account_info(),
        own_b.to_account_info(),
        a.token_vault_b.to_account_info(),
        a.tick_array_0.to_account_info(),
        a.tick_array_1.to_account_info(),
        a.tick_array_2.to_account_info(),
        a.oracle.to_account_info(),
        a.whirlpool_program.to_account_info(),
    ];
    let (base0, quote0) = (a.base_escrow.amount, a.quote_escrow.amount);
    let sched = m.schedule_seed();
    let seeds: &[&[u8]] = &[b"market", m.base_mint.as_ref(), m.quote_mint.as_ref(), m.pool.as_ref(), &sched, &[m.bump]];
    invoke_signed(&Instruction { program_id: WHIRLPOOL_PROGRAM, accounts: metas, data }, &infos, &[seeds])?;

    let a = ctx.accounts;
    a.base_escrow.reload()?;
    a.quote_escrow.reload()?;
    // got: what came back; spent: what went in. Both measured, not assumed.
    let (got, spent) = if buy {
        (a.base_escrow.amount - base0, quote0 - a.quote_escrow.amount)
    } else {
        (a.quote_escrow.amount - quote0, base0 - a.base_escrow.amount)
    };
    let b = &mut a.batch;
    for (i, u) in parts {
        let u = u as u128;
        // Each order's share: what it receives rounds down, what it gives
        // rounds up, so escrow never pays out more than the swap returned.
        let gets = (got as u128 * u / units) as u64;
        let gives = (spent as u128 * u).div_ceil(units) as u64;
        let o = &mut b.orders[i];
        let (base_atoms, quote_atoms) = if buy { (gets, gives) } else { (gives, gets) };
        // Price per lot paid (buy) or received (sell) must keep the order's limit.
        let ok = if buy {
            quote_atoms as u128 * lot <= base_atoms as u128 * o.limit as u128
        } else {
            quote_atoms as u128 * lot >= base_atoms as u128 * o.limit as u128
        };
        require!(ok, TwoPeekError::LimitBroken);
        o.routed_base = base_atoms;
        o.routed_quote = quote_atoms;
    }
    b.route_by = 0;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sqrt_prices_match_orca() {
        // Price 1 is 2^64 in Q64.64.
        assert_eq!(sqrt_price_x64(1, 1), 1 << 64);
        assert_eq!(sqrt_price_x64(4, 1), 2 << 64);
        assert_eq!(sqrt_price_x64(1, 4), 1 << 63);
        // tSOL/tUSDC with tUSDC as A: base atoms per quote atom = lot / limit.
        // 60 USDC per SOL is 600_000 quote atoms per 0.01-SOL lot (1e7 atoms).
        let s = sqrt_price_x64(10_000_000, 600_000) as f64 / 2f64.powi(64);
        assert!((s * s - 10_000_000.0 / 600_000.0).abs() < 1e-9);
        assert_eq!(sqrt_price_x64(u64::MAX as u128, 1), MAX_SQRT_PRICE);
        assert_eq!(sqrt_price_x64(1, u64::MAX as u128), MIN_SQRT_PRICE);
    }
}
