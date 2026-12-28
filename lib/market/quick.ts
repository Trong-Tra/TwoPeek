// The amounts offered as one-tap choices on the order form. SOL, ETH and BTC
// keep the hand-picked ones; any other token gets amounts worth about the same
// in USDC as SOL's, rounded to a 1, 2 or 5, and never below one lot (0.01).

export type Quick = { start: string; picks: string[] };

const HAND: Record<string, Quick> = {
  SOL: { start: "1.5", picks: ["0.5", "1", "5", "10"] },
  ETH: { start: "0.5", picks: ["0.1", "0.5", "1", "2"] },
  BTC: { start: "0.05", picks: ["0.01", "0.05", "0.1", "0.5"] },
};

/** About $60 a unit, like one SOL. */
const UNIT_USD = 60;

/** The nearest 1, 2 or 5 times a power of ten, at least 0.01, as a plain decimal. */
function nice(x: number): string {
  if (!(x > 0.01)) return "0.01";
  const p = 10 ** Math.floor(Math.log10(x));
  const m = x / p;
  const step = m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10;
  const v = step * p;
  return v >= 1 ? String(Math.round(v)) : v.toFixed(Math.min(2, Math.max(0, -Math.floor(Math.log10(v)))));
}

/** Quick amounts for `base` at `cents` per token (null until a price arrives). */
export function quickAmounts(base: string, cents: bigint | null): Quick {
  if (HAND[base]) return HAND[base];
  if (cents === null || cents <= 0n) return HAND.SOL;
  const unit = (UNIT_USD * 100) / Number(cents);
  const picks = [...new Set([unit / 2, unit, unit * 5, unit * 10].map(nice))];
  return { start: nice(unit * 1.5), picks };
}
