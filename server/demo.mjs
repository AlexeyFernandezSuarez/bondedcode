// Demo server-side signer for Tracción.
//
// Solves the "judges won't install a CIP-30 extension" problem: serves the
// built frontend and exposes POST /api/enroll|claim|unlock. The server signs
// with a PREPROD-ONLY wallet (the deploy wallet in off-chain/.env.local, or
// DEMO_MNEMONIC) and submits the transaction. No browser wallet is needed.
//
//   just demo
//   # or: node server/demo.mjs
//
// LOCAL/TESTNET ONLY. The mnemonic stays in off-chain/.env.local (gitignored)
// or the host's environment; it is never returned by the API or committed.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(process.argv[2] ?? ".");
const offchain = resolve(root, "off-chain");
const frontendDist = resolve(root, "frontend/dist");
const host = process.env.HOST ?? "0.0.0.0";
const port = Number(process.env.PORT ?? "4173");

process.chdir(offchain);

if (process.env.DEMO_MNEMONIC) {
  process.env.MNEMONIC = process.env.DEMO_MNEMONIC;
}

const { loadEnv, createWalletFromEnv, resolveNetwork, loadDeployment, waitForTx } =
  await import(pathToFileURL(join(offchain, "dist/node.js")).href);
const { settingsRefFor } = await import(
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

const campaigns = JSON.parse(await readFile(join(offchain, "campaigns.json"), "utf8"));
const campaign = Array.isArray(campaigns) ? campaigns.at(-1) : campaigns;
if (!campaign) {
  console.error("No campaign in off-chain/campaigns.json. Run the campaign CLI create first.");
  process.exit(1);
}

const { wallet, provider } = await createWalletFromEnv(env.env);
const network = await resolveNetwork(env.env, provider);
const settings = settingsRefFor(settingsDeployment, env.env.networkId);
const contract = new CampaignContract({
  provider,
  wallet,
  network,
  settings,
  networkId: env.env.networkId,
});
const address = await wallet.getChangeAddress();

const ACTIONS = new Set(["enroll", "claim", "unlock"]);
const cooldowns = new Map();
let actions = 0;
const DEMO_LIMIT = Number(process.env.DEMO_LIMIT ?? "60");
const COOLDOWN_MS = 8_000;

function json(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

async function run(kind) {
  const now = Date.now();
  const until = cooldowns.get(kind) ?? 0;
  if (now < until) {
    throw new Error(`Esperá ${Math.ceil((until - now) / 1000)}s antes de reintentar.`);
  }
  if (actions >= DEMO_LIMIT) {
    throw new Error("Límite de acciones del demo alcanzado.");
  }
  cooldowns.set(kind, now + COOLDOWN_MS);
  actions += 1;

  const built = await contract[kind](campaign);
  await built.sign();
  await built.submit();
  await waitForTx(provider, built.txHash);
  return built.txHash;
}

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
        address,
        network: env.env.network,
      });
    }

    if (url.pathname.startsWith("/api/")) {
      if (req.method !== "POST") return json(res, 405, { error: "POST only" });
      const kind = url.pathname.slice("/api/".length);
      if (!ACTIONS.has(kind)) return json(res, 404, { error: "unknown action" });
      try {
        const txHash = await run(kind);
        return json(res, 200, { txHash });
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
  console.log(`Demo wallet: ${address}`);
  console.log("TESTNET ONLY. No browser wallet or extension required.");
});
