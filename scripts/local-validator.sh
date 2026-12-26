#!/bin/sh
# A local validator with TwoPeek's devnet build (program/target/deploy, SBPF
# v3), Orca's program and TwoPeek's devnet test pools cloned in, and markets
# made on them. Real slot timing, no devnet SOL spent. Leave it running, then:
#
#   RPC=http://127.0.0.1:8899 MARKETS=program/target/program.local.json node scripts/program-e2e.mjs
set -e
cd "$(dirname "$0")/.."
KEYPAIR=${KEYPAIR:-$HOME/.config/twopeek/devnet-pools.json}
PROGRAM=$(node -p 'require("./program/target/idl/twopeek.json").address')
# Every pool and mint, plus the SOL pool's vaults and tick array for swaps.
CLONES=$(node -e '
const p = require("./public/data/pools.devnet.json");
const f = require("./program/programs/twopeek/tests/fixtures/sol-pool.json");
const a = new Set([p.markets[0].quote.mint]);
for (const m of p.markets) { a.add(m.pool); a.add(m.base.mint); }
for (const x of Object.values(f.accounts)) if (x.account) a.add(x.address);
console.log([...a].map((x) => "--clone " + x).join(" "));')
solana-test-validator --reset --quiet --ledger program/test-ledger -u devnet \
  --bpf-program "$PROGRAM" program/target/deploy/twopeek.so \
  --clone-upgradeable-program whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc \
  $CLONES &
VALIDATOR=$!
trap 'kill $VALIDATOR' INT TERM
until solana -u localhost cluster-version >/dev/null 2>&1; do sleep 1; done
solana -u localhost airdrop 50 "$(solana-keygen pubkey "$KEYPAIR")" >/dev/null
RPC=http://127.0.0.1:8899 POOLS=public/data/pools.devnet.json OUT=program/target/program.local.json KEYPAIR="$KEYPAIR" node scripts/program-markets.mjs
echo "local validator ready (pid $VALIDATOR)"
wait $VALIDATOR
