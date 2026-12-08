#!/usr/bin/env bash
# Compila el token VACA a wasm (el contrato `vaca` lo despliega en su
# constructor, y los tests lo cargan desde target/wasm) y corre todos los tests.
set -euo pipefail
cd "$(dirname "$0")/.."
stellar contract build --out-dir target/wasm
cargo test "$@"
