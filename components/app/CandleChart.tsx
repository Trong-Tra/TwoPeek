"use client";

// Candles from batch clearing prices. One batch = one price; a candle groups
// `per` batches. Rolled batches (fork rule) show as marks, not prices. The
// batch taking orders now sits at the right edge, sealed: only its count shows.
import { useEffect, useMemo, useRef, useState } from "react";
import { toCandles, type Candle, type Tick } from "@/lib/market/candles";

const H = 400;
const VOL_H = 56;
const AXIS_W = 64;
const TOP = 16;
const MIN_STEP = 6; // px per candle, at most this dense
const MAX_STEP = 22;

const usd = (c: bigint) => (Number(c) / 100).toFixed(2);

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export type OpenBatch = { id: bigint; sealed: number; phase: string } | null;

export function CandleChart({ ticks, per, refPrice, open, pair = "SOL/USDC" }: { ticks: Tick[]; per: number; refPrice: bigint | null; open: OpenBatch; pair?: string }) {
  const [box, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const plotW = width - AXIS_W;
  const n = Math.max(10, Math.floor((plotW - 40) / MIN_STEP));
  const candles = useMemo(() => toCandles(ticks, per).slice(-n), [ticks, per, n]);
  // Spread the candles we have across the plot, leaving room for the open batch.
  const STEP = Math.min(MAX_STEP, Math.max(MIN_STEP, (plotW - 40) / Math.max(1, candles.length + 2)));
  const bw = Math.max(2, STEP * 0.62);

  const priced = candles.filter((c) => c.high !== null);
  let lo = priced.reduce((a, c) => (c.low! < a ? c.low! : a), refPrice ?? priced[0]?.low ?? 0n);
  let hi = priced.reduce((a, c) => (c.high! > a ? c.high! : a), refPrice ?? priced[0]?.high ?? 1n);
  if (hi - lo < 10n) {
    hi += 5n;
    lo -= 5n;
  }
  const pad = (hi - lo) / 8n + 1n;
  lo -= pad;
  hi += pad;
  const plotH = H - VOL_H - TOP - 20;
  const y = (p: bigint) => TOP + (Number(hi - p) / Number(hi - lo)) * plotH;
  const x = (i: number) => 8 + i * STEP + STEP / 2;
  const maxVol = candles.reduce((a, c) => (c.volume > a ? c.volume : a), 1n);
  const last = [...candles].reverse().find((c) => c.close !== null);
  const grid = Array.from({ length: 5 }, (_, i) => hi - ((hi - lo) * BigInt(i + 1)) / 6n);
  const h: Candle | undefined = hover !== null ? candles[hover] : undefined;
  const firstLive = candles.findIndex((c) => !c.warm);

  return (
    <div ref={box} className="relative select-none">
      <svg
        width={width}
        height={H}
        className="block"
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const i = Math.floor((e.clientX - r.left - 8) / STEP);
          setHover(i >= 0 && i < candles.length ? i : null);
        }}
        onMouseLeave={() => setHover(null)}
        role="img"
        aria-label={last?.close ? `${pair} batch candles, last batch price ${usd(last.close)}` : `${pair} batch candles, waiting for data`}
      >
        {grid.filter((g) => !last?.close || Math.abs(y(g) - y(last.close)) > 16).map((g) => (
          <g key={String(g)}>
            <line x1={0} x2={plotW} y1={y(g)} y2={y(g)} stroke="#1b2232" strokeDasharray="2 6" />
            <text x={plotW + 8} y={y(g) + 4} fill="#8a93a3" fontSize={11} className="font-mono tabular-nums">
              {usd(g)}
            </text>
          </g>
        ))}

        {/* Warm-up history, before this visit, is dimmer and labelled. */}
        {firstLive > 0 && (
          <g>
            <rect x={0} y={TOP} width={x(firstLive) - STEP / 2} height={H - TOP - 20} fill="#0c1019" opacity={0.5} />
            <text x={8} y={H - 26 - VOL_H} fill="#8a93a3" fontSize={10} className="font-mono">
              warm-up · simulated history
            </text>
          </g>
        )}

        {candles.map((c, i) => {
          const cx = x(i);
          const vh = (Number(c.volume) / Number(maxVol)) * (VOL_H - 6);
          const up = c.close !== null && c.open !== null && c.close >= c.open;
          const tone = up ? "#1fd1bd" : "#ffa55c";
          const op = c.warm ? 0.45 : 1;
          return (
            <g key={String(c.key)} opacity={hover === null || hover === i ? op : op * 0.7}>
              <rect x={cx - bw / 2} y={H - 20 - vh} width={bw} height={vh} fill={tone} opacity={0.22} />
              {c.close !== null && (
                <>
                  <line x1={cx} x2={cx} y1={y(c.high!)} y2={y(c.low!)} stroke={tone} strokeWidth={1} />
                  <rect
                    x={cx - bw / 2}
                    y={y(up ? c.close : c.open!)}
                    width={bw}
                    height={Math.max(1.5, Math.abs(y(c.close) - y(c.open!)))}
                    rx={1}
                    fill={tone}
                  />
                </>
              )}
              {c.rolled > 0 && (
                <g>
                  <line x1={cx} x2={cx} y1={TOP} y2={H - 20 - VOL_H} stroke="#ffa55c" strokeOpacity={0.35} strokeDasharray="2 4" />
                  <circle cx={cx} cy={H - 20 - VOL_H - 6} r={2.5} fill="#ffa55c" />
                </g>
              )}
            </g>
          );
        })}

        {/* The batch taking orders now: sealed, so only its count shows. */}
        {open && (
          <g>
            <rect x={x(candles.length) - STEP / 2} y={TOP} width={STEP * 2} height={H - TOP - 20} fill="#4f8dff" opacity={0.07} />
            <line x1={x(candles.length) - STEP / 2} x2={x(candles.length) - STEP / 2} y1={TOP} y2={H - 20} stroke="#4f8dff" strokeOpacity={0.4} strokeDasharray="3 3" />
          </g>
        )}

        {refPrice !== null && (
          <g>
            <line x1={0} x2={plotW} y1={y(refPrice)} y2={y(refPrice)} stroke="#e8ecf2" strokeOpacity={0.25} strokeDasharray="1 3" />
            <text x={plotW - 6} y={y(refPrice) - 5} textAnchor="end" fill="#8a93a3" fontSize={10} className="font-mono">
              Pyth {usd(refPrice)}
            </text>
          </g>
        )}

        {last?.close && (
          <g>
            <line x1={0} x2={plotW} y1={y(last.close)} y2={y(last.close)} stroke="#f6f3ea" strokeOpacity={0.5} strokeDasharray="4 4" />
            <rect x={plotW + 2} y={y(last.close) - 10} width={AXIS_W - 4} height={20} rx={4} fill="#f6f3ea" />
            <text x={plotW + 8} y={y(last.close) + 4} fill="#04060b" fontSize={11} fontWeight={600} className="font-mono tabular-nums">
              {usd(last.close)}
            </text>
          </g>
        )}

        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={TOP} y2={H - 20} stroke="#e8ecf2" strokeOpacity={0.2} />}
        <line x1={0} x2={plotW} y1={H - 20} y2={H - 20} stroke="#1b2232" />
      </svg>

      <div className="pointer-events-none absolute left-3 top-2 font-mono text-[11px] tabular-nums text-muted">
        {h ? (
          h.close !== null ? (
            <span>
              O <b className="font-normal text-text">{usd(h.open!)}</b> H <b className="font-normal text-text">{usd(h.high!)}</b> L{" "}
              <b className="font-normal text-text">{usd(h.low!)}</b> C <b className="font-normal text-text">{usd(h.close)}</b> · {h.batches} batch
              {h.batches === 1 ? "" : "es"}
              {h.rolled ? ` · ${h.rolled} rolled` : ""}
              {h.warm ? " · warm-up" : ""}
            </span>
          ) : (
            <span>no price · {h.rolled} rolled</span>
          )
        ) : null}
      </div>
      {open && (
        <div className="pointer-events-none absolute right-[72px] top-2 text-right font-mono text-[11px] text-leader-a-glow">
          batch #{open.id.toLocaleString("en-US")} · {open.phase}
          <br />
          <span className="text-muted">{open.sealed} sealed, unreadable</span>
        </div>
      )}
    </div>
  );
}
