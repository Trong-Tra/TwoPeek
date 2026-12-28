// Orca Whirlpool accounts, read straight from Solana RPC. The Whirlpool program
// has the same address on devnet and mainnet, so code written against a devnet
// pool runs unchanged on mainnet. TwoPeek's plan: orders match inside the batch
// at one price, and only the leftover is swapped through a pool like this.

export const WHIRLPOOL_PROGRAM = "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc";
/** Orca's public SOL / devUSDC pool on devnet (tick spacing 64). */
export const DEVNET_SOL_USDC_POOL =
  "3KBZiL2g8C7tiJ32hTv5v3KM7aK9htpqTw4cTXz1HvPt";
export const WSOL_MINT = "So11111111111111111111111111111111111111112";
export const DEVUSDC_MINT = "BRjpCHtyQLNCo8gqRUr8jtdAj5AjPYQaoqbvcZiHok1k";

export type Whirlpool = {
  tickSpacing: number;
  /** Swap fee in hundredths of a basis point: 2000 = 0.20%. */
  feeRate: number;
  /** Liquidity active at the current price. */
  liquidity: bigint;
  /** √price as a Q64.64 fixed-point number, in base units of B per A. */
  sqrtPriceX64: bigint;
  tick: number;
  mintA: string;
  mintB: string;
};

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/** Base58 for a 32-byte public key. */
export function base58(bytes: Uint8Array): string {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  let out = "";
  while (n > 0n) {
    out = ALPHABET[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (const b of bytes) {
    if (b !== 0) break;
    out = "1" + out;
  }
  return out;
}

const u128 = (d: Uint8Array, o: number) => {
  let n = 0n;
  for (let i = 15; i >= 0; i--) n = (n << 8n) | BigInt(d[o + i]);
  return n;
};

/**
 * Decodes a Whirlpool account. Layout after the 8-byte discriminator:
 * config 32, bump 1, tick_spacing u16, fee_tier_index_seed 2, fee_rate u16,
 * protocol_fee_rate u16, liquidity u128, sqrt_price u128, tick_current_index i32,
 * protocol fees 2×u64, token_mint_a, token_vault_a, fee_growth_global_a u128,
 * token_mint_b, …
 */
export function decodeWhirlpool(data: Uint8Array): Whirlpool {
  if (data.length < 653) throw new Error("not a whirlpool account");
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return {
    tickSpacing: v.getUint16(41, true),
    feeRate: v.getUint16(45, true),
    liquidity: u128(data, 49),
    sqrtPriceX64: u128(data, 65),
    tick: v.getInt32(81, true),
    mintA: base58(data.subarray(101, 133)),
    mintB: base58(data.subarray(181, 213)),
  };
}

/** Price of one A in B, in hundredths of B (cents for a USD token), rounded down. */
export function poolCents(p: Whirlpool, decimalsA: number, decimalsB: number, places = 2): bigint {
  const shift = decimalsA - decimalsB;
  let num = p.sqrtPriceX64 * p.sqrtPriceX64 * 10n ** BigInt(places);
  let den = 1n << 128n;
  if (shift >= 0) num *= 10n ** BigInt(shift);
  else den *= 10n ** BigInt(-shift);
  return num / den;
}

/**
 * Price of one base token in quote, in hundredths of quote (or `places`
 * decimals), rounded down. Orca orders a pool's mints by address, so the base
 * may be token A or token B.
 */
export function baseCents(p: Whirlpool, baseIsA: boolean, baseDecimals: number, quoteDecimals: number, places = 2): bigint {
  if (baseIsA) return poolCents(p, baseDecimals, quoteDecimals, places);
  // A is the quote: invert. base in quote = 2^128 / √p² × 10^(decB − decA), B = base.
  const shift = baseDecimals - quoteDecimals;
  const sq = p.sqrtPriceX64 * p.sqrtPriceX64;
  if (sq === 0n) return 0n;
  let num = (1n << 128n) * 10n ** BigInt(places);
  let den = sq;
  if (shift >= 0) num *= 10n ** BigInt(shift);
  else den *= 10n ** BigInt(-shift);
  return num / den;
}
