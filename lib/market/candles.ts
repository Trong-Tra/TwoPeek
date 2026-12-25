// Candles built from batches: each batch has one clearing price, so a candle is
// the open/high/low/close of the batch prices inside it. Rolled batches have no
// price and are counted, not plotted.

export type Tick = {
  /** Batch id. */
  id: bigint;
  price: bigint | null;
  volume: bigint;
  rolled: boolean;
  /** Warm-up history made on load, before this visit's batches. */
  warm?: boolean;
};

export type Candle = {
  key: bigint;
  open: bigint | null;
  high: bigint | null;
  low: bigint | null;
  close: bigint | null;
  volume: bigint;
  batches: number;
  rolled: number;
  warm: boolean;
};

/** Groups ticks (oldest first) into candles of `per` batches each, by batch id. */
export function toCandles(ticks: readonly Tick[], per: number): Candle[] {
  const P = BigInt(per);
  const out: Candle[] = [];
  for (const t of ticks) {
    const key = t.id / P;
    let c = out[out.length - 1];
    if (!c || c.key !== key) {
      c = { key, open: null, high: null, low: null, close: null, volume: 0n, batches: 0, rolled: 0, warm: true };
      out.push(c);
    }
    c.batches++;
    c.volume += t.volume;
    if (!t.warm) c.warm = false;
    if (t.rolled) c.rolled++;
    if (t.price === null) continue;
    if (c.open === null) c.open = t.price;
    if (c.high === null || t.price > c.high) c.high = t.price;
    if (c.low === null || t.price < c.low) c.low = t.price;
    c.close = t.price;
  }
  return out;
}
