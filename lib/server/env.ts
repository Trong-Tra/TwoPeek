// Server-only settings, from Vercel's environment (or .env.local in
// development). Never NEXT_PUBLIC: none of this reaches a browser.
import "server-only";

/** Helius devnet, with the key from HELIUS_API_KEY. */
export function devnetRpcUrl(): string | null {
  const k = process.env.HELIUS_API_KEY ?? process.env["HELIUS-API-KEY"];
  return k ? `https://devnet.helius-rpc.com/?api-key=${k}` : null;
}

/** The faucet's 64-byte key, as the JSON array solana-keygen writes, from FAUCET_SECRET. */
export function faucetSecret(): Uint8Array | null {
  const s = process.env.FAUCET_SECRET;
  if (!s) return null;
  const a = JSON.parse(s) as number[];
  return a.length === 64 ? new Uint8Array(a) : null;
}
