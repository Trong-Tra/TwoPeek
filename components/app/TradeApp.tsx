"use client";

// One screen, read left to right: write an order, watch the batch take it,
// see the one price come out. Phones stack the same pieces.
import { motion, useReducedMotion } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import { formatUnits } from "@/lib/market/units";
import { Activity } from "./Activity";
import { FeedPill } from "@/components/feed/FeedPill";
import { EASE } from "@/components/landing/type";
import { palette } from "@/lib/palette";
import { BatchStage, type StageHandle } from "./BatchStage";
import { CandleChart } from "./CandleChart";
import { Digits } from "./Digits";
import { Segments } from "./Segments";
import { SwapCard } from "./SwapCard";
import { fly, type Point } from "./fly";
import { Venue } from "./Venue";
import { marketPriceError, useMarket, useMarkets } from "./useMarket";

const FRAMES = [
  { value: 1, text: "Each batch" },
  { value: 5, text: "5" },
  { value: 10, text: "10" },
];
const LOOKBACK = 40;

function Enter({ i, className, children }: { i: number; className: string; children: ReactNode }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 36 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.07 * i }}>
      {children}
    </motion.div>
  );
}

export function TradeApp() {
  const defs = useMarkets();
  const [pair, setPair] = useState(defs[0].pair);
  const def = defs.find((d) => d.pair === pair) ?? defs[0];
  const m = useMarket(def.pair);
  const still = useReducedMotion() ?? false;
  const stage = useRef<StageHandle>(null);
  const [per, setPer] = useState(5);
  const priced = m.ticks.filter((t) => t.price !== null);
  const last = priced.at(-1)?.price ?? null;
  const before = priced.at(-1 - LOOKBACK)?.price ?? null;
  const change = last !== null && before ? (Number(last - before) / Number(before)) * 100 : null;

  function onSealed(id: string, from: Point) {
    if (still) return;
    const to = stage.current?.aim(id);
    if (to) fly(from, to);
  }

  return (
    <main data-look="light" className="flex min-h-svh flex-col px-4 pb-5 pt-20 font-sans sm:px-6 lg:h-svh lg:min-h-[700px] lg:px-8 lg:pt-4">
      <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[330px_minmax(0,1fr)_250px] xl:grid-cols-[380px_minmax(0,1fr)_300px] lg:grid-rows-[minmax(0,1fr)_236px]">
        <Enter i={0} className="max-lg:order-2 lg:row-span-2">
          <SwapCard key={def.pair} pair={def.pair} base={def.base} ready={m.slot !== null} last={last} onSealed={onSealed} />
        </Enter>
        <Enter i={1} className="flex min-h-0 min-w-0 flex-col max-lg:order-1 max-lg:h-[28rem] lg:col-span-2">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 pb-3">
            <div>
              <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-2">
                {defs.length > 1 ? (
                  <span className="flex items-center gap-2">
                    <Segments label="Pair" options={defs.map((d) => ({ value: d.pair, text: d.base }))} value={def.pair} onChange={setPair} />
                    <span className="text-[15px] font-medium text-muted">/ USDC</span>
                  </span>
                ) : (
                  <h1 className="text-[15px] font-medium text-muted">{def.base} / USDC</h1>
                )}
                <FeedPill />
              </div>
              <p className="flex items-baseline gap-4">
                <span className="font-display text-[clamp(3rem,5.4vw,5.5rem)] font-medium leading-none tracking-[-0.045em]">
                  <Digits text={last !== null ? formatUnits(last, 2) : "0.00"} />
                </span>
                {marketPriceError(def.pair) && m.ref === null ? (
                  <span className="text-[15px] text-muted">Price feed unreachable</span>
                ) : (
                  change !== null && (
                    <span className="text-[15px] text-muted">
                      <b className="text-lg font-medium tabular-nums" style={{ color: change >= 0 ? palette.upText : palette.down }}>
                        {change >= 0 ? "+" : "−"}
                        {Math.abs(change).toFixed(2)}%
                      </b>{" "}
                      over {LOOKBACK} batches
                    </span>
                  )
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[15px] text-muted">
              <Venue def={def} refPrice={m.ref} />
              <span className="max-sm:hidden">Batches per candle</span>
              <Segments label="Batches per candle" options={FRAMES} value={per} onChange={setPer} />
            </div>
          </div>
          <div className="min-h-0 flex-1">
            <CandleChart pair={def.pair} ticks={m.ticks} per={per} refPrice={m.ref} mine={m.mine} />
          </div>
        </Enter>
        <Enter i={2} className="min-w-0 max-lg:order-3">
          <BatchStage m={m} ref={stage} pair={def.pair} />
        </Enter>
        <Enter i={3} className="min-h-0 max-lg:order-4">
          <Activity orders={m.mine} ticks={m.ticks} base={def.base} />
        </Enter>
      </div>
    </main>
  );
}
