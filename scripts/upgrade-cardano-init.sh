#!/usr/bin/env bash
set -euo pipefail

VER="${1:-v0.6.1}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

curl -fsSL "https://github.com/input-output-hk/cardano-init/releases/download/${VER}/cardano-init-x86_64-unknown-linux-gnu.tar.gz" -o "$TMP/ci.tar.gz"
tar -xzf "$TMP/ci.tar.gz" -C "$TMP"
BIN="$(find "$TMP" -type f -name cardano-init | head -1)"
[ -n "$BIN" ] || { echo "no bin"; exit 1; }
sudo install -m 0755 "$BIN" /usr/local/bin/cardano-init
/usr/local/bin/cardano-init --version
echo "--- contracts-library support ---"
/usr/local/bin/cardano-init --help | grep -i -A3 -B1 "contracts-library" || true
