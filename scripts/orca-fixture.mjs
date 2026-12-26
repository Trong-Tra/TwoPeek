// Snapshots, from devnet, every account an Orca swap on a TwoPeek test pool
// touches, so the program's tests can run a real Orca swap in LiteSVM.
// Writes program/programs/twopeek/tests/fixtures/<pair>.json (public data).
//
//   node scripts/orca-fixture.mjs SOL
import { readFileSync, writeFileSync } from "node:fs";
import { address, createNoopSigner, createSolanaRpc } from "@solana/kit";
import { swapInstructions } from "@orca-so/whirlpools";
import { WhirlpoolDeployment } from "@orca-so/whirlpools-client";

const RPC = process.env.RPC ?? "https://api.devnet.solana.com";
const pair = (process.argv[2] ?? "SOL").toUpperCase();
const pools = JSON.parse(readFileSync("public/data/pools.devnet.json", "utf8"));
const m = pools.markets.find((x) => x.pair === `${pair}/USDC`);
const rpc = createSolanaRpc(RPC);
const signer = createNoopSigner(address("7AtEQTZp4GTza2n2vLpYdiX4jDoqar5GbHyKiZsA92ZZ"));
const { instructions } = await swapInstructions(rpc, { outputAmount: 10n ** BigInt(m.base.decimals - 2), mint: address(m.base.mint) }, address(m.pool), {
  signer,
  whirlpoolDeployment: WhirlpoolDeployment.devnet,
});
const swap = instructions.find((i) => i.programAddress === WhirlpoolDeployment.devnet.programId);
const names = ["token_program_a", "token_program_b", "memo_program", "token_authority", "whirlpool", "token_mint_a", "token_mint_b", "token_owner_account_a", "token_vault_a", "token_owner_account_b", "token_vault_b", "tick_array_0", "tick_array_1", "tick_array_2", "oracle"];
const keep = new Set(["whirlpool", "token_mint_a", "token_mint_b", "token_vault_a", "token_vault_b", "tick_array_0", "tick_array_1", "tick_array_2", "oracle"]);
const accounts = {};
for (const [i, a] of swap.accounts.slice(0, names.length).entries()) {
  if (!keep.has(names[i])) continue;
  const { value } = await rpc.getAccountInfo(a.address, { encoding: "base64" }).send();
  accounts[names[i]] = { address: a.address, account: value && { lamports: String(value.lamports), owner: value.owner, data: value.data[0] } };
}
const out = `program/programs/twopeek/tests/fixtures/${pair.toLowerCase()}-pool.json`;
writeFileSync(out, JSON.stringify({ pair: m.pair, baseIsA: m.baseIsA, base: m.base, quote: m.quote, accounts }, null, 1) + "\n");
console.log(`wrote ${out}`);
for (const [k, v] of Object.entries(accounts)) console.log(k, v.address, v.account ? `${v.account.owner.slice(0, 6)}… ${Buffer.from(v.account.data, "base64").length} B` : "MISSING");
