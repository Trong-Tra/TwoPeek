// Decimal strings ↔ bigint base units, without floats.

/** "1.5" with 2 decimals → 150n. Null if not a plain non-negative decimal or too precise. */
export function parseUnits(s: string, decimals: number): bigint | null {
  const t = s.trim();
  if (!/^\d*(\.\d*)?$/.test(t) || t === "" || t === ".") return null;
  const [w, f = ""] = t.split(".");
  if (f.length > decimals) return null;
  return BigInt(w || "0") * 10n ** BigInt(decimals) + BigInt((f + "0".repeat(decimals)).slice(0, decimals) || "0");
}

/** 150n with 2 decimals → "1.50". */
export function formatUnits(v: bigint, decimals: number, keep = decimals): string {
  const neg = v < 0n;
  const a = neg ? -v : v;
  const d = 10n ** BigInt(decimals);
  const frac = (a % d).toString().padStart(decimals, "0").slice(0, keep);
  const whole = (a / d).toLocaleString("en-US");
  return `${neg ? "-" : ""}${whole}${keep ? `.${frac}` : ""}`;
}

/** An order's amount, written the way people type it, the same on every step: 1000n lots → "10", 150n → "1.5", 5n → "0.05". Dollars go through `formatUnits`, always with cents. */
export function formatAmount(lots: bigint): string {
  const frac = (lots % 100n).toString().padStart(2, "0").replace(/0+$/, "");
  return `${lots / 100n}${frac && `.${frac}`}`;
}
