"use client";

// The moving parts of the search box: everything runs on springs, and all of
// it stands still under reduced motion.
import { AnimatePresence, animate, motion, useMotionTemplate, useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type RefObject } from "react";

/** A spring as a CSS curve: runs a little past the end, then settles. */
export const SPRING = `linear(${Array.from({ length: 41 }, (_, i) => {
  const t = i / 40;
  return i === 40 ? 1 : +(1 - Math.exp(-7 * t) * (Math.cos(9 * t) + (7 / 9) * Math.sin(9 * t))).toFixed(4);
}).join(",")})`;

const HINTS = ["Search docs", "Try “bond”", "Try “slots”", "Try “price”"];
const TURN_MS = 3600;

/** The words in the empty box. While it waits, the letters roll over to the next thing to try. */
export function Hint({ waiting, hidden }: { waiting: boolean; hidden: boolean }) {
  const still = useReducedMotion() ?? false;
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!waiting || still) return;
    const t = setInterval(() => setN((k) => (k + 1) % HINTS.length), TURN_MS);
    return () => clearInterval(t);
  }, [waiting, still]);
  // In use it goes back to saying what the box is for.
  const text = HINTS[waiting ? n : 0];
  return (
    <span className={`pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre font-medium text-muted transition-opacity duration-100 ${hidden ? "opacity-0" : ""}`} aria-hidden>
      <AnimatePresence initial={false}>
        <motion.span key={text} className="absolute flex" initial="below" animate="in" exit="above">
          {Array.from(text).map((c, i) => (
            <motion.span
              key={i}
              variants={{ below: { y: 34, rotate: 24 }, in: { y: 0, rotate: 0 }, above: { y: -34, rotate: -24 } }}
              transition={still ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 24, delay: i * 0.022 }}
            >
              {c}
            </motion.span>
          ))}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** The magnifier. It turns right round when the box opens for use and kicks at every letter. */
export function Lens({ inside, query }: { inside: boolean; query: string }) {
  const still = useReducedMotion() ?? false;
  const kick = useRef<SVGGElement>(null);
  const last = useRef(query);
  useEffect(() => {
    if (last.current === query) return;
    const side = query.length % 2 ? 1 : -1;
    last.current = query;
    if (still || !kick.current) return;
    const a = animate(kick.current, { rotate: [side * 32, 0], scale: [1.25, 1] }, { type: "spring", stiffness: 500, damping: 11 });
    return () => a.stop();
  }, [query, still]);
  return (
    <motion.svg
      viewBox="0 0 20 20"
      className={`size-[18px] shrink-0 overflow-visible transition-colors duration-300 ${inside ? "text-text" : "text-muted"}`}
      initial={false}
      animate={{ rotate: inside ? 360 : 0, scale: inside ? 1.15 : 1 }}
      transition={still ? { duration: 0 } : { type: "spring", stiffness: 170, damping: 13 }}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden
    >
      <g ref={kick} style={{ transformBox: "view-box", transformOrigin: "50% 50%" }}>
        <circle cx="8.5" cy="8.5" r="5.5" />
        <path d="M13 13l4 4" />
      </g>
    </motion.svg>
  );
}

const HEX = "0123456789abcdef";

/** A title that arrives sealed, as a hash, and opens from left to right. */
export function Unseal({ text, delay }: { text: string; delay: number }) {
  const still = useReducedMotion() ?? false;
  const [open, setOpen] = useState(0);
  const [noise, setNoise] = useState("");
  useEffect(() => {
    if (still) return;
    const start = performance.now() + delay * 1000;
    let last = 0;
    let id = requestAnimationFrame(function tick(now) {
      const done = Math.max(0, Math.floor((now - start) / 24));
      // The hash changes 20 times a second; faster only reads as a blur.
      if (now - last > 50 || done >= text.length) {
        last = now;
        setNoise(Array.from(text, (c) => (c === " " ? " " : HEX[(Math.random() * 16) | 0])).join(""));
        setOpen(done);
      }
      if (done < text.length) id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [text, delay, still]);
  if (still || open >= text.length) return text;
  return (
    <>
      {text.slice(0, open)}
      <span className="text-muted">{noise.slice(open)}</span>
    </>
  );
}

/** The mark behind the picked row. Its leading edge runs ahead of the other, so it stretches like a drop. */
export function Drop({ list, at, on }: { list: RefObject<HTMLUListElement | null>; at: string; on: unknown }) {
  const still = useReducedMotion() ?? false;
  const top = useMotionValue(0);
  const end = useMotionValue(0);
  const placed = useRef(false);
  const clipPath = useMotionTemplate`inset(${top}px 0 calc(100% - ${end}px) 0 round 18px)`;
  useEffect(() => {
    const row = document.getElementById(at)?.parentElement;
    if (!row || !list.current?.contains(row)) return;
    const [a, b] = [row.offsetTop, row.offsetTop + row.offsetHeight];
    if (still || !placed.current) {
      top.jump(a);
      end.jump(b);
      placed.current = true;
      return;
    }
    const down = a > top.get();
    const fast = { type: "spring", stiffness: 620, damping: 34 } as const;
    const slow = { type: "spring", stiffness: 210, damping: 19 } as const;
    const runs = [animate(top, a, down ? slow : fast), animate(end, b, down ? fast : slow)];
    return () => runs.forEach((r) => r.stop());
  }, [list, at, on, still, top, end]);
  return <motion.span style={{ clipPath }} className="absolute inset-0 bg-mist lg:bg-white" aria-hidden />;
}
