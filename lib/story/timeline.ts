// The scroll film: chapters in order, each a share of the whole scroll.
// `p` is overall progress in [0, 1]; helpers give a chapter's local progress.

export const CHAPTERS = [
  { id: "slot", label: "Slot", weight: 1 },
  { id: "leader", label: "Leader", weight: 1 },
  { id: "batch", label: "Batch", weight: 1 },
  { id: "seal", label: "Seal", weight: 1.7 },
  { id: "view", label: "Half view", weight: 1.3 },
  { id: "block", label: "Block", weight: 1.1 },
  { id: "reveal", label: "Reveal", weight: 1.2 },
  { id: "settle", label: "Settle", weight: 1.5 },
  { id: "broadcast", label: "Broadcast", weight: 1.5 },
] as const;

export type ChapterId = (typeof CHAPTERS)[number]["id"];
export type Range = { start: number; end: number };

const total = CHAPTERS.reduce((a, c) => a + c.weight, 0);

export const RANGES: Record<ChapterId, Range> = (() => {
  let at = 0;
  const out = {} as Record<ChapterId, Range>;
  for (const c of CHAPTERS) {
    out[c.id] = { start: at / total, end: (at + c.weight) / total };
    at += c.weight;
  }
  return out;
})();

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Local progress of `id` at `p`: 0 before it, 1 after it. */
export function local(p: number, id: ChapterId): number {
  const r = RANGES[id];
  return clamp01((p - r.start) / (r.end - r.start));
}

/** Progress through [a, b] of a value already in [0, 1]. */
export const sub = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

export const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

export const easeOutBack = (t: number) => {
  const c = clamp01(t) - 1;
  return 1 + 2.4 * c * c * c + 1.4 * c * c;
};

export function chapterAt(p: number): ChapterId {
  for (const c of CHAPTERS) if (p < RANGES[c.id].end) return c.id;
  return CHAPTERS[CHAPTERS.length - 1].id;
}
