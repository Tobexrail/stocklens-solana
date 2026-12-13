// StockLens Solana — data core.
// Primary data: CoinGecko Onchain API (Solana) via Demo key when configured
// (header x-cg-demo-api-key, https://api.coingecko.com/api/v3/onchain/...).
// Keyless fallback: GeckoTerminal public API (CoinGecko's onchain API surface,
// same schema) so the app never renders a dead page.
// Reference prices: Yahoo Finance regular-market price for the underlying
// US listing, always labelled with source + timestamp. Never fabricated.
import { UNIVERSE, FLOORS } from "./universe.mjs";

const CG_BASE = "https://api.coingecko.com/api/v3";
const GT_BASE = "https://api.geckoterminal.com/api/v2";

async function getJson(url, headers = {}, timeoutMs = 12000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: { Accept: "application/json", ...headers }, signal: ctl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status} ${url.split("?")[0]}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

// One batched call for the whole universe: prices, reserve, volume, top pools.
export async function fetchDex(apiKey) {
  const mints = UNIVERSE.map((u) => u.mint).join(",");
  if (apiKey) {
    const url = `${CG_BASE}/onchain/networks/solana/tokens/multi/${mints}?include=top_pools`;
    const json = await getJson(url, { "x-cg-demo-api-key": apiKey });
    return { json, source: "CoinGecko Onchain API (Demo key) — /onchain/networks/solana/tokens/multi" };
  }
  const url = `${GT_BASE}/networks/solana/tokens/multi/${mints}?include=top_pools`;
  const json = await getJson(url);
  return { json, source: "GeckoTerminal public API (CoinGecko onchain, keyless fallback) — /networks/solana/tokens/multi" };
}

// Per-token risk metadata: GT Score, mint/freeze authority, holders.
// Cached hard by callers (changes slowly); failures degrade to nulls.
export async function fetchTokenInfo(mint, apiKey) {
  const url = apiKey
    ? `${CG_BASE}/onchain/networks/solana/tokens/${mint}/info`
    : `${GT_BASE}/networks/solana/tokens/${mint}/info`;
  const headers = apiKey ? { "x-cg-demo-api-key": apiKey } : {};
  const json = await getJson(url, headers);
  const a = json?.data?.attributes ?? {};
  return {
    gtScore: a.gt_score ?? null,
    mintAuthority: a.mint_authority ?? null,
    freezeAuthority: a.freeze_authority ?? null,
    holders: a.holders?.count ?? null,
    imageUrl: a.image_url ?? null,
    coingeckoCoinId: a.coingecko_coin_id ?? null,
  };
}

// Reference prices for underlyings, one batched Yahoo spark call.
export async function fetchReference() {
  const symbols = UNIVERSE.map((u) => u.ref.replace(".us", "").toUpperCase()).join(",");
  const url = `https://query1.finance.yahoo.com/v7/finance/spark?symbols=${symbols}&range=1d&interval=1d`;
  const json = await getJson(url, { "User-Agent": "Mozilla/5.0" });
  const out = {};
  for (const item of json?.spark?.result ?? []) {
    const meta = item?.response?.[0]?.meta;
    if (meta?.regularMarketPrice) {
      out[item.symbol] = {
        price: meta.regularMarketPrice,
        time: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : null,
        exchange: meta.fullExchangeName ?? meta.exchangeName ?? null,
        source: "Yahoo Finance regular-market price",
      };
    }
  }
  return out;
}

