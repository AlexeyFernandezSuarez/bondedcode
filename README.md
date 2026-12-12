# Tracción — vested incentive campaigns on Cardano

> **Naming note.** The GitHub repository is `bondedcode` because that is the name
> the organizer approved keeping. The product is **Tracción** (working name): a
> vested incentive campaign engine for Cardano.

Tracción is an incentive campaign engine for Cardano. A protocol or DAO
configures a campaign once — reward asset and budget, reward per participant,
qualifying asset and lock amount, enrollment deadline, lock period and vesting
schedule. Participants lock the qualifying asset; the campaign creates a
position and a ContractsLibrary **linear vesting** UTxO for the reward. Rewards
vest over time; participants claim vested rewards and unlock the principal after
the lock period. The owner closes the campaign after the enrollment deadline and
recovers the unallocated budget.

The dashboard attributes **TVL, rewards allocated, vested and claimed** to each
campaign, on-chain and publicly.

One credential can enroll **once per campaign**: the campaign datum keeps an
`enrolled` set and rejects a second enrollment. Each enrollment is a
**position** with its own lock and vesting, and its receipt NFT (asset name =
credential hash). The validator requires the receipt in the position on
enrollment and requires burning it on unlock.

## Live demo

<!-- HOSTED_DEMO_URL: replace the placeholder with the Render URL before submitting. -->
**Hosted demo:** _pending deployment_ (`docs/DEPLOY.md`). With no CIP-30 wallet
installed it **starts in demo mode**: no wallet, no extension, no setup.

**Local, one command:** `node server/demo.mjs` → <http://localhost:4173> (run it
inside WSL on Windows; see the notes below).

## Why this exists

Cardano's DeFi audit (AlphaGrowth, September 2026) scores the ecosystem
**51.3/100**. The lowest category is **Incentives & points: 28.8/100**
(Ethereum 90, Sui 37.5). The audit found four distribution tools that dispense
tokens, but **no engine** that provides campaign configuration, on-chain
attribution of rewards to a campaign, verifiable reward accounting or public
campaign reporting — and it records **zero** independent campaign/attribution
engines on Cardano. Tracción is that engine.

The hackathon's own kickoff deck puts **Vested reward campaigns (Vesting ·
Event-triggered assets)** first and asks teams to *"build what the Cardano DeFi
ecosystem is missing, not a copy of what it already has."*

## What is on-chain

| Component | Responsibility | Source |
|---|---|---|
| `campaign` validator | Campaign state, enrollment, positions, close, unlock; reads `Settings` for pause | **New** (`on-chain/validators/campaign.ak`) |
| Campaign NFT (`policy_nft`) | Unique campaign identity; the attribution key | Scaffold one-shot policy, reused |
| `receipt` policy | One receipt NFT per (campaign, credential); the validator requires it in the position and requires the burn on unlock | **New** (`on-chain/validators/receipt.ak`) |
| `linear_vesting` | Vested reward claims | **ContractsLibrary**, reused as-is |
| `Settings` | Protocol pause (`pause_protocol`) | **ContractsLibrary**, deployed via `@contracts-library/meshjs` |
| `test_token` | Dev-only one-shot reward token for the preprod demo | New, demo tooling |

The campaign validator is the new logic. Vesting and Settings are
ContractsLibrary's: the off-chain uses the library's `lockParts` / `claimParts`,
and the campaign validator reads the library's Settings UTxO as a reference
input.

## Architecture

```
bondedcode/                     # repo name (historical)
├── Justfile                    # build / test / clean / frontend
├── AGENTS.md / CLAUDE.md       # AI-agent guidance (scaffold contract)
├── .env                        # shared connection seam
├── on-chain/                   # Aiken: campaign.ak, test_token.ak, scaffold gift card
├── off-chain/                  # MeshJS: campaign.ts, campaign-cli.ts, Settings/scaffold
├── devnet/                     # Yaci DevKit: scaffold end-to-end test
├── blueprint/                  # CIP-57 Plutus blueprint (build artifact)
├── frontend/                   # Vite + React + MeshJS dashboard
├── docs/                       # rules, security, submission pack
└── specs/features/002-vested-campaigns/
```

The `cardano-init` scaffold's gift card example (`giftcard.ak` and the gift-card
parts of `off-chain/`) is kept because `just test` runs the scaffold's devnet
end-to-end test. It is **not** the product; Tracción is the campaign engine.

## Run it

