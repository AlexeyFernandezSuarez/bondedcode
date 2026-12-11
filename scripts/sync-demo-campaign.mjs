// Point the demo dashboard at the most recent campaigns in
// off-chain/campaigns.json (newest first). Run by `just demo` so the static
// frontend and the demo server always agree.
//
// The dashboard shows a list: the newest campaign is the one judges enroll in,
// older ones stay visible with their real (closed / vested) state.
import { readFileSync, writeFileSync } from "node:fs";

const file = "off-chain/campaigns.json";
const limit = Number(process.env.DEMO_CAMPAIGNS ?? "2");
const all = JSON.parse(readFileSync(file, "utf8"));
const list = (Array.isArray(all) ? all : [all]).filter(Boolean).slice(-limit).reverse();
if (list.length === 0) {
  console.error(`No campaign in ${file}. Create one with the campaign CLI first.`);
  process.exit(1);
}
writeFileSync(
  "frontend/public/campaigns.json",
  `${JSON.stringify(list, null, 2)}\n`,
);
console.log(
  `Demo campaigns: ${list.map((item) => item.tokenName).join(", ")} (newest first)`,
);
