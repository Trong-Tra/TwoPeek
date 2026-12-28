#!/bin/sh
# Devnet build: SBPF v3 (cargo build-sbf's default; devnet takes nothing older
# since SIMD-0500) into target/deploy, and the IDL into target/idl. `anchor
# build` (CLI 1.0.0-rc.2) pins platform tools too old for v3, so it isn't used.
set -e
cd "$(dirname "$0")"
cargo build-sbf --manifest-path programs/twopeek/Cargo.toml
mkdir -p target/idl
anchor idl build -p twopeek -o target/idl/twopeek.json
