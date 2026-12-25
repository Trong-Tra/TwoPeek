"use client";

import type { Tick } from "@/lib/market/candles";
import { formatUnits } from "@/lib/market/units";

/** The last batches that closed on real slots this visit: price, or rolled. */
export function RecentBatches({ ticks, base }: { ticks: Tick[]; base: string }) {
  const live = ticks.filter((t) => !t.warm).slice(-12).reverse();
  return (
    <section aria-label="Recent batches" className="rounded-2xl border border-line bg-surface/60">
      <h2 className="border-b border-line px-5 py-3 text-sm font-medium">Recent batches</h2>
      {live.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted">The first batch of this visit closes within a few seconds.</p>
      ) : (
        <ul className="max-h-[22rem] divide-y divide-line overflow-auto font-mono text-xs tabular-nums">
          {live.map((t) => (
            <li key={String(t.id)} className="flex items-center justify-between gap-4 px-5 py-2">
              <span className="text-muted">#{t.id.toLocaleString("en-US")}</span>
              {t.rolled ? (
                <span className="text-sell" title="The surviving commit slots covered one leader turn, so the batch rolled into the next.">
                  rolled · one leader left
                </span>
              ) : t.price === null ? (
                <span className="text-muted">no cross</span>
              ) : (
                <span>
                  <span className="text-price">{formatUnits(t.price, 2)}</span> <span className="text-muted">· {formatUnits(t.volume, 2)} {base}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
