// Batch-schedule test vectors shared with the Blood feed server
// (tests/vectors/batch.json). The server computes batch, phase and the fork
// rule on its own; these keep it in step with lib/batch.ts.
import { batchById, batchesAt, phaseAt, settleOutcome, targetBatch, turnOf, type Schedule } from "./batch";

export type SlotVector = {
  slot: string;
  turn: string;
  /** Ids of batches whose commit window holds the slot, oldest first. */
  committing: string[];
  target: string;
  /** Phase of the target batch at this slot. */
  phase: string;
  /** Phases of the batches around it at this slot: ids turn-1 (from 1), turn, turn+1. */
  around: { id: string; phase: string }[];
};

export type ForkVector = {
  batch: string;
  /** Commit-window slots that were skipped. */
  skipped: string[];
  turns: number;
  result: "settles" | "rolls";
};

export type BatchVectors = { schedule: Schedule; slots: SlotVector[]; forks: ForkVector[] }[];

const SCHEDULES: Schedule[] = [
  { leaderSpan: 4, perLeader: 2, revealLen: 2 },
  { leaderSpan: 4, perLeader: 1, revealLen: 1 },
  { leaderSpan: 4, perLeader: 3, revealLen: 2 },
  { leaderSpan: 4, perLeader: 4, revealLen: 4 },
  { leaderSpan: 2, perLeader: 2, revealLen: 2 },
  { leaderSpan: 2, perLeader: 1, revealLen: 1 },
];

export function batchVectors(): BatchVectors {
  return SCHEDULES.map((s) => {
    const slots: SlotVector[] = [];
    for (let x = 0n; x < 24n; x++) {
      const t = targetBatch(s, x);
      const turn = turnOf(s, x);
      const around = [turn - 1n, turn, turn + 1n].filter((id) => id >= 1n).map((id) => ({ id: String(id), phase: phaseAt(batchById(s, id), x) }));
      slots.push({ slot: String(x), turn: String(turn), committing: batchesAt(s, x).map((b) => String(b.id)), target: String(t.id), phase: phaseAt(t, x), around });
    }
    // Every skip pattern over batch 3's commit window.
    const b = batchById(s, 3n);
    const n = Number(b.commitEnd - b.commitStart);
    const forks: ForkVector[] = [];
    for (let mask = 0; mask < 1 << n; mask++) {
      const skipped = new Set<bigint>();
      for (let i = 0; i < n; i++) if (mask & (1 << i)) skipped.add(b.commitStart + BigInt(i));
      const o = settleOutcome(s, b, (x) => !skipped.has(x));
      forks.push({ batch: "3", skipped: [...skipped].map(String), turns: o.turns, result: o.result });
    }
    return { schedule: s, slots, forks };
  });
}
