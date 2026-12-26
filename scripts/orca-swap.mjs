// Swaps through one of TwoPeek's Orca test pools, as a batch's leftover would.
//   RPC=… KEYPAIR=… node scripts/orca-swap.mjs SOL 1     (sell 1 tSOL for tUSDC)
//   RPC=… KEYPAIR=… node scripts/orca-swap.mjs SOL -50   (buy tSOL with 50 tUSDC)
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { address } from "@solana/kit";
import {
  getPayer,
  setDefaultFunder,
  setPayerFromBytes,
  setRpc,
  swap,
} from "@orca-so/whirlpools";
import { WhirlpoolDeployment } from "@orca-so/whirlpools-client";

const RPC = process.env.RPC ?? "https://api.devnet.solana.com";
const KEYPAIR = (
  process.env.KEYPAIR ?? "~/.config/twopeek/devnet-pools.json"
).replace(/^~/, homedir());
const CLUSTER =
  process.env.CLUSTER ?? (RPC.includes("devnet") ? "devnet" : "local");
const [pair = "SOL", amt = "1"] = process.argv.slice(2);

const { markets } = JSON.parse(
  readFileSync(
    join(process.cwd(), "public/data", `pools.${CLUSTER}.json`),
    "utf8",
  ),
);
const m = markets.find((x) => x.pair.startsWith(pair));
if (!m) throw new Error(`no market for ${pair}`);
const sell = Number(amt) > 0;
const token = sell ? m.base : m.quote;
const input = BigInt(Math.round(Math.abs(Number(amt)) * 10 ** token.decimals));

setRpc(RPC);
await setPayerFromBytes(
  new Uint8Array(JSON.parse(readFileSync(KEYPAIR, "utf8"))),
);
setDefaultFunder(getPayer());
const r = await swap(
  { inputAmount: input, mint: address(token.mint) },
  address(m.pool),
  {
    whirlpoolDeployment: WhirlpoolDeployment.devnet,
    slippageToleranceBps: 100,
  },
);
const out = sell ? m.quote : m.base;
console.log(
  `${sell ? "sold" : "spent"} ${amt.replace("-", "")} ${token.symbol}, quote ${Number(r.quote.tokenEstOut) / 10 ** out.decimals} ${out.symbol}`,
);
console.log(`signature ${await r.callback()}`);
