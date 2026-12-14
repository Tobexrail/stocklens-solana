# StockLens Solana — Tokenized-Stock Premium Radar

**Tokenized stocks trade 24/7 on Solana. The real market doesn't. That gap is where traders get hurt.**

StockLens Solana measures the live premium/discount of Backed **xStocks** tokenized stocks on
Solana against the underlying US reference price, ranks them, and applies StockLens risk floors —
so a big gap sitting on thin liquidity is flagged as a **trap**, not an opportunity.

Built for the **CoinGecko Long Tail Hackathon** (Superteam Earn), Trading & Financial Markets
track — whose own idea list asks for exactly this: *"Tokenized-asset premium tracker: track the
premium or discount of tokenized stocks and other real-world assets on Solana against their
reference price, with alerts."*

> Paper-trading research tool. Not financial advice. Every figure is sourced and timestamped.

- **Repo:** https://github.com/Tobexrail/stocklens-solana
- **Live app:** deploying to Netlify (URL added here once live)

## What it does

- **Ranked premium/discount table** for 11 xStocks (AAPLx, TSLAx, NVDAx, MSFTx, GOOGLx, AMZNx,
  METAx, SPYx, QQQx, MSTRx, GLDx): DEX price, reference price + age, gap %, pool reserve,
  24h volume, GT Score, verdict, risk flags.
- **Gap formula:** `gap = (DEX price − reference) ÷ reference`.
- **Risk floors (from StockLens on Base):** reserve ≥ $50k and 24h volume ≥ $25k to count as
  tradeable; flags for thin liquidity, quiet volume, untradeable gap (>1% on thin liquidity),
  stale reference (>36h — weekends/holidays), live mint/freeze authority, low GT Score.
- **Radar brief:** rule-based daily brief — tradeable gaps, traps, stale-reference warnings,
  median |gap|. Every number grounded in the table; nothing invented.
- **Token detail:** authorities, holders, FDV, mint address with Solscan + CoinGecko links.
- **Never a dead page:** 90s server cache → keyless fallback → bundled real-values snapshot,
  always labelled with mode + timestamp in the UI.

## How CoinGecko API is used

CoinGecko Onchain data is the core of the product — every DEX price, reserve, volume and risk
signal comes from it:

| Endpoint | Used for |
|---|---|
| `GET /onchain/networks/solana/tokens/multi/{mints}?include=top_pools` | Batched live DEX price, total reserve, 24h volume, FDV, top pools for the whole universe in **one call** |
| `GET /onchain/networks/solana/tokens/{mint}/info` | GT Score, mint/freeze authority, holder count, logo, CoinGecko coin id (risk layer) |

- Auth: Demo key via `x-cg-demo-api-key` header, **server-side only** (Netlify Function reads
  `COINGECKO_DEMO_API_KEY` from env; the key never ships to the browser).
- Rate-limit design (Demo tier): one batched multi-token call per 90s cache window regardless of
  visitor count (~0.7 calls/min), token-info cached 1h, CDN `s-maxage` + stale-while-revalidate.
- Fallbacks, in order: keyless GeckoTerminal public API (CoinGecko's onchain surface, same
  schema) → bundled snapshot of real fetched values, labelled as snapshot with its timestamp.
- Attribution: "Onchain data by CoinGecko / GeckoTerminal" in the footer and API payload.

Reference prices (the underlying US listing) come from Yahoo Finance regular-market price,
labelled per row with source, exchange and timestamp — staleness is a feature of the analysis,
not hidden.

## How Solana is used

- The universe is **real Solana mainnet mints** (Backed xStocks, Token-2022, vanity `Xs…`
  addresses), curated in `lib/universe.mjs` and cross-verified against public registries.
- All market data is **Solana onchain DEX data** (Raydium/Orca/etc. pools) read through
  CoinGecko's `/onchain/networks/solana/...` endpoints — Solana integration via onchain data,
  per hackathon rules.
- Every row exposes its mint with a Solscan link so any figure can be verified onchain.

## What's new since 1 Dec 2026 (existing-project disclosure)

StockLens originally tracked tokenised-stock NAV gaps on **Base** (Coinbase + Chainlink NAV +
DexScreener). Built new for this hackathon, in this separate repo:

- Entire **Solana universe** (xStocks mints, curation + verification).
- Entire **CoinGecko Onchain data layer** (batched multi-token + token-info risk metadata,
  Demo-tier rate-limit design, keyless/snapshot fallbacks).
- **Reference-price engine** vs US listings with per-row source/staleness labelling and
  weekend/stale-reference flags.
- Radar UI, verdict system (tradeable gap / trap / fair), radar brief generator, Netlify
  serverless proxy with server-side key custody.

Carried over conceptually: the gap formula and $50k/$25k liquidity/volume floors.

## Run it

```bash
# Local (no key needed — keyless fallback + snapshot):
node scripts/dev-server.mjs        # http://localhost:4173

# With a CoinGecko Demo key (free, no card — coingecko.com → Developer Dashboard):
COINGECKO_DEMO_API_KEY=your_key node scripts/dev-server.mjs

# Refresh the bundled snapshot fallback from real fetched values:
node scripts/make-snapshot.mjs

# Production: deploy to Netlify (publish=public, functions=netlify/functions),
# set COINGECKO_DEMO_API_KEY in Netlify env vars. See .env.example.
```

No dependencies, no build step. Node ≥ 18.

## Screenshots

![StockLens Solana radar — ranked premium/discount table with risk flags](docs/screenshot-radar.png)

![Radar brief — tradeable gaps and stale-reference warning, every figure sourced](docs/screenshot-brief.png)

![Ranked table — DEX price, reference, gap %, reserve, volume, GT Score, verdict](docs/screenshot-table.png)

## Data integrity

- No fabricated figures: live values from CoinGecko/GeckoTerminal + Yahoo, or a snapshot of
  real fetched values labelled with fetch time.
- No API keys in the repo or git history; `.env.example` only.
