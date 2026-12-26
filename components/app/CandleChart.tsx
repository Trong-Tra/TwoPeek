"use client";

// Batch prices over time. Each candle covers `span` hours; green ones rose, red
// ones fell. `melt` takes them from candles, at 0, to a line of closing
// prices, at 1: they thin out and close up onto the line, and every step
// between is drawn too. Your fills are the dots in your own colour.
import { useMotionValueEvent, type MotionValue } from "motion/react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { feedIsMock } from "@/components/feed/useFeed";
import { groupHours, HOUR, type Candle } from "@/lib/market/candles";
import type { MyOrder } from "@/lib/market/engine";
import { formatUnits } from "@/lib/market/units";
import { palette } from "@/lib/palette";

const AXIS = 62;
/** Room for the times under the chart. */
const FOOT = 24;
const VOL = 36;
const TOP = 14;
const STEP = 14; // px per candle
const NARROW_STEP = 8;
/** Hours between two times on the axis; the first that leaves room is used. */
const EVERY = [3, 6, 12, 24, 48, 96, 168, 336];
const LABEL_ROOM = 78;
const { up: UP, down: DOWN } = palette;

const usd = (c: bigint) => formatUnits(c, 2);
const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
/** Hours since the epoch on the visitor's own clock. */
const localHours = (ms: number) => ms / HOUR - new Date(ms).getTimezoneOffset() / 60;

/** Which candles get a time under them: the first in each stretch of the visitor's day. */
function axisLabels(candles: readonly Candle[], span: number, step: number) {
  const every = EVERY.find((e) => e >= span && (e / span) * step >= LABEL_ROOM) ?? EVERY[EVERY.length - 1];
  return candles.flatMap((c, i) => {
    if (i === 0) return [];
    const was = localHours(candles[i - 1].start);
    const is = localHours(c.start);
    if (Math.floor(is / every) === Math.floor(was / every)) return [];
    const newDay = Math.floor(is / 24) !== Math.floor(was / 24);
    return [{ i, text: (newDay ? date : clock).format(c.start) }];
  });
}

