"use client";

// Which pair is on screen. A grey pill names it; pressing it opens a list of
// every pair on this network, deepest pool first, with a search box. Arrow
// keys move through the list, Enter picks, Escape or a click outside closes.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { MarketDef } from "@/lib/market/markets";
import { CORNER } from "@/components/landing/type";

const usd = (n: number) =>
  n >= 1e6 ? `$${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}K` : `$${Math.round(n)}`;

const matches = (d: MarketDef, q: string) => {
  const t = q.trim().toLowerCase();
  return !t || d.base.toLowerCase().includes(t) || d.baseToken.symbol.toLowerCase().includes(t) || (d.name ?? "").toLowerCase().includes(t);
};

export function PairPicker({ defs, value, onChange, asOf }: { defs: MarketDef[]; value: string; onChange: (pair: string) => void; asOf?: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const shown = useMemo(() => defs.filter((d) => matches(d, query)), [defs, query]);
  const current = defs.find((d) => d.pair === value) ?? defs[0];

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, [open]);

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function show() {
    setQuery("");
    setActive(Math.max(0, defs.findIndex((d) => d.pair === value)));
    setOpen(true);
  }

  function pick(d: MarketDef | undefined) {
    if (d) onChange(d.pair);
    setOpen(false);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") setActive((a) => Math.min(shown.length - 1, a + 1));
    else if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
    else if (e.key === "Enter") pick(shown[active]);
    else if (e.key === "Escape") setOpen(false);
    else return;
    e.preventDefault();
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : show())}
        className="flex h-[38px] cursor-pointer items-center gap-2 rounded-full bg-mist pl-4 pr-3 text-[15px] font-medium transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-ink"
      >
        <span>{current.base}</span>
        <span className="text-muted">/ USDC</span>
        <svg viewBox="0 0 20 20" className={`size-4 text-muted transition-transform duration-300 ${open ? "rotate-180" : ""}`} aria-hidden>
          <path d="M5 8l5 5 5-5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div
          className={`absolute left-0 top-[calc(100%+8px)] z-30 w-[min(24rem,calc(100vw-2rem))] ${CORNER} bg-white p-2 shadow-[0_24px_60px_-20px_rgb(17_24_29/0.35)]`}
          onKeyDown={onKey}
        >
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            role="combobox"
            aria-expanded
            aria-controls={`${id}-list`}
            aria-activedescendant={shown[active] ? `${id}-${active}` : undefined}
            aria-label="Search pairs"
            placeholder={`Search ${defs.length} pairs`}
            className="h-11 w-full rounded-full bg-mist px-4 text-[15px] outline-none placeholder:text-muted focus-visible:outline-2 focus-visible:outline-ink"
          />
          <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Pairs" className="mt-2 max-h-[min(55svh,24rem)] overflow-y-auto overscroll-contain">
            {shown.map((d, i) => {
              const on = d.pair === value;
              return (
                <li
                  key={d.pair}
                  id={`${id}-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={on}
                  onPointerMove={() => setActive(i)}
                  onClick={() => pick(d)}
                  className={`flex cursor-pointer items-center justify-between gap-4 rounded-2xl px-3 py-2.5 ${i === active ? "bg-mist" : ""}`}
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-[15px] font-medium">
                      {d.base}
                      {d.baseToken.symbol !== d.base && <span className="font-normal text-muted">{d.baseToken.symbol}</span>}
                      {on && (
                        <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
                          <path d="M4 10.5l4 4 8-9" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                    {d.name && <span className="block truncate text-[13px] text-muted">{d.name}</span>}
                  </span>
                  {d.tvl !== undefined && <span className="shrink-0 text-[13px] tabular-nums text-muted">{usd(d.tvl)} deep</span>}
                </li>
              );
            })}
            {!shown.length && <li className="px-3 py-6 text-center text-[15px] text-muted">No pair matches “{query}”.</li>}
          </ul>
          {asOf && defs.some((d) => d.tvl !== undefined) && (
            <p className="border-t border-line px-3 pb-1 pt-2.5 text-[13px] text-muted">Orca pools against USDC. Depth as of {new Date(asOf).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}.</p>
          )}
        </div>
      )}
    </div>
  );
}
