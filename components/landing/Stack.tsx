"use client";

// How TwoPeek is built, as a picture: brand marks joined by arrows. Solid
// arrows run today; dashed ones are coming. Blood numbers are measured
// (docs/blood-notes.md). Detail lives in the footer.
import { useReducedMotion } from "motion/react";
import { ICONS } from "./brandIcons";

type Kind =
  "solana" | "blood" | "twopeek" | "you" | "pyth" | "anchor" | "wallet";
const NAME: Record<Kind, string> = {
  solana: "Solana",
  blood: "Blood server",
  twopeek: "TwoPeek",
  you: "You",
  pyth: "Pyth",
  anchor: "Anchor program",
  wallet: "Wallet",
};
const PLANNED: Kind[] = ["anchor", "wallet"];
const BLOOD_RED = "#dc1f3a";

function Glyph({ k, s, p }: { k: Kind; s: number; p: string }) {
  const g = s * 0.46; // glyph box
  const at = `translate(${-g / 2} ${-g / 2})`;
  switch (k) {
    case "solana":
      return (
        <g transform={`${at} scale(${g / 24})`}>
          <path d={ICONS.solana.path} fill={`url(#${p}sol)`} />
        </g>
      );
    case "twopeek":
      return (
        <image
          href="/logo/TwoPeek-logo-light.svg"
          x={(-g * 0.73) / 2}
          y={-g / 2}
          width={g * 0.73}
          height={g}
        />
      );
    case "blood": {
      const h = g * 1.05;
      return (
        <g
          transform={`translate(${(-h * 316) / 450.54 / 2} ${-h / 2}) scale(${h / 450.54}) translate(-354 -297.48)`}
        >
          <path
            d="M 494.75 307.36 A 20 20 0 0 1 529.25 307.36 L 648.24 510 A 158 158 0 1 1 375.76 510 Z"
            fill={BLOOD_RED}
          />
        </g>
      );
    }
    case "pyth":
      return (
        <text
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={g * 0.5}
          fontWeight={700}
          fill="#e6dafe"
          className="font-display"
        >
          pyth
        </text>
      );
    case "you":
      return (
        <g
          fill="none"
          stroke="var(--text)"
          strokeWidth={s * 0.028}
          strokeLinecap="round"
        >
          <circle cy={-g * 0.2} r={g * 0.2} />
          <path
            d={`M${-g * 0.38} ${g * 0.44} a${g * 0.38} ${g * 0.36} 0 0 1 ${g * 0.76} 0`}
          />
        </g>
      );
    case "wallet":
      return (
        <g
          fill="none"
          stroke="var(--muted)"
          strokeWidth={s * 0.028}
          strokeLinejoin="round"
        >
          <rect
            x={-g * 0.45}
            y={-g * 0.32}
            width={g * 0.9}
            height={g * 0.66}
            rx={g * 0.1}
          />
          <path
            d={`M${g * 0.45} ${-g * 0.08} h${-g * 0.28} a${g * 0.1} ${g * 0.1} 0 0 0 0 ${g * 0.2} h${g * 0.28}`}
          />
        </g>
      );
    case "anchor":
      return (
        <g
          fill="none"
          stroke="var(--muted)"
          strokeWidth={s * 0.028}
          strokeLinecap="round"
        >
          <circle cy={-g * 0.36} r={g * 0.1} />
          <path
            d={`M0 ${-g * 0.26} V${g * 0.44} M${-g * 0.22} ${-g * 0.08} H${g * 0.22} M${-g * 0.4} ${g * 0.12} a${g * 0.4} ${g * 0.32} 0 0 0 ${g * 0.8} 0`}
          />
        </g>
      );
  }
}

