# PLAN.md — TwoPeek build plan

Deadline: about **Jan 16, 2027** (confirm the official date). Stack reset to Next.js on Dec 24. Order of work: **wow UI first on mock data → live chain data → wallet → on-chain program**. Each `- [ ]` is roughly one commit. Tick it in the commit that finishes it.

## M0 · Skeleton (Dec 24–25)

- [x] `chore: reset to next.js` — fresh repo; AGENTS.md, PLAN.md, PRODUCT.md, README.md for the new stack; keep logo and `scripts/shot.mjs`.
- [x] `chore: scaffold next.js` — App Router, TypeScript strict, Tailwind, ESLint, `output: 'export'`; scripts `dev`, `build`, `lint`, `typecheck`, `test`.
- [x] `chore: add vitest` — config; first tests landed with the batch model.
- [x] `feat(ui): fonts and tokens` — next/font (Space Grotesk, Inter, JetBrains Mono); brand colours as CSS variables + Tailwind theme.
- [ ] `chore: add brand assets` — `public/logo/TwoPeek-logo-{dark,light}.svg`, `docs/design/tokens.json` (from the brand kit).
- [x] `feat(feed): mock slot clock` — `lib/feed/mock.ts`, the default source while the UI is built; `NEXT_PUBLIC_FEED=live` or `?feed=live` reads RPC.
- [ ] `feat(ui): starter page` — wordmark, live slot/batch readout, 8-slot strip coloured by leader turn.

**Exit:** `npm run dev` shows the starter page with the strip moving; lint, typecheck, test and build pass.

## M1 · The wow UI on mock data (Dec 26 – Jan 1)

Every screen works with the mock feed so the demo never depends on devnet.

- [x] `feat(core): batch model` — `lib/batch.ts`: `Schedule { leaderSpan, batchLen, offset }`, slot → batch / offset / leader turn, phase (commit/reveal/settle), `spansTwoTurns`. With tests.
- [x] `feat(core): clearing price` — `lib/clearing.ts`: uniform-price clearing (max volume, then min imbalance, then market pressure), short side fills in full, long side pro-rata with floor leftovers in reveal order. bigint. Tests with hand-worked numbers.
- [ ] `feat(feed): richer mock` — leaders per turn (fake short addresses), sealed commits per slot, reveal and settle events.
- [ ] `feat(ui): app frame` — top bar (mark, nav, network pill with live slot, wallet button placeholder), responsive two-column layout.
- [ ] `feat(ui): the ridge` — live timeline: 16 slots, leader bands, batch half-bars, reveal/settle pills, current-slot pulse.
- [ ] `feat(ui): sealed chips` — commits drop into the half of the leader whose turn they landed in (spring motion).
- [ ] `feat(ui): settle moment` — chips slide onto one price line; price counts up once; next batch rolls in.
- [x] `feat(story): scroll film` — landing page `/`: one batch in 3D across nine scroll chapters (slot → leader → batch → seal → half view → block → reveal → settle → broadcast), Play button, price from `lib/clearing.ts`. Replaces the book-fold hero.
- [x] `feat(core): k-k-k batches and the fork rule` — one batch per leader handover: k slots from each of two leaders (k = 1..leaderSpan), then `revealLen` of reveal. `settleOutcome`: surviving commit slots must cover ≥ 2 turns, else the batch rolls.
- [x] Landing redesign (see DESIGN.md): seven sections, a door with the split keyhole as the 3D hero, one batch as a 3D story, flat sections between. Replaces the dark landing below.
- [x] `feat(app): light theme` — bring `/app` in line with DESIGN.md.
- [ ] Landing redesign (replaces the long film; 3D in two places, 2D carries the story; each section ≤ ~2 screens, one commit each):
  - [x] `feat(landing): live hero` — real slots stream past as 3D blocks from the feed; headline; Open the app.
  - [x] `feat(landing): the problem` — 2D scroll-scrub of one leader seeing and sandwiching an order.
  - [x] `feat(landing): split it` — interactive k slider (1–4) reshaping the commit and reveal windows across two leaders.
  - [x] `feat(landing): seal` — order card scrambles into a hash and drops into the ribbon.
  - [x] `feat(landing): the block` — short 3D pin: sealed slots harden into chained cubes.
  - [x] `feat(landing): forks` — 2D branch diagram, two cases: settles vs rolls to next batch.
  - [x] `feat(landing): settle` — demand/supply curves cross; price drops onto a mini candle chart.
  - [x] `feat(landing): under the hood` — live feed numbers (Blood server once it exists; labelled replay until then).
  - [x] `feat(landing): footer cta` — what is real, what is simulated.
