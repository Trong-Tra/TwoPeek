"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createReplay, type FeedSnapshot, type Replay } from "@/lib/feed/replay";
import { DEFAULT_RPC, clusterOf, fetchWindow, latestSlot } from "@/lib/feed/rpc";
import { addSlot, emptyStats, type FeedStats, type StatsState } from "@/lib/feed/stats";
import { DEFAULT_SCHEDULE } from "@/lib/batch";

const SERVER: FeedSnapshot = { mode: "loading", current: null, recent: [], behindMs: null, error: null };

let replay: Replay | null = null;
let cluster = "devnet";
let rpcUrl = DEFAULT_RPC;
let stats: StatsState = emptyStats();
const statsListeners = new Set<() => void>();
const EMPTY_STATS = emptyStats().stats;

/** One shared replay per page. RPC URL: `?rpc=` or NEXT_PUBLIC_RPC_URL, else public mainnet. */
function getReplay(): Replay {
  if (!replay) {
    const url = new URLSearchParams(location.search).get("rpc") ?? process.env.NEXT_PUBLIC_RPC_URL ?? DEFAULT_RPC;
    cluster = clusterOf(url);
    rpcUrl = url;
    replay = createReplay({ latestSlot: () => latestSlot(url), fetchWindow: (s, n) => fetchWindow(url, s, n) });
    const r = replay;
    r.subscribe(() => {
      const cur = r.getSnapshot().current;
      if (!cur) return;
      const next = addSlot(stats, cur, DEFAULT_SCHEDULE);
      if (next !== stats) {
        stats = next;
        statsListeners.forEach((l) => l());
      }
    });
  }
  return replay;
}

const noop = () => () => {};

/** The page's shared replay (client only). */
export const feedReplay = () => getReplay();

/** The RPC URL the feed reads (client only). */
export const feedRpc = () => {
  getReplay();
  return rpcUrl;
};

/** Which cluster the feed reads (client only). */
export const feedCluster = () => cluster;

export function useFeed(): FeedSnapshot {
  useEffect(() => {
    void getReplay().start();
  }, []);
  return useSyncExternalStore(
    typeof window === "undefined" ? noop : (fn) => getReplay().subscribe(fn),
    () => (typeof window === "undefined" ? SERVER : getReplay().getSnapshot()),
    () => SERVER,
  );
}

/** Running stats over the real slots watched on this page. */
export function useFeedStats(): FeedStats {
  useEffect(() => {
    void getReplay().start();
  }, []);
  return useSyncExternalStore(
    (fn) => {
      getReplay();
      statsListeners.add(fn);
      return () => statsListeners.delete(fn);
    },
    () => stats.stats,
    () => EMPTY_STATS,
  );
}
