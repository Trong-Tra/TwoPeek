// One batch, start to finish, on a real cluster with real slot timing: seal a
// buy and a smaller sell inside the commit window, open both in the reveal
// window, settle, route the unmatched part of the buy through the market's
// Orca pool, and claim. Checks every balance against the batch's numbers.
// This is the check that the deployed (SBPF v3) build behaves like the one
// the LiteSVM tests run.
//
//   node scripts/program-e2e.mjs                         # devnet
//   scripts/local-validator.sh, then
//   RPC=http://127.0.0.1:8899 MARKETS=program/target/program.local.json node scripts/program-e2e.mjs
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { randomBytes } from "node:crypto";
import { address, createNoopSigner } from "@solana/kit";
import { findAssociatedTokenPda, getCreateAssociatedTokenIdempotentInstruction, getMintToInstruction, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { swapInstructions } from "@orca-so/whirlpools";
import { WhirlpoolDeployment } from "@orca-so/whirlpools-client";
import {
  batchPda,
  client,
  commitmentPda,
  decodeBatch,
  escrowPda,
  MEMO,
  orderHash,
  SLOT_HASHES,
  SYSTEM,
  u64,
  u8,
  vaultPda,
  vaultTokenPda,
  WHIRLPOOL,
  windowOf,
} from "./twopeek-client.mjs";

const RPC = process.env.RPC ?? "https://api.devnet.solana.com";
const KEYPAIR = process.env.KEYPAIR ?? `${homedir()}/.config/twopeek/devnet-pools.json`;
const PAIR = process.env.PAIR ?? "SOL/USDC";
const cfg = JSON.parse(readFileSync(process.env.MARKETS ?? "public/data/program.devnet.json", "utf8"));
const pools = JSON.parse(readFileSync("public/data/pools.devnet.json", "utf8"));
const m = cfg.markets.find((x) => x.pair === PAIR);
const p = pools.markets.find((x) => x.pair === PAIR);
const sched = { leaderSpan: BigInt(m.leaderSpan), perLeader: BigInt(m.perLeader), revealLen: BigInt(m.revealLen) };
const lot = BigInt(m.baseLot);

const c = await client({ rpcUrl: RPC, keypair: KEYPAIR });
const me = c.payer.address;
const log = (...a) => console.log(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function untilSlot(s) {
  for (;;) {
    const now = BigInt(await c.slot());
    if (now >= s) return now;
    await sleep(80);
  }
}
const cu = (units) => ({ programAddress: address("ComputeBudget111111111111111111111111111111"), accounts: [], data: new Uint8Array([2, ...new Uint8Array(new Uint32Array([units]).buffer)]) });

// Orca's price now, in quote atoms per lot.
async function poolPerLot() {
  const d = await c.account(m.pool);
  const s = Number(d.readBigUInt64LE(65) + (d.readBigUInt64LE(73) << 64n)) / 2 ** 64;
  const bPerA = s * s;
  return p.baseIsA ? bPerA * Number(lot) : Number(lot) / bPerA;
}

// Vault, funded with what the two orders lock.
const vault = await vaultPda(m.market, me);
const vaultBase = await vaultTokenPda(vault, m.base);
const vaultQuote = await vaultTokenPda(vault, m.quote);
const baseEscrow = await escrowPda(m.market, m.base);
const quoteEscrow = await escrowPda(m.market, m.quote);
if (!(await c.exists(vault))) {
  await c.send([c.ix("open_vault", { owner: me, market: m.market, base_mint: m.base, quote_mint: m.quote, vault, vault_base: vaultBase, vault_quote: vaultQuote, token_program: TOKEN_PROGRAM_ADDRESS, system_program: SYSTEM })]);
  log(`opened vault ${vault}`);
}
const px = await poolPerLot();
const buy = { side: 0, size: 30n, limit: BigInt(Math.round(px * 1.08)), salt: new Uint8Array(randomBytes(32)) };
const sell = { side: 1, size: 10n, limit: BigInt(Math.round(px * 0.97)), salt: new Uint8Array(randomBytes(32)) };
log(`Orca at ${px.toFixed(0)} quote atoms per lot; buy 30 lots ≤ ${buy.limit}, sell 10 lots ≥ ${sell.limit}`);
const need = { [m.quote]: buy.size * buy.limit, [m.base]: sell.size * lot };
for (const [mint, vt] of [
  [m.quote, vaultQuote],
  [m.base, vaultBase],
]) {
  const have = await c.tokenAmount(vt);
  if (have >= need[mint]) continue;
  const amount = need[mint] - have;
  const [ata] = await findAssociatedTokenPda({ owner: me, mint: address(mint), tokenProgram: TOKEN_PROGRAM_ADDRESS });
  const top = [];
  if (!(await c.exists(ata)) || (await c.tokenAmount(ata)) < amount) {
    top.push(getCreateAssociatedTokenIdempotentInstruction({ payer: c.payer, ata, owner: me, mint: address(mint) }));
    top.push(getMintToInstruction({ mint: address(mint), token: ata, mintAuthority: c.payer, amount }));
  }
  const move = { owner: me, market: m.market, vault, mint, vault_token: vt, owner_token: ata, token_program: TOKEN_PROGRAM_ADDRESS };
  await c.send([...top, c.ix("deposit", move, u64(amount))]);
  log(`deposited ${amount} of ${mint}`);
}
const before = { base: await c.tokenAmount(vaultBase), quote: await c.tokenAmount(vaultQuote) };

// A batch whose commit window opens a few seconds from now.
const id = (BigInt(await c.slot()) + 15n + sched.perLeader) / sched.leaderSpan;
const w = windowOf(id, sched);
const batch = await batchPda(m.market, id);
const orders = [];
for (const o of [buy, sell]) {
  const hash = orderHash(me, m.market, o.side, o.size, o.limit, o.salt);
  orders.push({ ...o, hash, commitment: await commitmentPda(m.market, me, hash) });
}
log(`batch ${id}: commit ${w.commitStart}..${w.commitEnd}, reveal ..${w.revealEnd}`);

await untilSlot(w.commitStart);
const sealed = await c.send(orders.map((o) => c.ix("commit", { owner: me, market: m.market, vault, batch, commitment: o.commitment, system_program: SYSTEM }, u64(id), o.hash)));
log(`sealed both in slot ${sealed.slot}`);

await untilSlot(w.commitEnd);
const opened = await c.send(
  orders.map((o) =>
    c.ix(
      "reveal",
      { owner: me, market: m.market, vault, vault_base: vaultBase, vault_quote: vaultQuote, base_escrow: baseEscrow, quote_escrow: quoteEscrow, batch, commitment: o.commitment, slot_hashes: SLOT_HASHES, token_program: TOKEN_PROGRAM_ADDRESS },
      u8(o.side),
      u64(o.size),
      u64(o.limit),
      o.salt,
    ),
  ),
);
log(`opened both in slot ${opened.slot}`);

await untilSlot(w.revealEnd);
const settled = await c.send([c.ix("settle", { settler: me, market: m.market, batch, slot_hashes: SLOT_HASHES })]);
let b = decodeBatch(await c.account(batch));
log(`settled in slot ${settled.slot}: state ${b.state}, price ${b.price}, volume ${b.volume}, fills ${b.orders.map((o) => o.fill)}, long side ${b.longSide}, route by ${b.routeBy}`);
if (b.state !== 1) throw new Error(`batch didn't settle (state ${b.state}); skipped slots can roll a batch, run again`);

if (b.routeBy !== 0n) {
  // The swap's tick arrays and oracle, as Orca's SDK picks them for this direction.
  const left = b.orders.filter((o) => o.side === b.longSide).reduce((s, o) => s + (o.size - o.fill), 0n);
  const params = b.longSide === 0 ? { outputAmount: left * lot, mint: address(m.base) } : { inputAmount: left * lot, mint: address(m.base) };
  const { instructions } = await swapInstructions(c.rpc, params, address(m.pool), { signer: createNoopSigner(address(m.market)), whirlpoolDeployment: WhirlpoolDeployment.devnet });
  const s = instructions.find((i) => i.programAddress === WhirlpoolDeployment.devnet.programId).accounts;
  const at = (i) => s[i].address;
  const routed = await c.send([
    cu(400_000),
    c.ix("route_leftover", {
      payer: me,
      market: m.market,
      batch,
      base_escrow: baseEscrow,
      quote_escrow: quoteEscrow,
      pool: m.pool,
      token_mint_a: at(5),
      token_mint_b: at(6),
      token_vault_a: at(8),
      token_vault_b: at(10),
      tick_array_0: at(11),
      tick_array_1: at(12),
      tick_array_2: at(13),
      oracle: at(14),
      memo_program: MEMO,
      whirlpool_program: WHIRLPOOL,
      token_program: TOKEN_PROGRAM_ADDRESS,
    }),
  ]);
  b = decodeBatch(await c.account(batch));
  const r = b.orders.find((o) => o.routedBase > 0n);
  log(`routed ${left} lots through Orca in slot ${routed.slot}: ${r ? `${r.routedBase} base for ${r.routedQuote} quote, ${(Number(r.routedQuote) / Number(r.routedBase / lot)).toFixed(0)} per lot` : "nothing (pool past the limit)"}`);
}

for (const o of orders) {
  await c.send([
    c.ix("claim", { market: m.market, batch, commitment: o.commitment, owner: me, vault, vault_base: vaultBase, vault_quote: vaultQuote, base_escrow: baseEscrow, quote_escrow: quoteEscrow, token_program: TOKEN_PROGRAM_ADDRESS }),
  ]);
}
const after = { base: await c.tokenAmount(vaultBase), quote: await c.tokenAmount(vaultQuote) };

// Same owner on both sides: the matched part nets out, so the vault moves by
// exactly what Orca gave and took.
const [ob, os] = b.orders;
const want = { base: ob.fill * lot + ob.routedBase - os.fill * lot, quote: os.fill * b.price - ob.fill * b.price - ob.routedQuote };
const got = { base: after.base - before.base, quote: after.quote - before.quote };
const ok = got.base === want.base && got.quote === want.quote;
log(`vault moved base ${got.base} (expected ${want.base}), quote ${got.quote} (expected ${want.quote}): ${ok ? "ok" : "MISMATCH"}`);
if (!ok) process.exit(1);
