"use client";

// Where a batch's leftover goes: Orca's live SOL / devUSDC pool on devnet.
// Orders match each other first at one price; only the imbalance would swap
// through the pool. Routing lands with the program; the pool is read live now.
import { DEVNET_SOL_USDC_POOL } from "@/lib/market/orca";
import { useVenue } from "./useVenue";

const ORCA = "#ffd15c";
const fmt = (c: bigint) => `${c / 100n}.${String(c % 100n).padStart(2, "0")}`;

export function Venue() {
  const v = useVenue();
  const p = v.pool;
  return (
    <section
      aria-labelledby="venue-h"
      className="rounded-2xl border border-line bg-surface/60"
    >
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 id="venue-h" className="text-[15px] font-medium">
          Leftover routes to
        </h2>
        <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[10px] text-muted">
          devnet
        </span>
      </div>

      {/* batch → leftover → Orca */}
      <div className="flex items-center gap-2 px-5 pt-5 font-mono text-[11px] text-muted">
        <span className="rounded-md border border-line px-2 py-1 text-text/80">
          batch
        </span>
        <span aria-hidden>→</span>
        <span>leftover</span>
        <span aria-hidden>→</span>
        <span
          className="rounded-md border px-2 py-1"
          style={{ borderColor: `${ORCA}66`, color: ORCA }}
        >
          Orca
        </span>
      </div>

      <div className="px-5 pb-5 pt-4">
        <p
          className="font-display text-lg font-semibold"
          style={{ color: ORCA }}
        >
          Orca Whirlpool · SOL / devUSDC
        </p>
        {p && v.cents !== null ? (
          <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-xs text-muted">pool price</dt>
              <dd className="font-mono tabular-nums text-text">
                {fmt(v.cents)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">fee</dt>
              <dd className="font-mono tabular-nums text-text">
                {(p.feeRate / 10000).toFixed(2)}%
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">tick</dt>
              <dd className="font-mono tabular-nums text-text">
                {p.tick.toLocaleString("en-US")}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="mt-3 text-sm text-muted">
            {v.error ?? "Reading the pool…"}
          </p>
        )}
        <p className="mt-4 text-xs leading-relaxed text-muted">
          Orders match each other first at one price. Only the imbalance would
          swap through this pool. The pool is read live; routing comes with the
          program. Devnet prices are set by devnet traders, not the market.
        </p>
        <a
          href={`https://explorer.solana.com/address/${DEVNET_SOL_USDC_POOL}?cluster=devnet`}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block font-mono text-xs text-leader-b-glow hover:underline"
        >
          {DEVNET_SOL_USDC_POOL.slice(0, 4)}…{DEVNET_SOL_USDC_POOL.slice(-4)} on
          Explorer ↗
        </a>
      </div>
    </section>
  );
}
