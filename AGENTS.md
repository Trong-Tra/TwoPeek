# AGENTS.md — TwoPeek

TwoPeek is a sealed, cross-leader batch auction on Solana. Orders go in as hashes (commit), open only after the batch closes (reveal), and every order in a batch fills at one clearing price (settle). Each batch's commit window spans **two leader turns**, so no single leader sees or controls a whole batch. Entry for the Solana Winter Challenge (Superteam VN). Research base: SolMEV (github.com/TanVi3001/SolanaMEV).

Read `PLAN.md` for what to build next, `PRODUCT.md` for who it is for, and `DESIGN.md` for how it must look.

## Stack

- **Web app: Next.js (App Router) + TypeScript (strict) + React.** Hosted on Vercel: static pages plus two server routes, `/api/rpc` (JSON-RPC with the keys kept on the server: devnet through Helius, `?net=mainnet` read-only through FluxRPC; a fixed list of methods each) and `/api/faucet` (test tokens). Their keys are Vercel env vars, never `NEXT_PUBLIC`: `HELIUS_API_KEY`, `FLUX_API_KEY`, `FAUCET_SECRET`.
- **Styling:** Tailwind CSS; brand tokens live as CSS variables in `app/globals.css`. Fonts via `next/font`: Host Grotesk (landing page and `/app`), JetBrains Mono (hashes, addresses).
- **Motion:** Motion (`motion/react`) for UI; React Three Fiber + drei for the 3D scenes (hero, one batch and the closing only). Every animation has a reduced-motion path (`prefers-reduced-motion`).
- **Chain:** `@solana/kit` for RPC and transactions; wallets through the Wallet Standard (`@wallet-standard/app`), no adapter. Trading is devnet only for now: the wallet approves once, and a key kept in the browser seals and opens orders (`lib/trade`, `components/app/useTrade.ts`).
- **Feed server: Blood** (blood-lang.org), pinned to **v0.0.30**, in `server/`. A small native binary that subscribes to Solana RPC, computes batch state and streams it to the site (SSE). Deployed from a Dockerfile to Render's free tier. Chosen on purpose: we are early adopters of Blood and report what we find upstream.
- **On-chain program: Anchor (Rust)**, later (PLAN.md M5).
- **Tests:** Vitest for logic, Playwright for screenshots and e2e.

## Blood rules (pre-alpha language; read before writing any `.blood`)

- Load the Blood skill from `.claude/skills/blood/SKILL.md` (copied from the Blood repo at tag v0.0.30, `skills/blood/`). Follow its "Write this / Not" table: `pub`/`priv` on every item, `let x: T = ..` then reassign (no `let mut`), `"$x ${expr}"`, `.Some(x)`/`.None`, `fn f() -> T needs {..} fails {..}`, `//` comments only.
- Look things up, don't guess: `blood guide <topic>`, `blood show --docs SYM`, `blood map --sig 'std.*'`.
- Blood's crypto and TLS are unaudited pre-alpha (its own docs say so). The server is read-only and holds no keys; keep it that way unless the user decides otherwise.
- **Blood is a deliberate choice, not a risk to engineer around.** No fallback to another server stack, no papering over odd behaviour.
- **When Blood behaves unexpectedly, stop and ask the user.** Compiler crash, unexplained diagnostic, wrong result, runtime trap, TLS/socket failure, or a big gap between expected and measured performance. Report in chat: what you ran, what you expected (with the doc line), what happened (exact output), the smallest reproducing `.blood` snippet, and whether it looks like a Blood bug or our misuse. Then wait; the user decides whether to file it upstream (github.com/anomalyco/blood). Log every case in `docs/blood-notes.md` with its outcome so it is never asked twice.

## Architecture rules

- `app/` = routes and layouts only. `components/` = UI. `lib/` = pure logic and data (`batch.ts`, `clearing.ts`, `feed/`), with `*.test.ts` beside each file.
- Logic in `lib/` is pure TypeScript with no React or browser imports, so it is testable and can be checked against the program's vectors.
- `server/` = Blood package for the feed server, with `*_tests.blood` beside its logic files and a `Dockerfile`.
- `/app` reads **real chain data by default**: slots from public RPC, and each pair's price from its Orca pool, on devnet or mainnet (the switch, or `?net=`; mainnet reads go through `/api/rpc` to FluxRPC, PublicNode if `FLUX_API_KEY` is unset, since Solana's own endpoint refuses browsers). `?feed=mock` or `NEXT_PUBLIC_FEED=mock` runs on `lib/feed/mock.ts` for a demo with no network. Keep both sources behind the same interface.
- Chain-derived state flows: feed source → `lib/feed` store → React via `useSyncExternalStore`. Components never call RPC directly. Sources, best first: **live** (Blood server), **replay** (the last minutes of real slots fetched from public RPC and played back at slot speed), **offline** (a bundled snapshot of real data). The UI labels real sources; mock data gets no label, and is never called real or live.
- Slots, leaders, skips and pool prices are real data. On devnet your own orders are real transactions on test tokens; other traders' orders in the batch panel stay simulated. Mainnet orders are simulated, and the page says so.
- `LEADER_SPAN` (4 today; SIMD-0497 may make it 2) and batch length are values, never hardcoded in logic.
- Use `bigint` for slots and token amounts in base units; never floats for money.
- Client components (`'use client'`) only where state, effects or the 3D canvas need them.
- Never claim things the code doesn't do. Copy follows DESIGN.md "Voice".

## Commit discipline (mandatory)

- **One logical change per commit.** Commit as soon as a step builds and its check passes. Never batch a day of work into one commit; never `git add -A` a pile of unrelated files.
- Typical size: 1–5 files, under ~200 changed lines (lockfiles and generated scaffolds excepted). If a PLAN.md task is bigger, split it.
- Conventional messages: `feat(ui): …`, `feat(feed): …`, `fix(…): …`, `chore: …`, `docs: …`, `test: …`. Imperative, ≤72 chars, a body line when the why isn't obvious.
- Before each commit: `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` when routes or config change; a screenshot for visual changes.
- Tick the task in PLAN.md in the same commit that finishes it.
- Never commit `.next/`, `out/`, `node_modules/`, keypairs, `.env*`, RPC keys.

## Checking your work

- Logic: `npm test` (Vitest).
- Visual: `node scripts/shot.mjs <url> <out.png> [w h waitMs]` (Playwright + Chrome) at 1440×900 and 390×844; look at the PNG before saying a screen is done. Compare against DESIGN.md. Check the 3D hero with WebGL on and with reduced motion.

## Don'ts

- No "bulletproof", "zero MEV", "fully private", "unbreakable".
- Never call competitors (SUPA, URANI, Fair Swap, Stormbreaker) broken or vulnerable; describe design differences only.
- Research numbers come only from our own MEV research. Write it in the team's voice ("we found"); the research is unpublished, so the site names no paper, repo, link or authors, and gives only round figures ("well over a thousand", "about a third"), no tables or exact numbers. They are background on Solana and on other ordering rules, never TwoPeek's own result: TwoPeek hasn't been measured. The 93.4% and 3.61 SOL figures are retired.
- No secrets in the repo; devnet only until the program is audited by us end to end.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
