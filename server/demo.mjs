// Demo server-side signer for Tracción.
//
// Solves the "judges won't install a CIP-30 extension" problem: serves the
// built frontend and exposes:
//   POST /api/enroll|claim|unlock  -> { jobId } (202)
//   GET  /api/jobs/:id             -> job progress (building/signing/...)
//   GET  /api/status               -> campaign view for the dashboard
//   GET  /api/session              -> this browser's demo credential
//   GET  /api/health               -> { ok, campaign, address, fallback }
//
// Each browser session gets its own PREPROD credential (a mnemonic brewed in
// memory; the campaign allows one enrollment per credential). The server signs
// and submits real transactions; claim/unlock use the session's own position
// or a pre-seeded pool account derived from the deploy mnemonic. The mnemonic
// stays in off-chain/.env.local (gitignored) or the host's environment; it is
// never returned by the API or committed.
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

const {
  loadEnv,
  createWalletFromEnv,
  resolveNetwork,
  loadDeployment,
  waitForTx,
  brewMnemonic,
  createWalletFromMnemonic,
  fundOutputs,
} = await import(pathToFileURL(join(offchain, "dist/node.js")).href);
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
  .slice(-Number(process.env.DEMO_CAMPAIGNS ?? "5"))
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
  return { label, wallet, provider, contract, address, network };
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

// ------------------------------------------------- per-session demo credentials
//
// Each browser session gets its own throwaway PREPROD key. The campaign allows
// one enrollment per credential, so with a single server wallet every judge but
// the first would be told "already enrolled"; a fresh credential per session
// makes Enroll repeatable and keeps every transaction a real, signed one.
//
// The words are brewed in memory and never logged or persisted. Enroll funds
// the session from the demo wallet once per campaign. Claim/Unlock use the
// session's own position when it has one, then fall back to the pre-seeded pool
// accounts derived from the deploy mnemonic (`DEMO_LANES`), whose positions were
// created before the campaign's unlock time.

const SESSION_COOKIE = "traccion_sid";
const SESSION_TTL_MS = Number(process.env.DEMO_SESSION_TTL_MINUTES ?? "720") * 60_000;
const SESSION_MAX = Number(process.env.DEMO_SESSION_MAX ?? "80");
const SESSION_ACTIONS = Number(process.env.DEMO_SESSION_ACTIONS ?? "12");
const SESSION_FUND_ADA = BigInt(process.env.DEMO_SESSION_FUND_ADA ?? "25000000");
const CONFIRM_MS = Number(process.env.DEMO_CONFIRM_MS ?? "600000");
const LANES = Number(process.env.DEMO_LANES ?? "8");

const sessions = new Map();
const laneCache = new Map();
const busyLanes = new Set();

/** Read the opaque session id from the Cookie header (never the key material). */
function cookieSid(req) {
  const header = req.headers.cookie ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) return rest.join("=");
  }
  return null;
}

/**
 * Set the session cookie. HttpOnly keeps the id away from client scripts;
 * Secure is added only when the request arrived over HTTPS (Render sets
 * x-forwarded-proto).
 */
function setSessionCookie(req, res, id) {
  const secure =
    String(req.headers["x-forwarded-proto"] ?? "").includes("https") ||
    Boolean(req.socket.encrypted);
  res.setHeader(
    "set-cookie",
    `${SESSION_COOKIE}=${id}; Path=/; Max-Age=${Math.round(SESSION_TTL_MS / 1000)}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`,
  );
}

/**
 * Brew a throwaway preprod credential for one browser session. The mnemonic is
 * kept in memory with the wallet and contracts; it is never logged or returned.
 */
