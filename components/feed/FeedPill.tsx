"use client";

// Live status chip for the header: a pulsing dot in the current leader's
// colour, the slot, and the open batch's window (2 + 2 commit, then reveal).
// Source, lag and leader live in a small panel on hover or focus.
import { useId, useState } from "react";
import { DEFAULT_SCHEDULE as S, phaseAt, targetBatch, turnOf } from "@/lib/batch";
import { shortAddress } from "@/lib/feed/window";
import { feedCluster, useFeed } from "./useFeed";

const TONE = ["var(--leader-a-glow)", "var(--leader-b-glow)"];

export function FeedPill() {
  const feed = useFeed();
  const cur = feed.current;
  const [open, setOpen] = useState(false);
  const id = useId();
  const c = feedCluster();
  const down = feed.mode === "error" && !cur;

  const b = cur ? targetBatch(S, cur.slot) : null;
  const cells: bigint[] = [];
  if (b) for (let x = b.commitStart; x < b.revealEnd; x++) cells.push(x);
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
        className="flex h-9 items-center gap-3 rounded-full px-3 text-[13px] transition hover:bg-text/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-leader-a-glow"
      >
        <span className="relative flex size-2" aria-hidden>
          {!down && cur && <span className="absolute inset-0 animate-ping rounded-full opacity-60 motion-reduce:hidden" style={{ background: leadTone }} />}
          <span className="relative size-2 rounded-full" style={{ background: down ? "var(--sell)" : leadTone }} />
        </span>
        {cur ? (
          <>
            <span className="font-mono tabular-nums text-text">{cur.slot.toLocaleString("en-US")}</span>
            <span className="hidden items-center gap-[3px] lg:flex" aria-hidden>
              {cells.map((x) => {
                const commit = x < b!.commitEnd;
                const t = turnOf(S, x) === turnOf(S, b!.commitStart) ? 0 : 1;
                const lit = x <= cur.slot;
                return (
                  <span
                    key={String(x)}
                    className="h-3 w-[5px] rounded-[2px] transition-colors duration-300"
                    style={
                      commit
                        ? { background: lit ? TONE[t] : "transparent", boxShadow: `inset 0 0 0 1px ${TONE[t]}` }
                        : { background: lit ? "var(--price)" : "transparent", boxShadow: "inset 0 0 0 1px #3a4458" }
                    }
                  />
                );
              })}
            </span>
          </>
        ) : (
          <span className="text-muted">{down ? "Chain unreachable" : `Connecting to ${c}…`}</span>
        )}
      </button>

      <div
        id={id}
        role="status"
        className={`absolute right-0 top-[calc(100%+8px)] w-72 rounded-xl border border-line bg-surface/95 p-4 text-[13px] shadow-[0_18px_40px_-12px_rgba(0,0,0,0.7)] backdrop-blur transition duration-200 ${open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0"}`}
      >
        <p className="font-medium text-text">Real {c} slots, replayed</p>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-muted">
          <dt>Behind chain</dt>
          <dd className="text-right font-mono tabular-nums text-text">{lag === null ? "–" : `${lag} s`}</dd>
          <dt>Leader</dt>
          <dd className="text-right font-mono text-text">{cur ? shortAddress(cur.leader) : "–"}</dd>
          <dt>Batch</dt>
          <dd className="whitespace-nowrap text-right font-mono tabular-nums text-text">
            {b && cur ? `#${b.id.toLocaleString("en-US")} · ${phaseAt(b, cur.slot) === "commit" ? "open" : "next"}` : "–"}
          </dd>
        </dl>
        <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-muted">
          Live mainnet arrives with the Blood feed server. Orders are simulated.
        </p>
      </div>
    </div>
  );
}
