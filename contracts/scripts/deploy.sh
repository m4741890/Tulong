#!/usr/bin/env bash
# Usage: ./scripts/deploy.sh [testnet|public]
# Requires: stellar CLI v27+, a funded SOURCE key in `default`, the optimized wasm.
set -euo pipefail
NETWORK=${1:-testnet}

stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/grant_pool.optimized.wasm \
  --source default \
  --network "$NETWORK"