export function computeRows(dexJson, reference, infos = {}, now = new Date()) {
  const byMint = new Map((dexJson?.data ?? []).map((t) => [t.attributes.address, t.attributes]));
  const pools = new Map((dexJson?.included ?? []).map((p) => [p.id, p.attributes]));
  const rows = UNIVERSE.map((u) => {
    const a = byMint.get(u.mint);
    const ref = reference[u.ref.replace(".us", "").toUpperCase()] ?? null;
    const dexPrice = a?.price_usd ? Number(a.price_usd) : null;
    const reserve = a?.total_reserve_in_usd ? Number(a.total_reserve_in_usd) : null;
    const vol24 = a?.volume_usd?.h24 ? Number(a.volume_usd.h24) : null;
    const gapPct = dexPrice && ref?.price ? ((dexPrice - ref.price) / ref.price) * 100 : null;
    const refAgeH = ref?.time ? (now - new Date(ref.time)) / 3.6e6 : null;
    const info = infos[u.mint] ?? {};
    const flags = [];
    if (reserve !== null && reserve < FLOORS.liquidityUsd) flags.push("thin-liquidity");
    if (vol24 !== null && vol24 < FLOORS.volume24hUsd) flags.push("quiet-volume");
    if (gapPct !== null && Math.abs(gapPct) > FLOORS.untradeableGapPct &&
        (flags.includes("thin-liquidity") || flags.includes("quiet-volume"))) flags.push("untradeable-gap");
    if (refAgeH !== null && refAgeH > 36) flags.push("stale-reference");
    if (info.mintAuthority) flags.push("mint-authority-live");
    if (info.freezeAuthority) flags.push("freeze-authority-live");
    if (info.gtScore !== null && info.gtScore !== undefined && info.gtScore < 60) flags.push("low-gt-score");
    const tradeable = gapPct !== null && !flags.includes("untradeable-gap") &&
      reserve >= FLOORS.liquidityUsd && vol24 >= FLOORS.volume24hUsd;
    return {
      symbol: u.symbol, name: u.name, underlying: u.underlying, mint: u.mint,
      coingeckoCoinId: a?.coingecko_coin_id ?? info.coingeckoCoinId ?? null,
      imageUrl: a?.image_url ?? info.imageUrl ?? null,
      dexPrice, reserveUsd: reserve, volume24hUsd: vol24,
      fdvUsd: a?.fdv_usd ? Number(a.fdv_usd) : null,
      priceChange24hPct: a?.price_change_percentage?.h24 ? Number(a.price_change_percentage.h24) : null,
      reference: ref, referenceAgeHours: refAgeH === null ? null : Math.round(refAgeH * 10) / 10,
      gapPct: gapPct === null ? null : Math.round(gapPct * 1000) / 1000,
      gtScore: info.gtScore ?? null, holders: info.holders ?? null,
      mintAuthority: info.mintAuthority ?? null, freezeAuthority: info.freezeAuthority ?? null,
      flags, tradeable,
      verdict: gapPct === null ? "no-reference"
        : flags.includes("untradeable-gap") ? "trap"
        : Math.abs(gapPct) >= 0.5 && tradeable ? "tradeable-gap"
        : Math.abs(gapPct) >= 0.5 ? "gap-thin"
        : "fair",
    };
  });
  rows.sort((x, y) => Math.abs(y.gapPct ?? -1) - Math.abs(x.gapPct ?? -1));
  return rows;
}

export function buildBrief(rows, generatedAt) {
  const withGap = rows.filter((r) => r.gapPct !== null);
  const tradeable = withGap.filter((r) => r.verdict === "tradeable-gap");
  const traps = withGap.filter((r) => r.verdict === "trap");
  const stale = withGap.filter((r) => r.flags.includes("stale-reference"));
  const median = withGap.length
    ? [...withGap].map((r) => Math.abs(r.gapPct)).sort((a, b) => a - b)[Math.floor(withGap.length / 2)]
    : null;
  const fmt = (r) => `${r.symbol} ${r.gapPct >= 0 ? "+" : ""}${r.gapPct.toFixed(2)}% vs reference ` +
    `(DEX $${r.dexPrice?.toFixed(2)}, ref $${r.reference.price.toFixed(2)}, reserve $${Math.round(r.reserveUsd).toLocaleString()}, 24h vol $${Math.round(r.volume24hUsd).toLocaleString()})`;
  return {
    generatedAt,
    headline: tradeable.length
      ? `${tradeable.length} tradeable premium/discount gap(s) above 0.5% pass StockLens liquidity floors.`
      : "No gap above 0.5% currently passes StockLens liquidity floors — the radar is quiet, not broken.",
    medianAbsGapPct: median === null ? null : Math.round(median * 1000) / 1000,
    tradeableGaps: tradeable.map(fmt),
    traps: traps.map((r) => `${fmt(r)} — flagged untradeable: gap sits on thin liquidity/volume.`),
    staleWarnings: stale.length === withGap.length && stale.length
      ? [`All references are ~${stale[0].referenceAgeHours}h old (${stale[0].reference.source}, last US close ${stale[0].reference.time}). Tokenized stocks trade 24/7; the underlying market does not — weekend gaps are indicative, not arbitrage.`]
      : stale.map((r) => `${r.symbol}: reference is ${r.referenceAgeHours}h old (${r.reference.source}, ${r.reference.time}) — treat the gap as indicative.`),
    note: "Every figure is sourced and timestamped in the table. Paper-trading research only, not financial advice.",
  };
}

export async function buildRadar({ apiKey = null, infos = {} } = {}) {
  const [{ json, source }, reference] = await Promise.all([fetchDex(apiKey), fetchReference()]);
  const generatedAt = new Date().toISOString();
  const rows = computeRows(json, reference, infos, new Date(generatedAt));
  return {
    generatedAt, mode: apiKey ? "live-coingecko-demo" : "live-keyless-fallback",
    dexSource: source,
    referenceSource: "Yahoo Finance regular-market price (underlying US listing)",
    floors: FLOORS, rows, brief: buildBrief(rows, generatedAt),
    attribution: "Onchain data by CoinGecko / GeckoTerminal. Reference prices by Yahoo Finance.",
  };
}
