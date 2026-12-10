#!/usr/bin/env bash
set -euo pipefail

# Canonical toolchain for the Cardano DevX Hackathon.
# Run inside WSL2: bash scripts/setup-wsl.sh
export PATH=/usr/local/bin:/usr/bin:/bin:$PATH

need() { command -v "$1" >/dev/null 2>&1 || { echo "missing: $1"; exit 1; }; }
need curl; need unzip; need node; need npm

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

install_tar_bin() {
  local url="$1" bin="$2"
  curl -fsSL "$url" -o "$TMP/pkg.tar.gz"
  tar -xzf "$TMP/pkg.tar.gz" -C "$TMP"
  local found
  found=$(find "$TMP" -maxdepth 3 -type f -name "$bin" | head -1)
  [ -n "$found" ] || { echo "could not find $bin in archive"; exit 1; }
  sudo install -m 0755 "$found" "/usr/local/bin/$bin"
  rm -rf "${TMP:?}"/*
}

echo "== just =="
JUST_VER=$(curl -fsSL https://api.github.com/repos/casey/just/releases/latest | sed -n 's/.*"tag_name": *"\([^"]*\)".*/\1/p' | head -1)
install_tar_bin "https://github.com/casey/just/releases/download/${JUST_VER}/just-${JUST_VER}-x86_64-unknown-linux-musl.tar.gz" just

echo "== aiken =="
AIKEN_VER=$(curl -fsSL https://api.github.com/repos/aiken-lang/aiken/releases/latest | sed -n 's/.*"tag_name": *"\([^"]*\)".*/\1/p' | head -1)
install_tar_bin "https://github.com/aiken-lang/aiken/releases/download/${AIKEN_VER}/aiken-x86_64-unknown-linux-musl.tar.gz" aiken

echo "== cardano-init =="
CI_VER=$(curl -fsSL https://api.github.com/repos/input-output-hk/cardano-init/releases/latest | sed -n 's/.*"tag_name": *"\([^"]*\)".*/\1/p' | head -1)
install_tar_bin "https://github.com/input-output-hk/cardano-init/releases/download/${CI_VER}/cardano-init-x86_64-unknown-linux-gnu.tar.gz" cardano-init

echo "== yaci-devkit =="
sudo npm install -g @bloxbean/yaci-devkit@0.12 >/dev/null

echo "== versions =="
just --version
aiken --version
cardano-init --version
yaci-devkit version 2>/dev/null | head -3 || true
docker info --format 'docker {{.ServerVersion}}'