async function makeSession() {
  const words = brewMnemonic();
  const wallet = await createWalletFromMnemonic(words, primary.provider, env.env.networkId);
  const address = await wallet.getChangeAddress();
  const contract = new CampaignContract({
    provider: primary.provider,
    wallet,
    network: primary.network,
    settings,
    networkId: env.env.networkId,
  });
  const fallbackContract = fallback
    ? new CampaignContract({
        provider: fallback.provider,
        wallet,
        network: fallback.network,
        settings,
        networkId: env.env.networkId,
      })
    : null;
  return {
    id: randomUUID(),
    wallet,
    contract,
    fallbackContract,
    address,
    funded: new Set(),
    actions: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

/**
 * Resolve the caller's session, creating one when the cookie is missing or
 * expired. Sessions are pruned by TTL and bounded by SESSION_MAX (oldest
 * evicted first), so memory stays bounded under public traffic.
 */
async function getSession(req, res) {
  const sid = cookieSid(req);
  const existing = sid ? sessions.get(sid) : null;
  if (existing) {
    existing.updatedAt = Date.now();
    return existing;
  }
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.updatedAt > SESSION_TTL_MS) sessions.delete(id);
  }
  if (sessions.size >= SESSION_MAX) {
    const oldest = [...sessions.entries()].sort(
      (a, b) => a[1].updatedAt - b[1].updatedAt,
    )[0];
    if (oldest) sessions.delete(oldest[0]);
  }
  const session = await makeSession();
  sessions.set(session.id, session);
  setSessionCookie(req, res, session.id);
  return session;
}

/** Signer descriptor for the session's own credential. */
async function sessionActor(session) {
  return {
    wallet: session.wallet,
    contract: session.contract,
    fallbackContract: session.fallbackContract,
    address: session.address,
    label: "demo session credential (preprod)",
    lane: `s:${session.id}`,
  };
}

/**
 * Signer for a pre-seeded pool account (`accountIndex` derived from the deploy
 * mnemonic). Cached because deriving and initializing a wallet is not free.
 */
async function laneActor(index) {
  const cached = laneCache.get(index);
  if (cached) return cached;
  const wallet = await createWalletFromMnemonic(
    env.env.mnemonic,
    primary.provider,
    env.env.networkId,
    index,
  );
  const address = await wallet.getChangeAddress();
  const contract = new CampaignContract({
    provider: primary.provider,
    wallet,
    network: primary.network,
    settings,
    networkId: env.env.networkId,
  });
  const fallbackContract = fallback
    ? new CampaignContract({
        provider: fallback.provider,
        wallet,
        network: fallback.network,
        settings,
        networkId: env.env.networkId,
      })
    : null;
  const actor = {
    wallet,
    contract,
    fallbackContract,
    address,
    label: `demo pool credential #${index} (preprod)`,
    lane: `l:${index}`,
  };
  laneCache.set(index, actor);
  return actor;
}

/** Signer descriptor for the deploy/demo wallet itself (pool lane 0). */
async function demoActor() {
  return {
    wallet: primary.wallet,
    contract: primary.contract,
    fallbackContract: fallback?.contract ?? null,
    address: primary.address,
    label: "demo server wallet (preprod)",
    lane: "l:0",
  };
}

/**
 * Give the session wallet enough tADA (and lock tokens) for one enrollment in
 * this campaign. Funding is remembered per campaign so a retry does not pay
 * twice.
 */
async function ensureFunded(session, deployment) {
  if (session.funded.has(deployment.policyId)) return;
  const lockUnit = deployment.lockPolicy
    ? deployment.lockPolicy + deployment.lockNameHex
    : "";
  const ada = lockUnit
    ? SESSION_FUND_ADA
    : BigInt(deployment.lockAmount) + SESSION_FUND_ADA;
  const assets = [{ unit: "lovelace", quantity: ada.toString() }];
  if (lockUnit) {
    assets.push({
      unit: lockUnit,
      quantity: (BigInt(deployment.lockAmount) + 20n).toString(),
    });
  }
  const txHash = await fundOutputs({
    wallet: primary.wallet,
    provider: primary.provider,
    outputs: [{ address: session.address, assets }],
  });
  await waitForTx(primary.provider, txHash, session.address, 600_000);
  session.funded.add(deployment.policyId);
  console.log(`[demo] session funded: ${session.address} (${txHash})`);
}

