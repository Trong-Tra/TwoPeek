// Devnet test tokens on request: tops a wallet up to a fixed amount of each
// test token, from the faucet's own stock (scripts/faucet-setup.mjs), and
// gives the wallet and its trading key the little devnet SOL that fees and
// bonds need. The faucet pays the fee. Test tokens only; nothing here is worth
// anything, and the faucet holds no mint authority.
import { createKeyPairSignerFromBytes, createSolanaRpc, isAddress, type Address, type Instruction } from "@solana/kit";
import pools from "@/public/data/pools.devnet.json";
import { devnetRpcUrl, faucetSecret } from "@/lib/server/env";
import { ataOf, createAtaIx, decodeTokenAccount, transferSolIx, transferTokenIx } from "@/lib/trade/program";
import { accountsData, send } from "@/lib/trade/send";

/** What a wallet is topped up to, in whole tokens. */
const GRANT: Record<string, number> = { tUSDC: 10_000, tSOL: 50, tBTC: 0.5, tETH: 10 };
/** SOL: the wallet pays one fee (enabling trading); the key pays bonds (returned) and fees. */
const WALLET_SOL = { below: 5_000_000n, to: 10_000_000n };
const KEY_SOL = { below: 30_000_000n, to: 100_000_000n };

const tokens = [...new Map(pools.markets.flatMap((m) => [m.base, m.quote]).map((t) => [t.mint, t])).values()];

export async function POST(req: Request) {
  const url = devnetRpcUrl();
  const secret = faucetSecret();
  if (!url || !secret) return Response.json({ error: "The faucet isn't set up." }, { status: 503 });
  const { owner, key } = (await req.json().catch(() => ({}))) as { owner?: string; key?: string };
  if (!owner || !isAddress(owner) || (key !== undefined && !isAddress(key))) return Response.json({ error: "Give a wallet address." }, { status: 400 });

  const rpc = createSolanaRpc(url);
  const faucet = await createKeyPairSignerFromBytes(secret);
  const mine = await Promise.all(tokens.map((t) => ataOf(owner, t.mint as Address)));
  const stock = await Promise.all(tokens.map((t) => ataOf(faucet.address, t.mint as Address)));
  const held = await accountsData(rpc, mine);

  const ixs: Instruction[] = [];
  const gave: Record<string, string> = {};
  for (const [i, t] of tokens.entries()) {
    const want = BigInt(Math.round((GRANT[t.symbol] ?? 100) * 10 ** t.decimals));
    const have = held[i] ? decodeTokenAccount(held[i]).amount : 0n;
    if (have >= want / 2n) continue;
    if (!held[i]) ixs.push(await createAtaIx(faucet, owner, t.mint as Address));
    ixs.push(transferTokenIx(stock[i], mine[i], faucet, want - have));
    gave[t.symbol] = String(Number(want - have) / 10 ** t.decimals);
  }
  for (const [who, rule] of [
    [owner, WALLET_SOL],
    ...(key ? [[key, KEY_SOL] as const] : []),
  ] as const) {
    const bal = (await rpc.getBalance(who as Address, { commitment: "confirmed" }).send()).value;
    if (bal < rule.below) {
      ixs.push(transferSolIx(faucet, who as Address, rule.to - bal));
      gave[who === owner ? "SOL" : "SOL for the trading key"] = String(Number(rule.to - bal) / 1e9);
    }
  }
  if (!ixs.length) return Response.json({ gave });
  try {
    await send(rpc, faucet, ixs);
    return Response.json({ gave });
  } catch (e) {
    return Response.json({ error: `The faucet's transaction failed: ${e instanceof Error ? e.message.split("\n")[0] : e}` }, { status: 502 });
  }
}
