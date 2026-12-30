/** What changed, newest first. Shown on the docs page; add to the top. */
export const UPDATES: { date: string; items: string[] }[] = [
  {
    date: "Dec 31, 2026",
    items: [
      "Trading is open on devnet. Connect a wallet, take free test tokens in the same pop-up, approve once, and seal real orders: they fill in their batch, or through our Orca test pools when nobody matches them.",
      "Approve once: your tokens stay in your wallet until an order opens, and a key kept in your browser seals and opens your orders without asking again. There are no deposits.",
      "Devnet batches now take orders for 4 slots, 2 from each leader, and open them over the next 6.",
      "The swap form quotes Orca’s all-in price, fee and price impact included, worked out the way the program does, and you pick a tolerance instead of a limit.",
      "At the Orca step the program now leaves out only the orders Orca can’t serve within their worst price, and routes the rest.",
    ],
  },
  {
    date: "Dec 28, 2026",
    items: [
      "These docs are now separate pages, grouped down the left, with next and previous at the foot of each.",
      "New page: why we built TwoPeek, from our own MEV research. Its numbers are about Solana and other ordering rules; TwoPeek itself hasn't been measured yet.",
      "Times now count Solana's 200 ms slots (SIMD-0525, October 2026): with the default batch, orders close after 0.8 s.",
      "The swap screen reads real prices from each pair's Orca pool, on devnet (our test pools) or mainnet (Orca's SOL, cbBTC and whETH pools against USDC), with a switch between them. On mainnet the chart starts from the pool's real hourly history. Slots are real on both; other people's orders are still simulated.",
      "Mainnet now offers 24 pairs, picked from a searchable list: Orca's deepest USDC pool for each token that trades, from SOL, BTC and ETH to ZEC, HYPE, JitoSOL and tokenized stocks.",
    ],
  },
  {
    date: "Dec 27, 2026",
    items: [
      "The program can send the part of a batch nobody inside it could fill to the pair's Orca pool, as a second step after settle. Every order in that step gets the same Orca price, never past its limit, and matched orders keep the batch price. Tested with Orca's real program on a local chain; not on devnet yet.",
      "A full batch of 32 orders settles in about 44,000 compute units, well under Solana's default limit.",
      "One batch end to end on real slot timing: seal, reveal, settle, the Orca step and claim, with every balance checked. Run on a local chain with our devnet pools copied in.",
      "The Blood feed server follows Solana's slots over a websocket and streams each one to the browser, with its leader, skipped slots, the open batch and whether each finished batch settles or rolls. Its batch rules are checked against the site's own. Not hosted yet.",
    ],
  },
  {
    date: "Dec 26, 2026",
    items: [
      "New look for the landing page, the swap screen and these docs.",
      "The on-chain program: vaults only you can withdraw from, sealed commits across two leaders, reveal, one-price settle, claim, and rolled batches carried on. Tested on a local chain.",
      "The program is on devnet (7Vr7KkVocxv8FWqLYSkr5HB8JDrdmmUNLFQKrZuxgvhA), with a market for each of SOL, BTC and ETH against test USDC, and an Orca pool per pair opened at Pyth's price. The app doesn't send orders to it yet.",
      "If nobody settles a batch within 150 slots, everything in it goes back, bonds included.",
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
