// Mock chain for building the UI without a backend: slots tick at 400 ms from
// the wall clock, made-up leaders take turns, and a few slots are skipped.
// Same shape as the RPC source, so the real feed drops in unchanged.
import { DEFAULT_SCHEDULE as S, turnOf } from "../batch";
import { rng } from "../rng";
import type { ReplaySource } from "./replay";

const SLOT_MS = 400;
/** Keeps mock slot numbers in the range of real ones. */
const EPOCH = 4_100_000_000n;
const msOf = (slot: bigint) => Number(slot + EPOCH) * SLOT_MS;
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const LEADERS = Array.from({ length: 40 }, (_, i) => {
  const r = rng(0x51ab + i);
  return Array.from({ length: 44 }, () => B58[Math.floor(r() * B58.length)]).join("");
});

const seedOf = (n: bigint, salt: number) => Number(n % 2_147_483_647n) ^ salt;

export const mockLeader = (slot: bigint) => LEADERS[Math.floor(rng(seedOf(turnOf(S, slot), 0x1ead))() * LEADERS.length)];

/** About 3% of slots, plus the odd leader who misses a whole turn (so some batches roll). */
export function mockSkipped(slot: bigint): boolean {
  return rng(seedOf(turnOf(S, slot), 0x0ff))() < 0.03 || rng(seedOf(slot, 0x5c1b))() < 0.03;
}

export function mockSource(now: () => number = Date.now): ReplaySource {
  return {
    async latestSlot() {
      return BigInt(Math.floor(now() / SLOT_MS)) - EPOCH;
    },
    async fetchWindow(start, n) {
      const slots = Array.from({ length: n }, (_, i) => {
        const slot = start + BigInt(i);
        return { slot, leader: mockLeader(slot), skipped: mockSkipped(slot) };
      });
      return { slots, startTime: msOf(start), endTime: msOf(start + BigInt(n - 1)) };
    },
  };
}

/** A made-up SOL price in cents that wanders slowly with time. */
export function mockPrice(ms: number): bigint {
  const t = ms / 60_000;
  return BigInt(Math.round(14_200 + 55 * Math.sin(t / 7) + 24 * Math.sin(t / 2.3 + 1) + 9 * Math.sin(t * 1.9)));
}
