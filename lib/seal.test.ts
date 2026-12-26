import { describe, expect, it } from "vitest";
import { orderHash } from "./seal";

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

describe("order hash", () => {
  it("matches the program's pinned hash (order.rs, order_hash_is_pinned)", async () => {
    const h = await orderHash(new Uint8Array(32).fill(1), new Uint8Array(32).fill(2), "buy", 150n, 1_420_000n, new Uint8Array(32).fill(7));
    expect(hex(h)).toBe("a8d53aadfa8b8afc1703b4aa95dc95fbfa4ae2c6aad16f09a715ab44a11e0981");
  });

  it("changes with every field", async () => {
    const k = new Uint8Array(32).fill(1);
    const base = hex(await orderHash(k, k, "buy", 1n, 1n, k));
    expect(hex(await orderHash(k, k, "sell", 1n, 1n, k))).not.toBe(base);
    expect(hex(await orderHash(k, k, "buy", 2n, 1n, k))).not.toBe(base);
    expect(hex(await orderHash(k, k, "buy", 1n, 2n, k))).not.toBe(base);
  });
});
