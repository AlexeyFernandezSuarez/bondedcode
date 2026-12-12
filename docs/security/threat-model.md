# Threat model — Tracción campaign engine

> Scope: `on-chain/validators/campaign.ak`, the campaign NFT (`policy_nft.ak`),
> the ContractsLibrary `linear_vesting` and `Settings` validators it composes,
> and the off-chain/frontend that build the transactions.

## 1. Assets

1. **Campaign reward budget** — the reward asset locked in the campaign state
   UTxO. Must only leave through a valid enrollment (to a matching vesting UTxO)
   or the owner's `Close`.
2. **Participant principal** — the qualifying asset locked in a `Position` UTxO.
   Must only return to the participant after `unlock_at`.
3. **Campaign NFT** — the unique campaign identity. Must not be duplicated,
   burned by an attacker, or moved out of the campaign state except by `Close`.
4. **Settings UTxO** — the contracts-library `pause_protocol` flag. Must be the
   instance the campaign was parameterised with; must not be spoofed.
5. **Vesting rewards** — the ContractsLibrary vesting UTxO. Must match the
   campaign's reward asset, amount, beneficiary, locker and schedule.

## 2. Actors

- **Campaign owner** — protocol/DAO credential (key or script). Creates the
  campaign, funds the budget, closes after `end`.
- **Participant** — user credential (key or script). Enrolls, claims vested
  rewards, unlocks the principal.
- **Observer / dashboard** — reads chain state; no privileges.
- **Attacker** — may submit arbitrary transactions, create fake UTxOs at the
  script address, spoof datums/redeemers, reorder inputs/outputs, and try to
  reuse another campaign's NFT/vesting.

## 3. Trust assumptions

- The Cardano ledger enforces value conservation and NFT uniqueness.
- The contracts-library Settings validator (precompiled in
  `@contracts-library/meshjs`) correctly controls the `pause_protocol` flag and
  the Settings NFT.
- The contracts-library `linear_vesting` validator correctly enforces its
  schedule and remainder rules.
- The campaign owner is honest about the *business* terms it configures; the
  on-chain code enforces the terms it wrote, not their fairness.
- Preprod only. The library is pre-release and not audited.

## 4. Invariants

- **I1 — Campaign identity.** The campaign state UTxO carries exactly one
  campaign NFT. The NFT is unique (one-shot mint) and is preserved on every
  state transition; only `Close` moves it to the owner.
- **I2 — Immutable configuration.** On `Enroll`, every configuration field
  (owner, NFT, reward asset/amount, budget, lock asset/amount, times) is
  unchanged; only `allocated` and `participants` increase.
- **I3 — Budget conservation.** `allocated + reward_per_user <= budget`. The
  state UTxO holds exactly `budget - allocated` of the reward asset.
- **I4 — Participant authorization.** `Enroll` requires the participant's
  credential: a key signature or a script withdraw-0 (via
  `authorization.is_authorized`).
- **I5 — One allocation per enrollment.** Exactly one new `Position` output and
  exactly one vesting output are created; the vesting output is at the
  ContractsLibrary vesting script address and matches the campaign schedule.
- **I6 — Close is owner-only and late.** Only the owner credential can close,
  and only when the validity range is at/after `end`. The owner receives the
  remaining reward budget and the campaign NFT.
- **I7 — Unlock is participant-only and late.** Only the position's participant
  can unlock, and only at/after `unlock_at`; the principal goes to the
  participant.
- **I8 — Pause.** `Settings.pause_protocol = true` blocks new enrollments. It
  does not block claims or unlocks (users can always exit with what vested).
- **I9 — No double satisfaction.** The campaign state and the position are
  separate datum variants at the same script address, distinguished by their
  `CampaignState` constructor; each redeemer only accepts its variant.
- **I10 — Time sanity.** `end <= vest_start < vest_end < vest_recovery` and the
  enrollment interval is strictly before `end` and `lock_until`.

## 5. Threats and mitigations

Every attack in this table has a named negative test in
`on-chain/validators/campaign.ak`; `aiken check` runs all of them.

