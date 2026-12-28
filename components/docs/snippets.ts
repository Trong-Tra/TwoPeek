/** The code samples on the docs page, exactly as they are copied. */
export const HASH_CODE = `import { orderHash } from "@/lib/seal";

// A secret only you hold: 32 random bytes. Keep it to open the order.
const salt = crypto.getRandomValues(new Uint8Array(32));

// sha256(owner ‖ market ‖ side ‖ size ‖ limit ‖ salt), byte for byte
// what the program checks when the order opens.
const hash = await orderHash(
  owner,     // your wallet's 32 key bytes
  market,    // the pair's market account
  "buy",
  150n,      // size in lots of 0.01 SOL: 1.5 SOL
  1_420_000n, // limit in USDC base units per lot: 142.00 per SOL
  salt,
);`;

export const BATCH_CODE = `import { batchById, settleOutcome } from "@/lib/batch";

const schedule = { leaderSpan: 4, perLeader: 2, revealLen: 2 };
const batch = batchById(schedule, 1n);
// { id: 1n, commitStart: 2n, commitEnd: 6n, revealEnd: 8n }

// Slots 2 and 3, the first leader's, went missing.
settleOutcome(schedule, batch, (slot) => slot > 3n).result;
// "rolls"`;

export const CLEAR_CODE = `import { clear } from "@/lib/clearing";

clear([
  { side: "buy", size: 1000n, limit: 14205n },
  { side: "buy", size: 500n, limit: 14200n },
  { side: "sell", size: 800n, limit: 14198n },
  { side: "sell", size: 400n, limit: 14203n },
]);
// { price: 14203n, volume: 1000n, fills: [1000n, 0n, 667n, 333n] }`;

export const RUN_CODE = `npm install
npm run dev # http://localhost:3000/docs`;

export const PROGRAM_ID = "7Vr7KkVocxv8FWqLYSkr5HB8JDrdmmUNLFQKrZuxgvhA";

export const EVENT_CODE = `event: slot
data: {
  "slot": 9001, "parent": 9000, "root": 8969,
  "turn": 2250, "leader": "7xKq…9fP2", "skipped": [],
  "schedule": { "leaderSpan": 4, "perLeader": 2, "revealLen": 2 },
  "target": {
    "id": 2251, "commitStart": 9002, "commitEnd": 9006, "revealEnd": 9008,
    "leaders": ["7xKq…9fP2", "3mWz…Lq8c"], "phase": "commit"
  },
  "ended": [
    { "id": 2249, "commitStart": 8994, "commitEnd": 8998, "revealEnd": 9000,
      "turns": 2, "result": "settles" }
  ]
}`;
