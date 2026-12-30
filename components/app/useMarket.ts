"use client";

// Client store for /app, one market engine per pair. Real slots (from the
// shared replay) drive every pair; each pair's price is read from its Orca
// pool on the chosen network (or made up in mock mode). The pair list is
// loaded from public/data/pools.<network>.json; without it, SOL/USDC alone.
// Switching network starts every pair over.
import { useEffect, useSyncExternalStore } from "react";
import { DEFAULT_SCHEDULE as S } from "@/lib/batch";
import { mockHistory, mockPrice } from "@/lib/feed/mock";
import { fetchAccount, lastActivity } from "@/lib/feed/rpc";
import { emptyMarket, onPrice, onSlot, putOrder, seal, type Market, type MyOrder, type NewOrder } from "@/lib/market/engine";
import { FALLBACK, marketsFrom, type MarketDef, type PoolsFile } from "@/lib/market/markets";
import { CHART_PLACES, fromCents, HOUR, PER_CENT, type Candle } from "@/lib/market/candles";
import { flatSince, historyUrl, parseHistory, withHistory, type Gecko } from "@/lib/market/history";
import { baseCents, decodeWhirlpool } from "@/lib/market/orca";
import { feedCluster, feedIsMock, feedReplay, feedRpc, subscribeFeed, subscribeNetwork } from "@/components/feed/useFeed";

/**
 * How often the pair on screen is read. A mainnet pool moves every few seconds,
 * so once a second keeps the chart close to it; devnet pools rarely move.
 */
const priceMs = () => (feedCluster() === "mainnet" ? 1000 : 4000);
/** Enough for a wide chart of 8-hour candles. */
const HISTORY_HOURS = 1500;
/** The pair a caller gets when it names none. */
export const DEFAULT_PAIR = FALLBACK[0].pair;

let defs: MarketDef[] = FALLBACK;
const markets = new Map<string, Market>();
const errors = new Map<string, string | null>();
const listeners = new Set<() => void>();
let started = false;
let n = 0;
/** Bumped on every network switch, so answers from the old network are dropped. */
let epoch = 0;

const emit = () => listeners.forEach((l) => l());
const EMPTY = emptyMarket();
const get = (pair: string) => markets.get(pair) ?? EMPTY;
const set = (pair: string, m: Market) => {
  if (markets.get(pair) === m) return;
  markets.set(pair, m);
  emit();
};

/** Which pools file to read: `?pools=` (e.g. local), else the feed's network. */
export function poolsSource(): string {
  return new URLSearchParams(location.search).get("pools") ?? feedCluster();
}

/** The day the pools file was written, for the depths it gives. */
let asOf: string | undefined;

async function loadDefs() {
  if (feedIsMock()) return;
  const e = epoch;
  let file: PoolsFile | null = null;
  try {
    const r = await fetch(`/data/pools.${poolsSource()}.json`);
    file = r.ok ? ((await r.json()) as PoolsFile) : null;
  } catch {}
  if (e !== epoch) return;
  defs = marketsFrom(file);
  asOf = file?.asOf;
  emit();
}

/** When the pair list's pool depths were taken (client only). */
export const marketsAsOf = () => asOf;

async function pollPrice(d: MarketDef) {
  if (feedIsMock()) {
    const now = Date.now();
    let m = get(d.pair);
    if (!m.hours.length) m = { ...m, hours: mockHistory(now, HISTORY_HOURS).map(fromCents) };
    set(d.pair, onPrice(m, S, mockPrice(now), Math.floor(now / 1000)));
    return;
  }
  const e = epoch;
  try {
    const data = await fetchAccount(feedRpc(), d.pool);
    if (!data) throw new Error("pool not found");
    const pool = decodeWhirlpool(data);
    const fine = baseCents(pool, d.baseIsA, d.baseToken.decimals, d.quoteToken.decimals, CHART_PLACES);
    if (e !== epoch) return;
    errors.set(d.pair, null);
    set(d.pair, { ...onPrice(get(d.pair), S, fine / PER_CENT, Math.floor(Date.now() / 1000), fine), pool });
  } catch (err) {
    if (e !== epoch) return;
    errors.set(d.pair, err instanceof Error ? err.message : String(err));
    emit();
  }
}

/** Fetched once per pool and page: GeckoTerminal allows a few calls a minute. */
const histories = new Map<string, Candle[]>();

const KEEP_MS = 10 * 60_000;

