// Recent replay: plays the last few minutes of real slots back at slot speed,
// fetching the next window before the current one runs out. It trails the
// chain by roughly one window, and says by how much. Slots play at the pace
// their own block times give, so the replay keeps up with the chain.
import type { FeedSlot, SlotWindow } from "./window";

export type FeedMode = "loading" | "replay" | "error";

export type FeedSnapshot = {
  mode: FeedMode;
  /** The slot being shown now. */
  current: FeedSlot | null;
  /** The most recent slots shown, oldest first, current last. */
  recent: FeedSlot[];
  /** How far the shown slot trails the chain, in ms, when block times are known. */
  behindMs: number | null;
  error: string | null;
};

export type ReplaySource = {
  latestSlot(): Promise<bigint>;
  fetchWindow(start: bigint, n: number): Promise<SlotWindow>;
};

export type ReplayOptions = {
  windowSlots?: number;
  /** Pace when block times are unknown. */
  slotMs?: number;
  keep?: number;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (t: unknown) => void;
};

const MIN_PACE = 50;
const MAX_PACE = 1000;

const EMPTY: FeedSnapshot = { mode: "loading", current: null, recent: [], behindMs: null, error: null };

type Timed = FeedSlot & { at: number | null };

/** Spreads a window's block times across its slots (linear between the two ends). */
function timeSlots(w: SlotWindow): Timed[] {
  const n = w.slots.length;
  if (!n || w.startTime === null || w.endTime === null) return w.slots.map((s) => ({ ...s, at: null }));
  const first = Number(w.slots[0].slot);
  const span = Math.max(1, Number(w.slots[n - 1].slot) - first);
  return w.slots.map((s) => ({ ...s, at: w.startTime! + ((Number(s.slot) - first) / span) * (w.endTime! - w.startTime!) }));
}

export function createReplay(source: ReplaySource, opts: ReplayOptions = {}) {
  const windowSlots = opts.windowSlots ?? 300;
  const slotMs = opts.slotMs ?? 200;
  const keep = opts.keep ?? 24;
  const now = opts.now ?? Date.now;
  const setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = opts.clearTimer ?? ((t) => clearTimeout(t as ReturnType<typeof setTimeout>));

  let snap: FeedSnapshot = EMPTY;
  const listeners = new Set<() => void>();
  let queue: Timed[] = [];
  let lastQueued: bigint | null = null;
  let fetching = false;
  let timer: unknown = null;
  let stopped = true;

  const publish = (next: Partial<FeedSnapshot>) => {
    snap = { ...snap, ...next };
    listeners.forEach((l) => l());
  };

  async function refill() {
    if (fetching) return;
    fetching = true;
    try {
      const latest = await source.latestSlot();
      const start = lastQueued === null ? latest - BigInt(windowSlots) + 1n : lastQueued + 1n;
      const n = Number(latest - start + 1n);
      if (n > 0) {
        const w = await source.fetchWindow(start, Math.min(n, 5000));
        const timed = timeSlots(w);
        if (timed.length) {
          queue = queue.concat(timed);
          lastQueued = timed[timed.length - 1].slot;
        }
      }
      if (snap.mode === "error") publish({ mode: snap.current ? "replay" : "loading", error: null });
    } catch (e) {
      publish({ mode: "error", error: e instanceof Error ? e.message : String(e) });
    } finally {
      fetching = false;
    }
  }

  /** The real time between two slots, kept within sane bounds; the default without block times. */
  function paceAfter(a: Timed, b: Timed | undefined): number {
    if (!b || a.at === null || b.at === null) return slotMs;
    return Math.min(MAX_PACE, Math.max(MIN_PACE, b.at - a.at));
  }

  function tick() {
    if (stopped) return;
    const next = queue.shift();
    if (next) {
      const { at, ...slot } = next;
      publish({
        mode: "replay",
        current: slot,
        recent: [...snap.recent, slot].slice(-keep),
        behindMs: at === null ? null : Math.max(0, now() - at),
      });
    }
    // Keep about a minute of slots ahead; fetch more before running dry.
    if (queue.length < 150) void refill();
    timer = setTimer(tick, next ? paceAfter(next, queue[0]) : 1000);
  }

  return {
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getSnapshot: () => snap,
    async start() {
      if (!stopped) return;
      stopped = false;
      await refill();
      tick();
    },
    stop() {
      stopped = true;
      if (timer !== null) clearTimer(timer);
      timer = null;
    },
  };
}

export type Replay = ReturnType<typeof createReplay>;
