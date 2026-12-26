//! Markets and vaults: create a pair, open your vault, move tokens in and out.
use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

use crate::error::TwoPeekError;
use crate::schedule::Schedule;
use crate::route::pool_mints;
use crate::state::{Market, Vault, WHIRLPOOL_PROGRAM};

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

#[derive(Accounts)]
pub struct OpenVault<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(has_one = base_mint, has_one = quote_mint)]
    pub market: Account<'info, Market>,
    pub base_mint: Account<'info, Mint>,
    pub quote_mint: Account<'info, Mint>,
    #[account(
        init,
        payer = owner,
        space = 8 + Vault::INIT_SPACE,
        seeds = [b"vault", market.key().as_ref(), owner.key().as_ref()],
        bump
    )]
    pub vault: Account<'info, Vault>,
    #[account(
        init,
        payer = owner,
        seeds = [b"vault_token", vault.key().as_ref(), base_mint.key().as_ref()],
        bump,
        token::mint = base_mint,
        token::authority = vault
    )]
    pub vault_base: Account<'info, TokenAccount>,
    #[account(
        init,
        payer = owner,
        seeds = [b"vault_token", vault.key().as_ref(), quote_mint.key().as_ref()],
        bump,
        token::mint = quote_mint,
        token::authority = vault
    )]
    pub vault_quote: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn open_vault(ctx: Context<OpenVault>) -> Result<()> {
    ctx.accounts.vault.set_inner(Vault { market: ctx.accounts.market.key(), owner: ctx.accounts.owner.key(), bump: ctx.bumps.vault });
    Ok(())
}

/// Moving tokens between your wallet and your vault, one mint at a time.
#[derive(Accounts)]
pub struct Move<'info> {
    pub owner: Signer<'info>,
    pub market: Account<'info, Market>,
    #[account(
        seeds = [b"vault", market.key().as_ref(), owner.key().as_ref()],
        bump = vault.bump,
        has_one = owner,
        has_one = market
    )]
    pub vault: Account<'info, Vault>,
    #[account(constraint = mint.key() == market.base_mint || mint.key() == market.quote_mint @ TwoPeekError::WrongMint)]
    pub mint: Account<'info, Mint>,
    #[account(mut, seeds = [b"vault_token", vault.key().as_ref(), mint.key().as_ref()], bump)]
    pub vault_token: Account<'info, TokenAccount>,
    /// Your own token account: withdrawals can go nowhere else.
    #[account(mut, token::mint = mint, token::authority = owner)]
    pub owner_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

pub fn deposit(ctx: Context<Move>, amount: u64) -> Result<()> {
    let a = &ctx.accounts;
    token::transfer(
        CpiContext::new(
            a.token_program.key(),
            Transfer { from: a.owner_token.to_account_info(), to: a.vault_token.to_account_info(), authority: a.owner.to_account_info() },
        ),
        amount,
    )
}

pub fn withdraw(ctx: Context<Move>, amount: u64) -> Result<()> {
    let a = &ctx.accounts;
    let market = a.market.key();
    let owner = a.owner.key();
    let seeds: &[&[u8]] = &[b"vault", market.as_ref(), owner.as_ref(), &[a.vault.bump]];
    token::transfer(
        CpiContext::new_with_signer(
            a.token_program.key(),
            Transfer { from: a.vault_token.to_account_info(), to: a.owner_token.to_account_info(), authority: a.vault.to_account_info() },
            &[seeds],
        ),
        amount,
    )
}
