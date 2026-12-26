//! Where a batch sits on the slot line. Mirrors `lib/batch.ts`.
//!
//! One batch per leader handover: `per_leader` slots from the end of one
//! leader's turn and `per_leader` from the start of the next, then
//! `reveal_len` slots to open orders. Batch `id`'s handover slot is
//! `id * leader_span`.

/// The schedule a market runs on. `leader_span` is Solana's consecutive leader
/// slots (4 today; SIMD-0497 would make it 2), so it is a value, never a constant.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Schedule {
    pub leader_span: u64,
    pub per_leader: u64,
    pub reveal_len: u64,
}

/// One batch's slot ranges, half-open: commit `[commit_start, commit_end)`,
/// reveal `[commit_end, reveal_end)`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Window {
    pub id: u64,
    pub commit_start: u64,
    pub commit_end: u64,
    pub reveal_end: u64,
}

impl Schedule {
    /// A batch must take at least one slot from each of two leaders, and at
    /// most a whole turn from each, so it never spans a third.
    pub fn is_valid(&self) -> bool {
        self.leader_span >= 1
            && self.per_leader >= 1
            && self.per_leader <= self.leader_span
            && self.reveal_len >= 1
    }

    pub fn turn_of(&self, slot: u64) -> u64 {
        slot / self.leader_span
    }

    /// `None` for batch 0, whose window would start before slot 0.
    pub fn window(&self, id: u64) -> Option<Window> {
        let handover = id.checked_mul(self.leader_span)?;
        let commit_start = handover.checked_sub(self.per_leader)?;
        let commit_end = handover.checked_add(self.per_leader)?;
        Some(Window { id, commit_start, commit_end, reveal_end: commit_end.checked_add(self.reveal_len)? })
    }

    /// The first batch whose reveal has not started at `slot`: where a rolled
    /// batch's sealed orders go next.
    pub fn next_unrevealed(&self, slot: u64) -> u64 {
        // Smallest id with id * leader_span + per_leader > slot.
        match slot.checked_sub(self.per_leader) {
            Some(d) => d / self.leader_span + 1,
            None => 1,
        }
    }
}

impl Window {
    pub fn in_commit(&self, slot: u64) -> bool {
        slot >= self.commit_start && slot < self.commit_end
    }

    pub fn in_reveal(&self, slot: u64) -> bool {
        slot >= self.commit_end && slot < self.reveal_end
    }

    /// The fork rule: the batch settles only if its surviving commit slots
    /// cover both leaders' turns. `produced` says whether a slot is on this
    /// fork (from the SlotHashes sysvar on chain).
    pub fn both_turns_survive(&self, s: &Schedule, produced: impl Fn(u64) -> bool) -> bool {
        let handover = self.commit_start + s.per_leader;
        let a = (self.commit_start..handover).any(&produced);
        let b = (handover..self.commit_end).any(&produced);
        a && b
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const S: Schedule = Schedule { leader_span: 4, per_leader: 2, reveal_len: 2 };

    #[test]
    fn windows_match_the_ts_model() {
        // lib/batch.ts: batchById({4,2,2}, 1n) = { commitStart: 2, commitEnd: 6, revealEnd: 8 }
        assert_eq!(S.window(1), Some(Window { id: 1, commit_start: 2, commit_end: 6, reveal_end: 8 }));
        assert_eq!(S.window(0), None);
        let w = S.window(10).unwrap();
        assert!(w.in_commit(38) && w.in_commit(41) && !w.in_commit(42) && !w.in_commit(37));
        assert!(w.in_reveal(42) && w.in_reveal(43) && !w.in_reveal(44));
    }

    #[test]
    fn schedules_stay_within_two_leaders() {
        assert!(S.is_valid());
        assert!(Schedule { leader_span: 2, per_leader: 2, reveal_len: 2 }.is_valid());
        assert!(!Schedule { leader_span: 2, per_leader: 3, reveal_len: 2 }.is_valid());
        assert!(!Schedule { leader_span: 4, per_leader: 0, reveal_len: 2 }.is_valid());
    }

    #[test]
    fn fork_rule_needs_both_turns() {
        let w = S.window(10).unwrap(); // commit slots 38, 39 | 40, 41
        assert!(w.both_turns_survive(&S, |_| true));
        assert!(w.both_turns_survive(&S, |s| s == 39 || s == 40));
        assert!(!w.both_turns_survive(&S, |s| s >= 40), "first leader's slots all gone");
        assert!(!w.both_turns_survive(&S, |s| s < 40), "second leader's slots all gone");
    }

    #[test]
    fn rolled_orders_go_to_the_first_batch_not_yet_revealing() {
        // At slot 44 batch 10 (reveal 42..44) is done; batch 11 reveals from 46.
        assert_eq!(S.next_unrevealed(44), 11);
        assert_eq!(S.next_unrevealed(45), 11);
        assert_eq!(S.next_unrevealed(46), 12);
        let span2 = Schedule { leader_span: 2, per_leader: 2, reveal_len: 2 };
        assert_eq!(span2.next_unrevealed(10), 5); // batch 5 commit ends at 12
    }
}
