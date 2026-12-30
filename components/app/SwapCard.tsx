"use client";

// Seal a swap into the batch taking orders now. The form works out Orca's
// all-in price for the amount from the pool (fee and price impact, the way
// the program reckons it) and adds your tolerance: the order fills at the
// batch's one price, or through Orca, as long as that stays within it. On
// devnet the order goes to the program, from your wallet's test tokens; on
// mainnet it is simulated.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useReducedMotion } from "motion/react";
import { useIsMock, useNetwork } from "@/components/feed/useFeed";
import { PillLabel } from "@/components/landing/PillLabel";
import { SIDES } from "@/components/landing/sides";
import { Switch } from "@/components/landing/Switch";
import { CORNER } from "@/components/landing/type";
import type { Side } from "@/lib/clearing";
import { quickAmounts } from "@/lib/market/quick";
import { allInCents, worstCents } from "@/lib/market/quote";
import { formatAmount, formatUnits, parseUnits } from "@/lib/market/units";
import { Digits } from "./Digits";
import { Segments } from "./Segments";
import type { Point } from "./fly";
import { OrderFlow, type Draft, type Step } from "./OrderFlow";
import { sealOrder, useMarket, useMarkets } from "./useMarket";
import { leaveWallet, placeOrder, readyFor, useTrade } from "./useTrade";

/**
 * Tolerance: how far past the all-in price the order still goes through, in
 * tenths of a percent. The all-in price already has Orca's fee in it, so this
 * covers only the price moving before the batch opens.
 */
const TOLERANCE = [
  { value: 1, text: "0.1%" },
  { value: 5, text: "0.5%" },
  { value: 10, text: "1%" },
];

