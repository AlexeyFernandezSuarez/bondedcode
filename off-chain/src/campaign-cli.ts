/**
 * CLI for the vested campaign engine. Runs against the environment described by
 * ../.env + .env.local (local Yaci devnet when INDEXER_URL is set, otherwise
 * Demeter/preprod with DEMETER_API_KEY).
 *
 *   npx tsx src/campaign-cli.ts mint-test --token TIDE --quantity 1000000
 *   npx tsx src/campaign-cli.ts create --reward-policy <id> --reward-name TIDE ...
 *   npx tsx src/campaign-cli.ts enroll
 *   npx tsx src/campaign-cli.ts claim
 *   npx tsx src/campaign-cli.ts unlock
 *   npx tsx src/campaign-cli.ts close
 *   npx tsx src/campaign-cli.ts status
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";

import type { BuiltTx } from "@meshsdk/core";

import { CampaignContract, type CampaignDeployment } from "./campaign.js";
import {
  type ChainProvider,
  createWalletFromEnv,
  loadDeployment,
  loadEnv,
  resolveNetwork,
  topupOnDevnet,
  waitForTx,
} from "./node.js";
import { chainTime, settingsRefFor } from "./settings.js";

/** Deployments created by this CLI (public chain data, safe to commit). */
const FILE = "campaigns.json";
/** Dev-only demo tokens minted by `mint-test`. */
const TOKENS_FILE = "test-tokens.json";

/** Read the deployment list; a missing file means "no campaigns yet". */
function readCampaigns(): CampaignDeployment[] {
  if (!existsSync(FILE)) return [];
  return JSON.parse(readFileSync(FILE, "utf8")) as CampaignDeployment[];
}

/** Persist the deployment list as pretty JSON with a trailing newline. */
function saveCampaigns(list: CampaignDeployment[]): void {
  writeFileSync(FILE, `${JSON.stringify(list, null, 2)}\n`);
}

/** The newest campaign is the default target of the action commands. */
function pickCampaign(): CampaignDeployment {
  const list = readCampaigns();
  if (list.length === 0) throw new Error(`No campaigns in ${FILE}. Run create first.`);
  return list[list.length - 1];
}

/** Read `--name value` from argv; a missing or flag-like value uses the fallback. */
function arg(name: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(name);
  if (i === -1) return fallback;
  const value = process.argv[i + 1];
  if (!value || value.startsWith("--")) return fallback;
  return value;
}

/** Like `arg`, but a missing value is a usage error. */
function requireArg(name: string): string {
  const value = arg(name);
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}

/**
 * Load the environment, connect the wallet/provider and resolve the Settings
 * instance every campaign transaction references. On a Yaci devnet it also
 * tops the wallet up from the faucet.
 */
async function connect() {
  const env = loadEnv();
  if (!env.ok) {
    throw new Error(`Missing configuration: ${env.missing.join(", ")}. See .env.example.`);
  }
  const { wallet, provider } = await createWalletFromEnv(env.env);
  const network = await resolveNetwork(env.env, provider);

  const settingsDeployment = loadDeployment();
  if (settingsDeployment === null) {
    throw new Error(
      "No settings.json. Launch the contracts-library Settings instance first: " +
        "npx tsx src/cli.ts settings-init 0",
    );
  }
  const settings = settingsRefFor(settingsDeployment, env.env.networkId);
  const contract = new CampaignContract({
    provider,
    wallet,
    network,
    settings,
    networkId: env.env.networkId,
  });
  const address = await wallet.getChangeAddress();
  if (await topupOnDevnet(provider, address, "10000")) {
    console.log(`Funded ${address.slice(0, 20)}… from the devnet faucet.`);
  }
  return { env: env.env, wallet, provider, contract, address, settings };
}

/** Sign, submit and wait until the tx is indexable at `address`. */
async function submitAndWait(
  provider: ChainProvider,
  label: string,
  built: BuiltTx,
  address: string,
) {
  await built.sign();
  console.log(`${label} tx: ${built.txHash}`);
  try {
    await built.submit();
  } catch (e) {
    console.error("SUBMIT_ERROR", e);
    throw e;
  }
  await waitForTx(provider, built.txHash, address);
}

/** `mint-test`: mint the dev-only one-shot test token and remember its unit. */
async function mintTest() {
  const { contract, provider, address } = await connect();
  const tokenName = arg("--token", "TIDE")!;
  const quantity = BigInt(arg("--quantity", "1000000")!);
  const { built, policyId, unit } = await contract.mintTestToken(tokenName, quantity);
  await submitAndWait(provider, "mint-test", built, address);

  const tokens = existsSync(TOKENS_FILE)
    ? (JSON.parse(readFileSync(TOKENS_FILE, "utf8")) as Record<string, unknown>)
    : {};
  tokens[tokenName] = { policyId, quantity: String(quantity), unit };
  writeFileSync(TOKENS_FILE, `${JSON.stringify(tokens, null, 2)}\n`);
  console.log(`token: ${tokenName}`);
  console.log(`policy id: ${policyId}`);
  console.log(`unit: ${unit}`);
}

