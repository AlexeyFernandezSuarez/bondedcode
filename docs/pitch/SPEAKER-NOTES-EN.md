# Speaker notes — Tracción pitch (20 minutes)

Deck: `Traccion-Pitch-EN.pdf` (13 slides, 16:9). Target: **18 minutes + 2 for
buffer**. Times are cumulative.

The recorded call is in English. If you must speak Spanish, present with the
English slides (roberm's guidance) and keep the numbers in English.

---

## 0:00 — Slide 1 · Title

> “I'm Alexey, and this is Tracción. In one sentence: Cardano protocols spend
> tokens on incentives and cannot prove what those tokens bought. Tracción turns
> that budget into a campaign with vested rewards, on-chain attribution and a
> public record. It is live on preprod today, built with cardano-init and
> ContractsLibrary.”

Do not read the stats. Point at them: five campaigns served, the test count,
and the fact that this category did not exist.

## 0:45 — Slide 2 · Problem

> “Incentive spend is the biggest unmeasured line in DeFi. A protocol sends
> tokens to a liquidity program; the liquidity arrives, farms the reward and
> leaves when the reward stops. Nobody can say which campaign produced which TVL,
> so the next budget is a guess.”

Then the audit:

> “This is not my opinion. AlphaGrowth's September audit scores Cardano DeFi at
> 51.3 out of 100, and the lowest category is incentives and points: 28.8. It
> found four tools that dispense tokens and **zero** engines that configure a
> campaign, attribute the TVL, account for the rewards or report the result.”

Close the slide with the buyer's question: “I spent 100,000 tokens; what did I
get?”

## 3:00 — Slide 3 · Product

Walk the five boxes with one sentence each. Emphasise the two ideas:

> “The unit is the campaign, not the token transfer. And the campaign is a public
> record: the state UTxO holds exactly the budget minus what was allocated, and
> the validator enforces it.”

## 6:00 — Slide 4 · On-chain design

> “The new layer is small on purpose: campaign state, positions and the
> lifecycle. Vesting is ContractsLibrary's linear vesting, untouched. Settings is
> ContractsLibrary's Settings, read as a reference input. That is the correct use
> of the toolkit: compose, don't fork.”

Name the invariants without reading all five: NFT identity, the accounting
equation, one position + one vesting UTxO per enrollment, deadlines, owner-only
close.

## 8:30 — DEMO (4 minutes, the most important part)

1. Open the hosted URL (or `just demo` → `http://localhost:4173`).
2. With no CIP-30 wallet installed the page is **already in demo mode** (if a
   wallet is present, click **Try it — no wallet needed**). Say: “the server signs
   preprod transactions; no extension, no setup for the judges.”
3. On **DEMO24** (open) press **Enroll**. Every browser gets its own demo
   credential, so the same click works for every judge. Narrate the timeline as
   it moves: building → funding → signing → submitting → confirming → confirmed.
4. Point at the tx hash and open Cardanoscan. Then back: the numbers on the card
   changed because the dashboard re-read the chain.
5. On **DEMO26** (the seeded claim/unlock pool) press **Claim**, then
   **Unlock**. Say: “This is the lifecycle working, not a mock.” Each browser
   gets its own demo credential, so Enroll is repeatable for every judge.
6. Point at **Claim** on DEMO24: it is disabled, with a tooltip that says when
   vesting starts. “The UI does not let you start a transaction that cannot
   succeed; the date is on the card.” If a transaction does fail (for example the
   wallet has no position), the timeline stops at the real step with the
   validator's reason.

**If the demo fails** (cold start, provider down): stay on slide 5, use the
screenshot, and read the hashes: DEMO26 create `c45e844a…`, enroll
`50e56365…`, claim `dac5a89e…`, unlock `6cdfc7c7…`; DEMO24 create
`a355a91b…`, hosted enroll `4e941449…`; DEMO20 create `0ed9b39e…`, enroll
`cccfd753…`. The README lists the full table. Say: “the transactions are public; we can verify
them together after the call.”

## 12:30 — Slide 6 · Defensibility

> “Streaming tools move tokens. Merkle drops distribute once. Points live
> off-chain. None of them answers 'which campaign paid for this TVL?' on-chain.
> That is the primitive: attribution plus accounting, composable by any
> protocol.”

## 14:30 — Slide 7 · Security

> “The threat model lists what an attacker would try: fake campaign UTxOs, double
> claim, budget inflation, unauthorized close, paused protocol. Each maps to a
> validator rule and a test. 54 Aiken checks (41 campaign + 6 receipt), the devnet e2e
> suite. There is no admin key over user funds: the owner can close and recover
> the unallocated budget, nothing else.”

## 16:00 — Slide 8 · Business model

> “The fee is a fraction of a budget the protocol already spends: 2% of the
> campaign budget, plus a SaaS tier for reporting. A $250k campaign is $5,000. Ten
> protocols at $250 a month is $30k a year before campaign fees. These are
> illustrative prices, not projections — the point is that the buyer already has
> the budget line; we make it accountable.”

If asked about willingness to pay: the alternative is a bespoke contract plus an
audit, or continuing blind.

## 18:00 — Slide 9 · Go to market

Beachhead: Cardano DEXs and lending markets with live incentive programs.
Channel: ecosystem partners and the protocols' own communities. First milestone is
one pilot campaign with a published cost per TVL.

## 19:00 — Slide 10 · Evidence

List only what exists: three preprod campaigns, the full lifecycle with hashes,
`just build` and `just test` from a clean clone, the hosted demo.

## 19:30 — Slide 11 · Roadmap and ask

> “30 days: one design partner, one mainnet campaign, an external review. 90
> days: ten campaigns and the analytics API. What I'm asking for: the Foundation's
> $5k to ship, mainnet support for the audit and launch, and two design partners
> willing to publish their numbers.”

## 20:00 — Slides 12–13 · Close

> “Every campaign is a public record of what the liquidity cost. That is the
> product. Thank you.”

---

## Q&A — short answers

**“Isn't this just Sablier/Streamflow?”**
They stream tokens to a beneficiary. There is no campaign object, no attribution
of TVL, no budget accounting, no reporting. We reuse a vesting validator; the
product is the campaign layer around it.

**“Why would a protocol pay 2%?”**
Because they already spend 100% on rewards with no measurement. The fee buys the
report they need to defend the next budget, without writing and auditing a
contract.

**“What stops a copy?”**
Nothing in the code; the moat is execution and data. Being first with a public,
comparable record of campaign performance is the asset. We are also composing
with ContractsLibrary, so the switching cost for a protocol is the campaign
history.

**“Is it audited?”**
No. The validator is small and tested, the threat model is public, and an
external review is the first 30-day milestone. We do not custody user funds: the
principal returns to the participant after the lock.

**“Mainnet?”**
Preprod today, by hackathon rule. The campaign validator has no mainnet-specific
dependency; the work is the audit and a design partner.

**“What is the hardest part?”**
Attribution semantics: deciding what counts as TVL for a campaign and keeping the
accounting invariant honest under every path. That is enforced on-chain, not in a
database.

**“Solo team?”**
Yes. On-chain, off-chain, frontend, devnet and docs are in the repo and
reproducible. The next hire would be go-to-market, not engineering.
