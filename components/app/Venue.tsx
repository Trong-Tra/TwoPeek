"use client";

// Where a batch's leftover goes: the pair's Orca pool, read live. Orders match
// each other first at one price; only the imbalance would swap through the
// pool. Routing lands with the program.
import type { MarketDef } from "@/lib/market/markets";
import { palette } from "@/lib/palette";
import { feedIsMock } from "@/components/feed/useFeed";
import { useVenue } from "./useVenue";

const fmt = (c: bigint) => `${(c / 100n).toLocaleString("en-US")}.${String(c % 100n).padStart(2, "0")}`;

export function Venue({ def, refPrice }: { def: MarketDef; refPrice: bigint | null }) {
  const v = useVenue(def);
  // Against a made-up price the gap means nothing.
  const gap = v.cents !== null && refPrice && !feedIsMock() ? (Number(v.cents - refPrice) / Number(refPrice)) * 100 : null;
  const title = def.ours
    ? "A TwoPeek test pool on Orca devnet, opened at Pyth's price. Only a batch's imbalance would swap here, once the program is on chain."
    : "Orca's public devnet pool; devnet traders set its price, not the market. Only a batch's imbalance would swap here, once the program is on chain.";
  return (
    <a
      href={`https://explorer.solana.com/address/${def.pool}?cluster=devnet`}
      target="_blank"
      rel="noreferrer"
      title={title}
      className="inline-flex items-center gap-2 rounded-full bg-mist px-3 py-1.5 text-sm text-muted transition-colors hover:text-text"
    >
      <span>Leftover goes to</span>
      <b className="font-medium text-text">Orca</b>
      {v.cents !== null ? (
        <>
          <span className="tabular-nums text-text">{fmt(v.cents)}</span>
          {gap !== null && (
            <span className="tabular-nums" style={{ color: Math.abs(gap) < 1 ? palette.upText : palette.down }}>
              {gap >= 0 ? "+" : "−"}
              {Math.abs(gap).toFixed(2)}% vs Pyth
            </span>
          )}
        </>
      ) : (
        <span>{v.error ? "pool unreachable" : "reading…"}</span>
      )}
      <span aria-hidden>↗</span>
    </a>
  );
}
