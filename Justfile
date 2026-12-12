# Tracción — vested incentive campaigns on Cardano
# Root task runner: build, test, clean, frontend, demo.
#
# The top level aggregates the tasks that terminate and compose: build, test,
# clean. Long-running / interactive tasks (watch modes, local devnets, REPLs)
# are per-component and optional — a component exposes `dev` only when it has
# such a mode. Run one directly, e.g. `just -f <dir>/Justfile dev`; list a
# component's targets with `just -f <dir>/Justfile --list`. See README.md.

default:
    @just --list

# --- On-chain (Aiken) ---
build-on-chain:
    @echo '{{BOLD + CYAN}}▶ on-chain · building · Aiken{{NORMAL}}'
    @just -f on-chain/Justfile build

test-on-chain:
    @echo '{{BOLD + CYAN}}▶ on-chain · testing · Aiken{{NORMAL}}'
    @just -f on-chain/Justfile test

# --- Off-chain (MeshJS) ---
build-off-chain:
    @echo '{{BOLD + CYAN}}▶ off-chain · building · MeshJS{{NORMAL}}'
    @just -f off-chain/Justfile build

test-off-chain:
    @echo '{{BOLD + CYAN}}▶ off-chain · testing · MeshJS{{NORMAL}}'
    @just -f off-chain/Justfile test

# --- Devnet (Yaci DevKit) ---
test-integration:
    @echo '{{BOLD + CYAN}}▶ devnet · integration test · Yaci DevKit{{NORMAL}}'
    @just -f devnet/Justfile test

# --- Aggregate tasks ---
build: build-on-chain build-off-chain
    @echo '{{BOLD + GREEN}}✓ Build complete{{NORMAL}}'

# Build the blueprint first (consumers read ../blueprint/plutus.json), then run
# each component's tests in role order. A fullstack `protocol` component is the
# blueprint producer, so it builds and tests first.
test: build-on-chain test-on-chain test-off-chain test-integration
    @echo '{{BOLD + BLACK + BG_GREEN}}  ✓  All tests passed  {{NORMAL}}'

clean:
    just -f on-chain/Justfile clean
    just -f off-chain/Justfile clean
    just -f devnet/Justfile clean
    rm -f blueprint/plutus.json
    @echo '{{BOLD + GREEN}}✓ Clean complete{{NORMAL}}'

# Frontend (Vite + React + MeshJS). Needs frontend/.env.local with a preprod
# provider key (see frontend/.env.example).
frontend:
    @cd frontend && if [ ! -d node_modules ]; then npm install --no-fund --no-audit --loglevel=error; fi
    @cd frontend && npm run dev

frontend-build:
    @cd frontend && if [ ! -d node_modules ]; then npm install --no-fund --no-audit --loglevel=error; fi
    @cd frontend && npm run build

# Demo without a browser wallet: build the frontend and serve it with a
# server-side PREPROD signer (the deploy wallet in off-chain/.env.local).
# The judge clicks Enroll/Claim/Unlock; no CIP-30 extension is needed.
# TESTNET ONLY. The mnemonic stays in .env.local; never commit it.
demo:
    @node scripts/sync-demo-campaign.mjs
    @cd frontend && npm run build
    @node server/demo.mjs
