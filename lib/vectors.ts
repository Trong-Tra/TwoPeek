// Clearing test vectors shared with the on-chain program
// (tests/vectors/clearing.json). Pure, so Vitest and the generator script
// build the very same list.
import { clear, type Order } from "./clearing";
import { rng } from "./rng";

export type Vector = {
  name: string;
  orders: { side: "buy" | "sell"; size: string; limit: string }[];
  result: { price: string; volume: string; fills: string[] } | null;
};

const o = (side: "buy" | "sell", size: bigint, limit: bigint): Order => ({ side, size, limit });

const HAND: [string, Order[]][] = [
  ["empty", []],
  ["no cross", [o("buy", 10n, 99n), o("sell", 10n, 100n)]],
  ["one each, balanced", [o("buy", 10n, 101n), o("sell", 10n, 100n)]],
  ["excess demand takes the highest tie", [o("buy", 30n, 105n), o("buy", 10n, 103n), o("sell", 20n, 100n)]],
  ["excess supply takes the lowest tie", [o("buy", 20n, 105n), o("sell", 30n, 100n), o("sell", 10n, 102n)]],
  ["pro rata with leftovers in reveal order", [o("buy", 7n, 110n), o("buy", 7n, 110n), o("buy", 7n, 110n), o("sell", 10n, 100n)]],
  ["orders outside the price get nothing", [o("buy", 10n, 100n), o("buy", 10n, 90n), o("sell", 10n, 95n), o("sell", 10n, 120n)]],
  ["huge sizes", [o("buy", 18_000_000_000_000_000_000n, 2n ** 63n), o("sell", 18_000_000_000_000_000_000n, 1n)]],
];

/** Hand-made cases, then seeded random batches like the app's simulated flow. */
export function vectors(): Vector[] {
  const cases = [...HAND];
  const r = rng(0x2bee);
  for (let i = 0; i < 40; i++) {
    const n = 1 + Math.floor(r() * 32);
    const ref = 1000 + Math.floor(r() * 9000);
    const orders: Order[] = [];
    for (let j = 0; j < n; j++) {
      const buy = r() < 0.5;
      orders.push(o(buy ? "buy" : "sell", BigInt(1 + Math.floor(r() * 500)), BigInt(ref + Math.floor((r() - 0.5) * 40))));
    }
    cases.push([`random ${i}`, orders]);
  }
  return cases.map(([name, orders]) => {
    const c = clear(orders);
    return {
      name,
      orders: orders.map((x) => ({ side: x.side, size: String(x.size), limit: String(x.limit) })),
      result: c && { price: String(c.price), volume: String(c.volume), fills: c.fills.map(String) },
    };
  });
}
