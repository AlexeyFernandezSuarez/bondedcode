#!/usr/bin/env bash
# Runs create-deploy-wallet.mjs with the node_modules of a generated project.
# Usage: scripts/create-wallet-wsl.sh [path-to-off-chain]
set -euo pipefail
ROOT="/mnt/d/work/projects/devx-hackaton-2026"
TARGET="${1:-$HOME/sec-verify/off-chain}"

[ -d "$TARGET/node_modules/@meshsdk" ] || { echo "no encuentro @meshsdk en $TARGET"; exit 1; }

cp "$ROOT/scripts/create-deploy-wallet.mjs" "$TARGET/create-deploy-wallet.mjs"
trap 'rm -f "$TARGET/create-deploy-wallet.mjs"' EXIT

cd "$TARGET"
OUT="$ROOT/wallet/deploy.env" node create-deploy-wallet.mjs
chmod 600 "$ROOT/wallet/deploy.env" 2>/dev/null || true
