// The batch story's clock: 0..1 across its three chapters.
/** Where each chapter comes to rest. */
export const REST = [0.33, 0.56, 1] as const;
/** Seconds each chapter takes to play, and the pause to read it. */
export const PLAY = [4.11, 4.86, 6.54] as const;
export const HOLD = 2.06;

export const chapterAt = (p: number) => (p < 0.4 ? 0 : p < 0.67 ? 1 : 2);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => t * t * (3 - 2 * t);

/** 0 before a, 1 after b, eased between. */
export const ramp = (p: number, a: number, b: number) => ease(clamp01((p - a) / (b - a)));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Eased keyframes: [progress, value] pairs in order. */
export function keys(p: number, k: readonly (readonly [number, number])[]): number {
  if (p <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (p <= k[i][0]) return lerp(k[i - 1][1], k[i][1], ramp(p, k[i - 1][0], k[i][0]));
  return k[k.length - 1][1];
}

/** How dark the stage is: lights out while the batch is sealed. */
export const darkness = (p: number) => ramp(p, 0.36, 0.47) - ramp(p, 0.62, 0.74);
