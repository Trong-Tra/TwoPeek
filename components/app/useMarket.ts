"use client";

// Client store for /app: feeds real slots (from the shared replay) and the
// Pyth SOL/USD price (polled from RPC) into the pure market engine.
import { useEffect, useSyncExternalStore } from "react";
import { DEFAULT_SCHEDULE as S } from "@/lib/batch";
import { mockHistory, mockPrice } from "@/lib/feed/mock";
import { fetchAccount } from "@/lib/feed/rpc";
import { emptyMarket, onPrice, onSlot, seal, type Market, type NewOrder } from "@/lib/market/engine";
import { SOL_USD_FEED, decodePriceUpdate, toCents } from "@/lib/market/pyth";
import { feedIsMock, feedReplay, feedRpc } from "@/components/feed/useFeed";

const PRICE_MS = 4000;
/** Enough for a wide chart of 8-hour candles. */
const HISTORY_HOURS = 1500;

let market: Market = emptyMarket();
let priceError: string | null = null;
const listeners = new Set<() => void>();
let started = false;
let n = 0;

const emit = () => listeners.forEach((l) => l());
const set = (m: Market) => {
  if (m === market) return;
  market = m;
  emit();
};

async function pollPrice() {
  if (feedIsMock()) {
    const now = Date.now();
    if (!market.hours.length) market = { ...market, hours: mockHistory(now, HISTORY_HOURS) };
    set(onPrice(market, S, mockPrice(now), Math.floor(now / 1000)));
    return;
  }
  try {
    const data = await fetchAccount(feedRpc(), SOL_USD_FEED);
    if (!data) throw new Error("price account not found");
    const p = decodePriceUpdate(data);
    priceError = null;
    set(onPrice(market, S, toCents(p), p.publishTime));
  } catch (e) {
    priceError = e instanceof Error ? e.message : String(e);
    emit();
  }
}

function start() {
  if (started) return;
  started = true;
  const r = feedReplay();
  r.subscribe(() => {
    const cur = r.getSnapshot().current;
    if (cur) set(onSlot(market, S, cur));
  });
  void r.start();
  void pollPrice();
  setInterval(() => void pollPrice(), PRICE_MS);
}

const EMPTY = emptyMarket();

export function useMarket(): Market {
  useEffect(start, []);
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => market,
    () => EMPTY,
  );
}

/** The market right now, for drawing loops that run outside React. */
export const marketNow = () => market;

export const marketPriceError = () => priceError;

const toHex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");

/** Hashes the order with a fresh salt (in this browser) and seals it into the open batch. Returns the order's id. */
export async function sealOrder(o: Omit<NewOrder, "hash">): Promise<string> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  const msg = `${o.side}|${o.size}|${o.limit}|${salt}`;
  const hash = toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(msg)));
  const id = `o${++n}`;
  set(seal(market, S, { ...o, hash }, id));
  return id;
}
