import { describe, expect, it } from "vitest";
import { clear, clearingPrice, demandAt, supplyAt, type Order } from "./clearing";

const buy = (size: bigint, limit: bigint): Order => ({ side: "buy", size, limit });
const sell = (size: bigint, limit: bigint): Order => ({ side: "sell", size, limit });

describe("curves", () => {
  it("aggregates demand and supply", () => {
    const o = [buy(10n, 105n), buy(5n, 100n), sell(8n, 98n), sell(4n, 103n)];
    expect(demandAt(o, 100n)).toBe(15n);
    expect(demandAt(o, 101n)).toBe(10n);
    expect(supplyAt(o, 100n)).toBe(8n);
    expect(supplyAt(o, 103n)).toBe(12n);
  });
});

describe("clearing price", () => {
  it("returns null when nothing crosses", () => {
    expect(clearingPrice([buy(5n, 99n), sell(5n, 100n)])).toBeNull();
    expect(clear([])).toBeNull();
  });

  it("picks the price with most volume", () => {
    // p=98: D=15 S=8 → 8; p=100: D=15 S=8 → 8; p=103: D=10 S=12 → 10; p=105: D=10 S=12 → 10.
    // 103 and 105 tie on volume and imbalance; excess supply → lowest → 103.
    const o = [buy(10n, 105n), buy(5n, 100n), sell(8n, 98n), sell(4n, 103n)];
    expect(clearingPrice(o)).toBe(103n);
  });

  it("breaks a volume tie by smallest imbalance", () => {
    const o = [buy(4n, 100n), buy(6n, 102n), sell(6n, 100n), sell(3n, 101n)];
    // p=100: D=10, S=6 → 6 (imb 4). p=101: D=6, S=9 → 6 (imb 3). p=102: D=6, S=9 → 6 (imb 3).
    // 101 and 102 tie; excess supply → lowest → 101.
    expect(clearingPrice(o)).toBe(101n);
  });

  it("with excess demand takes the highest tied price", () => {
    // p=100 and p=101: D=10, S=5 → 5, imb 5 both. Excess demand → 101.
    const o = [buy(10n, 101n), sell(5n, 100n)];
    expect(clearingPrice(o)).toBe(101n);
  });
});

describe("fills", () => {
  it("fills a balanced cross in full at one price", () => {
    const c = clear([buy(5n, 101n), sell(5n, 99n)]);
    expect(c).toEqual({ price: 99n, volume: 5n, fills: [5n, 5n] });
  });

  it("shares the long side pro rata with leftovers in reveal order", () => {
    // Sellers 10 at 100; buyers 4 + 4 + 4 at 100 → D=12, S=10. Buyers get floor(4*10/12)=3 each (9), leftover 1 → first buyer.
    const c = clear([buy(4n, 100n), buy(4n, 100n), buy(4n, 100n), sell(10n, 100n)]);
    expect(c?.price).toBe(100n);
    expect(c?.volume).toBe(10n);
    expect(c?.fills).toEqual([4n, 3n, 3n, 10n]);
  });

  it("leaves orders outside the price unfilled", () => {
    const c = clear([buy(10n, 105n), buy(5n, 100n), sell(8n, 98n), sell(4n, 103n)]);
    // price 103: buyers in: 10@105; sellers in: 8@98, 4@103 → S=12 long, V=10.
    // Sellers: floor(8*10/12)=6, floor(4*10/12)=3 → 9, leftover 1 → first seller.
    expect(c?.fills).toEqual([10n, 0n, 7n, 3n]);
    expect(c?.fills.reduce((a, b) => a + b, 0n)).toBe(20n);
  });
});
