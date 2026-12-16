#!/usr/bin/env bash
# Builds the Rust face-matching module (rust/facematch) to WebAssembly with SIMD
# and copies it to src/wasm/facematch.wasm, which is committed so the site's
# build doesn't need Rust. Needs: rustup target add wasm32-unknown-unknown
set -euo pipefail
cd "$(dirname "$0")/../rust/facematch"
cargo test --quiet
RUSTFLAGS="-C target-feature=+simd128" cargo build --quiet --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/facematch.wasm ../../src/wasm/facematch.wasm
echo "src/wasm/facematch.wasm: $(wc -c < ../../src/wasm/facematch.wasm) bytes"
