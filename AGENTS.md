# AGENTS.md — TwoPeek

TwoPeek is a sealed, cross-leader batch auction on Solana. Orders go in as hashes (commit), open only after the batch closes (reveal), and every order in a batch fills at one clearing price (settle). Each batch's commit window spans **two leader turns**, so no single leader sees or controls a whole batch. Entry for the Solana Winter Challenge (Superteam VN). Research base: SolMEV (github.com/TanVi3001/SolanaMEV).

Read `PLAN.md` for what to build next, `PRODUCT.md` for who it is for, and `DESIGN.md` (once written) for how it must look.

## Stack

- **Web app: Next.js (App Router) + TypeScript (strict) + React.** Static export (`output: 'export'`), so `out/` can be hosted anywhere.
- **Styling:** Tailwind CSS; brand tokens live as CSS variables in `app/globals.css`. Fonts via `next/font`: Space Grotesk (display), Inter (body), JetBrains Mono (numbers, addresses).
- **Motion:** Motion (`motion/react`) for UI; React Three Fiber + drei for the 3D hero. Every animation has a reduced-motion path (`prefers-reduced-motion`).
- **Chain:** `@solana/web3.js` for RPC and websockets; Wallet Standard via `@solana/wallet-adapter-react`. Devnet only for now.
- **On-chain program: Anchor (Rust)**, later (PLAN.md M5).
- **Tests:** Vitest for logic, Playwright for screenshots and e2e.

## Architecture rules

- `app/` = routes and layouts only. `components/` = UI. `lib/` = pure logic and data (`batch.ts`, `clearing.ts`, `feed/`), with `*.test.ts` beside each file.
- Logic in `lib/` is pure TypeScript with no React or browser imports, so it is testable and can be checked against the program's vectors.
- Chain-derived state flows: RPC / mock → `lib/feed` store → React via `useSyncExternalStore`. Components never call RPC directly.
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
- The cross-slot 93.4% figure is dropped (fails chance controls). The sealed 3.61 SOL figure is provisional until the researcher's rerun; label it so.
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
