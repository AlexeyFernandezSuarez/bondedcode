#!/usr/bin/env bash
# End-to-end verification of the security setup: fresh scaffold + security libs
# + full build/test pipeline (including Yaci devnet). Run in WSL.
set -euo pipefail
export PATH=/usr/local/bin:/usr/bin:/bin:$PATH

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$HOME"
rm -rf sec-verify
cardano-init --name sec-verify --contracts-library --devnet yaci --no-spec
cd sec-verify
sed -i 's/^CARDANO_NETWORK=.*/CARDANO_NETWORK=preprod/' .env
bash "$ROOT/scripts/add-security-libs.sh"
just build
just test
echo "== security setup verified =="