/** A GET answer, kept in this tab for ten minutes so a reload doesn't ask again. */
async function cachedJson(url: string): Promise<unknown> {
  const key = `twopeek.cache:${url}`;
  try {
    const hit = JSON.parse(sessionStorage.getItem(key) ?? "null") as { at: number; body: unknown } | null;
    if (hit && Date.now() - hit.at < KEEP_MS) return hit.body;
  } catch {}
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const body: unknown = await r.json();
  try {
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), body }));
  } catch {}
  return body;
}

/** Where the pool's past comes from: GeckoTerminal on mainnet; on devnet, the chain itself (see devnetHistory). */
async function fetchHistory(d: MarketDef): Promise<Candle[]> {
  if (feedCluster() === "mainnet") return parseHistory((await cachedJson(historyUrl(d.pool))) as Gecko);
  return devnetHistory(d);
}

/**
 * A pool's price only changes in a transaction on it, so since its last one
 * the price has been today's: flat candles from then to now. TwoPeek's test
 * pools haven't been traded since they opened, so that is their whole life.
 * Capped to the chart's length.
 */
async function devnetHistory(d: MarketDef): Promise<Candle[]> {
  const url = feedRpc();
  const [since, data] = await Promise.all([lastActivity(url, d.pool), fetchAccount(url, d.pool)]);
  if (since === null || !data) return [];
  const fine = baseCents(decodeWhirlpool(data), d.baseIsA, d.baseToken.decimals, d.quoteToken.decimals, CHART_PLACES);
  const now = Date.now();
  return flatSince(Math.max(since, now - HISTORY_HOURS * HOUR), now, fine);
}

/** A pair's past hourly candles, put under whatever the page has drawn so far. */
async function loadHistory(d: MarketDef) {
  if (feedIsMock()) return;
  const e = epoch;
  try {
    let history = histories.get(d.pool);
    if (!history) {
      history = await fetchHistory(d);
      if (e !== epoch) return;
      histories.set(d.pool, history);
    }
    if (e !== epoch || !history.length) return;
    const m = get(d.pair);
    set(d.pair, { ...m, hours: withHistory(history, m.hours) });
  } catch {
    // The chart simply starts from what this page sees.
  }
}

/** The pair on screen. Only it is polled: two dozen pools every few seconds would wear out a free RPC. */
let watched = DEFAULT_PAIR;
const watchedDef = () => defs.find((d) => d.pair === watched) ?? defs[0];

const pollWatched = () => void pollPrice(watchedDef());
const loadAll = () => {
  void loadHistory(watchedDef());
  pollWatched();
};

/** Shows `pair`: reads its price now and its history the first time. */
export function watchPair(pair: string) {
  if (pair === watched) return;
  watched = pair;
  if (started) loadAll();
}

function start() {
  if (started) return;
  started = true;
  subscribeFeed(() => {
    const cur = feedReplay().getSnapshot().current;
    if (cur) for (const d of defs) set(d.pair, onSlot(get(d.pair), S, cur));
  });
  subscribeNetwork(() => {
    epoch++;
    markets.clear();
    errors.clear();
    defs = FALLBACK;
    asOf = undefined;
    emit();
    void loadDefs().then(loadAll);
  });
  void feedReplay().start();
  void loadDefs().then(() => {
    loadAll();
    // One read at a time, and none while the tab is hidden.
    const tick = async () => {
      if (document.visibilityState === "visible") await pollPrice(watchedDef());
      setTimeout(tick, priceMs());
    };
    setTimeout(tick, priceMs());
  });
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** The pairs on offer. */
export function useMarkets(): MarketDef[] {
  useEffect(start, []);
  return useSyncExternalStore(
    subscribe,
    () => defs,
    () => FALLBACK,
  );
}

export function useMarket(pair: string = DEFAULT_PAIR): Market {
  useEffect(start, []);
  return useSyncExternalStore(
    subscribe,
    () => get(pair),
    () => EMPTY,
  );
}

/** A pair's market right now, for drawing loops that run outside React. */
export const marketNow = (pair: string = DEFAULT_PAIR) => get(pair);

export const marketPriceError = (pair: string = DEFAULT_PAIR) => errors.get(pair) ?? null;

const toHex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");

/** Hashes the order with a fresh salt (in this browser) and seals it into the pair's open batch. Returns the order's id. */
export async function sealOrder(o: Omit<NewOrder, "hash">, pair: string = DEFAULT_PAIR): Promise<string> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  const msg = `${pair}|${o.side}|${o.size}|${o.limit}|${salt}`;
  const hash = toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(msg)));
  const id = `o${++n}`;
  set(pair, seal(get(pair), S, { ...o, hash }, id));
  return id;
}

/** A real order, as the chain moves it on (see useTrade). */
export function putRealOrder(pair: string, o: MyOrder) {
  set(pair, putOrder(get(pair), o));
}
