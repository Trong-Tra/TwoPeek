import { describe, expect, it } from "vitest";
import { DEFAULT_SCHEDULE as S } from "../batch";
import { emptyMarket, onPrice, onSlot, seal, type Market } from "./engine";

const slot = (n: number, skipped = false) => ({ slot: BigInt(n), leader: "L", skipped });
const run = (m: Market, from: number, to: number, skipped: number[] = []) => {
  for (let n = from; n <= to; n++) m = onSlot(m, S, slot(n, skipped.includes(n)));
  return m;
};

describe("market engine", () => {
  it("warms up history once it has a price and a slot", () => {
    let m = onPrice(emptyMarket(), S, 6174n, 0);
    expect(m.ticks).toHaveLength(0);
    m = onSlot(m, S, slot(1000));
    expect(m.ticks.length).toBeGreaterThan(100);
  });

  it("draws only the real price on the chart, never a simulated batch's", () => {
    let m = run(onPrice(emptyMarket(), S, 6174n, 3600), 1000, 1040);
    expect(m.ticks.length).toBeGreaterThan(100);
    expect(m.hours).toHaveLength(1);
    // The chart is in 10^-4 dollars: $61.74 is 617400.
    expect(m.hours[0]).toMatchObject({ open: 617400n, high: 617400n, low: 617400n, close: 617400n });
    // A price finer than a cent moves the chart, while orders keep whole cents.
    m = onPrice(m, S, 6174n, 3700, 617437n);
    expect(m.ref).toBe(6174n);
    expect(m.hours[0]).toMatchObject({ open: 617400n, high: 617437n, close: 617437n });
  });

  it("settles each batch at the end of its reveal", () => {
    let m = run(onPrice(emptyMarket(), S, 6174n, 0), 1000, 1000);
    const before = m.ticks.length;
    // Batch 251: commit 1002..1005, reveal 1006..1007, closes at 1008.
    m = run(m, 1001, 1008);
    const live = m.ticks.slice(before);
    expect(live.map((t) => t.id)).toContain(251n);
    expect(live.find((t) => t.id === 251n)!.price).not.toBeNull();
  });

  it("a sealed order reveals, then fills at the batch price", () => {
    let m = run(onPrice(emptyMarket(), S, 6174n, 0), 1000, 1002);
    m = seal(m, S, { side: "buy", size: 100n, limit: 6400n, hash: "h" }, "o1");
    expect(m.mine[0]).toMatchObject({ batch: 251n, status: "sealed" });
    m = run(m, 1003, 1006);
    expect(m.mine[0].status).toBe("revealed");
    m = run(m, 1007, 1008);
    expect(m.mine[0].status).toBe("filled");
    expect(m.mine[0].fill).toBeGreaterThan(0n);
    expect(m.mine[0].price).toBe(m.ticks.find((t) => t.id === 251n)!.price);
  });

  it("rolls the batch and moves the order on when only one leader's slots survive", () => {
    // A's slots 1002, 1003 skipped: batch 251 has only B's 1004, 1005.
    let m = run(onPrice(emptyMarket(), S, 6174n, 0), 1000, 1002, [1002]);
    m = seal(m, S, { side: "buy", size: 100n, limit: 6400n, hash: "h" }, "o1");
    expect(m.mine[0].batch).toBe(251n);
    m = run(m, 1003, 1008, [1003]);
    expect(m.ticks.find((t) => t.id === 251n)).toMatchObject({ rolled: true, price: null });
    expect(m.mine[0]).toMatchObject({ batch: 252n, rolls: 1 });
    m = run(m, 1009, 1012);
    expect(m.mine[0].status).toBe("filled");
  });
});
