"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createReplay, type FeedSnapshot, type Replay } from "@/lib/feed/replay";
import { mockSource } from "@/lib/feed/mock";
import { DEFAULT_RPC, clusterOf, fetchWindow, latestSlot } from "@/lib/feed/rpc";
import { addSlot, emptyStats, type FeedStats, type StatsState } from "@/lib/feed/stats";
import { DEFAULT_SCHEDULE } from "@/lib/batch";

const SERVER: FeedSnapshot = { mode: "loading", current: null, recent: [], behindMs: null, error: null };

let replay: Replay | null = null;
/** Mock data by default while the UI is being built; NEXT_PUBLIC_FEED=live or `?feed=live` reads RPC. */
const LIVE_BUILD = process.env.NEXT_PUBLIC_FEED === "live";
let mock = !LIVE_BUILD;
let cluster = mock ? "mock" : "devnet";
let rpcUrl = DEFAULT_RPC;
let stats: StatsState = emptyStats();
const statsListeners = new Set<() => void>();
const EMPTY_STATS = emptyStats().stats;

/** One shared replay per page. Live RPC URL: `?rpc=` or NEXT_PUBLIC_RPC_URL, else public devnet. */
function getReplay(): Replay {
  if (!replay) {
    const q = new URLSearchParams(location.search);
    mock = !(LIVE_BUILD || q.get("feed") === "live" || q.has("rpc"));
    const url = q.get("rpc") ?? process.env.NEXT_PUBLIC_RPC_URL ?? DEFAULT_RPC;
    cluster = mock ? "mock" : clusterOf(url);
    rpcUrl = url;
    replay = createReplay(mock ? mockSource() : { latestSlot: () => latestSlot(url), fetchWindow: (s, n) => fetchWindow(url, s, n) });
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

/** True while the page runs on made-up slots and prices. */
export const feedIsMock = () => mock;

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
