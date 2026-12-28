"use client";

// Seal a swap into the batch taking orders now. No quote: nobody knows the
// price until the batch settles. You set a limit, and fill at the batch's one
// price or not at all. Orders are simulated until the program exists.
import { useRef, useState, type FormEvent } from "react";
import { useIsMock } from "@/components/feed/useFeed";
import { PillLabel } from "@/components/landing/PillLabel";
import { SIDES } from "@/components/landing/sides";
import { Switch } from "@/components/landing/Switch";
import { CORNER } from "@/components/landing/type";
import type { Side } from "@/lib/clearing";
import { formatUnits, parseUnits } from "@/lib/market/units";
import { Digits } from "./Digits";
import { Segments } from "./Segments";
import type { Point } from "./fly";
import { sealOrder } from "./useMarket";

/** Quick amounts, and the one filled in at the start, per base token. */
const QUICK: Record<string, { start: string; picks: string[] }> = {
  SOL: { start: "1.5", picks: ["0.5", "1", "5", "10"] },
  ETH: { start: "0.5", picks: ["0.1", "0.5", "1", "2"] },
  BTC: { start: "0.05", picks: ["0.01", "0.05", "0.1", "0.5"] },
};
/** How far the limit sits from the last price, in tenths of a percent. */
const ROOM = [
  { value: 1, text: "0.1%" },
  { value: 5, text: "0.5%" },
  { value: 10, text: "1%" },
];

const clean = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").replace(/(\.\d\d).+/, "$1").slice(0, 9);
const FIELD = "w-full min-w-0 bg-transparent font-display font-medium tracking-[-0.045em] tabular-nums outline-none placeholder:text-text";
/** Inside the frame: its corner less its padding, so the two curves run parallel. */
const INNER = "rounded-2xl";
const BOX = `block cursor-text ${INNER} bg-white px-5 pb-3 pt-3.5 ring-ink transition-shadow duration-300 focus-within:ring-2`;
export function SwapCard({ ready, last, onSealed, pair = "SOL/USDC", base = "SOL" }: { ready: boolean; last: bigint | null; onSealed: (id: string, from: Point) => void; pair?: string; base?: string }) {
  const mock = useIsMock();
  const quick = QUICK[base] ?? QUICK.SOL;
  const amounts = quick.picks.map((v) => ({ value: v, text: v }));
  const [side, setSide] = useState<Side>("buy");
  const [amount, setAmount] = useState(quick.start);
  const [room, setRoom] = useState(5);
  const [typed, setTyped] = useState("");
  const [sent, setSent] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const buy = side === "buy";

  const size = parseUnits(amount, 2); // lots of 0.01 base
  const step = last === null ? 0n : (last * BigInt(room)) / 1000n;
  const suggested = last === null ? null : buy ? last + step : last - step;
  const limit = typed ? parseUnits(typed, 2) : suggested;
  const quote = size !== null && limit !== null ? size * limit : null; // lots × cents = 1e-4 USDC
  const valid = ready && size !== null && size > 0n && limit !== null && limit > 0n;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    const id = await sealOrder({ side, size, limit }, pair);
    const r = button.current?.getBoundingClientRect();
    if (r) onSealed(id, { x: r.left + r.width / 2, y: r.top });
    setSent((n) => n + 1);
  }

  return (
    <form aria-label="Seal a swap" onSubmit={(e) => void onSubmit(e)} className={`flex h-full flex-col gap-3 bg-mist p-3 ${CORNER}`}>
      <Switch
        label="Side"
        tone="bg-white"
        options={SIDES}
        value={side}
        onChange={(s) => {
          setSide(s);
          setTyped("");
        }}
      />

      <div className={`flex flex-1 flex-col justify-between bg-white ${INNER}`}>
        <label className={BOX}>
          <span className="text-[15px] text-muted">{buy ? "You buy" : "You sell"}</span>
          <span className="flex items-baseline gap-3">
            <input inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(clean(e.target.value))} className={`${FIELD} text-[4rem] leading-[1.15] placeholder:text-muted/40`} placeholder="0" />
            <span className="text-xl font-medium">{base}</span>
          </span>
        </label>
        <div className="px-4 pb-4">
          <Segments label={`Quick amounts, ${base}`} options={amounts} value={amount} onChange={setAmount} />
        </div>
      </div>

      <div className={`flex flex-1 flex-col justify-between bg-white ${INNER}`}>
        <label className={BOX}>
          <span className="text-[15px] text-muted">{buy ? "Pay at most" : "Sell for at least"}</span>
          <span className="flex items-baseline gap-3">
            <input
              inputMode="decimal"
              autoComplete="off"
              value={typed}
              onChange={(e) => setTyped(clean(e.target.value))}
              className={`${FIELD} text-[2.5rem] leading-[1.25]`}
              placeholder={suggested !== null ? formatUnits(suggested, 2) : "0.00"}
            />
            <span className="whitespace-nowrap text-[15px] font-medium text-muted">USDC per {base}</span>
          </span>
        </label>
        <div className="px-4 pb-4">
          <Segments
            label={`Limit, ${buy ? "above" : "below"} the last price`}
            options={ROOM.map((r) => ({ ...r, text: `${buy ? "+" : "−"}${r.text}` }))}
            value={typed ? null : room}
            onChange={(v) => {
              setRoom(v);
              setTyped("");
            }}
          />
        </div>
      </div>

      <dl className="space-y-1 px-2 py-1.5 text-[15px]">
        <div className="flex items-baseline justify-between">
          <dt className="text-muted">{buy ? "Most you pay" : "Least you get"}</dt>
          <dd className="text-xl font-medium tracking-[-0.03em]">
            <span className="flex items-baseline gap-1.5">
              <Digits text={quote !== null ? formatUnits(quote, 4, 2) : "0.00"} /> USDC
            </span>
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Bond, back when it opens</dt>
          <dd className="font-medium tabular-nums">0.01 SOL</dd>
        </div>
      </dl>

      <button
        ref={button}
        type="submit"
        disabled={!valid}
        className="group w-full cursor-pointer rounded-full bg-ink py-4 text-lg font-medium text-white [transition:scale_.3s,opacity_.3s] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-35"
      >
        {/* Re-keyed on each order, so the label rises in again. */}
        <PillLabel>
          <span className="block overflow-hidden">
            <span key={`${side}${sent}`} className="block animate-[seal-in_0.6s_cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none">
              {!ready ? "Waiting for the chain" : !valid ? "Enter an amount" : buy ? "Seal buy order" : "Seal sell order"}
            </span>
          </span>
        </PillLabel>
      </button>
      <style>{"@keyframes seal-in{from{transform:translateY(110%)}}"}</style>
      {!mock && <p className="text-center text-[13px] text-muted">Simulated orders. No wallet, no tokens move.</p>}
    </form>
  );
}
