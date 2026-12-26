"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PillLabel } from "./PillLabel";
import { EASE } from "./type";

const SIZE = { sm: "px-5 py-2.5 text-[15px]", md: "px-6 py-3.5 text-[17px]", lg: "px-8 py-4 text-lg" };
/** Lets go if the press led nowhere. */
const HOLD_MS = 6000;

/**
 * Link button. Under the pointer the label steps aside for a small arrow; the
 * pill keeps its size and colour. When its label changes, the old one leaves
 * upwards, arrow and all, and the new one follows it in.
 */
export function Pill({ href, children, size = "md", light = false }: { href: string; children: string; size?: keyof typeof SIZE; light?: boolean }) {
  const still = useReducedMotion() ?? false;
  const [over, setOver] = useState(false);
  // Once pressed, the arrow stays out until this label is replaced, even if the
  // pointer moves off meanwhile, so it leaves together with the label.
  const [pressed, setPressed] = useState<string | null>(null);
  useEffect(() => {
    if (pressed === null) return;
    const t = setTimeout(() => setPressed(null), HOLD_MS);
    return () => clearTimeout(t);
  }, [pressed]);
  return (
    <Link
      href={href}
      onPointerEnter={(e) => e.pointerType === "mouse" && setOver(true)}
      onPointerLeave={() => setOver(false)}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && setOver(true)}
      onBlur={() => setOver(false)}
      onPointerUp={(e) => e.pointerType === "mouse" && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && setPressed(children)}
      className={`relative inline-block overflow-hidden rounded-full text-center font-medium transition-[scale] duration-300 active:scale-[0.97] ${SIZE[size]} ${light ? "bg-white text-ink" : "bg-ink text-white"}`}
    >
      {/* Clips up and down only, so the arrow can stand beside the label. */}
      <span className="grid [overflow-y:clip]">
        <AnimatePresence initial={false}>
          <motion.span
            key={children}
            className="col-start-1 row-start-1 block"
            initial={{ y: "110%" }}
            animate={{ y: 0 }}
            exit={{ y: "-110%" }}
            transition={{ duration: still ? 0 : 0.7, ease: EASE }}
          >
            <PillLabel open={over || pressed === children}>{children}</PillLabel>
          </motion.span>
        </AnimatePresence>
      </span>
    </Link>
  );
}
