"use client";

// The page's one 3D story: a single batch from open to settled. It plays by
// itself in one screen, and the buttons jump between chapters. Copy lives in
// the DOM; the objects behind it follow the same clock.
import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatPrice } from "@/lib/story/scenario";
import { DISPLAY, GUTTER, H2, LEAD } from "../type";
import { useCommitment } from "../useCommitment";
import { darkness, REST } from "./timeline";
import { useFilm } from "./useFilm";
import type { LabelId } from "./engine";
import { Stage } from "./Stage";
import { STORY as s } from "./story";

const CHAPTERS = ["Split", "Seal", "Settle"] as const;
const FILLED = s.orders.filter((o) => o.matched).length;

/** A chapter's copy: rises in, holds, lifts away. Moving parts here are their own layers, so a frame of motion is never a repaint that queues behind the 3D. */
function Chapter({ p, at, className = "", children }: { p: MotionValue<number>; at: readonly [number, number, number, number]; className?: string; children: ReactNode }) {
  const first = at[0] < 0;
  const last = at[3] > 1;
  const opacity = useTransform(p, [...at], [first ? 1 : 0, 1, 1, last ? 1 : 0]);
  const y = useTransform(p, [...at], [first ? 0 : 56, 0, 0, last ? 0 : -56]);
  const visibility = useTransform(opacity, (o) => (o < 0.01 ? "hidden" : "visible"));
  return (
    <motion.div style={{ opacity, y, visibility }} className={`absolute inset-0 will-change-[transform,opacity] ${GUTTER} ${className}`}>
      {children}
    </motion.div>
  );
}

/** The button reaches well past its label, up, down and to its neighbour, so it is easy to hit. */
function ChapterButton({ p, i, name, current, onClick }: { p: MotionValue<number>; i: number; name: string; current: boolean; onClick: () => void }) {
  const scaleX = useTransform(p, [i ? REST[i - 1] : 0, REST[i]], [0, 1]);
  return (
    <button type="button" onClick={onClick} aria-current={current ? "step" : undefined} className="group flex h-[68px] w-[92px] cursor-pointer flex-col justify-center gap-2 px-1.5 sm:h-[92px] sm:w-[124px] lg:h-[120px]">
      <span className={`text-[13px] font-medium transition-opacity sm:text-[15px] ${current ? "" : "opacity-70 group-hover:opacity-100"}`}>{name}</span>
      <span className="relative block h-[3px] w-full overflow-hidden rounded-full">
        <span className="absolute inset-0 bg-current opacity-20" />
        <motion.span style={{ scaleX }} className="absolute inset-0 origin-left rounded-full bg-current will-change-transform" />
      </span>
    </button>
  );
}

/**
 * One side of the page around the arriving card: a strip that narrows, and a
 * round corner that shrinks with it. They lie over the stage and only move:
 * cutting the card out instead would redraw it, 3D and all, on every frame.
 */
function Edge({ enter, side }: { enter: MotionValue<number>; side: "left" | "right" }) {
  const left = side === "left";
  const rest = useTransform(enter, (v) => Math.max(0, 1 - v));
  const x = useTransform(rest, (r) => `${(left ? 7 : -7) * r}vw`);
  const visibility = useTransform(rest, (r) => (r ? "visible" : "hidden"));
  return (
    <motion.div style={{ visibility }} className="pointer-events-none absolute inset-0 motion-reduce:hidden" aria-hidden>
      <motion.div style={{ scaleX: rest }} className={`absolute inset-y-0 w-[7vw] bg-bg will-change-transform ${left ? "left-0 origin-left" : "right-0 origin-right"}`} />
      <motion.div
        style={{ x, scale: rest }}
        className={`absolute -top-px size-14 will-change-transform ${left ? "-left-px origin-top-left bg-[radial-gradient(circle_at_100%_100%,transparent_55px,var(--bg)_56px)]" : "-right-px origin-top-right bg-[radial-gradient(circle_at_0%_100%,transparent_55px,var(--bg)_56px)]"}`}
      />
    </motion.div>
  );
}

