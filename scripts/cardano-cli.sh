#!/usr/bin/env bash
set -euo pipefail

# Optional cardano-cli through Docker (no Haskell toolchain on the host).
# Offline commands (keys, addresses, policy IDs, script hashes) work out of the
# box. Network commands need a node socket, which the devnet provides.
#
# Usage:
#   bash scripts/cardano-cli.sh --version
#   bash scripts/cardano-cli.sh address build --payment-verification-key-file key.vkey --testnet-magic 1
#
# The current directory is mounted at /work so relative paths work.

IMAGE="${CARDANO_CLI_IMAGE:-ghcr.io/intersectmbo/cardano-node:latest}"

exec docker run --rm -it \
  --entrypoint cardano-cli \
  -v "$(pwd)":/work \
  -w /work \
  "$IMAGE" \
  "$@"
