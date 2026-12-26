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
}
