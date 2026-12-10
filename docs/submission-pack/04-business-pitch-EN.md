# 04 — Business pitch and profitability

## 1. The opportunity in one sentence

Cardano protocols **spend tokens on incentives** but lack the infrastructure to
**measure, attribute and report** that spend. Tracción turns that spend into a
measurable campaign: vested rewards, on-chain attributed TVL and a public
dashboard. We charge per campaign and for analytics.

## 2. The problem (and why it hurts)

- **AlphaGrowth's** September 2026 audit scores Cardano **51.3/100**; the lowest
  category is **Incentives & points: 28.8/100** (Ethereum 90, Sui 37.5).
- It finds four tools that dispense tokens, but **no engine** with campaign
  configuration, on-chain attribution, verifiable reward accounting and public
  reporting. **Zero** campaign/attribution engines on Cardano.
- For a protocol: it pays incentives, attracts mercenary liquidity, cannot show
  which TVL it brought, and cannot justify the next budget.
- For the ecosystem: spend recirculates to wallets that already hold Cardano
  instead of acquiring new users.

## 3. The solution

Tracción is a vested incentive campaign engine:

1. The protocol configures a campaign (asset/budget, reward, qualifying asset,
   deadline, lock, vesting).
2. The user locks the asset; the campaign creates a **position** (attributed
   TVL) and a ContractsLibrary **linear vesting** UTxO.
3. The reward unlocks over time; the user claims vested rewards and recovers the
   principal.
4. The owner closes and recovers the unallocated budget.
5. The public dashboard shows TVL, allocated, vested, claimed and **cost per
   TVL**.

**The four capabilities the audit found missing** are covered: configuration,
on-chain attribution, verifiable accounting and public reporting.

## 4. Who pays

| Segment | Pain | Willingness to pay |
|---|---|---|
| DEX/lending protocols with incentives (Minswap, Sundae, Liqwid, Indigo) | Cannot attribute the TVL they attracted or justify the spend | 2% of campaign budget + SaaS |
| DAOs and new protocol launches | Need token distribution without mercenary liquidity | 2% + templates |
| Funds/analysts evaluating protocols | No comparable incentive data | Data/API subscription (phase 2) |

**Why us:** no custom contracts, vesting + attribution + dashboard out of the
box, and a public record their community/DAO can inspect. The alternative is a
bespoke contract (weeks of dev) or nothing (continue blind).

## 5. Revenue model

1. **Campaign fee: 2% of the budget** (deducted at create/fund).
   - $50k campaign → $1,000.
   - $100k campaign → $2,000.
   - $250k campaign → $5,000.
2. **Analytics SaaS:** $99/month per campaign or $499/month per protocol
   (dashboards, export, API, alerts).
3. **Distribution partnerships (phase 2):** fee per acquired user outside the
   ecosystem.

## 6. Unit economics

Conservative year-1 assumptions:

- 15 protocols on SaaS: 15 × $499 × 12 = **$89,820 ARR**.
- 30 campaigns/year, average budget $50k, 2% fee = **$30,000**.
- **Year-1 revenue: ~$120k**.
- Costs: infrastructure (Demeter/Blockfrost, hosting) ~$300/month; support/dev
  ~$2,000/month; **gross margin > 85%**.
- Operating break-even: ~10–12 paying protocols + 15 campaigns/year.

Year 2–3 scenario:

- 100 protocols × $499/month = **$598k ARR**.
- 200 campaigns × $100k × 2% = **$400k**.
- **~$1M ARR** with the same small team; the marginal cost of a campaign is
  near zero.

## 7. Market

- **TAM:** global crypto incentive and token-distribution spend. Merkl and
  Turtle Club exist because demand is real; incentive spend is a standard DeFi
  budget line.
- **SAM:** Cardano protocols with active incentives. Cardano DeFi TVL is around
  **$67M** (audit snapshot); at 5–10% annual incentive spend, that is
  **$3.4–6.7M** of budget → **$68k–134k** of fee potential, plus SaaS. A small
  but real initial market that grows with TVL.
