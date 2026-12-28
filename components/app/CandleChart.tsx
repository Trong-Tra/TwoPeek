"use client";

// The pair's real price over time, from its pool. Each candle covers `span` hours; green ones rose, red
// ones fell. As a line, only the closing prices show, joined up: the candles
// close up onto it, and open again on the way back. Your fills are the dots in your own colour.
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { CHART_PLACES, groupHours, HOUR, PER_CENT, type Candle } from "@/lib/market/candles";
import type { MyOrder } from "@/lib/market/engine";
import { formatUnits } from "@/lib/market/units";
import { palette } from "@/lib/palette";

/** Room for the prices at the right; wider from $10,000. */
const AXIS = 62;
const WIDE_AXIS = 88;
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

/** Chart units as dollars: four decimals, or two once a price runs to thousands. */
const usd = (c: bigint, big = c >= 1000n * 10n ** BigInt(CHART_PLACES)) => formatUnits(c, CHART_PLACES, big ? 2 : CHART_PLACES);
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

export type Look = "candles" | "line";

export const CandleChart = memo(function CandleChart({ pair, hours, span, look, mine }: { pair: string; hours: Candle[]; span: number; look: Look; mine: MyOrder[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [{ w, h }, setSize] = useState({ w: 800, h: 280 });
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: Math.max(280, el.clientWidth), h: Math.max(160, el.clientHeight) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const plot = w - ((hours.at(-1)?.close ?? 0n) >= 10_000n * 10n ** BigInt(CHART_PLACES) ? WIDE_AXIS : AXIS);
  const step = w < 560 ? NARROW_STEP : STEP;
  const n = Math.floor(plot / step) - 1;
  const candles = useMemo(() => groupHours(hours, span).slice(-n), [hours, span, n]);
  const labels = useMemo(() => axisLabels(candles, span, step), [candles, span, step]);
  const bar = Math.round(step * 0.6);
  // Newest candle at the right edge, older ones run left from it.
  const x = (i: number) => plot - (candles.length - i) * step;

  const start = candles[0]?.close ?? 1_400_000n;
  const low = Number(candles.reduce((a, c) => (c.low < a ? c.low : a), start));
  const high = Number(candles.reduce((a, c) => (c.high > a ? c.high : a), start));
  // A flat chart still gets a few cents of room, so it sits mid-height.
  const room = Math.max(4 * Number(PER_CENT), (high - low) * 0.04);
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
  const line = look === "line";
  // The colour of the newest candle, or of the whole line.
  const lastTone = tone(!last || last.close >= (line ? candles[0].close : last.open));
  const points = candles.map((c, i) => `${x(i).toFixed(1)} ${y(c.close).toFixed(1)}`).join("L");
  const stroke = `M${points}`;
  const area = `${stroke}L${x(candles.length - 1).toFixed(1)} ${floor}L${x(0).toFixed(1)} ${floor}Z`;
  const dots = mine.flatMap((o) => {
    if (o.price === null || o.time === null) return [];
    const i = candles.findLastIndex((c) => c.start <= o.time!);
    return i < 0 ? [] : [{ id: o.id, x: x(i), y: y(o.price * PER_CENT) }];
  });
  const ease = "[transition:x_.5s_cubic-bezier(0.22,1,0.36,1),y_.5s_cubic-bezier(0.22,1,0.36,1),height_.5s_cubic-bezier(0.22,1,0.36,1),fill_.5s,opacity_.4s] motion-reduce:transition-none";

  // The path is also a style, because only that can ease; browsers without it use the attribute.
  const shift = "[transition:d_.5s_cubic-bezier(0.22,1,0.36,1),fill_.5s,stroke_.5s] motion-reduce:transition-none";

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
        aria-label={last ? `${pair}, one ${line ? "point" : "candle"} every ${span} hours, last ${usd(last.close)}` : `${pair} price, waiting for data`}
      >
        {grid.map((p, i) => (
          <g key={i}>
            <line x1={0} x2={plot} y1={y(p)} y2={y(p)} stroke={palette.mist} />
            {(!last || Math.abs(y(p) - y(last.close)) > 20) && (
              <text x={w} y={y(p) + 4} textAnchor="end" fill={palette.muted} fontSize={13} className="tabular-nums">
                {usd(BigInt(p), hi - lo >= 10 ** CHART_PLACES)}
              </text>
            )}
          </g>
        ))}
        {/* The price now, across to its tag. */}
        {last && <line x1={0} x2={plot} y1={y(last.close)} y2={y(last.close)} stroke={palette.muted} strokeDasharray="2 6" />}

        {candles.map((c, i) => {
          const up = c.close >= c.open;
          const vh = (Number(c.volume) / most) * VOL;
          return (
            // Keyed from the newest, so a change of span reshapes the same candles instead of swapping them.
            <g key={candles.length - i} opacity={hover === null || hover === i ? 1 : 0.45} className="transition-opacity duration-200">
              <rect className={ease} style={{ x: x(i) - bar / 2, y: base - vh, height: vh }} width={bar} fill={tone(up)} opacity={0.22} />
              <rect className={ease} style={{ x: x(i) - 0.75, y: y(line ? c.close : c.high), height: line ? 0 : Math.max(1, y(c.low) - y(c.high)), opacity: line ? 0 : 1 }} width={1.5} fill={tone(up)} />
              <rect className={ease} style={{ x: x(i) - bar / 2, y: y(line || up ? c.close : c.open), height: line ? 2 : Math.max(2, Math.abs(y(c.close) - y(c.open))), opacity: line ? 0 : 1 }} width={bar} fill={tone(up)} />
            </g>
          );
        })}
        {last && (
          <g className="transition-opacity duration-500 motion-reduce:transition-none" style={{ opacity: line ? 1 : 0 }} aria-hidden>
            <path className={shift} d={area} style={{ d: `path("${area}")` }} fill={lastTone} opacity={0.08} />
            <path className={shift} d={stroke} style={{ d: `path("${stroke}")` }} fill="none" stroke={lastTone} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
            {at && <circle cx={x(hover!)} cy={y(at.close)} r={5} fill={lastTone} stroke="#fff" strokeWidth={2} />}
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
      <p className={`pointer-events-none absolute left-0 top-0 rounded-full bg-bg/90 pr-3 text-[13px] text-muted tabular-nums transition-opacity duration-300 ${at ? "" : "opacity-0"}`}>
        {at && `${date.format(at.start)}, ${clock.format(at.start)}  ${w < 560 || line ? "" : `Open ${usd(at.open)}  High ${usd(at.high)}  Low ${usd(at.low)}  `}${line ? "" : "Close "}${usd(at.close)}`}
      </p>
    </div>
  );
});
