// Real hourly candles for a mainnet pool, from GeckoTerminal's public API,
// which records every swap in the pool. Prices arrive as decimals in USD; the
// chart keeps cents and volume in lots of 0.01 base, so they are converted here.
import { HOUR, type Candle } from "./candles";

/** At most 1000 hours (about six weeks), oldest dropped. */
export const historyUrl = (pool: string) =>
  `https://api.geckoterminal.com/api/v2/networks/solana/pools/${pool}/ohlcv/hour?aggregate=1&limit=1000&currency=usd&token=base`;

export type Gecko = { data?: { attributes?: { ohlcv_list?: number[][] } } };

const cents = (usd: number) => BigInt(Math.round(usd * 100));

/** GeckoTerminal's answer as one-hour candles, oldest first. Rows that don't parse are skipped. */
export function parseHistory(body: Gecko): Candle[] {
  const rows = body.data?.attributes?.ohlcv_list ?? [];
  const out: Candle[] = [];
  for (const r of rows) {
    const [t, o, h, l, c, usd] = r;
    if (![t, o, h, l, c, usd].every(Number.isFinite) || c <= 0) continue;
    out.push({
      start: Math.floor((t * 1000) / HOUR) * HOUR,
      open: cents(o),
      high: cents(h),
      low: cents(l),
      close: cents(c),
      // USD traded, as lots of 0.01 base at the hour's close.
      volume: BigInt(Math.round((usd / c) * 100)),
    });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Real history first, then any newer hours the page has made itself. */
export function withHistory(history: readonly Candle[], hours: readonly Candle[]): Candle[] {
  const last = history.at(-1)?.start ?? -Infinity;
  return [...history, ...hours.filter((h) => h.start > last)];
}
