#!/usr/bin/env bash
set -uo pipefail
export PATH=/usr/local/bin:/usr/bin:/bin:$PATH

fail=0
check() {
  local name="$1" cmd="$2"
  if command -v "$cmd" >/dev/null 2>&1; then
    printf "  ✅ %-14s %s\n" "$name" "$($cmd --version 2>&1 | head -1)"
  else
    printf "  ❌ %-14s no encontrado\n" "$name"; fail=1
  fi
}

echo "Toolchain (WSL):"
check "aiken" aiken
check "cardano-init" cardano-init
check "just" just
check "node" node
check "npm" npm
check "git" git

echo
echo "Yaci DevKit:"
if command -v yaci-devkit >/dev/null 2>&1; then
  echo "  ✅ yaci-devkit instalado"
else
  echo "  ❌ yaci-devkit no encontrado (npm i -g @bloxbean/yaci-devkit@0.12)"; fail=1
fi

echo
echo "Docker:"
if docker info >/dev/null 2>&1; then
  echo "  ✅ daemon $(docker info --format '{{.ServerVersion}}')"
else
  echo "  ❌ daemon no responde (abrir Docker Desktop y habilitar integración WSL)"; fail=1
fi

echo
if [ "$fail" -eq 0 ]; then
  echo "Entorno listo."
else
  echo "Hay componentes faltantes."
  exit 1
fi
