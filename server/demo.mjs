// Demo server-side signer for Tracción.
//
// Solves the "judges won't install a CIP-30 extension" problem: serves the
// built frontend and exposes:
//   POST /api/enroll|claim|unlock  -> { jobId } (202)
//   GET  /api/jobs/:id             -> job progress (building/signing/...)
//   GET  /api/status               -> campaign view for the dashboard
//   GET  /api/health               -> { ok, campaign, address, fallback }
//
// The server signs with a PREPROD-ONLY wallet (the deploy wallet in
// off-chain/.env.local, or DEMO_MNEMONIC) and submits the transaction.
// Transient provider errors (429/network) are retried with exponential backoff
// and jitter; if BLOCKFROST_PROJECT_ID (or FALLBACK_BLOCKFROST_PROJECT_ID) is
// set, a rate-limited primary provider falls back to Blockfrost.
//
// LOCAL/TESTNET ONLY. The mnemonic stays in off-chain/.env.local (gitignored)
// or the host's environment; it is never returned by the API or committed.
import { createServer } from "node:http";
import { readFile, writeFile, rename } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { extname, join, normalize, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(process.argv[2] ?? ".");
const offchain = resolve(root, "off-chain");
const frontendDist = resolve(root, "frontend/dist");
const host = process.env.HOST ?? "0.0.0.0";
const port = Number(process.env.PORT ?? "4173");

process.chdir(offchain);
if (process.env.DEMO_MNEMONIC) process.env.MNEMONIC = process.env.DEMO_MNEMONIC;

const { loadEnv, createWalletFromEnv, resolveNetwork, loadDeployment, waitForTx } =
  await import(pathToFileURL(join(offchain, "dist/node.js")).href);
const { settingsRefFor, chainTime } = await import(
  pathToFileURL(join(offchain, "dist/settings.js")).href
);
const { CampaignContract } = await import(
  pathToFileURL(join(offchain, "dist/campaign.js")).href
);

const env = loadEnv();
if (!env.ok) {
  console.error(`Missing configuration: ${env.missing.join(", ")}`);
  console.error("See off-chain/.env.example. Preprod needs DEMETER_API_KEY + MNEMONIC.");
  process.exit(1);
}

const settingsDeployment = loadDeployment();
if (settingsDeployment === null) {
  console.error("No settings.json. Run: just -f off-chain/Justfile settings-init 0");
  process.exit(1);
}

const campaignsFile = JSON.parse(
  await readFile(join(offchain, "campaigns.json"), "utf8"),
);
// The dashboard shows a list; the newest campaign is the default for /api/health
// and for actions that do not name a policyId.
const campaignList = (Array.isArray(campaignsFile) ? campaignsFile : [campaignsFile])
  .filter(Boolean)
  .slice(-Number(process.env.DEMO_CAMPAIGNS ?? "3"))
  .reverse();
const campaign = campaignList[0];
if (!campaign) {
  console.error("No campaign in off-chain/campaigns.json. Run the campaign CLI create first.");
  process.exit(1);
}

const settings = settingsRefFor(settingsDeployment, env.env.networkId);

async function makeSigner(envConfig, label) {
  const { wallet, provider } = await createWalletFromEnv(envConfig);
  const network = await resolveNetwork(envConfig, provider);
  const contract = new CampaignContract({
    provider,
    wallet,
    network,
    settings,
    networkId: env.env.networkId,
  });
  const address = await wallet.getChangeAddress();
  return { label, wallet, provider, contract, address };
}

const primary = await makeSigner(env.env, "demo server wallet (Demeter)");

const fallbackKey = (
  process.env.BLOCKFROST_PROJECT_ID ??
  process.env.FALLBACK_BLOCKFROST_PROJECT_ID ??
  ""
).trim();
let fallback = null;
if (fallbackKey) {
  try {
    fallback = await makeSigner(
      { ...env.env, provider: { kind: "blockfrost", url: fallbackKey } },
      "demo server wallet (Blockfrost fallback)",
    );
  } catch (error) {
    console.error("Fallback Blockfrost provider failed to initialize:", error);
  }
}

const ACTIONS = new Set(["enroll", "claim", "unlock"]);
const CAMPAIGN_POST_LIMIT = Number(process.env.DEMO_CAMPAIGN_LIMIT ?? "20");
let campaignPosts = 0;
let campaignWriteQueue = Promise.resolve();

function validDeployment(d) {
  if (!d || typeof d !== "object") return "invalid body";
  const isStr = (v, max) => typeof v === "string" && v.length > 0 && v.length <= max;
  const isHex = (v, len) => typeof v === "string" && new RegExp(`^[0-9a-fA-F]{${len}}$`).test(v);
  const isEvenHex = (v) => typeof v === "string" && /^[0-9a-fA-F]{2,64}$/.test(v) && v.length % 2 === 0;
  const isNum = (v) => typeof v === "string" && /^[0-9]+$/.test(v) && v.length <= 24;
  if (!isStr(d.tokenName, 64) || Buffer.byteLength(d.tokenName) > 32) return "invalid tokenName";
  if (!isEvenHex(d.tokenNameHex)) return "invalid tokenNameHex";
  if (!isHex(d.policyId, 56)) return "invalid policyId";
  if (typeof d.campaignAddress !== "string" || !d.campaignAddress.startsWith("addr_test1")) {
    return "invalid campaignAddress";
  }
  if (!d.settings || !isHex(d.settings.policyId, 56) || typeof d.settings.address !== "string") {
    return "invalid settings";
  }
  if (!isNum(d.rewardPerUser) || !isNum(d.budget) || !isNum(d.lockAmount)) return "invalid amounts";
  if (!d.seed || typeof d.seed.txHash !== "string" || typeof d.seed.outputIndex !== "number") {
    return "invalid seed";
  }
  for (const key of ["lockUntil", "vestStart", "vestEnd", "vestRecovery", "end"]) {
    if (typeof d[key] !== "number" || !Number.isFinite(d[key])) return `invalid ${key}`;
  }
  if (d.network !== env.env.network) return "wrong network";
  return null;
}

function validCreateBody(d) {
  if (!d || typeof d !== "object") return "invalid body";
  const isHex = (v) => typeof v === "string" && /^[0-9a-fA-F]{2,64}$/.test(v) && v.length % 2 === 0;
  if (typeof d.tokenName !== "string" || d.tokenName.length === 0 || Buffer.byteLength(d.tokenName) > 32) {
    return "invalid tokenName";
  }
  if (!d.rewardPolicy || !/^[0-9a-fA-F]{56}$/.test(d.rewardPolicy)) return "invalid rewardPolicy";
  if (!isHex(d.rewardNameHex)) return "invalid rewardNameHex";
  if (d.lockPolicy && !/^[0-9a-fA-F]{56}$/.test(d.lockPolicy)) return "invalid lockPolicy";
  if (d.lockPolicy && !isHex(d.lockNameHex)) return "invalid lockNameHex";
  for (const key of ["rewardPerUser", "budget", "lockAmount"]) {
    if (typeof d[key] !== "string" || !/^[0-9]+$/.test(d[key]) || d[key].length > 24) {
      return `invalid ${key}`;
    }
  }
  for (const key of ["lockUntil", "vestStart", "vestEnd", "vestRecovery", "end"]) {
    if (typeof d[key] !== "number" || !Number.isFinite(d[key])) return `invalid ${key}`;
  }
  if (!(d.end <= d.vestStart && d.vestStart < d.vestEnd && d.vestEnd < d.vestRecovery)) {
    return "invalid schedule";
  }
  return null;
}

async function persistCampaigns() {
  const file = join(offchain, "campaigns.json");
  const tmp = `${file}.tmp`;
  await writeFile(tmp, `${JSON.stringify([...campaignList].reverse(), null, 2)}
`);
  await rename(tmp, file);
}
const jobs = new Map();
const cooldowns = new Map();
let actions = 0;
const DEMO_LIMIT = Number(process.env.DEMO_LIMIT ?? "60");
const COOLDOWN_MS = 8_000;

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

function isTransient(error) {
  const message = String(error instanceof Error ? error.message : error);
  return /429|rate.?limit|too many requests|ECONNRESET|ETIMEDOUT|fetch failed|network|timeout|ledger refused/i.test(
    message,
  );
}

function json(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

function update(job, patch) {
  Object.assign(job, patch, { updatedAt: Date.now() });
}

async function withRetry(job, label, fn, attempts = 4) {
  let last;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      last = error;
      if (!isTransient(error) || attempt === attempts) throw error;
      update(job, {
        note: "retry",
        attempts: attempt,
        detail: `${label}: retry ${attempt}/${attempts - 1} after a transient error.`,
      });
      console.warn(
        `[demo] ${label} transient error (attempt ${attempt}/${attempts}):`,
        error instanceof Error ? error.message : error,
      );
      await sleep(Math.min(20_000, 1_000 * 2 ** (attempt - 1)) + Math.floor(Math.random() * 400));
    }
  }
  throw last;
}

