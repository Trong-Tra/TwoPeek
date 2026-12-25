"use client";

// The Orca pool a batch's leftover would route to, polled from the feed's RPC.
import { useEffect, useSyncExternalStore } from "react";
import { fetchAccount } from "@/lib/feed/rpc";
import {
  DEVNET_SOL_USDC_POOL,
  decodeWhirlpool,
  poolCents,
  type Whirlpool,
} from "@/lib/market/orca";
import { feedCluster, feedRpc } from "@/components/feed/useFeed";

export type Venue = {
  pool: Whirlpool | null;
  cents: bigint | null;
  at: number | null;
  error: string | null;
};

const POLL_MS = 8000;
let venue: Venue = { pool: null, cents: null, at: null, error: null };
const listeners = new Set<() => void>();
let started = false;

async function poll() {
  try {
    if (feedCluster() !== "devnet")
      throw new Error("the Orca pool shown here is on devnet");
    const data = await fetchAccount(feedRpc(), DEVNET_SOL_USDC_POOL);
    if (!data) throw new Error("pool not found");
    const pool = decodeWhirlpool(data);
    venue = { pool, cents: poolCents(pool, 9, 6), at: Date.now(), error: null };
  } catch (e) {
    venue = { ...venue, error: e instanceof Error ? e.message : String(e) };
  }
  listeners.forEach((l) => l());
}

function start() {
  if (started) return;
  started = true;
  void poll();
  setInterval(() => void poll(), POLL_MS);
}

const EMPTY: Venue = { pool: null, cents: null, at: null, error: null };

export function useVenue(): Venue {
  useEffect(start, []);
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => venue,
    () => EMPTY,
  );
}