- [x] `feat(core): batch candles` — OHLC from batch clearing prices, rolled batches as gaps, volume per batch. With tests.
- [x] `feat(app): swap screen` — `/app`: candle chart, swap card (pay/receive, limit, min receive, bond, Seal), live batch strip, order tracker, recent batches. Price follows Pyth SOL/USD; orders simulated and labelled.
- [ ] `feat(ui): seal panel` — amount, min-receive, limit, bond line, Seal button states idle → sealed → revealed → filled.
- [ ] `feat(ui): leader-saw stats` — "Leader A saw n of N", "Leader B saw…", clearing price card.
- [ ] `feat(ui): receipt page` — `/receipt/[id]`.
- [ ] `feat(ui): replay page` — `/replay`: three lanes, 4-step stepper, totals bars with source line.
- [ ] `polish(ui): motion + reduced motion` — audit every animation.
- [x] `feat(docs): docs site` — `/docs`: tabs, sidebar, on-this-page; pages for the basics, the model, 2-slot leaders (SIMD-0497), the feed, and an update log.
- [x] `feat(docs): multipage docs` — one page per topic under `/docs/<slug>` (`components/docs/nav.ts`), sidebar with the page's sections, next/previous; a research page from the team's paper.
- [ ] `test: screenshots` — reference PNGs of each page at 1440×900 and 390×844 under `docs/design/shots/`.

**Exit:** a 60-second screen recording on mock data that makes someone say "wait, what is that".

## M2 · Real chain data and the Blood feed server (Jan 2–5)

Read-only. Mainnet slots and leaders (public data); nothing is signed.

- [x] `feat(feed): recent replay` — `lib/feed`: fetch the last few minutes of real slots (`getBlocks`), leaders (`getSlotLeaders`) and block times from public RPC; play them back at 400 ms per slot; pill `devnet replay · N s behind`. Browser default is devnet: public mainnet RPC answers 403 to browser origins, so mainnet arrives via the feed server.
- [ ] `feat(data): bundled snapshot` — `scripts/snapshot.mjs` writes `public/data/snapshot.json` (real recent window); offline fallback with pill `replay · recorded <date>`. A scheduled GitHub Action refreshes it daily once the repo has a remote.
- [ ] `chore: add blood skill` — `.claude/skills/blood/` from Blood v0.0.22, with Blood's MIT LICENSE.
- [x] `spike(server): blood feed server` — `server/`: connect to RPC over `wss` (Blood's pre-alpha TLS), `slotSubscribe`, serve `/feed` (SSE) and `/health`. Measure binary size, RAM, cold start, 30-minute connection stability. Findings in `docs/blood-notes.md`.
- [x] `feat(server): batch state` — leaders per turn, skipped slots, batch phase and rollover computed in Blood, with tests sharing the TS vectors.
- [ ] `feat(server): pyth price` — read SOL/USD from Pyth and stream it; the simulated orders follow it.
- [ ] `chore(server): dockerfile + render` — build and run on Render's free web service; `/health` for wake-up pings.
- [ ] `feat(feed): follow the detected leader span` — switch the batch schedule when `detectLeaderSpan` reads a new span (SIMD-0497).
- [x] `feat(scripts): orca test markets` — `scripts/orca-pools.mjs`: test tokens, one Orca splash pool per pair at Pyth's price, full-range liquidity; `orca-swap.mjs`. Proven on a local validator cloning Orca from devnet.
- [x] `feat(app): pairs and their Orca pools` — SOL, BTC, ETH tabs from `public/data/pools.<cluster>.json`; venue card per pair.
- [x] `feat(app): real prices, devnet or mainnet` — each pair's price from its Orca pool; Devnet/Mainnet switch (`scripts/mainnet-pools.mjs` writes Orca's SOL, cbBTC, whETH pools); mainnet charts from the pool's real hourly history (GeckoTerminal); replay at the chain's own pace. 24 mainnet pairs in a searchable picker; only the pair on screen is polled. Tokens under $5 need finer price units than cents before they can join.
- [x] `chore(data): make the devnet pools` — fund `~/.config/twopeek/devnet-pools.json` (faucet.solana.com) and run the script on devnet.
- [ ] `feat(feed): live mode` — the site prefers the server's SSE stream, falls back to replay, then offline; switches without a jump.
- [ ] `feat(ui): skipped slots and orphan rule` — skipped slots hatched; if surviving slots cover < 2 leader turns, show "rolls to next batch".

