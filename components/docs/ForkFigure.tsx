"use client";

// Press a slot to take it off the chain. The fork rule in lib/batch.ts says
// whether the batch still settles.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { CORNER, EASE, NUMBER } from "../landing/type";
import { DEFAULT_SCHEDULE as S, batchById, commitSlots, settleOutcome, turnOf } from "@/lib/batch";

const BATCH = batchById(S, 1n);
const SLOTS = commitSlots(BATCH);
const LEADERS = [
  { name: "First leader", tone: "bg-leader-a" },
  { name: "Second leader", tone: "bg-leader-b" },
];

function why(turns: number, missing: number): string {
  if (turns === 0) return "None of the batch’s slots are on the chain.";
  if (turns === 1) return "Only one leader is left, and one leader can’t decide a batch.";
  return missing ? "Some slots are missing, but both leaders still have one." : "Both leaders have all their slots on the chain.";
}

export function ForkFigure() {
  const [missing, setMissing] = useState<readonly bigint[]>([]);
  const still = useReducedMotion() ?? false;
  const o = settleOutcome(S, BATCH, (s) => !missing.includes(s));
  const toggle = (s: bigint) => setMissing((m) => (m.includes(s) ? m.filter((x) => x !== s) : [...m, s]));
  return (
    <figure aria-label="The slots of one batch. Press one to take it off the chain." className={`bg-mist p-3 ${CORNER}`}>
      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-white p-3">
        {LEADERS.map((l, turn) => (
          <div key={l.name}>
            <p className="px-1 text-[15px] font-medium">{l.name}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {SLOTS.filter((s) => turnOf(S, s) === BigInt(turn)).map((s, i) => {
                const off = missing.includes(s);
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={off}
                    aria-label={`${l.name}, slot ${i + 1}: ${off ? "missing" : "on the chain"}`}
                    onClick={() => toggle(s)}
                    className="group relative h-32 cursor-pointer rounded-xl border-2 border-dashed border-ink/20 outline-offset-4 focus-visible:outline-2 focus-visible:outline-ink sm:h-36"
                  >
                    <span className={`absolute inset-0 grid place-items-center text-[15px] text-muted transition-opacity duration-500 ${off ? "" : "opacity-0"}`}>Missing</span>
                    <span
                      className={`absolute -inset-0.5 flex items-end justify-center rounded-xl pb-3 text-[15px] font-medium text-on transition-[translate,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${l.tone} ${off ? "translate-y-8 opacity-0" : "group-hover:-translate-y-1"}`}
                    >
                      Remove
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-end justify-between gap-4 px-3 pb-1 pt-4" aria-live="polite">
        <div>
          <p className={`grid overflow-hidden pb-[0.15em] ${NUMBER}`}>
            <AnimatePresence initial={false}>
              <motion.span
                key={o.result}
                className="col-start-1 row-start-1"
                initial={{ y: "110%" }}
                animate={{ y: 0 }}
                exit={{ y: "-110%" }}
                transition={{ duration: still ? 0 : 0.6, ease: EASE }}
              >
                {o.result === "settles" ? "It settles" : "It rolls over"}
              </motion.span>
            </AnimatePresence>
          </p>
          <p className="mt-1 min-h-[2.8em] leading-[1.4] text-pretty text-muted sm:min-h-[1.4em]">{why(o.turns, missing.length)}</p>
        </div>
        <button
          type="button"
          disabled={!missing.length}
          onClick={() => setMissing([])}
          className="cursor-pointer rounded-full px-3 py-1.5 text-[15px] font-medium transition-[opacity,background-color] duration-300 hover:bg-white focus-visible:outline-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-0"
        >
          Reset
        </button>
      </div>
    </figure>
  );
}