| Threat | Impact | Mitigation | Test(s) |
|---|---|---|---|
| Fake campaign UTxO without the NFT | Drain a fake budget / confuse the dashboard | `Enroll`/`Close` require the campaign NFT in the input; the NFT is one-shot | `fail_enroll_without_campaign_nft` |
| Campaign config changed during enrollment | Redirect rewards or extend the campaign | `c2 == { ..c, allocated, participants }` full-record equality | `fail_enroll_changes_reward_per_user` |
| Budget over-allocation | Campaign promises more than it holds | `allocated + reward_per_user <= budget` and exact state balance | `fail_enroll_budget_exhausted`, `fail_enroll_state_keeps_extra_reward` |
| Double allocation in one enrollment | Two rewards for one lock | `list.count` of position and vesting outputs == 1 | `fail_enroll_two_positions`, `fail_enroll_two_vesting_outputs`, `fail_enroll_without_vesting_output` |
| Wrong vesting terms | Reward unlocks to the wrong person, asset or time | Exact `VestingDatum` equality and exact reward amount | `fail_enroll_wrong_vesting_beneficiary`, `fail_enroll_vesting_short_by_one` |
| Unauthorized enrollment | Someone enrolls on behalf of a user | `is_authorized(user, signatories, withdrawals)` | `fail_enroll_without_user_signature` |
| Enrollment after the deadline | Late users dilute the campaign | `is_entirely_before(validity_range, end)` and `lock_until` | `fail_enroll_after_end`, `fail_enroll_position_wrong_unlock_at` |
| Pause bypass | Enroll while the protocol is paused | Read the Settings reference input; require `!pause_protocol` | `fail_enroll_paused` |
| Settings spoofing | Attacker supplies a fake Settings UTxO | Settings policy + token name are compile-time parameters; the reference input is required | `fail_enroll_without_settings_reference` |
| Owner closes early | Participants lose the campaign window | `is_entirely_after(validity_range, end - 1)` | `fail_close_before_end` |
| Non-owner closes | Budget theft | `is_authorized(owner, ...)` | `fail_close_wrong_owner` |
| Close returns the wrong amount | Owner takes unallocated + allocated budget | The owner output must hold exactly the input's remaining reward | `fail_close_wrong_remaining` |
| Participant unlocks early | Principal leaves before the lock | `is_entirely_after(validity_range, unlock_at - 1)` | `fail_unlock_before_time` |
| Non-participant unlocks | Principal theft | `is_authorized(p.user, ...)` and user output check | `fail_unlock_wrong_user` |
| Partial or wrong-asset unlock | Principal is short-changed | The output must hold `>= lock_amount` of the locked asset | `fail_unlock_partial_principal`, `fail_unlock_wrong_asset` |
| Redeemer/datum confusion | Run `Unlock` on a campaign or `Enroll` on a position | `expect Campaign(c)` / `expect Position(p)` | `fail_enroll_with_position_datum` |
| NFT duplication | Two campaign states | Ledger uniqueness + state output must hold exactly one NFT | `fail_enroll_duplicate_campaign_nft` |
| Skewed counters | Accounting diverges from activity | `allocated` and `participants` advance by exactly one reward | `fail_enroll_does_not_increment_participants`, `fail_enroll_budget_exhausted` |
| Position hijack | Claim a position that is not yours / not this campaign | `p == expected_position(c, user)` | `fail_enroll_position_for_another_user`, `fail_enroll_position_wrong_campaign_nft` |
| Zero-value campaign | Campaign that can never pay | `reward_per_user > 0` and `lock_amount > 0` | `fail_enroll_zero_reward` |
| Min-ADA / rounding | Locked principal below the intended amount | Exact asset quantities and `>= lock_amount` | `fail_enroll_wrong_lock_amount` |
| Campaign ADA drained on enrollment | The caller routes the campaign's min-ADA to their change | The state output keeps at least the input's lovelace | `fail_enroll_drains_campaign_ada` |
| Campaign ADA left behind on close | The owner output takes less lovelace than the state held | The owner output keeps at least the input's lovelace | `fail_close_drains_campaign_ada` |
| Same credential enrolls twice | Duplicate positions and rewards for one user | The `enrolled` set rejects a credential that is already there | `fail_enroll_same_user_twice` |
| Receipt minted outside an enrollment | Fake proof NFTs | The receipt policy requires a campaign-state input, and `Close` mints no receipt | `fail_mint_without_campaign_input`, `fail_close_mints_receipt` |
| Receipt minted/burned by another credential | Theft of the receipt | The asset name is the credential hash and must authorize; `Enroll` mints only the enrolling credential | `fail_mint_unauthorized`, `fail_burn_unauthorized`, `fail_enroll_mints_other_receipt` |
| Receipt with the wrong quantity | Duplicate receipts | Exactly one asset entry with quantity ±1 | `fail_mint_wrong_quantity` |
| Position without the receipt | An enrollment without proof | `Enroll` requires exactly one receipt in the position | `fail_enroll_without_receipt`, `fail_enroll_receipt_wrong_policy` |
| Unlock without burning the receipt | A receipt that outlives the position | `Unlock` requires mint −1 and no output keeps it | `fail_unlock_without_receipt_burn`, `fail_unlock_receipt_not_in_input`, `fail_unlock_wrong_receipt_asset` |

