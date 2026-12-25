"use client";

// The Orca pool a pair's batch leftover routes to, polled from RPC. Pools are
// on devnet; `?pools=local` reads a local validator instead (see
// scripts/orca-pools.mjs).
import { useEffect, useSyncExternalStore } from "react";
import { fetchAccount } from "@/lib/feed/rpc";
import type { MarketDef } from "@/lib/market/markets";
import { baseCents, decodeWhirlpool, type Whirlpool } from "@/lib/market/orca";
import { feedRpc } from "@/components/feed/useFeed";
import { poolsSource } from "./useMarket";

export type Venue = { pool: Whirlpool | null; cents: bigint | null; error: string | null };

const POLL_MS = 8000;
const EMPTY: Venue = { pool: null, cents: null, error: null };
const venues = new Map<string, Venue>();
const listeners = new Set<() => void>();
const polling = new Set<string>();

function poolsRpc(): string {
  const q = new URLSearchParams(location.search).get("poolsRpc");
  if (q) return q;
  return poolsSource() === "local" ? "http://127.0.0.1:8899" : feedRpc();
}

async function poll(d: MarketDef) {
  const prev = venues.get(d.pool) ?? EMPTY;
  try {
    const data = await fetchAccount(poolsRpc(), d.pool);
    if (!data) throw new Error("pool not found");
    const pool = decodeWhirlpool(data);
    venues.set(d.pool, { pool, cents: baseCents(pool, d.baseIsA, d.baseToken.decimals, d.quoteToken.decimals), error: null });
  } catch (e) {
    venues.set(d.pool, { ...prev, error: e instanceof Error ? e.message : String(e) });
  }
  listeners.forEach((l) => l());
}

export function useVenue(d: MarketDef): Venue {
  useEffect(() => {
    if (polling.has(d.pool)) return;
    polling.add(d.pool);
    void poll(d);
    setInterval(() => void poll(d), POLL_MS);
  }, [d]);
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => venues.get(d.pool) ?? EMPTY,
    () => EMPTY,
  );
}
