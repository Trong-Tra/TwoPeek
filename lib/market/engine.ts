// The /app market, as a pure state machine. Real inputs: slots (with skips)
// from the feed, and the Pyth SOL/USD price. Simulated: the other traders'
// orders. Each real batch window that closes either settles (simulated flow
// around the Pyth price, cleared by lib/clearing) or rolls by the fork rule.
import { batchById, settleOutcome, targetBatch, turnOf, type Schedule } from "../batch";
import type { Side } from "../clearing";
import type { FeedSlot } from "../feed/window";
import { rng } from "../rng";
import type { Tick } from "./candles";
import { scaleOf, simulateBatch, simulateOrders } from "./sim";

export type OrderStatus = "sealed" | "revealed" | "filled" | "unfilled";

export type MyOrder = {
  id: string;
  side: Side;
  /** Lots of 0.01 SOL. */
  size: bigint;
  /** Cents. */
  limit: bigint;
  hash: string;
  /** The batch it is in now (changes if a batch rolls). */
  batch: bigint;
  status: OrderStatus;
  rolls: number;
  fill: bigint;
  price: bigint | null;
};

export type Market = {
  /** Reference price from Pyth, cents. */
  ref: bigint | null;
  refTime: number | null;
  ticks: Tick[];
  mine: MyOrder[];
  /** Recent slots → skipped. */
  recent: Map<bigint, boolean>;
  slot: bigint | null;
};

export const KEEP_TICKS = 900;
const WARM_TICKS = 240;

export const emptyMarket = (): Market => ({ ref: null, refTime: null, ticks: [], mine: [], recent: new Map(), slot: null });

/** Warm-up history so the chart isn't empty on load: a gentle walk back from the current price. Labelled as warm-up. */
function warmUp(m: Market, s: Schedule): Market {
  if (m.ticks.length || m.ref === null || m.slot === null) return m;
  const last = turnOf(s, m.slot) - 2n;
  const r = rng(Number(last % 1_000_000n));
  const ticks: Tick[] = [];
  let p = m.ref;
  for (let i = 0; i < WARM_TICKS; i++) {
    const id = last - BigInt(i);
    const res = simulateBatch(id, p);
    ticks.push({ id, price: res.price, volume: res.volume, rolled: false, warm: true });
    p += BigInt(Math.round((r() - 0.5) * 6)) * scaleOf(p);
  }
  return { ...m, ticks: ticks.reverse() };
}

export function onPrice(m: Market, s: Schedule, cents: bigint, publishTime: number): Market {
  return warmUp({ ...m, ref: cents, refTime: publishTime }, s);
}

/** Settles or rolls batch `id` at the first slot after its reveal. */
function closeBatch(m: Market, s: Schedule, id: bigint): Market {
  const b = batchById(s, id);
  const o = settleOutcome(s, b, (x) => m.recent.get(x) !== true);
  const mineIn = m.mine.filter((x) => x.batch === id && (x.status === "sealed" || x.status === "revealed"));
  if (o.result === "rolls") {
    const mine = m.mine.map((x) => (mineIn.includes(x) ? { ...x, batch: id + 1n, status: "sealed" as const, rolls: x.rolls + 1 } : x));
    return { ...m, mine, ticks: push(m.ticks, { id, price: null, volume: 0n, rolled: true }) };
  }
  if (m.ref === null) return { ...m };
  const res = simulateBatch(
    id,
    m.ref,
    mineIn.map((x) => ({ side: x.side, size: x.size, limit: x.limit })),
  );
  const mine = m.mine.map((x) => {
    const i = mineIn.indexOf(x);
    if (i < 0) return x;
    const fill = res.fills[i];
    return { ...x, fill, price: fill > 0n ? res.price : null, status: fill > 0n ? ("filled" as const) : ("unfilled" as const) };
  });
  return { ...m, mine, ticks: push(m.ticks, { id, price: res.price, volume: res.volume, rolled: false }) };
}

function push(ticks: Tick[], t: Tick): Tick[] {
  const next = ticks.length >= KEEP_TICKS ? ticks.slice(ticks.length - KEEP_TICKS + 1) : ticks.slice();
  next.push(t);
  return next;
}

export function onSlot(m: Market, s: Schedule, f: FeedSlot): Market {
  if (m.slot !== null && f.slot <= m.slot) return m;
  const recent = new Map(m.recent);
  recent.set(f.slot, f.skipped);
  for (const k of recent.keys()) if (k < f.slot - 32n) recent.delete(k);
  let next: Market = warmUp({ ...m, recent, slot: f.slot }, s);
  // Orders reveal when their commit window closes.
  next = {
    ...next,
    mine: next.mine.map((x) => (x.status === "sealed" && f.slot >= batchById(s, x.batch).commitEnd ? { ...x, status: "revealed" as const } : x)),
  };
  // Batches whose reveal just ended close now.
  const t = turnOf(s, f.slot);
  for (let id = t - 2n; id <= t + 1n; id++) if (batchById(s, id).revealEnd === f.slot) next = closeBatch(next, s, id);
  return next;
}

export type NewOrder = { side: Side; size: bigint; limit: bigint; hash: string };

/** Seals an order into the batch open at the current slot. */
export function seal(m: Market, s: Schedule, o: NewOrder, id: string): Market {
  if (m.slot === null) return m;
  const b = targetBatch(s, m.slot);
  return { ...m, mine: [{ ...o, id, batch: b.id, status: "sealed", rolls: 0, fill: 0n, price: null }, ...m.mine] };
}

/** How many simulated orders are sealed in batch `id` so far at `slot` (they arrive through the window). */
export function sealedSoFar(s: Schedule, id: bigint, slot: bigint, ref: bigint | null): number {
  if (ref === null) return 0;
  const b = batchById(s, id);
  const n = simulateOrders(id, ref).length;
  const len = Number(b.commitEnd - b.commitStart);
  const done = Math.min(len, Math.max(0, Number(slot - b.commitStart) + 1));
  return Math.round((n * done) / len);
}