async function runAction(job, signer) {
  const { contract } = signer;
  update(job, {
    status: "building",
    step: "building",
    provider: signer.label,
    note: null,
    detail: "Reading the campaign and building the transaction.",
  });
  const built = await withRetry(job, "build", () =>
    contract[job.kind](job.deployment),
  );

  update(job, {
    status: "signing",
    step: "signing",
    detail: "Signing with the preprod demo wallet on the server.",
  });
  await built.sign();

  update(job, {
    status: "submitting",
    step: "submitting",
    detail: "Submitting the signed transaction to preprod.",
  });
  try {
    await withRetry(job, "submit", () => built.submit());
  } catch (error) {
    const message = String(error instanceof Error ? error.message : error);
    if (!/already|duplicate|mempool|not find|refused/i.test(message)) throw error;
    update(job, {
      note: "mempool",
      detail: "The transaction may already be in the mempool; waiting for confirmation.",
    });
  }

  update(job, {
    status: "confirming",
    step: "confirming",
    txHash: built.txHash,
    detail: "Waiting for the transaction to be included in a block.",
  });
  await waitForTx(signer.provider, built.txHash);

  update(job, {
    status: "confirmed",
    step: "confirmed",
    txHash: built.txHash,
    detail: "Confirmed on preprod.",
  });
  return built.txHash;
}

