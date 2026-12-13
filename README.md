# Tracción — vested incentive campaigns on Cardano

> **Repository note.** This project was registered in the kickoff form under
> `bondedcode`. While waiting for the final submission form — expecting to
> provide the definitive repository URL there — we renamed the repository to
> `traccion` to match the product name adopted on day one. Minutes later the
> organizers clarified that repository names should not change. We therefore
> restored this `bondedcode` repository with the same code and history; the
> hosted demo continues to be served from `traccion`. Both repositories contain
> the same code at the submitted commit `33ff6a7`.

**Tracción** is a vested incentive campaign engine for Cardano. A protocol or
DAO configures a campaign once — reward asset and budget, reward per
participant, qualifying asset and lock amount, enrollment deadline, lock period
and vesting schedule. Participants lock the qualifying asset; the campaign
creates a position and a ContractsLibrary **linear vesting** UTxO for the
reward. Rewards vest over time; participants claim vested rewards and unlock
the principal after the lock period. The owner closes the campaign after the
enrollment deadline and recovers the unallocated budget.

The dashboard attributes **TVL, rewards allocated, vested and claimed** to each
campaign, on-chain and publicly.

One credential can enroll **once per campaign**: the campaign datum keeps an
`enrolled` set and rejects a second enrollment. Each enrollment is a
**position** with its own lock and vesting, and its receipt NFT (asset name =
credential hash). The validator requires the receipt in the position on
enrollment and requires burning it on unlock.

## Live demo

**Hosted demo:** <https://traccion-demo.onrender.com/> — with no CIP-30 wallet it
**starts in demo mode**: no wallet, no extension, no setup. The create form also
works there through the demo signer.

**Local, one command:** `just demo` → <http://localhost:4173> (inside WSL on
Windows; it builds the frontend and starts the signer; see the notes below).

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
traccion/
├── Justfile                    # build / test / clean / frontend / demo
├── .env                        # shared connection seam (public values only)
├── on-chain/                   # Aiken: campaign.ak, receipt.ak, scaffold gift card
├── off-chain/                  # MeshJS: campaign.ts, campaign-cli.ts, Settings/scaffold
├── devnet/                     # Yaci DevKit: scaffold end-to-end test
├── blueprint/                  # CIP-57 Plutus blueprint (Docker needs it)
├── frontend/                   # Vite + React + MeshJS dashboard
├── server/                     # server-side demo signer (preprod)
├── docs/                       # pitch, deployment and security docs
├── Dockerfile                  # hosted demo image
└── render.yaml                 # Render Blueprint
```

The `cardano-init` scaffold's gift card example (`giftcard.ak` and the gift-card
parts of `off-chain/`) is kept because `just test` runs the scaffold's devnet
end-to-end test. It is **not** the product; Tracción is the campaign engine.

## Run it

| Path | How | Needs |
|---|---|---|
| **Hosted demo (judges)** | the URL at the top | nothing — it starts in demo mode |
| **Local demo** | `just demo` → <http://localhost:4173> | `off-chain/.env.local` with `DEMETER_API_KEY` + `MNEMONIC` |
| **Wallet dev server** | `just build` then `just frontend` → <http://localhost:5173> | a preprod provider key and a CIP-30 wallet |

Build and test everything:

```bash
just build    # on-chain first (writes blueprint/plutus.json), then off-chain
just test     # Aiken checks + off-chain tests + Yaci devnet end-to-end
```

`just frontend` is the Vite dev server, **not** the judge path: judges use the
hosted demo or `just demo`. Both consume the off-chain library from
`off-chain/dist`, so run `just build` once after cloning. On Windows the Node
toolchain lives in WSL, so run `just build`, `just test` and the demo inside
WSL.

### Judge tour (60 seconds)

1. Open the **hosted demo** (link in the submission form) or run `just demo` and
   open `http://localhost:4173`.
2. With no CIP-30 wallet installed, the demo **starts in demo mode by itself**;
   otherwise click **Try it — no wallet needed**.
3. Press **Enroll** on `TRACE25` (open until 2026-12-15 20:03 UTC). Every browser
   gets its own demo credential, so enrollment is not a one-shot: the timeline
   shows build → fund → sign → submit → confirm and ends with the tx hash on
   Cardanoscan; the numbers refresh from the chain (one more position, more TVL,
   more allocated).
4. Press **Claim** and then **Unlock** on `TRACE26`, a campaign seeded with nine
   vesting positions for exactly this: each judge session claims and unlocks
   one. `TRACE20` keeps six positions for the TVL view.
