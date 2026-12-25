// Pyth price feed accounts (PriceUpdateV2, the Pyth Solana receiver's format),
// read straight from Solana RPC. The sponsored SOL/USD feed account exists on
// devnet as well as mainnet, so the browser can read it from devnet RPC.

export const SOL_USD_FEED = "7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE";
export const SOL_USD_ID = "ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d";

export type PythPrice = {
  feedId: string;
  /** Price as an integer; real price = price × 10^exponent. */
  price: bigint;
  conf: bigint;
  exponent: number;
  /** Unix seconds. */
  publishTime: number;
  postedSlot: bigint;
};

/** Decodes a PriceUpdateV2 account. Throws on anything else. */
export function decodePriceUpdate(data: Uint8Array): PythPrice {
  if (data.length < 8 + 32 + 1 + 32 + 52 + 8) throw new Error("not a price update account");
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  // 8 discriminator, 32 write authority, then the verification level enum:
  // 0 = Partial { num_signatures: u8 }, 1 = Full.
  let o = 40;
  const level = data[o];
  o += level === 0 ? 2 : 1;
  const feedId = Array.from(data.subarray(o, o + 32), (b) => b.toString(16).padStart(2, "0")).join("");
  o += 32;
  const price = v.getBigInt64(o, true);
  const conf = v.getBigUint64(o + 8, true);
  const exponent = v.getInt32(o + 16, true);
  const publishTime = Number(v.getBigInt64(o + 20, true));
  o += 20 + 8 + 8 + 8 + 8; // publish_time, prev_publish_time, ema_price, ema_conf
  const postedSlot = v.getBigUint64(o, true);
  return { feedId, price, conf, exponent, publishTime, postedSlot };
}

/** The price in cents (2 decimals), rounded half up. */
export function toCents(p: PythPrice): bigint {
  const shift = p.exponent + 2;
  if (shift >= 0) return p.price * 10n ** BigInt(shift);
  const d = 10n ** BigInt(-shift);
  return (p.price + d / 2n) / d;
}
