"use client";

import { useState } from "react";
import { DEFAULT_SCHEDULE as S, phaseAt, targetBatch } from "@/lib/batch";
import { sealedSoFar } from "@/lib/market/engine";
import { formatUnits } from "@/lib/market/units";
import { Backdrop } from "@/components/Backdrop";
import { SiteHeader } from "@/components/SiteHeader";
import { CandleChart } from "./CandleChart";
import { Orders } from "./Orders";
import { RecentBatches } from "./RecentBatches";
import { SwapCard } from "./SwapCard";
import { Venue } from "./Venue";
import { marketPriceError, useMarket, useMarkets } from "./useMarket";

const FRAMES = [
  { per: 1, label: "1 batch" },
  { per: 10, label: "10 batches" },
  { per: 40, label: "40 batches" },
];

export function TradeApp() {
  const defs = useMarkets();
  const [pair, setPair] = useState("SOL/USDC");
  const def = defs.find((d) => d.pair === pair) ?? defs[0];
  const base = def.base;
  const m = useMarket(def.pair);
  const [per, setPer] = useState(10);
  const priced = m.ticks.filter((t) => t.price !== null);
  const last = priced.length ? priced[priced.length - 1].price : null;
  const dayAgo = priced.length > 40 ? priced[priced.length - 41].price : null;
  const change =
    last !== null && dayAgo !== null && dayAgo !== 0n
      ? (Number(last - dayAgo) / Number(dayAgo)) * 100
      : null;
  const live = m.ticks.filter((t) => !t.warm);
  const rolled = live.filter((t) => t.rolled).length;
  const open = m.slot !== null ? targetBatch(S, m.slot) : null;
  const err = marketPriceError(def.pair);
  const at =
    m.refTime !== null
      ? new Date(m.refTime * 1000).toLocaleTimeString("en-GB")
      : null;

  return (
    <main className="relative isolate min-h-screen">
      <Backdrop />
      <SiteHeader />
      <div className="mx-auto max-w-[1400px] px-4 pb-16 pt-24 sm:px-6 lg:px-8">
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
          {/* Phones: chart, swap, your orders, recent (wrappers dissolve, order sorts). Desktop: two columns. */}
          <div className="contents lg:block lg:min-w-0 lg:space-y-5">
            <section
              aria-label={`${def.pair} chart`}
              className="order-1 min-w-0 rounded-2xl border border-line bg-surface/60 lg:order-none"
            >
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line px-5 py-4">
                <div>
                  {defs.length > 1 ? (
                    <div role="tablist" aria-label="Pair" className="flex gap-1">
                      {defs.map((d) => (
                        <button
                          key={d.pair}
                          type="button"
                          role="tab"
                          aria-selected={d.pair === def.pair}
                          onClick={() => setPair(d.pair)}
                          className={`rounded-lg px-3 py-1 font-display text-lg font-semibold tracking-tight transition ${d.pair === def.pair ? "bg-text/10 text-text" : "text-muted hover:text-text"}`}
                        >
                          {d.base} <span className="text-muted">/ USDC</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <h1 className="font-display text-lg font-semibold tracking-tight">
                      {def.base} / USDC
                    </h1>
                  )}
                  <p className="mt-1 flex items-baseline gap-3">
                    <span className="font-display text-3xl font-semibold tabular-nums">
                      {last !== null ? formatUnits(last, 2) : "…"}
                    </span>
                    {change !== null && (
                      <span
                        className={`font-mono text-sm tabular-nums ${change >= 0 ? "text-leader-b-glow" : "text-sell"}`}
                      >
                        {change >= 0 ? "+" : ""}
                        {change.toFixed(2)}%{" "}
                        <span className="text-muted">/ 40 batches</span>
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted">
                  <span>
                    Pyth {base}/USD{" "}
                    <b className="font-mono font-normal tabular-nums text-text">
                      {m.ref !== null
                        ? formatUnits(m.ref, 2)
                        : err
                          ? "unreachable"
                          : "…"}
                    </b>
                    {at !== null && <span> · published {at}</span>}
                  </span>
                  <span>
                    batches this visit{" "}
                    <b className="font-mono font-normal tabular-nums text-text">
                      {live.length}
                    </b>
                    {rolled > 0 && (
                      <span className="text-sell"> · {rolled} rolled</span>
                    )}
                  </span>
                  <div
                    className="flex rounded-full border border-line p-0.5"
                    role="radiogroup"
                    aria-label="Candle size"
                  >
                    {FRAMES.map((f) => (
                      <button
                        key={f.per}
                        type="button"
                        role="radio"
                        aria-checked={per === f.per}
                        onClick={() => setPer(f.per)}
                        className={`rounded-full px-2.5 py-1 font-mono text-[11px] transition ${per === f.per ? "bg-text text-bg" : "hover:text-text"}`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="px-2 pb-2 pt-3">
                <CandleChart
                  pair={def.pair}
                  ticks={m.ticks}
                  per={per}
                  refPrice={m.ref}
                  open={
                    open && m.slot !== null
                      ? {
                          id: open.id,
                          sealed: sealedSoFar(S, open.id, m.slot, m.ref),
                          phase:
                            phaseAt(open, m.slot) === "commit"
                              ? "taking orders"
                              : "opens next",
                        }
                      : null
                  }
                />
              </div>
              <p className="border-t border-line px-5 py-3 text-xs leading-relaxed text-muted">
                Each batch window and every rolled batch come from real devnet
                slots. The price follows Pyth&apos;s live {base}/USD; the orders
                around it are simulated until the TwoPeek program is on chain.
              </p>
            </section>
            <div className="order-4 min-w-0 lg:order-none">
              <Orders orders={m.mine} base={base} />
            </div>
          </div>
          <div className="contents lg:block lg:space-y-5">
            <div className="order-2 lg:order-none">
              <SwapCard key={def.pair} pair={def.pair} base={base} slot={m.slot} last={last} />
            </div>
            <div className="order-3 lg:order-none">
              <Venue def={def} refPrice={m.ref} />
            </div>
            <div className="order-5 lg:order-none">
              <RecentBatches ticks={m.ticks} base={base} />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
