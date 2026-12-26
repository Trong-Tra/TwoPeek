"use client";

import { animate, useMotionValue, type MotionValue } from "motion/react";
import { useEffect } from "react";
import { limit } from "./stops";

/** Scrolling past the end that counts as meaning it, in pixels of input. */
const ENOUGH = 520;
/** A pause this long, or a clear new push, starts a fresh gesture. */
const PAUSE_MS = 220;
/** Seconds the way through takes once the bar is full. */
const GO = 1.9;

/**
 * Scrolling on past the end of the page fills `fill`, 0..1. Once full, `through`
 * plays 0..1 by itself, whatever the scrolling does, and then `done` is called. Only a gesture that starts at the very end counts, so
 * leftover momentum, or coming back to this spot with the back button, does
 * nothing. Until it is full, scrolling up or stopping lets it empty again.
 */
export function usePastEnd(on: boolean, done: () => void): { fill: MotionValue<number>; through: MotionValue<number> } {
  const fill = useMotionValue(0);
  const through = useMotionValue(0);
  useEffect(() => {
    if (!on) return;
    let [sum, last, size, touch] = [0, 0, 0, 0];
    let fresh = false;
    let over = false;
    let play: { stop: () => void } | undefined;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const atEnd = () => limit() - scrollY < 2;
    const back = () => {
      sum = 0;
      animate(fill, 0, { duration: 0.9, ease: "easeInOut" });
    };
    const add = (by: number) => {
      if (over) return;
      clearTimeout(idle);
      if (by <= 0) return back();
      sum += by;
      animate(fill, Math.min(1, sum / ENOUGH), { duration: 0.35, ease: "easeOut" });
      if (sum < ENOUGH) {
        idle = setTimeout(back, 1400);
        return;
      }
      over = true;
      play = animate(through, 1, {
        duration: GO,
        delay: 0.25,
        ease: [0.5, 0, 0.3, 1],
        onComplete: () => {
          done();
          // If the page doesn't change after all, start again.
          idle = setTimeout(() => {
            over = false;
            animate(through, 0, { duration: 0.9, ease: "easeInOut" });
            back();
          }, 4000);
        },
      });
    };
    const wheel = (e: WheelEvent) => {
      const by = e.deltaY * (e.deltaMode === 1 ? 33 : 1);
      const now = performance.now();
      const begins = now - last > PAUSE_MS || Math.abs(by) > size * 1.6 + 6;
      last = now;
      size = Math.abs(by);
      if (e.ctrlKey || !atEnd()) fresh = false;
      else if (begins) fresh = true;
      if (fresh) add(by);
    };
    const press = (e: KeyboardEvent) => {
      if (!e.repeat && atEnd() && ["ArrowDown", "PageDown"].includes(e.key)) add(ENOUGH / 3);
    };
    const down = (e: TouchEvent) => {
      touch = atEnd() ? e.touches[0].clientY : 0;
    };
    const drag = (e: TouchEvent) => {
      if (!touch) return;
      const y = e.touches[0].clientY;
      add((touch - y) * 2.4);
      touch = y;
    };
    addEventListener("wheel", wheel, { passive: true, capture: true });
    addEventListener("keydown", press);
    addEventListener("touchstart", down, { passive: true });
    addEventListener("touchmove", drag, { passive: true });
    return () => {
      play?.stop();
      clearTimeout(idle);
      removeEventListener("wheel", wheel, { capture: true });
      removeEventListener("keydown", press);
      removeEventListener("touchstart", down);
      removeEventListener("touchmove", drag);
    };
  }, [on, done, fill, through]);
  return { fill, through };
}
