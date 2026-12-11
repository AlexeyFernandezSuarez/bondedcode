# Feature 002 — Vested Incentive Campaigns

- **Status:** in progress
- **Owner:** Alexey Fernández Suárez
- **Hackathon:** Cardano DevX 2026 (10–13 Dec)
- **Repo:** https://github.com/AlexeyFernandezSuarez/bondedcode
- **Category:** Vested reward campaigns (Vesting · Event-triggered assets)
- **Gap closed:** AlphaGrowth Cardano DeFi audit §2.3 — Advanced incentive
  campaign engine (E1, 28.8/100; zero campaign/attribution engines on Cardano).

## Problem

Cardano protocols spend tokens on incentives but cannot configure a campaign,
attribute the capital it attracted, account for the spend verifiably, or report
it publicly. Distribution tools only dispense tokens. The result is mercenary
liquidity and unauditable spend.

## Users

- **Campaign owner:** protocol / DAO with an incentive budget.
- **Participant:** user who locks a qualifying asset to join the campaign.
- **Observer / judge:** anyone reading the public dashboard and on-chain state.

## Product

A campaign engine where an owner configures a campaign once:

- reward asset and budget;
- reward per participant;
- qualifying asset and lock amount;
- enrollment deadline, lock period, vesting schedule;
- a unique campaign NFT as the on-chain identity.

A participant enrolls by locking the qualifying asset. The campaign mints a
position (the locked asset) and a **linear vesting** UTxO from ContractsLibrary
for the reward. Rewards vest over time; the participant claims vested rewards
and unlocks the principal after the lock period. The owner closes the campaign
after the enrollment deadline and recovers the unallocated budget.

Because the locked positions and vesting UTxOs are on-chain and tagged with the
campaign NFT, the dashboard can attribute TVL, rewards allocated, vested and
claimed to each campaign: the four capabilities the audit found missing.

## Requirements

### Functional

- **FR-1** Owner creates a campaign: mints a unique campaign NFT, locks the
  reward budget, writes the campaign datum.
- **FR-2** Participant enrolls before the deadline: locks exactly the qualifying
  asset amount; campaign creates a position and a ContractsLibrary linear
  vesting UTxO for the reward.
- **FR-3** Participant claims vested rewards through the library's vesting
  validator.
- **FR-4** Participant unlocks the principal after `lock_until`.
- **FR-5** Owner closes the campaign after `end`, recovering the unallocated
  reward budget and the campaign NFT.
- **FR-6** `Settings.pause_protocol` blocks new enrollments; claims and unlocks
  remain available.
- **FR-7** Off-chain CLI: create, enroll, claim, unlock, close, status.
- **FR-8** Frontend: campaign list/detail, live TVL, rewards allocated/vested/
  claimed, cost per TVL, and the action buttons against preprod.

### Security

- **SR-1** The campaign NFT is unique and required in the campaign state UTxO.
- **SR-2** The campaign config is immutable across enrollment.
- **SR-3** `allocated + reward_per_user <= budget`; the state UTxO always holds
  exactly `budget - allocated` of the reward asset.
- **SR-4** Enrollment requires the participant's authorization (key signature
  or script withdraw-0).
- **SR-5** Only the owner can close; only after `end`.
- **SR-6** Only the position's participant can unlock; only after `unlock_at`.
- **SR-7** The vesting UTxO must match the campaign's reward asset, amount,
  beneficiary, locker, and schedule.
- **SR-8** A wallet may enroll more than once: each enrollment is a separate
  position with its own lock and vesting. Uniqueness per user is not enforced;
  the position is the accounting unit. The `participants` counter counts
  positions.
- **SR-8b** A position and a vesting output must each be created exactly once per
  enrollment (no double allocation).
- **SR-9** Closing preserves the campaign NFT (no duplicate state) and pays the
  remaining reward budget to the owner.

## Data model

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

pub type CampaignState {
  Campaign(CampaignDatum)
  Position(PositionDatum)
}

pub type CampaignRedeemer {
  Enroll { user: Credential }
  Close
  Unlock
}
```

## Time model

- `end <= vest_start`: enrollment closes before vesting starts, so every
  participant has the same schedule.
- `vest_start < vest_end < vest_recovery`: the library's linear vesting
  precondition.
- `end <= lock_until`: the principal is locked at least through enrollment.
- All times are POSIX milliseconds.

## Non-goals (MVP)

- Pro-rata reward weighting by TVL (stretch: `reward_per_unit`).
- Early-exit clawback (stretch: a custom position wrapper).
- CIP-113 transferable campaign certificates (stretch).
- Multiple concurrent campaigns in one frontend view (the CLI can create many;
  the demo shows one or two).
- Mainnet.

## Acceptance criteria

- `aiken check` green with unit tests for enroll/close/unlock and failures.
- `just build`/`just test` green, including devnet e2e.
- One campaign created, enrolled, claimed and closed on preprod; tx hashes and
  addresses in README.
- Frontend runs against preprod with one command and a provider key.
- Dashboard shows TVL, allocated, vested, claimed and cost per TVL.
- Pitch ES/EN with the business model (2% of campaign budget + analytics SaaS).
