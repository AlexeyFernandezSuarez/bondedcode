# 03 — Architecture and security

## 1. Overview

Tracción is a vested incentive campaign engine. The protocol configures a
campaign; the participant locks an asset; the campaign creates a position
(on-chain attributed TVL) and a ContractsLibrary linear-vesting UTxO for the
reward; the participant claims vested rewards and unlocks the principal; the
owner closes and recovers the unallocated budget.

```
┌─────────────────────────────── Cardano preprod ───────────────────────────────┐
│                                                                              │
│  campaign script (Aiken)                                                      │
│   ├── Campaign UTxO  ── datum: config + budget/allocated/participants + NFT   │
│   └── Position UTxO  ── datum: campaign id + user + lock asset/amount + time  │
│                                                                              │
│  linear_vesting script (ContractsLibrary)                                     │
│   └── Vesting UTxO   ── beneficiary + locker + reward bundle + schedule       │
│                                                                              │
│  Settings script (ContractsLibrary, precompiled in @contracts-library/meshjs) │
│   └── Settings UTxO  ── { pause_protocol }  (read as reference input)         │
│                                                                              │
│  policy_nft script (one-shot) ── campaign NFT, unique campaign identity       │
│  test_token script (one-shot) ── demo reward token                            │
└──────────────────────────────────────────────────────────────────────────────┘
             ▲                    ▲                         ▲
             │                    │                         │
      MeshJS off-chain      Vite/React dashboard     ContractsLibrary
      (create/enroll/       (TVL, allocated,        (lockParts / claimParts /
       claim/unlock/close)   vested, claimed)        Settings builders)
```

## 2. Contracts: reused vs new

### Reused (ContractsLibrary, unmodified)

- `contracts_library/vesting/linear` — the linear vesting validator and its
  off-chain `lockParts` / `claimParts`. The schedule and remainder rules are the
  library's; we do not reimplement vesting.
- `contracts_library/settings` — the typed Settings validator, deployed with
  `@contracts-library/meshjs`; the campaign reads `pause_protocol` as a
  reference input.
- `contracts_library/authorization.is_authorized` — pluggable key/script
  credentials for the owner and participants.

### New

- `on-chain/validators/campaign.ak` — campaign state, positions, enrollment,
  close, unlock, and the invariants.
- `off-chain/src/campaign.ts` — parameterisation, datums, transactions, status.
- `off-chain/src/campaign-cli.ts` — CLI.
- `frontend/` — dashboard and actions.
- `on-chain/validators/receipt.ak` — per-(campaign, credential) receipt NFT.
  The campaign validator requires it in the position on enroll and requires the
  burn on unlock; the `enrolled` set enforces uniqueness.
- `on-chain/validators/test_token.ak` — demo reward token (one-shot).

### Scaffold

- `on-chain/validators/giftcard.ak` — the `cardano-init` example; kept because
  `just test` runs the devnet end-to-end test.
- `on-chain/validators/policy_nft.ak` — the scaffold's one-shot policy, reused
  for the campaign NFT.

## 3. Data model

```aiken
pub type CampaignDatum {
  owner: Credential,
  nft_policy: PolicyId, nft_name: AssetName,
  reward_policy: PolicyId, reward_name: AssetName,
  reward_per_user: Int,
  budget: Int, allocated: Int, participants: Int,
  lock_policy: PolicyId, lock_name: AssetName,
  lock_amount: Int, lock_until: Int,
  vest_start: Int, vest_end: Int, vest_recovery: Int,
  end: Int,
}

pub type PositionDatum {
  campaign_nft_policy: PolicyId, campaign_nft_name: AssetName,
  user: Credential,
  lock_policy: PolicyId, lock_name: AssetName,
  lock_amount: Int, unlock_at: Int,
}

pub type CampaignState { Campaign(CampaignDatum) Position(PositionDatum) }
pub type CampaignRedeemer { Enroll { user: Credential } Close Unlock }
```

Times are POSIX **milliseconds**. `end <= vest_start < vest_end <
vest_recovery`, and enrollment must finish before `end` and `lock_until`.

## 4. Flows

### Create campaign
1. The owner picks the seed UTxO and the campaign name.
2. The one-shot policy mints the campaign NFT.
3. A campaign UTxO is created at the script address with the reward budget, the
   NFT and the datum.

### Enroll
1. The participant signs (or authorizes through a script).
2. The campaign UTxO is spent; Settings is read as a reference input and must
   have `pause_protocol = false`.
3. The transaction creates:
   - the updated campaign UTxO (`allocated += reward`, `participants += 1`,
     same config and NFT, exact remaining reward);
   - the `Position` UTxO with the locked principal;
   - the ContractsLibrary `Vesting` UTxO with the reward and schedule.
4. The validator requires exactly one position and one vesting per enrollment.

### Claim
1. The participant uses ContractsLibrary's `claimParts` with the vesting UTxO.
2. The library validator computes the vested amount and returns the remainder to
   the script.

### Unlock
1. After `unlock_at`, the participant spends the `Position`.
2. The principal goes to the participant; the validator requires their
   authorization.

### Close
1. After `end`, the owner spends the campaign UTxO.
2. The owner receives the remaining budget and the NFT; existing positions and
   vestings remain valid.

## 5. Invariants

- **I1** The campaign UTxO carries exactly one campaign NFT; the NFT is unique
  and preserved on every transition; only `Close` moves it to the owner.
- **I2** On `Enroll`, every configuration field is immutable; only `allocated`
  and `participants` change.
