"use client";

// Settle: at reveal the batch's buys and sells draw in as demand and supply,
// they cross at the clearing price (computed by lib/clearing.ts), and that
// price slides onto a small candle chart as the newest tick.
import { motion, useMotionValueEvent, useTransform } from "motion/react";
import { useMemo, useRef, useState } from "react";
import { demandAt, supplyAt } from "@/lib/clearing";
import { buildScenario, formatPrice } from "@/lib/story/scenario";
import { usePinProgress } from "./pin";

const W = 640;
const H = 340;
const CURVE_W = 360;
const CANDLE_X0 = 420;
const PAD = 24;

const LINES = [
  { at: [0, 0.06, 0.4, 0.46], text: "When the reveal opens, every order shows. Buys stack into demand, sells into supply." },
  { at: [0.42, 0.48, 0.66, 0.72], text: "They cross at one price: the price that fills the most volume." },
  { at: [0.68, 0.74, 1, 1.01], text: "Every filled order in the batch gets that price, wherever it sat in the window." },
] as const;

export function Settle() {
  const ref = useRef<HTMLElement>(null);
  const p = usePinProgress(ref);
  const s = useMemo(() => buildScenario(), []);
  const { demand, supply, cross, yOf, maxQ } = useMemo(() => {
    const lo = s.minLimit - 2n;
    const hi = s.maxLimit + 2n;
    const yOf = (price: bigint) => PAD + (Number(hi - price) / Number(hi - lo)) * (H - 2 * PAD);
    let maxQ = 0n;
    for (let x = lo; x <= hi; x++) {
      const d = demandAt(s.orders, x);
      const u = supplyAt(s.orders, x);
      if (d > maxQ) maxQ = d;
      if (u > maxQ) maxQ = u;
    }
    const xOf = (q: bigint) => PAD + (Number(q) / Number(maxQ)) * (CURVE_W - PAD);
    // Demand draws from the top price down, supply from the bottom up.
    const step = (f: (x: bigint) => bigint, down: boolean) => {
      let d = "";
      for (let i = 0n; i <= hi - lo; i++) {
        const x = down ? hi - i : lo + i;
        const px = xOf(f(x)).toFixed(1);
        d += `${d ? "L" : "M"}${px},${yOf(x).toFixed(1)}L${px},${yOf(down ? x - 1n : x + 1n).toFixed(1)}`;
      }
      return d;
    };
    return { demand: step((x) => demandAt(s.orders, x), true), supply: step((x) => supplyAt(s.orders, x), false), cross: { x: xOf(s.volume), y: yOf(s.price) }, yOf, maxQ };
  }, [s]);

  // Earlier candles: illustrative, deterministic, around the scenario's range.
  const candles = useMemo(() => {
    const out: { o: bigint; c: bigint; h: bigint; l: bigint }[] = [];
    let prev = s.price - 9n;
    for (let i = 0; i < 7; i++) {
      const c = prev + BigInt(Math.round(Math.sin(i * 1.7) * 6));
      out.push({ o: prev, c, h: (prev > c ? prev : c) + BigInt(2 + (i % 3)), l: (prev < c ? prev : c) - BigInt(1 + (i % 2)) });
      prev = c;
    }
    return { past: out, open: prev };
  }, [s]);

  const demandLen = useTransform(p, [0.04, 0.38], [0, 1]);
  const supplyLen = useTransform(p, [0.1, 0.44], [0, 1]);
  const dotO = useTransform(p, [0.44, 0.5], [0, 1]);
  const lineX2 = useTransform(p, [0.5, 0.7], [cross.x, W - PAD]);
  const candleT = useTransform(p, [0.7, 0.88], [0, 1]);
  const [shown, setShown] = useState(0);
  useMotionValueEvent(p, "change", (v) => setShown(Math.min(1, Math.max(0, (v - 0.46) / 0.14))));
  const live = candles.open + BigInt(Math.round(Number(s.price - candles.open) * shown));
  const candleTop = useTransform(candleT, (t) => Math.min(yOf(candles.open), yOf(candles.open) + (yOf(s.price) - yOf(candles.open)) * t));
  const candleH = useTransform(candleT, (t) => Math.max(1.5, Math.abs(yOf(s.price) - yOf(candles.open)) * t));
  const cw = (W - PAD - CANDLE_X0) / 9;
  const matched = s.orders.filter((o) => o.matched).length;

  return (
    <section id="settle" ref={ref} className="relative h-[240vh]">
      <div className="sticky top-0 flex h-screen flex-col justify-center gap-8 px-5 sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:gap-16 lg:px-16">
        <div className="max-w-md shrink-0">
          <h2 className="font-display text-3xl font-semibold leading-[1.05] tracking-[-0.02em] text-balance sm:text-5xl">
            One price for the whole batch.
          </h2>
          <div className="relative mt-6 h-28">
            {LINES.map((l) => (
              <Line key={l.text} p={p} at={l.at} text={l.text} />
            ))}
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-4 font-mono text-sm">
            <div>
              <dt className="text-muted">price</dt>
              <dd className="mt-1 text-xl text-price tabular-nums">{shown > 0 ? formatPrice(live) : "sealed"}</dd>
            </div>
            <div>
              <dt className="text-muted">filled</dt>
              <dd className="mt-1 text-xl tabular-nums">
                {shown >= 1 ? matched : "–"} <span className="text-sm text-muted">of {s.orders.length}</span>
              </dd>
            </div>
            <div>
              <dt className="text-muted">volume</dt>
              <dd className="mt-1 text-xl tabular-nums">{shown >= 1 ? `${s.volume} SOL` : "–"}</dd>
            </div>
          </dl>
          <p className="mt-5 text-sm text-muted">Simulated orders, cleared by the real TwoPeek clearing code. Earlier candles are illustrative.</p>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-3xl" role="img" aria-label={`Demand and supply cross at ${formatPrice(s.price)} USDC; the price becomes the newest candle.`}>
          {/* Axes */}
          <line x1={PAD} x2={PAD} y1={PAD} y2={H - PAD} stroke="#1b2232" />
          <line x1={PAD} x2={CURVE_W} y1={H - PAD} y2={H - PAD} stroke="#1b2232" />
          <text x={PAD} y={H - 6} fill="#8a93a3" className="font-mono" fontSize={10}>
            quantity →
          </text>
          <text x={CURVE_W} y={H - 6} textAnchor="end" fill="#8a93a3" className="font-mono" fontSize={10}>
            {String(maxQ)}
          </text>
          <motion.path d={demand} fill="none" stroke="#7cc4ff" strokeWidth={2} style={{ pathLength: demandLen }} />
          <motion.path d={supply} fill="none" stroke="#ffa55c" strokeWidth={2} style={{ pathLength: supplyLen }} />
          <motion.text x={PAD + 6} y={PAD + 12} fill="#7cc4ff" className="font-mono" fontSize={11} style={{ opacity: demandLen }}>
            buys (demand)
          </motion.text>
          <motion.text x={PAD + 6} y={H - PAD - 8} fill="#ffa55c" className="font-mono" fontSize={11} style={{ opacity: supplyLen }}>
            sells (supply)
          </motion.text>

          {/* The clearing price, sliding onto the candles. */}
          <motion.g style={{ opacity: dotO }}>
            <motion.line x1={cross.x} x2={lineX2} y1={cross.y} y2={cross.y} stroke="#f6f3ea" strokeWidth={1.2} strokeDasharray="4 4" />
            <circle cx={cross.x} cy={cross.y} r={5} fill="#f6f3ea" />
            <circle cx={cross.x} cy={cross.y} r={11} fill="none" stroke="#f6f3ea" strokeOpacity={0.35} />
          </motion.g>

          {/* Candles */}
          {candles.past.map((c, i) => {
            const x = CANDLE_X0 + i * cw + cw / 2;
            const up = c.c >= c.o;
            const tone = up ? "#1fd1bd" : "#ffa55c";
            return (
              <g key={i} opacity={0.55}>
                <line x1={x} x2={x} y1={yOf(c.h)} y2={yOf(c.l)} stroke={tone} />
                <rect x={x - cw * 0.3} y={yOf(up ? c.c : c.o)} width={cw * 0.6} height={Math.max(1.5, Math.abs(yOf(c.c) - yOf(c.o)))} fill={tone} />
              </g>
            );
          })}
          <motion.rect
            x={CANDLE_X0 + 7 * cw + cw / 2 - cw * 0.3}
            width={cw * 0.6}
            y={candleTop}
            height={candleH}
            style={{ opacity: candleT }}
            fill={s.price >= candles.open ? "#1fd1bd" : "#ffa55c"}
          />
          <text x={CANDLE_X0} y={PAD - 6} fill="#8a93a3" className="font-mono" fontSize={10}>
            batch prices
          </text>
        </svg>
      </div>
    </section>
  );
}

function Line({ p, at, text }: { p: ReturnType<typeof usePinProgress>; at: readonly number[]; text: string }) {
  const opacity = useTransform(p, [...at], [0, 1, 1, 0]);
  return (
    <motion.p style={{ opacity }} className="absolute inset-0 text-base leading-relaxed text-text/80 sm:text-lg">
      {text}
    </motion.p>
  );
}
