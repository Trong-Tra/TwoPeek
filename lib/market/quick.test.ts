import { describe, expect, it } from "vitest";
import { quickAmounts } from "./quick";

describe("quick amounts", () => {
  it("keeps the hand-picked amounts for SOL, ETH and BTC", () => {
    expect(quickAmounts("BTC", 4_800_000n).picks).toEqual(["0.01", "0.05", "0.1", "0.5"]);
  });

  it("gives other tokens amounts worth about what SOL's are", () => {
    // ZEC at $777: one unit of $60 is about 0.08, so 0.05, 0.1, 0.5, 1.
    expect(quickAmounts("ZEC", 77_700n)).toEqual({ start: "0.1", picks: ["0.05", "0.1", "0.5", "1"] });
    // A $15 token: 4 a unit.
    expect(quickAmounts("wECX", 1_500n).picks).toEqual(["2", "5", "20", "50"]);
  });

  it("never goes below one lot, and waits for a price", () => {
    expect(quickAmounts("GLD", 1_000_000n).picks[0]).toBe("0.01");
    expect(quickAmounts("ZEC", null)).toEqual(quickAmounts("SOL", null));
  });
});
