// Gives TwoPeek's devnet test tokens a name, symbol and logo in wallets: one
// Metaplex Token Metadata account per mint, pointing at public/tokens/<symbol>.json
// on the site (run scripts/token-icons.mjs and deploy those files first). The
// deployment wallet signs, as each mint's authority, and stays the update
// authority. Safe to re-run: an existing account is updated instead.
//
//   RPC=<devnet rpc> node scripts/token-metadata.mjs [site]
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { AccountRole, address, getAddressEncoder, getProgramDerivedAddress } from "@solana/kit";
import { client } from "./twopeek-client.mjs";

const RPC = process.env.RPC ?? "https://api.devnet.solana.com";
const KEYPAIR = process.env.KEYPAIR ?? `${homedir()}/.config/twopeek/devnet-pools.json`;
const SITE = process.argv[2] ?? "https://twopeek.vercel.app";
const METADATA = address("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");
const SYSTEM = address("11111111111111111111111111111111");
const RENT = address("SysvarRent111111111111111111111111111111111");

const enc = new TextEncoder();
const str = (s) => {
  const b = enc.encode(s);
  const n = new Uint8Array(4);
  new DataView(n.buffer).setUint32(0, b.length, true);
  return [...n, ...b];
};
/** Metaplex's DataV2: name, symbol, uri, no royalties, no creators, collection or uses. */
const dataV2 = (name, symbol, uri) => [...str(name), ...str(symbol), ...str(uri), 0, 0, 0, 0, 0];

const c = await client({ rpcUrl: RPC, keypair: KEYPAIR });
const pools = JSON.parse(readFileSync("public/data/pools.devnet.json", "utf8"));
const tokens = new Map();
for (const m of pools.markets) for (const t of [m.base, m.quote]) tokens.set(t.mint, t);

for (const t of tokens.values()) {
  const uri = `${SITE}/tokens/${t.symbol.toLowerCase()}.json`;
  const meta = await fetch(uri).then((r) => (r.ok ? r.json() : null));
  if (!meta) throw new Error(`${uri} isn't served yet: deploy public/tokens first`);
  const mint = address(t.mint);
  const [pda] = await getProgramDerivedAddress({ programAddress: METADATA, seeds: [enc.encode("metadata"), getAddressEncoder().encode(METADATA), getAddressEncoder().encode(mint)] });
  const me = { address: c.payer.address, role: AccountRole.WRITABLE_SIGNER, signer: c.payer };
  const exists = (await c.rpc.getAccountInfo(pda, { encoding: "base64" }).send()).value !== null;
  const data = dataV2(meta.name, meta.symbol, uri);
  const ix = exists
    ? // UpdateMetadataAccountV2: new data, same authority, sale flag and mutability.
      { programAddress: METADATA, accounts: [{ address: pda, role: AccountRole.WRITABLE }, { ...me, role: AccountRole.READONLY_SIGNER }], data: new Uint8Array([15, 1, ...data, 0, 0, 0]) }
    : // CreateMetadataAccountV3, mutable, no collection details.
      {
        programAddress: METADATA,
        accounts: [
          { address: pda, role: AccountRole.WRITABLE },
          { address: mint, role: AccountRole.READONLY },
          { ...me, role: AccountRole.READONLY_SIGNER },
          me,
          { ...me, role: AccountRole.READONLY_SIGNER },
          { address: SYSTEM, role: AccountRole.READONLY },
          { address: RENT, role: AccountRole.READONLY },
        ],
        data: new Uint8Array([33, ...data, 1, 0]),
      };
  const sig = await c.send([ix]);
  console.log(`${t.symbol} ${t.mint}: ${exists ? "updated" : "created"} ${pda} (${meta.name}) ${sig ?? ""}`);
}
