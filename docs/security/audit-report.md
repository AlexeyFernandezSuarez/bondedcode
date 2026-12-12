# Security review — Tracción campaign engine

Internal review, **not an external audit**. Scope: the validators this project
wrote, the off-chain builders that use them, and the demo signer. ContractsLibrary
(`linear_vesting`, `Settings`, `authorization`) is pre-release, reused as-is and
out of scope beyond how it is composed.

- **Reviewed commit:** the commit tagged `submission`.
- **Network:** preprod only. No mainnet deployment.
- **Method:** threat model → invariant → negative test; `aiken check`; full
  `just test` (off-chain + Yaci devnet end-to-end); a clean-clone run.

## 1. Components in scope

| Component | File | Notes |
|---|---|---|
| Campaign validator | `on-chain/validators/campaign.ak` | New: state, positions, enroll/close/unlock, `enrolled` set |
| Receipt policy | `on-chain/validators/receipt.ak` | New: one receipt NFT per (campaign, credential) |
| Campaign NFT policy | `on-chain/validators/policy_nft.ak` | Scaffold one-shot policy, reused |
| Off-chain builders | `off-chain/src/campaign.ts` | Datum encoding, receipt mint/burn |
| Demo signer | `server/demo.mjs` | Testnet-only server-side signing |

## 2. Findings

| # | Finding | Severity | Status |
|---|---|---|---|
| 1 | `Enroll` did not constrain the ADA of the campaign state output; an enrollee could route the campaign's min-ADA to their change. | Low (≈0.8 tADA per campaign, testnet) | **Fixed**: `lovelace_of(state_output) >= lovelace_of(self_input)`; test `fail_enroll_drains_campaign_ada` |
| 2 | `Close` could pay the owner less ADA than the state held. | Low | **Fixed**: same constraint on the owner output; test `fail_close_drains_campaign_ada` |
| 3 | Repeat enrollment: the original design allowed one wallet to open several positions. | Medium (product semantics) | **Resolved by design**: `enrolled` set in the datum; one enrollment per credential, permanently; test `fail_enroll_same_user_twice` |
| 4 | Receipt NFTs could be minted outside an enrollment or by another credential. | Medium | **Fixed**: the policy still requires the campaign-state input and the named credential's authorization, and the campaign validator now mints **only the enrolling credential's receipt** on `Enroll` and **no receipt** on `Close`; tests `fail_mint_without_campaign_input`, `fail_mint_unauthorized`, `fail_burn_unauthorized`, `fail_mint_wrong_quantity`, `fail_close_mints_receipt`, `fail_enroll_mints_other_receipt` |
| 5 | Permissionless campaign creation: no factory or on-chain allowlist. | Medium (phishing) | **Accepted residual risk**: the dashboard shows a curated list and every card prints the campaign address and NFT; a factory/allowlist is roadmap |
| 6 | Campaign datum grows with the `enrolled` set, so the state UTxO's min-ADA grows with every credential (~5.7k lovelace each). | Medium (campaign bricks mid-cohort) | **Fixed**: the builder reserves **10 ADA** in the state UTxO (≈1,000 credentials, past the transaction-size limit) and `Close` preserves the state's ADA; `fail_close_drains_campaign_ada` covers the close side |
| 7 | External audit absent; ContractsLibrary is pre-release and unaudited. | Medium | **Accepted**: documented in README and threat model; first 30-day milestone |
| 8 | The off-chain `enrolled` set appended the credential, while Aiken's `list.push` prepends. Every enrollment after the first failed the datum equality on preprod (unit tests did not exercise the encoded datum). | High (participants could not enroll) | **Fixed**: the builder prepends; verified by enrolling five distinct credentials on `TRACE20` (six positions). |
| 9 | Seeding a nine-position pool hit the growing min-ADA at the seventh enrollment: a fixed 3 ADA state output no longer met the ledger minimum, and the builder refused the transaction. | High (campaign stops accepting enrollments) | **Fixed**: see finding 6 (10 ADA reserve). Reproduced on preprod and re-run successfully through nine positions in `TRACE26`. |

## 3. Invariants and tests

The full attack → test matrix lives in `docs/security/threat-model.md` §5. The
short version:

- campaign NFT identity on every state transition;
- the state output holds exactly `budget − allocated` of the reward asset;
- the state output keeps at least the input's lovelace (finding 1);
- one enrollment per credential, permanently (`enrolled` set);
- one position + one vesting UTxO per enrollment, with matching terms;
- deadlines and lock times enforced with validity ranges;
- owner-only close, after `end`; participant-only unlock, after `unlock_at`,
  for the full principal;
- receipt mint requires the campaign input; burn requires the credential.

`aiken check`: **56 checks, 0 errors, 0 warnings** — 43 campaign tests, 6 receipt
tests, 7 gift-card (scaffold) tests.

## 4. Evidence

```bash
# on-chain
just -f on-chain/Justfile test        # or: aiken check
# off-chain
just -f off-chain/Justfile test
# full stack, including the Yaci devnet end-to-end test
just test
# clean clone
git clone https://github.com/AlexeyFernandezSuarez/bondedcode.git /tmp/traccion
cd /tmp/traccion && just build && just test
```

Preprod evidence (hashes and policy IDs) is in the README's “Preprod deployment”
table. The uniqueness/receipt path was exercised on preprod: `TRACE20` enrolled
six distinct credentials (one position each, second enrollment of the demo
credential rejected), `TRACE26` enrolled nine and served claim/unlock, and
`TRACE27` covers the full lifecycle on the current validator (create → enroll
→ claim → unlock → close).

## 5. Limitations

- **Receipt policy binding.** `receipt_policy` is a campaign validator
  parameter, so the campaign script hash (and its address) commits to it; the
  datum no longer chooses it. Uniqueness also uses the `enrolled` set.
- No formal verification; invariants are tested, not proven.
- No external audit. The validator is small, but the composition with
  ContractsLibrary inherits its beta status.
- The demo signer holds a testnet wallet on the host. It is testnet-only, rate
  limited (`DEMO_LIMIT`, per-action cooldown) and never exposes the mnemonic to
  the browser; rotate the provider key and drain the wallet after judging.
- The dashboard reads preprod through an indexer; stale data is possible, but the
  transactions are verifiable on-chain.
- The owner chooses the campaign terms; participants rely on them being public
  before enrollment (the dashboard shows every date and amount).
