import { describe, expect, it } from "vitest";
import { DEVUSDC_MINT, WSOL_MINT, base58, baseCents, decodeWhirlpool, poolCents, type Whirlpool } from "./orca";

// Orca's SOL / devUSDC pool on devnet, read Dec 25, 2026.
const SAMPLE = "P5XRDOGAYwnZM2o99I82HlcG5pw8trbZF3TkeTXIUm3loPWfIVojav9AAEAA0AcsAcXzQCnPAAAAAAAAAAAAAACsQbJRoNA+JgAAAAAAAAAAd2v//85WOxYAAAAARbFjAAAAAAAGm4hX/quBhPtof2NGGMA12sQ53BrrO1WYoPAAAAAAAaW+CFkziW4YuMIJbAfob1wBS1lvB0go6A7XO8tATIv5nM70iOpwOjcAAAAAAAAAAJrrN+G09YtY/zby/OyDqYAI6xZ1+QDTpquQivi42FCHXE/ApPn8JKyrMPE2IXdfhSFo+tPdlMRrJYkTijaHsx7tKgWNOj8HAQAAAAAAAAAA/XYuawAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKboR0TFZFZgFE0Kz1W1HVIj8nNIJ0iC4dYxTHU3u0BoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";
const bytes = () => Uint8Array.from(atob(SAMPLE), (c) => c.charCodeAt(0));

describe("orca whirlpool", () => {
  it("decodes the devnet SOL / devUSDC pool", () => {
    const p = decodeWhirlpool(bytes());
    expect(p.mintA).toBe(WSOL_MINT);
    expect(p.mintB).toBe(DEVUSDC_MINT);
    expect(p.tickSpacing).toBe(64);
    expect(p.feeRate).toBe(2000);
    expect(p.tick).toBe(-38025);
    expect(p.liquidity).toBe(889750352837n);
  });

  it("prices one SOL in devUSDC cents from √price", () => {
    expect(poolCents(decodeWhirlpool(bytes()), 9, 6)).toBe(2231n);
  });

  it("prices to four decimals for the chart, consistent with cents", () => {
    const fine = poolCents(decodeWhirlpool(bytes()), 9, 6, 4);
    expect(fine / 100n).toBe(2231n);
    const p: Whirlpool = { tickSpacing: 1, feeRate: 0, liquidity: 1n, sqrtPriceX64: 1n << 64n, tick: 0, mintA: "q", mintB: "b" };
    expect(baseCents(p, false, 8, 6, 4)).toBe(1_000_000n);
  });

  it("prices the base when it is token B (quote first by address)", () => {
    // √price = 1 → 1 base unit per quote unit; quote 6 decimals, base 8 → 1 base = 100 quote.
    const p: Whirlpool = { tickSpacing: 1, feeRate: 0, liquidity: 1n, sqrtPriceX64: 1n << 64n, tick: 0, mintA: "q", mintB: "b" };
    expect(baseCents(p, false, 8, 6)).toBe(10000n);
    expect(baseCents(p, true, 9, 6)).toBe(poolCents(p, 9, 6));
  });

  it("encodes base58 with leading zero bytes", () => {
    expect(base58(new Uint8Array(32))).toBe("11111111111111111111111111111111");
  });

  it("rejects short data", () => {
    expect(() => decodeWhirlpool(new Uint8Array(100))).toThrow();
  });
});
