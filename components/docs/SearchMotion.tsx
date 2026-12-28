"use client";

// The moving parts of the search box. Everything follows the site's one curve
// and stops where it lands: no bounce, no spin. All of it stands still under
// reduced motion.
import { AnimatePresence, animate, motion, useMotionTemplate, useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { EASE } from "../landing/type";

const HINTS = ["Search docs", "Try “bond”", "Try “slots”", "Try “price”"];
const TURN_MS = 4200;

/** The words in the empty box. While it waits, one line slides up to make way for the next. */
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
    <span className={`pointer-events-none absolute inset-0 my-auto flex h-7 items-center overflow-hidden whitespace-pre font-medium text-muted transition-opacity duration-100 ${hidden ? "opacity-0" : ""}`} aria-hidden>
      <AnimatePresence initial={false}>
        <motion.span
          key={text}
          className="absolute"
          initial={{ y: 28, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -28, opacity: 0 }}
          transition={{ duration: still ? 0 : 0.7, ease: EASE }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** The mark behind the picked row. It glides, its leading edge a little ahead of the other. */
export function Mark({ list, at, on }: { list: RefObject<HTMLUListElement | null>; at: string; on: unknown }) {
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
    const lead = { duration: 0.28, ease: EASE };
    const follow = { duration: 0.42, ease: EASE };
    const runs = [animate(top, a, down ? follow : lead), animate(end, b, down ? lead : follow)];
    return () => runs.forEach((r) => r.stop());
  }, [list, at, on, still, top, end]);
  return <motion.span style={{ clipPath }} className="absolute inset-0 bg-mist lg:bg-white" aria-hidden />;
}
