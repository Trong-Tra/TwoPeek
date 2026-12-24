// A window of real slots: which were produced, who led each, and when.
// Pure parsing and shaping; fetching lives in rpc.ts.

export type FeedSlot = {
  slot: bigint;
  /** Leader identity (base58). */
  leader: string;
  /** True when the leader produced no block for this slot. */
  skipped: boolean;
};

export type SlotWindow = {
  slots: FeedSlot[];
  /** Unix ms of the window's first and last produced blocks, when known. */
  startTime: number | null;
  endTime: number | null;
};

/**
 * Builds a window from `getSlotLeaders(start, n)` and `getBlocks(start, end)`.
 * Slots past the newest produced block are dropped: they may not be final yet.
 */
export function buildWindow(start: bigint, leaders: readonly string[], produced: readonly (bigint | number)[]): FeedSlot[] {
  const made = new Set(produced.map((s) => BigInt(s)));
  let last = -1n;
  for (const s of made) if (s > last) last = s;
  const out: FeedSlot[] = [];
  leaders.forEach((leader, i) => {
    const slot = start + BigInt(i);
    if (slot > last) return;
    out.push({ slot, leader, skipped: !made.has(slot) });
  });
  return out;
}

/** `7xKq…9fP2` style short address. */
export const shortAddress = (a: string) => (a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a);
