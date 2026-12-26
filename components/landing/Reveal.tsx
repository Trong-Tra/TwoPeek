"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { EASE } from "./type";

/** A headline whose words rise out of the line, one after another. */
export function Words({ text, delay = 0, now = false }: { text: string; delay?: number; now?: boolean }) {
  const show = { y: "0%", rotate: 0 };
  return text.split(" ").map((w, i) => (
    <span key={i}>
      <motion.span
        className="-mx-[0.06em] -mb-[0.18em] inline-block overflow-hidden px-[0.06em] pb-[0.18em] align-top"
        initial="off"
        {...(now ? { animate: "on" } : { whileInView: "on", viewport: { once: true, amount: 0.4 } })}
      >
        <motion.span
          className="inline-block origin-bottom-left"
          variants={{ off: { y: "115%", rotate: 6 }, on: { ...show, transition: { duration: 1.1, ease: EASE, delay: delay + i * 0.07 } } }}
        >
          {w}
        </motion.span>
      </motion.span>{" "}
    </span>
  ));
}

/** A block that eases up into place when it comes into view. */
export function Rise({ children, delay = 0, now = false, className }: { children: ReactNode; delay?: number; now?: boolean; className?: string }) {
  const on = { opacity: 1, y: 0 };
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 48 }}
      {...(now ? { animate: on } : { whileInView: on, viewport: { once: true, margin: "0px 0px -8% 0px" } })}
      transition={{ duration: 1.1, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}
