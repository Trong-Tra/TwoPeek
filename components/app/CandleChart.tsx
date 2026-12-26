"use client";

// Batch prices over time. One batch = one price; a candle groups `per`
// batches, and at one batch each the prices join into a line. Green candles
// rose, red ones fell. Your fills are the dots in your own colour.
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { feedIsMock } from "@/components/feed/useFeed";
import { toCandles, type Tick } from "@/lib/market/candles";
import type { MyOrder } from "@/lib/market/engine";
import { formatUnits } from "@/lib/market/units";
import { palette } from "@/lib/palette";

const AXIS = 62;
const VOL = 40;
const TOP = 14;
const MIN_STEP = 6; // px per candle, at most this dense
const MAX_STEP = 30;
const { up: UP, down: DOWN } = palette;

const usd = (c: bigint) => formatUnits(c, 2);

export const CandleChart = memo(function CandleChart({ ticks, per, refPrice, mine, pair = "SOL/USDC" }: { ticks: Tick[]; per: number; refPrice: bigint | null; mine: MyOrder[]; pair?: string }) {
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

  const plot = w - AXIS;
  const n = Math.floor(plot / MIN_STEP) - 2;
  const candles = useMemo(() => toCandles(ticks, per).slice(-n), [ticks, per, n]);
  const step = Math.min(MAX_STEP, Math.max(MIN_STEP, plot / (candles.length + 1)));
  const bar = Math.max(3, Math.min(14, step * 0.6));
  // Newest candle at the right edge, older ones run left from it.
  const x = (i: number) => plot - (candles.length - i) * step;

  const priced = candles.filter((c) => c.close !== null);
  const start = refPrice ?? priced[0]?.close ?? 14_000n;
  const lo = Number(priced.reduce((a, c) => (c.low! < a ? c.low! : a), start)) - 4;
  const hi = Number(priced.reduce((a, c) => (c.high! > a ? c.high! : a), start)) + 4;
  const floor = h - VOL - 10;
  const y = (p: bigint | number) => TOP + ((hi - Number(p)) / (hi - lo)) * (floor - TOP);
  const most = Number(candles.reduce((a, c) => (c.volume > a ? c.volume : a), 1n));
  const last = priced[priced.length - 1];
  const at = hover === null ? undefined : candles[hover];
  const grid = [0.1, 0.37, 0.63, 0.9].map((f) => Math.round(hi - (hi - lo) * f));
  const line = per === 1 ? candles.flatMap((c, i) => (c.close === null ? [] : [`${x(i).toFixed(1)} ${y(c.close).toFixed(1)}`])).join("L") : "";
  const tone = (up: boolean) => (up ? UP : DOWN);
  const lastTone = !last ? UP : per === 1 ? tone(last.close! >= priced[0].close!) : tone(last.close! >= last.open!);
  const dots = mine.flatMap((o) => {
    if (o.price === null) return [];
    const i = candles.findIndex((c) => c.key === o.batch / BigInt(per));
    return i < 0 ? [] : [{ id: o.id, x: x(i), y: y(o.price) }];
  });
  const ease = "[transition:x_.5s_cubic-bezier(0.22,1,0.36,1),y_.5s_cubic-bezier(0.22,1,0.36,1),height_.5s_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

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
        aria-label={last ? `${pair} batch prices, last ${usd(last.close!)}` : `${pair} batch prices, waiting for data`}
      >
        {grid.map((p, i) => (
          <g key={i}>
            <line x1={0} x2={plot} y1={y(p)} y2={y(p)} stroke={palette.mist} />
            {(!last || Math.abs(y(p) - y(last.close!)) > 20) && (
              <text x={w} y={y(p) + 4} textAnchor="end" fill={palette.muted} fontSize={13} className="tabular-nums">
                {(p / 100).toFixed(2)}
              </text>
            )}
          </g>
        ))}
        {refPrice !== null && <line x1={0} x2={plot} y1={y(refPrice)} y2={y(refPrice)} stroke={palette.muted} strokeDasharray="2 6" />}

        {candles.map((c, i) => {
          const up = c.close !== null && c.close >= c.open!;
          const vh = (Number(c.volume) / most) * VOL;
          const top = c.close === null ? 0 : y(up ? c.close : c.open!);
          const move = per === 1 ? "" : ease;
          return (
            <g key={String(c.key)} opacity={hover === null || hover === i ? 1 : 0.45} className="transition-opacity duration-200">
              <rect className={move} style={{ x: x(i) - bar / 2, y: h - vh, height: vh }} width={bar} fill={per === 1 ? lastTone : tone(up)} opacity={0.22} />
              {per > 1 && c.close !== null && (
                <>
                  <rect className={move} style={{ x: x(i) - 0.75, y: y(c.high!), height: Math.max(1, y(c.low!) - y(c.high!)) }} width={1.5} fill={tone(up)} />
                  <rect className={move} style={{ x: x(i) - bar / 2, y: top, height: Math.max(2, Math.abs(y(c.close) - y(c.open!))) }} width={bar} fill={tone(up)} />
                </>
              )}
            </g>
          );
        })}
        {line && <path d={`M${line}`} fill="none" stroke={lastTone} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />}
        {dots.map((d) => (
          <circle key={d.id} cx={d.x} cy={d.y} r={7} fill={palette.you} stroke="#fff" strokeWidth={2.5} />
        ))}
        {at && <line x1={x(hover!)} x2={x(hover!)} y1={TOP} y2={floor} stroke={palette.ink} strokeOpacity={0.25} />}
      </svg>
      {last && (
        <span
          className="pointer-events-none absolute right-0 top-0 rounded-full px-2.5 py-1 text-[13px] font-medium leading-none text-white tabular-nums transition-[transform,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{ transform: `translateY(${y(last.close!) - 11}px)`, background: lastTone }}
        >
          {usd(last.close!)}
        </span>
      )}
      <p className="pointer-events-none absolute left-0 top-0 rounded-full bg-bg/90 pr-3 text-[13px] text-muted tabular-nums">
        {at
          ? at.close === null
            ? "Rolled over, no price"
            : per === 1
              ? `Batch #${at.key.toLocaleString("en-US")}: ${usd(at.close)}`
              : `Open ${usd(at.open!)}  High ${usd(at.high!)}  Low ${usd(at.low!)}  Close ${usd(at.close)}`
          : refPrice !== null && `Dotted line: ${feedIsMock() ? "" : "Pyth "}${pair.split("/")[0]}/USD price`}
      </p>
    </div>
  );
});
