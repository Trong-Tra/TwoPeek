"use client";

// The language behind the server, as races: each pair of bars runs for the time
// the job really took, slowed down. Figures are Blood's own, from blood-lang.org.
import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { Rise, Words } from "./Reveal";
import { EASE, GUTTER, H2, LABEL, LEAD, SCREEN } from "./type";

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

/** One runner: its name in the bar, its time right where the bar ends. */
function Lane({ name, ms, of, run, still, tone }: { name: string; ms: number; of: number; run: boolean; still: boolean; tone: string }) {
  const end = (WAIT + (ms * SLOWER) / 1000) / ROUND;
  const loop = { duration: ROUND, repeat: Infinity };
  return (
    <div className="flex items-center pr-[5.5rem]">
      <div className="relative h-9 shrink-0 lg:h-[clamp(2.25rem,5.6vh,3.25rem)]" style={{ width: `${(ms / of) * 100}%` }}>
        <div className="absolute inset-0 overflow-hidden rounded-full">
          <motion.div
            className={`h-full rounded-full ${tone}`}
            initial={{ x: still ? "0%" : "-101%" }}
            animate={run && !still ? { x: ["-101%", "-101%", "0%", "0%", "-101%"] } : undefined}
            transition={{ ...loop, times: [0, WAIT / ROUND, end, (ROUND - BACK) / ROUND, 1], ease: ["linear", "linear", "linear", EASE] }}
          />
        </div>
        <span className="absolute inset-y-0 left-4 flex items-center text-[15px] font-medium sm:text-base">{name}</span>
        <motion.span
          className="absolute inset-y-0 left-full flex items-center whitespace-nowrap pl-3 text-[15px] tabular-nums text-muted sm:text-base"
          initial={{ opacity: still ? 1 : 0 }}
          animate={run && !still ? { opacity: [0, 0, 1, 1, 0] } : undefined}
          transition={{ ...loop, times: [0, end, end + 0.05, (ROUND - BACK) / ROUND, 1], ease: "easeOut" }}
        >
          {ms.toFixed(1)} ms
        </motion.span>
      </div>
    </div>
  );
}

export function Blood() {
  const track = useRef<HTMLDListElement>(null);
  const run = useInView(track, { amount: 0.3 });
  const still = useReducedMotion() ?? false;
  return (
    <section data-stop="Built with Blood" className="bg-bg">
      <div className={`grid gap-12 lg:grid-cols-2 lg:gap-16 ${SCREEN} ${GUTTER}`}>
        <div className="flex flex-col justify-between gap-10 lg:py-6">
          <h2 className={`${H2} max-w-[13ch]`}>
            <Words text="Built with Blood, because it’s fast." />
          </h2>
          <Rise className="max-w-[44ch]">
            <p className={LEAD}>
              A Solana slot lasts 0.4 seconds. We’re writing the server that follows every one of them in Blood, a new language that compiles to
              native code, with no garbage collector to stop for.
            </p>
            <p className={`mt-4 ${LABEL}`}>
              Blood’s own benchmarks, slowed down {SLOWER} times.{" "}
              <a href="https://blood-lang.org/" target="_blank" rel="noreferrer" className="whitespace-nowrap font-medium text-ink underline decoration-text/30 underline-offset-[5px] transition hover:decoration-text">
                blood-lang.org
              </a>
            </p>
          </Rise>
        </div>
        <div className="flex flex-col gap-8 lg:gap-9 lg:pb-7 lg:pt-10">
          <p className={LEAD}>
            Time to finish the same job. <span className="font-medium">Shorter is better.</span>
          </p>
          <dl ref={track} className="flex flex-1 flex-col justify-between gap-8 lg:gap-4">
            {RACES.map((r) => (
              <div key={r.job}>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-lg font-medium">{r.job}</dt>
                  <dd className="font-display text-[clamp(1.4rem,2vw,2.2rem)] font-medium leading-none tracking-[-0.035em] tabular-nums">
                    {(r.other / r.blood).toFixed(1)}× faster
                  </dd>
                </div>
                <dd className="mt-3 grid gap-1.5">
                  <Lane name="Blood" ms={r.blood} of={r.other} run={run} still={still} tone="bg-leader-a" />
                  <Lane name={r.name} ms={r.other} of={r.other} run={run} still={still} tone="bg-mist" />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
