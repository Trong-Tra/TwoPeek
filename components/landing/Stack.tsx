"use client";

// How TwoPeek is built: the data path from chain to page, the Blood feed
// server with numbers we measured (docs/blood-notes.md), and the stack.
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { ICONS } from "./brandIcons";

type Status = "running" | "spike" | "planned";
const STATUS: Record<Status, { label: string; cls: string }> = {
  running: {
    label: "running",
    cls: "text-leader-b-glow border-leader-b-glow/40",
  },
  spike: { label: "spike", cls: "text-sell border-sell/40" },
  planned: { label: "planned", cls: "text-muted border-line" },
};

function Tag({ s }: { s: Status }) {
  return (
    <span
      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-wide ${STATUS[s].cls}`}
    >
      {STATUS[s].label}
    </span>
  );
}

function Box({
  title,
  note,
  s,
  accent,
}: {
  title: string;
  note: string;
  s: Status;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border px-4 py-3 ${s === "planned" ? "border-dashed border-line" : "border-line bg-surface/70"} ${accent ? "border-leader-b-glow/40 bg-leader-b/10" : ""}`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-[15px] font-semibold">{title}</p>
        <Tag s={s} />
      </div>
      <p className="mt-1 text-[13px] leading-snug text-muted">{note}</p>
    </div>
  );
}

