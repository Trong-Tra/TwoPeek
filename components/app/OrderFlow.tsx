"use client";

// What the form turns into once an order is on its way. Its two boxes become
// two tiles and its amounts glide into them (review); the tiles join, and the
// coin you pay drops into a slot that empties until the batch opens (sealed);
// then the coins you got rain down, or your own comes back out (settled). The
// steps follow the real batch, so the ending is whatever happened to the order.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { EASE } from "@/components/landing/type";
import { DEFAULT_SCHEDULE as S, batchById } from "@/lib/batch";
import type { Side } from "@/lib/clearing";
import type { MyOrder } from "@/lib/market/engine";
import { formatAmount, formatUnits } from "@/lib/market/units";
import { coinOf } from "@/lib/palette";
import type { Coins, Spot } from "./coins";
import { Digits } from "./Digits";
import type { Point } from "./fly";

/** The order as it was when the form was sent. `quote` is in 1e-4 USDC. */
/** An order being sealed. `limit` is the worst price it takes: `allIn` (Orca's price, fee in) moved by `tol` tenths of a percent. */
export type Draft = { side: Side; size: bigint; limit: bigint; quote: bigint; allIn: bigint; tol: number };
export type Step = "review" | "sealing" | "sealed" | "leaving";
/** The parts of the form the review grows out of. */
export type FormParts = { amount: RefObject<HTMLElement | null>; quote: RefObject<HTMLElement | null>; amountBox: RefObject<HTMLElement | null>; quoteBox: RefObject<HTMLElement | null> };

const MOVE = { duration: 640, easing: `cubic-bezier(${EASE})` };
/** Bigger numbers are set smaller, so they stay on one line of a tile. */
const fit = (s: string) => (s.length <= 8 ? 30 : s.length <= 10 ? 24 : s.length <= 13 ? 19 : 15);
/** The old text is gone before the new one comes. */
const swap = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE, delay: 0.14 } },
  exit: { opacity: 0, transition: { duration: 0.14 } },
};
const corner = (at: string, place: string) => `radial-gradient(circle at ${at}, transparent 15.5px, var(--mist) 16px) ${place} / 16px 16px no-repeat`;
/** The strip between two boxes, with the 16 px corners it cuts into them. */
const GAP = [
  corner("100% 0", "0 0"),
  corner("0 0", "100% 0"),
  corner("100% 100%", "0 100%"),
  corner("0 100%", "100% 100%"),
  "linear-gradient(var(--mist), var(--mist)) 0 50% / 100% calc(100% - 32px) no-repeat",
].join(", ");
/** "Sealed" stays at least this long, however soon the batch opens. */
const SEALED_MS = 1500;

/** Rolls up from zeros when it appears. */
function Roll({ text }: { text: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOn(true), 450);
    return () => clearTimeout(t);
  }, []);
  return <Digits text={on ? text : text.replace(/\d/g, "0")} />;
}

