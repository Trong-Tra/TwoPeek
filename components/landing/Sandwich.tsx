"use client";

// Try to sandwich it. One by one, the first leader buys, lets you pay more and
// sells, all in its own slots. In a batch, the last slots of one leader and the
// first of the next take orders together, and lib/clearing.ts gives them one
// price. The batch can be pulled longer. Plays once, then it's yours.
import { motion, useInView, useMotionTemplate, useReducedMotion, useSpring } from "motion/react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { tick } from "@/lib/haptics";
import { rng } from "@/lib/rng";
import { sandwich } from "@/lib/story/sandwich";
import { Count } from "./Count";
import { STORY } from "./film/story";
import { Words } from "./Reveal";
import { Switch } from "./Switch";
import { EASE, GUTTER, H2, LABEL, LEAD, NUMBER, CORNER, SCREEN } from "./type";

/** Slots each leader gets in a row, and how long one lasts. */
const SPAN = 4;
const SLOT_MS = 400;
/** Width of a slot, in % of the line. */
const SLOT = 100 / (2 * SPAN);
/** Room kept for the handle at each end, in % of the line. */
const EDGE = 2;
const SIZE = 40;
const ONE = Number(sandwich(STORY.orders, BigInt(SIZE)).after.price);
/** Cents around the batch price, one by one. Made up. */
const STEPS = [
  { who: "Leader buys", tone: "bg-leader-a", off: -99, x: 1.5 * SLOT, y: 58 },
  { who: "You buy", tone: "bg-you", off: 1, x: 2.5 * SLOT, y: 38 },
  { who: "Leader sells", tone: "bg-leader-a", off: 101, x: 3.5 * SLOT, y: 18 },
];
/** Everyone in the batch, left to right: the three above, and the rest. */
const COUNT = 13;
const PLACE = [2, 5, 9];
/** Height of the one price, in % of the frame. */
const LEVEL = 47;
const CROWD = (() => {
  const r = rng(4);
  return Array.from({ length: COUNT }, (_, i) => ({ i, y: 30 + r() * 38, late: r() * 0.35 })).filter((o) => !PLACE.includes(o.i));
})();
const SEALED = [58, 36, 62];

type Mode = "single" | "batch";

