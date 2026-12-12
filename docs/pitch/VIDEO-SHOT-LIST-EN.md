# Video script — Tracción (3:00, English)

One screen recording, one voice, real preprod transactions. The goal is to make
the judges see three things in three minutes: **a real product**, **a real
market gap**, and **a real business**. Rehearse the clicks twice; the take that
ships should feel calm, not rushed.

**Recording setup**

- Demo server running (`just demo` in WSL) or the hosted URL
  <https://traccion-demo.onrender.com/>.
- Browser 1920×1080 at 100% zoom, bookmarks bar hidden (`Ctrl+Shift+B`), no
  other tabs, notifications off.
- `?lang=en&demo=1` on the URL so the first frame is already in English demo
  mode.
- Preprod can take minutes under load: record the full wait, then **speed up
  only the waiting** (4–8×) in the edit. Never cut the tx hash or the confirmed
  state.
- Backup if the network is unusable: use the confirmed hashes at the bottom of
  this file and say “these are the transactions from the rehearsal; they are
  public on Cardano preprod.”

| Time | Screen | Say (voice-over) |
|---|---|---|
| **0:00–0:12** | Dashboard hero, `TRACE25` and `TRACE26` cards visible. Slow push-in on the “Live on Cardano preprod” badge. | “Cardano has the liquidity, the wallets and the stablecoins. What it still lacks is the layer that makes incentives **stick**: a campaign engine that locks capital, vests the reward, and proves the result on-chain.” |
| **0:12–0:30** | Cut to a clean slide/overlay: “28.8 / 100 — Incentives & points” (AlphaGrowth, Sep 2026). Then back to the dashboard. | “AlphaGrowth's DeFi audit scores Cardano's incentive tooling at **28.8 out of 100** — the lowest category — and finds **zero** independent campaign and attribution engines. Protocols pay for liquidity with spreadsheets and snapshots. Tokens leave; nobody can prove what they bought.” |
| **0:30–0:50** | Scroll the `TRACE20` card: TVL, allocated, vested, claimed, cost per TVL. Hover each metric as you name it. | “Tracción is the missing engine. One campaign is one on-chain object: a reward budget, a qualifying asset to lock, a deadline, a lock period and a linear vesting schedule. Every participant gets a **position** and a **receipt NFT**. The dashboard reads the chain and reports **TVL attributed, rewards allocated, vested and claimed**, and the real **cost per unit of TVL**.” |
| **0:50–1:05** | `#protocols` view for two seconds: value proposition and the fee calculator. Then back to `#campaigns`. | “For a protocol it is a paid primitive, not a dashboard: launch a campaign, attract TVL with a known cost per dollar, and let the chain do the accounting. No custody, no snapshots, no spreadsheet.” |
| **1:05–1:25** | `TRACE25` card. Point at “Enrollment open” and the dates. Click **Enroll**. Timeline: building → funding → signing → submitting. | “Let's do it for real. This is preprod, no mock. I open an enrollment: the participant locks the qualifying asset, the campaign creates a position and a ContractsLibrary linear-vesting UTxO, and mints a receipt NFT named after the credential. The validator checks the budget, the schedule, the pause flag and the receipt in the same transaction.” |
| **1:25–1:45** | Timeline reaches **Confirmed on preprod**; click the hash, show Cardanoscan for 3 seconds, come back. The card's numbers updated (position, TVL, allocated). | “Confirmed. The hash is public — the campaign state now holds exactly `budget − allocated`, the participant holds the position, and the dashboard reflects it immediately because it re-reads the chain, not a database.” |
| **1:45–2:10** | `TRACE26` (seeded pool). Click **Claim**; timeline confirms. Then click **Unlock**; timeline confirms. Show TVL dropping and the receipt burned. | “Rewards vest over time. Here a participant claims the vested part — the vesting UTxO pays only what the schedule allows. Then, after the lock, they unlock: the principal goes back and the **receipt NFT is burned**. One credential can enroll once per campaign, forever — the campaign datum keeps the set.” |
| **2:10–2:28** | Split screen: `aiken check` summary and the test table in the README (56 checks). Then a quick shot of the campaign address on Cardanoscan. | “This is not a prototype with a happy path. **56 Aiken checks**, 39 campaign negative cases mapped one-to-one to a threat model: fake campaign UTxOs, budget inflation, duplicate positions, stolen rewards, deadline bypasses, receipt forgery, receipt minting on close, ADA draining. The campaign validator also restricts receipt mints to the enrolling credential. The same code runs the demo you just saw.” |
| **2:28–2:45** | `#create` form: fill the preview (max positions, TVL, pool), show the two signing paths. Cut to the business slide: 2% campaign fee + SaaS. | “Any protocol can launch a campaign from the UI or the CLI in minutes. We monetise the flow, not the TVL: a **2% campaign fee** and a SaaS tier for reporting and attribution. The metric that matters is **cost per unit of TVL**, and Tracción reports it from the chain.” |
| **2:45–3:00** | Back to the dashboard hero. Logo, repo URL, hosted URL. Hold 3 seconds. | “Cardano's incentive layer should be as verifiable as its assets. **Tracción**: campaigns that lock, rewards that vest, results you can prove. Live on preprod — the link is in the submission.” |

## Shot checklist

- [ ] First frame already in English + demo mode (`?lang=en&demo=1`).
- [ ] `TRACE25` enrollment confirmed; hash visible and legible.
- [ ] `TRACE26` claim and unlock confirmed; TVL and claimed numbers change.
- [ ] Cardanoscan tab opened once, then closed.
- [ ] `aiken check` summary and README test table on screen for 3–4 seconds.
- [ ] `#create` preview with max positions / TVL / pool visible.
- [ ] End card: `github.com/AlexeyFernandezSuarez/traccion` + `https://traccion-demo.onrender.com/` + “Testnet prototype”.

## Copy for captions (optional, burn in)

- “28.8/100 — Cardano incentives (AlphaGrowth, Sep 2026)”
- “One campaign = one on-chain object”
- “Position + vesting + receipt NFT”
- “TVL attributed · allocated · vested · claimed · cost per TVL”
- “56 Aiken checks · 39 campaign negative cases”
- “2% campaign fee + SaaS reporting”

## Rehearsal transactions (backup, all public on preprod)

| What | Hash |
|---|---|
| TRACE26 create | `6de6fb323432cc5d8c9fca423c06d8d6a980d4c0f85ac141adb7bb9ce12f4906` |
| TRACE26 enroll (demo account) | `4f7f62532d7d315be713a0f21fdad650a242470fd31f71ccd0b917173ebf3b84` |
| TRACE26 claim | `e33c10c482257dd723e2f88edfe973130d51d690579059b9d56c0c7020bb8425` |
| TRACE26 unlock | `824e4f25811b7a3e0ec3931ed3c6d5f4366a6b94cc88a5925cb0faba92c111f8` |
| TRACE25 create | `0a26191a7196ffb36eff830482e0a6db942d9657f7dd7d40eb43d9526523cd60` |

If a live click fails, keep the failure on screen for two seconds, say “preprod
is congested; here is the same action from the rehearsal”, and cut to the hash.
Honesty reads better than a perfect edit.
