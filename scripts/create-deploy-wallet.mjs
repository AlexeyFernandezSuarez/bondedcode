// Creates a throwaway preprod deploy wallet if one does not exist.
// The mnemonic is written to OUT (default wallet/deploy.env), mode 0600, and is
// never printed. Only the public address is printed.
//
// Run from a directory that can resolve @meshsdk/core, e.g. off-chain/.
import fs from "node:fs";
import path from "node:path";
import { MeshWallet } from "@meshsdk/core";

const out = process.env.OUT || "wallet/deploy.env";

function printExisting() {
  const text = fs.readFileSync(out, "utf8");
  const m = text.match(/^ADDRESS=(.+)$/m);
  if (!m) throw new Error("wallet file without ADDRESS: " + out);
  console.log("ADDRESS=" + m[1].trim());
  console.log("(wallet existente, no se regeneró)");
}

if (fs.existsSync(out)) {
  printExisting();
  process.exit(0);
}

const words = MeshWallet.brew();
if (!Array.isArray(words)) throw new Error("MeshWallet.brew() no devolvió palabras");

const wallet = new MeshWallet({
  networkId: 0,
  key: { type: "mnemonic", words },
});
await wallet.init();
const address = await wallet.getChangeAddress();

fs.mkdirSync(path.dirname(out), { recursive: true, mode: 0o700 });
fs.writeFileSync(
  out,
  `# Wallet de deploy SOLO para preprod. No commitear. No compartir.\nMNEMONIC="${words.join(" ")}"\nADDRESS=${address}\n`,
  { mode: 0o600 },
);

console.log("ADDRESS=" + address);
console.log("Seed guardada en " + out + " (0600, gitignored)");
