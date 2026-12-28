"use client";

// The page's one feed of real slots, from the network chosen on /app (devnet
// or mainnet). Switching network stops the old replay and starts a new one;
// subscribers stay subscribed. `?feed=mock` (or NEXT_PUBLIC_FEED=mock) runs on
// made-up slots instead, for a demo with no network.
import { useEffect, useSyncExternalStore } from "react";
import { createReplay, type FeedSnapshot, type Replay } from "@/lib/feed/replay";
import { mockSource } from "@/lib/feed/mock";
import { clusterOf, fetchWindow, latestSlot } from "@/lib/feed/rpc";
import { addSlot, emptyStats, type FeedStats, type StatsState } from "@/lib/feed/stats";
import { DEFAULT_SCHEDULE } from "@/lib/batch";
import { DEFAULT_NETWORK, PUBLIC_RPC, pickNetwork, type Network } from "@/lib/market/networks";

const SERVER: FeedSnapshot = { mode: "loading", current: null, recent: [], behindMs: null, error: null };
const SAVED = "twopeek.network";

/** Set at build time to pin an RPC per network. */
const ENV_RPC: Record<Network, string | undefined> = {
  devnet: process.env.NEXT_PUBLIC_RPC_DEVNET,
  mainnet: process.env.NEXT_PUBLIC_RPC_MAINNET,
};

let replay: Replay | null = null;
let unhook: (() => void) | null = null;
let ready = false;
let mock = false;
let network: Network = DEFAULT_NETWORK;
/** `?rpc=` overrides both networks, for testing against another endpoint. */
let rpcOverride: string | null = null;
let stats: StatsState = emptyStats();
const feedListeners = new Set<() => void>();
const statsListeners = new Set<() => void>();
const networkListeners = new Set<() => void>();
const EMPTY_STATS = emptyStats().stats;

const rpcUrl = () => rpcOverride ?? ENV_RPC[network] ?? PUBLIC_RPC[network];

function build() {
  const url = rpcUrl();
  const r = createReplay(mock ? mockSource() : { latestSlot: () => latestSlot(url), fetchWindow: (s, n) => fetchWindow(url, s, n) });
  replay = r;
  unhook = r.subscribe(() => {
    const cur = r.getSnapshot().current;
    if (cur) {
      const next = addSlot(stats, cur, DEFAULT_SCHEDULE);
      if (next !== stats) {
        stats = next;
        statsListeners.forEach((l) => l());
      }
    }
    feedListeners.forEach((l) => l());
  });
}

/** Reads the address and the saved choice once, in the browser; the server keeps the defaults. */
function init() {
  if (ready || typeof window === "undefined") return;
  getReplay();
}

function getReplay(): Replay {
  if (!ready) {
    ready = true;
    const q = new URLSearchParams(location.search);
    mock = process.env.NEXT_PUBLIC_FEED === "mock" || q.get("feed") === "mock";
    rpcOverride = q.get("rpc");
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(SAVED);
    } catch {}
    network = pickNetwork(q.get("net"), saved);
    build();
  }
  return replay!;
}

/** Moves the page to another network: a fresh replay, fresh stats, and the choice kept for next time. */
export function setNetwork(n: Network) {
  getReplay();
  if (n === network) return;
  replay?.stop();
  unhook?.();
  network = n;
  stats = emptyStats();
  try {
    localStorage.setItem(SAVED, n);
  } catch {}
  const u = new URL(location.href);
  u.searchParams.set("net", n);
  history.replaceState(history.state, "", u);
  build();
  void replay!.start();
  networkListeners.forEach((l) => l());
  feedListeners.forEach((l) => l());
  statsListeners.forEach((l) => l());
}

const noop = () => () => {};

/** The page's current replay (client only). It changes when the network does. */
export const feedReplay = () => getReplay();

/** Calls `fn` on every new slot, whichever network it comes from. */
export function subscribeFeed(fn: () => void) {
  getReplay();
  feedListeners.add(fn);
  return () => feedListeners.delete(fn);
}

/** Calls `fn` after the network changes. */
export function subscribeNetwork(fn: () => void) {
  networkListeners.add(fn);
  return () => networkListeners.delete(fn);
}

/** The RPC URL the feed reads (client only). */
export const feedRpc = () => {
  getReplay();
  return rpcUrl();
};

/** Which network the feed reads (client only): devnet, mainnet, or another cluster's name with `?rpc=`. */
export const feedCluster = () => {
  init();
  if (mock) return "mock";
  return rpcOverride ? clusterOf(rpcOverride) : network;
};

/** The chosen network (client only). */
export const feedNetwork = () => {
  init();
  return network;
};

/** True while the page runs on made-up slots and prices. */
export const feedIsMock = () => {
  init();
  return mock;
};

export function useFeed(): FeedSnapshot {
  useEffect(() => {
    void getReplay().start();
  }, []);
  return useSyncExternalStore(
    typeof window === "undefined" ? noop : subscribeFeed,
    () => (typeof window === "undefined" ? SERVER : getReplay().getSnapshot()),
    () => SERVER,
  );
}

const unchanging = () => () => {};

/** True on made-up data. The server can't know, and assumes real (the default), so nothing changes on load. */
export const useIsMock = () => useSyncExternalStore(unchanging, feedIsMock, () => false);

/** The feed's network name, from after hydration; the server draws the default. */
export const useCluster = () => useSyncExternalStore(subscribeNetwork, feedCluster, () => DEFAULT_NETWORK as string);

/** The chosen network, for the switch. */
export function useNetwork(): Network {
  return useSyncExternalStore(subscribeNetwork, feedNetwork, () => DEFAULT_NETWORK);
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
