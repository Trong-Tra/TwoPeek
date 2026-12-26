"use client";

// The hero played backwards: the open door takes the orders in and shuts as you
// scroll. Scrolling on past the end fills a bar; once it is full the door
// opens by itself and you pass through into the app.
import { motion, useMotionValue, useReducedMotion, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import { lazy, useCallback, useRef } from "react";
import { Stage } from "./film/Stage";
import { KeyholeMark } from "./KeyholeMark";
import { Pill } from "./Pill";
import { Rise, Words } from "./Reveal";
import { DISPLAY, GUTTER, LABEL, LEAD } from "./type";
import { usePastEnd } from "./usePastEnd";

const HeroScene = lazy(() => import("./film/HeroScene"));

export function Closing() {
  const ref = useRef<HTMLElement>(null);
  const button = useRef<HTMLDivElement>(null);
  const still = useReducedMotion() ?? false;
  const rest = useMotionValue(0);
  const { scrollYProgress: shut } = useScroll({ target: ref, offset: ["start 0.25", "end end"] });
  const { fill, through } = usePastEnd(!still, useCallback(() => button.current?.querySelector("a")?.click(), []));
  const words = useTransform(through, [0, 0.3], [1, 0]);
  const arrived = useTransform(shut, [0.8, 1], [0, 1]);
  const hint = useTransform(() => arrived.get() * words.get());
  return (
    <footer ref={ref} data-stop="Seal your first order" className={`relative bg-[radial-gradient(90%_80%_at_50%_50%,var(--stage))] ${still ? "" : "h-[180svh]"}`}>
      <div className="sticky top-0 h-[100svh] min-h-[640px] overflow-hidden">
        <h2 className={`${DISPLAY} pt-24 text-[clamp(3.3rem,min(9.35vw,22vh),12rem)] max-lg:max-w-[9ch] sm:pt-28 lg:whitespace-nowrap lg:pt-[max(4.75rem,11.5vh)] lg:leading-[0.92] ${GUTTER} max-lg:box-content`}>
          <Words text="Seal your first order." />
        </h2>
        <div className="pointer-events-none absolute inset-0">
          <Stage flat="left-1/2 -translate-x-1/2">{(s) => <HeroScene p={rest} closing={{ shut, through }} {...s} />}</Stage>
        </div>
        <motion.div style={{ opacity: words }} className={`absolute inset-x-0 bottom-0 flex flex-col gap-8 pb-20 sm:flex-row sm:pb-8 sm:items-end sm:justify-between lg:pb-12 ${GUTTER}`}>
          <Rise>
            <p className={`max-w-[30ch] ${LEAD}`}>The app is there to try. Trading isn’t open yet; it comes to devnet first.</p>
            <div ref={button} className="mt-6">
              <Pill href="/app">Open the app</Pill>
            </div>
          </Rise>
          <div className={`flex items-center gap-6 sm:flex-col sm:items-end sm:gap-2 ${LABEL}`}>
            <span className="flex items-center gap-2 font-medium text-ink">
              <KeyholeMark className="h-5" /> TwoPeek
            </span>
            <Link href="/docs" className="transition-colors duration-300 hover:text-ink">
              Read the docs
            </Link>
            <span className="max-sm:hidden">Built for the Solana Winter Challenge</span>
          </div>
        </motion.div>
        {!still && (
          <motion.div style={{ opacity: hint }} className="absolute inset-x-0 bottom-5 mx-auto w-56 text-center lg:bottom-9 lg:w-72" aria-hidden>
            <span className={LABEL}>Keep scrolling to open the app</span>
            <span className="relative mt-2.5 block h-1.5 overflow-hidden rounded-full bg-ink/12">
              <motion.span style={{ scaleX: fill }} className="absolute inset-0 origin-left rounded-full bg-ink" />
            </span>
          </motion.div>
        )}
      </div>
    </footer>
  );
}
