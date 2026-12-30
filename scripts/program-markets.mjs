// Creates one TwoPeek market per pair in public/data/pools.<cluster>.json and
// writes public/data/program.<cluster>.json. Safe to re-run: existing markets
// are kept. With SMOKE=1 it also sets the payer's trading key and reads it
// back: a live check of the build.
//
//   RPC=https://api.devnet.solana.com node scripts/program-markets.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { client, escrowPda, marketPda, PROGRAM, pubkey, SYSTEM, traderPda, u64 } from "./twopeek-client.mjs";

const RPC = process.env.RPC ?? "https://api.devnet.solana.com";
const CLUSTER = process.env.CLUSTER ?? "devnet";
// A local validator reuses devnet's pools (scripts/local-validator.sh) but keeps its own markets file.
const POOLS = process.env.POOLS ?? `public/data/pools.${CLUSTER}.json`;
const OUT = process.env.OUT ?? `public/data/program.${CLUSTER}.json`;
const KEYPAIR = process.env.KEYPAIR ?? `${homedir()}/.config/twopeek/devnet-pools.json`;
// Schedule 4-2-6 (SCHEDULE=4-4-6 for another), lots of 0.01 base, a 0.01 SOL
// bond. Each window spans more slots than a public RPC takes to land a
// transaction (3 to 4 slots on devnet), so seals and reveals get in.
const [leaderSpan, perLeader, revealLen] = (process.env.SCHEDULE ?? "4-2-6").split("-").map(BigInt);
const SCHEDULE = { leaderSpan, perLeader, revealLen, bond: 10_000_000n };

const { payer, ix, send: sendIxs, exists, account } = await client({ rpcUrl: RPC, keypair: KEYPAIR });
const send = async (...ixs) => (await sendIxs(ixs, { poll: 1500, tries: 60 })).sig;

const pools = JSON.parse(readFileSync(POOLS, "utf8"));
const out = [];
for (const m of pools.markets) {
  const base = m.base.mint;
  const quote = m.quote.mint;
  const market = await marketPda(base, quote, m.pool, SCHEDULE);
  const baseLot = 10n ** BigInt(m.base.decimals - 2);
  if (await exists(market)) {
    console.log(`market ${m.pair} exists: ${market}`);
  } else {
    const sig = await send(
      ix(
        "init_market",
        {
          payer: payer.address,
          base_mint: base,
          quote_mint: quote,
          pool: m.pool,
          market,
          base_escrow: await escrowPda(market, base),
          quote_escrow: await escrowPda(market, quote),
          token_program: TOKEN_PROGRAM_ADDRESS,
          system_program: SYSTEM,
        },
        u64(baseLot),
        u64(SCHEDULE.leaderSpan),
        u64(SCHEDULE.perLeader),
        u64(SCHEDULE.revealLen),
        u64(SCHEDULE.bond),
      ),
    );
    console.log(`market ${m.pair}: ${market} (${sig})`);
  }
  out.push({ pair: m.pair, market, pool: m.pool, base, quote, baseLot: String(baseLot), leaderSpan: Number(leaderSpan), perLeader: Number(perLeader), revealLen: Number(revealLen), bond: String(SCHEDULE.bond) });
}
writeFileSync(OUT, JSON.stringify({ cluster: CLUSTER, program: PROGRAM, markets: out }, null, 2) + "\n");
console.log(`wrote ${OUT}`);

if (process.env.SMOKE) {
  // Sets the payer's trading key to itself and reads the record back.
  const trader = await traderPda(payer.address);
  await send(ix("set_key", { owner: payer.address, trader, system_program: SYSTEM }, pubkey(payer.address)));
  const d = await account(trader);
  const ok = d && Buffer.from(d.subarray(40, 72)).equals(Buffer.from(pubkey(payer.address)));
  console.log(`trader record ${trader}: ${ok ? "ok" : "MISMATCH"}`);
}
