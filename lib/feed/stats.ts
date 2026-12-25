// Running stats over the real slots a visitor has watched: how many slots,
// how many skipped, how many distinct leaders, and how the fork rule would
// have judged each TwoPeek batch whose commit window was fully seen.
// Skipped slots stand in for dropped ones: either way the slot is not on chain.
import { batchesAt, settleOutcome, type Schedule } from "../batch";
import type { FeedSlot } from "./window";

export type FeedStats = {
  slots: number;
  skipped: number;
  leaders: number;
  settled: number;
  rolled: number;
};

export type StatsState = {
  stats: FeedStats;
  leaders: Set<string>;
  /** Recent slots → skipped, enough to cover one commit window. */
  recent: Map<bigint, boolean>;
  last: bigint | null;
};

export const emptyStats = (): StatsState => ({
  stats: { slots: 0, skipped: 0, leaders: 0, settled: 0, rolled: 0 },
  leaders: new Set(),
  recent: new Map(),
  last: null,
});

/** Adds one slot (in order). Returns a new state; the old one is not changed. */
export function addSlot(st: StatsState, s: FeedSlot, sched: Schedule): StatsState {
  if (st.last !== null && s.slot <= st.last) return st;
  const leaders = new Set(st.leaders).add(s.leader);
  const recent = new Map(st.recent);
  // A gap in what we saw: forget the window, we can't judge batches across it.
  if (st.last !== null && s.slot !== st.last + 1n) recent.clear();
  recent.set(s.slot, s.skipped);
  const keep = BigInt(2 * sched.perLeader + 1);
  for (const k of recent.keys()) if (k < s.slot - keep) recent.delete(k);

  let { settled, rolled } = st.stats;
  for (const b of batchesAt(sched, s.slot)) {
    if (b.commitEnd - 1n !== s.slot) continue;
    let seen = true;
    for (let x = b.commitStart; x < b.commitEnd; x++) if (!recent.has(x)) seen = false;
    if (!seen) continue;
    const o = settleOutcome(sched, b, (x) => recent.get(x) === false);
    if (o.result === "settles") settled++;
    else rolled++;
  }
  return {
    stats: {
      slots: st.stats.slots + 1,
      skipped: st.stats.skipped + (s.skipped ? 1 : 0),
      leaders: leaders.size,
      settled,
      rolled,
    },
    leaders,
    recent,
    last: s.slot,
  };
}