| Path | How | Needs |
|---|---|---|
| **Hosted demo (judges)** | the URL at the top | nothing — it starts in demo mode |
| **Local demo** | `node server/demo.mjs` → <http://localhost:4173> | `off-chain/.env.local` with `DEMETER_API_KEY` + `MNEMONIC` |
| **Wallet dev server** | `just frontend` → <http://localhost:5173> | a preprod provider key and a CIP-30 wallet |

Build and test everything:

```bash
just build    # on-chain first (writes blueprint/plutus.json), then off-chain
just test     # Aiken checks + off-chain tests + Yaci devnet end-to-end
```

`just frontend` is the Vite dev server, **not** the judge path: judges use the
hosted demo or `node server/demo.mjs`. On Windows the Node toolchain lives in
WSL, so run `just build`, `just test` and the demo server inside WSL.

### Judge tour (60 seconds)

1. Open the **hosted demo** (link in the submission form) or run `just demo` and
   open `http://localhost:4173`.
2. With no CIP-30 wallet installed, the demo **starts in demo mode by itself**;
   otherwise click **Try it — no wallet needed**.
3. The open campaign: press **Enroll**. The timeline shows build → sign →
   submit → confirm and ends with the tx hash on Cardanoscan; the numbers
   refresh from the chain (one more position, more TVL, more allocated).
4. `DEMO19` and `DEMO17` are closed and vested: **Claim** and **Unlock** succeed
   there (one campaign for the video, one for a judge).
5. Every card states its state and dates. Actions that cannot run **yet**
   (enrollment closed, nothing vested, still locked) are disabled and say
   exactly when they open; if a transaction fails, the timeline stops at the
   real step with the validator's reason.

### Frontend hosting

The dashboard has two views: **Campaigns** (live campaigns, metrics and
actions) and **For protocols** (`#protocols`: value proposition, pricing with a
fee calculator, and the launch steps). The dashboard **auto-detects the browser language** (English/Spanish), has an
ES/EN toggle persisted in `localStorage`, localizes dates/numbers, and is
**responsive** (mobile/tablet/desktop, iOS safe areas). No runtime dependencies.

Every action is **explained before and during**: a short line states what the
transaction does (amount, token, dates) and a live timeline shows *building →
signing → submitting → confirming → confirmed* with the tx hash and a
Cardanoscan link. If a step fails (e.g. claiming before anything vested), the
timeline stops at that step and shows the real reason — no invented progress.

`npm run build` (in `frontend/`) produces `frontend/dist`, plain static
HTML/CSS/JS. For a live URL there is a `Dockerfile` (dashboard + demo signer)
and a `render.yaml` Blueprint; see `docs/DEPLOY.md`. The image builds the
frontend **without** any `VITE_*` key, so no provider key or mnemonic ever
reaches the browser bundle. `vite.config.ts` uses `base: "./"` and the app fetches
`./campaigns.json`, so the same `dist` works at the domain root (Vercel) and
under a subpath (e.g. `https://host/traccion/`). Any static server works:
`npx serve frontend/dist`, `python3 -m http.server 4173 --directory frontend/dist`,
Nginx, Vercel. The provider key comes from `frontend/.env.example`; never commit
`.env.local` or a `dist` built with a real key.

### Demo without a browser wallet (judges)

The dashboard has a **server-side demo mode**: the browser does not need a
CIP-30 wallet. `server/demo.mjs` signs `enroll` / `claim` / `unlock` with a
**preprod wallet** and returns the tx hash. The mnemonic stays on the server.

#### Recommended: hosted demo

Open the **Live demo** URL (top of this README or the submission form). With no
CIP-30 wallet installed the dashboard **starts in demo mode automatically**;
otherwise press **“Try it — no wallet needed”** (“Probar en modo demo”). Then
**Enroll** on `DEMO18`. No extension, no `.env`, no setup. The free host may sleep: the first load can take ~1 minute.

`docs/DEPLOY.md` has the full recipe (Render Blueprint, Railway or plain
Docker), the exact environment variables and the security notes.

#### Run it locally (or host it)

1. **Root `.env`** (already committed): `CARDANO_NETWORK=preprod`; leave
   `INDEXER_URL` empty so the server uses Demeter/preprod.
