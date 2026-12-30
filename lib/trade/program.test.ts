import { describe, expect, it } from "vitest";
import { address, getAddressEncoder } from "@solana/kit";
import { batchById } from "../batch";
import { batchOpeningFrom, decodeBatch, decodeCommitment, decodeTokenAccount, decodeTrader, perLot, windowOf } from "./program";

const S = { leaderSpan: 4n, perLeader: 2n, revealLen: 6n };
const enc = getAddressEncoder();
const A = address("7Vr7KkVocxv8FWqLYSkr5HB8JDrdmmUNLFQKrZuxgvhA");
const B = address("Dc411nBfKAMBsPWAB4kjmAT5AkXgRCpxmTCGEWjhC1Xv");

/** Little-endian bytes, as Anchor lays accounts out. */
function bytes(...parts: (Uint8Array | number | bigint | [number, "u16" | "u32"])[]): Uint8Array {
  const out: number[] = [];
  for (const p of parts) {
    if (p instanceof Uint8Array) out.push(...p);
    else if (typeof p === "number") out.push(p);
    else if (typeof p === "bigint") for (let i = 0n; i < 8n; i++) out.push(Number((p >> (8n * i)) & 0xffn));
    else for (let i = 0; i < (p[1] === "u16" ? 2 : 4); i++) out.push((p[0] >> (8 * i)) & 0xff);
  }
  return new Uint8Array(out);
}
const disc = new Uint8Array(8);
const key = (a: string) => new Uint8Array(enc.encode(address(a)));

describe("batch windows", () => {
  it("match the app's schedule maths", () => {
    for (const id of [1n, 7n, 134705224n]) {
      const w = windowOf(id, S);
      const b = batchById({ leaderSpan: 4, perLeader: 2, revealLen: 6 }, id);
      expect([w.commitStart, w.commitEnd, w.revealEnd]).toEqual([b.commitStart, b.commitEnd, b.revealEnd]);
    }
  });

  it("finds the first batch whose commit window opens at or after a slot", () => {
    // 4-2-6: batch 10 takes orders in slots 38..41, batch 11 in 42..45.
    expect(batchOpeningFrom(38n, S)).toBe(10n);
    expect(batchOpeningFrom(39n, S)).toBe(11n);
    expect(batchOpeningFrom(42n, S)).toBe(11n);
    for (let slot = 30n; slot < 60n; slot++) {
      const id = batchOpeningFrom(slot, S);
      expect(windowOf(id, S).commitStart).toBeGreaterThanOrEqual(slot);
      expect(windowOf(id - 1n, S).commitStart).toBeLessThan(slot);
    }
  });
});

describe("accounts", () => {
  it("reads a batch", () => {
    const order = [0, 150n, 606700n, 20n, 1300000000n, 79000000n] as const;
    const d = bytes(disc, key(B), 9n, 1, [1, "u16"], [1, "u32"], ...order, 606000n, 20n, 0n, 0, 538820950n, 255);
    expect(decodeBatch(d)).toEqual({
      id: 9n,
      state: 1,
      commits: 1,
      orders: [{ side: 0, size: 150n, limit: 606700n, fill: 20n, routedBase: 1300000000n, routedQuote: 79000000n }],
      price: 606000n,
      volume: 20n,
      longSide: 0,
      routeBy: 538820950n,
    });
  });

  it("reads a commitment and a trader record", () => {
    const c = bytes(disc, key(B), key(A), key(B), 12n, new Uint8Array(32), 99n, 1, 3, 254);
    expect(decodeCommitment(c)).toEqual({ owner: A, payer: B, batch: 12n, state: 1, index: 3 });
    expect(decodeTrader(bytes(disc, key(A), key(B), 255))).toEqual({ owner: A, key: B });
  });

  it("reads a token account's amount and approval", () => {
    const d = new Uint8Array(165);
    const v = new DataView(d.buffer);
    v.setBigUint64(64, 5_000_000n, true);
    expect(decodeTokenAccount(d)).toEqual({ amount: 5_000_000n, delegate: null, delegated: 0n });
    v.setUint32(72, 1, true);
    d.set(key(A), 76);
    v.setBigUint64(121, 1n << 63n, true);
    expect(decodeTokenAccount(d)).toEqual({ amount: 5_000_000n, delegate: A, delegated: 1n << 63n });
  });
});

describe("prices", () => {
  it("turns cents per whole token into quote atoms per lot of 0.01", () => {
    // $60.67 a SOL is $0.6067 a lot: 606,700 atoms of a 6-decimal USDC.
    expect(perLot(6067n, 6)).toBe(606_700n);
    expect(perLot(1n, 4)).toBe(1n);
  });
});