const clean = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").replace(/(\.\d\d).+/, "$1").slice(0, 9);
/** Where the page is clear of the header, in px. */
const HEADER = 84;
const FIELD = "w-full min-w-0 bg-transparent font-display font-medium tracking-[-0.045em] tabular-nums outline-none placeholder:text-text";
/** Inside the frame: its corner less its padding, so the two curves run parallel. */
const INNER = "rounded-2xl";
const BOX = `block cursor-text ${INNER} bg-white px-5 pb-3 pt-3.5 ring-ink transition-shadow duration-300 focus-within:ring-2`;
export function SwapCard({ ready, last, onSealed, pair = "SOL/USDC", base = "SOL" }: { ready: boolean; last: bigint | null; onSealed: (id: string, from: Point) => void; pair?: string; base?: string }) {
  const mock = useIsMock();
  const net = useNetwork();
  /** Orders go to the program: devnet, off the mock feed. */
  const real = !mock && net === "devnet";
  const t = useTrade();
  const still = useReducedMotion() ?? false;
  // Fixed once the form opens on a pair (it remounts per pair), so the choices don't shift as the price moves.
  const [quick] = useState(() => quickAmounts(base, last));
  const amounts = quick.picks.map((v) => ({ value: v, text: v }));
  const [side, setSide] = useState<Side>("buy");
  const [amount, setAmount] = useState(quick.start);
  const [tol, setTol] = useState(5);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [step, setStep] = useState<Step>("review");
  const [id, setId] = useState<string | null>(null);
  const m = useMarket(pair);
  const def = useMarkets().find((d) => d.pair === pair);
  const order = (id && m.mine.find((o) => o.id === id)) || null;
  const amountEl = useRef<HTMLInputElement>(null);
  const quoteEl = useRef<HTMLSpanElement>(null);
  const amountBox = useRef<HTMLDivElement>(null);
  const quoteBox = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const buy = side === "buy";

  const size = parseUnits(amount, 2); // lots of 0.01 base
  // Orca's price for this amount, fee and price impact in, from the pool; the last price without one (mock).
  const allIn = !size ? last : m.pool && def ? allInCents(m.pool, def.baseIsA, buy, size, def.baseToken.decimals, def.quoteToken.decimals) : last;
  const limit = allIn === null ? null : worstCents(allIn, buy, tol);
  const quote = size !== null && limit !== null ? size * limit : null; // lots × cents = 1e-4 USDC
  const about = size !== null && allIn !== null ? size * allIn : null;
  const valid = ready && size !== null && size > 0n && limit !== null && limit > 0n;

  // The 3D coins are made ready once the page is quiet, so an order starts without a wait.
  const body = useRef<HTMLDivElement>(null);
  const waiting = draft === null;
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => {
      void import("./coins").then(({ getCoins }) => body.current && getCoins()?.ready(buy ? "USDC" : base, buy ? base : "USDC", body.current));
    }, 1200);
    return () => clearTimeout(t);
  }, [waiting, buy, base]);

  /** What was typed, written the way every later step shows it: "1.50" SOL becomes 1.5. */
  function tidy() {
    if (size !== null) setAmount(formatAmount(size));
  }

  /** The one button: review, then seal, then back to a fresh form. */
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!draft) {
      if (!valid || quote === null) return;
      // On devnet: a wallet, test tokens and the one approval first, in a pop-up if any is missing.
      if (real && !(await readyFor({ pair, side, size, limit }))) return;
      tidy();
      setId(null);
      setStep("review");
      setDraft({ side, size, limit, quote, allIn: allIn ?? limit, tol });
      button.current?.focus({ preventScroll: true });
      // On a phone the top of the form may be under the header by now: show as much as fits above the button.
      const r = form.getBoundingClientRect();
      const up = Math.min(HEADER - r.top, innerHeight - 12 - r.bottom);
      if (up > 0) scrollBy({ top: -up, behavior: still ? "auto" : "smooth" });
    } else if (step === "review") setStep("sealing");
    else if (step === "sealed") setStep("leaving");
  }

  async function onDropped(from: Point) {
    if (!draft) return;
    if (real) {
      const id = await placeOrder({ pair, side: draft.side, size: draft.size, limit: draft.limit }, (id) => onSealed(id, from));
      setId(id);
      setStep("sealed");
      return;
    }
    const sealed = await sealOrder({ side: draft.side, size: draft.size, limit: draft.limit }, pair);
    setId(sealed);
    setStep("sealed");
    onSealed(sealed, from);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape" && draft && step === "review") setStep("leaving");
  }

  const label =
    draft && step !== "leaving"
      ? step === "review"
        ? "Confirm and seal"
        : "New order"
      : !ready
        ? "Waiting for the chain"
        : real && t.stage === "checking"
          ? "Checking your wallet…"
          : !valid
            ? "Enter an amount"
            : buy
              ? "Seal buy order"
              : "Seal sell order";
  const who = t.account ? `${t.account.address.slice(0, 4)}…${t.account.address.slice(-4)}` : null;

  return (
    <form aria-label="Seal a swap" onSubmit={(e) => void onSubmit(e)} onKeyDown={onKeyDown} className={`flex h-full flex-col gap-3 bg-mist p-3 ${CORNER}`}>
      <div ref={body} className="relative flex flex-1 flex-col">
        {draft && (
          <OrderFlow
            draft={draft}
            base={base}
            step={step}
            order={order}
            slot={m.slot}
            parts={{ amount: amountEl, quote: quoteEl, amountBox, quoteBox }}
            onDropped={(from) => void onDropped(from)}
            onBack={() => setStep("leaving")}
            onLeft={() => setDraft(null)}
          />
        )}
        {/* While an order is on its way the form keeps its place, unseen: its boxes and amounts are the ones moving. */}
        <div
          inert={draft !== null}
          className={`relative flex flex-1 flex-col gap-3 motion-reduce:transition-none ${!draft ? "" : `pointer-events-none [&_[data-box]]:bg-transparent ${order && step === "leaving" ? "" : "[&_[data-glide]]:invisible"} ${step === "leaving" ? "opacity-100 transition-opacity delay-150 duration-300" : "opacity-0 transition-opacity duration-200"}`}`}
        >
          <Switch
            label="Side"
            tone="bg-white"
            options={SIDES}
            value={side}
            onChange={setSide}
          />

          <div ref={amountBox} data-box className={`flex flex-1 flex-col justify-between bg-white ${INNER}`}>
            <label data-box className={BOX}>
              <span className="text-[15px] text-muted">{buy ? "You buy" : "You sell"}</span>
              <span className="flex items-baseline gap-3">
                <input ref={amountEl} data-glide inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(clean(e.target.value))} onBlur={tidy} className={`${FIELD} text-[4rem] leading-[1.15] placeholder:text-muted/40`} placeholder="0" />
                <span className="text-xl font-medium">{base}</span>
              </span>
            </label>
            <div className="px-4 pb-4">
              <Segments label={`Quick amounts, ${base}`} options={amounts} value={amount} onChange={setAmount} />
            </div>
          </div>

          <div ref={quoteBox} data-box className={`flex flex-1 flex-col justify-between bg-white ${INNER}`}>
            <div data-box className={`${BOX} cursor-default`}>
              <span className="text-[15px] text-muted">{m.pool ? (buy ? "Price, Orca’s fee included" : "Price, Orca’s fee taken") : "Price now"}</span>
              <span className="flex items-baseline gap-3">
                <span className={`${FIELD} text-[2.5rem] leading-[1.25]`}>
                  <Digits text={allIn !== null ? formatUnits(allIn, 2) : "0.00"} />
                </span>
                <span className="whitespace-nowrap text-[15px] font-medium text-muted">USDC per {base}</span>
              </span>
            </div>
            <div className="px-4 pb-4">
              <Segments label="Tolerance" options={TOLERANCE} value={tol} onChange={setTol} />
            </div>
          </div>

          <dl className="space-y-1 px-2 py-1.5 text-[15px]">
            <div className="flex justify-between">
              <dt className="text-muted">{buy ? "You pay about" : "You get about"}</dt>
              <dd className="font-medium tabular-nums">{about !== null ? formatUnits(about, 4, 2) : "0.00"} USDC</dd>
            </div>
            <div className="flex items-baseline justify-between">
              <dt className="text-muted">{buy ? "At most, with tolerance" : "At least, with tolerance"}</dt>
              <dd className="text-xl font-medium tracking-[-0.03em]">
                <span className="flex items-baseline gap-1.5">
                  <span ref={quoteEl} data-glide>
                    <Digits text={quote !== null ? formatUnits(quote, 4, 2) : "0.00"} />
                  </span>
                  <span>USDC</span>
                </span>
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Bond, back when it opens</dt>
              <dd className="font-medium tabular-nums">0.01 SOL</dd>
            </div>
          </dl>
        </div>
      </div>

      <button
        ref={button}
        type="submit"
        disabled={(!draft && !valid) || (real && t.stage === "checking")}
        className="group w-full cursor-pointer rounded-full bg-ink py-4 text-lg font-medium text-white [transition:scale_.3s,opacity_.3s] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-35"
      >
        {/* Re-keyed on each label, so a new one rises in. */}
        <PillLabel>
          <span className="block overflow-hidden">
            <span key={label} className="block animate-[seal-in_0.6s_cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none">
              {label}
            </span>
          </span>
        </PillLabel>
      </button>
      <style>{"@keyframes seal-in{from{transform:translateY(110%)}}"}</style>
      {real ? (
        <p className="text-center text-[13px] text-muted">
          {who ? (
            <>
              Devnet, test tokens · {who} ·{" "}
              <button type="button" onClick={() => void leaveWallet()} className="cursor-pointer underline underline-offset-2 hover:text-text">
                Disconnect
              </button>
            </>
          ) : (
            "Devnet: real transactions with free test tokens."
          )}
        </p>
      ) : (
        !mock && <p className="text-center text-[13px] text-muted">Simulated on mainnet. Real trades run on devnet.</p>
      )}
      {real && t.error && !t.dialog && <p className="text-center text-[13px] text-muted">{t.error}</p>}
    </form>
  );
}
