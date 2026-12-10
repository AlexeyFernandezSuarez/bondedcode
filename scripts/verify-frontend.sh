#!/usr/bin/env bash
# Builds the frontend template with the same toolchain as the contest.
set -euo pipefail
export PATH=/usr/local/bin:/usr/bin:/bin:$PATH

ROOT="/mnt/d/work/projects/devx-hackaton-2026"
DIR="$HOME/frontend-test"
rm -rf "$DIR"
cp -r "$ROOT/prep/templates/frontend" "$DIR"
cd "$DIR"
npm install --no-fund --no-audit --loglevel=error
npm run build
echo "== frontend build OK =="