## 6. Test coverage

`on-chain/validators/campaign.ak` ships 43 unit tests: 4 happy paths and 39
negatives, at least one per attack in section 5.

| Attack (section 5) | Invariant | Tests |
|---|---|---|
| Fake campaign UTxO | the identity NFT is required in the state input and output | `fail_enroll_without_campaign_nft` |
| Budget inflation | the state holds exactly `budget − allocated` | `fail_enroll_state_keeps_extra_reward`, `fail_close_wrong_remaining` |
| Skewed counters | `allocated` and `participants` advance by exactly one reward | `fail_enroll_does_not_increment_participants`, `fail_enroll_budget_exhausted` |
| Steal a reward | the vesting UTxO matches user, asset, amount and schedule | `fail_enroll_wrong_vesting_beneficiary`, `fail_enroll_vesting_short_by_one` |
| Position hijack | the position belongs to the caller and to this campaign NFT | `fail_enroll_position_for_another_user`, `fail_enroll_position_wrong_campaign_nft` |
| Deadline bypass | the validity range ends before `end` and `lock_until` | `fail_enroll_after_end`, `fail_enroll_position_wrong_unlock_at` |
| Paused protocol | `pause_protocol` blocks enrollment | `fail_enroll_paused` |
| Unauthorized close | owner only, after `end` | `fail_close_wrong_owner`, `fail_close_before_end` |
| Unauthorized unlock | the participant only, after `unlock_at`, full principal | `fail_unlock_wrong_user`, `fail_unlock_before_time`, `fail_unlock_partial_principal`, `fail_unlock_wrong_asset` |
| Zero-value campaign | `reward_per_user > 0` and `lock_amount > 0` | `fail_enroll_zero_reward` |
| Wrong principal | the position locks exactly the campaign's amount | `fail_enroll_wrong_lock_amount` |
| Datum confusion | a position datum cannot be spent as campaign state | `fail_enroll_with_position_datum` |

`aiken check`: **56 checks, 0 errors, 0 warnings** (43 campaign, 6 receipt, 7 gift card). `just test` also runs the
scaffold's devnet end-to-end test. The final preprod run records the tx hashes as
evidence.

## 7. Residual risks

- **Owner discretion.** The owner chooses the campaign terms and can close after
  `end`; participants rely on the terms being fair. The dashboard makes them
  public before enrollment.
- **Pause scope.** `pause_protocol` only blocks enrollments; claims/unlocks stay
  open by design. A protocol that wants a full stop must use its own wrapper.
- **Indexer trust.** The dashboard reads preprod through Demeter/Blockfrost; a
  malicious indexer could display stale data, but the transactions are verified
  on-chain.
- **Pre-release dependencies.** `contracts-library-aiken v0.1.0` and
  `@contracts-library/meshjs 0.2.0` are beta and unaudited. Versions are pinned;
  the vesting/Settings risk is inherited.
- **Receipt policy binding.** `receipt_policy` is a campaign validator
  parameter: the campaign address commits to it. Uniqueness also uses the
  `enrolled` set.
- **Datum growth.** The `enrolled` set grows with every participant, so the
  state UTxO's min-ADA grows too. The off-chain reserves 10 ADA (enough for
  ~1,000 credentials, beyond the transaction-size limit) and the validator
  requires each state output to keep at least the input's lovelace. A campaign
  with an enormous list would need a larger reserve; it is a scaling limit, not
  a safety hole.
- **Permissionless campaign creation.** There is no factory or on-chain
  allowlist: anyone can deploy a campaign with their own NFT and terms. The
  dashboard mitigates it with a curated list and an on-chain verify line
  (campaign address + NFT) on every card, but a user can still interact with a
  campaign outside the list. A factory/allowlist is roadmap.
- **Uniqueness is per credential, not per wallet.** A script credential can
  enroll once; a wallet that controls several credentials can enroll each.
- **No formal verification.** The invariants are tested, not proven.
- **Preprod only.** Not mainnet-ready; no audit.

## 8. Out of scope

- Mainnet deployment and economic parameters.
- Pro-rata reward weighting by TVL (stretch).
- Early-exit clawback of unvested rewards (stretch).
- CIP-113 transferable campaign certificates (stretch).
- Legal/regulatory characterization of the reward asset.