5. Every card states its state and dates. Actions that cannot run **yet**
   (enrollment closed, nothing vested, still locked) are disabled and say
   exactly when they open; if a transaction fails, the timeline stops at the
   real step with the validator's reason.

### Frontend hosting

The dashboard has three views: **Campaigns** (live campaigns, metrics and
actions), **For protocols** (`#protocols`: value proposition, pricing with a fee
calculator, and the launch steps) and **Create campaign** (`#create`: a CIP-30
wallet form that builds, signs and submits a campaign, then registers it in the
dashboard through `POST /api/campaigns`; the server verifies the campaign UTxO
on-chain and appends it atomically). The dashboard **auto-detects the browser language** (English/Spanish), has an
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
CIP-30 wallet. `server/demo.mjs` signs `enroll` / `claim` / `unlock` with
**preprod credentials** and returns the tx hash. Every transaction is real and
verifiable on Cardanoscan.

Because the campaign allows **one enrollment per credential**, the server gives
each browser session its **own throwaway preprod key** (brewed in memory, never
logged or persisted; the session cookie only carries an opaque id). The first
`Enroll` funds that credential from the demo wallet and enrolls it, so a second
judge is never told "already enrolled". For `Claim`/`Unlock`, the server uses
the session's own position when it has one, then a pool of pre-seeded accounts
derived from the deploy mnemonic (`DEMO_LANES`); `TRACE26` holds nine such
positions. The deploy mnemonic stays on the server, never in the browser or the
repo.

#### Create a campaign from the UI

`#create` validates the terms, previews the maximum positions and TVL, then
creates the campaign. Two signers:

- **CIP-30 wallet** (protocol owner): builds and signs in the browser, then
  registers the deployment with `POST /api/campaigns`.
- **Demo signer** (no wallet or extension): the hosted server builds, signs and
  submits with the preprod demo wallet via `POST /api/create-campaign`; the
  campaign owner is the demo wallet. This is what makes the form usable on the
  hosted URL with no key in the bundle.

The server verifies the campaign UTxO on-chain (NFT + datum + address), rejects
duplicates and appends atomically. On a static host without the API, the
campaign is saved in the browser only (the chain is the source of truth).

#### Recommended: hosted demo

Open the **Live demo** URL (top of this README or the submission form). With no
CIP-30 wallet installed the dashboard **starts in demo mode automatically**;
otherwise press **“Try it — no wallet needed”** (“Probar en modo demo”). Then
**Enroll** on `TRACE25`. No extension, no `.env`, no setup. The free host may sleep: the first load can take ~1 minute.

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
   **last four campaigns** to `frontend/public/campaigns.json`.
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
| `PORT` / `HOST` / `DEMO_LIMIT` | host env | Server bind/limit (optional; defaults `4173` / `0.0.0.0` / `300`). |
| `DEMO_CAMPAIGNS` | host env | How many campaigns the server serves (default `5`). |
| `DEMO_LANES` | host env | Pre-seeded pool accounts for claim/unlock (default `8`). |
| `DEMO_SESSION_ACTIONS` / `DEMO_SESSION_MAX` / `DEMO_SESSION_TTL_MINUTES` | host env | Per-session limits (defaults `12` / `80` / `720`). |

#### Hosting

Run `just demo` on the host (or `node server/demo.mjs` after the build) with
the env above; bind `0.0.0.0:4173` behind HTTPS/reverse proxy. The judges use
the URL. **Testnet only.** The mnemonic is server-side, never in the browser or
the repo.

#### Notes

- The demo server serves the campaigns in `off-chain/campaigns.json` (up to
  `DEMO_CAMPAIGNS`) and `just demo` syncs the same list to the frontend. The
  committed set lets a judge exercise every action: `TRACE24` is open until
  2026-12-14 20:41 UTC, `TRACE25` until **2026-12-15 20:03 UTC**, `TRACE26` is
  the **claim/unlock pool** (nine vested positions seeded; eight still claimable, each session consumes one),
  and `TRACE20` shows a populated six-position campaign for TVL.
- Each card shows its real state (`Enrollment open` / `Enrollment closed`) and
  the exact dates; an action that is not available yet is disabled with the
  date it opens, and a failing transaction stops at the real step with the
  validator's reason instead of pretending to work.
- The CIP-30 path remains for users with Eternl/Lace; the demo mode is the
  fallback for reviewers without extensions.
