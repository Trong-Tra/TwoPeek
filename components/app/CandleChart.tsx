"use client";

// Batch prices over time. Each candle covers `span` hours; green ones rose, red
// ones fell. As a line, only the closing prices show, joined up: the candles
// close up onto it, and open again on the way back. Your fills are the dots in your own colour.
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { groupHours, HOUR, type Candle } from "@/lib/market/candles";
import type { MyOrder } from "@/lib/market/engine";
import { formatUnits } from "@/lib/market/units";
import { palette } from "@/lib/palette";
import { Segments } from "./Segments";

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

type Look = "candles" | "line";
const icon = (d: string) => (
  <svg viewBox="0 0 20 20" className="mx-auto size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const LOOKS: { value: Look; text: string; icon: ReactNode }[] = [
  { value: "candles", text: "Candles", icon: icon("M6 2.5v3M6 13.5v4M4 5.5h4v8H4zM14 3.5v3M14 11.5v4M12 6.5h4v5h-4z") },
  { value: "line", text: "Line", icon: icon("M2.5 14 7 8.5l4 3.5 6.5-7.5") },
];

export const CandleChart = memo(function CandleChart({ hours, span, mine }: { hours: Candle[]; span: number; mine: MyOrder[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [{ w, h }, setSize] = useState({ w: 800, h: 280 });
  const [look, setLook] = useState<Look>("candles");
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

  const start = candles[0]?.close ?? 14_000n;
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
  const line = look === "line";
  // The colour of the newest candle, or of the whole line.
  const lastTone = tone(!last || last.close >= (line ? candles[0].close : last.open));
  const points = candles.map((c, i) => `${x(i).toFixed(1)} ${y(c.close).toFixed(1)}`).join("L");
  const stroke = `M${points}`;
  const area = `${stroke}L${x(candles.length - 1).toFixed(1)} ${floor}L${x(0).toFixed(1)} ${floor}Z`;
  const dots = mine.flatMap((o) => {
    if (o.price === null || o.time === null) return [];
    const i = candles.findLastIndex((c) => c.start <= o.time!);
    return i < 0 ? [] : [{ id: o.id, x: x(i), y: y(o.price) }];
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
      {/* In the corner the price scale and the volume bars leave free. */}
      <div className="absolute bottom-0 right-0" style={{ width: AXIS }}>
        <Segments small label="Chart" options={LOOKS} value={look} onChange={setLook} />
      </div>
    </div>
  );
});
