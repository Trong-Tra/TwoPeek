// The pairs /app trades. Each pair's price comes from its Orca pool, the pool
// its batch leftover routes to. The list comes from
// public/data/pools.<network>.json: TwoPeek's test pools on devnet
// (scripts/orca-pools.mjs) and Orca's own pools on mainnet
// (scripts/mainnet-pools.mjs). Without a file, SOL/USDC on Orca's public
// devnet pool stands in.
import { DEVNET_SOL_USDC_POOL, DEVUSDC_MINT, WSOL_MINT } from "./orca";
import { SOL_USD_FEED } from "./pyth";

export type Token = { symbol: string; mint: string; decimals: number };
export type MarketDef = {
  /** "SOL/USDC". */
  pair: string;
  /** "SOL": what the UI calls the base. */
  base: string;
  pool: string;
  /** A Pyth price account, where the pools file names one. */
  pyth?: string;
  baseToken: Token;
  quoteToken: Token;
  baseIsA: boolean;
  /** True for TwoPeek's own test pools (devnet), false for anyone else's. */
  ours: boolean;
};

export type PoolsFile = {
  cluster: string;
  markets: {
    pair: string;
    pool: string;
    pyth?: string;
    base: Token;
    quote: Token;
    baseIsA: boolean;
  }[];
};

export const FALLBACK: MarketDef[] = [
  {
    pair: "SOL/USDC",
    base: "SOL",
    pool: DEVNET_SOL_USDC_POOL,
    pyth: SOL_USD_FEED,
    baseToken: { symbol: "SOL", mint: WSOL_MINT, decimals: 9 },
    quoteToken: { symbol: "devUSDC", mint: DEVUSDC_MINT, decimals: 6 },
    baseIsA: true,
    ours: false,
  },
];

/** Market definitions from a pools file; the fallback if it has none. */
export function marketsFrom(file: PoolsFile | null): MarketDef[] {
  if (!file?.markets?.length) return FALLBACK;
  return file.markets.map((m) => ({
    pair: m.pair,
    base: m.pair.split("/")[0],
    pool: m.pool,
    pyth: m.pyth,
    baseToken: m.base,
    quoteToken: m.quote,
    baseIsA: m.baseIsA,
    ours: file.cluster !== "mainnet",
  }));
}
