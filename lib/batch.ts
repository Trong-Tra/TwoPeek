// Batch geometry: which batch a slot belongs to, which leader turn it is in,
// and whether a batch's commit window spans at least two leader turns.
// Pure: no React, no browser. Slots are bigint.

export type Schedule = {
  /** Consecutive slots one leader produces (4 today; SIMD-0497 may make it 2). */
  leaderSpan: number;
  /** Slots in one batch's commit window. */
  batchLen: number;
  /** First slot of batch 0. */
  offset: bigint;
};

export const DEFAULT_SCHEDULE: Schedule = { leaderSpan: 4, batchLen: 8, offset: 0n };

export type Batch = { id: bigint; firstSlot: bigint; len: number };

export type Phase = "upcoming" | "commit" | "reveal" | "settled";

export function batchById(s: Schedule, id: bigint): Batch {
  return { id, firstSlot: s.offset + id * BigInt(s.batchLen), len: s.batchLen };
}

/** The batch whose commit window holds `slot`, or null before batch 0. */
export function batchAt(s: Schedule, slot: bigint): Batch | null {
  if (slot < s.offset) return null;
  return batchById(s, (slot - s.offset) / BigInt(s.batchLen));
}

export function offsetInBatch(s: Schedule, slot: bigint): number {
  return Number((slot - s.offset) % BigInt(s.batchLen));
}

/** Leader turn index: turns are aligned to multiples of leaderSpan. */
export function turnOf(s: Schedule, slot: bigint): bigint {
  return slot / BigInt(s.leaderSpan);
}

export function lastSlot(b: Batch): bigint {
  return b.firstSlot + BigInt(b.len) - 1n;
}

export function turnsSpanned(s: Schedule, b: Batch): number {
  return Number(turnOf(s, lastSlot(b)) - turnOf(s, b.firstSlot)) + 1;
}

/** No single leader may see a whole batch: the window must cover two turns. */
export function spansTwoTurns(s: Schedule, b: Batch): boolean {
  return turnsSpanned(s, b) >= 2;
}

/**
 * Phase of batch `b` at `slot`. Commit is the batch's own window; reveal is the
 * following window of the same length (it also spans two turns); then settled.
 */
export function phaseAt(b: Batch, slot: bigint): Phase {
  const len = BigInt(b.len);
  if (slot < b.firstSlot) return "upcoming";
  if (slot < b.firstSlot + len) return "commit";
  if (slot < b.firstSlot + 2n * len) return "reveal";
  return "settled";
}
