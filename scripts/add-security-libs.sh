#!/usr/bin/env bash
# Adds the security toolchain to a freshly generated cardano-init project.
# Run from the project root (the directory containing on-chain/ and off-chain/).
set -euo pipefail
export PATH=/usr/local/bin:/usr/bin:/bin:$PATH

[ -f on-chain/aiken.toml ] || { echo "correr desde la raíz del proyecto (falta on-chain/aiken.toml)"; exit 1; }

cd on-chain

add_dep() {
  local name="$1" version="$2"
  if grep -q "name = \"$name\"" aiken.toml; then
    echo "  ya presente: $name"
  else
    echo "  agregando: $name $version"
    aiken add "$name" --version "$version"
  fi
}

echo "== dependencias de seguridad =="
add_dep "aiken-lang/fuzz" "v3.0.0"
add_dep "input-output-hk/contracts-library-aiken" "v0.2.0"

echo "== fixtures de test =="
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
mkdir -p lib/fixtures
cp "$ROOT/prep/templates/on-chain/lib/fixtures/mock.ak" lib/fixtures/mock.ak

if [ ! -f validators/security_examples.ak ]; then
  cp "$ROOT/prep/templates/on-chain/validators/example_properties.ak" validators/security_examples.ak
fi

echo "== verificando =="
aiken build
aiken check

echo
echo "Listo. Próximo paso: escribir el threat model (docs/security/threat-model.md)"
echo "y los tests de cada invariante en on-chain/validators/."
