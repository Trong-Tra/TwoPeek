"use client";

import { useMotionValue, useReducedMotion, useScroll, useSpring, type MotionValue } from "motion/react";
import { useEffect, type RefObject } from "react";

/**
 * Scroll progress 0..1 through a pinned section (its top hits the viewport top
 * → its bottom hits the viewport bottom), lightly smoothed. With reduced motion
 * it holds at `still`, so the section shows its finished state. It starts at 0
 * on both server and client and switches after mount, so hydration matches.
 */
export function usePinProgress(ref: RefObject<HTMLElement | null>, still = 1): MotionValue<number> {
  const reduced = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const smooth = useSpring(scrollYProgress, { stiffness: 220, damping: 34, mass: 0.4 });
  const out = useMotionValue(0);
  useEffect(() => {
    if (reduced) {
      out.set(still);
      return;
    }
    out.set(smooth.get());
    return smooth.on("change", (v) => out.set(v));
  }, [reduced, smooth, out, still]);
  return out;
}