2. **`off-chain/.env.local`** (gitignored; copy from `off-chain/.env.example`):

   ```bash
   cp off-chain/.env.example off-chain/.env.local
   ```

   Fill:

   ```dotenv
   DEMETER_API_KEY=<preprod Demeter key>
   MNEMONIC=<preprod deploy wallet words>
   # optional override for the demo signer:
   # DEMO_MNEMONIC=<another preprod wallet>
   # optional fallback if the primary provider rate-limits (HTTP 429):
   # FALLBACK_BLOCKFROST_PROJECT_ID=<preprod Blockfrost project id or URL>
   ```

   The demo server retries transient provider errors with exponential backoff
   and jitter; when `FALLBACK_BLOCKFROST_PROJECT_ID` (or
   `BLOCKFROST_PROJECT_ID`) is set, a rate-limited primary provider falls back
   to Blockfrost. The API reports which signer served each step.

   `MNEMONIC` must be a **preprod test wallet** with tADA (fees) and the
   campaign tokens (TIDE/LOCK) if it will enroll. The committed demo uses the
   deploy wallet.
3. **`frontend/.env.local`** (gitignored; copy from `frontend/.env.example`):

   ```bash
   cp frontend/.env.example frontend/.env.local
   ```

   Fill one:

   ```dotenv
   VITE_BLOCKFROST_PROJECT_ID=<preprod project id>
   # or
   VITE_DEMETER_BLOCKFROST_URL=https://<key>.cardano-preprod.blockfrost-m1.demeter.run/api/v0
   # or VITE_KOIOS_TOKEN=<token>
   ```

   This is for the dashboard's read-only status. The server uses the
   off-chain key, not this one.
4. Make sure `off-chain/settings.json` (ContractsLibrary Settings) and
   `off-chain/campaigns.json` exist. They are committed; `just demo` copies the
   **last campaign** to `frontend/public/campaigns.json`.
5. Run:

   ```bash
   just demo
   ```

   Open `http://localhost:4173`, click **“Probar en modo demo (sin wallet)”**,
   then Enroll/Claim/Unlock.

#### Environment variables

| Variable | File | Purpose |
|---|---|---|
| `CARDANO_NETWORK` | `.env` (root) | `preprod`. |
| `INDEXER_URL` | `.env` (root) | Empty = Demeter/preprod; set = local Yaci. |
| `DEMETER_API_KEY` | `off-chain/.env.local` | Provider key for the server signer. |
| `MNEMONIC` | `off-chain/.env.local` | Preprod test wallet that signs demo txs. |
| `DEMO_MNEMONIC` | host env | Optional override for the signer. |
| `VITE_BLOCKFROST_PROJECT_ID` / `VITE_DEMETER_BLOCKFROST_URL` / `VITE_KOIOS_TOKEN` | `frontend/.env.local` | Read-only dashboard provider. |
| `PORT` / `HOST` / `DEMO_LIMIT` | host env | Server bind/limit (optional; defaults `4173` / `0.0.0.0` / `60`). |

#### Hosting

Run `just demo` on the host (or `node server/demo.mjs` after the build) with
the env above; bind `0.0.0.0:4173` behind HTTPS/reverse proxy. The judges use
the URL. **Testnet only.** The mnemonic is server-side, never in the browser or
the repo.

#### Notes

- The demo server serves the **2 most recent** campaigns in
  `off-chain/campaigns.json` (`DEMO_CAMPAIGNS` changes the count) and
  `just demo` syncs the same list to the frontend. The committed set is built
  so every action can be exercised: `DEMO18` is **open for enrollment until
  2026-12-15 19:45 UTC**, and `DEMO19`/`DEMO17` are closed with a vested position
  each (one for the video, one for a judge).
- Each card shows its real state (`Enrollment open` / `Enrollment closed`) and
  the exact dates; an action that is not available yet is disabled with the
  date it opens, and a failing transaction stops at the real step with the
  validator's reason instead of pretending to work.
- The CIP-30 path remains for users with Eternl/Lace; the demo mode is the
  fallback for reviewers without extensions.
- If the demo button does not appear, `/api/health` is not reachable: the
  server is not running or the route is blocked.

### Preprod campaign flow

```bash
# 1. contracts-library Settings (once per network)
just -f off-chain/Justfile settings-init 0

# 2. Reward token for the demo (one-shot policy)
just -f off-chain/Justfile campaign "mint-test --token TIDE --quantity 1000000"

# 3. Create a campaign
just -f off-chain/Justfile campaign "create \
  --reward-policy <policy-id> --reward-name TIDE \
  --reward-per-user 100 --budget 10000 \
  --lock-amount 5000000 \
  --lock-minutes 30 --vest-start-minutes 31 --vest-end-minutes 90 \
  --recovery-minutes 120 --end-minutes 30"

# 4. Join, claim, unlock, close, inspect
just -f off-chain/Justfile campaign "enroll"
just -f off-chain/Justfile campaign "claim"
just -f off-chain/Justfile campaign "unlock"
just -f off-chain/Justfile campaign "close"
just -f off-chain/Justfile campaign "status"
```