function Lane({
  name,
  children,
  accent,
}: {
  name: string;
  children: ReactNode;
  accent?: boolean;
}) {
  return (
    <div
      className={`h-full rounded-2xl border p-4 ${accent ? "border-leader-b-glow/30 shadow-[0_0_60px_-20px_var(--leader-b-glow)]" : "border-line"}`}
    >
      <p
        className={`mb-3 font-mono text-[11px] uppercase tracking-[0.14em] ${accent ? "text-leader-b-glow" : "text-muted"}`}
      >
        {name}
      </p>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

/** A connector whose dashes travel in the direction data flows. */
function Flow({ label, planned }: { label: string; planned?: boolean }) {
  return (
    <div className="flex items-center justify-center gap-2 self-center py-1 lg:flex-col lg:px-1 lg:py-0">
      <svg viewBox="0 0 12 40" className="h-9 w-3 lg:hidden" aria-hidden>
        <path
          d="M6 0v36M1 31l5 5 5-5"
          fill="none"
          stroke={planned ? "var(--muted)" : "var(--leader-b-glow)"}
          strokeWidth={1.3}
          strokeDasharray="5 4"
          className="flow-dash"
        />
      </svg>
      <svg viewBox="0 0 56 12" className="hidden h-3 w-14 lg:block" aria-hidden>
        <path
          d="M0 6h52M47 1l5 5-5 5"
          fill="none"
          stroke={planned ? "var(--muted)" : "var(--leader-b-glow)"}
          strokeWidth={1.3}
          strokeDasharray="5 4"
          className="flow-dash"
        />
      </svg>
      <span className="max-w-[12ch] text-center font-mono text-[10px] leading-tight text-muted">
        {label}
      </span>
    </div>
  );
}

// Measured 2026-12-25 on one Apple Silicon Mac; see docs/blood-notes.md.
const MEASURED = [
  {
    k: "On disk",
    blood: 0.667,
    node: 112,
    unit: "MB",
    b: "667 KB",
    n: "112 MB",
    note: "one binary vs the node runtime",
  },
  {
    k: "Start to listening",
    blood: 4.6,
    node: 58,
    unit: "ms",
    b: "1.4–4.6 ms",
    n: "34–58 ms",
    note: "five cold starts each",
  },
  {
    k: "Memory under load",
    blood: 2.0,
    node: 76.3,
    unit: "MB",
    b: "2.0 MB",
    n: "76 MB",
    note: "resident, after 20,000 requests",
  },
  {
    k: "Requests per second",
    blood: 42289,
    node: 42324,
    unit: "",
    b: "42,289",
    n: "42,324",
    note: "a tie: the load tool was the limit",
  },
];

function Bars({
  blood,
  node,
  b,
  n,
}: {
  blood: number;
  node: number;
  b: string;
  n: string;
}) {
  const reduced = useReducedMotion() ?? false;
  const max = Math.max(blood, node);
  const bar = (v: number, cls: string, delay: number) => (
    <motion.span
      className={`block h-full rounded-full ${cls}`}
      style={{
        width: `${Math.max(0.8, (v / max) * 100)}%`,
        transformOrigin: "left",
      }}
      initial={reduced ? false : { scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
    />
  );
  return (
    <div className="grid grid-cols-[44px_1fr_auto] items-center gap-x-3 gap-y-1.5 text-[12px]">
      <span className="text-leader-b-glow">Blood</span>
      <span className="h-1.5 rounded-full bg-line/60">
        {bar(blood, "bg-leader-b-glow", 0)}
      </span>
      <span className="text-right font-mono tabular-nums text-text">{b}</span>
      <span className="text-muted">Node</span>
      <span className="h-1.5 rounded-full bg-line/60">
        {bar(node, "bg-muted/60", 0.12)}
      </span>
      <span className="text-right font-mono tabular-nums text-muted">{n}</span>
    </div>
  );
}

const CODE: [string, string][][] = [
  [
    ["k", "pub layer "],
    ["t", "Feed"],
    ["p", ": "],
    ["t", "http.App"],
    ["p", " {"],
  ],
  [
    ["k", "    fn "],
    ["f", "routes"],
    ["p", "(mut b: "],
    ["t", "http.RouterBuilder"],
    ["p", ") "],
    ["k", "fails"],
    ["p", " { "],
    ["t", "http.RouteConflict"],
    ["p", " } {"],
  ],
  [
    ["p", "        b."],
    ["f", "add"],
    ["p", "(.Get, "],
    ["s", '"/health"'],
    ["p", ", 0)?"],
  ],
  [["p", "    }"]],
  [
    ["k", "    fn "],
    ["f", "handle"],
    ["p", "(mut req: "],
    ["t", "http.Request"],
    ["p", ") -> "],
    ["t", "http.Response"],
    ["p", " {"],
  ],
  [
    ["k", "        if "],
    ["f", "http.unmatched_response"],
    ["p", "(req) "],
    ["k", "is"],
    ["p", " .Some(a) { "],
    ["k", "return"],
    ["p", " a }"],
  ],
  [
    ["p", "        http.Response."],
    ["f", "text"],
    ["p", "(200, "],
    ["s", '"ok\\n"'],
    ["p", ")"],
  ],
  [["p", "    }"]],
  [["p", "}"]],
];
const TONE: Record<string, string> = {
  k: "text-leader-a-glow",
  t: "text-leader-b-glow",
  f: "text-price",
  s: "text-sell",
  p: "text-text/70",
};

type Tech = {
  name: string;
  role: string;
  icon?: keyof typeof ICONS;
  mono?: string;
  s?: Status;
};
const STACK: { group: string; items: Tech[] }[] = [
  {
    group: "Site",
    items: [
      { name: "Next.js", role: "static export", icon: "nextdotjs" },
      { name: "React", role: "UI", icon: "react" },
      { name: "TypeScript", role: "strict, bigint money", icon: "typescript" },
      { name: "Tailwind CSS", role: "tokens", icon: "tailwindcss" },
      { name: "three.js", role: "R3F + drei scenes", icon: "threedotjs" },
      { name: "Motion", role: "UI motion", mono: "M" },
    ],
  },
  {
    group: "Chain",
    items: [
      { name: "Solana", role: "slots, leaders, RPC", icon: "solana" },
      { name: "Pyth", role: "SOL/USD account", mono: "Py" },
      { name: "Anchor", role: "the program", mono: "An", s: "planned" },
      { name: "Rust", role: "program language", icon: "rust", s: "planned" },
    ],
  },
  {
    group: "Feed server",
    items: [
      { name: "Blood", role: "v0.0.22, native binary", mono: "Bl", s: "spike" },
      { name: "Docker", role: "build image", icon: "docker", s: "planned" },
      {
        name: "Render",
        role: "free web service",
        icon: "render",
        s: "planned",
      },
    ],
  },
  {
    group: "Checks and hosting",
    items: [
      { name: "Vitest", role: "logic tests", icon: "vitest" },
      { name: "Playwright", role: "screenshots", mono: "Pw" },
      { name: "Vercel", role: "hosts this page", icon: "vercel" },
    ],
  },
];

function Mark({ t }: { t: Tech }) {
  if (t.icon)
    return (
      <svg
        viewBox="0 0 24 24"
        className="size-5 shrink-0 fill-current"
        role="img"
        aria-label={ICONS[t.icon].title}
      >
        <path d={ICONS[t.icon].path} />
      </svg>
    );
  return (
    <span
      className="grid size-5 shrink-0 place-items-center rounded-[5px] border border-current font-mono text-[9px] font-semibold"
      aria-hidden
    >
      {t.mono}
    </span>
  );
}

export function Stack() {
  return (
    <section id="stack" className="px-5 py-32 sm:px-10 lg:px-16">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-[20ch] font-display text-3xl font-semibold leading-[1.05] tracking-[-0.02em] text-balance sm:text-5xl">
          How it&apos;s built.
        </h2>
        <p className="mt-5 max-w-[62ch] text-base leading-relaxed text-text/75">
          Chain data flows one way: from Solana, through a small feed server, to
          this page. Nothing on the path holds a key. Each piece is tagged with
          where it stands today.
        </p>

        {/* Architecture */}
        <div className="mt-12 grid gap-1 lg:grid-cols-[1fr_auto_1.15fr_auto_1fr]">
          <Lane name="Solana">
            <Box
              title="RPC + websocket"
              note="slots, leaders, skips, block times"
              s="running"
            />
            <Box
              title="Pyth SOL/USD"
              note="price account, read over RPC"
              s="running"
            />
            <Box
              title="TwoPeek program"
              note="Anchor: commit, reveal, settle, claim"
              s="planned"
            />
          </Lane>
          <Flow label="wss · slotSubscribe" planned />
          <Lane name="Feed server · Blood" accent>
            <Box
              title="/health"
              note="native binary, measured below"
              s="spike"
              accent
            />
            <Box
              title="Batch state"
              note="leaders per turn, skips, phase, fork rule"
              s="planned"
            />
            <Box
              title="/feed (SSE)"
              note="one stream for every visitor"
              s="planned"
            />
          </Lane>
          <Flow label="SSE, falls back to replay" planned />
          <Lane name="Browser">
            <Box
              title="Feed store"
              note="live → replay → offline, labelled on screen"
              s="running"
            />
            <Box
              title="This page and /app"
              note="Next.js static export, React, three.js"
              s="running"
            />
            <Box title="Wallet" note="Wallet Standard, devnet" s="planned" />
          </Lane>
        </div>
        <p className="mt-4 text-sm text-muted">
          Today the browser reads devnet RPC itself and replays it. Once the
          Blood server is up, the page switches to its stream and keeps replay
          as the fallback.
        </p>

        {/* Blood */}
        <div className="mt-20 grid gap-8 rounded-3xl border border-leader-b-glow/25 bg-gradient-to-br from-leader-b/15 via-surface/60 to-surface/30 p-6 sm:p-10 lg:grid-cols-[1fr_1.05fr]">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-leader-b-glow">
              Early on Blood
            </p>
            <h3 className="mt-3 max-w-[18ch] font-display text-2xl font-semibold leading-tight tracking-[-0.01em] sm:text-4xl">
              The feed server is written in Blood.
            </h3>
            <p className="mt-4 max-w-[52ch] text-[15px] leading-relaxed text-text/75">
              Blood is a new systems language, still pre-alpha at v0.0.22. We
              chose it on purpose and pinned the version. The server compiles to
              one small native binary, and whatever we run into goes back
              upstream.
            </p>
            <pre className="mt-6 overflow-x-auto rounded-xl border border-line bg-bg/70 p-4 font-mono text-[12px] leading-[1.7]">
              <code>
                {CODE.map((line, i) => (
                  <span key={i} className="block">
                    {line.map(([c, s], j) => (
                      <span key={j} className={TONE[c]}>
                        {s}
                      </span>
                    ))}
                  </span>
                ))}
              </code>
            </pre>
            <p className="mt-2 font-mono text-[11px] text-muted">
              server/main.blood · today&apos;s spike, in full but for main()
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-sm text-muted">
              The same /health server in Blood and in Node, measured
            </p>
            <div className="mt-4 divide-y divide-line">
              {MEASURED.map((m) => (
                <div key={m.k} className="py-4">
                  <div className="mb-2.5 flex items-baseline justify-between gap-4">
                    <p className="text-[15px] text-text">{m.k}</p>
                    <p className="text-right text-xs text-muted">{m.note}</p>
                  </div>
                  <Bars blood={m.blood} node={m.node} b={m.b} n={m.n} />
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-muted">
              Measured Dec 25, 2026 on one Apple Silicon Mac with{" "}
              <span className="font-mono">ab</span>, 20,000 requests at 32 at a
              time; Node v24. A spike with one route: no RPC, TLS or streaming
              yet. Render numbers come next.
            </p>
          </div>
        </div>

        {/* Stack */}
        <div className="mt-20 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {STACK.map((g) => (
            <div key={g.group}>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                {g.group}
              </p>
              <ul className="mt-4 space-y-1">
                {g.items.map((t) => (
                  <li
                    key={t.name}
                    className={`flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-text/[0.04] ${t.name === "Blood" ? "text-leader-b-glow" : "text-text/80"}`}
                  >
                    <Mark t={t} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] text-text">
                        {t.name}
                      </span>
                      <span className="block text-xs text-muted">{t.role}</span>
                    </span>
                    {t.s && <Tag s={t.s} />}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
