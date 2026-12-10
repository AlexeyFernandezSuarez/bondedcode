// Diagnostic: verifies that MeshJS 2.x can read preprod through the configured
// provider, without printing any secret. Run from WSL:
//   set -a; . ./.env.demeter; set +a
//   node scripts/probe-mesh-provider.mjs
import { BlockfrostProvider, KoiosProvider, U5CProvider } from "@meshsdk/core";

function describe(e) {
  if (!e) return "unknown";
  if (typeof e === "string") return e;
  return [e.message, e.code, e.status, e.error].filter(Boolean).join(" | ") || JSON.stringify(e).slice(0, 200);
}

async function probe(name, make) {
  try {
    const provider = make();
    const params = await provider.fetchProtocolParameters();
    console.log(`  ✅ ${name} (epoch ${params?.epoch ?? "?"})`);
    return true;
  } catch (e) {
    console.log(`  ❌ ${name}: ${describe(e)}`);
    return false;
  }
}

const candidates = [];

const u5cUrl = process.env.DEMETER_UTXORPC_PREPROD_URL;
const u5cKey = process.env.DEMETER_UTXORPC_PREPROD_KEY;
if (u5cUrl && u5cKey) {
  const url = u5cUrl.startsWith("http") ? u5cUrl : `https://${u5cUrl}`;
  candidates.push([
    "Demeter UTxO RPC (preprod)",
    () => new U5CProvider({ url, headers: { "dmtr-api-key": u5cKey } }),
  ]);
}

if (process.env.DEMETER_BLOCKFROST_PREPROD_URL_2) {
  candidates.push([
    "Demeter Blockfrost (preprod, key-in-host)",
    () => new BlockfrostProvider(process.env.DEMETER_BLOCKFROST_PREPROD_URL_2),
  ]);
}

if (process.env.KOIOS_TOKEN) {
  candidates.push(["Koios (preprod, token)", () => new KoiosProvider("preprod", process.env.KOIOS_TOKEN)]);
}

if (!candidates.length) {
  console.log("  ⚠ sin providers configurados (.env.demeter)");
  process.exit(1);
}

let ok = false;
for (const [name, make] of candidates) {
  ok = await probe(name, make);
  if (ok) break;
}

if (!ok) process.exit(1);