`INDEXER_URL` in `.env` empty means "use the public provider" (Demeter/preprod
with `DEMETER_API_KEY`). `just -f devnet/Justfile dev` sets it for a local Yaci
devnet. Never hand-edit the connection URLs.

## Pitch

The pitch PDF is **mandatory** and due by **2026-12-14 end of day UTC** (the
organizers said the 15th is already the 15th in Asia; presentations, if
shortlisted, happen on the 15th). It is already in the final commit.

`docs/pitch/Traccion-Pitch-EN.pdf` is the 13-slide deck (16:9, English) and
`docs/pitch/SPEAKER-NOTES-EN.md` is the 20-minute script with the demo walkthrough
and Q&A. The source is `docs/pitch/pitch-en.html`; regenerate with
`scripts/build-pitch.ps1`.

## Preprod deployment

| Item | Value |
|---|---|
| Network | preprod |
| Settings launch tx | `958ac6d312145f003f6cbb0048f93c2e833f92b84b00c05bd1fbc9e08f336609` |
| Settings state | `pause_protocol = false` |
| Campaign script address (one per campaign) | DEMO17 `addr_test1wq6xph7q4723swgzm7czh22e8wwdhga52z9fczmcf0x898gdhp5eq` · DEMO19 `addr_test1wrpcg38hww3s69zrutfgrvr3dpe3aqj6jchkhy0jpjsjepccefgd4` · DEMO18 `addr_test1wznmmhn3q88shah3azz4ps584wk4r9u9vl8er02dzq9dtsc9e4vh8` |
| Vested campaign for the video (DEMO17) | `ce14ced42d70858da91f4be969a59e666255e3f8354138c130a72ba244454d4f3137` |
| DEMO17 create tx | `f77b6f88579aca896feb599e314cbe8953e5b9de677d5059dbefc3446d575c76` |
| DEMO17 enroll tx | `3fdecfb6b5c7bb94c8a4720edbc5ec93fc5b8ab6896ded38c3f971b803cc8ab7` |
| Vested campaign for judges (DEMO19) | `21528d01888d07ea235a261b51b7c0145083404935ddbe6527717ca644454d4f3139` |
| DEMO19 create tx | `2f180c747bed034678ea4e56230ae70109e5ef49a24003802c96960972bd7ef0` |
| DEMO19 enroll tx | `a80fe477088ff1328a771064910cbc979f37566b0e7c68eac91f6be16649bef2` |
| Open campaign (DEMO18) | `851578b2fd7193494a0206385b8c9da12e3d53ceff5fbd396ca9d9b444454d4f3138` |
| DEMO18 create tx | `3afb6c634f02c55c9b6e24d138b2fe67a239540b0e2a0a250318dc2ba874071a` |
| DEMO18 enroll tx | `b771571f05d4755362d42d5cd3a1ee8c14ffb1828ace8e136b9fe362155f9302` |
| Full lifecycle (DEMO16) | `be8eef8ac21b166d6ccb8ddd770988056bcfb0f8a7bd81db2507828344454d4f3136` |
| DEMO16 create tx | `c43044e93d50fc7a8bc8c026dc10b554ea80312729de4fd2622d235216fa236f` |
| DEMO16 enroll tx | `93de64e7d2777128f555c24578f827fbb09f662b2ba59a9749a6f495aa77667f` |
| DEMO16 claim tx | `c47944a57d263f23a19aacfc7a11b7baa2f22778d2d4b8800050d7be725f7749` |
| DEMO16 unlock tx | `79b6f9583ebf42c4de5541ac36931b7d12f613539488c0f1e7a73530c46249dd` |
| DEMO16 close tx | `ab0236b1d1ccb3aa6d3c769c48d2e4a743af72de6d059fdf27938d61323b5e19` |
| Earlier uniqueness test (DEMO7) | create `7a231d25…`, enroll `2c8fc1a7…`, claim `b770b8a1…`, unlock `38b1f954…` |
| Earlier batch (DEMO2) | `3d647ea3e1d1748c98859c8d312701d4c357564ed9cdf0c81b62516244454d4f32` |
| DEMO2 create tx | `8819b44bd5cbbdabc64436d201c7b00f0005b564efbdd4c99c3efcf78cd436f9` |
| DEMO2 enroll tx | `fd5775c54e5754f08c6df24c72e5505fc28581a9ca93f6d61f7c8ababc7700e5` |
| DEMO2 claim tx | `ced557b039f78d8b4a5dd5f1ae68df46a584a9fc2000841a8a44ccd8b63ee9f6` |
| DEMO2 unlock tx | `0a9f6eccf6cecaa8a7d795616e56440d15a08b33df6a9a1bedf5fcca3e206fc6` |
| Earlier batch (DEMO) | `378c0bdc404243789174e5b061ff743db50f6bc156b3029c06096d1c44454d4f` |
| DEMO create tx | `69f695aee23b55395a6670d782a2cbe94ed095236e2833a6eb675eedae3b04b8` |
| DEMO enroll tx | `ec07dd6c6777519a16bb280e00bbc6e9d71e3f48ae896918fc56a0bd2b692104` |
| Reward token (TIDE) policy | `28e2a1936c7be1c9aee0de18bcd65671f60db520d72f59e590cfd0bf` |
| Lock token (LOCK) policy | `483126afd0064c940833bf272e336cb5a1bff2d439c47864dad77a03` |
| CAMP3 create tx | `f42af6c429f4bfe3cc7d85117bbb3276d1c2fd41ccf6fa25bd9e89ed9dff334f` |
| CAMP3 enroll tx | `143910450c53610cdc74b6c66de3fb87eef0744f1690a054042e44c668b8e373` |
| CAMP3 claim tx | `b6a9ffd8be5dd87ae1e7c1d88b0648367271288ee7c18ff41ee54017ac8183b0` |
| CAMP3 unlock tx | `eff1c6dffe394d0da179bb64a5f910e02348516c542dc02e7386ff7fc7d3379d` |
| CAMP3 close tx | `5034a78421e25459cff8398d373c359fa7db080ebc39ada6fc861bdef51d1e84` |

