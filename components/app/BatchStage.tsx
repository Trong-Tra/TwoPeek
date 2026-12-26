"use client";

// The batch being filled now. A line crosses the first leader's block on the
// left, then the second's on the right, and orders land where it is. When the
// window closes, both sides move into the middle, open, and settle onto one
// line: one price.

import { useReducedMotion } from "motion/react";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { DEFAULT_SCHEDULE as S, batchById, targetBatch } from "@/lib/batch";
import { CORNER } from "@/components/landing/type";
import { marketNow } from "./useMarket";
import { sealedSoFar, type Market } from "@/lib/market/engine";
import { simulateOrders } from "@/lib/market/sim";
import { formatUnits } from "@/lib/market/units";
import { palette } from "@/lib/palette";
import { rng } from "@/lib/rng";
import { Digits } from "./Digits";
import { FLIGHT_MS, type Point } from "./fly";

const SLOT_MS = 400;
const WINDOW = 2 * S.perLeader; // slots taking orders
/** Labels sit above the balls. */
const TOP = 92;
const { you: YOU, ink: INK } = palette;
/** Other orders are see-through, so yours, solid with a white rim, stands out. */
const OTHERS = 0.5;

type Ball = { x: number; y: number; r: number; size: number; alpha: number; u: number; v: number; at: number; mine: boolean; born: boolean };
type Group = { balls: Ball[]; mine: Set<string> };

export type StageHandle = {
  /** Where an order sealed now will land, in window coordinates; its ball waits until then. */
  aim(id: string): Point | null;
};

/** Where moment `p` (0 to 1) of the window sits: the left block, then the right one. */
const xAt = (p: number, third: number) => 2 * third * p + (p < 0.5 ? 0 : third);

const newGroup = (id: bigint): Group => {
  const n = simulateOrders(id, 14_000n).length;
  const r = rng(Number(id % 2_147_483_647n) ^ 0x3b1);
  return {
    mine: new Set(),
    balls: Array.from({ length: n }, (_, i) => ({ x: 0, y: 0, r: 0, size: 5 + r() * 3, alpha: 1, u: r(), v: r(), at: (i + 0.15 + r() * 0.7) / n, mine: false, born: false })),
  };
};

