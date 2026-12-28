// Read-only Solana RPC calls for the replay feed. No keys, nothing signed.
import { buildWindow, type SlotWindow } from "./window";

// Browser default: devnet. Solana's public mainnet endpoint answers 403 to any
// request carrying a browser Origin; mainnet comes via the feed server instead.
export const DEFAULT_RPC = "https://api.devnet.solana.com";

/** Short cluster name for labels. */
export function clusterOf(url: string): string {
  if (url.includes("devnet")) return "devnet";
  if (url.includes("testnet")) return "testnet";
  if (url.includes("mainnet")) return "mainnet";
  return "custom rpc";
}

async function call<T>(url: string, method: string, params: unknown[], signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal,
  });
  if (!res.ok) throw new Error(`${method}: HTTP ${res.status}`);
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result as T;
}

/** The newest confirmed slot. */
export async function latestSlot(url: string, signal?: AbortSignal): Promise<bigint> {
  return BigInt(await call<number>(url, "getSlot", [{ commitment: "confirmed" }], signal));
}

/** Real slots [start, start + n): leaders, skips, and block times at both ends. */
export async function fetchWindow(url: string, start: bigint, n: number, signal?: AbortSignal): Promise<SlotWindow> {
  const end = start + BigInt(n - 1);
  const [leaders, blocks] = await Promise.all([
    call<string[]>(url, "getSlotLeaders", [Number(start), n], signal),
    call<number[]>(url, "getBlocks", [Number(start), Number(end), { commitment: "confirmed" }], signal),
  ]);
  const slots = buildWindow(start, leaders, blocks);
  const first = slots.find((s) => !s.skipped);
  const last = [...slots].reverse().find((s) => !s.skipped);
  const time = async (s: bigint | undefined) => {
    if (s === undefined) return null;
    const t = await call<number | null>(url, "getBlockTime", [Number(s)], signal).catch(() => null);
    return t === null ? null : t * 1000;
  };
  const [startTime, endTime] = await Promise.all([time(first?.slot), time(last?.slot)]);
  return { slots, startTime, endTime };
}

/** An account's raw data, or null if it doesn't exist. */
export async function fetchAccount(url: string, address: string, signal?: AbortSignal): Promise<Uint8Array | null> {
  const r = await call<{ value: { data: [string, string] } | null }>(url, "getAccountInfo", [address, { encoding: "base64", commitment: "confirmed" }], signal);
  if (!r.value) return null;
  return Uint8Array.from(atob(r.value.data[0]), (c) => c.charCodeAt(0));
}

/** When an account was last written by a successful transaction, in ms; null if never (in the newest 20). */
export async function lastActivity(url: string, address: string, signal?: AbortSignal): Promise<number | null> {
  const sigs = await call<{ blockTime: number | null; err: unknown }[]>(url, "getSignaturesForAddress", [address, { limit: 20 }], signal);
  const t = sigs.find((s) => s.err === null && s.blockTime !== null)?.blockTime;
  return t ? t * 1000 : null;
}
