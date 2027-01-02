// JSON-RPC through the server, so the providers' keys stay here. Devnet goes
// to Helius for the trading app; mainnet (`?net=mainnet`) to FluxRPC, for
// the slots, leaders and pool prices /app reads. Only the methods each needs,
// so a key can't be borrowed for anything else: mainnet is read-only.
import { devnetRpcUrl, mainnetRpcUrl } from "@/lib/server/env";

const DEVNET = new Set([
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
const MAINNET = new Set(["getAccountInfo", "getMultipleAccounts", "getSlot", "getBlocks", "getSlotLeaders", "getBlockTime"]);
const MAX_BODY = 64 * 1024;

type Call = { method?: unknown };

/** Which provider answered, never its URL: the URL holds the key. */
const upstream = (url: string) => (url.includes("fluxrpc") ? "fluxrpc" : url.includes("helius") ? "helius" : "publicnode");

export async function POST(req: Request) {
  const mainnet = new URL(req.url).searchParams.get("net") === "mainnet";
  const allowed = mainnet ? MAINNET : DEVNET;
  const url = mainnet ? mainnetRpcUrl() : devnetRpcUrl();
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
  if (!calls.length || calls.length > 20 || !calls.every((c) => typeof c.method === "string" && allowed.has(c.method))) {
    return Response.json({ error: "method not allowed" }, { status: 403 });
  }
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: text });
  return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Upstream": upstream(url) } });
}
