"use client";

// A small slider from candles to a line. The chart follows the handle all the
// way; let go and it eases to the nearer end. A tap on either half goes there.
import { animate, motion, useMotionValueEvent, useReducedMotion, useTransform, type AnimationPlaybackControls, type MotionValue } from "motion/react";
import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { EASE } from "@/components/landing/type";
import { tick } from "@/lib/haptics";

/** The rail between the two pictures, and the handle on it, in px. */
const RAIL = 56;
const HANDLE = 18;
const WAY = RAIL - HANDLE;
/** A press that moves less than this is a tap. */
const SLOP = 4;

const Picture = ({ on, children }: { on: boolean; children: ReactNode }) => (
  <svg viewBox="0 0 20 20" className={`size-5 shrink-0 transition-colors duration-300 ${on ? "text-text" : "text-muted/60"}`} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

/** `melt` runs from 0, candles, to 1, a line. */
export function MeltSlider({ melt }: { melt: MotionValue<number> }) {
  const still = useReducedMotion() ?? false;
  const [line, setLine] = useState(melt.get() > 0.5);
  const [held, setHeld] = useState(false);
  const press = useRef<{ id: number; x: number; from: number; moved: boolean; touch: boolean } | null>(null);
  const run = useRef<AnimationPlaybackControls | null>(null);
  const x = useTransform(melt, [0, 1], [0, WAY]);
  useMotionValueEvent(melt, "change", (v) => {
    if (v > 0.5 === line) return;
    setLine(v > 0.5);
    if (press.current?.touch) tick();
  });

  const go = (to: number) => {
    run.current?.stop();
    if (still) melt.set(to);
    else run.current = animate(melt, to, { duration: 0.6, ease: EASE });
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button) return;
    run.current?.stop();
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = { id: e.pointerId, x: e.clientX, from: melt.get(), moved: false, touch: e.pointerType === "touch" };
    setHeld(true);
  };
  const move = (e: PointerEvent) => {
    const p = press.current;
    if (p?.id !== e.pointerId) return;
    const dx = e.clientX - p.x;
    if (Math.abs(dx) > SLOP) p.moved = true;
    if (p.moved) melt.set(Math.max(0, Math.min(1, p.from + dx / WAY)));
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current;
    if (p?.id !== e.pointerId) return;
    const r = e.currentTarget.getBoundingClientRect();
    const tapped = !p.moved && e.type === "pointerup";
    go(tapped ? (e.clientX > r.left + r.width / 2 ? 1 : 0) : Math.round(melt.get()));
    press.current = null;
    setHeld(false);
  };
  const key = (e: KeyboardEvent) => {
    const to = { ArrowLeft: 0, ArrowDown: 0, Home: 0, ArrowRight: 1, ArrowUp: 1, End: 1, " ": line ? 0 : 1, Enter: line ? 0 : 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Chart style, from candles to a line"
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={line ? 1 : 0}
      aria-valuetext={line ? "Line" : "Candles"}
      title="Slide from candles to a line"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      className="flex h-10 shrink-0 cursor-pointer touch-pan-y select-none items-center gap-2 rounded-full bg-mist px-3 [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-ink"
    >
      <Picture on={!line}>
        <path d="M6 2.5v3M6 13.5v4M4 5.5h4v8H4zM14 3.5v3M14 11.5v4M12 6.5h4v5h-4z" />
      </Picture>
      <span className="relative block h-1 rounded-full bg-ink/15" style={{ width: RAIL }}>
        <motion.span className="absolute left-0 top-1/2 block" style={{ x, width: HANDLE, height: HANDLE, marginTop: -HANDLE / 2 }}>
          <span className={`block size-full rounded-full bg-ink transition-[scale] duration-300 ${held ? "scale-125" : ""}`} />
        </motion.span>
      </span>
      <Picture on={line}>
        <path d="M2.5 14 7 8.5l4 3.5 6.5-7.5" />
      </Picture>
    </div>
  );
}
