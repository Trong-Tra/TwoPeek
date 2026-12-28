// Candles built from batches: each batch has one clearing price, so a candle is
// the open, high, low and close of the batch prices in its stretch of time.
// The market keeps one-hour candles; longer ones are put together from those.

export type Tick = {
  /** Batch id. */
  id: bigint;
  price: bigint | null;
  volume: bigint;
  /** Rolled batches have no price and don't show on the chart. */
  rolled: boolean;
};

export const HOUR = 3_600_000;

/**
 * Chart prices are in 10^-4 of the quote, finer than the cents orders use, so
 * the chart can follow a pool that moves less than a cent between swaps.
 */
export const CHART_PLACES = 4;
/** Chart units in one cent. */
export const PER_CENT = 100n;
/** A candle drawn in cents, in chart units. */
export const fromCents = (c: Candle): Candle => ({ ...c, open: c.open * PER_CENT, high: c.high * PER_CENT, low: c.low * PER_CENT, close: c.close * PER_CENT });

export type Candle = {
  /** When it opened, in ms. */
  start: number;
  open: bigint;
  high: bigint;
  low: bigint;
  close: bigint;
  volume: bigint;
};

const join = (a: Candle, b: Candle): Candle => ({
  start: a.start,
  open: a.open,
  high: b.high > a.high ? b.high : a.high,
  low: b.low < a.low ? b.low : a.low,
  close: b.close,
  volume: a.volume + b.volume,
});

/** Adds one price at time `ms` to one-hour candles, oldest first. A late price counts in the newest one. */
export function addPrice(hours: readonly Candle[], ms: number, price: bigint, volume: bigint): Candle[] {
  const start = Math.floor(ms / HOUR) * HOUR;
  const c = { start, open: price, high: price, low: price, close: price, volume };
  const last = hours[hours.length - 1];
  return last && start <= last.start ? [...hours.slice(0, -1), join(last, c)] : [...hours, c];
}

/** Joins one-hour candles into candles of `span` hours, starting at midnight UTC. */
export function groupHours(hours: readonly Candle[], span: number): Candle[] {
  const len = span * HOUR;
  const out: Candle[] = [];
  for (const h of hours) {
    const start = Math.floor(h.start / len) * len;
    const last = out[out.length - 1];
    if (last?.start === start) out[out.length - 1] = join(last, h);
    else out.push({ ...h, start });
  }
  return out;
}
