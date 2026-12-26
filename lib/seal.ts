// The sealed-order hash, byte for byte as the program computes it
// (program/programs/twopeek/src/order.rs, order_hash):
// sha256(owner ‖ market ‖ side ‖ size u64 LE ‖ limit u64 LE ‖ salt).
// Pure; uses Web Crypto, which browsers and Node both have.

export const SIDE = { buy: 0, sell: 1 } as const;

function u64le(n: bigint): Uint8Array {
  if (n < 0n || n >= 1n << 64n) throw new RangeError("not a u64");
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, n, true);
  return b;
}

/** `owner` and `market` are the 32 raw key bytes; `salt` is 32 random bytes kept by the user. */
export async function orderHash(owner: Uint8Array, market: Uint8Array, side: keyof typeof SIDE, size: bigint, limit: bigint, salt: Uint8Array): Promise<Uint8Array> {
  if (owner.length !== 32 || market.length !== 32 || salt.length !== 32) throw new RangeError("keys and salt are 32 bytes");
  const msg = new Uint8Array(32 + 32 + 1 + 8 + 8 + 32);
  msg.set(owner, 0);
  msg.set(market, 32);
  msg[64] = SIDE[side];
  msg.set(u64le(size), 65);
  msg.set(u64le(limit), 73);
  msg.set(salt, 81);
  return new Uint8Array(await crypto.subtle.digest("SHA-256", msg));
}
