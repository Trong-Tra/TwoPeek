"use client";

// Your orders, stepping through the batch lifecycle on real slot timing.
import type { MyOrder } from "@/lib/market/engine";
import { formatUnits } from "@/lib/market/units";

const STEPS = ["sealed", "revealed", "settled"] as const;

function Step({ on, done, label }: { on: boolean; done: boolean; label: string }) {
  return (
    <span className={`flex items-center gap-1.5 ${on ? "text-text" : done ? "text-text/60" : "text-muted/50"}`}>
      <span className={`size-1.5 rounded-full ${on ? "bg-text" : done ? "bg-text/50" : "bg-line"}`} />
      {label}
    </span>
  );
}

export function Orders({ orders, base }: { orders: MyOrder[]; base: string }) {
  return (
    <section aria-label="Your orders" className="rounded-2xl border border-line bg-surface/60">
      <h2 className="border-b border-line px-5 py-3 text-sm font-medium">Your orders</h2>
      {orders.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted">Nothing sealed yet. Seal a swap and it shows up here, step by step.</p>
      ) : (
        <ul className="divide-y divide-line">
          {orders.slice(0, 6).map((o) => {
            const at = o.status === "sealed" ? 0 : o.status === "revealed" ? 1 : 2;
            return (
              <li key={o.id} className="grid gap-2 px-5 py-3 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="min-w-0">
                  <p>
                    <span className={o.side === "buy" ? "text-buy" : "text-sell"}>{o.side}</span> {formatUnits(o.size, 2)} {base}{" "}
                    <span className="text-muted">
                      {o.side === "buy" ? "≤" : "≥"} {formatUnits(o.limit, 2)}
                    </span>
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
                    batch #{o.batch.toLocaleString("en-US")}
                    {o.rolls ? ` · rolled ${o.rolls}×` : ""} · {o.hash.slice(0, 10)}…
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px]">
                  {STEPS.map((s, i) => (
                    <Step key={s} label={s} on={i === at} done={i < at} />
                  ))}
                  {o.status === "filled" && o.price !== null && (
                    <span className="text-price">
                      filled {formatUnits(o.fill, 2)}{o.fill < o.size ? ` of ${formatUnits(o.size, 2)}` : ""} @ {formatUnits(o.price, 2)}
                    </span>
                  )}
                  {o.status === "unfilled" && <span className="text-muted">not filled: limit outside the price</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
