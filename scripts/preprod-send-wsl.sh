#!/usr/bin/env bash
# Runs the preprod smoke test using a generated project's node_modules.
set -euo pipefail
ROOT="/mnt/d/work/projects/devx-hackaton-2026"
TARGET="${1:-$HOME/sec-verify/off-chain}"

[ -d "$TARGET/node_modules/@meshsdk" ] || { echo "no encuentro @meshsdk en $TARGET"; exit 1; }

cp "$ROOT/scripts/preprod-send-test.mjs" "$TARGET/preprod-send-test.mjs"
trap 'rm -f "$TARGET/preprod-send-test.mjs"' EXIT

cd "$TARGET"
OUT_DIR="$ROOT" node preprod-send-test.mjs