async function startJob(kind, deployment) {
  const now = Date.now();
  const until = cooldowns.get(kind) ?? 0;
  if (now < until) {
    throw new Error(`Wait ${Math.ceil((until - now) / 1000)}s before retrying.`);
  }
  if (actions >= DEMO_LIMIT) throw new Error("Demo action limit reached.");
  cooldowns.set(kind, now + COOLDOWN_MS);
  actions += 1;

  // Keep the map small: drop jobs older than 10 minutes.
  for (const [id, old] of jobs) {
    if (now - old.createdAt > 600_000) jobs.delete(id);
  }

  const job = {
    id: randomUUID(),
    kind,
    policyId: deployment.policyId,
    deployment,
    status: "queued",
    step: "building",
    txHash: null,
    error: null,
    note: null,
    attempts: 0,
    provider: primary.label,
    detail: "Queued.",
    createdAt: now,
    updatedAt: now,
  };
  jobs.set(job.id, job);

  void (async () => {
    try {
      try {
        await runAction(job, primary);
      } catch (error) {
        if (fallback && isTransient(error)) {
          update(job, {
            note: "fallback",
            provider: fallback.label,
            detail: "The primary provider failed; retrying with the Blockfrost fallback.",
          });
          console.warn("[demo] primary failed, using fallback:", error);
          await runAction(job, fallback);
        } else {
          throw error;
        }
      }
    } catch (error) {
      update(job, {
        status: "error",
        error: error instanceof Error ? error.message : String(error),
        detail: "The action stopped at this step.",
      });
      console.error(`[demo] ${kind} failed:`, error);
    }
  })();

  return job;
}

async function withStatusRetry(signer, deployment) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await signer.contract.status(deployment);
    } catch (error) {
      if (!isTransient(error) || attempt === 3) throw error;
      await sleep(1_000 * 2 ** (attempt - 1));
    }
  }
}

