"use client";

// Stands in for the browser's scroll bar: one dot per section in a small white
// pill. The dot you are on stretches into the two leader colours, and hands
// over to its neighbour as you scroll. It grows gently under the pointer; press or
// drag it to glide through the page. Beside it a label names the section you are
// heading for, and phones that can (Android) give a light tick
// at each one, also when a finger scrolls the page.
import { AnimatePresence, motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { linger } from "@/lib/scroll/pace";
import { marks, page, type Mark } from "./stops";
import { EASE } from "./type";

const DOT = 5;
const LONG = 26;

const PAD = 14;

/** A tick you can feel: many phones can't make a pulse much shorter than this. Browsers allow it after the first tap on the page. */
const tick = () => navigator.vibrate?.(25);
/** iPhones have no such call, but up to iOS 26.4 they tick when a finger taps one of their switches. */
const tapsSwitch = () => !("vibrate" in navigator) && "switch" in HTMLInputElement.prototype && matchMedia("(pointer: coarse)").matches;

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
  const [stops, setStops] = useState<Mark[]>([]);
  // The section the pointer is at, and how far down the window it is.
  const [aim, setAim] = useState(0);
  const aimed = useRef(0);
  const labelY = useSpring(0, { stiffness: 420, damping: 38 });
  const places = useMotionValue<number[]>([]);
  useEffect(() => {
    const read = () => {
      const m = marks().filter((s, i, all) => !i || s.y - all[i - 1].y > 40);
      places.set(m.map((s) => s.y));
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
  // A finger scrolling the page feels each section go by too. While the bar is held, `follow` does it.
  const touch = useRef(false);
  const passed = useRef(0);
  useEffect(() => {
    const down = (e: globalThis.PointerEvent) => {
      touch.current = e.pointerType === "touch" && !bar.current?.contains(e.target as Node);
    };
    addEventListener("pointerdown", down, { passive: true, capture: true });
    return () => removeEventListener("pointerdown", down, true);
  }, []);
  useMotionValueEvent(at, "change", (v) => {
    const i = Math.round(v);
    if (i === passed.current) return;
    passed.current = i;
    if (touch.current) tick();
  });
  if (stops.length < 2) return null;

  /** Names the place under the pointer and, while held, glides there, lingering around each section. */
  const follow = (e: PointerEvent, go: boolean) => {
    const r = bar.current?.getBoundingClientRect();
    if (!r) return;
    const pad = PAD * (r.height / (bar.current?.offsetHeight || r.height));
    const f = Math.min(1, Math.max(0, (e.clientY - r.top - pad) / (r.height - 2 * pad))) * (stops.length - 1);
    const y = Math.min(r.bottom - pad, Math.max(r.top + pad, e.clientY));
    if (over || held) labelY.set(y);
    else labelY.jump(y);
    const next = Math.round(f);
    if (next !== aimed.current) {
      aimed.current = next;
      setAim(next);
      if (go && e.pointerType === "touch") tick();
    }
    if (!go) return;
    const i = Math.min(stops.length - 2, Math.floor(f));
    page.to(stops[i].y + (stops[i + 1].y - stops[i].y) * linger(f - i));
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
      <AnimatePresence>
        {(over || held) && stops[aim]?.name && (
          <motion.div
            key="label"
            style={{ y: labelY }}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="absolute right-[4.25rem] top-0 max-sm:right-20"
          >
            <motion.div
              layout
              transition={{ duration: 0.35, ease: EASE }}
              style={{ borderRadius: 999 }}
              className="-translate-y-1/2 overflow-hidden whitespace-nowrap bg-ink px-4 py-2 shadow-[0_0_0_1.5px_rgb(255_255_255/0.9)] text-[15px] font-medium text-white"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={aim}
                  layout="position"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  className="block"
                >
                  {stops[aim].name}
                </motion.span>
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="max-sm:origin-right max-sm:scale-[0.8]">
        <motion.div
          ref={bar}
          onPointerEnter={(e) => {
            follow(e, false);
            setOver(true);
          }}
          onPointerLeave={() => setOver(false)}
          onPointerDown={(e) => {
            // A finger is held by what it lands on anyway; taking it over would keep the tap from the switch.
            if (e.pointerType !== "touch") e.currentTarget.setPointerCapture(e.pointerId);
            setHeld(true);
            follow(e, true);
          }}
          onPointerMove={(e) => follow(e, held)}
          onPointerUp={release}
          onPointerCancel={release}
          animate={{ scale: over || held ? 1.5 : 1 }}
          transition={{ type: "spring", stiffness: 130, damping: 20 }}
          className={`pointer-events-auto relative origin-right touch-none before:absolute before:-inset-y-3 before:-left-4 before:-right-2 pointer-fine:before:hidden rounded-full bg-white py-2.5 shadow-[0_0_0_1px_rgb(17_24_29/0.06),0_10px_26px_-14px_rgb(17_24_29/0.45)] ${held ? "cursor-grabbing" : "cursor-grab"}`}
        >
          {stops.map((_, i) => (
            <Dot key={i} at={at} i={i} />
          ))}
          {tapsSwitch() && <input type="checkbox" tabIndex={-1} ref={(el) => el?.setAttribute("switch", "")} className="absolute inset-0 m-0 size-full cursor-grab touch-none opacity-0" />}
        </motion.div>
      </div>
    </motion.div>
  );
}
