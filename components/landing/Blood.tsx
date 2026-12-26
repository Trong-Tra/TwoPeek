"use client";

// The language behind the server, as races: each pair of bars runs for the time
// the job really took, slowed down. Figures are Blood's own, from blood-lang.org.
import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { Rise, Words } from "./Reveal";
import { EASE, GUTTER, H2, LABEL, LEAD, NUMBER, SCREEN } from "./type";

/** Milliseconds each took. */
const RACES = [
  { job: "Read a JSON stream", blood: 17.6, other: 25.1, name: "simdjson" },
  { job: "Search a 50 MB log", blood: 36.3, other: 86.2, name: "ripgrep" },
  { job: "Find words in source code", blood: 34.8, other: 72.7, name: "ripgrep" },
];
const SLOWER = 40;
const LONGEST = Math.max(...RACES.map((r) => r.other));
/** One round: a breath, the race, time to read it, and back. */
const [WAIT, RUN, READ, BACK] = [0.5, (LONGEST * SLOWER) / 1000, 4.5, 0.8];
const ROUND = WAIT + RUN + READ + BACK;

function Lane({ name, ms, run, still, tone }: { name: string; ms: number; run: boolean; still: boolean; tone: string }) {
  const took = (ms * SLOWER) / 1000;
  const times = [0, WAIT / ROUND, (WAIT + took) / ROUND, (ROUND - BACK) / ROUND, 1];
  const loop = { duration: ROUND, repeat: Infinity, times };
  return (
    <div className="flex items-center gap-4">
      <span className="w-[4.6rem] shrink-0 text-[15px] font-medium sm:w-24 sm:text-base">{name}</span>
      <div className="relative h-5 flex-1 overflow-hidden rounded-full">
        <motion.div
          className={`h-full rounded-full ${tone}`}
          style={{ width: `${(ms / LONGEST) * 100}%` }}
          initial={{ x: still ? "0%" : "-101%" }}
          animate={run && !still ? { x: ["-101%", "-101%", "0%", "0%", "-101%"] } : undefined}
          transition={{ ...loop, ease: ["linear", "linear", "linear", EASE] }}
        />
      </div>
      <motion.span
        className="w-[4.6rem] shrink-0 text-right text-[15px] tabular-nums sm:text-base"
        initial={{ opacity: still ? 1 : 0 }}
        animate={run && !still ? { opacity: [0, 0, 0, 1, 1, 0] } : undefined}
        transition={{ ...loop, times: [0, times[1], times[2], times[2] + 0.05, times[3], 1], ease: "easeOut" }}
      >
        {ms.toFixed(1)} ms
      </motion.span>
    </div>
  );
}

export function Blood() {
  const track = useRef<HTMLDListElement>(null);
  const run = useInView(track, { amount: 0.3 });
  const still = useReducedMotion() ?? false;
  return (
    <section data-stop className="bg-bg">
      <div className={`flex flex-col justify-between gap-12 lg:gap-8 ${SCREEN} ${GUTTER}`}>
        <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-end lg:gap-16">
          <h2 className={`${H2} max-w-[13ch]`}>
            <Words text="Built with Blood, because it’s fast." />
          </h2>
          <Rise>
            <p className={`max-w-[42ch] ${LEAD}`}>
              A Solana slot lasts 0.4 seconds. We’re writing the server that follows every one of them in Blood, a new language that compiles to
              native code, with no garbage collector to stop for.
            </p>
          </Rise>
        </div>
        <div>
          <div className={`grid gap-x-10 pb-3 lg:grid-cols-[15rem_1fr_9rem] ${LABEL}`}>
            <p className="lg:col-start-2">
              Time to finish the same job. <span className="font-medium text-ink">Shorter is better.</span>
            </p>
          </div>
          <dl ref={track}>
            {RACES.map((r) => (
              <div key={r.job} className="grid items-center gap-x-10 gap-y-3 border-t border-line py-5 lg:py-4 lg:grid-cols-[15rem_1fr_9rem]">
                <dt className="text-lg font-medium">{r.job}</dt>
                <dd className="grid gap-2 max-lg:order-3">
                  <Lane name="Blood" ms={r.blood} run={run} still={still} tone="bg-leader-a" />
                  <Lane name={r.name} ms={r.other} run={run} still={still} tone="bg-line" />
                </dd>
                <dd className="flex items-baseline gap-2 lg:flex-col lg:items-end lg:gap-1">
                  <span className={NUMBER}>{(r.other / r.blood).toFixed(1)}×</span>
                  <span className={LABEL}>faster</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className={`border-t border-line pt-4 ${LABEL}`}>
            Blood’s own benchmarks, slowed down {SLOWER} times.{" "}
            <a href="https://blood-lang.org/" target="_blank" rel="noreferrer" className="font-medium text-ink underline decoration-text/30 underline-offset-[5px] transition hover:decoration-text">
              See them on blood-lang.org
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
