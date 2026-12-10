# 05 — Demo script (3 minutes)

## Before recording

- [ ] Wallet with tADA on preprod and the correct network (preprod, networkId 0).
- [ ] `settings.json` with `pause_protocol = false`.
- [ ] A campaign created with at least one participant; ideally two, so the
      dashboard is not empty.
- [ ] Times relative to chain time: `end` and `lock_until` in the near future;
      `vest_start`/`vest_end` with at least one vested slice so you can claim
      live. Otherwise use a campaign that is already advanced.
- [ ] Frontend running (`just frontend`) and the wallet connected.
- [ ] Tabs ready: dashboard, preprod explorer (Cardanoscan) with the
      transactions.
- [ ] Plan B: if preprod fails, show the tx hashes and state in the explorer, or
      run the flow on the local devnet.

## Script

### 0:00–0:20 — Problem
"Cardano has protocols that spend tokens on incentives, but they cannot attribute
the TVL that spend attracted or report it. AlphaGrowth's audit scores this
category 28.8/100 and records zero campaign engines on Cardano. Tracción is that
engine."

### 0:20–0:40 — What it is
"A protocol configures a campaign: budget, reward per participant, qualifying
asset, deadline, lock and vesting. The user locks the asset, receives a reward
that unlocks over time, and the dashboard shows TVL, allocated, vested and
claimed."

### 0:40–1:10 — Create a campaign (owner)
- Show the creation form/CLI.
- Parameters: reward `TIDE`, budget 10,000, 100 per participant, lock 5 ADA,
  lock 30 min, vest 31→90 min, end 30 min.
- Show the tx in the explorer and the campaign address.
- Point at the campaign NFT: "this is the on-chain identity that attributes
  positions and vestings to this campaign."

### 1:10–1:40 — Enroll (participant)
- Connect the participant wallet.
- Enroll: lock 5 ADA.
- Show the tx: campaign updated (`allocated += 100`, `participants += 1`),
  position with 5 ADA, vesting UTxO with 100 TIDE.
- "The TVL attributed to the campaign is now 5 ADA; the reward is vesting."

### 1:40–2:10 — Dashboard
- Refresh: TVL 5 ADA, allocated 100 TIDE, vested X, claimed 0, cost per TVL.
- "Everything is read from the chain: there is no private database to trust."

### 2:10–2:30 — Claim
- Claim the vested amount.
- Show the participant balance and the remaining vesting.
- "The participant can only claim what has vested; they cannot dump the full
  reward."

### 2:30–2:50 — Unlock and close
- Unlock the principal after `lock_until`.
- Close the campaign by the owner after `end`: recovers the unallocated budget
  and the NFT.
- "The protocol recovers what it did not use; no funds are trapped."

### 2:50–3:10 — Pause and security
- `settings-init`/`pause` (or show the already paused state).
- Attempt to enroll: fails with `pause_protocol`.
- Show that claim/unlock still work.
- "Pause stops new enrollments, but never locks users in."

### 3:10–3:30 — Close
- "32 own tests, 39 Aiken checks, devnet e2e, preprod with public txs.
  ContractsLibrary reused: vesting and Settings. Business: 2% of budget +
  analytics SaaS. The gap: the audit asks for this engine and it does not exist
  on Cardano."

## Screen order

1. Dashboard with the campaign and metrics.
2. Explorer with the create tx (NFT + budget).
3. Explorer with the enroll tx (position + vesting).
4. Claim and balance.
5. Unlock and close.
6. Pause + failed enroll attempt.
7. Architecture/security/tests slide.

## Key lines

- "It is not another farm: it is the campaign engine Cardano does not have."
- "Each campaign has an NFT that attributes TVL on-chain."
- "The reward vests; the principal is recoverable."
- "The protocol recovers the unused budget."
- "Pause blocks enrollments, it does not lock users in."
- "2% of budget + analytics; spend becomes measurable."
