# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary (confirmed): hackathon judges of the Solana Winter Challenge (Superteam VN) and viewers of a 2–3 minute demo video. They know Solana and have heard of MEV, but they have seconds, not minutes, to understand what is different here. They watch a screen recording or click around a live page running on mock data.

Secondary (later milestones): Solana traders placing sealed orders on devnet.

## Product Purpose

TwoPeek is a sealed, cross-leader batch auction on Solana. Orders go in as hashes (commit), open only after the batch closes (reveal), and every order in a batch fills at one clearing price (settle). Success for this phase: a judge watching 60 seconds of the live Trade screen understands that no single leader sees a whole batch, and says "wait, what is that".

## Positioning

Each batch's commit window spans two leader turns, so no single block leader sees or controls a whole batch. Other sealed or batch designs on Solana (SUPA, URANI, Fair Swap, Stormbreaker) are described only by design differences, never as broken or vulnerable.

## Operating Context

- Demo runs in a desktop browser at 1440×900 and must also hold at 390×844.
- `/app` shows real slots and real Orca pool prices on devnet or mainnet. On devnet you trade for real with free test tokens; other people's orders are simulated, and so are orders on mainnet. `?feed=mock` keeps a demo running with no network, so it never depends on devnet being up.
- Solana slots are ~200 ms since SIMD-0525 (Oct 2026); a leader turn is `LEADER_SPAN` slots (4 today, SIMD-0497 may make it 2). With the default batch, orders close after ~0.8 s and it settles after ~1.2 s; shown honestly.

## Capabilities and Constraints

- Web app: Next.js (App Router) + TypeScript + React, Tailwind, Motion for UI motion, React Three Fiber for 3D. Static export. Chain I/O with @solana/web3.js and Wallet Standard.
- Full browser graphics are available (WebGL/3D, SVG, canvas). Reduced motion must have a calm path.
- Logic to build: batch geometry (slot → batch, leader turn, phase, two-turn check) and uniform-price clearing.
- Terminology: commit / seal, reveal, settle, batch, leader turn, clearing price, bond.

## Brand Commitments

- Name: TwoPeek. Mark: a keyhole split into two halves (left `#1F63C7`, right `#0B6F80`), `assets/logo/TwoPeek-logo-light.svg`. Dark logo and brand tokens not yet supplied.
- Fonts already wired: Space Grotesk (display), Inter (text), JetBrains Mono (numbers).
- Voice: never "bulletproof", "zero MEV", "fully private", "unbreakable". Never claim what the code doesn't do.

## Evidence on Hand

- Our own MEV research, unpublished. Use it as background, in the team's voice ("we found"); the site names no paper, repo, link or authors: 1,364 chance-controlled sandwiches (57.3% in one Jito bundle); in a replay of 1,265 SOL cases, 400 ms one-price batches kept 38.7% of losses away, random order and 8 proposers fell to ~32% and ~31% under spam; a proof that one price per batch zeroes intra-batch sandwich profit. None of it measures TwoPeek. The 93.4% and 3.61 SOL figures are retired.
- No testimonials, users, volumes or partners exist; do not invent any. Demo order flow is synthetic and must read as such.

## Product Principles

1. The mechanism is the hero: show two leaders each seeing half, don't explain it in paragraphs.
2. Honest numbers: every figure on screen comes from the model or is labelled mock / provisional.
3. Motion carries meaning: each movement corresponds to a protocol event (commit, turn change, reveal, settle).
4. Works offline on mock data, identically to live.

## Accessibility & Inclusion

Honour `prefers-reduced-motion` (the host passes `reduced` to the surface). Text and controls stay keyboard reachable through the host's accessibility layer.
