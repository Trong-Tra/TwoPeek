// Writes public/data/pools.mainnet.json: real Orca pools on mainnet that /app
// reads its prices from when switched to mainnet. Read-only: it signs nothing.
//
//   node scripts/mainnet-pools.mjs          # COUNT=24 by default
//
// Which pools: Orca's deepest pool against USDC for each base token, from
// api.orca.so, keeping only tokens /app can price (at least $5, since prices
// are whole cents), that trade (24h volume), with real depth, and not a
// stablecoin. SOL, BTC and ETH come first so devnet and mainnet share them.
// Each pool's mints are then read from the pool account and each mint's
// decimals from the mint, so the file matches the chain.
import { writeFileSync } from "node:fs";

const RPC = process.env.RPC ?? "https://solana-rpc.publicnode.com";
const OUT = process.env.OUT ?? "public/data/pools.mainnet.json";
const WHIRLPOOL = "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const COUNT = Number(process.env.COUNT ?? 24);
const MIN_PRICE = 5;
const MIN_TVL = 50_000;
const MIN_VOLUME = 1_000;
/** The pairs devnet has too; named alike on both networks. */
const FIRST = {
  So11111111111111111111111111111111111111112: "SOL/USDC",
  cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij: "BTC/USDC",
  "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs": "ETH/USDC",
};

/** Every Orca pool, deepest first, from Orca's public API. */
async function orcaPools(pages = 12) {
  const out = [];
  let after = null;
  for (let i = 0; i < pages; i++) {
    const url = `https://api.orca.so/v2/solana/pools?sortBy=tvl&sortDirection=desc&size=50${after ? `&after=${after}` : ""}`;
    const body = await (await fetch(url)).json();
    out.push(...body.data);
    after = body.meta?.cursor?.next;
    if (!after) break;
  }
  return out;
}

/** The deepest USDC pool per base token that passes the rules above. */
function pick(pools) {
  const seen = new Set();
  const names = new Set();
  const out = [];
  for (const p of pools) {
    const aIsUsdc = p.tokenA.address === USDC;
    if (!aIsUsdc && p.tokenB.address !== USDC) continue;
    const base = aIsUsdc ? p.tokenB : p.tokenA;
    if (seen.has(base.address)) continue;
    seen.add(base.address);
    const price = aIsUsdc ? 1 / Number(p.price) : Number(p.price);
    const tvl = Number(p.tvlUsdc ?? 0);
    const volume = Number(p.stats?.["24h"]?.volume ?? 0);
    // Plain names only: look-alike symbols with hidden characters are out.
    if (!/^[A-Za-z0-9.$]+$/.test(base.symbol) || names.has(base.symbol)) continue;
    if (!(price >= MIN_PRICE) || tvl < MIN_TVL || volume < MIN_VOLUME) continue;
    names.add(base.symbol);
    out.push({ pair: FIRST[base.address] ?? `${base.symbol}/USDC`, pool: p.address, base: base.symbol, name: base.name, tvl: Math.round(tvl), first: base.address in FIRST });
  }
  return [...out.filter((x) => x.first), ...out.filter((x) => !x.first)].slice(0, COUNT);
}

const POOLS = pick(await orcaPools());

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
    name: p.name,
    tvl: p.tvl,
    base: { symbol: p.base, mint: baseMint, decimals: await decimals(baseMint) },
    quote: { symbol: "USDC", mint: USDC, decimals: await decimals(USDC) },
    baseIsA,
  });
  console.log(`${p.pair}: ${p.base} ${baseMint} (base is ${baseIsA ? "A" : "B"})`);
}

const asOf = new Date().toISOString().slice(0, 10);
writeFileSync(OUT, JSON.stringify({ cluster: "mainnet", program: WHIRLPOOL, asOf, markets }, null, 2) + "\n");
console.log(`wrote ${OUT}`);
