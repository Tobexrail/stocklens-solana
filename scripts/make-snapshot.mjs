// Regenerate the bundled snapshot fallback from REAL fetched values.
// Run: node scripts/make-snapshot.mjs   (uses COINGECKO_DEMO_API_KEY if set)
// Keyless GeckoTerminal is rate-limited, so: prices first, then token-info
// calls staggered slowly. With a Demo key this is comfortably within limits.
import { writeFileSync } from "node:fs";
import { UNIVERSE, FLOORS } from "../lib/universe.mjs";
import { fetchDex, fetchReference, fetchTokenInfo, computeRows, buildBrief } from "../lib/radar-core.mjs";

const apiKey = process.env.COINGECKO_DEMO_API_KEY || null;
const [{ json, source }, reference] = await Promise.all([fetchDex(apiKey), fetchReference()]);
const infos = {};
for (const u of UNIVERSE) {
  try { infos[u.mint] = await fetchTokenInfo(u.mint, apiKey); }
  catch (e) { console.warn("info failed", u.symbol, e.message); infos[u.mint] = {}; }
  await new Promise((r) => setTimeout(r, apiKey ? 600 : 3500));
}
const generatedAt = new Date().toISOString();
const rows = computeRows(json, reference, infos, new Date(generatedAt));
const radar = {
  generatedAt, mode: "snapshot-fallback", dexSource: source,
  referenceSource: "Yahoo Finance regular-market price (underlying US listing)",
  floors: FLOORS, rows, brief: buildBrief(rows, generatedAt),
  attribution: "Onchain data by CoinGecko / GeckoTerminal. Reference prices by Yahoo Finance.",
  snapshotNote: `Real values fetched ${generatedAt}. Served only when live upstreams fail; UI labels it as snapshot with this timestamp.`,
};
const out = JSON.stringify(radar, null, 2);
writeFileSync(new URL("../data/snapshot.json", import.meta.url), out);
writeFileSync(new URL("../public/snapshot.json", import.meta.url), out);
console.log(`snapshot written ${generatedAt}: ${rows.length} rows`);
for (const r of rows) console.log(r.symbol, "dex", r.dexPrice, "ref", r.reference?.price, "gap%", r.gapPct, r.verdict, r.flags.join(","));
