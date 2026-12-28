// Real hourly candles for a mainnet pool, from GeckoTerminal's public API,
// which records every swap in the pool. Prices arrive as decimals in USD; the
// chart keeps 10^-4 USD and volume in lots of 0.01 base, so they are converted here.
import { CHART_PLACES, HOUR, type Candle } from "./candles";

/** At most 1000 hours (about six weeks), oldest dropped. */
export const historyUrl = (pool: string) =>
  `https://api.geckoterminal.com/api/v2/networks/solana/pools/${pool}/ohlcv/hour?aggregate=1&limit=1000&currency=usd&token=base`;

export type Gecko = { data?: { attributes?: { ohlcv_list?: number[][] } } };

const units = (usd: number) => BigInt(Math.round(usd * 10 ** CHART_PLACES));

/** GeckoTerminal's answer as one-hour candles, oldest first. Rows that don't parse are skipped. */
export function parseHistory(body: Gecko): Candle[] {
  const rows = body.data?.attributes?.ohlcv_list ?? [];
  const out: Candle[] = [];
  for (const r of rows) {
    const [t, o, h, l, c, usd] = r;
    if (![t, o, h, l, c, usd].every(Number.isFinite) || c <= 0) continue;
    out.push({
      start: Math.floor((t * 1000) / HOUR) * HOUR,
      open: units(o),
      high: units(h),
      low: units(l),
      close: units(c),
      // USD traded, as lots of 0.01 base at the hour's close.
      volume: BigInt(Math.round((usd / c) * 100)),
    });
  }
  return out.sort((a, b) => a.start - b.start);
}

/**
 * One flat hourly candle per hour from `sinceMs` to `nowMs`, at `price` (chart units), with no
 * volume. For a pool whose price can only change in a transaction: since its
 * last one, the price has been the current one the whole time.
 */
export function flatSince(sinceMs: number, nowMs: number, price: bigint): Candle[] {
  const out: Candle[] = [];
  for (let t = Math.floor(sinceMs / HOUR) * HOUR; t <= nowMs; t += HOUR) {
    out.push({ start: t, open: price, high: price, low: price, close: price, volume: 0n });
  }
  return out;
}

/** Real history first, then any newer hours the page has made itself. */
export function withHistory(history: readonly Candle[], hours: readonly Candle[]): Candle[] {
  const last = history.at(-1)?.start ?? -Infinity;
  return [...history, ...hours.filter((h) => h.start > last)];
}
