use anchor_lang::prelude::*;

#[error_code]
pub enum TwoPeekError {
    #[msg("Base and quote must be different mints")]
    SameMint,
    #[msg("A batch must take 1 to leader_span slots from each of two leaders")]
    BadSchedule,
    #[msg("A lot must be at least one base atom")]
    BadLot,
    #[msg("This mint is not one of the market's two")]
    WrongMint,
    #[msg("Batch 0 has no window")]
    NoSuchBatch,
    #[msg("This batch is not taking orders at this slot")]
    NotCommitting,
    #[msg("This batch is not opening orders at this slot")]
    NotRevealing,
    #[msg("This batch is settled or rolled")]
    BatchClosed,
    #[msg("This batch holds no more orders")]
    BatchFull,
    #[msg("One leader's slots are all gone: the batch rolls, so carry the order instead")]
    BatchRolls,
    #[msg("This order is already open")]
    AlreadyOpen,
    #[msg("Side must be 0 (buy) or 1 (sell); size and limit above zero")]
    BadOrder,
    #[msg("Order and salt don't match the sealed hash")]
    HashMismatch,
    #[msg("Amount too large")]
    Overflow,
    #[msg("The batch isn't finished yet")]
    NotDone,
    #[msg("Too late to settle: the batch expired and everything in it goes back")]
    Expired,
    #[msg("Only orders in a rolled batch can be carried")]
    NotRolled,
    #[msg("Carry into a later batch whose reveal hasn't started")]
    NotLater,
    #[msg("Only the owner or their trading key can do this")]
    NotYours,
    #[msg("Your wallet doesn't hold, or hasn't approved, enough for this order")]
    NotEnough,
    #[msg("Not an Orca Whirlpool for this market's two mints")]
    WrongPool,
    #[msg("Nothing to route, or the routing window has closed")]
    NothingToRoute,
    #[msg("Orca's price would break an order's limit")]
    LimitBroken,
}
