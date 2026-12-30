"use client";

// Which network is on screen: a pulsing dot in the current leader's colour,
// the network and its slot. Pressing it opens a small panel to change network,
// with the source, lag and leader below. Escape or a click outside closes it.
import { useEffect, useId, useRef, useState } from "react";
import { DEFAULT_SCHEDULE as S, phaseAt, targetBatch, turnOf } from "@/lib/batch";
import { CORNER } from "@/components/landing/type";
import { shortAddress } from "@/lib/feed/window";
import type { Network } from "@/lib/market/networks";
import { setNetwork, useCluster, useFeed, useIsMock, useNetwork } from "./useFeed";

const TONE = ["var(--leader-a)", "var(--leader-b)"];
const NETS: { value: Network; text: string; note: string }[] = [
  { value: "devnet", text: "Devnet", note: "Test tokens in TwoPeek’s own pools" },
  { value: "mainnet", text: "Mainnet", note: "Real tokens in Orca’s pools" },
];

export function FeedPill() {
  const feed = useFeed();
  const cur = feed.current;
  const [open, setOpen] = useState(false);
  const id = useId();
  const c = useCluster();
  const mock = useIsMock();
  const net = useNetwork();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const down = feed.mode === "error" && !cur;

  const b = cur ? targetBatch(S, cur.slot) : null;
  const leadTone = cur && b ? TONE[turnOf(S, cur.slot) === turnOf(S, b.commitStart) ? 0 : 1] : "var(--muted)";
  const lag = feed.behindMs === null ? null : Math.round(feed.behindMs / 1000);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    addEventListener("pointerdown", away);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("pointerdown", away);
      removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex h-[38px] cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-full bg-mist pl-4 pr-3 text-[15px] font-medium transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-ink"
      >
        <span className="relative flex size-2" aria-hidden>
          {!down && cur && <span className="absolute inset-0 animate-ping rounded-full opacity-60 motion-reduce:hidden" style={{ background: leadTone }} />}
          <span className="relative size-2 rounded-full" style={{ background: down ? "var(--muted)" : leadTone }} />
        </span>
        {!mock && <span className="first-letter:uppercase">{c}</span>}
        <span className={`tabular-nums text-muted ${mock ? "" : "lg:max-xl:hidden"}`}>
          {cur ? `Slot ${cur.slot.toLocaleString("en-US")}` : down ? "Unreachable" : "Connecting…"}
        </span>
        <svg viewBox="0 0 20 20" className={`size-4 text-muted transition-transform duration-300 lg:max-xl:hidden ${open ? "rotate-180" : ""}`} aria-hidden>
          <path d="M5 8l5 5 5-5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <div
        id={id}
        role="group"
        aria-label="Network"
        className={`absolute left-0 top-[calc(100%+8px)] w-80 z-30 ${CORNER} bg-white p-2 text-[15px] shadow-[0_24px_60px_-20px_rgb(17_24_29/0.35)] transition duration-200 ${open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0"}`}
      >
        {!mock && (
          <div role="radiogroup" aria-label="Network" className="mb-2">
            {NETS.map((n) => (
              <button
                key={n.value}
                type="button"
                role="radio"
                aria-checked={n.value === net}
                onClick={() => {
                  setNetwork(n.value);
                  setOpen(false);
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-mist focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
              >
                <span>
                  <span className="block font-medium text-text">{n.text}</span>
                  <span className="block text-[13px] text-muted">{n.note}</span>
                </span>
                {n.value === net && (
                  <svg viewBox="0 0 20 20" className="size-4 shrink-0" aria-hidden>
                    <path d="M4 10.5l4 4 8-9" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        )}
        <dl className={`grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 px-3 py-3 text-[13px] text-muted ${mock ? "" : "border-t border-line"}`}>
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
          <p className="border-t border-line px-3 pb-2 pt-3 text-[13px] leading-normal text-muted">
            Prices come from each pair’s Orca pool on {c}.{c === "mainnet" && " Chart history from GeckoTerminal."} {c === "devnet" ? "Your orders go on chain; other people’s are simulated." : "Orders are simulated."}
          </p>
        )}
      </div>
    </div>
  );
}
