"use client";

// Client store for /app, one market engine per pair. Real slots (from the
// shared replay) drive every pair; each pair's Pyth price is polled from RPC
// (or made up in mock mode). The pair list is loaded from
// public/data/pools.<source>.json; without it, SOL/USDC alone.
import { useEffect, useSyncExternalStore } from "react";
import { DEFAULT_SCHEDULE as S } from "@/lib/batch";
import { mockHistory, mockPrice } from "@/lib/feed/mock";
import { fetchAccount } from "@/lib/feed/rpc";
import { emptyMarket, onPrice, onSlot, seal, type Market, type NewOrder } from "@/lib/market/engine";
import { FALLBACK, marketsFrom, type MarketDef, type PoolsFile } from "@/lib/market/markets";
import { decodePriceUpdate, toCents } from "@/lib/market/pyth";
import { feedCluster, feedIsMock, feedReplay, feedRpc } from "@/components/feed/useFeed";

const PRICE_MS = 4000;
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

const emit = () => listeners.forEach((l) => l());
const EMPTY = emptyMarket();
const get = (pair: string) => markets.get(pair) ?? EMPTY;
const set = (pair: string, m: Market) => {
  if (markets.get(pair) === m) return;
  markets.set(pair, m);
  emit();
};

/** Which pools file to read: `?pools=` (e.g. local), else the feed's cluster. */
export function poolsSource(): string {
  return new URLSearchParams(location.search).get("pools") ?? feedCluster();
}

async function loadDefs() {
  if (feedIsMock()) return;
  try {
    const r = await fetch(`/data/pools.${poolsSource()}.json`);
    defs = marketsFrom(r.ok ? ((await r.json()) as PoolsFile) : null);
  } catch {
    defs = FALLBACK;
  }
  emit();
}

async function pollPrice(d: MarketDef) {
  if (feedIsMock()) {
    const now = Date.now();
    let m = get(d.pair);
    if (!m.hours.length) m = { ...m, hours: mockHistory(now, HISTORY_HOURS) };
    set(d.pair, onPrice(m, S, mockPrice(now), Math.floor(now / 1000)));
    return;
  }
  if (!d.pyth) return;
  try {
    const data = await fetchAccount(feedRpc(), d.pyth);
    if (!data) throw new Error("price account not found");
    const p = decodePriceUpdate(data);
    errors.set(d.pair, null);
    set(d.pair, onPrice(get(d.pair), S, toCents(p), p.publishTime));
  } catch (e) {
    errors.set(d.pair, e instanceof Error ? e.message : String(e));
    emit();
  }
}

function start() {
  if (started) return;
  started = true;
  const r = feedReplay();
  r.subscribe(() => {
    const cur = r.getSnapshot().current;
    if (cur) for (const d of defs) set(d.pair, onSlot(get(d.pair), S, cur));
  });
  void r.start();
  void loadDefs().then(() => {
    const poll = () => defs.forEach((d) => void pollPrice(d));
    poll();
    setInterval(poll, PRICE_MS);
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
