#!/usr/bin/env bash
# Runs the Mesh provider probe using the node_modules of a generated project.
# Usage: scripts/probe-provider-wsl.sh [path-to-off-chain]
set -euo pipefail
ROOT="/mnt/d/work/projects/devx-hackaton-2026"
TARGET="${1:-$HOME/sec-verify/off-chain}"

[ -d "$TARGET/node_modules/@meshsdk" ] || { echo "no encuentro @meshsdk en $TARGET"; exit 1; }

cp "$ROOT/scripts/probe-mesh-provider.mjs" "$TARGET/probe-provider.mjs"
trap 'rm -f "$TARGET/probe-provider.mjs"' EXIT

set -a
. "$ROOT/.env.demeter"
set +a

cd "$TARGET"
node probe-provider.mjs
