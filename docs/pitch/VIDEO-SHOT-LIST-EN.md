# Video shot list — Tracción (3:00, English)

Screen-recording script. Every line under **Say** is what you speak; everything
under **Do** is what you click or point at. The demo is real preprod: rehearse
once on `DEMO25` (enroll) and `DEMO26` (claim/unlock), then record.

## Before you hit record (5 minutes)

- [ ] Demo server running: `node server/demo.mjs` **inside WSL** (on Windows,
      `just demo` fails: the `node_modules` are Linux). Wait for
      `Campaigns served: DEMO26, DEMO25, DEMO24, CAMP-1797055718, DEMO20`
      (≈2 min), then open
      `http://localhost:4173/?lang=en`. With no CIP-30 wallet the page starts
      **already in demo mode**; `?demo=1` forces it if you have one installed.
- [ ] Or use the hosted Render URL (same behaviour, no local setup).
- [ ] Browser at 100% zoom, 1920×1080 or 1440×900, bookmarks bar hidden
      (`Ctrl+Shift+B`), notifications off, only this tab open.
- [ ] Test one full enroll and confirm the tx hash appears (then reload; the
      campaign state is on-chain and the page re-reads it).
- [ ] Have `https://preprod.cardanoscan.io` ready in a second tab only if you
      plan to show it (optional, see 1:20).
- [ ] Say the first line out loud once to check the mic level.
- [ ] Record at 1080p / 30 fps. Confirmations take 30–60 s: plan to **speed up
      the waiting 2–3x in the edit** or cut it, keeping the confirmed state and
      the hash on screen.

**Campaigns on screen**

| Campaign | State | Use in the video |
|---|---|---|
| `DEMO25` | enrollment open until 2026-12-15 20:01 UTC | enroll (creates a real position + receipt) |
| `DEMO26` | closed, seeded pool (9 positions, 7 left) | claim + unlock (the video copy) |
| `DEMO24` | enrollment open until 2026-12-15 19:47 UTC | leave it untouched for the judges |
| `DEMO20` | closed, six positions | TVL/accounting view, untouched |

---

## 0:00 – 0:12 · Cold open (hero visible, no clicks)

**Do:** start on the top of the page. Cursor still.

**Say:**
> “Cardano protocols spend millions of tokens on liquidity incentives, and they
> cannot prove what those tokens bought. This is Tracción.”

## 0:12 – 0:32 · The thesis

**Do:** move the cursor along the headline, then over the three stats
(participants, TVL attributed, rewards allocated). Do not click yet.

**Say:**
> “Tracción turns a token budget into an on-chain campaign. Participants lock the
> qualifying asset, rewards vest over time, and every unit of TVL is attributed
> and publicly verifiable. The numbers on this page are read from preprod, not
> from a database.”

## 0:32 – 0:52 · What a campaign is

**Do:** scroll to `DEMO25`. Point at the **Enrollment open** tag, then the budget
bar, then the **Cost per TVL** metric, then the campaign address line.

**Say:**
> “One campaign, one NFT, one public record. The bar shows the budget: what is
> allocated, what is claimed, what is still unallocated. Cost per TVL is the
> price of the liquidity the campaign bought. And this line is the contract
> address and the campaign NFT, verifiable on Cardanoscan.”

## 0:52 – 1:10 · Enroll

**Do:** click **Enroll** on `DEMO25`. Do not scroll away.

**Say:**
> “I enroll: I lock fifty LOCK until the deadline and the campaign allocates one
> hundred TIDE, vested over an hour. The transaction is built, signed by the demo
> server wallet, submitted and confirmed — no browser extension, the mnemonic
> never leaves the server.”

## 1:10 – 1:35 · The timeline

**Do:** let the timeline advance. When it reaches **Confirmed on preprod**, point
at the transaction hash, then at **View on Cardanoscan** (hover, don't open, or
open and come back within 5 seconds).

**Say:**
> “Every step is real and reported: building, signing, submitting, waiting for
> the block, confirmed. That is the transaction hash, on preprod. When the
> indexer catches up, the card updates from the chain: one more participant, more
> TVL, more allocated.”

## 1:35 – 1:50 · The accounting

**Do:** point at the updated participant count, the TVL, and the budget bar again.
Click **Dismiss** to close the timeline.

**Say:**
> “This is the part that did not exist on Cardano: the campaign itself is the
> accounting unit. A treasury can audit what it spent against what it got,
> without trusting an operator.”

## 1:50 – 2:20 · Claim and unlock

