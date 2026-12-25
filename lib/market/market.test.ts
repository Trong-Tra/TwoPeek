import { describe, expect, it } from "vitest";
import { toCandles, type Tick } from "./candles";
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

describe("batch candles", () => {
  const t = (id: number, price: number | null, extra: Partial<Tick> = {}): Tick => ({
    id: BigInt(id),
    price: price === null ? null : BigInt(price),
    volume: 10n,
    rolled: price === null,
    ...extra,
  });

  it("builds OHLC from batch prices by id", () => {
    const c = toCandles([t(10, 100), t(11, 105), t(12, 98), t(13, 101), t(20, 90)], 10);
    expect(c).toHaveLength(2);
    expect(c[0]).toMatchObject({ open: 100n, high: 105n, low: 98n, close: 101n, volume: 40n, batches: 4 });
  });

  it("counts rolled batches without plotting them", () => {
    const c = toCandles([t(10, 100), t(11, null), t(12, 102)], 10);
    expect(c[0]).toMatchObject({ open: 100n, close: 102n, rolled: 1, batches: 3 });
  });

  it("a candle with only rolled batches has no price", () => {
    expect(toCandles([t(10, null)], 10)[0].close).toBeNull();
  });

  it("marks warm-up candles", () => {
    expect(toCandles([t(10, 1, { warm: true }), t(11, 2)], 10)[0].warm).toBe(false);
    expect(toCandles([t(10, 1, { warm: true })], 10)[0].warm).toBe(true);
  });
});
