#!/bin/sh
# Program tests. LiteSVM 0.11 runs SBPF v0, so tests use a v0 build of the
# same source in target/test-sbf; devnet only takes v3 (SIMD-0500), which
# `cargo build-sbf` makes by default into target/deploy.
set -e
cd "$(dirname "$0")"
# Orca's program, for the routing tests (dumped from devnet once).
[ -f target/fixtures/whirlpool.so ] || { mkdir -p target/fixtures; solana program dump whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc target/fixtures/whirlpool.so -u devnet; }
cargo build-sbf --arch v0 --manifest-path programs/twopeek/Cargo.toml --sbf-out-dir target/test-sbf
cargo test -p twopeek "$@"
