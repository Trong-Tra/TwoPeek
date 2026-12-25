"use client";

import { useMotionValue, useReducedMotion, useScroll, useSpring, type MotionValue } from "motion/react";
import type { RefObject } from "react";

/**
 * Scroll progress 0..1 through a pinned section (its top hits the viewport top
 * → its bottom hits the viewport bottom), lightly smoothed. With reduced motion
 * it is fixed at `still`, so the section shows its finished state.
 */
export function usePinProgress(ref: RefObject<HTMLElement | null>, still = 1): MotionValue<number> {
  const reduced = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const smooth = useSpring(scrollYProgress, { stiffness: 220, damping: 34, mass: 0.4 });
  const fixed = useMotionValue(still);
  return reduced ? fixed : smooth;
}
