#!/usr/bin/env bash
set -euo pipefail

# Creates the official hackathon repository.
# Usage:
#   bash scripts/start-hackathon.sh <project-name> [owner/repo] [--force]
#
# The first commit must be a pristine cardano-init scaffold, so this script
# moves the preparation files out of the way, generates the project, commits it,
# creates the public GitHub repo, and only then restores the prep files.

PROJECT="${1:-}"
shift || true
REPO=""
FORCE=0
for arg in "$@"; do
  case "$arg" in
    --force) FORCE=1 ;;
    *) REPO="$arg" ;;
  esac
done

if [ -z "$PROJECT" ]; then
  echo "uso: bash scripts/start-hackathon.sh <project-name> [owner/repo] [--force]"
  exit 1
fi

if [ "$FORCE" -ne 1 ]; then
  NOW=$(date -u +%Y%m%d%H%M)
  if [ "$NOW" -lt "202612101200" ]; then
    echo "El hackathon abre el 2026-12-10 12:00 UTC. Ahora: $(date -u)."
    echo "Usá --force sólo para ensayar (el repo ensayado NO sirve para competir)."
    exit 1
  fi
fi

for bin in cardano-init just aiken git; do
  command -v "$bin" >/dev/null || { echo "falta $bin en PATH"; exit 1; }
done
docker info >/dev/null 2>&1 || { echo "Docker no está corriendo"; exit 1; }

ROOT="$(pwd)"
[ -f "$ROOT/README.md" ] || { echo "correr desde la raíz de devx-hackaton-2026"; exit 1; }
if [ -d "$ROOT/on-chain" ] || [ -d "$ROOT/.git" ]; then
  echo "Ya existe un proyecto/git acá. Abortando para no romper el primer commit."
  exit 1
fi

BACKUP="$(mktemp -d)/prep-backup"
mkdir -p "$BACKUP"
shopt -s dotglob
for f in .opencode docs scripts prep .env.demeter; do
  [ -e "$f" ] && mv "$f" "$BACKUP/"
done
[ -e README.md ] && mv README.md "$BACKUP/README.prep.md"
[ -e .gitignore ] && mv .gitignore "$BACKUP/.gitignore.prep"
shopt -u dotglob

cleanup() {
  if [ -d "$BACKUP" ]; then
    shopt -s dotglob
    mv "$BACKUP"/* "$ROOT"/ 2>/dev/null || true
    shopt -u dotglob
  fi
}
trap cleanup EXIT

echo "== generando scaffold =="
cardano-init --name "$PROJECT" --contracts-library --devnet yaci --no-spec

# cardano-init writes ./<project>/; the contest repo must be the repo root.
if [ -d "$PROJECT" ]; then
  shopt -s dotglob
  mv "$PROJECT"/* .
  rmdir "$PROJECT"
  shopt -u dotglob
fi

# Never commit wallet seeds or provider secrets.
cat >> .gitignore <<'EOF'

# Hackathon secrets (never commit)
.env.demeter
wallet/
.env.local
*.skey
*.mnemonic
EOF

echo "== configurando preprod =="
sed -i 's/^CARDANO_NETWORK=.*/CARDANO_NETWORK=preprod/' .env

echo "== primer commit (scaffold) =="
# cardano-init already initializes git and creates the first commit. The only
# expected change here is CARDANO_NETWORK=preprod in the tracked .env.
git add -A
if ! git diff --cached --quiet; then
  git commit -q -m "chore: target preprod"
fi
git branch -M main 2>/dev/null || true

if [ -n "$REPO" ]; then
  if command -v gh >/dev/null 2>&1; then
    gh repo create "$REPO" --public --source=. --remote=origin --push
  else
    echo "gh no está instalado. Creá el repo público y pusheá manualmente:"
    echo "  git remote add origin git@github.com:$REPO.git && git push -u origin main"
  fi
fi

echo "== restaurando preparación =="
shopt -s dotglob
mv "$BACKUP"/* "$ROOT"/
shopt -u dotglob
rmdir "$BACKUP" 2>/dev/null || true
rmdir "$(dirname "$BACKUP")" 2>/dev/null || true
trap - EXIT

git add -A
git commit -q -m "chore: add hackathon prep docs, skills and scripts" || true

echo "== frontend starter =="
if [ ! -d frontend ]; then
  cp -r prep/templates/frontend frontend
  if ! grep -q '^frontend:' Justfile; then
    cat >> Justfile <<'EOF'

# Frontend (Vite + React + MeshJS). Needs frontend/.env.local with a preprod
# provider key (see frontend/.env.example).
frontend:
    @cd frontend && if [ ! -d node_modules ]; then npm install --no-fund --no-audit --loglevel=error; fi
    @cd frontend && npm run dev

frontend-build:
    @cd frontend && if [ ! -d node_modules ]; then npm install --no-fund --no-audit --loglevel=error; fi
    @cd frontend && npm run build
EOF
  fi
  git add -A
  git commit -q -m "chore: add frontend starter (Vite + React + MeshJS)" || true
fi

echo
echo "Listo. Primer commit:"
git log --oneline --reverse | head -3
echo
echo "Siguiente: registrá el repo en el kickoff form antes de las 23:59 UTC."
