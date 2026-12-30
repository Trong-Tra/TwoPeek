import { describe, expect, it } from "vitest";
import { allInCents, costToBuy, proceedsOfSale, worstCents, type PoolState } from "./quote";

// Printed from the program's own quote.rs: the browser must agree to the atom.
const POOLS: PoolState[] = [
  { liquidity: 1_000_000_000_000n, sqrtPriceX64: 1n << 64n, feeRate: 10_000 },
  { liquidity: 2_449_489_742_783n, sqrtPriceX64: 75_176_640_000_000_000_000n, feeRate: 10_000 },
  { liquidity: 9_000_000_000n, sqrtPriceX64: 3n << 63n, feeRate: 300 },
];
const RUST: [number, boolean, bigint, bigint, bigint][] = [
  [0, true, 1000n, 1012n, 989n],
  [0, true, 150000000n, 151537883n, 148477951n],
  [0, true, 1500000000n, 1517427658n, 1482798044n],
  [0, false, 1000n, 1012n, 989n],
  [0, false, 150000000n, 151537883n, 148477951n],
  [0, false, 1500000000n, 1517427658n, 1482798044n],
  [1, true, 1000n, 16780n, 16439n],
  [1, true, 150000000n, 2517044186n, 2465730142n],
  [1, true, 1500000000n, 25227117578n, 24602608608n],
  [1, false, 1000n, 62n, 59n],
  [1, false, 150000000n, 9122970n, 8941154n],
  [1, false, 1500000000n, 91242034n, 89399579n],
  [2, true, 1000n, 2252n, 2246n],
  [2, true, 150000000n, 346257725n, 329171920n],
  [2, true, 1500000000n, 4501350406n, 2699351961n],
  [2, false, 1000n, 446n, 443n],
  [2, false, 150000000n, 67435962n, 65914502n],
  [2, false, 1500000000n, 750225069n, 599837994n],
];

describe("Orca quotes", () => {
  it("match the program's, atom for atom", () => {
    for (const [i, baseIsA, base, cost, proceeds] of RUST) {
      expect(costToBuy(POOLS[i], baseIsA, base)).toBe(cost);
      expect(proceedsOfSale(POOLS[i], baseIsA, base)).toBe(proceeds);
    }
  });

  it("can't take more than the pool holds", () => {
    expect(costToBuy(POOLS[0], true, POOLS[0].liquidity)).toBeNull();
  });
});

describe("all-in price", () => {
  // Pool 1 is about the devnet tSOL/tUSDC pool: tUSDC is A, ~60 USDC per SOL, 1% fee.
  const p = POOLS[1];

  it("is the pool's price plus the fee for a buy, less it for a sell", () => {
    const buy = allInCents(p, false, true, 100n, 9, 6)!;
    const sell = allInCents(p, false, false, 100n, 9, 6)!;
    const mid = (buy + sell) / 2n;
    expect(Number(buy - sell) / Number(mid)).toBeGreaterThan(0.019);
    expect(Number(buy - sell) / Number(mid)).toBeLessThan(0.022);
  });

  it("is enough for the program: cost never above lots at that price", () => {
    for (const lots of [1n, 7n, 100n, 2500n]) {
      const c = allInCents(p, false, true, lots, 9, 6)!;
      const cost = costToBuy(p, false, lots * 10_000_000n)!;
      expect(cost).toBeLessThanOrEqual(lots * c * 100n); // perLot = cents · 10^(6-4)
      const g = allInCents(p, false, false, lots, 9, 6)!;
      expect(proceedsOfSale(p, false, lots * 10_000_000n)!).toBeGreaterThanOrEqual(lots * g * 100n);
    }
  });

  it("gives tolerance on the right side", () => {
    expect(worstCents(6_000n, true, 5)).toBe(6_030n);
    expect(worstCents(6_000n, false, 5)).toBe(5_970n);
    expect(worstCents(6_000n, true, 0)).toBe(6_000n);
  });

  it("has no price for nothing", () => {
    expect(allInCents(p, false, true, 0n, 9, 6)).toBeNull();
  });
});
