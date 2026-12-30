// What Orca charges or pays for a swap, fee and price impact included, from
// the pool's liquidity, price and fee: the same arithmetic, rounding the same
// way, as the program's route step (program/programs/twopeek/src/quote.rs),
// so the price the form shows is the one the program will hold an order to.
// Exact for a swap inside one liquidity range (every swap in a full-range
// pool); for a concentrated pool that crosses ticks it is an estimate.

export type PoolState = { liquidity: bigint; sqrtPriceX64: bigint; feeRate: number };

const FEE_ONE = 1_000_000n;
const ONE_X64 = 1n << 64n;
const U128 = (1n << 128n) - 1n;

/** a × b ÷ c, rounded up or down; null past 128 bits, as the program's. */
function mulDiv(a: bigint, b: bigint, c: bigint, up: boolean): bigint | null {
  if (c === 0n) return null;
  const p = a * b;
  const q = p / c + (up && p % c !== 0n ? 1n : 0n);
  return q > U128 ? null : q;
}

const withFee = (net: bigint, fee: bigint) => mulDiv(net, FEE_ONE, FEE_ONE - fee, true);
function lessFee(gross: bigint, fee: bigint): bigint | null {
  const f = mulDiv(gross, fee, FEE_ONE, true);
  return f === null || f > gross ? null : gross - f;
}

/** Quote atoms Orca takes, fee included, to hand over exactly `base` atoms. */
export function costToBuy(p: PoolState, baseIsA: boolean, base: bigint): bigint | null {
  const l = p.liquidity;
  const s = p.sqrtPriceX64;
  let net: bigint | null;
  if (baseIsA) {
    const t = mulDiv(base, s, ONE_X64, true);
    if (t === null || l <= t) return null;
    const s2 = mulDiv(l, s, l - t, true);
    if (s2 === null) return null;
    net = mulDiv(l, s2 - s, ONE_X64, true);
  } else {
    const d = mulDiv(base, ONE_X64, l, true);
    if (d === null || d >= s) return null;
    const s2 = s - d;
    const x = mulDiv(l, s - s2, s2, true);
    net = x === null ? null : mulDiv(x, ONE_X64, s, true);
  }
  return net === null ? null : withFee(net, BigInt(p.feeRate));
}

/** Quote atoms Orca pays, fee taken, for exactly `base` atoms in. */
export function proceedsOfSale(p: PoolState, baseIsA: boolean, base: bigint): bigint | null {
  const l = p.liquidity;
  const s = p.sqrtPriceX64;
  const net = lessFee(base, BigInt(p.feeRate));
  if (net === null) return null;
  if (baseIsA) {
    const t = mulDiv(net, s, ONE_X64, false);
    if (t === null) return null;
    const s2 = mulDiv(l, s, l + t, true);
    return s2 === null ? null : mulDiv(l, s - s2, ONE_X64, false);
  }
  const d = mulDiv(net, ONE_X64, l, false);
  if (d === null) return null;
  const s2 = s + d;
  const x = mulDiv(l, s2 - s, s2, false);
  return x === null ? null : mulDiv(x, ONE_X64, s, false);
}

/**
 * Orca's all-in price for `lots` (0.01 base each), in cents per whole base,
 * rounded against the trader: the price a buy must allow (up) or the most a
 * sell can ask (down) for the program's route step to take it, if the pool
 * stays where it is. Null if the pool can't fill it.
 */
export function allInCents(p: PoolState, baseIsA: boolean, buy: boolean, lots: bigint, baseDecimals: number, quoteDecimals: number): bigint | null {
  if (lots <= 0n || p.liquidity === 0n) return null;
  const base = lots * 10n ** BigInt(baseDecimals - 2);
  const quote = buy ? costToBuy(p, baseIsA, base) : proceedsOfSale(p, baseIsA, base);
  if (quote === null) return null;
  // cents per base = quote atoms · 10^4 / (lots · 10^quoteDecimals)
  const num = quote * 10_000n;
  const den = lots * 10n ** BigInt(quoteDecimals);
  return buy ? (num + den - 1n) / den : num / den;
}

/** The worst price an order accepts: `tol` (tenths of a percent) past the all-in price. */
export function worstCents(allIn: bigint, buy: boolean, tol: number): bigint {
  const room = (allIn * BigInt(tol) + 999n) / 1000n;
  return buy ? allIn + room : allIn - room;
}