export function BatchStage({ m, ref }: { m: Market; ref: Ref<StageHandle> }) {
  const still = useReducedMotion() ?? false;
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const clock = useRef<{ slot: bigint; since: number } | null>(null);
  const landing = useRef(new Map<string, { p: number; y: number; when: number }>());

  useImperativeHandle(ref, () => ({
    aim(id) {
      const el = box.current;
      const c = clock.current;
      if (!el || !c) return null;
      const rect = el.getBoundingClientRect();
      const b = targetBatch(S, c.slot);
      const p = (Number(c.slot - b.commitStart) + Math.min(1, (performance.now() - c.since) / SLOT_MS) + FLIGHT_MS / SLOT_MS) / WINDOW;
      const at = Math.min(0.96, p);
      const x = xAt(at, rect.width / 3);
      const y = TOP + (rect.height - TOP) * 0.45;
      landing.current.set(id, { p: at, y, when: performance.now() + FLIGHT_MS });
      return { x: rect.left + x, y: rect.top + y };
    },
  }));

  useEffect(() => {
    const el = box.current;
    const cv = canvas.current;
    const g = cv?.getContext("2d");
    if (!el || !cv || !g) return;
    let W = 0;
    let H = 0;
    const ro = new ResizeObserver(() => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = el.clientWidth;
      H = el.clientHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    ro.observe(el);
    const groups = new Map<bigint, Group>();
    let prev = performance.now();
    let raf = requestAnimationFrame(function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const mk = marketNow();
      if (mk.slot === null || !W) return;
      if (clock.current?.slot !== mk.slot) clock.current = { slot: mk.slot, since: now };
      const t = Math.min(1, (now - clock.current.since) / SLOT_MS);
      const cur = targetBatch(S, mk.slot).id;
      const third = W / 3;
      const area = H - TOP - 22;
      const lineY = TOP + area * 0.62;
      for (const id of [cur - 1n, cur]) if (!groups.has(id)) groups.set(id, newGroup(id));
      g.clearRect(0, 0, W, H);

      const p = (Number(mk.slot - batchById(S, cur).commitStart) + t) / WINDOW;
      if (!still) {
        // The line fades at the ends of each block, so it never seems to jump.
        const u = (p * 2) % 1;
        g.globalAlpha = 0.75 * Math.max(0, Math.min(1, u * 6, (1 - u) * 6));
        g.fillStyle = INK;
        g.fillRect(xAt(p, third) - 1, 0, 2, H);
      }

      for (const [id, grp] of groups) {
        const b = batchById(S, id);
        for (const o of mk.mine) {
          if (o.batch !== id || grp.mine.has(o.id)) continue;
          const l = landing.current.get(o.id);
          if (l && now < l.when) continue;
          grp.mine.add(o.id);
          landing.current.delete(o.id);
          grp.balls.push({ x: xAt(l?.p ?? 0.25, third), y: l?.y ?? lineY, r: 11, size: 11, alpha: 1, u: 0.5, v: 0.5, at: l?.p ?? 0.25, mine: true, born: true });
        }
        const closed = mk.slot >= b.commitEnd;
        const done = mk.slot >= b.revealEnd;
        const gone = id < cur - 1n;
        const rolled = done && mk.ticks.findLast((x) => x.id === id)?.rolled === true;
        const k = 1 - Math.exp(-dt * (still ? 60 : 9));
        let seen = false;
        for (const q of grp.balls) {
          if (!q.born) {
            if (!closed && p < q.at) continue;
            q.born = true;
            q.x = xAt(q.at, third);
            q.y = TOP + q.v * area;
          }
          const left = q.at < 0.5 ? 0 : 2 * third;
          let tx = Math.max(left + 12, Math.min(left + third - 12, xAt(q.at, third)));
          let ty = TOP + q.v * area;
          let a = 1;
          if (closed) {
            tx = third + 26 + q.u * (third - 52);
            if (done) ty = lineY;
          }
          if (rolled) {
            ty = H + 30;
            a = 0;
          } else if (gone) {
            // Together at last: the line closes up on its middle as it fades.
            tx = 1.5 * third + (tx - 1.5 * third) * 0.25;
            a = 0;
          }
          // Each ball moves at its own pace, so the crowd flows instead of sliding as a block.
          const kk = Math.min(1, k * (0.6 + q.u * 0.9));
          q.x += (tx - q.x) * kk;
          q.y += (ty - q.y) * kk;
          q.r += (q.size - q.r) * Math.min(1, k * 1.6);
          q.alpha += (a - q.alpha) * k;
          if (q.alpha < 0.02) continue;
          seen = true;
          g.globalAlpha = q.mine ? q.alpha : q.alpha * OTHERS;
          g.fillStyle = q.mine ? YOU : INK;
          g.beginPath();
          g.arc(q.x, q.y, q.r, 0, 7);
          g.fill();
          if (q.mine) {
            g.lineWidth = 3;
            g.strokeStyle = "#fff";
            g.stroke();
          }
        }
        if (gone && !seen) groups.delete(id);
      }
      g.globalAlpha = 1;
    });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [still]);

  const b = m.slot === null ? null : targetBatch(S, m.slot);
  const total = b && m.slot !== null ? sealedSoFar(S, b.id, m.slot, m.ref) + m.mine.filter((o) => o.batch === b.id).length : 0;
  const first = b && m.slot !== null ? sealedSoFar(S, b.id, m.slot < b.commitStart + BigInt(S.perLeader) ? m.slot : b.commitStart + BigInt(S.perLeader) - 1n, m.ref) : 0;
  const last = m.ticks[m.ticks.length - 1];
  const half = "flex flex-col p-4 sm:p-5";
  const count = "mt-0.5 font-display text-[1.75rem] font-medium leading-none tracking-[-0.045em]";
  const unit = "text-[15px] font-normal tracking-normal opacity-75";
  return (
    <section aria-label="The batch taking orders now" className="h-full min-w-0">
      <div ref={box} className={`relative grid h-full min-h-[13rem] grid-cols-3 overflow-hidden text-[13px] sm:text-[15px] ${CORNER}`}>
        <div className={`${half} bg-leader-a text-on`}>
          <p className="truncate font-medium">First leader</p>
          <p className={count}><Digits text={String(first)} /> <span className={unit}>sealed</span></p>
        </div>
        <div className={`${half} bg-mist`}>
          <p className="truncate font-medium">{last?.rolled ? "Rolled over" : "One price"}</p>
          <p className={count}>{last?.rolled ? <span className="block text-[13px] leading-snug tracking-normal text-muted">One leader left, so these orders join the next batch.</span> : <Digits text={last?.price ? formatUnits(last.price, 2) : "0.00"} />}</p>
        </div>
        <div className={`${half} bg-leader-b text-on`}>
          <p className="truncate font-medium">Second leader</p>
          <p className={count}><Digits text={String(Math.max(0, total - first))} /> <span className={unit}>sealed</span></p>
        </div>
        <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />
      </div>
    </section>
  );
}
