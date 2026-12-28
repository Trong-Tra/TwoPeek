"use client";

// Live status chip: a pulsing dot in the current leader's
// colour, where the data comes from, and the slot.
// Source, lag and leader live in a small panel on hover or focus.
import { useId, useState } from "react";
import { DEFAULT_SCHEDULE as S, phaseAt, targetBatch, turnOf } from "@/lib/batch";
import { CORNER } from "@/components/landing/type";
import { shortAddress } from "@/lib/feed/window";
import { useCluster, useFeed, useIsMock } from "./useFeed";

const TONE = ["var(--leader-a)", "var(--leader-b)"];

export function FeedPill() {
  const feed = useFeed();
  const cur = feed.current;
  const [open, setOpen] = useState(false);
  const id = useId();
  const c = useCluster();
  const mock = useIsMock();
  const down = feed.mode === "error" && !cur;

  const b = cur ? targetBatch(S, cur.slot) : null;
  const leadTone = cur && b ? TONE[turnOf(S, cur.slot) === turnOf(S, b.commitStart) ? 0 : 1] : "var(--muted)";
  const lag = feed.behindMs === null ? null : Math.round(feed.behindMs / 1000);

  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 cursor-pointer items-center gap-2.5 rounded-full bg-surface px-3 text-[13px] font-medium transition-colors hover:bg-mist focus-visible:outline-2 focus-visible:outline-ink"
      >
        <span className="relative flex size-2" aria-hidden>
          {!down && cur && <span className="absolute inset-0 animate-ping rounded-full opacity-60 motion-reduce:hidden" style={{ background: leadTone }} />}
          <span className="relative size-2 rounded-full" style={{ background: down ? "var(--muted)" : leadTone }} />
        </span>
        {cur ? (
          <>
            {!mock && <span>Solana {c}</span>}
            <span className="tabular-nums text-muted">Slot {cur.slot.toLocaleString("en-US")}</span>
          </>
        ) : (
          <span className="text-muted">{down ? "Chain unreachable" : "Connecting…"}</span>
        )}
      </button>

      <div
        id={id}
        role="status"
        className={`absolute left-0 max-sm:-left-20 top-[calc(100%+8px)] w-72 z-20 ${CORNER} bg-white p-5 text-[15px] shadow-[0_24px_60px_-20px_rgb(17_24_29/0.35)] transition duration-200 ${open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0"}`}
      >
        <p className="font-medium text-text">{mock ? "Current slot" : `Real ${c} slots, replayed`}</p>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-muted">
          {!mock && (
            <>
              <dt>Behind chain</dt>
              <dd className="text-right tabular-nums text-text">{lag === null ? "–" : `${lag} s`}</dd>
            </>
          )}
          <dt>Leader</dt>
          <dd className="text-right font-mono text-text">{cur ? shortAddress(cur.leader) : "–"}</dd>
          <dt>Batch</dt>
          <dd className="whitespace-nowrap text-right tabular-nums text-text">
            {b && cur ? `#${b.id.toLocaleString("en-US")} · ${phaseAt(b, cur.slot) === "commit" ? "open" : "next"}` : "–"}
          </dd>
        </dl>
        {!mock && (
          <p className="mt-3 border-t border-line pt-3 text-[13px] leading-normal text-muted">
            Prices come from each pair’s Orca pool on {c}.{c === "mainnet" && " Chart history from GeckoTerminal."} Orders are simulated.
          </p>
        )}
      </div>
    </div>
  );
}
