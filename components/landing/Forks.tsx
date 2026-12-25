"use client";

// Forks, interactive: drop any commit slot and the real fork rule decides
// whether the batch settles or rolls. Dropped slots lift onto a dead branch.
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { DEFAULT_SCHEDULE as S, batchById, settleOutcome, turnOf } from "@/lib/batch";

const SLOTS = Array.from({ length: 8 }, (_, i) => BigInt(i)); // A = 0..3, B = 4..7
const BATCH = batchById(S, 1n); // commit 2,3 (A) + 4,5 (B)
const isCommit = (s: bigint) => s >= BATCH.commitStart && s < BATCH.commitEnd;
const TONE = ["var(--leader-a-glow)", "var(--leader-b-glow)"];
const BASE = ["var(--leader-a)", "var(--leader-b)"];

const PRESETS: { label: string; dropped: bigint[] }[] = [
  { label: "Every slot lands", dropped: [] },
  { label: "A's last slot is late", dropped: [3n] },
  { label: "B drops both of A's slots", dropped: [2n, 3n] },
];

const W = 74;
const X = (i: number) => 20 + i * (W + 12);
const BASE_Y = 120;

export function Forks() {
  const [dropped, setDroppedRaw] = useState<bigint[]>([3n]);
  // Animate the outcome only after the visitor changes something (keeps hydration identical).
  const [touched, setTouched] = useState(false);
  const setDropped: typeof setDroppedRaw = (v) => {
    setTouched(true);
    setDroppedRaw(v);
  };
  const reduced = useReducedMotion() ?? false;
  const o = settleOutcome(S, BATCH, (s) => !dropped.includes(s));
  const produced = SLOTS.filter((s) => !dropped.includes(s));
  const toggle = (s: bigint) => setDropped((d) => (d.includes(s) ? d.filter((x) => x !== s) : [...d, s].sort((a, b) => Number(a - b))));
  const t = { duration: reduced ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] as const };

  // The chain line runs through produced slots only.
  const chain = produced.map((s) => `${X(Number(s)) + W / 2},${BASE_Y + 30}`).join(" ");

  return (
    <section id="forks" className="px-5 py-32 sm:px-10 lg:px-16">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-[20ch] font-display text-3xl font-semibold leading-[1.05] tracking-[-0.02em] text-balance sm:text-5xl">
          And if a leader drops the other&apos;s slots?
        </h2>
        <p className="mt-5 max-w-[60ch] text-base leading-relaxed text-text/75">
          A leader can build on an older block and leave the previous leader&apos;s last slots off the chain. Then only its own slots would
          hold the batch. So at settle, the program counts the leader turns among the commit slots that survived. Two or more: the batch
          settles. One: it rolls into the next batch, and nobody loses a bond. Tap a slot to drop it.
        </p>

        <div className="mt-12 rounded-2xl border border-line bg-surface/60 p-5 sm:p-8">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Examples">
            {PRESETS.map((p) => {
              const on = p.dropped.length === dropped.length && p.dropped.every((x) => dropped.includes(x));
              return (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDropped(p.dropped)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm transition ${on ? "border-text bg-text text-bg" : "border-line text-text/80 hover:border-muted"}`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="mt-8 overflow-x-auto">
            <svg viewBox="0 0 720 220" className="min-w-[600px]" role="img" aria-label={`Batch ${o.result}: surviving commit slots cover ${o.turns} leader turn${o.turns === 1 ? "" : "s"}.`}>
              <text x={X(0)} y={22} fill={TONE[0]} className="font-mono" fontSize={11}>
                Leader A
              </text>
              <text x={X(4)} y={22} fill={TONE[1]} className="font-mono" fontSize={11}>
                Leader B
              </text>
              {/* Batch bracket under the commit slots. */}
              <line x1={X(2)} x2={X(6) - 12} y1={BASE_Y + 74} y2={BASE_Y + 74} stroke="#8a93a3" strokeOpacity={0.5} />
              <text x={(X(2) + X(6) - 12) / 2} y={BASE_Y + 90} textAnchor="middle" fill="#8a93a3" className="font-mono" fontSize={10}>
                this batch&apos;s commit slots
              </text>
              <motion.polyline points={chain} fill="none" stroke="#6f7c96" strokeWidth={2} initial={false} animate={{ points: chain }} transition={t} />
              {SLOTS.map((s) => {
                const i = Number(s);
                const turn = Number(turnOf(S, s));
                const off = dropped.includes(s);
                const commit = isCommit(s);
                return (
                  <motion.g
                    key={i}
                    initial={false}
                    animate={{ y: off ? -62 : 0, opacity: off ? 0.55 : 1 }}
                    transition={t}
                    style={{ cursor: commit ? "pointer" : "default" }}
                    onClick={() => commit && toggle(s)}
                    role={commit ? "button" : undefined}
                    tabIndex={commit ? 0 : undefined}
                    aria-pressed={commit ? off : undefined}
                    aria-label={commit ? `Slot ${i + 1}, ${off ? "dropped" : "on chain"}` : undefined}
                    onKeyDown={(e) => {
                      if (commit && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        toggle(s);
                      }
                    }}
                    className="outline-none [&:focus-visible>rect]:stroke-[3]"
                  >
                    <rect
                      x={X(i)}
                      y={BASE_Y}
                      width={W}
                      height={60}
                      rx={9}
                      fill={off ? "transparent" : commit ? BASE[turn] : "#0c1019"}
                      stroke={commit ? TONE[turn] : "#3a4458"}
                      strokeDasharray={off ? "4 4" : undefined}
                      strokeWidth={1.5}
                    />
                    <text x={X(i) + 8} y={BASE_Y + 16} fill="#e8ecf2" fillOpacity={0.7} className="font-mono" fontSize={10}>
                      {i + 1}
                    </text>
                    {off && (
                      <text x={X(i) + W / 2} y={BASE_Y + 40} textAnchor="middle" fill="#8a93a3" className="font-mono" fontSize={10}>
                        dropped
                      </text>
                    )}
                  </motion.g>
                );
              })}
            </svg>
          </div>

          <div className="mt-6 flex flex-wrap items-baseline gap-x-6 gap-y-2 border-t border-line pt-6">
            <motion.p
              key={o.result}
              initial={touched && !reduced ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={t}
              className={`font-display text-3xl font-semibold ${o.result === "settles" ? "text-price" : "text-sell"}`}
            >
              {o.result === "settles" ? "Settles" : "Rolls to the next batch"}
            </motion.p>
            <p className="font-mono text-sm text-muted">
              surviving commit slots: {o.surviving.length ? o.surviving.map((s) => Number(s) + 1).join(", ") : "none"} · leader turns: {o.turns}
            </p>
          </div>
          <p className="mt-3 max-w-[70ch] text-sm leading-relaxed text-muted">
            {o.result === "settles"
              ? "Both leaders still have a slot in the batch, so neither decided it alone."
              : "Only one leader's slots are left. The commits in them move to the next batch, which spans B and the next leader; commits that were in dropped blocks are sent again by the app."}
          </p>
        </div>
        <p className="mt-6 max-w-[70ch] text-sm leading-relaxed text-muted">
          The program sees leader turns, not identities: if one validator leads two turns in a row, this check can&apos;t tell.
        </p>
      </div>
    </section>
  );
}
