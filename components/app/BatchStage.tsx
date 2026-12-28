"use client";

// The batch being filled now, on one quiet panel. Sealed orders take the next
// free place in the first leader's rows, on the left, then in the second's, on
// the right; a bar under each counts down its two slots. When the window
// closes, both sides move into the middle, open, and settle onto one line: one
// price. Colour only says whose turn an order came in.

import { useReducedMotion } from "motion/react";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { DEFAULT_SCHEDULE as S, batchById, targetBatch } from "@/lib/batch";
import { CORNER } from "@/components/landing/type";
import { DEFAULT_PAIR, marketNow } from "./useMarket";
import { sealedSoFar, type Market } from "@/lib/market/engine";
import { simulateOrders } from "@/lib/market/sim";
import { formatUnits } from "@/lib/market/units";
import { palette } from "@/lib/palette";
import { Digits } from "./Digits";
import { FLIGHT_MS, type Point } from "./fly";
import { SLOT_MS } from "@/lib/questions";

const WINDOW = 2 * S.perLeader; // slots taking orders
/** Labels sit above the orders, the slot bars below them. */
const TOP = 96;
const FOOT = 44;
/** The most places a side needs, your own orders included. */
const PLACES = 20;
const { you: YOU, ink: INK, leaderA, leaderB } = palette;

type Ball = { x: number; y: number; r: number; alpha: number; side: 0 | 1; place: number; at: number; mine: boolean; born: boolean };
type Group = { balls: Ball[]; mine: Set<string> };

export type StageHandle = {
  /** Where an order sealed now will land, in window coordinates; its ball waits until then. */
  aim(id: string): Point | null;
};

const newGroup = (id: bigint): Group => {
  const n = simulateOrders(id, 14_000n).length;
  const balls: Ball[] = [];
  // As many in each slot as the counters above say.
  for (let slot = 0; slot < WINDOW; slot++) {
    const from = Math.round((n * slot) / WINDOW);
    const to = Math.round((n * (slot + 1)) / WINDOW);
    for (let i = from; i < to; i++) {
      balls.push({ x: 0, y: 0, r: 0, alpha: 1, side: slot < S.perLeader ? 0 : 1, place: 0, at: (slot + (i - from + 0.5) / (to - from)) / WINDOW, mine: false, born: false });
    }
  }
  return { mine: new Set(), balls };
};

/** The panel's measures at a given size: three columns, and rows of places in the outer two. */
function layout(W: number, H: number) {
  const pad = W < 560 ? 16 : 20;
  const third = W / 3;
  const w = third - 2 * pad;
  const r = W < 560 ? 4 : 6.5;
  const cols = Math.floor((w - 2 * r) / (r * 3.3)) + 1;
  const step = (w - 2 * r) / (cols - 1);
  const rows = Math.ceil(PLACES / cols);
  const mid = (TOP + H - FOOT) / 2;
  const rowStep = Math.min(step, (H - FOOT - TOP - 2 * r) / (rows - 1));
  const y0 = mid - ((rows - 1) * rowStep) / 2;
  return {
    pad, third, w, r, step: rowStep, mid,
    places: cols * rows,
    /** Where place `i` on a side is. Past the last one, orders share it. */
    at(side: 0 | 1, i: number): Point {
      const k = Math.min(i, cols * rows - 1);
      return { x: side * 2 * third + pad + r + (k % cols) * step, y: y0 + Math.floor(k / cols) * rowStep };
    },
  };
}

