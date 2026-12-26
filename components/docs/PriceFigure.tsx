"use client";

// A small batch to change by hand. The price and fills come from the same
// clearing code as the app (lib/clearing.ts).
import { useState } from "react";
import { clear, type Order } from "@/lib/clearing";
import { formatUnits } from "@/lib/market/units";
import { CORNER, LABEL, NUMBER } from "../landing/type";
import { Digits } from "../app/Digits";

/** Sizes in lots of 0.01 SOL, limits in cents of USDC. The first is yours. */
const START: readonly Order[] = [
  { side: "buy", size: 1000n, limit: 14205n },
  { side: "buy", size: 500n, limit: 14200n },
  { side: "sell", size: 800n, limit: 14198n },
  { side: "sell", size: 400n, limit: 14203n },
];
const SOL = 100n;

function Step({ label, value, down, up }: { label: string; value: string; down?: () => void; up: () => void }) {
  const key = "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-xl leading-none transition-colors duration-200 hover:bg-mist focus-visible:outline-2 focus-visible:outline-ink disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <div className="flex items-center justify-between" role="group" aria-label={label}>
      <button type="button" aria-label={`Lower ${label}`} disabled={!down} onClick={down} className={key}>
        −
      </button>
      <span className="font-medium tabular-nums" aria-live="polite">{value}</span>
      <button type="button" aria-label={`Raise ${label}`} onClick={up} className={key}>
        +
      </button>
    </div>
  );
}

export function PriceFigure() {
  const [orders, setOrders] = useState(START);
  const result = clear(orders);
  const change = (i: number, to: Partial<Order>) => setOrders((all) => all.map((o, j) => (j === i ? { ...o, ...to } : o)));
  const cols = "grid grid-cols-[1fr_1fr] items-center gap-x-3 gap-y-1 sm:grid-cols-[5.5rem_8rem_9.5rem_1fr] sm:gap-x-4";
  return (
    <figure aria-label="A batch of four orders you can change" className={`bg-mist p-3 ${CORNER}`}>
      <div className="flex items-end justify-between gap-4 px-3 pb-4 pt-2">
        <div>
          <p className={LABEL}>Clearing price, USDC per SOL</p>
          <p className={`mt-2 ${NUMBER}`}>
            {result ? <Digits text={formatUnits(result.price, 2)} /> : "No match"}
          </p>
        </div>
        <div className="text-right">
          <p className={LABEL}>Traded</p>
          <p className="mt-1 text-xl font-medium tabular-nums tracking-[-0.03em]">{formatUnits(result?.volume ?? 0n, 2)} SOL</p>
        </div>
      </div>
      <div className="rounded-2xl bg-white px-3 py-1 sm:px-4">
        <div className={`${cols} hidden py-2 text-[15px] text-muted sm:grid`} aria-hidden>
          <span>Order</span>
          <span className="text-center">Size, SOL</span>
          <span className="text-center">Limit, USDC</span>
          <span>Filled, SOL</span>
        </div>
        {orders.map((o, i) => {
          const fill = result?.fills[i] ?? 0n;
          const who = i === 0 ? "your order" : `order ${i + 1}`;
          return (
            <div key={i} className={`${cols} border-t border-line py-2 max-sm:first-of-type:border-t-0`}>
              <span className="flex items-center gap-2 font-medium max-sm:pl-1">
                <span className={`size-3 rounded-full ${i === 0 ? "bg-you" : "border-2 border-ink/35"}`} aria-hidden />
                {o.side === "buy" ? "Buy" : "Sell"}
                {i === 0 && <span className="sr-only">, yours</span>}
              </span>
              <span className="flex items-center gap-3 sm:order-last">
                <span className="relative h-2 grow overflow-hidden rounded-full bg-mist" aria-hidden>
                  <span
                    className={`absolute inset-0 origin-left rounded-full transition-[scale] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${i === 0 ? "bg-you" : "bg-ink/35"}`}
                    style={{ scale: `${Number((fill * 1000n) / o.size) / 1000} 1` }}
                  />
                </span>
                <span className="w-12 text-right font-medium tabular-nums">{formatUnits(fill, 2)}</span>
              </span>
              <Step label={`size of ${who}`} value={formatUnits(o.size, 2, 0)} down={o.size > SOL ? () => change(i, { size: o.size - SOL }) : undefined} up={() => change(i, { size: o.size + SOL })} />
              <Step label={`limit of ${who}`} value={formatUnits(o.limit, 2)} down={() => change(i, { limit: o.limit - 1n })} up={() => change(i, { limit: o.limit + 1n })} />
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-4 px-3 pb-1 pt-3 text-[15px] text-muted">
        <span>An example. The first order is yours.</span>
        <button type="button" disabled={orders === START} onClick={() => setOrders(START)} className="cursor-pointer rounded-full px-3 py-1.5 font-medium text-text transition-opacity duration-300 hover:bg-white focus-visible:outline-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-0">
          Reset
        </button>
      </div>
    </figure>
  );
}
