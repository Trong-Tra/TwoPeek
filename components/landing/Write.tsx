"use client";

// Type an order and watch what a leader gets instead: a real SHA-256 of it.
import { useId, useState } from "react";
import { Rise, Words } from "./Reveal";
import { Scramble } from "./Scramble";
import { SIDES } from "./sides";
import { Switch } from "./Switch";
import { GUTTER, H2, LABEL, LEAD, CORNER, SCREEN } from "./type";
import { useCommitment } from "./useCommitment";

const clean = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 9);

function Field({ label, unit, value, set }: { label: string; unit: string; value: string; set: (v: string) => void }) {
  const id = useId();
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-line py-4">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <span className="flex items-baseline gap-2">
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => set(clean(e.target.value))}
          className="w-[6.5ch] rounded-md bg-transparent text-right font-display text-2xl font-medium tracking-[-0.03em] tabular-nums outline-none focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink sm:text-3xl"
        />
        <span className="w-[4.2ch] text-[15px] text-muted">{unit}</span>
      </span>
    </div>
  );
}

export function Write() {
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [size, setSize] = useState("1.5");
  const [limit, setLimit] = useState("142.00");
  const c = useCommitment(`${side}|${size}|${limit}`);
  const hash = c?.hash ?? "·".repeat(64);
  return (
    <section data-stop="Write an order" className="bg-mist">
      <div className={`grid gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-16 ${SCREEN} ${GUTTER}`}>
        <div className="grid gap-3 max-lg:order-2 sm:grid-cols-2">
          <div className={`flex flex-col bg-white p-6 sm:p-8 ${CORNER}`}>
            <p className="flex items-center gap-2.5 text-lg font-medium">
              <span className="size-3.5 rounded-full bg-you" aria-hidden /> Your order
            </p>
            <div className="mb-auto mt-8">
              <Switch label="Side" options={SIDES} value={side} onChange={setSide} />
            </div>
            <div className="mt-8">
              <Field label="Amount" unit="SOL" value={size} set={setSize} />
              <Field label="Limit" unit="USDC" value={limit} set={setLimit} />
            </div>
          </div>
          <div className={`flex flex-col justify-between gap-10 bg-ink p-6 text-white sm:p-8 ${CORNER}`}>
            <p className="flex items-center gap-2.5 text-lg font-medium">
              <span className="size-3.5 rounded-full bg-leader-a" aria-hidden /> The leader sees
            </p>
            <p className="font-mono text-[clamp(1.05rem,1.5vw,1.5rem)] leading-[1.7] tracking-[0.04em]" aria-label={`Hash ${hash}`}>
              <Scramble text={hash} row={16} />
            </p>
            <p className="text-[15px] text-white/65 sm:text-base">SHA-256, made just now in your browser.</p>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-8 lg:py-6">
          <h2 className={H2}>
            <Words text="Write an order. See what the leader sees." />
          </h2>
          <Rise>
            <p className={`max-w-[38ch] ${LEAD}`}>
              Your browser hashes the order with a secret salt before it leaves. You can’t change it later either: when the batch opens, the order
              has to match its hash.
            </p>
          </Rise>
        </div>
      </div>
    </section>
  );
}
