/** What changed, newest first. Shown on the docs page; add to the top. */
export const UPDATES: { date: string; items: string[] }[] = [
  {
    date: "Dec 26, 2026",
    items: [
      "New look for the landing page, the swap screen and these docs.",
      "SOL, BTC and ETH pairs on the swap screen, each with its own Pyth price and Orca pool, once our devnet pools are open.",
    ],
  },
  {
    date: "Dec 25, 2026",
    items: [
      "Orca test markets: a script opens SOL, BTC and ETH pools on Orca at Pyth's price. Tested on a local copy of devnet.",
      "The swap screen reads a live Orca pool on devnet: where a batch's leftover will go.",
      "The leader span is read from the real schedule; batch rules are tested with 2-slot leaders.",
      "First Blood feed server step: one route, measured.",
    ],
  },
  {
    date: "Dec 24, 2026",
    items: ["Rebuilt on Next.js.", "Batch model and clearing price, with tests.", "Real devnet slots replayed in the browser."],
  },
];
