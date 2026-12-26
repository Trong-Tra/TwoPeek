"use client";

// The benchmark races, small: three side by side, each bar as long as its time.
import { motion, useReducedMotion } from "motion/react";
import { RACES } from "@/lib/blood";
import { EASE } from "../type";

export function Races() {
  const still = useReducedMotion() ?? false;
  return (
    <dl className="grid gap-7 sm:grid-cols-3 sm:gap-8 lg:gap-10">
      {RACES.map((r) => (
        <div key={r.job}>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-[15px] font-medium leading-tight">{r.job}</dt>
            <dd className="whitespace-nowrap font-display text-xl font-medium leading-none tracking-[-0.03em] tabular-nums">{(r.other / r.blood).toFixed(1)}×</dd>
          </div>
          <dd className="mt-3 grid gap-2.5">
            {[
              { who: "Blood", ms: r.blood, tone: "bg-leader-a" },
              { who: r.name, ms: r.other, tone: "bg-ink/12" },
            ].map(({ who, ms, tone }) => (
              <div key={who}>
                <div className="flex justify-between text-[13px] leading-tight text-muted">
                  <span>{who}</span>
                  <span className="tabular-nums">{ms.toFixed(1)} ms</span>
                </div>
                <motion.span
                  className={`mt-1 block h-2 rounded-full ${tone}`}
                  style={{ width: `${(ms / r.other) * 100}%` }}
                  initial={{ clipPath: still ? "inset(0 0% 0 0 round 99px)" : "inset(0 100% 0 0 round 99px)" }}
                  whileInView={{ clipPath: "inset(0 0% 0 0 round 99px)" }}
                  viewport={{ once: true }}
                  transition={{ duration: still ? 0 : ms / 40, ease: EASE, delay: 0.3 }}
                />
              </div>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Where the figures come from, and how to read them. */
export function Source({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[13px] text-muted sm:text-[15px] ${className}`}>
      Time to finish the same job, shorter is better. Blood’s own benchmarks, from{" "}
      <a href="https://blood-lang.org/" target="_blank" rel="noreferrer" className="whitespace-nowrap font-medium text-ink underline decoration-text/30 underline-offset-[5px] transition hover:decoration-text">
        blood-lang.org
      </a>
    </p>
  );
}