- Preprod inclusion is usually under a minute, but under load it has taken
  5–10 minutes. The job keeps waiting up to 10 minutes and the dashboard up to
  15; the tx hash and its Cardanoscan link stay on screen the whole time.
- Before reporting success the server checks the action's **effect** on the
  campaign (participants, claimed or TVL). A transaction included in a block but
  rejected by the script is reported as an error, not as confirmed.
- `off-chain/seed-lanes.mjs` seeds the claim/unlock pool: it funds accounts
  1..N derived from `MNEMONIC` and enrolls them before the campaign's lock time.
  `off-chain/seed-positions.mjs` does the same with random throwaway wallets
  (used for `TRACE20`).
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
| Campaign script address (one per campaign) | TRACE20 `addr_test1wzeyqhdz3u7g6e00qa6qx456az0g55mlpzp5pjk09mys6hql8t0mn` · TRACE24 `addr_test1wpa7v5rd7z4s0jqsg2pl6q55zck2ghkyw0u08mdhtelnnxql7klmk` · TRACE25 `addr_test1wz8hsnwvhqnlsgefx059cp3y7g0uw4g84xhshhkvt0zfwmq2gx4mn` · TRACE26 `addr_test1wr9xwuv78f0ne97nkzatgg33jkczy7hk7y7cu56t46nyqnc476leu` |
| Populated campaign (TRACE20, 6 positions) | `50778789f485f2926525d2fef5a220c7f1544201e15022800ca50f7d54524143453230` |
| TRACE20 create tx | `7ee9b2454282a7e3ebb86bb4c4a9b537d1cfb5fc87d70dd11f559cb163a757ca` |
| TRACE20 enroll txs | demo `8eef92ac669ac051b522f5481f41acb07a645ecf335fa9162a29272717ff735f` · fleet `d608ae8a18a439cb070ad7cf8fb84e674704dda678bd74d93e0fd0efc6dcdca2`, `674ad7a3427b5183c18e3d07d964771bafaeb9649d88492202444dcab18cb06f`, `e35c012f9edd5642fad16df047d6168a572a3c9dcc5db04eea931e8144604207`, `856f795192295559b367894de153d993eb2251ff274680437caf6d387023241a`, `7a66f68c0585284c06de4c31dbc6bf6f3c4c28c7f3b2e2d6bc5be5a8ed4ebbad` |
| Open campaign until 14 Dec (TRACE24) | `a2b550f71e52aeae775c042c55dac68f2895db4fbd9cc33060fae9c954524143453234` |
| TRACE24 create tx | `87afe103be9834e2388181c59cea71cbb1c8321b489b600819034b19cd5592ea` |
| TRACE24 enroll tx (hosted) | `b820b729dfa32cef7dca3a64dc2b92cfbfb6d2e616c3e4580b9aeb3294c1ec1d` |
| Open campaign until 15 Dec + video (TRACE25) | `8190d7abf2b1db7cff9fd9e205c063c621ecb9ba13ce3d0ebd67dce954524143453235` |
| TRACE25 create tx | `0a26191a7196ffb36eff830482e0a6db942d9657f7dd7d40eb43d9526523cd60` |
| TRACE25 enroll tx | _reserved for the video and judges_ |
| Claim/unlock pool (TRACE26, 9 positions) | `609c13c609db4e4caadc607612dce4b650b77e3fa42e92a55e5c2ec254524143453236` |
| TRACE26 create tx | `6de6fb323432cc5d8c9fca423c06d8d6a980d4c0f85ac141adb7bb9ce12f4906` |
| TRACE26 enroll txs | `4f7f62532d7d315be713a0f21fdad650a242470fd31f71ccd0b917173ebf3b84`, `a27df1be568e418cdbcb696bba66e6e4be1de61dc4b160e01b7bfc862b8b3662`, `14a152e285e9a43ea6813b8286b890e14460902dc4e3939458044bc4da30fc9d`, `a8321bb553c8604d67ab0da9c20e1f7e7e041732e9bcadaef9c8bcb211674069`, `fe261d7f4c9922fb2acdb358b85b822eef7d6dee5ccc6cfd4a5dba1e54226115`, `0dc417229678c42698c8d4e32a24f04f4357f2623bfa63c51fab606a38e0a0a2`, `d76d2e60de83949790c812a70d91cddcc07ffd0059ee4cc0285994d8589ca26b`, `37946597716c5701b4c5500e3de78f25b9e5a343938d5718f2c0bc6ab4e27a78`, `7b1f3f6ac22732617532f91b7bead6ec45cbb5745d9660a2b193ff28d47625a2` |
| TRACE26 claim txs | `e33c10c482257dd723e2f88edfe973130d51d690579059b9d56c0c7020bb8425`, hosted `b3ce8207f47ba72dd7a330fc21cd2e0349dfc1a0b3fd68e0272c77a01d9c6d98` |
| TRACE26 unlock tx | `824e4f25811b7a3e0ec3931ed3c6d5f4366a6b94cc88a5925cb0faba92c111f8` |
| Lifecycle evidence (TRACE27, current validator) | `824093276696061ce8096bfffe0b0d06a5b638de5bd41524d8143ff154524143453237` |
| TRACE27 address | `addr_test1wp5992ezvw2tyn5w0uxadzw0vyq59j82svas4nau5tfe88qg3yskv` |
| TRACE27 create tx | `f358d2259d0dd9d76344d5f3cd9dc9265036231df175e33f759be51a06df11c4` |
| TRACE27 enroll tx | `17087994e77ab7e33d5e994db5a5c33b61832967793702070039a6caa6e3dcab` |
| TRACE27 claim tx | `7056e80747aefe5c39564f18086c4c6e47bc565806102415fcc1f99cbd5b0001` |
| TRACE27 unlock tx | `05dc2d649aba319f0a1f159f86608dbf6eebfc23faa0ab657025e2c7263b784d` |
| TRACE27 close tx | `9abd4ee00535d1c1ae7a79448442176e2d356732a25e3a5138f49502fc152ba4` |
| Reward token (TIDE) policy | `28e2a1936c7be1c9aee0de18bcd65671f60db520d72f59e590cfd0bf` |
| Lock token (LOCK) policy | `483126afd0064c940833bf272e336cb5a1bff2d439c47864dad77a03` |