/** From 0 to 1 as `t` goes from `a` to `b`. */
const ramp = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const CandleChart = memo(function CandleChart({ hours, span, melt, refPrice, mine }: { hours: Candle[]; span: number; melt: MotionValue<number>; refPrice: bigint | null; mine: MyOrder[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [{ w, h }, setSize] = useState({ w: 800, h: 280 });
  const [t, setT] = useState(() => melt.get());
  useMotionValueEvent(melt, "change", setT);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: Math.max(280, el.clientWidth), h: Math.max(160, el.clientHeight) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const plot = w - AXIS;
  const step = w < 560 ? NARROW_STEP : STEP;
  const n = Math.floor(plot / step) - 1;
  const candles = useMemo(() => groupHours(hours, span).slice(-n), [hours, span, n]);
  const labels = useMemo(() => axisLabels(candles, span, step), [candles, span, step]);
  const bar = Math.round(step * 0.6);
  // Newest candle at the right edge, older ones run left from it.
  const x = (i: number) => plot - (candles.length - i) * step;

  const start = refPrice ?? candles[0]?.close ?? 14_000n;
  const low = Number(candles.reduce((a, c) => (c.low < a ? c.low : a), start));
  const high = Number(candles.reduce((a, c) => (c.high > a ? c.high : a), start));
  const room = Math.max(4, (high - low) * 0.04);
  const lo = low - room;
  const hi = high + room;
  const base = h - FOOT; // the volume bars stand here
  const floor = base - VOL - 10;
  const y = (p: bigint | number) => TOP + ((hi - Number(p)) / (hi - lo)) * (floor - TOP);
  const most = Number(candles.reduce((a, c) => (c.volume > a ? c.volume : a), 1n));
  const last = candles[candles.length - 1];
  const at = hover === null ? undefined : candles[hover];
  const grid = [0.1, 0.37, 0.63, 0.9].map((f) => Math.round(hi - (hi - lo) * f));
  const tone = (up: boolean) => (up ? UP : DOWN);
  const line = t > 0.5;
  // While it melts, the handle sets the pace; nothing may lag behind it.
  const melting = t > 0 && t < 1;
  const body = mix(bar, 2.25, t);
  const candleShow = 1 - ramp(t, 0.6, 1);
  const lineShow = ramp(t, 0.1, 0.6);
  // The line has one colour, for the whole stretch.
  const lineTone = tone(!last || last.close >= candles[0].close);
  const lastTone = line ? lineTone : tone(!last || last.close >= last.open);
  const points = candles.map((c, i) => `${x(i).toFixed(1)} ${y(c.close).toFixed(1)}`).join("L");
  const stroke = `M${points}`;
  const area = `${stroke}L${x(candles.length - 1).toFixed(1)} ${floor}L${x(0).toFixed(1)} ${floor}Z`;
  const dots = mine.flatMap((o) => {
    if (o.price === null || o.time === null) return [];
    const i = candles.findLastIndex((c) => c.start <= o.time!);
    return i < 0 ? [] : [{ id: o.id, x: x(i), y: y(o.price) }];
  });
  const ease = melting ? "" : "[transition:x_.5s_cubic-bezier(0.22,1,0.36,1),y_.5s_cubic-bezier(0.22,1,0.36,1),height_.5s_cubic-bezier(0.22,1,0.36,1),fill_.5s,opacity_.4s] motion-reduce:transition-none";

  // The path is also a style, because only that can ease; browsers without it use the attribute.
  const shift = melting ? "" : "[transition:d_.5s_cubic-bezier(0.22,1,0.36,1),fill_.5s,stroke_.5s] motion-reduce:transition-none";

  return (
    <div ref={box} className="relative h-full min-h-0 overflow-hidden">
      <svg
        width={w}
        height={h}
        className="absolute inset-0 block"
        onPointerMove={(e) => {
          const i = Math.round((e.clientX - e.currentTarget.getBoundingClientRect().left - x(0)) / step);
          setHover(i >= 0 && i < candles.length ? i : null);
        }}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label={last ? `SOL/USDC, one ${line ? "point" : "candle"} every ${span} hours, last ${usd(last.close)}` : "SOL/USDC batch prices, waiting for data"}
      >
        {grid.map((p, i) => (
          <g key={i}>
            <line x1={0} x2={plot} y1={y(p)} y2={y(p)} stroke={palette.mist} />
            {(!last || Math.abs(y(p) - y(last.close)) > 20) && (
              <text x={w} y={y(p) + 4} textAnchor="end" fill={palette.muted} fontSize={13} className="tabular-nums">
                {(p / 100).toFixed(2)}
              </text>
            )}
          </g>
        ))}
        {refPrice !== null && <line x1={0} x2={plot} y1={y(refPrice)} y2={y(refPrice)} stroke={palette.muted} strokeDasharray="2 6" />}

        {candles.map((c, i) => {
          const up = c.close >= c.open;
          const vh = (Number(c.volume) / most) * VOL;
          return (
            // Keyed from the newest, so a change of span reshapes the same candles instead of swapping them.
            <g key={candles.length - i} opacity={hover === null || hover === i ? 1 : 0.45} className="transition-opacity duration-200">
              <rect className={ease} style={{ x: x(i) - bar / 2, y: base - vh, height: vh }} width={bar} fill={tone(up)} opacity={0.22} />
              <rect className={ease} style={{ x: x(i) - 0.75, y: mix(y(c.high), y(c.close), t), height: mix(Math.max(1, y(c.low) - y(c.high)), 0, t), opacity: candleShow }} width={1.5} fill={tone(up)} />
              <rect className={ease} style={{ x: x(i) - body / 2, y: mix(y(up ? c.close : c.open), y(c.close) - 1, t), height: mix(Math.max(2, Math.abs(y(c.close) - y(c.open))), 2, t), opacity: candleShow }} width={body} fill={tone(up)} />
            </g>
          );
        })}
        {last && (
          <g opacity={lineShow} aria-hidden>
            <path className={shift} d={area} style={{ d: `path("${area}")` }} fill={lineTone} opacity={0.08} />
            <path className={shift} d={stroke} style={{ d: `path("${stroke}")` }} fill="none" stroke={lineTone} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
            {at && line && <circle cx={x(hover!)} cy={y(at.close)} r={5} fill={lineTone} stroke="#fff" strokeWidth={2} />}
          </g>
        )}
        {labels.map((l) => {
          const lx = x(l.i);
          return lx > 24 && lx < plot - 16 ? (
            <text key={candles[l.i].start} x={lx} y={h - 5} textAnchor="middle" fill={palette.muted} fontSize={13} className="tabular-nums">
              {l.text}
            </text>
          ) : null;
        })}
        {dots.map((d) => (
          <circle key={d.id} cx={d.x} cy={d.y} r={7} fill={palette.you} stroke="#fff" strokeWidth={2.5} />
        ))}
        {at && <line x1={x(hover!)} x2={x(hover!)} y1={TOP} y2={floor} stroke={palette.ink} strokeOpacity={0.25} />}
      </svg>
      {last && (
        <span
          className="pointer-events-none absolute right-0 top-0 rounded-full px-2.5 py-1 text-[13px] font-medium leading-none text-white tabular-nums transition-[transform,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{ transform: `translateY(${y(last.close) - 11}px)`, background: lastTone }}
        >
          {usd(last.close)}
        </span>
      )}
      <p className="pointer-events-none absolute left-0 top-0 rounded-full bg-bg/90 pr-3 text-[13px] text-muted tabular-nums">
        {at
          ? `${date.format(at.start)}, ${clock.format(at.start)}  ${w < 560 || line ? "" : `Open ${usd(at.open)}  High ${usd(at.high)}  Low ${usd(at.low)}  `}${line ? "" : "Close "}${usd(at.close)}`
          : refPrice !== null && `Dotted line: ${feedIsMock() ? "" : "Pyth "}SOL/USD price`}
      </p>
    </div>
  );
});