function Tile({
  k,
  x,
  y,
  s,
  p,
}: {
  k: Kind;
  x: number;
  y: number;
  s: number;
  p: string;
}) {
  const planned = PLANNED.includes(k);
  const blood = k === "blood";
  return (
    <g transform={`translate(${x} ${y})`} opacity={planned ? 0.6 : 1}>
      {blood && <circle r={s * 0.85} fill={`url(#${p}bloodglow)`} />}
      <rect
        x={-s / 2}
        y={-s / 2}
        width={s}
        height={s}
        rx={s * 0.24}
        fill={blood ? "#120a0d" : "var(--surface)"}
        stroke={blood ? BLOOD_RED : "var(--line)"}
        strokeOpacity={blood ? 0.7 : 1}
        strokeWidth={1.5}
        strokeDasharray={planned ? "5 5" : undefined}
      />
      <Glyph k={k} s={s} p={p} />
      <text
        y={s / 2 + 26}
        textAnchor="middle"
        fontSize={15}
        fill="var(--text)"
        className="font-sans"
      >
        {NAME[k]}
      </text>
      {blood && (
        <g transform={`translate(${s / 2 - 6} ${-s / 2 + 2})`}>
          <rect
            x={-22}
            y={-10}
            width={44}
            height={20}
            rx={10}
            fill="#120a0d"
            stroke="var(--sell)"
            strokeOpacity={0.6}
          />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={10}
            fill="var(--sell)"
            className="font-mono"
          >
            spike
          </text>
        </g>
      )}
    </g>
  );
}

type Edge = {
  d: string;
  live?: boolean;
  label?: string;
  lx?: number;
  ly?: number;
};

function Wire({
  e,
  id,
  moving,
  p,
}: {
  e: Edge;
  id: string;
  moving: boolean;
  p: string;
}) {
  return (
    <g>
      <path
        id={id}
        d={e.d}
        fill="none"
        stroke={e.live ? "var(--leader-b-glow)" : "var(--muted)"}
        strokeOpacity={e.live ? 0.85 : 0.55}
        strokeWidth={1.6}
        strokeDasharray={e.live ? undefined : "6 6"}
        markerEnd={e.live ? `url(#${p}head-live)` : `url(#${p}head)`}
      />
      {e.live && moving && (
        <circle r={3.5} fill="var(--leader-b-glow)">
          <animateMotion dur="2.4s" repeatCount="indefinite">
            <mpath href={`#${id}`} />
          </animateMotion>
        </circle>
      )}
      {e.label && (
        <text
          x={e.lx}
          y={e.ly}
          textAnchor="middle"
          fontSize={12}
          fill="var(--muted)"
          className="font-mono"
        >
          {e.label}
        </text>
      )}
    </g>
  );
}

function Defs({ p }: { p: string }) {
  return (
    <defs>
      <linearGradient id={`${p}sol`} x1="0" y1="1" x2="1" y2="0">
        <stop offset="0" stopColor="#9945FF" />
        <stop offset="1" stopColor="#14F195" />
      </linearGradient>
      <radialGradient id={`${p}bloodglow`}>
        <stop offset="0" stopColor={BLOOD_RED} stopOpacity={0.35} />
        <stop offset="1" stopColor={BLOOD_RED} stopOpacity={0} />
      </radialGradient>
      {[
        ["head", "var(--muted)"],
        ["head-live", "var(--leader-b-glow)"],
      ].map(([id, c]) => (
        <marker
          key={id}
          id={`${p}${id}`}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10 z" fill={c} />
        </marker>
      ))}
    </defs>
  );
}

// Desktop: the main path left to right, extras beneath.
const D = { s: 96, row1: 190, row2: 410, x: [120, 400, 680, 940] };
const DESK_TILES: [Kind, number, number][] = [
  ["solana", D.x[0], D.row1],
  ["blood", D.x[1], D.row1],
  ["twopeek", D.x[2], D.row1],
  ["you", D.x[3], D.row1],
  ["anchor", D.x[0], D.row2],
  ["pyth", D.x[1], D.row2],
  ["wallet", D.x[3], D.row2],
];
const DESK_EDGES: Edge[] = [
  {
    d: "M120 136 C 140 40, 660 40, 680 136",
    live: true,
    label: "today: replayed from RPC",
    lx: 400,
    ly: 60,
  },
  { d: "M182 190 H 336", label: "wss", lx: 259, ly: 178 },
  { d: "M462 190 H 616", label: "SSE", lx: 539, ly: 178 },
  { d: "M742 190 H 880", live: true },
  { d: "M120 300 V 350", label: "on chain", lx: 160, ly: 330 },
  { d: "M452 372 L 630 246", live: true, label: "SOL/USD", lx: 578, ly: 330 },
  { d: "M940 300 V 350" },
  {
    d: "M940 492 V 520 H 120 V 498",
    label: "seal · reveal · claim",
    lx: 530,
    ly: 512,
  },
];

