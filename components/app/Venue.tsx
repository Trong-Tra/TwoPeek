"use client";

// Where a batch's leftover goes: the pair's Orca pool. Orders match each other
// first at one price; only the imbalance would swap through the pool. The pool
// is read live; routing lands with the program.
import type { MarketDef } from "@/lib/market/markets";
import { useVenue } from "./useVenue";

const ORCA = "#ffd15c";
const fmt = (c: bigint) => `${(c / 100n).toLocaleString("en-US")}.${String(c % 100n).padStart(2, "0")}`;

export function Venue({ def, refPrice }: { def: MarketDef; refPrice: bigint | null }) {
  const v = useVenue(def);
  const p = v.pool;
  const gap = v.cents !== null && refPrice ? (Number(v.cents - refPrice) / Number(refPrice)) * 100 : null;
  const short = `${def.pool.slice(0, 4)}…${def.pool.slice(-4)}`;
  return (
    <section aria-labelledby="venue-h" className="rounded-2xl border border-line bg-surface/60">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 id="venue-h" className="text-[15px] font-medium">
          Leftover routes to
        </h2>
        <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[10px] text-muted">devnet</span>
      </div>

      <div className="flex items-center gap-2 px-5 pt-5 font-mono text-[11px] text-muted">
        <span className="rounded-md border border-line px-2 py-1 text-text/80">batch</span>
        <span aria-hidden>→</span>
        <span>leftover</span>
        <span aria-hidden>→</span>
        <span className="rounded-md border px-2 py-1" style={{ borderColor: `${ORCA}66`, color: ORCA }}>
          Orca
        </span>
      </div>

      <div className="px-5 pb-5 pt-4">
        <p className="font-display text-lg font-semibold" style={{ color: ORCA }}>
          Orca Whirlpool · {def.baseToken.symbol} / {def.quoteToken.symbol}
        </p>
        {p && v.cents !== null ? (
          <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-xs text-muted">pool price</dt>
              <dd className="font-mono tabular-nums text-text">{fmt(v.cents)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">vs Pyth</dt>
              <dd className={`font-mono tabular-nums ${gap !== null && Math.abs(gap) < 1 ? "text-leader-b-glow" : "text-sell"}`}>
                {gap === null ? "–" : `${gap >= 0 ? "+" : ""}${gap.toFixed(2)}%`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">fee</dt>
              <dd className="font-mono tabular-nums text-text">{(p.feeRate / 10000).toFixed(2)}%</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-3 text-sm text-muted">{v.error ?? "Reading the pool…"}</p>
        )}
        <p className="mt-4 text-xs leading-relaxed text-muted">
          {def.ours
            ? `A TwoPeek test pool on Orca, opened at Pyth's price with test tokens. Only a batch's imbalance would swap here; routing comes with the program.`
            : "Orca's public devnet pool. Its price is set by devnet traders, not the market. Only a batch's imbalance would swap here; routing comes with the program."}
        </p>
        <a
          href={`https://explorer.solana.com/address/${def.pool}?cluster=devnet`}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block font-mono text-xs text-leader-b-glow hover:underline"
        >
          {short} on Explorer ↗
        </a>
      </div>
    </section>
  );
}