The CAMP3 lifecycle is the end-to-end evidence (create → enroll → claim →
unlock → close); the DEMO18/DEMO19/DEMO17 set gives the dashboard three live
campaigns: one open for enrollment and two vested for claim/unlock. The Settings instance above is the
ContractsLibrary instance the campaign reads for `pause_protocol`.

The final commit is the one submitted to the hackathon, so this table is
updated from the final preprod run.

## ContractsLibrary usage (reused vs new)

**Reused, not modified**

- `contracts_library/vesting/linear` — the linear vesting validator and its
  off-chain `lockParts` / `claimParts`.
- `contracts_library/settings` — the Settings typed validator, deployed with
  `@contracts-library/meshjs`; the campaign reads `pause_protocol`.
- `contracts_library/authorization.is_authorized` — pluggable key/script
  credentials for the owner and participants.

**New**

- `on-chain/validators/campaign.ak` — campaign state, positions, enrollment,
  close, unlock, and the campaign invariants.
- `off-chain/src/campaign.ts` / `campaign-cli.ts`.
- `frontend/` — campaign dashboard and actions.
- `specs/features/002-vested-campaigns/` — the product spec.

## Security model

Full threat model: [`docs/security/threat-model.md`](docs/security/threat-model.md).

Core invariants:

- The campaign NFT is unique and required in the campaign state UTxO.
- The campaign configuration is immutable across enrollment.
- `allocated + reward_per_user <= budget`; the state UTxO always holds exactly
  `budget - allocated` of the reward asset.
- Enrollment requires the participant's authorization (key signature or script
  withdraw-0).
- Only the owner closes, and only after `end`.
- Only the position's participant unlocks, and only after `unlock_at`.
- The vesting UTxO matches the campaign's reward asset, amount, beneficiary,
  locker and schedule.
- Each enrollment creates exactly one position and one vesting UTxO.
- Closing preserves the campaign NFT and pays the remaining budget to the owner.

`Settings.pause_protocol` blocks new enrollments. Claims and unlocks remain
available while paused, so users can always exit with what they have vested.

Two deliberate limits:

- **Permissionless campaign creation.** There is no factory or on-chain
  allowlist: anyone can deploy a campaign with their own NFT and terms. The
  dashboard shows a **curated list** (`frontend/public/campaigns.json`, synced
  from `off-chain/campaigns.json`) and every card prints the campaign address and
  NFT so a user can verify it. A factory/allowlist is roadmap.