export function Batch() {
  const ref = useRef<HTMLElement>(null);
  const labels = useRef<Partial<Record<LabelId, HTMLElement | null>>>({});
  // Wait for the first drawn frame, or start without 3D if it never comes.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 6000);
    return () => clearTimeout(t);
  }, []);
  const { p, chapter, show } = useFilm(ref, ready);
  const [values] = useState(() => ({ p }));
  const [place] = useState(() => (id: LabelId, x: number, y: number) => {
    const el = labels.current[id];
    if (!el) return;
    el.style.transform = `translate3d(${x}px, ${y}px, 0) translateX(-50%)`;
    if (el.classList.contains("invisible")) {
      el.classList.remove("invisible");
      setReady(true);
    }
  });
  const seal = useCommitment("buy|6|142.01");
  const dark = useTransform(p, darkness);
  // The stage arrives as a rounded card and opens to the full window.
  const { scrollYProgress: enter } = useScroll({ target: ref, offset: ["start end", "start start"] });
  const halves = useTransform(p, [0.05, 0.12, 0.335, 0.37], [0, 1, 1, 0]);

  const label = (id: LabelId, name: string, note: string) => (
    <motion.div
      ref={(el: HTMLDivElement | null) => {
        labels.current[id] = el;
      }}
      style={{ opacity: halves }}
      className="invisible absolute left-0 top-0 whitespace-nowrap text-center will-change-[transform,opacity]"
    >
      <span className="block text-[15px] font-medium sm:text-lg">{name}</span>
      <span className="block text-[13px] text-muted sm:text-base">{note}</span>
    </motion.div>
  );

  return (
    <section id="how" data-stop="How it works" ref={ref} className="relative bg-bg" aria-label="One batch, from open to settled">
      <div className="relative h-[100svh] min-h-[640px] overflow-hidden bg-[radial-gradient(90%_80%_at_50%_38%,var(--stage))]">
        <motion.div style={{ opacity: dark }} className="will-change-[opacity] absolute inset-0 bg-[radial-gradient(90%_80%_at_50%_38%,var(--night))]" />
        <Stage scene="batch" values={values} onLabel={place} flat="left-1/2 -translate-x-1/2" />
        <div className="pointer-events-none absolute inset-0">
          {label("a", "Leader A", `${s.seenA} orders`)}
          {label("b", "Leader B", `${s.seenB} orders`)}
        </div>

        <Chapter p={p} at={[-1, 0, 0.335, 0.39]} className="pt-24 text-center sm:pt-28">
          <h2 className={`${H2} mx-auto max-w-[14ch] lg:max-w-none`}>So we split the batch between two.</h2>
          <p className={`mx-auto mt-5 max-w-[46ch] text-balance ${LEAD}`}>
            The first orders go into one leader’s blocks, the rest into the next leader’s. Neither one holds them all.
          </p>
        </Chapter>

        <Chapter p={p} at={[0.47, 0.53, 0.59, 0.64]} className="text-white">
          <h2
            className={`${DISPLAY} pointer-events-none absolute inset-x-5 top-24 flex justify-center gap-[0.25em] text-[clamp(3rem,10vw,11rem)] sm:inset-x-10 lg:inset-x-16 lg:top-[36%] lg:justify-between`}
          >
            <span>Nothing</span> <span>to read.</span>
          </h2>
          <div className="absolute inset-x-5 bottom-20 mx-auto max-w-[44ch] text-center sm:bottom-24 lg:bottom-10">
            <p className={LEAD}>Orders go in as hashes. No side, no size, no limit, until the batch closes.</p>
            <p className="mt-4 font-mono text-xs leading-relaxed text-white/60 sm:text-[13px]">
              {seal?.hash.slice(0, 32) ?? "\u00a0"}
              <br />
              {seal?.hash.slice(32)}
            </p>
          </div>
        </Chapter>

        <Chapter p={p} at={[0.8, 0.9, 1, 2]}>
          <div className="flex h-full flex-col justify-between pb-20 pt-24 text-center sm:pt-28 lg:grid lg:grid-cols-2 lg:items-end lg:pb-16 lg:text-left">
            <h2 className={`${H2} mx-auto max-w-[9ch] self-start lg:max-w-[8ch] lg:mx-0`}>Then it balances at one price.</h2>
            <div className="lg:justify-self-end lg:text-right">
              <p className={`${H2} tabular-nums`}>{formatPrice(s.price)}</p>
              <p className={`mt-3 max-w-[34ch] max-lg:mx-auto lg:ml-auto lg:max-w-[23ch] ${LEAD}`}>
                {`${s.volume} SOL bought, ${s.volume} SOL sold, all at this price in USDC. ${FILLED} of ${s.orders.length} orders fill, wherever they stood in line.`}
              </p>
            </div>
          </div>
        </Chapter>

        <div
          role="group"
          aria-label="Chapters"
          className={`absolute inset-x-0 bottom-0 mx-auto flex w-max transition-colors duration-500 lg:bottom-0.5 lg:left-[58px] lg:mx-0 ${chapter === 1 ? "text-white" : "text-ink"}`}
        >
          {CHAPTERS.map((name, i) => (
            <ChapterButton key={name} p={p} i={i} name={name} current={chapter === i} onClick={() => show(i)} />
          ))}
        </div>
        <Edge enter={enter} side="left" />
        <Edge enter={enter} side="right" />
      </div>
    </section>
  );
}
