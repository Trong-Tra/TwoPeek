// Writes public/data/pools.mainnet.json: real Orca pools on mainnet that /app
// reads its prices from when switched to mainnet. Read-only: it signs nothing.
// Each pool's mints come from the pool account itself and each mint's decimals
// from the mint, so the file matches the chain, not what was typed here.
//
//   node scripts/mainnet-pools.mjs
//
// The pools: Orca's deepest USDC pool for each base, by TVL on api.orca.so
// (Dec 28, 2026). Change them here and re-run.
import { writeFileSync } from "node:fs";

const RPC = process.env.RPC ?? "https://solana-rpc.publicnode.com";
const OUT = process.env.OUT ?? "public/data/pools.mainnet.json";
const WHIRLPOOL = "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const POOLS = [
  { pair: "SOL/USDC", pool: "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE", base: "SOL" },
  { pair: "BTC/USDC", pool: "HxA6SKW5qA4o12fjVgTpXdq2YnZ5Zv1s7SB4FFomsyLM", base: "cbBTC" },
  { pair: "ETH/USDC", pool: "AU971DrPyhhrpRnmEBp5pDTWL2ny7nofb5vYBjDJkR2E", base: "whETH" },
];

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function base58(bytes) {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  let out = "";
  while (n > 0n) {
    out = ALPHABET[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (const b of bytes) {
    if (b !== 0) break;
    out = "1" + out;
  }
  return out;
}

async function account(addr) {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getAccountInfo", params: [addr, { encoding: "base64" }] }),
  });
  const v = (await res.json()).result?.value;
  if (!v) throw new Error(`no account ${addr}`);
  return { owner: v.owner, data: Buffer.from(v.data[0], "base64") };
}

const markets = [];
for (const p of POOLS) {
  const pool = await account(p.pool);
  if (pool.owner !== WHIRLPOOL) throw new Error(`${p.pair}: ${p.pool} isn't a Whirlpool`);
  const mintA = base58(pool.data.subarray(101, 133));
  const mintB = base58(pool.data.subarray(181, 213));
  if (mintA !== USDC && mintB !== USDC) throw new Error(`${p.pair}: no USDC in the pool`);
  const baseIsA = mintB === USDC;
  const baseMint = baseIsA ? mintA : mintB;
  // A mint account keeps its decimals at byte 44.
  const decimals = async (m) => (await account(m)).data[44];
  markets.push({
    pair: p.pair,
    pool: p.pool,
    base: { symbol: p.base, mint: baseMint, decimals: await decimals(baseMint) },
    quote: { symbol: "USDC", mint: USDC, decimals: await decimals(USDC) },
    baseIsA,
  });
  console.log(`${p.pair}: ${p.base} ${baseMint} (base is ${baseIsA ? "A" : "B"})`);
}

writeFileSync(OUT, JSON.stringify({ cluster: "mainnet", program: WHIRLPOOL, markets }, null, 2) + "\n");
console.log(`wrote ${OUT}`);
