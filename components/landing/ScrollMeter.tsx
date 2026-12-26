"use client";

// Stands in for the browser's scroll bar: one dot per section in a small white
// pill. The dot you are on stretches into the two leader colours, and hands
// over to its neighbour as you scroll. It grows gently under the pointer; press or
// drag it to glide through the page.
import { motion, useMotionValue, useScroll, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { linger } from "@/lib/scroll/pace";
import { marks, page } from "./stops";
import { EASE } from "./type";

const DOT = 5;
const LONG = 26;

const PAD = 14;

function Dot({ at, i }: { at: MotionValue<number>; i: number }) {
  const near = useTransform(at, (v) => Math.max(0, 1 - Math.abs(v - i)));
  const height = useTransform(near, [0, 1], [DOT, LONG]);
  return (
    <span className="flex w-7 justify-center py-1">
      <motion.span style={{ height }} className="relative block w-[5px] overflow-hidden rounded-full bg-ink/25">
        <motion.span style={{ opacity: near }} className="absolute inset-0 flex flex-col">
          <span className="flex-1 bg-leader-a" />
          <span className="flex-1 bg-leader-b" />
        </motion.span>
      </motion.span>
    </span>
  );
}

export function ScrollMeter() {
  const { scrollY } = useScroll();
  const bar = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);
  const [held, setHeld] = useState(false);
  const [stops, setStops] = useState<number[]>([]);
  const places = useMotionValue<number[]>([]);
  useEffect(() => {
    const read = () => {
      const m = marks().filter((y, i, all) => !i || y - all[i - 1] > 40);
      places.set(m);
      setStops(m);
    };
    // Read after the page has laid itself out: panels place their marks late.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(read, 150);
    };
    const ro = new ResizeObserver(soon);
    ro.observe(document.body);
    addEventListener("resize", soon);
    return () => {
      clearTimeout(timer);
      ro.disconnect();
      removeEventListener("resize", soon);
    };
  }, [places]);
  // Position in dots: 2.5 is halfway from the third to the fourth.
  const at = useTransform(() => {
    const [y, m] = [scrollY.get(), places.get()];
    const i = m.findIndex((s) => s > y);
    if (i < 0) return m.length - 1;
    return i === 0 ? 0 : i - 1 + (y - m[i - 1]) / (m[i] - m[i - 1]);
  });
  if (stops.length < 2) return null;

  /** Glides to the place under the pointer, lingering around each section. */
  const follow = (e: PointerEvent) => {
    const r = bar.current?.getBoundingClientRect();
    if (!r) return;
    const pad = PAD * (r.height / (bar.current?.offsetHeight || r.height));
    const f = Math.min(1, Math.max(0, (e.clientY - r.top - pad) / (r.height - 2 * pad))) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(f));
    page.to(stops[i] + (stops[i + 1] - stops[i]) * linger(f - i));
  };
  const release = () => setHeld(false);
  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.9, duration: 0.7, ease: EASE }}
      className="pointer-events-none fixed inset-y-0 right-1 z-40 flex items-center sm:right-2"
    >
      <div className="max-sm:origin-right max-sm:scale-[0.8]">
        <motion.div
          ref={bar}
          onPointerEnter={() => setOver(true)}
          onPointerLeave={() => setOver(false)}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setHeld(true);
            follow(e);
          }}
          onPointerMove={(e) => held && follow(e)}
          onPointerUp={release}
          onPointerCancel={release}
          animate={{ scale: over || held ? 1.5 : 1 }}
          transition={{ type: "spring", stiffness: 130, damping: 20 }}
          className={`pointer-events-auto origin-right touch-none rounded-full bg-white py-2.5 shadow-[0_0_0_1px_rgb(17_24_29/0.06),0_10px_26px_-14px_rgb(17_24_29/0.45)] ${held ? "cursor-grabbing" : "cursor-grab"}`}
        >
          {stops.map((_, i) => (
            <Dot key={i} at={at} i={i} />
          ))}
        </motion.div>
      </div>
    </motion.div>
  );
}
