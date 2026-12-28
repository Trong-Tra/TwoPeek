"use client";

// One screen, read left to right: write an order, watch the batch take it,
// see the one price come out. Phones stack the same pieces.
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatUnits } from "@/lib/market/units";
import { CHART_PLACES } from "@/lib/market/candles";
import { Activity } from "./Activity";
import { FeedPill } from "@/components/feed/FeedPill";
import { setNetwork, useIsMock, useNetwork } from "@/components/feed/useFeed";
import type { Network } from "@/lib/market/networks";
import { EASE } from "@/components/landing/type";
import { palette } from "@/lib/palette";
import { BatchStage, type StageHandle } from "./BatchStage";
import { CandleChart, type Look } from "./CandleChart";
import { Digits } from "./Digits";
import { Segments } from "./Segments";
import { SwapCard } from "./SwapCard";
import { fly, type Point } from "./fly";
import { PairPicker } from "./PairPicker";
import { marketPriceError, marketsAsOf, useMarket, useMarkets, watchPair } from "./useMarket";

/** Hours each candle covers. */
const FRAMES = [1, 2, 4, 8].map((h) => ({ value: h, text: `${h}h` }));
const DAY = 24;
const NETS: { value: Network; text: string }[] = [
  { value: "devnet", text: "Devnet" },
  { value: "mainnet", text: "Mainnet" },
];
const explorer = (address: string, net: Network) => `https://explorer.solana.com/address/${address}${net === "devnet" ? "?cluster=devnet" : ""}`;
const icon = (d: string) => (
  <svg viewBox="0 0 20 20" className="mx-auto size-5" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const LOOKS: { value: Look; text: string; icon: ReactNode }[] = [
  { value: "candles", text: "Candles", icon: icon("M6 2.5v3M6 13.5v4M4 5.5h4v8H4zM14 3.5v3M14 11.5v4M12 6.5h4v5h-4z") },
  { value: "line", text: "Line", icon: icon("M2.5 14 7 8.5l4 3.5 6.5-7.5") },
];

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
  useEffect(() => watchPair(def.pair), [def.pair]);
  const net = useNetwork();
  const mock = useIsMock();
  const still = useReducedMotion() ?? false;
  const stage = useRef<StageHandle>(null);
  const [span, setSpan] = useState(1);
  const [look, setLook] = useState<Look>("candles");
  // The pool's real price. Batch prices are simulated and stay in the batch panel.
  const last = m.ref;
  const before = m.hours.at(-1 - DAY)?.close ?? null;
  const change = m.fine !== null && before ? (Number(m.fine - before) / Number(before)) * 100 : null;
  // Four decimals, so the price moves with the pool; two once it runs to thousands.
  const shown = m.fine === null ? "0.0000" : formatUnits(m.fine, CHART_PLACES, m.fine >= 1000n * 10n ** BigInt(CHART_PLACES) ? 2 : CHART_PLACES);

  function onSealed(id: string, from: Point) {
    if (still) return;
    const to = stage.current?.aim(id);
    if (to) fly(from, to);
  }

  return (
    <main data-look="light" className="flex min-h-svh flex-col px-4 pb-5 pt-20 font-sans sm:px-6 lg:h-svh lg:min-h-[700px] lg:px-8 lg:pt-4">
      <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[330px_minmax(0,1fr)_250px] xl:grid-cols-[380px_minmax(0,1fr)_300px] lg:grid-rows-[minmax(0,1fr)_236px]">
        <Enter i={0} className="max-lg:order-2 lg:row-span-2">
          <SwapCard key={`${def.pair}:${last === null ? "wait" : "priced"}`} pair={def.pair} base={def.base} ready={m.slot !== null} last={last} onSealed={onSealed} />
        </Enter>
        <Enter i={1} className="flex min-h-0 min-w-0 flex-col max-lg:order-1 max-lg:h-[28rem] lg:col-span-2">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 pb-3">
            <div>
              <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-2">
                <PairPicker defs={defs} value={def.pair} onChange={setPair} asOf={marketsAsOf()} />
                <FeedPill />
              </div>
              <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <span className="font-display text-[clamp(3rem,5.4vw,5.5rem)] font-medium leading-none tracking-[-0.045em]">
                  <Digits text={shown} />
                </span>
                {!mock && m.ref !== null && (
                  <a
                    href={explorer(def.pool, net)}
                    target="_blank"
                    rel="noreferrer"
                    title={`The ${def.baseToken.symbol}/${def.quoteToken.symbol} pool on Orca, ${net}`}
                    className="whitespace-nowrap text-[15px] text-muted underline decoration-transparent underline-offset-4 transition-colors hover:text-text hover:decoration-current"
                  >
                    Orca {def.baseToken.symbol}/{def.quoteToken.symbol} pool
                  </a>
                )}
                {marketPriceError(def.pair) && m.ref === null ? (
                  <span className="text-[15px] text-muted">Price feed unreachable</span>
                ) : (
                  change !== null && (
                    <span className="text-[15px] text-muted">
                      <b className="text-lg font-medium tabular-nums" style={{ color: change >= 0 ? palette.upText : palette.down }}>
                        {change >= 0 ? "+" : "−"}
                        {Math.abs(change).toFixed(2)}%
                      </b>{" "}
                      past {DAY}h
                    </span>
                  )
                )}
              </p>
            </div>
            <div className="flex max-w-full flex-wrap items-center gap-3">
              {!mock && (
                <div className="w-44 shrink-0">
                  <Segments label="Network" options={NETS} value={net} onChange={setNetwork} />
                </div>
              )}
              <div className="w-24 shrink-0">
                <Segments label="Chart" options={LOOKS} value={look} onChange={setLook} />
              </div>
              <div className="w-52 min-w-0">
                <Segments label="Time each candle or point covers" options={FRAMES} value={span} onChange={setSpan} />
              </div>
            </div>
          </div>
          <div className="min-h-0 flex-1">
            <CandleChart pair={def.pair} hours={m.hours} span={span} look={look} mine={m.mine} />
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
