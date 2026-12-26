//! TwoPeek: sealed batch auctions across two Solana leaders.
//!
//! Orders go in as hashes (commit), open after the batch closes (reveal), and
//! all fill at one price (settle). Each batch's commit window spans two leader
//! turns, so no single leader sees or controls a whole batch.
use anchor_lang::prelude::*;

pub mod clearing;
pub mod error;
pub mod order;
pub mod route;
pub mod schedule;
pub mod settle;
pub mod state;
pub mod vault;

use order::*;
use route::*;
use settle::*;
use vault::*;

declare_id!("7Vr7KkVocxv8FWqLYSkr5HB8JDrdmmUNLFQKrZuxgvhA");

#[program]
pub mod twopeek {
    use super::*;

    /// Creates a pair and its two escrow accounts. The creator keeps no power over it.
    pub fn init_market(ctx: Context<InitMarket>, base_lot: u64, leader_span: u64, per_leader: u64, reveal_len: u64, bond: u64) -> Result<()> {
        vault::init_market(ctx, base_lot, leader_span, per_leader, reveal_len, bond)
    }

    /// Opens your vault in a market: a PDA and its own two token accounts.
    pub fn open_vault(ctx: Context<OpenVault>) -> Result<()> {
        vault::open_vault(ctx)
    }

    /// Wallet to vault.
    pub fn deposit(ctx: Context<Move>, amount: u64) -> Result<()> {
        vault::deposit(ctx, amount)
    }

    /// Vault to your own wallet, any time; only you can.
    pub fn withdraw(ctx: Context<Move>, amount: u64) -> Result<()> {
        vault::withdraw(ctx, amount)
    }

    /// Seals an order into a batch: only its hash and a flat bond go on chain.
    pub fn commit(ctx: Context<Commit>, batch_id: u64, hash: [u8; 32]) -> Result<()> {
        order::commit(ctx, batch_id, hash)
    }

    /// Opens a sealed order after its batch closes; locks its funds, returns the bond.
    pub fn reveal(ctx: Context<Reveal>, side: u8, size: u64, limit: u64, salt: [u8; 32]) -> Result<()> {
        order::reveal(ctx, side, size, limit, salt)
    }

    /// Anyone, after the reveal: checks the fork rule, then fills every opened
    /// order at one price, or rolls the batch.
    pub fn settle(ctx: Context<Settle>) -> Result<()> {
        settle::settle(ctx)
    }

    /// Anyone, for any order once its batch is done: fills, refunds and bond
    /// go to the owner's own vault and wallet.
    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        settle::claim(ctx)
    }

    /// Moves a sealed order from a rolled batch into a later one.
    pub fn carry(ctx: Context<Carry>, to_batch: u64) -> Result<()> {
        settle::carry(ctx, to_batch)
    }

    /// Anyone, within 40 slots of settle: swaps what the batch couldn't fill
    /// through the market's Orca pool, at one Orca price within every limit.
    pub fn route_leftover(ctx: Context<RouteLeftover>) -> Result<()> {
        route::route_leftover(ctx)
    }
}
