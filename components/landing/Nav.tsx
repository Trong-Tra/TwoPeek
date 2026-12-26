"use client";

import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform, useVelocity } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { KeyholeMark } from "./KeyholeMark";
import { Pill } from "./Pill";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Part of the bar that unrolls to the right of the mark on load. */
function Unroll({ delay, children }: { delay: number; children: ReactNode }) {
  const still = useReducedMotion() ?? false;
  return (
    <motion.div initial={{ width: 0 }} animate={{ width: "auto" }} transition={still ? { duration: 0 } : { delay, duration: 0.8, ease: EASE }} className="overflow-hidden">
      {children}
    </motion.div>
  );
}

/**
 * One small floating bar in the top right corner, the same on every
 * page: the layout holds it, above the page change, so it never moves.
 * It drops in as the mark alone, then unrolls. The mark's halves part while the
 * page moves, or under the pointer, and close when it comes to rest.
 */
export function Nav() {
  const path = usePathname();
  const inApp = path.startsWith("/app");
  const inDocs = path.startsWith("/docs");
  const still = useReducedMotion() ?? false;
  const { scrollY } = useScroll();
  const speed = useVelocity(scrollY);
  const open = useSpring(1, { stiffness: 210, damping: 17 });
  const gap = useTransform(open, [0, 1], [4, 19], { clamp: false });
  const held = useRef(true);
  const part = (v: number) => !still && open.set(v);
  useMotionValueEvent(speed, "change", (v) => {
    if (!held.current) part(Math.min(1, Math.abs(v) / 1600));
  });
  useEffect(() => {
    if (still) {
      open.jump(0);
      return;
    }
    const t = setTimeout(() => {
      held.current = false;
      open.set(0);
    }, 1250);
    return () => clearTimeout(t);
  }, [still, open]);
  const hold = (on: boolean) => {
    held.current = on;
    part(on ? 1 : 0);
  };
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-[110] flex justify-end px-4 pt-4 sm:px-6">
      <motion.div
        initial={{ y: -90 }}
        animate={{ y: 0 }}
        transition={{ delay: 0.15, duration: 0.8, ease: EASE }}
        className="pointer-events-auto flex h-[52px] items-center rounded-full bg-white px-1.5 text-text shadow-[0_0_0_1px_color-mix(in_srgb,var(--text)_11%,transparent),0_2px_6px_color-mix(in_srgb,var(--text)_7%,transparent),0_16px_34px_-14px_color-mix(in_srgb,var(--text)_42%,transparent)]"
      >
        <Link href="/" className="flex items-center" aria-label="TwoPeek home" onPointerEnter={() => hold(true)} onPointerLeave={() => hold(false)}>
          <KeyholeMark gap={gap} className="mx-2 h-6" />
          <Unroll delay={0.75}>
            <span className="block whitespace-nowrap pr-2 text-lg font-semibold tracking-[-0.03em] sm:pr-5">TwoPeek</span>
          </Unroll>
        </Link>
        <Unroll delay={0.85}>
          <Link
            href="/docs"
            aria-current={inDocs ? "page" : undefined}
            className={`block rounded-full px-4 py-2.5 text-[15px] font-medium transition-colors duration-300 hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink ${inDocs ? "text-text" : "text-muted"}`}
          >
            Docs
          </Link>
        </Unroll>
        <Unroll delay={0.9}>
          {/* One width for both labels, so the bar keeps its size between pages. */}
          <div className="grid w-[142px] whitespace-nowrap text-center">
            <Pill href={inApp ? "/#how" : "/app"} size="sm">{inApp ? "How it works" : "Open the app"}</Pill>
          </div>
        </Unroll>
      </motion.div>
    </header>
  );
}
