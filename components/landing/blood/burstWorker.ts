// The card's show, off the page, so neither setting it up nor running it can hold up a scroll.
import { openBurst, runBurst, type Shots } from "./burst";

export type ToBurst = { canvas: OffscreenCanvas; shots: Shots } | { on: boolean };
/** Which of `SAYS` fits now, or -1 when there is no WebGL here. */
export type FromBurst = number;

const post = (m: FromBurst) => self.postMessage(m);
let turn: ((on: boolean) => void) | undefined;

self.onmessage = ({ data }: MessageEvent<ToBurst>) => {
  if ("on" in data) return turn?.(data.on);
  const burst = openBurst(data.canvas, data.shots);
  if (burst) turn = runBurst(burst, post);
  else post(-1);
};
