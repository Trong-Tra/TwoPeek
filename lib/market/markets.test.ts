import { describe, expect, it } from "vitest";
import { FALLBACK, marketsFrom } from "./markets";

describe("markets", () => {
  it("falls back to SOL/USDC on Orca's public pool", () => {
    expect(marketsFrom(null)).toBe(FALLBACK);
    expect(marketsFrom({ cluster: "devnet", markets: [] })).toBe(FALLBACK);
    expect(FALLBACK[0].ours).toBe(false);
  });

  it("reads TwoPeek's pools file", () => {
    const m = marketsFrom({
      cluster: "devnet",
      markets: [
        {
          pair: "BTC/USDC",
          pool: "P",
          pyth: "Y",
          base: { symbol: "tBTC", mint: "b", decimals: 8 },
          quote: { symbol: "tUSDC", mint: "q", decimals: 6 },
          baseIsA: false,
        },
      ],
    });
    expect(m[0]).toMatchObject({ pair: "BTC/USDC", base: "BTC", baseIsA: false, ours: true });
  });

  it("marks mainnet pools as Orca's, not ours", () => {
    const m = marketsFrom({
      cluster: "mainnet",
      markets: [{ pair: "SOL/USDC", pool: "P", base: { symbol: "SOL", mint: "s", decimals: 9 }, quote: { symbol: "USDC", mint: "u", decimals: 6 }, baseIsA: true }],
    });
    expect(m[0]).toMatchObject({ base: "SOL", ours: false });
  });
});
