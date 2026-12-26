//! TwoPeek: sealed batch auctions across two Solana leaders.
//!
//! Orders go in as hashes (commit), open after the batch closes (reveal), and
//! all fill at one price (settle). Each batch's commit window spans two leader
//! turns, so no single leader sees or controls a whole batch.
use anchor_lang::prelude::*;

pub mod clearing;
pub mod schedule;

declare_id!("7Vr7KkVocxv8FWqLYSkr5HB8JDrdmmUNLFQKrZuxgvhA");

#[program]
pub mod twopeek {}
