// Creates one TwoPeek market per pair in public/data/pools.<cluster>.json and
// writes public/data/program.<cluster>.json. Safe to re-run: existing markets
// are kept. With SMOKE=1 it also opens the payer's vault in the first market,
// deposits and withdraws, and checks the balances: a live check of the build.
//
//   RPC=https://api.devnet.solana.com node scripts/program-markets.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { address } from "@solana/kit";
import { findAssociatedTokenPda, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { client, escrowPda, marketPda, PROGRAM, SYSTEM, u64, vaultPda, vaultTokenPda } from "./twopeek-client.mjs";

const RPC = process.env.RPC ?? "https://api.devnet.solana.com";
const CLUSTER = process.env.CLUSTER ?? "devnet";
// A local validator reuses devnet's pools (scripts/local-validator.sh) but keeps its own markets file.
const POOLS = process.env.POOLS ?? `public/data/pools.${CLUSTER}.json`;
const OUT = process.env.OUT ?? `public/data/program.${CLUSTER}.json`;
const KEYPAIR = process.env.KEYPAIR ?? `${homedir()}/.config/twopeek/devnet-pools.json`;
// Schedule 4-2-2, lots of 0.01 base, a 0.01 SOL bond.
const SCHEDULE = { leaderSpan: 4n, perLeader: 2n, revealLen: 2n, bond: 10_000_000n };

const { payer, ix, send: sendIxs, exists, tokenAmount } = await client({ rpcUrl: RPC, keypair: KEYPAIR });
const send = async (...ixs) => (await sendIxs(ixs, { poll: 1500, tries: 60 })).sig;

const pools = JSON.parse(readFileSync(POOLS, "utf8"));
const out = [];
for (const m of pools.markets) {
  const base = m.base.mint;
  const quote = m.quote.mint;
  const market = await marketPda(base, quote, m.pool);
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
  out.push({ pair: m.pair, market, pool: m.pool, base, quote, baseLot: String(baseLot), leaderSpan: 4, perLeader: 2, revealLen: 2, bond: String(SCHEDULE.bond) });
}
writeFileSync(OUT, JSON.stringify({ cluster: CLUSTER, program: PROGRAM, markets: out }, null, 2) + "\n");
console.log(`wrote ${OUT}`);

if (process.env.SMOKE) {
  const m = out[0];
  const vault = await vaultPda(m.market, payer.address);
  const vaultQuote = await vaultTokenPda(vault, m.quote);
  if (!(await exists(vault))) {
    await send(
      ix("open_vault", {
        owner: payer.address,
        market: m.market,
        base_mint: m.base,
        quote_mint: m.quote,
        vault,
        vault_base: await vaultTokenPda(vault, m.base),
        vault_quote: vaultQuote,
        token_program: TOKEN_PROGRAM_ADDRESS,
        system_program: SYSTEM,
      }),
    );
    console.log(`opened vault ${vault}`);
  }
  const [wallet] = await findAssociatedTokenPda({ owner: payer.address, mint: address(m.quote), tokenProgram: TOKEN_PROGRAM_ADDRESS });
  const move = { owner: payer.address, market: m.market, vault, mint: m.quote, vault_token: vaultQuote, owner_token: wallet, token_program: TOKEN_PROGRAM_ADDRESS };
  const v0 = await tokenAmount(vaultQuote);
  await send(ix("deposit", move, u64(100_000_000n)));
  await send(ix("withdraw", move, u64(40_000_000n)));
  const v1 = await tokenAmount(vaultQuote);
  console.log(`vault tUSDC ${v0} -> ${v1} (expected +60000000): ${v1 - v0 === 60_000_000n ? "ok" : "MISMATCH"}`);
}