/**
 * Whether `actor` has an actionable UTxO for `kind` right now: a vesting UTxO
 * whose start time passed (claim) or a position whose unlock time passed
 * (unlock). Provider errors are treated as "no" so one slow lane does not
 * abort the scan.
 */
async function hasPosition(kind, deployment, actor, now) {
  try {
    if (kind === "claim") {
      const found = await actor.contract.findVestingUtxo(deployment, actor.address);
      return Boolean(found) && found.datum.startTime <= now;
    }
    const found = await actor.contract.findPositionUtxo(deployment, actor.address);
    if (!found) return false;
    return found.datum.unlockAt <= now;
  } catch {
    return false;
  }
}

/** The credential that will build/sign `kind`: the session's or a pool lane's. */
async function resolveActors(kind, deployment, session) {
  if (kind === "enroll") {
    return [await sessionActor(session)];
  }
  const actors = [];
  const now = await chainTime(primary.provider);
  const own = await sessionActor(session);
  if (await hasPosition(kind, deployment, own, now)) actors.push(own);
  if (!busyLanes.has("l:0")) {
    const demo = await demoActor();
    if (await hasPosition(kind, deployment, demo, now)) actors.push(demo);
  }
  for (let index = 1; index <= LANES; index += 1) {
    if (busyLanes.has(`l:${index}`)) continue;
    const lane = await laneActor(index);
    if (await hasPosition(kind, deployment, lane, now)) actors.push(lane);
  }
  return actors;
}

/**
 * Validate a deployment posted by the wallet path (POST /api/campaigns). It
 * checks shape and network, not the chain: the route verifies the campaign
 * UTxO on-chain before persisting.
 */
function validDeployment(d) {
  if (!d || typeof d !== "object") return "invalid body";
  const isStr = (v, max) => typeof v === "string" && v.length > 0 && v.length <= max;
  const isHex = (v, len) => typeof v === "string" && new RegExp(`^[0-9a-fA-F]{${len}}$`).test(v);
  const isEvenHex = (v, min = 0, max = 64) =>
    typeof v === "string" &&
    v.length >= min &&
    v.length <= max &&
    v.length % 2 === 0 &&
    /^[0-9a-fA-F]*$/.test(v);
  const isNum = (v) => typeof v === "string" && /^[0-9]+$/.test(v) && v.length <= 24;
  const isTime = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;
  if (!isStr(d.tokenName, 64) || Buffer.byteLength(d.tokenName) > 32) return "invalid tokenName";
  if (!isEvenHex(d.tokenNameHex, 2)) return "invalid tokenNameHex";
  if (!isHex(d.policyId, 56)) return "invalid policyId";
  if (typeof d.campaignAddress !== "string" || !d.campaignAddress.startsWith("addr_test1")) {
    return "invalid campaignAddress";
  }
  if (
    !d.settings ||
    !isHex(d.settings.policyId, 56) ||
    !isEvenHex(d.settings.tokenName, 2) ||
    typeof d.settings.address !== "string" ||
    !d.settings.address.startsWith("addr_test1")
  ) {
    return "invalid settings";
  }
  if (!d.seed || !isHex(d.seed.txHash, 64) || !Number.isInteger(d.seed.outputIndex) || d.seed.outputIndex < 0) {
    return "invalid seed";
  }
  if (!isHex(d.rewardPolicy, 56) || !isEvenHex(d.rewardNameHex)) return "invalid reward asset";
  if (d.lockPolicy && !isHex(d.lockPolicy, 56)) return "invalid lockPolicy";
  if (d.lockPolicy && !isEvenHex(d.lockNameHex)) return "invalid lockNameHex";
  if (!isNum(d.rewardPerUser) || !isNum(d.budget) || !isNum(d.lockAmount)) return "invalid amounts";
  for (const key of ["lockUntil", "vestStart", "vestEnd", "vestRecovery", "end"]) {
    if (!isTime(d[key])) return `invalid ${key}`;
  }
  if (!(d.end <= d.vestStart && d.vestStart < d.vestEnd && d.vestEnd < d.vestRecovery)) {
    return "invalid schedule";
  }
  if (!d.owner || (d.owner.kind !== "key" && d.owner.kind !== "script") || !isHex(d.owner.hash, 56)) {
    return "invalid owner";
  }
  if (typeof d.ownerAddress !== "string" || !d.ownerAddress.startsWith("addr_test1")) {
    return "invalid ownerAddress";
  }
  if (!isTime(d.createdAt)) return "invalid createdAt";
  if (d.network !== env.env.network) return "wrong network";
  return null;
}