export function BatchStage({ m, ref, pair = DEFAULT_PAIR }: { m: Market; ref: Ref<StageHandle>; pair?: string }) {
  const pairNow = useRef(pair);
  useEffect(() => {
    pairNow.current = pair;
  }, [pair]);
  const still = useReducedMotion() ?? false;
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const groups = useRef(new Map<bigint, Group>());
  const clock = useRef<{ slot: bigint; since: number } | null>(null);
  const landing = useRef(new Map<string, { side: 0 | 1; when: number }>());

  useImperativeHandle(ref, () => ({
    aim(id) {
      const el = box.current;
      const c = clock.current;
      if (!el || !c) return null;
      const rect = el.getBoundingClientRect();
      const b = targetBatch(S, c.slot);
      const p = (Number(c.slot - b.commitStart) + Math.min(1, (performance.now() - c.since) / SLOT_MS) + FLIGHT_MS / SLOT_MS) / WINDOW;
      const side = p < 0.5 ? 0 : 1;
      // The place that will be free when it lands.
      const before = groups.current.get(b.id)?.balls.filter((q) => q.side === side && (q.mine || q.at < p)).length ?? 0;
      const to = layout(el.clientWidth, el.clientHeight).at(side, before);
      landing.current.set(id, { side, when: performance.now() + FLIGHT_MS });
      return { x: rect.left + to.x, y: rect.top + to.y };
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
    const all = groups.current;
    let prev = performance.now();
    let raf = requestAnimationFrame(function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const mk = marketNow(pairNow.current);
      if (mk.slot === null || !W) return;
      if (clock.current?.slot !== mk.slot) clock.current = { slot: mk.slot, since: now };
      const t = Math.min(1, (now - clock.current.since) / SLOT_MS);
      const cur = targetBatch(S, mk.slot).id;
      const L = layout(W, H);
      for (const id of [cur - 1n, cur]) if (!all.has(id)) all.set(id, newGroup(id));
      g.clearRect(0, 0, W, H);

      const p = (Number(mk.slot - batchById(S, cur).commitStart) + t) / WINDOW;

      // Empty places, and the line the price settles on.
      g.fillStyle = INK;
      g.globalAlpha = 0.1;
      for (const side of [0, 1] as const) {
        for (let i = 0; i < L.places; i++) {
          const { x, y } = L.at(side, i);
          g.beginPath();
          g.arc(x, y, 2, 0, 7);
          g.fill();
        }
      }
      g.fillRect(L.third + L.pad, L.mid - 0.5, L.w, 1);

      // One bar per slot: two to seal with each leader, two to open. They fill
      // as time runs, then fade while the next batch starts.
      const bar = (column: number, i: number, of: number, from: number, colour: string) => {
        const gap = 4;
        const bw = (L.w - gap * (of - 1)) / of;
        const x = column * L.third + L.pad + i * (bw + gap);
        const draw = (alpha: number, share: number) => {
          if (alpha <= 0 || share <= 0) return;
          g.save();
          g.beginPath();
          g.roundRect(x, H - 24, bw, 4, 2);
          g.clip();
          g.globalAlpha = alpha;
          g.fillRect(x, H - 24, bw * share, 4);
          g.restore();
        };
        g.fillStyle = INK;
        draw(0.1, 1);
        g.fillStyle = colour;
        const now = p * WINDOW;
        // Full since the last batch, until this one has begun.
        draw(1 - now / 0.8, 1);
        draw(1, Math.min(1, now - from));
      };
      for (let i = 0; i < S.perLeader; i++) {
        bar(0, i, S.perLeader, i, leaderA);
        bar(2, i, S.perLeader, S.perLeader + i, leaderB);
      }
      for (let i = 0; i < S.revealLen; i++) bar(1, i, S.revealLen, i, INK);

      for (const [id, grp] of all) {
        const b = batchById(S, id);
        for (const o of mk.mine) {
          if (o.batch !== id || grp.mine.has(o.id)) continue;
          const l = landing.current.get(o.id);
          if (l && now < l.when) continue;
          grp.mine.add(o.id);
          landing.current.delete(o.id);
          const side = l?.side ?? (p < 0.5 ? 0 : 1);
          const place = grp.balls.filter((q) => q.born && q.side === side).length;
          grp.balls.push({ ...L.at(side, place), r: L.r * 1.7, alpha: 1, side, place, at: p, mine: true, born: true });
        }
        const closed = mk.slot >= b.commitEnd;
        const done = mk.slot >= b.revealEnd;
        const gone = id < cur - 1n;
        const rolled = done && mk.ticks.findLast((x) => x.id === id)?.rolled === true;
        const k = 1 - Math.exp(-dt * (still ? 60 : 9));
        const line = closed ? grp.balls.filter((q) => q.born).sort((a, b) => a.side - b.side || a.place - b.place) : [];
        let seen = false;
        // Yours is drawn last, on top.
        for (const mine of [false, true]) {
          for (const q of grp.balls) {
            if (q.mine !== mine) continue;
            if (!q.born) {
              if (!closed && p < q.at) continue;
              q.place = grp.balls.filter((o) => o.born && o.side === q.side).length;
              q.born = true;
              Object.assign(q, L.at(q.side, q.place));
            }
            let to = L.at(q.side, q.place);
            if (closed) {
              const j = line.indexOf(q);
              // Three rows on arrival, one line once the price is known.
              to = { x: L.third + L.pad + L.r + (Math.max(0, j) / Math.max(1, line.length - 1)) * (L.w - 2 * L.r), y: L.mid + (done ? 0 : ((j % 3) - 1) * L.step) };
            }
            const away = gone || rolled;
            // Each moves at its own pace, so the row flows instead of sliding as a block.
            const kk = Math.min(1, k * (0.75 + ((q.place * 7) % 5) * 0.12));
            q.x += (to.x - q.x) * kk;
            q.y += (to.y - q.y) * kk;
            q.r += ((mine ? L.r * 1.45 : L.r) - q.r) * Math.min(1, k * 1.6);
            q.alpha += ((away ? 0 : 1) - q.alpha) * k;
            if (q.alpha < 0.02) continue;
            seen = true;
            g.globalAlpha = q.alpha;
            g.fillStyle = mine ? YOU : q.side ? leaderB : leaderA;
            g.beginPath();
            g.arc(q.x, q.y, q.r, 0, 7);
            g.fill();
            if (mine) {
              g.lineWidth = 3;
              g.strokeStyle = "#fff";
              g.stroke();
            }
          }
        }
        if (gone && !seen) all.delete(id);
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
  const name = "flex items-center gap-2 truncate text-muted";
  const count = "mt-1 font-display text-[1.75rem] font-medium leading-none tracking-[-0.045em]";
  const unit = "text-[15px] font-normal tracking-normal text-muted";
  return (
    <section aria-label="The batch taking orders now" className="h-full min-w-0">
      <div ref={box} className={`relative grid h-full min-h-[13rem] grid-cols-3 overflow-hidden bg-mist text-[13px] sm:text-[15px] ${CORNER}`}>
        <div className="min-w-0 p-4 sm:p-5">
          <p className={name}><span className="size-2.5 shrink-0 rounded-full bg-leader-a max-sm:hidden" aria-hidden />First leader</p>
          <p className={count}><Digits text={String(first)} /> <span className={unit}>sealed</span></p>
        </div>
        <div className="min-w-0 p-4 sm:p-5">
          <p className={name}>{last?.rolled ? "Rolled over" : "One price"}</p>
          <p className={count}>{last?.rolled ? <span className="block text-[13px] leading-snug tracking-normal text-muted">One leader left, so these orders join the next batch.</span> : <Digits text={last?.price ? formatUnits(last.price, 2) : "0.00"} />}</p>
        </div>
        <div className="min-w-0 p-4 sm:p-5">
          <p className={name}><span className="size-2.5 shrink-0 rounded-full bg-leader-b max-sm:hidden" aria-hidden />Second leader</p>
          <p className={count}><Digits text={String(Math.max(0, total - first))} /> <span className={unit}>sealed</span></p>
        </div>
        <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />
      </div>
    </section>
  );
}
