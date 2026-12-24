"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createReplay, type FeedSnapshot, type Replay } from "@/lib/feed/replay";
import { DEFAULT_RPC, clusterOf, fetchWindow, latestSlot } from "@/lib/feed/rpc";

const SERVER: FeedSnapshot = { mode: "loading", current: null, recent: [], behindMs: null, error: null };

let replay: Replay | null = null;
let cluster = "devnet";

/** One shared replay per page. RPC URL: `?rpc=` or NEXT_PUBLIC_RPC_URL, else public mainnet. */
function getReplay(): Replay {
  if (!replay) {
    const url = new URLSearchParams(location.search).get("rpc") ?? process.env.NEXT_PUBLIC_RPC_URL ?? DEFAULT_RPC;
    cluster = clusterOf(url);
    replay = createReplay({ latestSlot: () => latestSlot(url), fetchWindow: (s, n) => fetchWindow(url, s, n) });
  }
  return replay;
}

const noop = () => () => {};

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
