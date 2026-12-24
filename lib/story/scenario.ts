// Mock orders for the scroll film. The clearing price shown is computed by
// lib/clearing.ts from these orders, never typed in by hand.
import { clear, type Order } from "../clearing";

export type Leader = "A" | "B";

export type StoryOrder = Order & {
  id: number;
  /** When it arrives inside the commit window, in [0, 1). */
  arrive: number;
  /** Slot inside the batch, 0..batchLen-1. */
  slot: number;
  /** The leader whose turn it landed in. */
  leader: Leader;
  /** Position inside its slot: k-th order to land there. */
  k: number;
  fill: bigint;
  matched: boolean;
};

export type Scenario = {
  orders: StoryOrder[];
  batchLen: number;
  leaderSpan: number;
  price: bigint;
  volume: bigint;
  seenA: number;
  seenB: number;
  minLimit: bigint;
  maxLimit: bigint;
};

/** Deterministic PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Prices are in cents of USDC per SOL. */
export function buildScenario({ n = 44, seed = 39056, batchLen = 8, leaderSpan = 4 } = {}): Scenario {
  const r = rng(seed);
  const arrivals = Array.from({ length: n }, () => r()).sort((a, b) => a - b);
  const perSlot = new Array<number>(batchLen).fill(0);
  const base: (Order & { arrive: number; slot: number; leader: Leader; k: number })[] = arrivals.map((arrive) => {
    const slot = Math.min(batchLen - 1, Math.floor(arrive * batchLen));
    const buy = r() < 0.5;
    const limit = BigInt(buy ? 14195 + Math.floor(r() * 22) : 14186 + Math.floor(r() * 22));
    const size = BigInt(1 + Math.floor(r() * 9));
    // The batch window starts on a turn boundary, so slot / leaderSpan picks the turn.
    const leader: Leader = Math.floor(slot / leaderSpan) === 0 ? "A" : "B";
    const k = perSlot[slot]++;
    return { side: buy ? "buy" : "sell", size, limit, arrive, slot, leader, k };
  });
  const c = clear(base);
  if (!c) throw new Error("scenario does not cross");
  const orders = base.map((o, id) => ({ ...o, id, fill: c.fills[id], matched: c.fills[id] > 0n }));
  const limits = orders.map((o) => o.limit);
  return {
    orders,
    batchLen,
    leaderSpan,
    price: c.price,
    volume: c.volume,
    seenA: orders.filter((o) => o.leader === "A").length,
    seenB: orders.filter((o) => o.leader === "B").length,
    minLimit: limits.reduce((a, b) => (b < a ? b : a)),
    maxLimit: limits.reduce((a, b) => (b > a ? b : a)),
  };
}

export const formatPrice = (cents: bigint) => `${cents / 100n}.${(cents % 100n).toString().padStart(2, "0")}`;
