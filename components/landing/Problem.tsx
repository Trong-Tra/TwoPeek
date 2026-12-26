"use client";

// The problem, flat: three trades as three bars, each a step up in price.
// A loop that ignores scrolling: your order alone, the leader's buy squeezes in
// and yours gets dearer, the leader sells, then all merge back into yours.
// Illustration only.
import { animate, motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type AnimationPlaybackControls, type MotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Rise, Words } from "./Reveal";
import { GUTTER, H2, LABEL, LEAD, CORNER, SCREEN } from "./type";

/** One round of the loop, in seconds: alone, split, a pause to read the prices, merge. */
const ROUND = 9;
const EASE = [0.65, 0, 0.15, 1] as const;
const loop = (from: number) => ({
  duration: ROUND,
  times: [0, from / ROUND, (from + 1.1) / ROUND, 7 / ROUND, 8.2 / ROUND, 1],
  ease: ["linear", EASE, "linear", EASE, "linear"] as ("linear" | typeof EASE)[],
  repeat: Infinity,
});

function Bar({ grow, height, tone, who, price, you }: { grow: MotionValue<number> | number; height: MotionValue<string> | string; tone: string; who: string; price: string; you?: boolean }) {
  return (
    <motion.div style={{ flexGrow: grow, height }} className={`min-w-0 basis-0 overflow-hidden ${CORNER} ${tone}`}>
      <div className="flex h-full min-w-[7rem] flex-col justify-between p-4 sm:p-6">
        <span className="flex items-center gap-2.5 whitespace-nowrap text-[15px] font-medium sm:text-xl">
          {you && <span className="size-3.5 rounded-full bg-you" aria-hidden />}
          {who}
        </span>
        <span className="font-display text-[clamp(1.7rem,3vw,3.4rem)] font-medium leading-none tracking-[-0.045em] tabular-nums">{price}</span>
      </div>
    </motion.div>
  );
}

export function Problem() {
  const chart = useRef<HTMLDivElement>(null);
  const visible = useInView(chart);
  const still = useReducedMotion() ?? false;
  const buy = useMotionValue(0);
  const sell = useMotionValue(0);
  const playing = useRef<AnimationPlaybackControls[]>([]);
  useEffect(() => {
    if (still) {
      buy.set(1);
      sell.set(1);
      return;
    }
    const runs = [animate(buy, [0, 0, 1, 1, 0, 0], loop(1)), animate(sell, [0, 0, 1, 1, 0, 0], loop(2.3))];
    playing.current = runs;
    return () => {
      playing.current = [];
      runs.forEach((r) => r.stop());
    };
  }, [still, buy, sell]);
  // Out of sight it only holds its place, to save work; it never rewinds or skips.
  useEffect(() => {
    playing.current.forEach((r) => (visible ? r.play() : r.pause()));
  }, [visible, still]);
  const yours = useTransform(buy, [0, 1], ["54%", "76%"]);
  const theirs = useTransform(sell, [0, 1], ["60%", "100%"]);
  const [cents, setCents] = useState(100);
  useMotionValueEvent(buy, "change", (v) => setCents(100 + Math.round(v * 10)));

  return (
    <section data-stop="The problem" className="bg-bg">
      <div className={`grid gap-12 lg:grid-cols-2 lg:gap-16 ${SCREEN} ${GUTTER}`}>
        <div className="flex flex-col justify-between gap-10 lg:py-6">
          <h2 className={`${H2} max-w-[9ch]`}>
            <Words text="Today, the leader trades around you." />
          </h2>
          <Rise className="max-w-[44ch]">
            <p className={LEAD}>
              On Solana, one leader builds four blocks in a row, and it can read your order before it lands. So it can buy just before you, let
              you pay more, and sell right after.
            </p>
            <p className={`mt-4 ${LABEL}`}>An illustration.</p>
          </Rise>
        </div>
        <div
          ref={chart}
          role="img"
          aria-label="The leader buys at 1.00 dollar, you buy at 1.10, the leader sells at 1.20."
          className="flex h-[440px] items-end gap-3 sm:h-[600px] lg:h-full"
        >
          <Bar grow={buy} height="54%" tone="bg-leader-a text-on" who="Leader buys" price="$1.00" />
          <Bar grow={1} height={yours} you tone="bg-mist text-ink" who="You buy" price={`$${(cents / 100).toFixed(2)}`} />
          <Bar grow={sell} height={theirs} tone="bg-leader-a text-on" who="Leader sells" price="$1.20" />
        </div>
      </div>
    </section>
  );
}
