"use client";

// Interactive: pick k (slots from each leader) and watch the batch window
// reshape across the handover. Uses the real batch model, not a drawing.
import { motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import { batchById, phaseAt, turnOf, type Schedule } from "@/lib/batch";

const SPAN = 4;
const SLOTS = Array.from({ length: 12 }, (_, i) => BigInt(i));
const LEADERS = [
  { name: "Leader A", tone: "var(--leader-a-glow)", base: "var(--leader-a)" },
  { name: "Leader B", tone: "var(--leader-b-glow)", base: "var(--leader-b)" },
  { name: "Leader C", tone: "#9aa4b8", base: "#3a4458" },
];
const SLOT_MS = 400;

export function SplitIt() {
  const [k, setK] = useState(2);
  const reduced = useReducedMotion() ?? false;
  const id = useId();
  const s: Schedule = { leaderSpan: SPAN, perLeader: k, revealLen: k };
  const b = batchById(s, 1n); // handover between A (turn 0) and B (turn 1)
  const secs = (n: number) => `${((n * SLOT_MS) / 1000).toFixed(1)} s`;

  return (
    <section id="split" className="px-5 py-32 sm:px-10 lg:px-16">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-[18ch] font-display text-3xl font-semibold leading-[1.05] tracking-[-0.02em] text-balance sm:text-5xl">
          So split every batch across <span className="text-leader-a-glow">two</span>{" "}
          <span className="text-leader-b-glow">leaders</span>.
        </h2>
        <p className="mt-5 max-w-[56ch] text-base leading-relaxed text-text/75">
          A TwoPeek batch takes its orders from the last slots of one leader and the first slots of the next. Each leader includes only
          its share, and neither can decide the batch alone. How many slots each leader gives is a setting. Try it.
        </p>

        <div className="mt-12 rounded-2xl border border-line bg-surface/60 p-5 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <label htmlFor={id} className="text-sm text-muted">
                Slots from each leader
              </label>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="font-display text-5xl font-semibold tabular-nums">{k}</span>
                <span className="font-mono text-sm text-muted">
                  {k}-{k}-{k}: {k} from A, {k} from B, {k} of reveal
                </span>
              </div>
            </div>
            <div className="w-full max-w-xs">
              <input
                id={id}
                type="range"
                min={1}
                max={SPAN}
                step={1}
                value={k}
                onChange={(e) => setK(Number(e.target.value))}
                className="k-range w-full"
                aria-valuetext={`${k} slots from each leader`}
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-muted" aria-hidden>
                {[1, 2, 3, 4].map((n) => (
                  <button key={n} type="button" tabIndex={-1} onClick={() => setK(n)} className={n === k ? "text-text" : "hover:text-text"}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* The ribbon: three leader turns of four slots. */}
          <div className="mt-10 overflow-x-auto pb-2">
            <div className="grid min-w-[640px] grid-cols-12 gap-1.5">
              {LEADERS.map((l) => (
                <div key={l.name} className="col-span-4 pb-2 font-mono text-[11px]" style={{ color: l.tone }}>
                  {l.name}
                </div>
              ))}
              {SLOTS.map((slot) => {
                const phase = phaseAt(b, slot);
                const turn = Number(turnOf(s, slot));
                const l = LEADERS[turn];
                const commit = phase === "commit";
                const reveal = phase === "reveal";
                return (
                  <motion.div
                    key={String(slot)}
                    className="relative h-20 rounded-lg border"
                    animate={{
                      backgroundColor: commit ? l.base : "rgba(12,16,25,0.6)",
                      borderColor: commit ? l.tone : reveal ? "#f6f3ea" : "#1b2232",
                      y: commit && !reduced ? -6 : 0,
                    }}
                    transition={{ duration: reduced ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <span className="absolute left-2 top-1.5 font-mono text-[10px] text-text/60">{Number(slot) + 1}</span>
                    {reveal && (
                      <span className="absolute inset-x-0 bottom-2 text-center font-mono text-[10px] text-price/80">reveal</span>
                    )}
                    {commit && <span className="absolute inset-x-0 bottom-2 text-center font-mono text-[10px] text-text/90">commit</span>}
                  </motion.div>
                );
              })}
            </div>
          </div>

          <dl className="mt-8 grid gap-6 sm:grid-cols-4">
            <div>
              <dt className="text-sm text-muted">Leader A includes</dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-leader-a-glow tabular-nums">
                {k} of {2 * k} slots
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Leader B includes</dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-leader-b-glow tabular-nums">
                {k} of {2 * k} slots
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Orders close after</dt>
              <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">{secs(2 * k)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Settles after</dt>
              <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">{secs(3 * k)}</dd>
            </div>
          </dl>
          <p className="mt-6 max-w-[70ch] text-sm leading-relaxed text-muted">
            {k === SPAN
              ? "At 4 each, the batch takes both leaders' whole turns and the reveal fills the next leader's turn."
              : k === 1
                ? "At 1 each, the batch is just the two slots either side of the handover: fastest, and each leader holds half."
                : `A new batch opens at every handover, every ${SPAN} slots, so batches settle every ${secs(SPAN)} whatever k is.`}{" "}
            Slot times assume 400 ms; real slots vary.
          </p>
        </div>
      </div>
    </section>
  );
}
