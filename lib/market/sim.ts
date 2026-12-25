// Simulated order flow for one batch, around a reference price (the real Pyth
// SOL/USD price). Deterministic per batch id. Cleared by the real clearing code.
// Prices are cents of USDC per SOL; sizes are lots of 0.01 SOL.
import { clear, type Order } from "../clearing";
import { rng } from "../rng";

export const LOT = 100n; // lots per SOL

export function simulateOrders(id: bigint, ref: bigint): Order[] {
  const r = rng(Number(id % 2_147_483_647n) ^ 0x7a11);
  const n = 10 + Math.floor(r() * 26);
  // Each batch leans one way a little, so prices wander around the reference.
  const tilt = BigInt(Math.round((r() - 0.5) * 8));
  const out: Order[] = [];
  for (let i = 0; i < n; i++) {
    const buy = r() < 0.5;
    const off = BigInt(Math.round(buy ? -6 + r() * 16 : -10 + r() * 16));
    out.push({ side: buy ? "buy" : "sell", size: BigInt(10 + Math.floor(r() * 490)), limit: ref + tilt + off });
  }
  return out;
}

export type BatchResult = {
  price: bigint | null;
  volume: bigint;
  orders: number;
  /** Fills for the extra (user) orders, in the order given. */
  fills: bigint[];
};

/** Clears simulated flow plus any extra orders; `extra` go first so they win ties in reveal order. */
export function simulateBatch(id: bigint, ref: bigint, extra: Order[] = []): BatchResult {
  const orders = [...extra, ...simulateOrders(id, ref)];
  const c = clear(orders);
  if (!c) return { price: null, volume: 0n, orders: orders.length, fills: extra.map(() => 0n) };
  return { price: c.price, volume: c.volume, orders: orders.length, fills: c.fills.slice(0, extra.length) };
}
