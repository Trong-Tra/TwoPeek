// Makes the devnet faucet's key (~/.config/twopeek/faucet.json, once) and
// stocks it: devnet SOL from the deployment wallet, and a stock of every test
// token, minted into the faucet's own token accounts. The faucet only hands
// out from that stock; it holds no mint authority. Safe to re-run: it tops up.
//
//   RPC=<devnet rpc> SOL=3 node scripts/faucet-setup.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { address, createKeyPairSignerFromBytes } from "@solana/kit";
import { findAssociatedTokenPda, getCreateAssociatedTokenIdempotentInstruction, getMintToInstruction, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { getTransferSolInstruction } from "@solana-program/system";
import { client } from "./twopeek-client.mjs";

const RPC = process.env.RPC ?? "https://api.devnet.solana.com";
const KEYPAIR = process.env.KEYPAIR ?? `${homedir()}/.config/twopeek/devnet-pools.json`;
const FAUCET = process.env.FAUCET ?? `${homedir()}/.config/twopeek/faucet.json`;
const SOL = BigInt(Math.round(Number(process.env.SOL ?? "3") * 1e9));
/** Whole tokens of stock per symbol. */
const STOCK = { tUSDC: 100_000_000n, tSOL: 1_000_000n, tBTC: 10_000n, tETH: 100_000n };

if (!existsSync(FAUCET)) {
  const k = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const pair = new Uint8Array(await crypto.subtle.exportKey("pkcs8", k.privateKey)).slice(-32);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", k.publicKey));
  writeFileSync(FAUCET, JSON.stringify([...pair, ...pub]), { mode: 0o600 });
  console.log(`new faucet key in ${FAUCET}`);
}
const faucet = await createKeyPairSignerFromBytes(new Uint8Array(JSON.parse(readFileSync(FAUCET, "utf8"))));
const c = await client({ rpcUrl: RPC, keypair: KEYPAIR });
console.log(`faucet ${faucet.address}`);

const have = (await c.rpc.getBalance(faucet.address).send()).value;
if (have < SOL) {
  await c.send([getTransferSolInstruction({ source: c.payer, destination: faucet.address, amount: SOL - have })]);
  console.log(`topped up to ${Number(SOL) / 1e9} SOL`);
}

const pools = JSON.parse(readFileSync("public/data/pools.devnet.json", "utf8"));
const tokens = new Map();
for (const m of pools.markets) for (const t of [m.base, m.quote]) tokens.set(t.mint, t);
for (const t of tokens.values()) {
  const [ata] = await findAssociatedTokenPda({ owner: faucet.address, mint: address(t.mint), tokenProgram: TOKEN_PROGRAM_ADDRESS });
  const want = (STOCK[t.symbol] ?? 1_000_000n) * 10n ** BigInt(t.decimals);
  const now = (await c.exists(ata)) ? await c.tokenAmount(ata) : 0n;
  if (now >= want / 2n) {
    console.log(`${t.symbol}: stocked`);
    continue;
  }
  await c.send([
    getCreateAssociatedTokenIdempotentInstruction({ payer: c.payer, ata, owner: faucet.address, mint: address(t.mint) }),
    getMintToInstruction({ mint: address(t.mint), token: ata, mintAuthority: c.payer, amount: want - now }),
  ]);
  console.log(`${t.symbol}: stocked ${STOCK[t.symbol]}`);
}
