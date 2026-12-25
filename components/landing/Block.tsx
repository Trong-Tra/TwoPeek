"use client";

import { Canvas } from "@react-three/fiber";
import { motion, useInView, useReducedMotion, useTransform } from "motion/react";
import { useRef } from "react";
import { BlockScene } from "./BlockScene";
import { usePinProgress } from "./pin";

const LINES = [
  { at: [0, 0.06, 0.36, 0.42], text: "Sealed orders land in the four commit slots: two from leader A, two from leader B." },
  { at: [0.38, 0.44, 0.7, 0.76], text: "When the window closes, those slots are blocks on chain." },
  { at: [0.72, 0.8, 1, 1.01], text: "Nothing can join the batch now. Next, the reveal opens." },
] as const;

function Line({ p, at, text }: { p: ReturnType<typeof usePinProgress>; at: readonly number[]; text: string }) {
  const opacity = useTransform(p, [...at], [0, 1, 1, 0]);
  const y = useTransform(p, [at[0], at[1]], [14, 0]);
  return (
    <motion.p style={{ opacity, y }} className="absolute inset-x-0 bottom-0 text-lg leading-relaxed text-text/85 sm:text-xl">
      {text}
    </motion.p>
  );
}

export function Block() {
  const ref = useRef<HTMLElement>(null);
  const p = usePinProgress(ref, 0.98);
  const reduced = useReducedMotion() ?? false;
  const inView = useInView(ref, { margin: "200px" });
  return (
    <section id="block" ref={ref} className="relative h-[220vh]">
      <div className="sticky top-0 h-screen overflow-hidden">
        <div className="absolute inset-0" aria-hidden>
          <Canvas
            frameloop={inView ? "always" : "never"}
            dpr={[1, 2]}
            gl={{ antialias: false, powerPreference: "high-performance" }}
            camera={{ fov: 36, near: 0.1, far: 100, position: [1.5, 4.2, 7.5] }}
            fallback={<div className="h-full bg-bg" />}
          >
            <BlockScene p={p} reduced={reduced} />
          </Canvas>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-bg via-bg/60 to-transparent" />
        <div className="relative flex h-full flex-col justify-between px-5 pb-16 pt-24 sm:px-10 lg:px-16">
          <h2 className="max-w-[16ch] font-display text-3xl font-semibold leading-[1.05] tracking-[-0.02em] text-balance sm:text-5xl">
            Four slots, two leaders, one closed batch.
          </h2>
          <div className="relative h-24 max-w-[40ch]" aria-live="off">
            {LINES.map((l) => (
              <Line key={l.text} p={p} at={l.at} text={l.text} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
