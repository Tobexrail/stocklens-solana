// Server-side data proxy. The CoinGecko Demo key lives ONLY in Netlify env
// (COINGECKO_DEMO_API_KEY) and never ships to the browser.
// Cache: radar payload 90s in-memory + CDN cache headers, so upstream calls
// stay ~1 batched CoinGecko call / 90s (well under Demo limits) no matter
// how many judges hit the page. Token-info metadata cached 1h.
// On any upstream failure: serve the bundled real-values snapshot, labelled.
import { buildRadar, fetchTokenInfo } from "../../lib/radar-core.mjs";
import { UNIVERSE } from "../../lib/universe.mjs";
import snapshot from "../../data/snapshot.json" with { type: "json" };

let cache = { at: 0, body: null };
let infoCache = { at: 0, infos: {} };
const RADAR_TTL_MS = 90_000;
const INFO_TTL_MS = 3_600_000;

async function getInfos(apiKey) {
  if (Date.now() - infoCache.at < INFO_TTL_MS && Object.keys(infoCache.infos).length) return infoCache.infos;
  const infos = {};
  for (const u of UNIVERSE) {
    try { infos[u.mint] = await fetchTokenInfo(u.mint, apiKey); }
    catch { infos[u.mint] = infoCache.infos[u.mint] ?? {}; }
    await new Promise((r) => setTimeout(r, apiKey ? 350 : 1200));
  }
  infoCache = { at: Date.now(), infos };
  return infos;
}

export default async () => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "public, max-age=60, s-maxage=90, stale-while-revalidate=600",
  };
  if (cache.body && Date.now() - cache.at < RADAR_TTL_MS) {
    return new Response(cache.body, { headers: { ...headers, "X-Radar-Cache": "hit" } });
  }
  const apiKey = process.env.COINGECKO_DEMO_API_KEY || null;
  try {
    const infos = await getInfos(apiKey).catch(() => ({}));
    const radar = await buildRadar({ apiKey, infos });
    const body = JSON.stringify(radar);
    cache = { at: Date.now(), body };
    return new Response(body, { headers: { ...headers, "X-Radar-Cache": "miss" } });
  } catch (err) {
    const body = JSON.stringify({ ...snapshot, servedBecause: `live upstream failed: ${err.message}` });
    return new Response(body, { headers: { ...headers, "X-Radar-Cache": "snapshot" } });
  }
};

export const config = { path: "/api/radar" };
