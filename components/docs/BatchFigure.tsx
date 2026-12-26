"use client";

// One batch, slot by slot, on the real batch model. It plays by itself; drag
// across it, or use the arrow keys, to go to a slot. Dark while orders are sealed.
import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { CORNER } from "../landing/type";
import { DEFAULT_SCHEDULE as S, batchById, phaseAt, turnOf, type Phase } from "@/lib/batch";

const SLOTS = 12;
const STEP_MS = 850;
const HOLD_MS = 2600;
/** The first slot in which the batch is settled, plus one to look at it. */
const LAST = 9;
const B = batchById(S, 1n);
const LEADERS = [
  { name: "First leader", bar: "bg-leader-a", night: "bg-bright-a" },
  { name: "Second leader", bar: "bg-leader-b", night: "bg-bright-b" },
  { name: "Next leader", bar: "bg-current", night: "bg-current" },
];

/** Orders: the slot each lands in, its height there, and its limit's height once open. */
const ORDERS = [
  { slot: 2, y: 80, open: 58 },
  { slot: 2, y: 56, open: 84 },
  { slot: 3, y: 70, open: 70, you: true },
  { slot: 4, y: 82, open: 88 },
  { slot: 4, y: 58, open: 60 },
  { slot: 5, y: 68, open: 74 },
] as const;
const YOURS = 3;
const PRICE_Y = 50;
const middle = (slot: number) => ((slot + 0.5) / SLOTS) * 100;

/** Where an order is at a slot, in percent of the figure. */
function place(i: number, now: number): { x: number; y: number; on: boolean } {
  const o = ORDERS[i];
  if (now < o.slot) return { x: middle(o.slot), y: 8, on: false };
  const opens = i < 3 ? 6 : 7;
  if (now >= Number(B.revealEnd)) return { x: middle(8 + (i * 3) / (ORDERS.length - 1)), y: PRICE_Y, on: true };
  if (now >= opens) return { x: middle(opens) + ((i % 3) - 1) * 2, y: o.open, on: true };
  return { x: middle(o.slot), y: o.y, on: true };
}

const TELL: Record<Phase, { name: string; chain: string }> = {
  upcoming: { name: "Not open yet", chain: "Nothing from this batch" },
  commit: { name: "Commit", chain: "Hashes only" },
  reveal: { name: "Reveal", chain: "Orders, as they open" },
  settled: { name: "Settled", chain: "One price and every fill" },
};
const yours = (now: number, phase: Phase) =>
  phase === "settled" ? "Filled at the one price" : phase === "reveal" ? "Open, checked against its hash" : now >= YOURS ? "Sealed in the first half" : "Still with you";

