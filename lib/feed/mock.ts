// Mock chain for building the UI without a backend: slots tick at 400 ms from
// the wall clock, made-up leaders take turns, and a few slots are skipped.
// Same shape as the RPC source, so the real feed drops in unchanged.
import { DEFAULT_SCHEDULE as S, turnOf } from "../batch";
import { HOUR, type Candle } from "../market/candles";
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

/** Smooth random wander between -1 and 1 that turns about once every `hours`. */
function wander(ms: number, hours: number, salt: number): number {
  const t = ms / (hours * HOUR);
  const i = Math.floor(t);
  const f = t - i;
  const at = (n: number) => rng((n * 7919) ^ salt)() * 2 - 1;
  return at(i) + (at(i + 1) - at(i)) * f * f * (3 - 2 * f);
}

/** A made-up SOL price in cents, the same for everyone at any moment: ripples over minutes, drifts over hours and days. */
export function mockPrice(ms: number): bigint {
  const t = ms / 60_000;
  const ripple = 34 * Math.sin(t / 7) + 18 * Math.sin(t / 2.3 + 1) + 9 * Math.sin(t * 1.9);
  const drift = 70 * wander(ms, 1.3, 0x11) + 130 * wander(ms, 5, 0x22) + 280 * wander(ms, 19, 0x33) + 620 * wander(ms, 90, 0x44);
  return BigInt(Math.round(14_200 + ripple + drift));
}

const SAMPLES = 12;

/** One-hour candles of that price for the `hours` before `now`, the running hour included. */
export function mockHistory(now: number, hours: number): Candle[] {
  const first = Math.floor(now / HOUR) - hours;
  return Array.from({ length: hours + 1 }, (_, i) => {
    const start = (first + i) * HOUR;
    const end = Math.min(now, start + HOUR);
    const prices = Array.from({ length: SAMPLES + 1 }, (_, k) => mockPrice(start + ((end - start) * k) / SAMPLES));
    const sorted = prices.toSorted((a, b) => Number(a - b));
    const low = sorted[0];
    const high = sorted[SAMPLES];
    // Lots of 0.01 SOL. Hours that move more trade more.
    const busy = 1.6e6 + 2.2e6 * rng((first + i) ^ 0x701)() + 1.4e4 * Number(high - low);
    return { start, open: prices[0], high, low, close: prices[SAMPLES], volume: BigInt(Math.round((busy * (end - start)) / HOUR)) };
  });
}
