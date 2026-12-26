"use client";

import { animate, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, type MotionValue } from "motion/react";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { chapterAt, HOLD, PLAY, REST } from "./timeline";

export interface Film {
  /** Story time, 0..1. */
  p: MotionValue<number>;
  /** The chapter on screen. */
  chapter: number;
  /** Go to a chapter and stay there. */
  show: (chapter: number) => void;
}

/**
 * Plays the story by itself, once, while it is on screen: chapter, pause, next.
 * It waits when scrolled away and picks up where it was. Choosing a chapter
 * takes over from the autoplay. With reduced motion nothing plays: each
 * chapter shows its finished state and the reader moves between them.
 */
export function useFilm(ref: RefObject<HTMLElement | null>, ready: boolean): Film {
  const still = useReducedMotion() ?? false;
  const seen = useInView(ref, { amount: 0.5 });
  const p = useMotionValue(0);
  const [chapter, setChapter] = useState(0);
  const [auto, setAuto] = useState(true);
  const running = useRef<{ stop: () => void } | null>(null);
  useMotionValueEvent(p, "change", (v) => setChapter(chapterAt(v)));

  useEffect(() => {
    if (still) {
      p.set(REST[0]);
      return;
    }
    if (!seen || !ready || !auto) return;
    let pause: ReturnType<typeof setTimeout> | undefined;
    // Only its own run: by the time this cleans up, a chosen chapter may be playing.
    let own: { stop: () => void } | undefined;
    const next = () => {
      const i = REST.findIndex((r) => r > p.get() + 0.001);
      if (i < 0) return;
      const from = i ? REST[i - 1] : 0;
      const left = (REST[i] - p.get()) / (REST[i] - from);
      own = running.current = animate(p, REST[i], {
        duration: PLAY[i] * left,
        ease: "linear",
        onComplete: () => {
          pause = setTimeout(next, HOLD * 1000);
        },
      });
    };
    next();
    return () => {
      clearTimeout(pause);
      own?.stop();
    };
  }, [seen, ready, auto, still, p]);

  const show = useCallback(
    (i: number) => {
      setAuto(false);
      running.current?.stop();
      if (still) p.set(REST[i]);
      else running.current = animate(p, REST[i], { duration: Math.min(5.6, 1.87 + Math.abs(REST[i] - p.get()) * 8.4), ease: [0.4, 0, 0.3, 1] });
    },
    [p, still],
  );

  return { p, chapter, show };
}