export function OrderFlow({ draft, base, step, order, slot, parts, onDropped, onBack, onLeft }: {
  draft: Draft;
  base: string;
  step: Step;
  order: MyOrder | null;
  slot: bigint | null;
  parts: FormParts;
  /** The coin is in: seal now. The point is the slot, in window coordinates. */
  onDropped: (from: Point) => void;
  onBack: () => void;
  onLeft: () => void;
}) {
  const still = useReducedMotion() ?? false;
  /** True once "Sealed" has been up long enough to show how the order ended. */
  const [read, setRead] = useState(false);
  const sealed = order !== null;
  useEffect(() => {
    if (!sealed) return;
    const t = setTimeout(() => setRead(true), SEALED_MS);
    return () => clearTimeout(t);
  }, [sealed]);
  /** No 3D here, or no motion wanted: plain discs stand in for the coins. */
  const [flat, setFlat] = useState(still);
  const root = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const slotBar = useRef<HTMLDivElement>(null);
  const coins = useRef<Coins | null>(null);
  const before = useRef<Step>("review");
  const calls = useRef({ onDropped, onLeft });
  useEffect(() => {
    calls.current = { onDropped, onLeft };
  });

  const buy = draft.side === "buy";
  const amount = { key: "amount", text: formatAmount(draft.size), unit: base, label: buy ? "You buy" : "You sell", from: parts.amount };
  const quote = { key: "quote", text: formatUnits(draft.quote, 4, 2), unit: "USDC", label: buy ? "You pay at most" : "You get at least", from: parts.quote };
  const tiles = buy ? [quote, amount] : [amount, quote];

  const joined = step === "sealing" || step === "sealed" || (step === "leaving" && order !== null);
  const end = read && (order?.status === "filled" || order?.status === "unfilled" || order?.status === "failed") ? (order.status === "failed" ? "unfilled" : order.status) : null;
  const failed = order?.status === "failed";

  /** The white boxes and the amounts, between their place in the form and their place here. */
  function glide(way: "in" | "out", withAmounts: boolean) {
    const el = root.current;
    if (!el) return;
    const play = (n: Element | null, away: Keyframe) => {
      if (n) n.animate(way === "in" ? [away, {}] : [{}, away], { ...MOVE, duration: still ? 1 : MOVE.duration, fill: way === "in" ? "none" : "forwards" });
    };
    // The gap between the form's two boxes closes while the one between the tiles opens.
    const top = parts.amountBox.current?.getBoundingClientRect();
    const low = parts.quoteBox.current?.getBoundingClientRect();
    const here = area.current?.getBoundingClientRect();
    if (top && low && here) {
      const bottom = `${here.bottom - low.bottom}px`;
      const [l, r] = el.querySelectorAll("[data-ground]");
      play(l, joined ? { bottom } : { bottom, right: "-4px", borderTopRightRadius: "0px", borderBottomRightRadius: "0px" });
      play(r, joined ? { bottom } : { bottom, left: "-4px", borderTopLeftRadius: "0px", borderBottomLeftRadius: "0px" });
      const gap = el.querySelector<HTMLElement>("[data-gap]");
      if (gap) {
        gap.style.top = `${top.bottom - here.top - 16}px`;
        gap.style.height = `${low.top - top.bottom + 32}px`;
        play(gap, { transform: "scaleY(1)" });
      }
    }
    for (const t of tiles) {
      const num = el.querySelector<HTMLElement>(`[data-num=${t.key}]`);
      const src = t.from.current;
      if (withAmounts && num && src) {
        const a = src.getBoundingClientRect();
        const b = num.getBoundingClientRect();
        const k = parseFloat(getComputedStyle(src).fontSize) / parseFloat(getComputedStyle(num).fontSize);
        play(num, { transform: `translate(${a.left - b.left}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${k})` });
      }
    }
  }

  /** Middle of an element, on the coins' canvas. */
  const spot = (n: Element | null | undefined): Spot => {
    const o = holder.current?.getBoundingClientRect();
    const r = n?.getBoundingClientRect();
    return o && r ? { x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top } : { x: 0, y: 0 };
  };
  const spots = () => tiles.map((t) => spot(root.current?.querySelector(`[data-coin=${t.key}]`))) as [Spot, Spot];
  const homes = () =>
    tiles.map((t) => {
      const u = t.from.current?.nextElementSibling ?? t.from.current;
      return spot(u);
    }) as [Spot, Spot];

  useLayoutEffect(() => {
    glide("in", true);
    if (still) return;
    let on = true;
    const el = holder.current;
    void import("./coins").then(({ getCoins }) => {
      const c = getCoins();
      if (!on || !el) return;
      if (!c) return setFlat(true);
      coins.current = c;
      c.ready(tiles[0].unit, tiles[1].unit, el);
      el.append(c.canvas);
      c.show(homes(), spots(), 62);
    });
    return () => {
      on = false;
      coins.current?.stop();
      coins.current?.canvas.remove();
      coins.current = null;
    };
    // Once, as the form is sent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const last = before.current;
    before.current = step;
    if (step === "sealing") {
      const bar = slotBar.current;
      coins.current?.drop(spot(bar));
      const t = setTimeout(
        () => {
          const r = bar?.getBoundingClientRect();
          calls.current.onDropped(r ? { x: r.left + r.width / 2, y: r.top } : { x: 0, y: 0 });
        },
        still ? 0 : 900,
      );
      return () => clearTimeout(t);
    }
    if (step === "leaving") {
      glide("out", last === "review");
      if (last === "review") coins.current?.hide(homes());
      const t = setTimeout(() => calls.current.onLeft(), still ? 0 : MOVE.duration);
      return () => clearTimeout(t);
    }
    // Each step runs once, with what is on screen then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useEffect(() => {
    if (!end) return;
    if (end === "filled") coins.current?.rain(spot(slotBar.current));
    else coins.current?.back(spot(slotBar.current));
  }, [end]);

  // The slot empties as the batch nears its end.
  const [sealedAt, setSealedAt] = useState<{ batch: bigint; slot: bigint } | null>(null);
  if (order && slot !== null && sealedAt?.batch !== order.batch) setSealedAt({ batch: order.batch, slot });
  const until = order && (order.until ?? batchById(S, order.batch).revealEnd);
  const left = !until || !sealedAt || slot === null ? 1 : Math.max(0, Math.min(1, Number(until - slot) / Math.max(1, Number(until - sealedAt.slot))));
  const open = step === "sealing" ? 1 : end === "filled" ? 0 : end === "unfilled" ? 1 : Math.max(0.14, left);

  const price = `${formatUnits(draft.limit, 2)}`;
  const review: [string, string][] = [
    ["Price now, fee included", formatUnits(draft.allIn, 2)],
    [`Tolerance ${draft.tol / 10}%`, `${buy ? "up to" : "down to"} ${price}`],
    ["Bond, back when it opens", "0.01 SOL"],
  ];
  const rows: [string, string][] =
    order && end === "filled" && order.price !== null
      ? [
          [order.real ? (buy ? "Price paid" : "Price got") : "Batch price", formatUnits(order.price, 2)],
          [buy ? "You paid" : "You sold", buy ? `${formatUnits(order.fill * order.price, 4, 2)} USDC` : `${formatAmount(order.fill)} ${base}`],
          ["Bond", "0.01 SOL, returned"],
        ]
      : end === "unfilled"
        ? [review[1], ["Swapped", "Nothing"], ["Bond", failed ? "Not taken" : "0.01 SOL, returned"]]
        : review;

  const got = order && end === "filled" && order.price !== null ? (buy ? `+${formatAmount(order.fill)}` : `+${formatUnits(order.fill * order.price, 4, 2)}`) : "";
  const says =
    failed && read
      ? ["Didn’t go through", order?.note ?? "Nothing moved from your wallet."]
      : end === "unfilled"
      ? ["Not filled", "The price moved past your tolerance"]
      : order?.rolls
        ? ["Still sealed", "It joins the next batch: only one leader was left"]
        : order
          ? ["Sealed", "Nobody can read it until its batch opens"]
          : ["Sealing your order", `${buy ? "Buy" : "Sell"} ${amount.text} ${base} near ${formatUnits(draft.allIn, 2)}, within ${draft.tol / 10}%`];

  const away = step === "leaving";
  const fade = (on: boolean) => `transition-opacity motion-reduce:transition-none ${on && !away ? "opacity-100 duration-500 starting:opacity-0" : "opacity-0 duration-200"}`;

  return (
    <div ref={root} className="absolute inset-0 flex flex-col gap-3">
      <div className="relative grid h-[46px] shrink-0 place-items-center">
        <button
          type="button"
          onClick={onBack}
          disabled={step !== "review"}
          aria-label="Back to the form"
          className={`absolute left-0 top-0.5 grid size-[42px] cursor-pointer place-items-center rounded-full bg-white focus-visible:outline-2 focus-visible:outline-ink ${fade(step === "review")}`}
        >
          <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
            <path d="M14 8H3M7 3.5 2.5 8 7 12.5" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <AnimatePresence>
          {!away && (
            <motion.p key={order ? String(order.batch) : "review"} {...swap} className="absolute text-[17px] font-medium tabular-nums">
              {order ? `Batch #${order.batch.toLocaleString("en-US")}` : "Review order"}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <div ref={area} className="relative grid min-h-0 flex-1 grid-cols-2 gap-2">
        {tiles.map((t, i) => (
          <div key={t.key} data-tile={t.key} className="relative min-w-0">
            <div
              data-ground
              className="absolute inset-0 rounded-2xl bg-white transition-[left,right] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={joined ? (i ? { left: "calc(-100% - 8px)" } : { right: "calc(-100% - 8px)" }) : undefined}
            />
            <div className="relative flex h-full flex-col items-center justify-center text-center">
              <span
                data-coin={t.key}
                className={`mb-4 grid size-[124px] place-items-center rounded-full font-display font-medium ${flat ? fade(!joined) : ""}`}
                style={flat ? { background: `linear-gradient(135deg, ${coinOf(t.unit).metal.join()})`, color: coinOf(t.unit).mark } : undefined}
                aria-hidden
              >
                {flat && t.unit}
              </span>
              <span className={`text-[15px] text-muted ${fade(!joined)}`}>{t.label}</span>
              <span data-num={t.key} className={`my-0.5 origin-left whitespace-nowrap font-display font-medium leading-[38px] tracking-[-0.045em] tabular-nums ${joined ? `opacity-0 transition-opacity duration-200` : ""}`} style={{ fontSize: fit(t.text) }}>
                {t.text}
              </span>
              <span className={`text-[15px] font-medium ${fade(!joined)}`}>{t.unit}</span>
            </div>
          </div>
        ))}
        <div data-gap className="absolute inset-x-0" style={{ transform: "scaleY(0)", background: GAP }} aria-hidden />
        <span className={`absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-mist ${fade(!joined)}`} aria-hidden>
          <svg viewBox="0 0 16 16" className="size-4 text-muted">
            <path d="M2 8h11M9 3.5 13.5 8 9 12.5" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>

        <div ref={slotBar} className={`absolute left-1/2 top-[58%] h-[5px] w-32 -translate-x-1/2 transition-opacity duration-200 ${away ? "opacity-0" : ""}`} aria-hidden>
          <div
            className="h-full rounded-full bg-ink motion-reduce:transition-none"
            style={{ transform: `scaleX(${joined && !away ? open : 0})`, transition: `transform ${order && !end && !away ? "420ms linear" : "450ms cubic-bezier(0.22,1,0.36,1)"}` }}
          />
        </div>
        <div className="absolute inset-x-3 top-[58%] mt-9 h-24 text-center" aria-live="polite">
          <AnimatePresence>
            {joined && !away && (
              <motion.div key={end === "filled" ? "filled" : says[0]} {...swap} className="absolute inset-x-0">
                {end === "filled" && order ? (
                  <>
                    <p className="text-[15px] text-muted">{order.fill < order.size ? `Filled, part of ${formatAmount(order.size)} ${base}` : "Filled"}</p>
                    <p className="mt-0.5 flex items-baseline justify-center gap-1.5 font-display font-medium tracking-[-0.045em]" style={{ fontSize: fit(got) + 8 }}>
                      <Roll text={got} />
                      <span className="text-xl tracking-normal">{buy ? base : "USDC"}</span>
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-2xl font-medium tracking-[-0.03em]">{says[0]}</p>
                    <p className="mt-1 text-[15px] leading-snug text-muted text-balance">{says[1]}</p>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="relative h-[92px] shrink-0">
        <AnimatePresence>
          {!away && (
            <motion.dl key={end ?? "review"} {...swap} className="absolute inset-x-2 inset-y-0 flex flex-col justify-evenly text-[15px]">
              {rows.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-muted">{k}</dt>
                  <dd className="font-medium tabular-nums">{v}</dd>
                </div>
              ))}
            </motion.dl>
          )}
        </AnimatePresence>
      </div>

      <div
        ref={holder}
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${away && order ? "opacity-0" : ""}`}
        style={end === "filled" ? { clipPath: "inset(58px 0 104px round 16px)" } : undefined}
        aria-hidden
      />
    </div>
  );
}
