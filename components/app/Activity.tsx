"use client";

// Your orders as they move through a batch, or the batches that just closed.
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { EASE } from "@/components/landing/type";
import type { Tick } from "@/lib/market/candles";
import type { MyOrder } from "@/lib/market/engine";
import { formatAmount, formatUnits } from "@/lib/market/units";
import { Receipt } from "./Receipt";
import { Segments } from "./Segments";

const STAGE = { sealed: 1, revealed: 2, filled: 3, unfilled: 3, failed: 0 };
const SAYS = { sealed: "Sealed", revealed: "Opening", filled: "Filled", unfilled: "Not filled", failed: "Didn’t go through" };
const row = { layout: "position" as const, initial: { opacity: 0, y: -16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease: EASE } };

function Order({ o, base, first }: { o: MyOrder; base: string; first: boolean }) {
  const filled = o.status === "filled" && o.price !== null;
  // The newest devnet order shows its receipt; older ones open it on a tap.
  const [open, setOpen] = useState(first);
  return (
    <motion.li {...row} className="py-2.5">
      <div className="flex justify-between gap-3 font-medium">
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-you" aria-hidden />
          {o.side === "buy" ? "Buy" : "Sell"} {formatAmount(filled ? o.fill : o.size)} {base}
        </span>
        <span className="tabular-nums">{filled ? formatUnits(o.price!, 2) : SAYS[o.status]}</span>
      </div>
      <div className="mt-1.5 grid grid-cols-3 gap-1" aria-hidden>
        {[1, 2, 3].map((i) => (
          <span key={i} className="h-1 overflow-hidden rounded-full bg-mist">
            <span
              className={`block h-full origin-left rounded-full transition-transform duration-500 motion-reduce:transition-none ${o.status === "unfilled" || o.status === "failed" ? "bg-muted/50" : "bg-you"}`}
              style={{ transform: `scaleX(${STAGE[o.status] >= i ? 1 : 0})` }}
            />
          </span>
        ))}
      </div>
      <p className="mt-1.5 flex justify-between gap-3 text-[13px] text-muted">
        <span>
          {o.side === "buy" ? "Up to" : "Down to"} {formatUnits(o.limit, 2)}
          {filled && o.fill < o.size ? `, part of ${formatAmount(o.size)}` : ""}
          {o.rolls ? `, rolled ${o.rolls}×` : ""}
        </span>
        {o.receipt ? (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="cursor-pointer underline underline-offset-2 hover:text-text">
            {open ? "Hide receipt" : "Receipt"}
          </button>
        ) : (
          <span className="font-mono">{o.hash.slice(0, 8)}</span>
        )}
      </p>
      {o.receipt && open && <Receipt r={o.receipt} base={base} />}
    </motion.li>
  );
}

function Batch({ t, base }: { t: Tick; base: string }) {
  return (
    <motion.li {...row} className="flex justify-between gap-3 py-2 tabular-nums">
      <span className="text-muted">#{t.id.toLocaleString("en-US")}</span>
      {t.rolled ? (
        <span className="text-muted">Rolled over</span>
      ) : t.price === null ? (
        <span className="text-muted">No match</span>
      ) : (
        <span className="font-medium">
          <span className="mr-3 font-normal text-muted">{formatUnits(t.volume, 2, base === "SOL" ? 1 : 2)} {base}</span>
          {formatUnits(t.price, 2)}
        </span>
      )}
    </motion.li>
  );
}

export function Activity({ orders, ticks, base = "SOL" }: { orders: MyOrder[]; ticks: Tick[]; base?: string }) {
  const [tab, setTab] = useState<"orders" | "batches">("orders");
  const mine = tab === "orders";
  const recent = ticks.slice(-14).reverse();
  return (
    <section aria-label="Activity" className="flex h-full min-h-0 flex-col text-[15px]">
      <Segments
        label="Show"
        options={[
          { value: "orders", text: "Your orders" },
          { value: "batches", text: "Batches" },
        ]}
        value={tab}
        onChange={setTab}
      />
      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE }}
        className="mt-1.5 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-4 [mask-image:linear-gradient(#000_calc(100%-28px),transparent)] [scrollbar-width:none] max-lg:max-h-72"
      >
        {mine && !orders.length ? (
          <p className="pt-4 leading-snug text-muted">No orders yet. Seal one and follow your ball through the batch.</p>
        ) : (
          <ul className="divide-y divide-line">
            <AnimatePresence initial={false}>{mine ? orders.slice(0, 20).map((o, i) => <Order key={o.id} o={o} base={base} first={i === 0} />) : recent.map((t) => <Batch key={String(t.id)} t={t} base={base} />)}</AnimatePresence>
          </ul>
        )}
      </motion.div>
    </section>
  );
}
