"use client";

// One leader's turn, drawn flat. Scrolling plays a sandwich: the leader reads
// an open order, puts its own buy in front, and sells right after. Illustration.
import { motion, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";
import { usePinProgress } from "./pin";

const SLOT_W = 132;
const SLOT_X = (i: number) => 36 + i * (SLOT_W + 14);
const LANE_Y = 214;

function Chip({ x, y, label, tone, opacity = 1 }: { x: MotionValue<number> | number; y: MotionValue<number> | number; label: string; tone: string; opacity?: MotionValue<number> | number }) {
  return (
    <motion.g style={{ x, y, opacity }}>
      <rect width={SLOT_W - 20} height={34} rx={8} fill="#0c1019" stroke={tone} strokeWidth={1.5} />
      <text x={(SLOT_W - 20) / 2} y={22} textAnchor="middle" fill={tone} className="font-mono" fontSize={12}>
        {label}
      </text>
    </motion.g>
  );
}

const STEPS = [
  "The leader orders every transaction in its four slots, and it can read yours before it lands.",
  "It puts its own buy in front of yours. The price moves up.",
  "You fill at the higher price. The leader sells right after you and keeps the difference.",
];

export function Problem() {
  const ref = useRef<HTMLElement>(null);
  const p = usePinProgress(ref);

  // Your order drops into slot 1, then gets pushed to slot 2 by the front-run.
  const youX = useTransform(p, [0.28, 0.42], [SLOT_X(1) + 10, SLOT_X(2) + 10]);
  const youY = useTransform(p, [0, 0.16], [40, LANE_Y + 28]);
  const youOpacity = useTransform(p, [0, 0.06], [0, 1]);
  const eye = useTransform(p, [0.14, 0.22, 0.34], [0, 1, 0.35]);
  const frontY = useTransform(p, [0.3, 0.42], [LANE_Y - 70, LANE_Y + 28]);
  const frontO = useTransform(p, [0.28, 0.34], [0, 1]);
  const backY = useTransform(p, [0.66, 0.78], [LANE_Y - 70, LANE_Y + 28]);
  const backO = useTransform(p, [0.64, 0.7], [0, 1]);
  const priceY = useTransform(p, [0.44, 0.58], [128, 84]);
  const priceTxt = useTransform(p, [0.44, 0.58], [141.6, 141.95], { clamp: true });
  const priceLabel = useTransform(priceTxt, (v) => v.toFixed(2));
  const fillO = useTransform(p, [0.58, 0.64], [0, 1]);
  const step = [useTransform(p, [0.02, 0.1, 0.3, 0.36], [0.3, 1, 1, 0.35]), useTransform(p, [0.3, 0.36, 0.6, 0.66], [0.3, 1, 1, 0.35]), useTransform(p, [0.6, 0.68], [0.3, 1])];

  return (
    <section id="problem" ref={ref} className="relative h-[260vh]">
      <div className="sticky top-0 flex h-screen flex-col justify-center gap-10 px-5 sm:px-10 lg:flex-row lg:items-center lg:gap-16 lg:px-16">
        <div className="max-w-md shrink-0">
          <h2 className="font-display text-3xl font-semibold leading-[1.05] tracking-[-0.02em] text-balance sm:text-5xl">
            Inside one leader&apos;s turn, your order is an open book.
          </h2>
          <ol className="mt-6 space-y-3">
            {STEPS.map((s, i) => (
              <motion.li key={i} style={{ opacity: step[i] }} className="flex gap-3 text-[15px] leading-relaxed text-text/85 sm:text-base">
                <span className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-sell" aria-hidden />
                {s}
              </motion.li>
            ))}
          </ol>
          <p className="mt-6 text-sm text-muted">Illustration of a sandwich. Numbers are made up.</p>
        </div>

        <svg viewBox="0 0 640 340" className="w-full max-w-3xl" role="img" aria-label="Four slots of one leader. The leader places a buy before your order and a sell after it.">
          <text x={36} y={182} fill="#4f8dff" className="font-mono" fontSize={12}>
            one leader · four slots
          </text>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <rect x={SLOT_X(i)} y={LANE_Y} width={SLOT_W} height={90} rx={10} fill="#0a0e17" stroke="#1f63c7" strokeOpacity={0.6} />
              <text x={SLOT_X(i) + 10} y={LANE_Y + 18} fill="#8a93a3" className="font-mono" fontSize={10}>
                slot {i + 1}
              </text>
            </g>
          ))}

          {/* Price, moving with the front-run. */}
          <line x1={36} x2={330} y1={128} y2={128} stroke="#f6f3ea" strokeOpacity={0.5} strokeWidth={1.5} />
          <line x1={330} x2={604} y1={128} y2={128} stroke="#1b2232" strokeDasharray="3 5" />
          <motion.g style={{ y: priceY }}>
            <line x1={330} x2={604} y1={0} y2={0} stroke="#f6f3ea" strokeWidth={1.5} />
            <circle cx={330} cy={0} r={3} fill="#f6f3ea" />
            <motion.text x={604} y={-10} textAnchor="end" fill="#f6f3ea" className="font-mono" fontSize={13}>
              {priceLabel}
            </motion.text>
          </motion.g>
          <text x={36} y={118} fill="#8a93a3" className="font-mono" fontSize={11}>
            price
          </text>

          {/* The leader reading your order. */}
          <motion.g style={{ opacity: eye }}>
            <line x1={SLOT_X(1) + SLOT_W / 2} x2={SLOT_X(1) + SLOT_W / 2} y1={190} y2={LANE_Y + 26} stroke="#4f8dff" strokeDasharray="2 4" />
            <text x={SLOT_X(1) + SLOT_W / 2} y={160} textAnchor="middle" fill="#4f8dff" className="font-mono" fontSize={11}>
              leader reads: buy ≤ 142.10
            </text>
          </motion.g>

          <Chip x={SLOT_X(0) + 10} y={LANE_Y + 28} label="other tx" tone="#3a4458" />
          <Chip x={SLOT_X(1) + 10} y={frontY} label="leader buy" tone="#ffa55c" opacity={frontO} />
          <Chip x={youX} y={youY} label="your buy" tone="#7cc4ff" opacity={youOpacity} />
          <Chip x={SLOT_X(3) + 10} y={backY} label="leader sell" tone="#ffa55c" opacity={backO} />
          <motion.text x={SLOT_X(2) + SLOT_W / 2} y={LANE_Y + 84} textAnchor="middle" fill="#7cc4ff" className="font-mono" fontSize={11} style={{ opacity: fillO }}>
            filled at {""}
            <motion.tspan>{priceLabel}</motion.tspan>
          </motion.text>
        </svg>
      </div>
    </section>
  );
}
