"use client";

// Seal a swap into the batch taking orders now. No quote: nobody knows the
// price until the batch settles. You set a limit, and fill at the batch's one
// price or not at all. Orders are simulated until the program exists.
import { useState } from "react";
import { DEFAULT_SCHEDULE as S, phaseAt, targetBatch, turnOf } from "@/lib/batch";
import type { Side } from "@/lib/clearing";
import { formatUnits, parseUnits } from "@/lib/market/units";
import { sealOrder } from "./useMarket";

const TONE = ["var(--leader-a-glow)", "var(--leader-b-glow)"];

function BatchStrip({ slot }: { slot: bigint | null }) {
  if (slot === null) return <div className="h-14 animate-pulse rounded-lg bg-line/40" />;
  const b = targetBatch(S, slot);
  const open = phaseAt(b, slot) === "commit";
  const left = Number((open ? b.commitEnd : b.commitStart) - slot);
  const cells: bigint[] = [];
  for (let x = b.commitStart; x < b.revealEnd; x++) cells.push(x);
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-muted">Next batch #{b.id.toLocaleString("en-US")}</span>
        <span className="font-mono tabular-nums text-text">
          {open ? `seals in ${left} slot${left === 1 ? "" : "s"}` : `opens in ${left} slot${left === 1 ? "" : "s"}`}
        </span>
      </div>
      <div className="mt-2 flex gap-1" aria-hidden>
        {cells.map((x) => {
          const commit = x < b.commitEnd;
          // First leader of the batch is A (blue), second is B (teal).
          const t = turnOf(S, x) === turnOf(S, b.commitStart) ? 0 : 1;
          const now = x === slot;
          const past = x < slot;
          return (
            <span
              key={String(x)}
              className={`h-6 flex-1 rounded-[5px] border transition-colors ${now ? "ring-1 ring-text" : ""}`}
              style={
                commit
                  ? { borderColor: TONE[t], background: past || now ? TONE[t] : "transparent", opacity: past ? 0.55 : 1 }
                  : { borderColor: "#3a4458", borderStyle: "dashed", background: past || now ? "#3a4458" : "transparent" }
              }
            />
          );
        })}
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[10px] text-muted">
        <span>2 slots, leader A · 2 slots, leader B</span>
        <span>reveal</span>
      </div>
    </div>
  );
}

export function SwapCard({ pair, base, slot, last }: { pair: string; base: string; slot: bigint | null; last: bigint | null }) {
  const [side, setSide] = useState<Side>("buy");
  const [amount, setAmount] = useState(base === "SOL" ? "1.5" : base === "BTC" ? "0.01" : "0.1");
  const [limitText, setLimitText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const size = parseUnits(amount, 2); // lots of 0.01 base
  const suggested = last === null ? null : side === "buy" ? last + (last * 5n) / 1000n : last - (last * 5n) / 1000n;
  const limit = limitText ? parseUnits(limitText, 2) : suggested;
  const quote = size !== null && limit !== null ? size * limit : null; // lots × cents = 1e-4 USDC
  const valid = size !== null && size > 0n && limit !== null && limit > 0n && slot !== null;

  async function onSeal() {
    if (!valid || slot === null) return;
    setBusy(true);
    const b = targetBatch(S, slot);
    await sealOrder(pair, { side, size: size!, limit: limit! });
    setBusy(false);
    setNote(`Sealed into batch #${b.id.toLocaleString("en-US")}. It reveals when the window closes.`);
  }

  const field = "w-full bg-transparent text-right font-display text-3xl font-semibold tabular-nums outline-none placeholder:text-muted/50";

  return (
    <section aria-label="Seal a swap" className="rounded-2xl border border-line bg-surface/80 p-5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)]">
      <div className="grid grid-cols-2 gap-1 rounded-full bg-bg/70 p-1 text-sm" role="radiogroup" aria-label="Side">
        {(["buy", "sell"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={side === s}
            onClick={() => {
              setSide(s);
              setLimitText("");
            }}
            className={`rounded-full py-1.5 font-medium capitalize transition ${side === s ? (s === "buy" ? "bg-buy text-bg" : "bg-sell text-bg") : "text-muted hover:text-text"}`}
          >
            {s} {base}
          </button>
        ))}
      </div>

      <label className="mt-4 block rounded-xl border border-line bg-bg/50 p-4 focus-within:border-muted">
        <span className="flex justify-between text-xs text-muted">
          <span>{side === "buy" ? "You buy" : "You sell"}</span>
          <span>{base}</span>
        </span>
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={field} placeholder="0.00" aria-invalid={amount !== "" && size === null} />
      </label>

      <label className="mt-2 block rounded-xl border border-line bg-bg/50 p-4 focus-within:border-muted">
        <span className="flex justify-between text-xs text-muted">
          <span>{side === "buy" ? "Pay at most" : "Sell for at least"}</span>
          <span>USDC per {base}</span>
        </span>
        <input
          inputMode="decimal"
          value={limitText}
          onChange={(e) => setLimitText(e.target.value)}
          className={field}
          placeholder={suggested !== null ? formatUnits(suggested, 2) : "…"}
          aria-invalid={limitText !== "" && limit === null}
        />
        <span className="mt-1 block text-right text-[11px] text-muted">
          {last !== null ? `last batch ${formatUnits(last, 2)} · default ${side === "buy" ? "+" : "−"}0.5%` : "waiting for the first batch price"}
        </span>
      </label>

      <dl className="mt-4 space-y-1.5 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">{side === "buy" ? "You pay at most" : "You receive at least"}</dt>
          <dd className="font-mono tabular-nums">{quote !== null ? `${formatUnits(quote, 4, 2)} USDC` : "–"}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Fills at</dt>
          <dd>the batch&apos;s one price, or not at all</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Bond</dt>
          <dd className="font-mono tabular-nums">0.01 SOL, back on reveal</dd>
        </div>
      </dl>

      <div className="mt-5 rounded-xl border border-line bg-bg/40 p-3">
        <BatchStrip slot={slot} />
      </div>

      <button
        type="button"
        disabled={!valid || busy}
        onClick={() => void onSeal()}
        className="mt-5 w-full rounded-full bg-text py-3 font-display text-base font-semibold text-bg transition hover:bg-price active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {busy ? "Sealing…" : slot === null ? "Waiting for the chain…" : !valid ? "Enter an amount and limit" : `Seal ${side}`}
      </button>
      <p className="mt-3 min-h-[2.5em] text-center text-xs leading-relaxed text-muted" aria-live="polite">
        {note ?? "Simulated: no wallet, no tokens move. The batch timing and leaders are real."}
      </p>
    </section>
  );
}