/**
 * `create`: mint the campaign NFT, lock the reward budget and write
 * campaigns.json. Relative schedule flags are minutes from chain time.
 */
async function create() {
  const { contract, provider, env, address, settings } = await connect();

  const tokenName = arg("--token", `CAMP${Date.now()}`)!;
  const rewardPolicy = requireArg("--reward-policy");
  const rewardName = arg("--reward-name", "TIDE")!;
  const rewardNameHex = Buffer.from(rewardName, "utf8").toString("hex");
  const rewardPerUser = BigInt(arg("--reward-per-user", "100")!);
  const budget = BigInt(arg("--budget", "10000")!);
  const lockAmount = BigInt(arg("--lock-amount", "5000000")!);
  const lockPolicy = arg("--lock-policy", "")!;
  const lockName = arg("--lock-name", "")!;
  const lockNameHex = lockName
    ? Buffer.from(lockName, "utf8").toString("hex")
    : "";
  const base = await chainTime(provider);
  const minutes = (name: string, fallback: number) =>
    base + Number(arg(name, String(fallback))!) * 60_000;

  const lockUntil = minutes("--lock-minutes", 30);
  const vestStart = minutes("--vest-start-minutes", 31);
  const vestEnd = minutes("--vest-end-minutes", 90);
  const vestRecovery = minutes("--recovery-minutes", 120);
  const end = minutes("--end-minutes", 30);

  const { built, scripts, seed, datum } = await contract.createCampaign({
    tokenName,
    rewardPolicy,
    rewardNameHex,
    rewardPerUser,
    budget,
    lockPolicy,
    lockNameHex,
    lockAmount,
    lockUntil,
    vestStart,
    vestEnd,
    vestRecovery,
    end,
    ownerAddress: address,
  });
  await submitAndWait(provider, "create", built, scripts.campaignAddress);

  const deployment: CampaignDeployment = {
    network: env.network,
    tokenName,
    tokenNameHex: scripts.tokenNameHex,
    seed,
    policyId: scripts.policyId,
    campaignAddress: scripts.campaignAddress,
    settings,
    rewardPolicy,
    rewardNameHex,
    lockPolicy,
    lockNameHex,
    rewardPerUser: String(rewardPerUser),
    budget: String(budget),
    lockAmount: String(lockAmount),
    lockUntil,
    vestStart,
    vestEnd,
    vestRecovery,
    end,
    owner: datum.owner,
    ownerAddress: address,
    createdAt: Date.now(),
  };
  const list = readCampaigns();
  list.push(deployment);
  saveCampaigns(list);

  console.log(`campaign id: ${scripts.policyId}${scripts.tokenNameHex}`);
  console.log(`campaign address: ${scripts.campaignAddress}`);
  console.log(`reward: ${rewardPerUser} per user, budget ${budget}`);
  console.log(`lock ${lockAmount} ${lockName || "ADA"} until ${new Date(lockUntil).toISOString()}`);
  console.log(`vest ${new Date(vestStart).toISOString()} -> ${new Date(vestEnd).toISOString()}`);
  console.log(`saved to ${FILE}`);
}

/** `enroll`: lock the qualifying asset and create the position + vesting. */
async function enroll() {
  const { contract, provider, address } = await connect();
  const deployment = pickCampaign();
  let built;
  try {
    built = await contract.enroll(deployment);
  } catch (e) {
    console.error("ENROLL_ERROR", e);
    throw e;
  }
  await submitAndWait(provider, "enroll", built, address);
}

/** `claim`: withdraw the reward vested at chain time. */
async function claim() {
  const { contract, provider, address } = await connect();
  const deployment = pickCampaign();
  const built = await contract.claim(deployment);
  await submitAndWait(provider, "claim", built, address);
}

/** `unlock`: return the principal and burn the receipt NFT. */
async function unlock() {
  const { contract, provider, address } = await connect();
  const deployment = pickCampaign();
  const built = await contract.unlock(deployment);
  await submitAndWait(provider, "unlock", built, address);
}

/** `close`: after `end`, return the unallocated budget to the owner. */
async function close() {
  const { contract, provider, address } = await connect();
  const deployment = pickCampaign();
  const built = await contract.close(deployment);
  await submitAndWait(provider, "close", built, address);
}

/** `status`: print the campaign view with BigInt amounts as strings. */
async function status() {
  const { contract } = await connect();
  const deployment = pickCampaign();
  const view = await contract.status(deployment);
  console.log(
    JSON.stringify(
      view,
      (_, value) => (typeof value === "bigint" ? value.toString() : value),
      2,
    ),
  );
}

/** Dispatch the subcommand; no subcommand prints the usage line. */
async function main() {
  const cmd = process.argv[2];
  if (cmd === "mint-test") return mintTest();
  if (cmd === "create") return create();
  if (cmd === "enroll") return enroll();
  if (cmd === "claim") return claim();
  if (cmd === "unlock") return unlock();
  if (cmd === "close") return close();
  if (cmd === "status") return status();
  console.log(
    "usage: npx tsx src/campaign-cli.ts <mint-test|create|enroll|claim|unlock|close|status>",
  );
  process.exitCode = 1;
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
