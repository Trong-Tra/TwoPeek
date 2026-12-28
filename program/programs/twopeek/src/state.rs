use anchor_lang::prelude::*;

use crate::schedule::Schedule;

/// Most revealed orders one batch holds. Keeps the batch account small and
/// clearing inside one transaction's compute.
pub const MAX_ORDERS: usize = 32;

/// Slots after a batch's reveal ends during which it can be settled. After
/// that it has expired: anyone's orders in it unlock in full, bonds back.
pub const SETTLE_WITHIN: u64 = 150;

/// Slots after settle during which the unmatched part can be routed through
/// the market's Orca pool. After that, unmatched orders just unlock.
pub const ROUTE_WITHIN: u64 = 40;

/// Orca Whirlpools, the same address on devnet and mainnet.
pub const WHIRLPOOL_PROGRAM: Pubkey = anchor_lang::pubkey!("whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc");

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
    /// The Orca Whirlpool for this pair, fixed when the market is made.
    pub pool: Pubkey,
    /// Whether the base mint is the pool's token A (Orca orders mints by address).
    pub base_is_a: bool,
    pub bump: u8,
}

impl Market {
    pub fn schedule(&self) -> Schedule {
        Schedule { leader_span: self.leader_span, per_leader: self.per_leader, reveal_len: self.reveal_len }
    }

    /// The schedule as it appears in the market's address.
    pub fn schedule_seed(&self) -> [u8; 3] {
        [self.leader_span as u8, self.per_leader as u8, self.reveal_len as u8]
    }
}

/// One user's trading key, and the address their token approvals name.
/// Seeds: `trader`, owner. Tokens stay in the owner's own wallet: the program
/// signs as this address only to move what an order needs into its batch, at
/// the moment that order opens. Fills go straight back to the owner's wallet.
#[account]
#[derive(InitSpace)]
pub struct Trader {
    pub owner: Pubkey,
    /// May seal, open and carry the owner's orders, nothing else. Default: none.
    pub key: Pubkey,
    pub bump: u8,
}

impl Trader {
    /// The owner, or the trading key they set.
    pub fn may_act(&self, signer: &Pubkey) -> bool {
        *signer == self.owner || (self.key != Pubkey::default() && *signer == self.key)
    }
}

pub const BATCH_OPEN: u8 = 0;
pub const BATCH_SETTLED: u8 = 1;
pub const BATCH_ROLLED: u8 = 2;

pub const SIDE_BUY: u8 = 0;
pub const SIDE_SELL: u8 = 1;
pub const NO_SIDE: u8 = 2;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, InitSpace, Debug, PartialEq, Eq)]
pub struct BatchOrder {
    pub side: u8,
    pub size: u64,
    pub limit: u64,
    /// Filled lots, set at settle.
    pub fill: u64,
    /// What the Orca step added: base atoms in (buy) or out (sell)...
    pub routed_base: u64,
    /// ...and quote atoms paid (buy) or received (sell).
    pub routed_quote: u64,
}

/// One batch of one market. Holds the bonds of its sealed orders and, once
/// they open, the orders themselves in reveal order.
#[account]
#[derive(InitSpace)]
pub struct Batch {
    pub market: Pubkey,
    pub id: u64,
    pub state: u8,
    pub commits: u16,
    #[max_len(MAX_ORDERS)]
    pub orders: Vec<BatchOrder>,
    pub price: u64,
    pub volume: u64,
    /// Each revealed order's share of the forfeited bonds, set at settle.
    pub bond_share: u64,
    /// The side left unfilled at the batch price: SIDE_BUY, SIDE_SELL or NO_SIDE.
    pub long_side: u8,
    /// While non-zero, the unmatched part may be routed through Orca until this slot.
    pub route_by: u64,
    pub bump: u8,
}

pub const SEALED: u8 = 0;
pub const REVEALED: u8 = 1;

/// One sealed order. Seeds: `commit`, market, owner, hash: nobody can take the
/// address of yours first. The hash covers the owner and market, so nobody can
/// copy a sealed order and open it as their own.
#[account]
#[derive(InitSpace)]
pub struct Commitment {
    pub market: Pubkey,
    pub owner: Pubkey,
    /// Who put up the bond and the rent (the owner or their trading key); both go back there.
    pub payer: Pubkey,
    pub batch: u64,
    pub hash: [u8; 32],
    pub slot: u64,
    pub state: u8,
    /// Place in the batch's orders once revealed.
    pub index: u8,
    pub bump: u8,
}
