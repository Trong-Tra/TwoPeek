import { describe, expect, it } from "vitest";
import { mockHistory, mockPrice } from "../feed/mock";
import { addPrice, groupHours, HOUR, type Candle } from "./candles";
import { scaleOf, simulateBatch, simulateOrders } from "./sim";

describe("simulated batches", () => {
  it("are deterministic per batch id and cross near the reference", () => {
    expect(simulateOrders(42n, 6174n)).toEqual(simulateOrders(42n, 6174n));
    const r = simulateBatch(42n, 6174n);
    expect(r.price).not.toBeNull();
    expect(Number(r.price! - 6174n)).toBeGreaterThan(-15);
    expect(Number(r.price! - 6174n)).toBeLessThan(15);
  });

  it("fills a user's marketable buy and reports it first", () => {
    const r = simulateBatch(42n, 6174n, [{ side: "buy", size: 50n, limit: 6300n }]);
    expect(r.fills[0]).toBe(50n);
  });

  it("scales steps and sizes with the price level, leaving SOL as it was", () => {
    expect(scaleOf(6174n)).toBe(1n);
    const btc = 4961216n; // $49,612.16
    expect(scaleOf(btc)).toBe(827n);
    const r = simulateBatch(42n, btc);
    expect(r.price).not.toBeNull();
    // Within 0.5% of the reference, like SOL's ±15 cents on $61.
    expect(Math.abs(Number(r.price! - btc)) / Number(btc)).toBeLessThan(0.005);
    expect(simulateOrders(42n, btc).every((o) => o.size >= 1n)).toBe(true);
  });

  it("leaves a user's far-away limit unfilled", () => {
    const r = simulateBatch(42n, 6174n, [{ side: "buy", size: 50n, limit: 5000n }]);
    expect(r.fills[0]).toBe(0n);
  });
});

describe("candles by time", () => {
  const at = (h: number, min = 0) => (h * 60 + min) * 60_000;
  const add = (list: [number, number][]) => list.reduce<Candle[]>((c, [ms, p]) => addPrice(c, ms, BigInt(p), 10n), []);

  it("keeps open, high, low and close per hour", () => {
    const c = add([[at(5), 100], [at(5, 10), 105], [at(5, 20), 98], [at(5, 59), 101], [at(6), 90]]);
    expect(c).toHaveLength(2);
    expect(c[0]).toEqual({ start: at(5), open: 100n, high: 105n, low: 98n, close: 101n, volume: 40n });
  });

  it("joins hours into longer candles from midnight UTC", () => {
    const c = groupHours(add([[at(7), 100], [at(8), 110], [at(10), 95], [at(15), 104], [at(16), 103]]), 8);
    expect(c.map((x) => x.start)).toEqual([at(0), at(8), at(16)]);
    expect(c[1]).toEqual({ start: at(8), open: 110n, high: 110n, low: 95n, close: 104n, volume: 30n });
  });

  it("mock history ends at the current price and is the same on every load", () => {
    const now = 1_798_200_000_000;
    const c = mockHistory(now, 48);
    expect(c).toHaveLength(49);
    expect(c[48].close).toBe(mockPrice(now));
    expect(mockHistory(now + HOUR, 48).slice(0, 47)).toEqual(c.slice(1, 48));
    for (let i = 1; i < 48; i++) expect(c[i].open).toBe(c[i - 1].close);
  });
});
