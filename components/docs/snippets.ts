/** The code samples on the docs page, exactly as they are copied. */
export const HASH_CODE = `const order = "buy|1.5|142.00"; // side, SOL, limit in USDC

// A secret only you hold. Keep it to open the order.
const hex = (bytes) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const salt = hex(crypto.getRandomValues(new Uint8Array(16)));

// The only part anyone sees while the batch is open.
const text = new TextEncoder().encode(\`\${order}|\${salt}\`);
const digest = await crypto.subtle.digest("SHA-256", text);
const hash = hex(new Uint8Array(digest));`;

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