## M3 · Wallet (Jan 6–7)

- [x] `feat(wallet): wallet-standard connect` — any Wallet Standard wallet, no adapter; the form shows `7xKq…9fP2`.
- [x] `feat(wallet): approve once` — replaces deposits: one signature approves the test tokens and sets the browser's trading key; a faucet pop-up gives test tokens to a wallet without them.

## M4 · Research data in the app (Jan 8)

- [ ] `feat(data): replay dataset` — per-case numbers from the paper's public artifact (SolMEV release v2.1.5-tdsc) → compact JSON in `public/data/`; credited, as background.

## M5 · On-chain program (Jan 8–13)

- [x] `feat(program): anchor workspace` — `program/twopeek/`, config account with `leader_span`, `per_leader` (k = 1..leader_span), `reveal_len`.
- [x] `feat(program): deposit/withdraw` — per-user vault balances.
- [x] `feat(program): commit` — store `hash(side, size, limit, salt)`, target batch, bond; reject if the window spans < 2 turns.
- [x] `feat(program): reveal` — verify hash, add to batch price buckets; reveal window also spans two turns.
- [x] `feat(program): settle` — `SlotHashes` check that surviving slots span ≥ 2 turns, else roll forward; clearing price from buckets; forfeit unrevealed bonds.
- [x] `feat(program): route the leftover through Orca` — a second, permissionless step after settle (`route_leftover`, 40 slots): CPI-swaps only the batch's unmatched part through the pair's Whirlpool, at one Orca price within every limit. Not on devnet until the redeploy.
- [x] `feat(program): claim` — users pull fills.
- [x] `feat(program): carry and expiry` — sealed orders in a rolled batch move to the next one; a batch nobody settles within 150 slots gives everything back.
- [x] `test: shared clearing-price vectors` — `tests/vectors/clearing.json`; Vitest and the Anchor tests both check it, so the receipt can never disagree with the chain.
- [ ] `feat(relayer): auto-reveal` — small TS script that reveals for users who opted in.
- [x] `feat(web): send real txs` — seal/reveal/settle/route/claim from the UI on devnet, signed ahead and sent the slot each window opens (`scripts/trade-e2e.mjs` checks it with a test wallet).
- [x] `test(program): bankrun tests` — happy path, no-reveal bond loss, single-leader rollover. (LiteSVM, in `program/programs/twopeek/tests/`; Orca's real program on a snapshot of the devnet pool; a full 32-order settle is 44k CU.)
- [x] `test(program): end to end on real slots` — `scripts/program-e2e.mjs` on the v3 build, locally via `scripts/local-validator.sh`; devnet after the redeploy.
- [x] `chore(program): deploy to devnet` — program id 7Vr7…xgvhA (SBPF v3); one market per pair on the test tokens (`scripts/program-markets.mjs`, `public/data/program.devnet.json`).

## M6 · Ship (Jan 14–16)

- [ ] `chore: deploy` — Vercel, with `HELIUS_API_KEY` and `FAUCET_SECRET` set; devnet program id in config.
- [ ] `docs: readme + demo script` — how it works in 5 lines, limits stated honestly.
- [ ] Demo video (2–3 min) and pitch deck numbers checked against the researcher's final run.

## Cut list if behind (in this order)

M5 claim/relayer → M3 deposit UI → M2 orphan visual → M2 live mode (keep replay) → M4 (keep static numbers) → 3D hero (keep the 2D settle moment). Never cut the rest of M1.

## Open questions

- Reveal windows across two turns add latency (~0.8 s to close at 200 ms slots). Show it honestly in the UI. The mock feed still paces at 400 ms a slot.
- Ask the researcher: could SolMEV replay sealed, two-leader batches? That would be TwoPeek's own number. Also the 4- vs 2-slot leader window replay.
