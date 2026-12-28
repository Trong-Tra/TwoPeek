//! Your trading key: set once with your wallet, then it seals and opens your
//! orders without a wallet prompt for each.
use anchor_lang::prelude::*;

use crate::state::Trader;

#[derive(Accounts)]
pub struct SetKey<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(
        init_if_needed,
        payer = owner,
        space = 8 + Trader::INIT_SPACE,
        seeds = [b"trader", owner.key().as_ref()],
        bump
    )]
    pub trader: Account<'info, Trader>,
    pub system_program: Program<'info, System>,
}

/// Sets, replaces or (with the default key) removes your trading key. Only
/// your wallet can. Tokens move only on the approvals you give this account.
pub fn set_key(ctx: Context<SetKey>, key: Pubkey) -> Result<()> {
    let t = &mut ctx.accounts.trader;
    t.owner = ctx.accounts.owner.key();
    t.key = key;
    t.bump = ctx.bumps.trader;
    Ok(())
}
