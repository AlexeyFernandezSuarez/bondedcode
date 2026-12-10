# Tracción — incentives that stay

**Tagline:** *Incentive campaigns with vested rewards, on-chain attribution and public accounting.*

## The problem

Cardano protocols spend tokens on incentives but cannot:

- configure a campaign as a campaign;
- attribute, on-chain, the capital (TVL) that the campaign attracted;
- account verifiably for how much was allocated, vested and claimed;
- report it publicly to justify the spend.

**AlphaGrowth's** September 2026 Cardano DeFi audit records this as gap **§2.3
Advanced incentive campaign engine**: category **Incentives & points 28.8/100**
(Ethereum 90, Sui 37.5), with **zero** independent campaign/attribution engines
on Cardano. The result is mercenary liquidity: pay, don't measure, can't defend
the budget.

## The solution

**Tracción** is the missing campaign engine:

1. The protocol/DAO configures a campaign: reward asset and budget, reward per
   participant, qualifying asset, lock amount, enrollment deadline, lock period
   and vesting schedule.
2. The participant enrolls by locking the qualifying asset.
3. The campaign creates a **position** with the principal (on-chain attributed
   TVL) and a ContractsLibrary **linear vesting** UTxO for the reward.
4. The reward unlocks over time; the participant claims vested rewards and
   unlocks the principal after the lock.
5. The owner closes the campaign and recovers the unallocated budget.
6. The public dashboard shows attributed TVL, rewards allocated, vested and
   claimed, and **cost per TVL**.

The four capabilities the audit found missing are covered: campaign
configuration, on-chain attribution, verifiable reward accounting and public
campaign reporting.

## What is on-chain

| Component | Role | Source |
|---|---|---|
| `campaign` | Campaign state, positions, enroll, close, unlock | **New** (Aiken) |
| Campaign NFT | Unique identity; the attribution key | `policy_nft` one-shot (scaffold) |
| `linear_vesting` | Vested rewards | **ContractsLibrary**, reused |
| `Settings` | Protocol pause | **ContractsLibrary** |
| `test_token` | Demo reward token | Dev tooling |

## Why now / why this is not a clone

- The audit the judges use explicitly asks for this class of engine and records
  that **none exists on Cardano**.
- The kickoff deck's first category is **"Vested reward campaigns"** (Vesting ·
  Event-triggered assets).
- Merkl/Turtle exist on EVM; our differentiator is **vesting + on-chain TVL
  attribution + verifiable accounting + public reporting**, implemented
  Cardano-native on ContractsLibrary.
- We do not compete with DEXs, lending or stablecoins: we are the incentive
  layer those protocols need.

## Business model

- **2% of the campaign budget** (campaign fee).
- **Analytics SaaS:** $99/month per campaign or $499/month per protocol.
- **Distribution partnerships** (phase 2).
- Unit economics: a $100k campaign yields $2k; 20 campaigns/year = $40k+; 20
  protocols on SaaS = $120k ARR; low marginal cost.
- Initial customer: Cardano protocols with active incentives (Minswap, Sundae,
  Liqwid, Indigo) and new token launches.

## Security

- Unique, required campaign NFT; immutable configuration.
- `allocated + reward_per_user <= budget`; the state holds exactly
  `budget - allocated`.
- Only the owner closes, and only after `end`.
- Only the participant unlocks, and only after `unlock_at`.
- The vesting UTxO must match asset, amount, beneficiary, locker and schedule.
- One position and one vesting per enrollment; close preserves the NFT.
- Tests: 27 validator unit tests + 34 `aiken check` checks + devnet e2e.

## Demo

Create a campaign → enroll (lock 5 ADA) → see TVL/vested reward on the
dashboard → claim vested rewards → unlock the principal → close the campaign →
pause Settings and show that it blocks new enrollments without blocking claims.

## Team

**Alexey Fernández Suárez** — solo. 20 years in software; AI Engineering and
Data Science; Python/JavaScript/SQL. New to Cardano; built with the official
tooling (Aiken, MeshJS, ContractsLibrary, Yaci).

## Links

- Repository: <https://github.com/AlexeyFernandezSuarez/bondedcode>
- Event: <https://alwaystrue.io/hackathon>

> Testnet prototype. Not a regulated product, not financial advice.