// Phone: the main path top to bottom, extras on the left.
const M = { s: 84, x: [96, 250], y: [70, 270, 470, 670] };
const MOB_TILES: [Kind, number, number][] = [
  ["solana", M.x[1], M.y[0]],
  ["blood", M.x[1], M.y[1]],
  ["twopeek", M.x[1], M.y[2]],
  ["you", M.x[1], M.y[3]],
  ["anchor", M.x[0], M.y[0]],
  ["pyth", M.x[0], M.y[2]],
  ["wallet", M.x[0], M.y[3]],
];
const MOB_EDGES: Edge[] = [
  {
    d: "M296 70 C 352 120, 352 420, 296 466",
    live: true,
    label: "today",
    lx: 345,
    ly: 270,
  },
  { d: "M250 140 V 222", label: "wss", lx: 272, ly: 186 },
  { d: "M250 340 V 422", label: "SSE", lx: 272, ly: 386 },
  { d: "M250 540 V 622", live: true },
  { d: "M204 70 H 140" },
  { d: "M140 470 H 204", live: true },
  { d: "M140 670 H 204" },
];

const STATS = [
  { v: "667", u: "KB", k: "binary", node: "Node: 112 MB" },
  { v: "<5", u: "ms", k: "cold start", node: "Node: 34–58 ms" },
  { v: "2", u: "MB", k: "memory", node: "Node: 76 MB" },
  { v: "42k", u: "req/s", k: "requests", node: "Node: the same" },
];

export function Stack() {
  const moving = !(useReducedMotion() ?? false);
  return (
    <section id="stack" className="px-5 py-32 sm:px-10 lg:px-16">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="font-display text-3xl font-semibold leading-[1.05] tracking-[-0.02em] sm:text-5xl">
            How it&apos;s built.
          </h2>
          <div className="flex items-center gap-5 font-mono text-xs text-muted">
            <span className="flex items-center gap-2">
              <span className="h-px w-6 bg-leader-b-glow" /> live today
            </span>
            <span className="flex items-center gap-2">
              <span className="w-6 border-t border-dashed border-muted" />{" "}
              coming
            </span>
          </div>
        </div>

        <svg
          viewBox="0 0 1060 560"
          className="mt-10 hidden w-full md:block"
          role="img"
          aria-labelledby="arch-d"
        >
          <title id="arch-d">
            Solana to the Blood feed server to TwoPeek to you; today TwoPeek
            replays Solana RPC directly. Pyth feeds the price. Wallet and Anchor
            program come later.
          </title>
          <Defs p="d" />
          {DESK_EDGES.map((e, i) => (
            <Wire key={i} e={e} id={`de${i}`} moving={moving} p="d" />
          ))}
          {DESK_TILES.map(([k, x, y]) => (
            <Tile key={k} k={k} x={x} y={y} s={D.s} p="d" />
          ))}
        </svg>

        <svg
          viewBox="0 0 370 760"
          className="mx-auto mt-10 w-full max-w-sm md:hidden"
          role="img"
          aria-labelledby="arch-m"
        >
          <title id="arch-m">
            Solana, Blood feed server, TwoPeek and you, top to bottom; Anchor,
            Pyth and wallet beside them.
          </title>
          <Defs p="m" />
          {MOB_EDGES.map((e, i) => (
            <Wire key={i} e={e} id={`me${i}`} moving={moving} p="m" />
          ))}
          {MOB_TILES.map(([k, x, y]) => (
            <Tile key={k} k={k} x={x} y={y} s={M.s} p="m" />
          ))}
        </svg>

        {/* Blood, measured */}
        <div className="mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[#dc1f3a]/30 bg-[#dc1f3a]/20 lg:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.k} className="bg-bg/90 px-6 py-6">
              <p className="font-display text-4xl font-semibold tracking-[-0.02em] text-text sm:text-5xl">
                {s.v}
                <span className="ml-1 text-lg text-[#ff5a70] sm:text-xl">
                  {s.u}
                </span>
              </p>
              <p className="mt-2 text-sm text-text/80">{s.k}</p>
              <p className="mt-0.5 font-mono text-xs text-muted">{s.node}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 font-mono text-[11px] text-muted">
          Blood feed server spike vs Node, same /health test · measured Dec 25,
          2026
        </p>
      </div>
    </section>
  );
}