async function status(deployment) {
  try {
    return await withStatusRetry(primary, deployment);
  } catch (error) {
    if (fallback && isTransient(error)) return withStatusRetry(fallback, deployment);
    throw error;
  }
}

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10_000) break;
  }
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

const jsonSafe = (value) =>
  JSON.parse(
    JSON.stringify(value, (_key, item) =>
      typeof item === "bigint" ? item.toString() : item,
    ),
  );

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};

function safePath(pathname) {
  const decoded = decodeURIComponent(pathname);
  const target = normalize(join(frontendDist, decoded === "/" ? "/index.html" : decoded));
  if (target !== frontendDist && !target.startsWith(frontendDist + sep)) return null;
  return target;
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

    if (url.pathname === "/api/health") {
      return json(res, 200, {
        ok: true,
        campaign: campaign.tokenName,
        campaigns: campaignList.map((item) => ({
          policyId: item.policyId,
          tokenName: item.tokenName,
        })),
        address: primary.address,
        network: env.env.network,
        fallback: Boolean(fallback),
        providers: [primary.label, fallback?.label].filter(Boolean),
      });
    }

    if (url.pathname === "/campaigns.json" && req.method === "GET") {
      return json(res, 200, campaignList);
    }

    if (url.pathname === "/api/create-campaign" && req.method === "POST") {
      const body = await readBody(req);
      const invalid = validCreateBody(body);
      if (invalid) return json(res, 400, { error: invalid });
      if (campaignPosts >= CAMPAIGN_POST_LIMIT) {
        return json(res, 429, { error: "campaign registration limit reached" });
      }
      try {
        const args = {
          tokenName: body.tokenName,
          rewardPolicy: body.rewardPolicy,
          rewardNameHex: body.rewardNameHex,
          rewardPerUser: BigInt(body.rewardPerUser),
          budget: BigInt(body.budget),
          lockPolicy: body.lockPolicy,
          lockNameHex: body.lockNameHex,
          lockAmount: BigInt(body.lockAmount),
          lockUntil: body.lockUntil,
          vestStart: body.vestStart,
          vestEnd: body.vestEnd,
          vestRecovery: body.vestRecovery,
          end: body.end,
          ownerAddress: primary.address,
        };
        const { built, scripts, seed, datum } = await primary.contract.createCampaign(args);
        await built.sign();
        await built.submit();
        await waitForTx(primary.provider, built.txHash, primary.address);
        const deployment = {
          network: env.env.network,
          tokenName: args.tokenName,
          tokenNameHex: scripts.tokenNameHex,
          seed,
          policyId: scripts.policyId,
          campaignAddress: scripts.campaignAddress,
          settings,
          rewardPolicy: args.rewardPolicy,
          rewardNameHex: args.rewardNameHex,
          lockPolicy: args.lockPolicy,
          lockNameHex: args.lockNameHex,
          rewardPerUser: String(args.rewardPerUser),
          budget: String(args.budget),
          lockAmount: String(args.lockAmount),
          lockUntil: args.lockUntil,
          vestStart: args.vestStart,
          vestEnd: args.vestEnd,
          vestRecovery: args.vestRecovery,
          end: args.end,
          owner: datum.owner,
          ownerAddress: primary.address,
          createdAt: Date.now(),
        };
        campaignList.unshift(deployment);
        campaignPosts += 1;
        campaignWriteQueue = campaignWriteQueue.then(persistCampaigns);
        await campaignWriteQueue;
        console.log(`[demo] campaign created by demo signer: ${deployment.tokenName} (${deployment.policyId})`);
        return json(res, 201, { ok: true, deployment, txHash: built.txHash });
      } catch (error) {
        return json(res, 400, {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    if (url.pathname === "/api/campaigns" && req.method === "POST") {
      const body = await readBody(req);
      const invalid = validDeployment(body);
      if (invalid) return json(res, 400, { error: invalid });
      if (campaignList.some((item) => item.policyId === body.policyId)) {
        return json(res, 409, { error: "campaign already registered" });
      }
      if (campaignPosts >= CAMPAIGN_POST_LIMIT) {
        return json(res, 429, { error: "campaign registration limit reached" });
      }
      const unit = body.policyId + body.tokenNameHex;
      let found = false;
      for (let attempt = 0; attempt < 6 && !found; attempt += 1) {
        try {
          const utxos = await primary.provider.fetchAddressUTxOs(body.campaignAddress, unit);
          found = utxos.some((utxo) => utxo.output.plutusData !== undefined);
        } catch {
          // indexer not ready
        }
        if (!found) await sleep(2_000);
      }
      if (!found) return json(res, 400, { error: "campaign UTxO not found on preprod" });
      campaignList.unshift(body);
      campaignPosts += 1;
      campaignWriteQueue = campaignWriteQueue.then(persistCampaigns);
      await campaignWriteQueue;
      console.log(`[demo] campaign registered: ${body.tokenName} (${body.policyId})`);
      return json(res, 201, { ok: true, policyId: body.policyId });
    }

    if (url.pathname === "/api/status") {
      const views = [];
      for (const item of campaignList) {
        try {
          views.push({
            policyId: item.policyId,
            tokenName: item.tokenName,
            view: jsonSafe(await status(item)),
          });
        } catch (error) {
          views.push({
            policyId: item.policyId,
            tokenName: item.tokenName,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
      // Chain time, not the wall clock: the validator uses the block's time.
      let now;
      try {
        now = await chainTime(primary.provider);
      } catch {
        now = Date.now();
      }
      const defaultView = views.find((item) => item.policyId === campaign.policyId);
      if (!defaultView?.view) {
        return json(res, 503, {
          error: defaultView?.error ?? "status unavailable",
          campaigns: views,
        });
      }
      return json(res, 200, {
        policyId: campaign.policyId,
        view: defaultView.view,
        campaigns: views,
        now,
      });
    }

    if (url.pathname.startsWith("/api/jobs/")) {
      const id = url.pathname.slice("/api/jobs/".length);
      const job = jobs.get(id);
      if (!job) return json(res, 404, { error: "job not found" });
      return json(res, 200, job);
    }

    if (url.pathname.startsWith("/api/")) {
      if (req.method !== "POST") return json(res, 405, { error: "POST only" });
      const kind = url.pathname.slice("/api/".length);
      if (!ACTIONS.has(kind)) return json(res, 404, { error: "unknown action" });
      try {
        const body = await readBody(req);
        const deployment =
          campaignList.find((item) => item.policyId === body.policyId) ?? campaign;
        console.log(`[demo] ${kind} -> ${deployment.tokenName}`);
        const job = await startJob(kind, deployment);
        return json(res, 202, { jobId: job.id, policyId: job.policyId });
      } catch (error) {
        return json(res, 400, {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    const file = safePath(url.pathname);
    if (!file) {
      res.writeHead(403);
      res.end("forbidden");
      return;
    }

    let data;
    try {
      data = await readFile(file);
    } catch {
      if (extname(file) !== "") {
        res.writeHead(404);
        res.end("not found");
        return;
      }
      data = await readFile(join(frontendDist, "index.html"));
      res.writeHead(200, { "content-type": MIME[".html"], "cache-control": "no-store" });
      res.end(data);
      return;
    }

    res.writeHead(200, {
      "content-type": MIME[extname(file)] ?? "application/octet-stream",
      "cache-control": "no-store",
    });
    res.end(data);
  } catch (error) {
    res.writeHead(500);
    res.end(String(error));
  }
});

server.listen(port, host, () => {
  console.log(`Tracción demo (server-side signer): http://localhost:${port}`);
  console.log(`Campaign: ${campaign.tokenName} · ${campaign.campaignAddress}`);
  console.log(`Campaigns served: ${campaignList.map((item) => item.tokenName).join(", ")}`);
  console.log(`Demo wallet: ${primary.address}`);
  console.log(`Fallback provider: ${fallback ? fallback.label : "not configured"}`);
  console.log("TESTNET ONLY. No browser wallet or extension required.");
});
