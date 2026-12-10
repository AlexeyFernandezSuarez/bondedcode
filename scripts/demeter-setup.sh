#!/usr/bin/env bash
# Registers a Demeter agent project and creates the preprod ports we use.
# Idempotent: reuses .env.demeter and skips ports that already exist.
# Secrets stay in .env.demeter (gitignored); this script never prints them.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/.env.demeter"

if [ ! -f "$ENV_FILE" ]; then
  echo "== registrando proyecto Demeter =="
  curl -sS -X POST https://console.demeter.run/api/agent/register \
    -H 'content-type: application/json' \
    -d '{"agent":{"name":"opencode","version":"1.0"}}' \
    -o "$ENV_FILE"
fi

grep -q '^DEMETER_PROJECT_ID=' "$ENV_FILE" || {
  echo "El registro falló:"
  grep -v '^DEMETER_' "$ENV_FILE"
  exit 1
}

set -a
. "$ENV_FILE"
set +a

create_port() {
  local kind="$1" network="$2" marker="$3" label="$4"
  if grep -q "^$marker" "$ENV_FILE"; then
    echo "  ya existe: $label"
    return
  fi
  echo "  creando: $label"
  curl -sS -X POST https://console.demeter.run/api/agent/ports \
    -H "dmtr-api-key: $DEMETER_API_KEY" \
    -H "project-id: $DEMETER_PROJECT_ID" \
    -H 'content-type: application/json' \
    -d "{\"kind\":\"$kind\",\"network\":\"$network\"}" >> "$ENV_FILE"
}

create_port "BlockfrostPort" "cardano-preprod" "DEMETER_BLOCKFROST_PREPROD_URL_2=" "Blockfrost preprod (key-in-host)"
create_port "UtxoRpcPort" "cardano-preprod" "DEMETER_UTXORPC_PREPROD_URL=" "UTxO RPC preprod"

echo
echo "== datos para reclamar el proyecto (no son secretos) =="
grep -E '^DEMETER_(CLAIM_URL|USER_CODE|EXPIRES_AT)=' "$ENV_FILE"

echo
echo "== variables disponibles (valores ocultos) =="
grep '^DEMETER_' "$ENV_FILE" | sed 's/=.*/=***/'

echo
echo "Para el frontend: usar DEMETER_BLOCKFROST_PREPROD_URL_2 como"
echo "VITE_DEMETER_BLOCKFROST_URL en frontend/.env.local."