export function Sandwich() {
  const still = useReducedMotion() ?? false;
  const stage = useRef<HTMLDivElement>(null);
  const seen = useInView(stage, { amount: 0.6, once: true });
  const [mode, setMode] = useState<Mode>("single");
  const [touched, setTouched] = useState(false);
  const [level, setLevel] = useState(false);
  /** Slots from each leader. */
  const [k, setK] = useState(2);
  const [held, setHeld] = useState(false);
  const batch = mode === "batch";

  useEffect(() => {
    if (!seen || touched) return;
    const t = setTimeout(() => setMode("batch"), 2600);
    return () => clearTimeout(t);
  }, [seen, touched]);
  useEffect(() => {
    const t = setTimeout(() => setLevel(batch), batch && !still ? 1500 : 0);
    return () => clearTimeout(t);
  }, [batch, still]);

  // The frame follows the hand, then eases onto whole slots.
  const reach = useSpring(k, { stiffness: 260, damping: 30 });
  const inset = useMotionTemplate`calc(50% - ${reach} * ${SLOT}%)`;
  const pull = (e: PointerEvent) => {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return;
    const far = (Math.abs(e.clientX - box.left - box.width / 2) / box.width) * 2 * SPAN;
    reach.set(Math.max(0.9, Math.min(SPAN, far)));
    const next = Math.max(1, Math.min(SPAN, Math.round(far)));
    if (next !== k && e.pointerType === "touch") tick();
    setK(next);
  };
  const drop = () => {
    setHeld(false);
    reach.set(k);
  };

  /** Where the i-th order stands inside the batch, in % of the line. */
  const inside = (i: number) => 50 + ((i + 0.5) / COUNT - 0.5) * 2 * (k * SLOT - EDGE);
  const move = (delay = 0) => (still ? { duration: 0 } : { type: "spring" as const, stiffness: 130, damping: 20, delay });
  const facts: [string, number, number, string][] = [
    ["Leader’s profit", batch ? 0 : ((STEPS[2].off - STEPS[0].off) * SIZE) / 100, 2, "USDC"],
    ["You pay", (ONE + (batch ? 0 : STEPS[1].off)) / 100, 2, "USDC"],
    ["Settles after", ((batch ? 3 * k : 1) * SLOT_MS) / 1000, 1, "s"],
  ];

  return (
    <section data-stop="Try to sandwich it" className="bg-bg">
      <div className={`flex flex-col gap-6 ${SCREEN} ${GUTTER}`}>
        <div className="grid items-end gap-6 lg:grid-cols-[1fr_auto] lg:gap-16">
          <div>
            <h2 className={H2}>
              <Words text="Now try to sandwich it." />
            </h2>
            <p className={`mt-4 max-w-[62ch] lg:min-h-[2.7em] ${LEAD}`} aria-live="polite">
              {batch
                ? "In a batch, two leaders’ slots fill together and everyone gets one price. Buying before you and selling after you earns nothing. Pull the batch longer."
                : "One by one, a single leader has all the slots. It buys just before you, lets you pay more, and sells just after."}
            </p>
          </div>
          <div className="w-full sm:w-80">
            <Switch
              label="How trades run"
              options={[
                { value: "single", text: "One by one" },
                { value: "batch", text: "In a batch" },
              ]}
              value={mode}
              onChange={(m) => {
                setTouched(true);
                setMode(m);
              }}
            />
          </div>
        </div>

        <div className={`relative h-96 overflow-hidden bg-mist px-4 sm:px-8 lg:h-auto lg:min-h-0 lg:grow ${CORNER}`}>
          <div ref={stage} className="relative h-full">
            {/* The batch: a white window over the handover. */}
            <motion.div style={{ left: inset, right: inset }} className="absolute bottom-0 top-5">
              <motion.div
                initial={false}
                animate={{ scaleX: batch ? 1 : 0, opacity: batch ? 1 : 0 }}
                transition={{ duration: still ? 0 : 0.8, ease: EASE }}
                className="absolute inset-0 rounded-t-[20px] bg-white"
              />
              <motion.p
                initial={false}
                animate={{ opacity: level ? 1 : 0, y: level ? 0 : 12 }}
                transition={{ duration: still ? 0 : 0.6, ease: EASE }}
                className="absolute inset-x-0 top-[14%] whitespace-nowrap text-center text-[15px] font-medium sm:text-xl"
              >
                {k > 1 ? `${(ONE / 100).toFixed(2)} for everyone` : (ONE / 100).toFixed(2)}
              </motion.p>
            </motion.div>

            <motion.div style={{ left: inset, right: inset, top: `${LEVEL}%` }} className="absolute" aria-hidden>
              <motion.span
                initial={false}
                animate={{ scaleX: level ? 1 : 0 }}
                transition={{ duration: still ? 0 : 0.7, ease: EASE }}
                className="absolute inset-x-0 h-0.5 -translate-y-1/2 bg-ink"
              />
            </motion.div>

            {CROWD.map((o) => (
              <motion.span
                key={o.i}
                initial={false}
                animate={{ left: `${inside(o.i)}%`, top: `${batch ? (level ? LEVEL : o.y) : -12}%`, opacity: batch ? 1 : 0 }}
                transition={move(batch && !level ? 0.35 + o.late : 0)}
                className="absolute -ml-[7px] -mt-[7px] size-3.5 rounded-full bg-[color-mix(in_srgb,var(--ink)_32%,white)] sm:-ml-2.5 sm:-mt-2.5 sm:size-5"
                aria-hidden
              />
            ))}
            {STEPS.map((s, i) => (
              <motion.div
                key={s.who}
                initial={false}
                animate={{ left: `${batch ? inside(PLACE[i]) : s.x}%`, top: `${batch ? (level ? LEVEL : SEALED[i]) : s.y}%` }}
                transition={move(i * 0.06)}
                className="absolute"
              >
                <motion.span
                  initial={false}
                  animate={{ scale: batch ? 0.6 : 1 }}
                  transition={move()}
                  className={`absolute -left-4 -top-4 size-8 rounded-full sm:-left-6 sm:-top-6 sm:size-12 ${s.tone}`}
                  aria-hidden
                />
                <motion.span
                  initial={false}
                  animate={{ opacity: batch ? 0 : 1 }}
                  transition={{ duration: still ? 0 : 0.35 }}
                  className="absolute left-6 top-0 -translate-y-1/2 whitespace-nowrap sm:left-10"
                >
                  <span className="block text-[13px] text-muted sm:text-base">{s.who}</span>
                  <span className="block font-display text-lg font-medium leading-none tracking-[-0.03em] tabular-nums sm:text-[1.7rem]">{((ONE + s.off) / 100).toFixed(2)}</span>
                </motion.span>
              </motion.div>
            ))}

            {/* The slot line. */}
            <div className="absolute inset-x-0 bottom-5 sm:bottom-6">
              <div className="grid grid-cols-8" aria-hidden>
                {Array.from({ length: 2 * SPAN }, (_, i) => {
                  const on = batch ? i >= SPAN - k && i < SPAN + k : i > 0 && i < SPAN;
                  return (
                    <span key={i} className="px-1">
                      <span className={`block h-2.5 rounded-full transition-opacity duration-500 sm:h-3 ${i < SPAN ? "bg-leader-a" : "bg-leader-b"} ${on ? "" : "opacity-25"}`} />
                    </span>
                  );
                })}
              </div>
              <div className="mt-3 flex justify-between px-1 text-[13px] font-medium sm:text-base">
                <span>Leader A</span>
                <span>Leader B</span>
              </div>
            </div>

            <input
              type="range"
              min={1}
              max={SPAN}
              value={k}
              disabled={!batch}
              onChange={(e) => {
                setK(Number(e.target.value));
                reach.set(Number(e.target.value));
              }}
              aria-label="Slots from each leader"
              className="peer sr-only"
            />
            {[0, 1].map((side) => (
              <motion.span
                key={side}
                style={{ [side ? "right" : "left"]: inset, top: `calc(${LEVEL}% - 1.375rem)` }}
                initial={false}
                animate={{ scale: batch ? (held ? 1.15 : 1) : 0 }}
                transition={{ duration: still ? 0 : 0.5, ease: EASE, delay: batch && !held ? 0.3 : 0 }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setHeld(true);
                  setTouched(true);
                }}
                onPointerMove={(e) => held && pull(e)}
                onPointerUp={drop}
                onPointerCancel={drop}
                className={`absolute grid size-11 cursor-ew-resize touch-none place-items-center rounded-full bg-ink text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ink ${side ? "-mr-[1.375rem]" : "-ml-[1.375rem]"}`}
                aria-hidden
              >
                <svg viewBox="0 0 20 20" className="size-5 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7.5 5.5 3 10l4.5 4.5M12.5 5.5 17 10l-4.5 4.5" />
                </svg>
              </motion.span>
            ))}
          </div>
        </div>

        <dl className="grid grid-cols-3 gap-4 sm:gap-8">
          {facts.map(([name, value, digits, unit]) => (
            <div key={name} className="flex flex-col justify-between gap-2 border-t border-line pt-4 lg:flex-row lg:items-baseline">
              <dt className={LABEL}>{name}</dt>
              <dd className={`whitespace-nowrap ${NUMBER} max-sm:text-[1.4rem]`}>
                <Count to={value} digits={digits} />
                <span className="ml-1.5 text-[0.45em] tracking-normal text-muted">{unit}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
