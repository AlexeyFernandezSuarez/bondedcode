#!/usr/bin/env bash
set -euo pipefail
export PATH=/usr/local/bin:/usr/bin:/bin:$PATH

BASE="$HOME/sandbox-rehearsal"
LAB="$HOME/sec-lab"
rm -rf "$LAB"
cp -r "$BASE" "$LAB"
cd "$LAB/on-chain"

echo "== current deps =="
cat aiken.toml

echo "== add fuzz =="
aiken add aiken-lang/fuzz --version v3.0.0

echo "== add vodka (mocktail) =="
aiken add sidan-lab/vodka --version 0.1.23 || true

echo "== add contracts-library-aiken =="
aiken add input-output-hk/contracts-library-aiken --version 0.2.0 || true

echo "== resulting deps =="
cat aiken.toml

echo "== build =="
aiken build