- **SOM year 1:** 10–15 protocols and 20–30 campaigns with design partners.
- **Expansion:** the engine logic is chain-agnostic; after Cardano, EVM/Solana
  and creator incentive verticals.

## 8. Competition and differentiation

| Competitor | What it does | What it does not do |
|---|---|---|
| Merkl / Turtle Club (EVM) | Reward distribution and campaigns | Not on Cardano; no vesting + on-chain attribution + public accounting as a primitive |
| Galxe / Zealy | Quests and engagement campaigns | Do not measure attributed capital/TVL; no on-chain vesting |
| SundaeSwap Yield Farming v2 | Single-protocol farming | Not a multi-campaign engine with attribution/reporting |
| Sablier / Streamflow | Streaming/vesting | Not campaigns or TVL attribution |
| ReBond / CineWealth / Libertum | Revenue shares / RBF | Not incentive campaigns |

**Our wedge:** the only primitive that combines **campaign configuration +
vesting + on-chain TVL attribution + verifiable accounting + public reporting**,
Cardano-native and composed on ContractsLibrary.

## 9. Moat

- **Attribution data:** every campaign produces an on-chain history of TVL,
  rewards and retention; over time the "cost per TVL" benchmark becomes an
  asset.
- **Templates and integrations:** campaigns for DEXs, vaults, lending, launches;
  protocol integrations.
- **Switching costs:** once a protocol runs campaigns and reports to its DAO
  with our dashboards, migrating is costly.
- **Network effects:** more campaigns → more data → better benchmarks → more
  protocols.

## 10. Go-to-market

1. **Design partners (Q1 2026):** 3–5 Cardano protocols; a free pilot campaign in
   exchange for a case study and feedback.
2. **Case study:** "X protocol attributed $Y of TVL to a $Z campaign, at a cost
   per TVL of $W."
3. **Distribution:** Cardano Discord/X, Cardano Foundation/IOG, Demeter, office
   hours, grants.
4. **Self-serve:** templates and CLI; a protocol creates a campaign in minutes.
5. **Expansion:** other chains and verticals (creators, loyalty) after validating
   Cardano.

## 11. Roadmap

| Phase | What | When |
|---|---|---|
| MVP (hackathon) | Campaign, positions, vesting, dashboard, preprod | Dec 2026 |
| Pilot | 3–5 protocols, case studies, analytics | Q1 2026 |
| v1 | Pro-rata rewards by TVL, CIP-113 certificates, API, alerts | Q2 2026 |
| Mainnet | Audit, mainnet, distribution partnerships | Q3 2026 |
| Multi-chain | EVM/Solana, creator verticals | 2027 |

## 12. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Small Cardano TVL | Start with design partners; low cost base; multi-chain expansion |
| Protocol adoption | Free pilot + case study; integrate into their reporting workflow |
| Token/incentive regulation | Non-custodial; the protocol configures its terms; disclaimers |
| ContractsLibrary beta | Pinned versions; tests; documented risk |
| EVM competitors entering Cardano | Data/integration moat; be first and the local standard |

## 13. The ask

- **3–5 protocols** for Q1 2026 pilots.
- **Cardano Foundation "$5,000 to ship"**: audit + mainnet.
- **Demeter Pro / Always True support** for infrastructure and mainnet.
- **Introductions** to protocols with active incentives.

## 14. Profitability statement

Tracción charges per campaign (2% of the budget) and for analytics
($99–$499/month). With 10–15 protocols and 20–30 campaigns a year it covers
operating costs; with 100 protocols and 200 campaigns it reaches ~$1M ARR with a
small team. The product closes the gap the ecosystem audit ranks #1 in
incentives, using ContractsLibrary's contracts rather than an unvalidated new
primitive.

> Testnet prototype. Not financial advice, not a promise of returns.
