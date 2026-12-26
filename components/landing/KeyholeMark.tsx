"use client";

import { motion, useTransform, type MotionValue } from "motion/react";

const A = "M100 32 A44 44 0 0 0 81.7 116 L64 170 L100 170 Z";
const B = "M100 32 A44 44 0 0 1 118.3 116 L136 170 L100 170 Z";

function Halves({ gap, a, b }: { gap: MotionValue<number>; a: string; b: string }) {
  const left = useTransform(gap, (g) => -g);
  return (
    <>
      <motion.g style={{ x: left }}>
        <path d={A} fill={a} />
      </motion.g>
      <motion.g style={{ x: gap }}>
        <path d={B} fill={b} />
      </motion.g>
    </>
  );
}

/** The mark, inline so its halves can take a gap or a colour. The gap may move. */
export function KeyholeMark({ gap = 4, a = "var(--leader-a)", b = "var(--leader-b)", className }: { gap?: number | MotionValue<number>; a?: string; b?: string; className?: string }) {
  return (
    <svg viewBox="44 24 112 154" className={className} aria-hidden>
      {typeof gap === "number" ? (
        <>
          <path d={A} transform={`translate(${-gap} 0)`} fill={a} />
          <path d={B} transform={`translate(${gap} 0)`} fill={b} />
        </>
      ) : (
        <Halves gap={gap} a={a} b={b} />
      )}
    </svg>
  );
}
