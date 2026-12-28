//! Markets: create a pair and its two escrow accounts.
use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use crate::error::TwoPeekError;
use crate::schedule::Schedule;
use crate::route::pool_mints;
use crate::state::{Market, WHIRLPOOL_PROGRAM};

#[derive(Accounts)]
pub struct InitMarket<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub base_mint: Account<'info, Mint>,
    pub quote_mint: Account<'info, Mint>,
    /// CHECK: must be an Orca Whirlpool for these two mints; checked in init_market.
    #[account(owner = WHIRLPOOL_PROGRAM)]
    pub pool: UncheckedAccount<'info>,
    #[account(
        init,
        payer = payer,
        space = 8 + Market::INIT_SPACE,
        seeds = [b"market", base_mint.key().as_ref(), quote_mint.key().as_ref(), pool.key().as_ref()],
        bump
    )]
    pub market: Account<'info, Market>,
    /// Holds base tokens of revealed orders until they are claimed.
    #[account(
        init,
        payer = payer,
        seeds = [b"escrow", market.key().as_ref(), base_mint.key().as_ref()],
        bump,
        token::mint = base_mint,
        token::authority = market
    )]
    pub base_escrow: Account<'info, TokenAccount>,
    #[account(
        init,
        payer = payer,
        seeds = [b"escrow", market.key().as_ref(), quote_mint.key().as_ref()],
        bump,
        token::mint = quote_mint,
        token::authority = market
    )]
    pub quote_escrow: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn init_market(ctx: Context<InitMarket>, base_lot: u64, leader_span: u64, per_leader: u64, reveal_len: u64, bond: u64) -> Result<()> {
    require_keys_neq!(ctx.accounts.base_mint.key(), ctx.accounts.quote_mint.key(), TwoPeekError::SameMint);
    require!(Schedule { leader_span, per_leader, reveal_len }.is_valid(), TwoPeekError::BadSchedule);
    require!(base_lot > 0, TwoPeekError::BadLot);
    let (mint_a, mint_b) = pool_mints(&ctx.accounts.pool.try_borrow_data()?)?;
    let (base, quote) = (ctx.accounts.base_mint.key(), ctx.accounts.quote_mint.key());
    let base_is_a = mint_a == base && mint_b == quote;
    require!(base_is_a || (mint_a == quote && mint_b == base), TwoPeekError::WrongPool);
    ctx.accounts.market.set_inner(Market {
        base_mint: ctx.accounts.base_mint.key(),
        quote_mint: ctx.accounts.quote_mint.key(),
        base_lot,
        leader_span,
        per_leader,
        reveal_len,
        bond,
        pool: ctx.accounts.pool.key(),
        base_is_a,
        bump: ctx.bumps.market,
    });
    Ok(())
}
