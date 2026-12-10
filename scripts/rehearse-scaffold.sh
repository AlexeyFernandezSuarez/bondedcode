#!/usr/bin/env bash
# Rehearsal: generates a throwaway cardano-init project in WSL and runs the
# full pipeline (Aiken build, MeshJS build, Yaci devnet end-to-end test).
# This is NOT the contest repo; it only validates the toolchain.
set -euo pipefail
export PATH=/usr/local/bin:/usr/bin:/bin:$PATH

NAME="${1:-sandbox-rehearsal}"
DIR="$HOME/$NAME"

rm -rf "$DIR"
cd "$HOME"
cardano-init --name "$NAME" --contracts-library --devnet yaci --no-spec
cd "$DIR"
sed -i 's/^CARDANO_NETWORK=.*/CARDANO_NETWORK=preprod/' .env

echo "== just build =="
just build
echo "== just test (incl. Yaci devnet e2e) =="
just test
echo "== rehearsal OK =="
