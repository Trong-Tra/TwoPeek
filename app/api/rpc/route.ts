// Devnet JSON-RPC for the trading app, through Helius with the server's key.
// Only the methods trading needs, so the key can't be borrowed for anything else.
import { devnetRpcUrl } from "@/lib/server/env";

const ALLOWED = new Set([
  "getAccountInfo",
  "getBalance",
  "getLatestBlockhash",
  "getMultipleAccounts",
  "getSignatureStatuses",
  "getSlot",
  "getSlotLeaders",
  "getTransaction",
  "sendTransaction",
  "getEpochInfo",
  "getMinimumBalanceForRentExemption",
]);
const MAX_BODY = 64 * 1024;

type Call = { method?: unknown };

export async function POST(req: Request) {
  const url = devnetRpcUrl();
  if (!url) return Response.json({ error: "devnet RPC is not set up" }, { status: 503 });
  const text = await req.text();
  if (text.length > MAX_BODY) return Response.json({ error: "too large" }, { status: 413 });
  let body: Call | Call[];
  try {
    body = JSON.parse(text) as Call | Call[];
  } catch {
    return Response.json({ error: "not JSON" }, { status: 400 });
  }
  const calls = Array.isArray(body) ? body : [body];
  if (!calls.length || calls.length > 20 || !calls.every((c) => typeof c.method === "string" && ALLOWED.has(c.method))) {
    return Response.json({ error: "method not allowed" }, { status: 403 });
  }
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: text });
  return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
