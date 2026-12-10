// Preprod smoke test: sends 1 ADA to itself from the deploy wallet through the
// configured provider. Proves wallet + provider + submit work on preprod.
// Run from a directory that resolves @meshsdk/core (e.g. off-chain/).
// Usage: OUT_DIR=<project root> node preprod-send-test.mjs
import fs from "node:fs";
import path from "node:path";
import { BlockfrostProvider, MeshWallet, TxBuilder, output } from "@meshsdk/core";

const root = process.env.OUT_DIR || process.cwd();

function readEnv(file) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].replace(/^"|"$/g, "");
  }
  return out;
}

const walletEnv = readEnv(path.join(root, "wallet", "deploy.env"));
const demeter = readEnv(path.join(root, ".env.demeter"));
const words = (walletEnv.MNEMONIC || "").split(/\s+/).filter(Boolean);
const baseUrl = process.env.BLOCKFROST_BASE_URL || demeter.DEMETER_BLOCKFROST_PREPROD_URL_2;

if (words.length < 12) throw new Error("falta wallet/deploy.env con MNEMONIC");
if (!baseUrl) throw new Error("falta DEMETER_BLOCKFROST_PREPROD_URL_2 o BLOCKFROST_BASE_URL");

const provider = new BlockfrostProvider(baseUrl);
const wallet = new MeshWallet({
  networkId: 0,
  fetcher: provider,
  submitter: provider,
  key: { type: "mnemonic", words },
});
await wallet.init();

const address = await wallet.getChangeAddress();
const utxos = await wallet.getUtxos();
if (!utxos.length) {
  console.error(`La wallet ${address} no tiene UTxOs. Fondeala con el faucet de preprod.`);
  process.exit(1);
}

const builder = new TxBuilder({ network: "preprod", provider });
const built = await builder.build(
  output({ address, value: { lovelace: 1_000_000n } }),
  { payer: wallet },
);
await built.sign();
await built.submit();
console.log("TX enviada: " + built.txHash);
console.log("Address: " + address);