- **One enrollment per credential.** The `enrolled` set in the campaign datum is
  checked and extended on every enrollment; the receipt NFT (asset name =
  credential hash) is required in the position and must be burned on unlock.

## Tests

- `on-chain/validators/campaign.ak`: **41 unit tests** (4 happy paths, 37
  negatives). Each attack in the threat model maps to at least one test:

  | Attack | Tests |
  |---|---|
  | Fake campaign UTxO | `fail_enroll_without_campaign_nft` |
  | Config changed mid-enrollment | `fail_enroll_changes_reward_per_user` |
  | Budget inflation | `fail_enroll_state_keeps_extra_reward`, `fail_close_wrong_remaining` |
  | Skewed counters | `fail_enroll_does_not_increment_participants`, `fail_enroll_budget_exhausted` |
  | Double reward | `fail_enroll_two_positions`, `fail_enroll_two_vesting_outputs`, `fail_enroll_without_vesting_output` |
  | Steal a reward | `fail_enroll_wrong_vesting_beneficiary`, `fail_enroll_vesting_short_by_one` |
  | Position hijack | `fail_enroll_position_for_another_user`, `fail_enroll_position_wrong_campaign_nft` |
  | Deadline bypass | `fail_enroll_after_end`, `fail_enroll_position_wrong_unlock_at` |
  | Paused protocol | `fail_enroll_paused` |
  | Settings spoofing | `fail_enroll_without_settings_reference` |
  | NFT duplication | `fail_enroll_duplicate_campaign_nft` |
  | Unauthorized close | `fail_close_wrong_owner`, `fail_close_before_end` |
  | Unauthorized unlock | `fail_unlock_wrong_user`, `fail_unlock_before_time` |
  | Short-changed unlock | `fail_unlock_partial_principal`, `fail_unlock_wrong_asset` |
  | Zero-value campaign | `fail_enroll_zero_reward` |
  | Wrong principal | `fail_enroll_wrong_lock_amount` |
  | Campaign ADA drained on enroll | `fail_enroll_drains_campaign_ada` |
  | Campaign ADA left behind on close | `fail_close_drains_campaign_ada` |
  | Datum confusion | `fail_enroll_with_position_datum` |
  | Same credential enrolls twice | `fail_enroll_same_user_twice` |
  | Receipt minted without the campaign | `fail_mint_without_campaign_input` |
  | Receipt minted by another credential | `fail_mint_unauthorized` |
  | Receipt burned by another credential | `fail_burn_unauthorized` |
  | Receipt with the wrong quantity | `fail_mint_wrong_quantity` |
- `on-chain/validators/receipt.ak`: **6 tests** for the receipt policy (mint,
  burn, campaign binding, authorization, quantity).
- `on-chain/validators/giftcard.ak`: the scaffold's 7 tests (kept for the
  devnet end-to-end path).
- `aiken check`: 54 checks, 0 errors, 0 warnings (41 campaign, 6 receipt, 7 gift card).
- `just test` includes the Yaci devnet end-to-end test.

Run the security gate:

```bash
bash scripts/security-check.sh --full
```

## Team

**Alexey Fernández Suárez** — solo. 20 years in software; AI Engineering and
Data Science; Python, JavaScript, SQL. New to Cardano; built with the official
Cardano/Aiken/Mesh/ContractsLibrary tooling.

## Links

- Repository: <https://github.com/AlexeyFernandezSuarez/bondedcode>
- Hackathon: <https://alwaystrue.io/hackathon>
- Submission pack: [`docs/submission-pack/`](docs/submission-pack/)

> Testnet prototype. Not financial advice.

---

## Español

**Tracción** es un motor de campañas de incentivos con recompensas vestidas para
Cardano. Un protocolo configura una campaña (asset y budget de recompensa,
recompensa por participante, asset a lockear, plazo de inscripción, lock y
vesting). El participante lockea el asset; la campaña crea una posición y un
UTxO de **vesting lineal de ContractsLibrary**. Las recompensas se desbloquean
con el tiempo; el participante reclama lo vestido y desbloquea el principal. El
owner cierra la campaña y recupera el budget no asignado. El dashboard muestra
TVL atribuido, recompensas asignadas, vestidas y reclamadas.

El repo se llama `bondedcode` por indicación del organizador; el producto es
Tracción.
