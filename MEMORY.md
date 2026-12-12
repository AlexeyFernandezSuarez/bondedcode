# MEMORY.md — Tracción (repo `bondedcode`)

Working memory across sessions. Max ~60 lines. No secrets.

## Current state
- Product: **Tracción**, vested incentive campaign engine on Cardano. Repo name
  `bondedcode` is historical and organizer-approved.
- Preprod: `DEMO22` open (until 2026-12-15 19:46 UTC), `DEMO21` and `DEMO20`
  closed and vested (one for the video, one for a judge); `DEMO15` is the
  lifecycle evidence on the receipt-enforced contract. Script address
  `addr_test1wpkx9axs…`. Settings live.
- Uniqueness: one enrollment per credential per campaign (`enrolled` set) +
  receipt NFT (asset name = credential hash). The contract now **requires** the
  receipt in the position on enroll and its **burn on unlock**.
- Hosted demo: https://traccion-demo.onrender.com/ (Render, autoDeploy from main).
- Demo sessions: each browser gets its own throwaway preprod key (cookie
  `traccion_sid`); Enroll funds it from the demo wallet. Claim/Unlock fall back
  to pool accounts 1..8 derived from `MNEMONIC` (DEMO26, nine positions seeded;
  two exercised, seven left). Hosted tests: DEMO24 enroll `4e941449…`,
  DEMO26 claim `dac5a89e…`, unlock `6cdfc7c7…`.
- Final verified state: `just build` + `just test` green (54 Aiken checks,
  off-chain 9, devnet 10/10); tag `submission` = `18fbc54`.
- Demo server `:4173` (server-side signer, no extension) and Vite dev `:5173`
  (optional CIP-30 path). Demo auto-starts when no wallet is installed.
- Submission pack, pitch deck (13 slides) and video shot list are in the repo.
- Blocked on the organizer: final submission form and interview scheduling.

## Decisions (and why)
- 2026-12-10 — Tracción targets the audit gap (incentives 28.8/100, zero
  engines) — differentiation and judge alignment.
- 2026-12-10 — Demo signs with a preprod wallet on the server — judges must not
  install extensions; the mnemonic never reaches the browser.
- 2026-12-10 — Dashboard shows the 2 most recent campaigns (open and vested)
  — every action can be demonstrated live.
- 2026-12-11 — Actions are disabled with the date they open — no guaranteed
  errors, honest UI.
- 2026-12-11 — Hosted build compiles with **no** `VITE_*` key; the browser reads
  `/api/status` — key and mnemonic stay server-side.
- 2026-12-11 — Vanilla i18n (typed dictionary, no dependency) — bundle size and
  control; ES/EN with browser detection and `?lang=`.
- 2026-12-11 — Docker + `render.yaml` for hosting — one command, free tier.

## Learnings and mistakes to avoid
- `frontend/` and `off-chain/` `node_modules` are installed in **WSL**. Windows
  `npm`/`tsx` fail on esbuild; run builds/tests via WSL. The demo server runs on
  Windows using the compiled `dist`.
- `off-chain/.env.local` stores the mnemonic **quoted**; host env vars must be
  pasted **without quotes** or bip39 fails.
- Preprod chain time lags the wall clock (10–30 min). The dashboard uses the
  chain time reported by `/api/status`, not the wall clock.
- Campaign windows are absolute. Before judging, recreate an open campaign if
  the current one expired.
- The frontend has two views: `#campaigns` (dashboard) and `#protocols`
  (pricing/launch). `?demo=1` and `?lang=en|es` are shareable.
- Vite dev (`:5173`) proxies `/api` to `:4173`, so demo mode also works there.
  The proxy runs inside WSL: run the demo server in WSL too, not on Windows
  (WSL cannot reach the Windows `localhost`).
- Never tell judges to install a wallet: the demo path requires zero setup.
- A validator change changes the script hash **and the campaign address**:
  campaigns created before the change are no longer served. Create one final
  batch after the last validator edit (this is why `DEMO20`/`DEMO21`/`DEMO22`
  exist). Mesh's serializer wants a raw array for a Plutus list, not `mList`.
- The organizers **fork the repo at the deadline** (2026-12-13 18:00 UTC). Push
  the final commit and tag before that; no changes are accepted after.
- Demeter hackathon credits: `console.demeter.run/hackathon/devx-2026`, code
  `alwaystrue` (only swap the key if the current one starts returning 429).
- `blueprint/plutus.json` is a build artifact but committed; regenerate with
  `just build`, never edit by hand.

## Next steps
- [ ] Deploy `server/demo.mjs` + `frontend/dist` (Render, `docs/DEPLOY.md`) and
      put the URL in README and the final form.
- [ ] Record the 3-minute video (`docs/pitch/VIDEO-SHOT-LIST-EN.md`).
- [ ] Submit the final form (Dec 13, 18:00 UTC) with repo + SHA + URL.
- [ ] Pitch PDF is already committed; mandatory, due **Dec 14 end of day UTC**.
- [ ] Optional after submission: run `/new_ai_project adapt` for the full SDD
      harness.

## Links
- Overview/commands: `README.md` · Agent rules: `AGENTS.md`
- Pitch: `docs/pitch/Traccion-Pitch-EN.pdf` · Notes: `docs/pitch/SPEAKER-NOTES-EN.md`
- Deploy: `docs/DEPLOY.md` · Security: `docs/security/threat-model.md`
- Submission checklist: `docs/submission-checklist.md` · Runbook: `docs/SUBMIT.md`
- Last session: `docs/memory/sessions/2026-12-10.md`
