// Creates one TwoPeek market per pair in public/data/pools.<cluster>.json and
// writes public/data/program.<cluster>.json. Safe to re-run: existing markets
// are kept. With SMOKE=1 it also opens the payer's vault in the first market,
// deposits and withdraws, and checks the balances: a live check of the build.
//
//   RPC=https://api.devnet.solana.com node scripts/program-markets.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import {
  AccountRole,
  address,
  appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createTransactionMessage,
  getAddressEncoder,
  getBase64EncodedWireTransaction,
  getProgramDerivedAddress,
  getSignatureFromTransaction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from "@solana/kit";
import { findAssociatedTokenPda, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";

const RPC = process.env.RPC ?? "https://api.devnet.solana.com";
const CLUSTER = process.env.CLUSTER ?? "devnet";
const KEYPAIR = process.env.KEYPAIR ?? `${homedir()}/.config/twopeek/devnet-pools.json`;
const IDL = JSON.parse(readFileSync("program/target/idl/twopeek.json", "utf8"));
const PROGRAM = address(IDL.address);
const SYSTEM = address("11111111111111111111111111111111");
// Schedule 4-2-2, lots of 0.01 base, a 0.01 SOL bond.
const SCHEDULE = { leaderSpan: 4n, perLeader: 2n, revealLen: 2n, bond: 10_000_000n };

const rpc = createSolanaRpc(RPC);
const payer = await createKeyPairSignerFromBytes(new Uint8Array(JSON.parse(readFileSync(KEYPAIR, "utf8"))));
const enc = getAddressEncoder();
const pda = async (...seeds) =>
  (await getProgramDerivedAddress({ programAddress: PROGRAM, seeds: seeds.map((s) => (typeof s === "string" && s.length > 30 ? enc.encode(address(s)) : s)) }))[0];
const txt = (s) => new TextEncoder().encode(s);
const u64 = (n) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, BigInt(n), true);
  return b;
};

/** An instruction from the IDL: accounts by name, args already encoded. */
function ix(name, accounts, ...args) {
  const def = IDL.instructions.find((i) => i.name === name);
  const data = new Uint8Array([...def.discriminator, ...args.flatMap((a) => [...a])]);
  return {
    programAddress: PROGRAM,
    data,
    accounts: def.accounts.map((a) => {
      const v = accounts[a.name];
      if (!v) throw new Error(`${name}: missing account ${a.name}`);
      const role = a.signer ? (a.writable ? AccountRole.WRITABLE_SIGNER : AccountRole.READONLY_SIGNER) : a.writable ? AccountRole.WRITABLE : AccountRole.READONLY;
      return a.signer ? { address: payer.address, role, signer: payer } : { address: address(v), role };
    }),
  };
}

async function send(...ixs) {
  const { value: bh } = await rpc.getLatestBlockhash().send();
  const msg = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(bh, m),
    (m) => appendTransactionMessageInstructions(ixs, m),
  );
  const tx = await signTransactionMessageWithSigners(msg);
  const sig = getSignatureFromTransaction(tx);
  await rpc.sendTransaction(getBase64EncodedWireTransaction(tx), { encoding: "base64", preflightCommitment: "confirmed" }).send();
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const { value } = await rpc.getSignatureStatuses([sig]).send().catch(() => ({ value: [null] }));
    const s = value[0];
    if (s?.err) throw new Error(`${sig} failed: ${JSON.stringify(s.err, (_, v) => (typeof v === "bigint" ? String(v) : v))}`);
    if (s && (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized")) return sig;
  }
  throw new Error(`${sig} not confirmed`);
}

const exists = async (a) => (await rpc.getAccountInfo(address(a), { encoding: "base64", commitment: "confirmed" }).send()).value !== null;
const tokenAmount = async (a) => BigInt((await rpc.getTokenAccountBalance(address(a), { commitment: "confirmed" }).send()).value.amount);

const pools = JSON.parse(readFileSync(`public/data/pools.${CLUSTER}.json`, "utf8"));
const out = [];
for (const m of pools.markets) {
  const base = m.base.mint;
  const quote = m.quote.mint;
  const market = await pda(txt("market"), base, quote);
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
          market,
          base_escrow: await pda(txt("escrow"), market, base),
          quote_escrow: await pda(txt("escrow"), market, quote),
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
  out.push({ pair: m.pair, market, base, quote, baseLot: String(baseLot), leaderSpan: 4, perLeader: 2, revealLen: 2, bond: String(SCHEDULE.bond) });
}
writeFileSync(`public/data/program.${CLUSTER}.json`, JSON.stringify({ cluster: CLUSTER, program: PROGRAM, markets: out }, null, 2) + "\n");
console.log(`wrote public/data/program.${CLUSTER}.json`);

if (process.env.SMOKE) {
  const m = out[0];
  const vault = await pda(txt("vault"), m.market, payer.address);
  const vaultQuote = await pda(txt("vault_token"), vault, m.quote);
  if (!(await exists(vault))) {
    await send(
      ix("open_vault", {
        owner: payer.address,
        market: m.market,
        base_mint: m.base,
        quote_mint: m.quote,
        vault,
        vault_base: await pda(txt("vault_token"), vault, m.base),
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
