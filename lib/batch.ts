// Batch geometry for a cross-leader batch.
//
// One batch per leader handover. With k slots per leader, batch n's commit
// window is the last k slots of turn n-1 plus the first k slots of turn n,
// then `revealLen` slots of reveal, then it can settle. k = 1..leaderSpan:
// 1-1-1, 2-2-2, 3-3-3 and 4-4-4 all work. Pure: no React, no browser.

export type Schedule = {
  /** Consecutive slots one leader produces (4 today; SIMD-0497 may make it 2). */
  leaderSpan: number;
  /** Commit slots taken from each of the two leaders, 1..leaderSpan. */
  perLeader: number;
  /** Slots of reveal after the commit window closes. */
  revealLen: number;
};

export const DEFAULT_SCHEDULE: Schedule = { leaderSpan: 4, perLeader: 2, revealLen: 2 };

export type Batch = {
  /** Turn index of the second leader; the handover is at id * leaderSpan. */
  id: bigint;
  commitStart: bigint;
  /** Exclusive. */
  commitEnd: bigint;
  /** Exclusive; the first slot at which the batch can settle. */
  revealEnd: bigint;
};

export type Phase = "upcoming" | "commit" | "reveal" | "settled";

export function checkSchedule(s: Schedule): void {
  if (!Number.isInteger(s.leaderSpan) || s.leaderSpan < 1) throw new Error("leaderSpan must be ≥ 1");
  if (!Number.isInteger(s.perLeader) || s.perLeader < 1 || s.perLeader > s.leaderSpan)
    throw new Error("perLeader must be 1..leaderSpan");
  if (!Number.isInteger(s.revealLen) || s.revealLen < 1) throw new Error("revealLen must be ≥ 1");
}

/** Leader turn index: turns are aligned to multiples of leaderSpan. */
export function turnOf(s: Schedule, slot: bigint): bigint {
  return slot / BigInt(s.leaderSpan);
}

export function batchById(s: Schedule, id: bigint): Batch {
  const handover = id * BigInt(s.leaderSpan);
  const k = BigInt(s.perLeader);
  return {
    id,
    commitStart: handover - k,
    commitEnd: handover + k,
    revealEnd: handover + k + BigInt(s.revealLen),
  };
}

export function commitSlots(b: Batch): bigint[] {
  const out: bigint[] = [];
  for (let x = b.commitStart; x < b.commitEnd; x++) out.push(x);
  return out;
}

/**
 * Batches whose commit window holds `slot`, oldest first. Empty when the slot
 * is mid-turn and k < leaderSpan/2; two when k > leaderSpan/2 (windows overlap,
 * and a commit names its target batch).
 */
export function batchesAt(s: Schedule, slot: bigint): Batch[] {
  const t = turnOf(s, slot);
  const out: Batch[] = [];
  for (const id of [t, t + 1n]) {
    const b = batchById(s, id);
    if (slot >= b.commitStart && slot < b.commitEnd) out.push(b);
  }
  return out;
}

/** The batch a commit sent at `slot` should target: the open one that closes first, else the next to open. */
export function targetBatch(s: Schedule, slot: bigint): Batch {
  const open = batchesAt(s, slot);
  if (open.length) return open[0];
  const t = turnOf(s, slot);
  return batchById(s, t + 1n);
}

export function phaseAt(b: Batch, slot: bigint): Phase {
  if (slot < b.commitStart) return "upcoming";
  if (slot < b.commitEnd) return "commit";
  if (slot < b.revealEnd) return "reveal";
  return "settled";
}

/** Distinct leader turns among the given slots. */
export function turnsAmong(s: Schedule, slots: Iterable<bigint>): number {
  const turns = new Set<bigint>();
  for (const x of slots) turns.add(turnOf(s, x));
  return turns.size;
}

export type Outcome = {
  /** Commit-window slots that made it onto the fork. */
  surviving: bigint[];
  turns: number;
  result: "settles" | "rolls";
};

/**
 * The fork rule. At settle, count the leader turns among the commit-window slots
 * that survived on this fork (the program reads SlotHashes). Two or more: the
 * batch settles. One or none: no single leader may decide a batch, so it rolls
 * into the next batch and no bond is lost.
 */
export function settleOutcome(s: Schedule, b: Batch, produced: (slot: bigint) => boolean): Outcome {
  const surviving = commitSlots(b).filter(produced);
  const turns = turnsAmong(s, surviving);
  return { surviving, turns, result: turns >= 2 ? "settles" : "rolls" };
}
