// Prints the preprod balance of the deploy wallet without exposing secrets.
// Usage: node scripts/wallet-balance.mjs
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const walletFile = path.join(root, "wallet", "deploy.env");
const demeterFile = path.join(root, ".env.demeter");

function readEnv(file) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].replace(/^"|"$/g, "");
  }
  return out;
}

const wallet = readEnv(walletFile);
const demeter = readEnv(demeterFile);
const address = wallet.ADDRESS;
const baseUrl = process.env.DEMETER_BLOCKFROST_PREPROD_URL_2 || demeter.DEMETER_BLOCKFROST_PREPROD_URL_2;

if (!address) {
  console.error("Falta wallet/deploy.env (correr scripts/create-wallet-wsl.sh).");
  process.exit(1);
}
if (!baseUrl) {
  console.error("Falta .env.demeter con DEMETER_BLOCKFROST_PREPROD_URL_2.");
  process.exit(1);
}

const res = await fetch(`${baseUrl}/addresses/${address}`, {
  headers: { accept: "application/json" },
});
if (res.status === 404) {
  console.log("Saldo: 0 ADA (address sin fondos todavía)");
  process.exit(0);
}
if (!res.ok) {
  console.error(`Blockfrost respondió ${res.status}`);
  process.exit(1);
}
const data = await res.json();
const lovelace = (data.amount || []).find((a) => a.unit === "lovelace")?.quantity ?? "0";
const tokens = (data.amount || []).filter((a) => a.unit !== "lovelace");
console.log(`Address: ${address}`);
console.log(`Saldo: ${(Number(lovelace) / 1_000_000).toFixed(2)} ADA`);
if (tokens.length) console.log(`Tokens: ${tokens.length}`);