/** Validate the campaign form body before building it with the demo signer. */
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

/**
 * Persist the in-memory campaign list (newest first) atomically. The queue in
 * the route handlers serializes concurrent writes.
 */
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
const DEMO_LIMIT = Number(process.env.DEMO_LIMIT ?? "300");
const COOLDOWN_MS = 8_000;

/** Promise-based delay used by retries and polling. */
const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

/** Provider/network errors worth retrying (rate limits, resets, timeouts). */
function isTransient(error) {
  const message = String(error instanceof Error ? error.message : error);
  return /429|rate.?limit|too many requests|ECONNRESET|ETIMEDOUT|fetch failed|network|timeout|ledger refused/i.test(
    message,
  );
}

/** Write a JSON response that is never cached by the browser or a proxy. */
function json(res, status, body) {
  // Serialize before writing headers: if a payload cannot be serialized, the
  // error handler can still answer with a clean 500 instead of crashing on a
  // second writeHead.
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(payload);
}

/** Patch a job and stamp its update time (the UI polls this object). */
function update(job, patch) {
  Object.assign(job, patch, { updatedAt: Date.now() });
}

/**
 * Retry a build/submit/fund step with exponential backoff and jitter. Only
 * transient provider errors are retried; a deterministic failure surfaces
 * immediately with its real message.
 */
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

/**
 * A submitted tx can be included before the indexer lists its UTxOs. Treat the
 * block as the source of truth so a confirmed action is never reported failed.
 */
