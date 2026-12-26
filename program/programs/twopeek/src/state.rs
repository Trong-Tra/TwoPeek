use anchor_lang::prelude::*;

use crate::schedule::Schedule;

/// Most revealed orders one batch holds. Keeps the batch account small and
/// clearing inside one transaction's compute.
pub const MAX_ORDERS: usize = 32;

/// Slots after a batch's reveal ends during which it can be settled. After
/// that it has expired: anyone's orders in it unlock in full, bonds back.
pub const SETTLE_WITHIN: u64 = 150;

/// One trading pair. Has no admin: whoever creates it holds no key over it.
#[account]
#[derive(InitSpace)]
pub struct Market {
    pub base_mint: Pubkey,
    pub quote_mint: Pubkey,
    /// Base atoms in one lot. Sizes are lots; prices are quote atoms per lot.
    pub base_lot: u64,
    pub leader_span: u64,
    pub per_leader: u64,
    pub reveal_len: u64,
    /// Lamports each sealed order puts up, back when it opens.
    pub bond: u64,
    pub bump: u8,
}

impl Market {
    pub fn schedule(&self) -> Schedule {
        Schedule { leader_span: self.leader_span, per_leader: self.per_leader, reveal_len: self.reveal_len }
    }
}

/// One user's vault in one market. It owns the user's two token accounts
/// (seeds `vault_token`, vault, mint); only `owner` can withdraw, and only to
/// their own token accounts.
#[account]
#[derive(InitSpace)]
pub struct Vault {
    pub market: Pubkey,
    pub owner: Pubkey,
    pub bump: u8,
}