- **I3** `allocated + reward_per_user <= budget`; the state holds exactly
  `budget - allocated`.
- **I4** `Enroll` requires the participant's credential (key signature or
  script withdraw-0).
- **I5** Exactly one position and one vesting per enrollment; the vesting
  matches asset, amount, beneficiary, locker and schedule.
- **I6** Only the owner closes, and only at/after `end`.
- **I7** Only the participant unlocks, and only at/after `unlock_at`.
- **I8** `pause_protocol = true` blocks new enrollments; claims and unlocks stay
  available.
- **I9** Campaign and position are distinct datum variants at the same script;
  each redeemer accepts only its variant.
- **I10** Time sanity: `end <= vest_start < vest_end < vest_recovery`; the
  enrollment interval is strictly before `end` and `lock_until`.

## 6. Threats and mitigations

| Threat | Impact | Mitigation | Test |
|---|---|---|---|
| Fake campaign UTxO without the NFT | Fake drain / confused dashboard | NFT required; one-shot | `fail_enroll_without_nft`* |
| Change config on enroll | Redirect rewards | Full-record equality `{ ..c, allocated, participants }` | `fail_enroll_wrong_*` |
| Over-allocation | Promise more than the budget | `allocated + reward_per_user <= budget` + exact balance | `fail_enroll_budget_exhausted` |
| Double allocation | Two rewards for one lock | `list.count` of position/vesting outputs == 1 | `fail_enroll_wrong_lock_amount` |
| Wrong vesting | Reward to the wrong person/asset/time | Exact `VestingDatum` equality and amount | `fail_enroll_wrong_vesting_beneficiary` |
| Unauthorized enroll | Impersonate the participant | `is_authorized(user, ...)` | `fail_enroll_without_user_signature` |
| Late enroll | Dilute the campaign | `is_entirely_before(validity_range, end/lock_until)` | `fail_enroll_after_end` |
| Pause bypass | Enroll while paused | Settings reference input + `!pause_protocol` | `fail_enroll_paused` |
| Early close | Cut the campaign window | `is_entirely_after(validity_range, end - 1)` | `fail_close_before_end` |
| Non-owner close | Budget theft | `is_authorized(owner, ...)` | `fail_close_wrong_owner` |
| Early unlock | Principal before the lock | `is_entirely_after(validity_range, unlock_at - 1)` | `fail_unlock_before_time` |
| Non-participant unlock | Principal theft | `is_authorized(p.user, ...)` + user output | `fail_unlock_wrong_user` |
| Redeemer/datum confusion | `Unlock` on a campaign | `expect Campaign(c)` / `expect Position(p)` | `fail_enroll_with_position_datum` |
| Settings spoofing | Fake pause | Policy + token name as parameters; NFT read by the library | Settings tests |
| NFT duplication | Two campaign states | Ledger uniqueness + state with exactly 1 NFT | `fail_enroll_without_nft`* |
| Min-ADA / rounding | Lock below the agreed amount | `>= lock_amount`; exact reward quantities | `fail_enroll_wrong_lock_amount` |

\* Covered by the campaign tests or by the library's Settings tests.

## 7. Tests and evidence

- `on-chain/validators/receipt.ak`: **6 tests** (mint, burn, campaign binding, authorization, quantity).
- `on-chain/validators/campaign.ak`: **41 tests** (happy: enroll, close, close
  after allocations, unlock; negative: paused, no signature, after `end`, budget
  exhausted, wrong lock, wrong vesting beneficiary, wrong datum variant, close
  before `end`, close wrong owner, unlock before time, unlock wrong user).
- `aiken check`: **54 checks, 0 errors, 0 warnings**.
- `just test`: includes the scaffold's devnet end-to-end test.
- Preprod evidence: see the README table (filled after the final run).

## 8. Preprod deployment

| Item | Value |
|---|---|
| Network | preprod |
| Settings launch tx | `958ac6d312145f003f6cbb0048f93c2e833f92b84b00c05bd1fbc9e08f336609` |
| Settings state | `pause_protocol = false` |
| Campaign script address | `addr_test1wpkqlugv7767wlvjc9q3gtqcgnuuc2fyx8emc08cltzs2zcd4p83p` |
| Active campaign (DEMO) | `378c0bdc404243789174e5b061ff743db50f6bc156b3029c06096d1c44454d4f` |
| DEMO create / enroll tx | `69f695ae…04b8` / `ec07dd6c…2104` |
| Reward token (TIDE) policy | `28e2a1936c7be1c9aee0de18bcd65671f60db520d72f59e590cfd0bf` |
| Lock token (LOCK) policy | `483126afd0064c940833bf272e336cb5a1bff2d439c47864dad77a03` |
| CAMP3 lifecycle tx | create `f42af6c4…334f`, enroll `14391045…e373`, claim `b6a9ffd8…83b0`, unlock `eff1c6df…379d`, close `5034a784…1e84` |

## 9. Limitations and residual risks

- The owner chooses the terms and can close after `end`; the dashboard makes
  them public before enrollment.
- `pause_protocol` only blocks enrollments; claims/unlocks stay open by design.
- The dashboard reads preprod through Demeter/Blockfrost; a malicious indexer
  could show stale data, but transactions are verified on-chain.
- `contracts-library-aiken v0.1.0` and `@contracts-library/meshjs 0.2.0` are beta
  and unaudited; versions are pinned.
- No formal verification; invariants are tested, not proven.
- Preprod only; not mainnet-ready, no audit.