export function BatchFigure() {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, { amount: 0.4 });
  const still = useReducedMotion() ?? false;
  const [now, setNow] = useState(1);
  const [paused, setPaused] = useState(false);
  const playing = !paused && !still;
  useEffect(() => {
    if (!playing || !seen) return;
    const t = setTimeout(() => setNow((n) => (n >= LAST ? 1 : n + 1)), now >= LAST ? HOLD_MS : STEP_MS);
    return () => clearTimeout(t);
  }, [now, playing, seen]);

  const phase = phaseAt(B, BigInt(now));
  const dark = phase === "commit";
  const since = (now - Number(B.commitStart)) * 0.4;
  const facts = [
    ["Phase", TELL[phase].name],
    ["On chain", TELL[phase].chain],
    ["Your order", yours(now, phase)],
  ];
  return (
    <figure
      ref={ref}
      aria-label="One batch, slot by slot"
      className={`relative isolate flex grow flex-col overflow-hidden bg-mist p-4 ${CORNER} transition-colors duration-700 sm:p-6 ${dark ? "text-white" : "text-ink"}`}
    >
      {/* Dark while sealed, on its own layer so it eases. */}
      <div className={`absolute inset-0 -z-10 bg-ink transition-opacity duration-700 ${dark ? "" : "opacity-0"}`} aria-hidden />
      <div className="relative h-52 rounded-2xl outline-offset-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-current sm:h-60 lg:h-auto lg:min-h-52 lg:grow">
        <div className="absolute inset-0 grid grid-cols-12" aria-hidden>
          {Array.from({ length: SLOTS }, (_, i) => {
            const p = phaseAt(B, BigInt(i));
            const mine = p === "commit" || p === "reveal";
            const bar = mine ? LEADERS[Number(turnOf(S, BigInt(i)))][dark ? "night" : "bar"] : "bg-current";
            return (
              <div key={i} className="flex items-end px-[2px] sm:px-1">
                <div
                  className={`w-full rounded-lg transition-[opacity,background-color] duration-500 sm:rounded-2xl ${bar}`}
                  style={{ height: p === "commit" ? "100%" : p === "reveal" ? "66%" : "16%", opacity: mine ? (i <= now ? 1 : 0.3) : 0.12 }}
                />
              </div>
            );
          })}
        </div>
        {/* The one price, drawn when the batch settles. */}
        <div className="absolute right-0 h-0.5 origin-left bg-current transition-[scale,opacity] duration-700" style={{ top: `${PRICE_Y}%`, width: "33.333%", scale: phase === "settled" ? "1 1" : "0 1", opacity: phase === "settled" ? 1 : 0 }} aria-hidden />
        <p className="absolute right-0 top-[24%] text-[15px] font-medium transition-opacity duration-500 sm:text-lg" style={{ opacity: phase === "settled" ? 1 : 0 }} aria-hidden>
          One price
        </p>
        <div className="absolute inset-0" style={{ containerType: "size" }} aria-hidden>
          {ORDERS.map((o, i) => {
            const at = place(i, now);
            return (
              <span
                key={i}
                className={`absolute -left-2 -top-2 size-4 rounded-full ring-2 transition-[transform,opacity,background-color] duration-700 ease-[cubic-bezier(0.3,1.25,0.5,1)] motion-reduce:transition-none sm:-left-2.5 sm:-top-2.5 sm:size-5 ${"you" in o ? "z-10 bg-you ring-white" : "bg-ink/50 ring-transparent"}`}
                style={{ transform: `translate(${at.x}cqw, ${at.y}cqh) scale(${at.on ? 1 : 0.4})`, opacity: at.on ? 1 : 0, transitionDelay: `${i * 35}ms` }}
              />
            );
          })}
        </div>
        <input
          type="range"
          min={0}
          max={SLOTS - 1}
          value={now}
          onChange={(e) => {
            setPaused(true);
            setNow(Number(e.target.value));
          }}
          aria-label="Slot"
          aria-valuetext={`Slot ${now + 1} of ${SLOTS}: ${TELL[phase].name}`}
          className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0"
        />
      </div>

      {/* Now: a marker under the slots. */}
      <div className="relative mt-2 h-1.5" style={{ containerType: "inline-size" }} aria-hidden>
        <span className="absolute left-0 top-0 h-full w-1/12 px-1 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" style={{ transform: `translateX(${(now / SLOTS) * 100}cqw)` }}>
          <span className="block h-full rounded-full bg-current" />
        </span>
      </div>
      <div className="mt-2 grid grid-cols-3 text-center text-[15px] font-medium sm:text-base" aria-hidden>
        {LEADERS.map((l) => (
          <span key={l.name}>{l.name}</span>
        ))}
      </div>

      <div className="mt-4 flex items-end gap-4 border-t border-current/15 pt-4">
        <dl className="grid grow gap-x-6 gap-y-3 sm:grid-cols-[0.8fr_1.2fr_1.5fr]">
          {facts.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 sm:block">
              <dt className="whitespace-nowrap text-[15px] opacity-70 sm:text-base">
                {k === "Your order" && <span className="mr-2 inline-block size-3 rounded-full bg-you ring-2 ring-white" aria-hidden />}
                {k}
                {k === "Phase" && since >= 0 && <span className="tabular-nums"> · {since.toFixed(1)} s in</span>}
              </dt>
              <dd className="text-right font-medium tracking-[-0.02em] sm:mt-0.5 sm:text-left sm:text-xl">{v}</dd>
            </div>
          ))}
        </dl>
        {!still && (
          <button
            type="button"
            aria-label={playing ? "Pause" : "Play"}
            onClick={() => setPaused(playing)}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-current/10 transition-[scale,background-color] duration-300 hover:bg-current/20 focus-visible:outline-2 focus-visible:outline-current active:scale-95"
          >
            <svg viewBox="0 0 20 20" className="size-4" fill="currentColor" aria-hidden>
              {playing ? <path d="M5 3h3.5v14H5zM11.5 3H15v14h-3.5z" /> : <path d="M5.5 2.8v14.4L17 10z" />}
            </svg>
          </button>
        )}
      </div>
    </figure>
  );
}
