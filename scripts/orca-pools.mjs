// Creates TwoPeek's devnet test markets on Orca: test tokens (tUSDC, tSOL,
// tBTC, tETH), one Orca splash pool per base/tUSDC pair seeded at Pyth's live
// price, and full-range liquidity. Safe to re-run: it skips what exists.
// Writes public/data/pools.<cluster>.json (public addresses only).
//
//   RPC=https://api.devnet.solana.com KEYPAIR=~/.config/twopeek/devnet-pools.json \
//     node scripts/orca-pools.mjs
//
// The keypair stays outside the repo. Needs the solana and spl-token CLIs.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { address, createSolanaRpc } from "@solana/kit";
import {
  createSplashPool,
  fetchSplashPool,
  openFullRangePosition,
  orderMints,
  getPayer,
  setDefaultFunder,
  setPayerFromBytes,
  setRpc,
} from "@orca-so/whirlpools";
import { WhirlpoolDeployment } from "@orca-so/whirlpools-client";

const RPC = process.env.RPC ?? "https://api.devnet.solana.com";
const KEYPAIR = (
  process.env.KEYPAIR ?? "~/.config/twopeek/devnet-pools.json"
).replace(/^~/, homedir());
const CLUSTER =
  process.env.CLUSTER ?? (RPC.includes("devnet") ? "devnet" : "local");
const DEPLOY = WhirlpoolDeployment.devnet;
const STATE = join(homedir(), ".config/twopeek", `pools-${CLUSTER}.json`);
const OUT = join(process.cwd(), "public/data", `pools.${CLUSTER}.json`);
/** USD of liquidity on each side of each pool. */
const SIDE_USD = Number(process.env.SIDE_USD ?? 50_000);

const QUOTE = { symbol: "tUSDC", decimals: 6 };
// Pyth sponsored price accounts (PriceUpdateV2, shard 0), same on devnet and mainnet.
const BASES = [
  {
    pair: "SOL",
    symbol: "tSOL",
    decimals: 9,
    pyth: "7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE",
  },
  {
    pair: "BTC",
    symbol: "tBTC",
    decimals: 8,
    pyth: "4cSM2e6rvbGQUFiJbqytoVMi5GgghSMr8LwVrT9VPSPo",
  },
  {
    pair: "ETH",
    symbol: "tETH",
    decimals: 8,
    pyth: "42amVS4KgzR9rA28tkVYqVXjq9Qa8dcZQMbH5EYFX6XC",
  },
];

const sh = (cmd, args) =>
  execFileSync(cmd, [...args, "-u", RPC], { encoding: "utf8" }).trim();
const me = execFileSync("solana-keygen", ["pubkey", KEYPAIR], {
  encoding: "utf8",
}).trim();
const state = existsSync(STATE)
  ? JSON.parse(readFileSync(STATE, "utf8"))
  : { mints: {} };
const save = () => {
  mkdirSync(dirname(STATE), { recursive: true });
  writeFileSync(STATE, JSON.stringify(state, null, 2));
};

async function rpc(method, params) {
  const r = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const j = await r.json();
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result;
}

/** Pyth PriceUpdateV2 → a float price (layout as in lib/market/pyth.ts). */
async function pythPrice(account) {
  const v = (await rpc("getAccountInfo", [account, { encoding: "base64" }]))
    .value;
  if (!v) throw new Error(`no Pyth account ${account}`);
  const d = Buffer.from(v.data[0], "base64");
  const o = 40 + (d[40] === 0 ? 2 : 1) + 32;
  return Number(d.readBigInt64LE(o)) * 10 ** d.readInt32LE(o + 16);
}

/** A test mint with supply minted to us; reused if the state file has it. */
function mint(symbol, decimals, supply) {
  if (state.mints[symbol]) return state.mints[symbol];
  const out = sh("spl-token", [
    "create-token",
    "--decimals",
    String(decimals),
    "--fee-payer",
    KEYPAIR,
    "--mint-authority",
    me,
    "--output",
    "json",
  ]);
  const m = JSON.parse(out).commandOutput.address;
  sh("spl-token", ["create-account", m, "--owner", me, "--fee-payer", KEYPAIR]);
  const ata = JSON.parse(
    sh("spl-token", [
      "address",
      "--token",
      m,
      "--owner",
      me,
      "--verbose",
      "--output",
      "json",
    ]),
  ).associatedTokenAddress;
  sh("spl-token", [
    "mint",
    m,
    String(supply),
    ata,
    "--mint-authority",
    KEYPAIR,
    "--fee-payer",
    KEYPAIR,
  ]);
  state.mints[symbol] = m;
  save();
  console.log(`minted ${supply} ${symbol} ${m}`);
  return m;
}

const units = (x, decimals) => BigInt(Math.floor(x * 10 ** decimals));

setRpc(RPC);
await setPayerFromBytes(
  new Uint8Array(JSON.parse(readFileSync(KEYPAIR, "utf8"))),
);
setDefaultFunder(getPayer());

const quoteMint = mint(QUOTE.symbol, QUOTE.decimals, 10_000_000);
const markets = [];
for (const b of BASES) {
  const price = await pythPrice(b.pyth);
  const baseMint = mint(
    b.symbol,
    b.decimals,
    Math.ceil((SIDE_USD * 40) / price),
  );
  const [a, bb] = orderMints(address(baseMint), address(quoteMint));
  const baseIsA = a === baseMint;
  // Orca prices A in B.
  const initialPrice = baseIsA ? price : 1 / price;
  let pool = await fetchSplashPool(createSolanaRpc(RPC), a, bb, DEPLOY);
  if (!pool.initialized) {
    const made = await createSplashPool(a, bb, {
      initialPrice,
      whirlpoolDeployment: DEPLOY,
    });
    const sig = await made.callback();
    console.log(
      `pool ${b.pair}/USDC at ${price.toFixed(2)}: ${made.poolAddress} (${sig})`,
    );
    pool = await fetchSplashPool(createSolanaRpc(RPC), a, bb, DEPLOY);
  } else {
    console.log(`pool ${b.pair}/USDC exists: ${pool.address}`);
  }
  // A re-run after a timed-out send can find the pool made but empty.
  if (!pool.liquidity) {
    const baseAmt = units(SIDE_USD / price, b.decimals);
    const quoteAmt = units(SIDE_USD, QUOTE.decimals);
    const pos = await openFullRangePosition(
      pool.address,
      {
        tokenMaxA: baseIsA ? baseAmt : quoteAmt,
        tokenMaxB: baseIsA ? quoteAmt : baseAmt,
      },
      { whirlpoolDeployment: DEPLOY, slippageToleranceBps: 300 },
    );
    console.log(`liquidity ${b.pair}: ${await pos.callback()}`);
  } else {
    console.log(`liquidity ${b.pair}: ${pool.liquidity}`);
  }
  markets.push({
    pair: `${b.pair}/USDC`,
    pool: pool.address,
    pyth: b.pyth,
    base: { symbol: b.symbol, mint: baseMint, decimals: b.decimals },
    quote: { symbol: QUOTE.symbol, mint: quoteMint, decimals: QUOTE.decimals },
    baseIsA,
  });
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(
  OUT,
  JSON.stringify(
    {
      cluster: CLUSTER,
      program: DEPLOY.programId,
      config: DEPLOY.configAddress,
      markets,
    },
    null,
    2,
  ) + "\n",
);
console.log(`wrote ${OUT}`);