**Do:** scroll to `DEMO26` (closed, seeded pool). Click **Claim**. Wait for
**Confirmed on preprod**; point at the hash. Then click **Unlock** and wait for
confirmation.

**Say:**
> “This campaign is closed and vested. Claim releases only what vested; the rest
> keeps vesting. Unlock returns the principal after the lock. Both are separate
> transactions with their own hashes — the participant is never forced to choose
> between rewards and principal.”

## 2:20 – 2:38 · Guardrails, not surprises

**Do:** scroll back to `DEMO25`. Hover **Claim** (disabled) so the tooltip shows,
then point at the hint line with the vesting dates.

**Say:**
> “And when an action cannot run yet, it says so before you sign. Claim is
> disabled until vesting starts, and the card tells you the exact date. If a
> transaction fails, the timeline stops at the real step with the validator's
> reason — no invented progress.”

## 2:38 – 2:52 · The evidence

**Do:** open the repo README and show the preprod table (DEMO26/DEMO25/DEMO24/DEMO20
hashes) and the test counts. Keep it to one screen; do not scroll fast.

**Say:**
> “The full lifecycle is public: create, enroll, claim, unlock, close. The
> validator ships thirty-two tests, one per attack in the threat model, and the
> whole repo builds and passes its devnet suite from a clean clone.”

## 2:52 – 3:00 · Close

**Do:** back to the dashboard hero.

**Say:**
> “Tracción: incentives that vest, and liquidity that stays. Every campaign is a
> public record of what the liquidity cost.”

---

## Continuous narration (teleprompter)

> Cardano protocols spend millions of tokens on liquidity incentives, and they
> cannot prove what those tokens bought. This is Tracción.
>
> Tracción turns a token budget into an on-chain campaign. Participants lock the
> qualifying asset, rewards vest over time, and every unit of TVL is attributed
> and publicly verifiable. The numbers on this page are read from preprod, not
> from a database.
>
> One campaign, one NFT, one public record. The bar shows the budget: what is
> allocated, what is claimed, what is still unallocated. Cost per TVL is the
> price of the liquidity the campaign bought. And this line is the contract
> address and the campaign NFT, verifiable on Cardanoscan.
>
> I enroll: I lock fifty LOCK until the deadline and the campaign allocates one
> hundred TIDE, vested over an hour. The transaction is built, signed by the demo
> server wallet, submitted and confirmed — no browser extension, the mnemonic
> never leaves the server.
>
> Every step is real and reported: building, signing, submitting, waiting for the
> block, confirmed. That is the transaction hash, on preprod. When the indexer
> catches up, the card updates from the chain: one more participant, more TVL,
> more allocated.
>
> This is the part that did not exist on Cardano: the campaign itself is the
> accounting unit. A treasury can audit what it spent against what it got,
> without trusting an operator.
>
> This campaign is closed and vested. Claim releases only what vested; the rest
> keeps vesting. Unlock returns the principal after the lock. Both are separate
> transactions with their own hashes — the participant is never forced to choose
> between rewards and principal.
>
> And when an action cannot run yet, it says so before you sign. Claim is
> disabled until vesting starts, and the card tells you the exact date. If a
> transaction fails, the timeline stops at the real step with the validator's
> reason — no invented progress.
>
> The full lifecycle is public: create, enroll, claim, unlock, close. The
> validator ships thirty-two tests, one per attack in the threat model, and the
> whole repo builds and passes its devnet suite from a clean clone.
>
> Tracción: incentives that vest, and liquidity that stays. Every campaign is a
> public record of what the liquidity cost.

## If something fails while recording

| Problem | What to do |
|---|---|
| Tx takes longer than ~40 s | Keep talking about the accounting; the timeline keeps waiting. Cut the dead time in the edit. |
| Provider rate limit (429) | The server retries with backoff; the step shows a retry note. Say: “the demo retries transient provider errors”. If it fails, cut and re-record from 0:52. |
| Cold start (hosted URL) | Open the URL before recording and leave the tab loaded. |
| Wrong campaign state | Reload once: the dashboard re-reads the chain. |

## Optional extra (15 s)

If you want one more business shot, open the **For protocols** page
(`http://localhost:4173/#protocols`) and hold on the pricing card and the fee
calculator:

> “The fee is two percent of the budget the protocol already spends, and the
> report is public. That is the product.”

## After recording

- Export 1080p, H.264, ~8–12 Mbps; audio −16 LUFS.
- Name it `Traccion-Demo-EN.mp4`.
- Upload unlisted (YouTube) and put the link in the README and the final form.
- Do not edit the tx hashes or the numbers: they are the evidence.
