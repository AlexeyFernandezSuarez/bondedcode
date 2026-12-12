// Seed a campaign with a pool of demo credentials derived from the deploy
// mnemonic (account indexes 1..N), so the hosted server can claim/unlock their
// positions for judges without storing extra secrets.
//
// Usage (from off-chain/, after the campaign is created and is the last entry
// in campaigns.json, or with TOKEN=<name>):
//   COUNT=8 TOKEN=DEMO26 node seed-lanes.mjs
//
// The pool campaign must still be before its `lock_until` when this runs: all
// positions (the demo wallet's account 0 included) are created here and are
// claimable/unlockable once that time passes.
import { readFile } from "node:fs/promises";
import { loadEnv, createWalletFromEnv, createWalletFromMnemonic, fundOutputs, loadDeployment, resolveNetwork, waitForTx } from "./dist/node.js";
import { settingsRefFor, chainTime } from "./dist/settings.js";
import { CampaignContract } from "./dist/campaign.js";

const COUNT = Number(process.env.COUNT ?? "8");
const TOKEN = process.env.TOKEN ?? "";
const FUND_ADA = BigInt(process.env.FUND_ADA ?? "40000000"); // 40 tADA per lane
const FUND_LOCK_EXTRA = BigInt(process.env.FUND_LOCK_EXTRA ?? "20");

const env = loadEnv();
if (!env.ok) throw new Error(`Missing configuration: ${env.missing.join(", ")}`);

const { wallet: payer, provider } = await createWalletFromEnv(env.env);
const network = await resolveNetwork(env.env, provider);
const settings = settingsRefFor(loadDeployment(), env.env.networkId);
const campaigns = JSON.parse(await readFile("campaigns.json", "utf8"));
const deployment = TOKEN
  ? campaigns.find((item) => item.tokenName === TOKEN)
  : campaigns.at(-1);
if (!deployment) throw new Error(`No campaign ${TOKEN || "(last entry)"} in campaigns.json`);

const contractFor = (wallet) =>
  new CampaignContract({
    provider,
    wallet,
    network,
    settings,
    networkId: env.env.networkId,
  });

const now = await chainTime(provider);
if (now >= Number(deployment.lockUntil)) {
  throw new Error(
    `Campaign ${deployment.tokenName} already closed at ${new Date(Number(deployment.lockUntil)).toISOString()}; create a new pool campaign first.`,
  );
}

const lockUnit = deployment.lockPolicy + deployment.lockNameHex;
const lockAmount = BigInt(deployment.lockAmount);
const lanes = [];
for (let index = 1; index <= COUNT; index += 1) {
  const wallet = await createWalletFromMnemonic(
    env.env.mnemonic,
    provider,
    env.env.networkId,
    index,
  );
  lanes.push({ index, wallet, address: await wallet.getChangeAddress() });
}

console.log(`Campaign: ${deployment.tokenName} · ${deployment.campaignAddress}`);
console.log(`Pool accounts: 0 (demo wallet) + ${lanes.map((lane) => lane.index).join(", ")}`);

// Top up only what each account is missing: a lane may already hold change
// from an earlier batch, and a blind "any UTxO means funded" check would leave
// it without enough LOCK for a new position.
const balanceOf = (utxos, unit) =>
  utxos.reduce(
    (sum, utxo) =>
      sum +
      BigInt(utxo.output.amount.find((asset) => asset.unit === unit)?.quantity ?? "0"),
    0n,
  );
const tops = [];
for (const lane of lanes) {
  const utxos = await provider.fetchAddressUTxOs(lane.address);
  const ada = balanceOf(utxos, "lovelace");
  const lock = balanceOf(utxos, lockUnit);
  const needAda = FUND_ADA - ada;
  const needLock = lockAmount + FUND_LOCK_EXTRA - lock;
  if (needAda > 0n || needLock > 0n) {
    const assets = [];
    if (needAda > 0n) assets.push({ unit: "lovelace", quantity: needAda.toString() });
    if (needLock > 0n) assets.push({ unit: lockUnit, quantity: needLock.toString() });
    tops.push({ address: lane.address, assets });
  }
}
if (tops.length > 0) {
  const txHash = await fundOutputs({ wallet: payer, provider, outputs: tops });
  console.log(`topped up ${tops.length} accounts in ${txHash}`);
  for (const lane of tops) await waitForTx(provider, txHash, lane.address);
} else {
  console.log("pool accounts already funded");
}

// The demo wallet (account 0) enrolls too, so the pool campaign shows N+1
// positions and the default signer has one of them.
const demoWallet = await createWalletFromMnemonic(
  env.env.mnemonic,
  provider,
  env.env.networkId,
  0,
);
const demoContract = contractFor(demoWallet);
try {
  const built = await demoContract.enroll(deployment);
  await built.sign();
  await built.submit();
  await waitForTx(provider, built.txHash, deployment.campaignAddress);
  console.log(`enrolled demo wallet (account 0): ${built.txHash}`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (!/already enrolled/i.test(message)) throw error;
  console.log("demo wallet already enrolled");
}

for (const lane of lanes) {
  const contract = contractFor(lane.wallet);
  try {
    const built = await contract.enroll(deployment);
    await built.sign();
    await built.submit();
    await waitForTx(provider, built.txHash, deployment.campaignAddress);
    console.log(`enrolled account ${lane.index}: ${built.txHash}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/already enrolled/i.test(message)) {
      console.log(`account ${lane.index} already enrolled`);
      continue;
    }
    throw error;
  }
}

console.log("pool seeded; positions become actionable at lock/vest time");
