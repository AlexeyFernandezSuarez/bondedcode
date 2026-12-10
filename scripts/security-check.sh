#!/usr/bin/env bash
# Local security gate. Run from the project root or from on-chain/.
# Usage: scripts/security-check.sh [--full]
#   --full also runs `just test` (Yaci devnet) and `npm audit`.
set -uo pipefail
export PATH=/usr/local/bin:/usr/bin:/bin:$PATH

FULL=0
[ "${1:-}" = "--full" ] && FULL=1

ROOT="$(pwd)"
if [ -f on-chain/aiken.toml ]; then
  ONCHAIN="$ROOT/on-chain"
elif [ -f aiken.toml ] && [ -d ../off-chain ]; then
  ONCHAIN="$ROOT"
  ROOT="$(cd .. && pwd)"
else
  echo "No encuentro un proyecto cardano-init (on-chain/aiken.toml)."
  exit 1
fi

fail=0
step() { printf "\n== %s ==\n" "$1"; }
ok()   { echo "  ✅ $1"; }
bad()  { echo "  ❌ $1"; fail=1; }

step "Aiken format"
(cd "$ONCHAIN" && aiken fmt --check) && ok "formato" || bad "aiken fmt --check"

step "Aiken build"
(cd "$ONCHAIN" && aiken build) && ok "build" || bad "aiken build"

step "Aiken check (unit + property tests)"
(cd "$ONCHAIN" && aiken check) && ok "tests on-chain" || bad "aiken check"

if [ "$FULL" -eq 1 ]; then
  step "Full pipeline (off-chain + Yaci devnet)"
  (cd "$ROOT" && just test) && ok "just test" || bad "just test"

  step "Dependency audit"
  if [ -f "$ROOT/off-chain/package-lock.json" ]; then
    (cd "$ROOT/off-chain" && npm audit --omit=dev) && ok "npm audit" || echo "  ⚠ npm audit reportó hallazgos (revisar)"
  else
    echo "  ⚠ sin package-lock.json (correr npm install primero)"
  fi
fi

step "Secret scan"
if command -v gitleaks >/dev/null 2>&1; then
  gitleaks detect --no-git --source "$ROOT" --redact -q && ok "gitleaks" || bad "gitleaks encontró posibles secretos"
elif docker info >/dev/null 2>&1; then
  docker run --rm -v "$ROOT:/repo" ghcr.io/gitleaks/gitleaks:latest \
    detect --source=/repo --no-git --redact -q && ok "gitleaks (docker)" || bad "gitleaks encontró posibles secretos"
else
  echo "  ⚠ gitleaks no instalado y Docker no disponible; salteado"
fi

step "Archivos sensibles versionados"
if git -C "$ROOT" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  if git -C "$ROOT" ls-files | grep -E '(^|/)(\.env\.local|.*\.skey|.*mnemonic.*)$' >/dev/null; then
    bad "hay secretos versionados"
  else
    ok "sin .env.local/.skey/mnemonic versionados"
  fi
else
  echo "  ⚠ no es un repo git"
fi

echo
if [ "$fail" -eq 0 ]; then
  echo "Security gate OK."
else
  echo "Security gate con fallas."
  exit 1
fi