async function confirmedOnChain(provider, txHash, address) {
  try {
    // Preprod inclusion is usually <1 min; a congested mempool or a lagging
    // indexer has been seen taking 5+ minutes. Wait long enough to avoid
    // reporting a transaction that did land as a failed action.
    await waitForTx(provider, txHash, address, CONFIRM_MS);
    return true;
  } catch {
    try {
      await provider.fetchTxInfo(txHash);
      console.warn(`[demo] ${txHash} is on chain but its UTxOs are not indexed yet`);
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Compare the campaign state before and after a transaction. A transaction can
 * be included in a block and still fail phase-2 (the Plutus script rejects it):
 * it consumes the fee and leaves the state untouched. The job must report that
 * as a failure, not as "confirmed".
 *
 * Returns true when the action's observable effect is present, or when the
 * verifier cannot read the chain (best effort: never turn a good tx into an
 * error because an indexer hiccuped).
 */
async function effectHappened(job, signer) {
  if (!job.before) return true;
  try {
    if (job.kind === "enroll") {
      const after = await signer.contract.status(job.deployment);
      return after.campaign.participants > job.before.campaign.participants;
    }
    if (job.kind === "claim") {
      const after = await signer.contract.status(job.deployment);
      return after.claimed > job.before.claimed;
    }
    if (job.kind === "unlock") {
      const position = await signer.contract.findPositionUtxo(
        job.deployment,
        signer.address,
      );
      return !position;
    }
  } catch {
    return true;
  }
  return true;
}

/** Poll for the action's effect; the indexer can lag a few blocks. */
async function verifyEffect(job, signer, attempts = 18) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (await effectHappened(job, signer)) return true;
    await sleep(5_000);
  }
  return false;
}

/** Keep watching a slow transaction after the job reported it as pending. */
async function watchConfirmation(job, provider, txHash) {
  const deadline = Date.now() + 1_800_000;
  while (Date.now() < deadline) {
    await sleep(20_000);
    try {
      const tx = await provider.fetchTxInfo(txHash);
      if (tx?.block) {
        if (await verifyEffect(job, job.actor)) {
          update(job, {
            status: "confirmed",
            step: "confirmed",
            note: null,
            detail: "Confirmed on preprod.",
          });
        } else {
          update(job, {
            status: "error",
            error: `tx ${txHash} was included but the campaign state did not change (the script rejected it)`,
            detail: "The transaction was included, but the script rejected it.",
          });
        }
        return;
      }
    } catch {
      // still not indexed
    }
  }
}

/**
 * Build → sign → submit → confirm one action with a specific credential. The
 * job object is the UI's progress feed; a confirmed block is the source of
 * truth.
 */
async function runAction(job, signer) {
  const { contract } = signer;
  update(job, {
    status: "building",
    step: "building",
    provider: signer.label,
    note: null,
    detail: "Reading the campaign and building the transaction.",
  });
  // Snapshot the state so a phase-2 failure can be told apart from a success.
  job.before = null;
  try {
    job.before = await withRetry(job, "snapshot", () =>
      contract.status(job.deployment),
    );
  } catch {
    // Best effort: the action can still run, it just cannot be verified.
  }

  const built = await withRetry(job, "build", () =>
    contract[job.kind](job.deployment, { userAddress: signer.address }),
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
  if (!(await confirmedOnChain(signer.provider, built.txHash))) {
    // The node accepted the transaction but has not included it yet. That is
    // not a failure: keep the job pending (with the final hash) and watch it
    // in the background, so a slow preprod never turns a landed tx into an
    // error on screen.
    update(job, {
      status: "confirming",
      step: "confirming",
      note: "slow",
      detail: "Submitted to preprod but not included yet. The hash is final; the server keeps watching.",
    });
    void watchConfirmation(job, signer.provider, built.txHash);
    return built.txHash;
  }

  if (!(await verifyEffect(job, signer))) {
    throw new Error(
      `tx ${built.txHash} is on chain but the campaign state did not change; the script rejected the transaction`,
    );
  }

  update(job, {
    status: "confirmed",
    step: "confirmed",
    txHash: built.txHash,
    detail: "Confirmed on preprod.",
  });
  return built.txHash;
}

/**
 * Reserve the credential, enforce the per-session cooldown/limits and run the
 * action in the background. Returns immediately so the HTTP request stays
 * fast; the caller polls /api/jobs/:id.
 */
async function startJob(kind, deployment, session, actor) {
  const now = Date.now();
  const cooldownKey = `${session.id}:${kind}`;
  const until = cooldowns.get(cooldownKey) ?? 0;
  if (now < until) {
    throw new Error(`Wait ${Math.ceil((until - now) / 1000)}s before retrying.`);
  }
  if (actions >= DEMO_LIMIT) throw new Error("Demo action limit reached.");
  if (session.actions >= SESSION_ACTIONS) {
    throw new Error(
      "This demo session reached its action limit; reload the page for a fresh credential.",
    );
  }
  cooldowns.set(cooldownKey, now + COOLDOWN_MS);
  actions += 1;
  session.actions += 1;
  busyLanes.add(actor.lane);

  // Keep the map small: drop jobs older than 10 minutes.
  for (const [id, old] of jobs) {
    if (now - old.createdAt > 600_000) jobs.delete(id);
  }

  const job = {
    id: randomUUID(),
    kind,
    policyId: deployment.policyId,
    deployment,
    credential: actor.address,
    status: "queued",
    step: "building",
    txHash: null,
    error: null,
    note: null,
    attempts: 0,
    provider: actor.label,
    actor,
    before: null,
    detail: "Queued.",
    createdAt: now,
    updatedAt: now,
  };
  jobs.set(job.id, job);

  void (async () => {
    try {
      if (kind === "enroll") {
        update(job, {
          detail: "Funding this session's preprod credential from the demo wallet.",
        });
        await withRetry(job, "fund", () => ensureFunded(session, deployment));
      }
      try {
        await runAction(job, actor);
      } catch (error) {
        if (fallback && actor.fallbackContract && isTransient(error)) {
          update(job, {
            note: "fallback",
            provider: `${actor.label} + Blockfrost fallback`,
            detail: "The primary provider failed; retrying with the Blockfrost fallback.",
          });
          console.warn("[demo] primary failed, using fallback:", error);
          await runAction(job, {
            ...actor,
            contract: actor.fallbackContract,
            fallbackContract: null,
            label: `${actor.label} (Blockfrost fallback)`,
          });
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
    } finally {
      busyLanes.delete(actor.lane);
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
        sessions: true,
        lanes: LANES,
        network: env.env.network,
        fallback: Boolean(fallback),
        providers: [primary.label, fallback?.label].filter(Boolean),
      });
    }

    if (url.pathname === "/api/session" && req.method === "GET") {
      const session = await getSession(req, res);
      return json(res, 200, {
        address: session.address,
        network: env.env.network,
        actions: session.actions,
        maxActions: SESSION_ACTIONS,
        campaigns: [...session.funded],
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
        await confirmedOnChain(primary.provider, built.txHash, primary.address);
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
        // A phase-2 failure would leave no campaign UTxO even though the tx
        // was included; do not register a campaign that does not exist.
        let campaignUtxo = null;
        for (let attempt = 0; attempt < 10 && !campaignUtxo; attempt += 1) {
          campaignUtxo = await primary.contract.findCampaignUtxo(deployment);
          if (!campaignUtxo) await sleep(2_000);
        }
        if (!campaignUtxo) {
          return json(res, 400, {
            error: "campaign UTxO not found after confirmation; the script rejected the transaction",
          });
        }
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
      // Self-healing: every poll of a pending job re-checks the chain, so a
      // transaction included after the initial wait still flips to confirmed.
      if (job.status === "confirming" && job.txHash) {
        try {
          const tx = await primary.provider.fetchTxInfo(job.txHash);
          if (tx?.block && (await effectHappened(job, job.actor))) {
            update(job, {
              status: "confirmed",
              step: "confirmed",
              note: null,
              detail: "Confirmed on preprod.",
            });
          }
        } catch {
          // still not indexed
        }
      }
      // `actor` holds wallets/contracts (circular) and `before` a CampaignView
      // (BigInt); neither can be serialized and neither belongs to the client.
      const { actor: _actor, before: _before, ...jobView } = job;
      return json(res, 200, jobView);
    }

    if (url.pathname.startsWith("/api/")) {
      if (req.method !== "POST") return json(res, 405, { error: "POST only" });
      const kind = url.pathname.slice("/api/".length);
      if (!ACTIONS.has(kind)) return json(res, 404, { error: "unknown action" });
      try {
        const body = await readBody(req);
        const deployment =
          campaignList.find((item) => item.policyId === body.policyId) ?? campaign;
        const session = await getSession(req, res);
        const actors = await resolveActors(kind, deployment, session);
        const actor = actors.find((candidate) => !busyLanes.has(candidate.lane));
        if (!actor) {
          const when = new Date(deployment.lockUntil).toISOString();
          throw new Error(
            kind === "claim"
              ? `Nothing is vested yet in this campaign for the demo (vesting starts ${new Date(deployment.vestStart).toISOString()}).`
              : `No unlocked position is available in this campaign yet (positions unlock at ${when}).`,
          );
        }
        console.log(
          `[demo] ${kind} -> ${deployment.tokenName} as ${actor.address} (${actor.label})`,
        );
        const job = await startJob(kind, deployment, session, actor);
        return json(res, 202, {
          jobId: job.id,
          policyId: job.policyId,
          credential: actor.address,
        });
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
    console.error("[demo] request failed:", error);
    if (!res.headersSent) {
      res.writeHead(500);
      res.end(String(error));
    } else {
      res.end();
    }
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
