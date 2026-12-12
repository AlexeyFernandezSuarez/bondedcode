# Deploy the hosted demo

The judged artefact is the commit, but judges will only click a live URL. This
document takes the repo from "clone and run" to a public URL in ~15 minutes.

What gets deployed: the static dashboard (`frontend/dist`) plus the server-side
signer (`server/demo.mjs`). One Node process, one port. No database.

## 1. What you need

| Secret | Where to get it | Notes |
|---|---|---|
| `DEMETER_API_KEY` | https://demeter.run (Flexible plan) | Preprod key. A capped key is fine (roberm suggested ~$5). |
| `DEMO_MNEMONIC` | the preprod demo wallet | 24 words, testnet only. It signs `enroll`/`claim`/`unlock`. |

`CARDANO_NETWORK=preprod`, `DEMO_CAMPAIGNS=3` and `DEMO_LIMIT=200` are not
secret; `render.yaml` already sets them.

## 2. Render (recommended, free tier)

1. Push the repo (already public) and open https://render.com → **New** →
   **Blueprint**.
2. Select `AlexeyFernandezSuarez/bondedcode`. Render reads `render.yaml`.
3. It asks for the two secrets marked `sync: false`:
   - `DEMETER_API_KEY`
   - `DEMO_MNEMONIC` (the 24 words, space separated, in one value).
     **No quote characters**: paste `word1 word2 ...`, not `"word1 word2 ..."`.
     Locally `off-chain/.env.local` keeps them quoted because dotenv strips the
     quotes; a host environment variable does not. A quoted value fails with
     `Error: Invalid mnemonic`.
   - `FALLBACK_BLOCKFROST_PROJECT_ID` is optional; leave it empty.
4. **Apply**. First build ≈ 4–6 min (two `npm ci`, tsc, Vite).
5. When the service is live, open `https://<service>.onrender.com/api/health`.
   Expected:

   ```json
   {"ok":true,"campaign":"DEMO18","campaigns":[...],"network":"preprod"}
   ```

6. Open the root URL. The hero should say **"Live on Cardano preprod"** and the
   demo button must appear.

### Free-tier cold start

Render's free plan sleeps after ~15 minutes idle; the first request then takes
~50 seconds. Two options:

- Accept it and note it in the submission ("first load may take up to a
  minute"), or
- Keep it warm with any uptime pinger (cron-job.org, UptimeRobot) hitting
  `/api/health` every 10 minutes.

## 3. Railway / Fly / any Docker host

The `Dockerfile` is self-contained:

```bash
docker build -t traccion-demo .
docker run -p 4173:4173 \
  -e CARDANO_NETWORK=preprod \
  -e DEMETER_API_KEY=... \
  -e DEMO_MNEMONIC="word1 word2 ..." \
  traccion-demo
```

Railway: **New Project → Deploy from GitHub**, it detects the `Dockerfile`.
Set the same variables. Any VPS with Docker works the same way; put it behind
HTTPS (Caddy/Nginx) if it is public.

## 4. Security notes (say this in the pitch)

- The frontend is built **without** any `VITE_*` key: the browser reads
  `/api/status`, so neither the provider key nor the mnemonic reaches the
  bundle. Verify with `grep -r "preprod" frontend/dist/assets/*.js` — the only
  hits are chain names, never a key.
- The mnemonic lives only in the host's environment. It signs on a **preprod**
  wallet; test ADA and test tokens have no market value.
- Abuse limits are on by default: 8 s cooldown per action, `DEMO_LIMIT` total
  actions, 10-minute job retention, no endpoint that sends funds anywhere except
  the campaign validator.
- Rate-limit resilience: transient provider errors are retried with exponential
  backoff + jitter, and `FALLBACK_BLOCKFROST_PROJECT_ID` switches provider when
  the primary is throttled.
- Rotate `DEMETER_API_KEY` and move the demo wallet's funds after judging.

## 5. After deploying

1. Put the URL in the final submission form ("optional hosted frontend URL").
2. Replace the `Hosted demo: _pending deployment_` placeholder in `README.md`
   (marked with `<!-- HOSTED_DEMO_URL -->`).
3. Reload the page twice: once in a fresh profile (no `localStorage`) to see the
   English default, once with `?v=2` to bypass cache.
4. Click **Try it — no wallet needed**, then **Enroll** on the open campaign and
   watch the timeline reach `Confirmed on preprod`.

If `/api/health` returns 503, the wallet or the provider is misconfigured; the
process logs say which one (`Missing configuration: ...`).
