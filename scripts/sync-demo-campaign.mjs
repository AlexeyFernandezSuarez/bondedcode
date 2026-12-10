// Point the demo dashboard at the last campaign in off-chain/campaigns.json.
// Run by `just demo` so the static frontend and the demo server always agree.
import { readFileSync, writeFileSync } from "node:fs";

const file = "off-chain/campaigns.json";
const campaigns = JSON.parse(readFileSync(file, "utf8"));
const last = Array.isArray(campaigns) ? campaigns.at(-1) : campaigns;
if (!last) {
  console.error(`No campaign in ${file}. Create one with the campaign CLI first.`);
  process.exit(1);
}
writeFileSync(
  "frontend/public/campaigns.json",
  `${JSON.stringify([last], null, 2)}\n`,
);
console.log(`Demo campaign: ${last.tokenName} (${last.policyId})`);