The committed set is the live dashboard story: open enrollment in `TRACE24` and
`TRACE25`, nine positions seeded in `TRACE26` for claim/unlock, and six
positions of TVL in `TRACE20`. The full lifecycle on the current validator is
`TRACE27` (create → enroll → claim → unlock → close). The
Settings instance above is the ContractsLibrary instance the campaigns read
for `pause_protocol`.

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
- `Enroll` mints exactly the enrolling credential's receipt and no other
  receipt-policy asset; `Close` mints no receipt at all. The receipt policy's
  weaker campaign-input rule is therefore tightened by the campaign validator.
- Closing preserves the campaign NFT and pays the remaining budget to the owner.
- The state output never keeps less ADA than it had, so an enrollment cannot
  route the campaign's min-ADA to the caller. The off-chain builder reserves
  **10 ADA** in the state UTxO: the `enrolled` set lives in its datum, so
  min-ADA grows with each enrollment (~5.7k lovelace per credential) and the
  reserve covers ~1,000 credentials, past the transaction-size limit.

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

- `on-chain/validators/campaign.ak`: **43 unit tests** (4 happy paths, 39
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
  | Receipt minted in a close transaction | `fail_close_mints_receipt` |
  | Receipt minted for another credential during enroll | `fail_enroll_mints_other_receipt` |
- `on-chain/validators/receipt.ak`: **6 tests** for the receipt policy (mint,
  burn, campaign binding, authorization, quantity).
- `on-chain/validators/giftcard.ak`: the scaffold's 7 tests (kept for the
  devnet end-to-end path).
- `aiken check`: 56 checks, 0 errors, 0 warnings (43 campaign, 6 receipt, 7 gift card).
- `just test` includes the Yaci devnet end-to-end test.

Build and verify the whole stack:

```bash
just build   # on-chain blueprint, then the off-chain library
just test    # Aiken checks + off-chain tests + ephemeral devnet e2e
```

## Team

**Alexey Fernández Suárez** — solo. 20 years in software; AI Engineering and
Data Science; Python, JavaScript, SQL. New to Cardano; built with the official
Cardano/Aiken/Mesh/ContractsLibrary tooling.

## Links

- Repository: <https://github.com/AlexeyFernandezSuarez/traccion>
- Hosted demo: <https://traccion-demo.onrender.com/>
- Hackathon: <https://alwaystrue.io/hackathon>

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

Demo hosteada: <https://traccion-demo.onrender.com/> · Repo: <https://github.com/AlexeyFernandezSuarez/traccion>.
