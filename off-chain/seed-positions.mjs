// Seed a campaign with N distinct credentials so the dashboard shows a populated
// campaign (one position per credential; the demo wallet is one of them).
//
// Usage (from off-chain/): COUNT=5 node seed-positions.mjs
// The last campaign in campaigns.json must be open and is the target.
//
// Mnemonics are written to ../wallet/fleet-<token>.json (gitignored).
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { MeshWallet, MeshTxBuilder } from "@meshsdk/core";
import {
  loadEnv,
  createWalletFromEnv,
  resolveNetwork,
  loadDeployment,
  waitForTx,
} from "./dist/node.js";
import { settingsRefFor } from "./dist/settings.js";
import { CampaignContract } from "./dist/campaign.js";

const COUNT = Number(process.env.COUNT ?? "5");
const TOKEN = process.env.TOKEN ?? "";
const FUND_ADA = 150_000_000;
const FUND_LOCK = 60;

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

const lockUnit = deployment.lockPolicy + deployment.lockNameHex;
const payerAddress = await payer.getChangeAddress();
const payerContract = new CampaignContract({
  provider,
  wallet: payer,
  network,
  settings,
  networkId: env.env.networkId,
});

try {
  const built = await payerContract.enroll(deployment);
  await built.sign();
  await built.submit();
  await waitForTx(provider, built.txHash, payerAddress);
  console.log(`demo wallet enrolled: ${built.txHash}`);
} catch (error) {
  console.log(`demo wallet not enrolled: ${error instanceof Error ? error.message : error}`);
}

const fleet = [];
for (let i = 0; i < COUNT; i += 1) {
  const words = MeshWallet.brew();
  const wallet = new MeshWallet({
    networkId: env.env.networkId,
    fetcher: provider,
    submitter: provider,
    key: { type: "mnemonic", words },
  });
  const address = await wallet.getChangeAddress();

  const utxos = await payer.getUtxos();
  const unsigned = await new MeshTxBuilder({ fetcher: provider, submitter: provider })
    .txOut(address, [
      { unit: "lovelace", quantity: String(FUND_ADA) },
      { unit: lockUnit, quantity: String(FUND_LOCK) },
    ])
    .changeAddress(payerAddress)
    .selectUtxosFrom(utxos)
    .complete();
  const signed = await payer.signTx(unsigned, false);
  const fundTx = await payer.submitTx(signed);
  await waitForTx(provider, fundTx, address);
  console.log(`funded ${i + 1}/${COUNT}: ${address} (${fundTx})`);

  fleet.push({ words, address, fundTx });
}

for (const [index, item] of fleet.entries()) {
  const wallet = new MeshWallet({
    networkId: env.env.networkId,
    fetcher: provider,
    submitter: provider,
    key: { type: "mnemonic", words: item.words },
  });
  const contract = new CampaignContract({
    provider,
    wallet,
    network,
    settings,
    networkId: env.env.networkId,
  });
  const built = await contract.enroll(deployment);
  await built.sign();
  await built.submit();
  await waitForTx(provider, built.txHash, item.address);
  item.enrollTx = built.txHash;
  console.log(`enrolled ${index + 1}/${fleet.length}: ${item.address} (${built.txHash})`);
}

await mkdir("../wallet", { recursive: true }).catch(() => {});
const file = `../wallet/fleet-${deployment.tokenName}.json`;
await writeFile(file, `${JSON.stringify(fleet, null, 2)}\n`);
console.log(`fleet saved to ${file}`);
