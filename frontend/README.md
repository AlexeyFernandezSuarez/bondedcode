# Frontend — Tracción campaign dashboard

React + Vite + MeshJS dashboard for the vested campaign engine. It runs against
**preprod** and satisfies the hackathon requirement: one documented command and
an externally supplied provider key (Blockfrost, Demeter, Koios or a local Yaci
devnet).

## Run

```bash
cp .env.example .env.local   # fill in one provider option
npm install
npm run dev
```

From the repository root:

```bash
just frontend
```

## What it shows

- Campaign list read from `public/campaigns.json` (written by the off-chain CLI).
- Per campaign: budget, allocated, participants, attributed TVL, vested and
  claimed rewards, and cost per unit of TVL.
- Participant actions: Enroll (lock the qualifying asset), Claim (vested
  reward), Unlock (principal).
- Protocol state: the ContractsLibrary Settings `pause_protocol` flag.
- ES/EN i18n: browser language detection (English by default for judges),
  persisted ES/EN toggle.

## Views

| Route | Purpose |
|---|---|
| `#campaigns` | Live campaigns, metrics and actions |
| `#protocols` | Value proposition, illustrative pricing and launch steps |
| `#create` | Campaign creation: CIP-30 wallet or the hosted demo signer |

## Demo mode

When the page is served by `server/demo.mjs` and no CIP-30 wallet is installed,
the dashboard starts in **demo mode**: the server signs real preprod
transactions with a per-session credential. `?demo=1` forces it; `?lang=en`
pins the language. No provider key or mnemonic is embedded in the bundle.
