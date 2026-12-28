// What people ask first. The landing page and the docs both read this list.

/** A Solana slot's target length: 200 ms since SIMD-0525 (epoch 1053, October 2026). Real slots vary. */
export const SLOT_MS = 200;

/** How long this many slots last. */
export const secs = (slots: number) => `${((slots * SLOT_MS) / 1000).toFixed(1)}\u00a0s`;

/** A question's place on the docs page: its words, joined by dashes. */
export const questionId = (question: string) => question.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const QUESTIONS: [string, string][] = [
  ["Can I trade on it today?", "Not yet. The on-chain program is on devnet; wallets and sending orders from the app come next."],
  [
    "Does it stop every kind of MEV?",
    "No. It hides what’s in an open batch and gives every fill one price, which takes away the room a sandwich needs. A leader can still drop blocks. If too many go missing, the batch rolls over into the next one and nobody loses a bond.",
  ],
  [
    "What if one validator leads twice in a row?",
    "Then it has both halves of the batch. The program counts leader turns, not identities, so it can’t tell.",
  ],
  [
    "How much slower is it than a normal swap?",
    `Orders close about ${secs(4)} after the batch opens, and it settles after about ${secs(6)}, or later if it rolls over.`,
  ],
  [
    "What if my order is never opened?",
    "It doesn’t fill, and it loses its bond. That stops people from sealing orders they won’t stand behind.",
  ],
  [
    "Can a leader leave my order out?",
    "Yes. It can’t read a sealed order, but it can ignore one. By default both slots for opening orders belong to the second leader. The plan is to spread them across two turns.",
  ],
];
