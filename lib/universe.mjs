// Curated universe: Backed xStocks tokenized stocks/ETFs on Solana.
// Mint addresses cross-verified 13 Dec 2026 against multiple public sources
// (Bitquery xStocks docs, Moby tokenized-stocks catalog, Nest contract docs,
// Terminal registry write-up). All xStock mints are vanity addresses starting "Xs".
// `ref` is the underlying US-listed ticker used for the reference price (Stooq).
export const UNIVERSE = [
  { symbol: "AAPLx", name: "Apple xStock", underlying: "Apple Inc.", ref: "aapl.us", mint: "XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp" },
  { symbol: "TSLAx", name: "Tesla xStock", underlying: "Tesla, Inc.", ref: "tsla.us", mint: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB" },
  { symbol: "NVDAx", name: "NVIDIA xStock", underlying: "NVIDIA Corp.", ref: "nvda.us", mint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh" },
  { symbol: "MSFTx", name: "Microsoft xStock", underlying: "Microsoft Corp.", ref: "msft.us", mint: "XspzcW1PRtgf6Wj92HCiZdjzKCyFekVD8P5Ueh3dRMX" },
  { symbol: "GOOGLx", name: "Alphabet xStock", underlying: "Alphabet Inc. (Class A)", ref: "googl.us", mint: "XsCPL9dNWBMvFtTmwcCA5v3xWPSMEBCszbQdiLLq6aN" },
  { symbol: "AMZNx", name: "Amazon xStock", underlying: "Amazon.com, Inc.", ref: "amzn.us", mint: "Xs3eBt7uRfJX8QUs4suhyU8p2M6DoUDrJyWBa8LLZsg" },
  { symbol: "METAx", name: "Meta xStock", underlying: "Meta Platforms, Inc.", ref: "meta.us", mint: "Xsa62P5mvPszXL1krVUnU5ar38bBSVcWAB6fmPCo5Zu" },
  { symbol: "SPYx", name: "SP500 xStock", underlying: "SPDR S&P 500 ETF Trust", ref: "spy.us", mint: "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W" },
  { symbol: "QQQx", name: "Nasdaq xStock", underlying: "Invesco QQQ Trust", ref: "qqq.us", mint: "Xs8S1uUs1zvS2p7iwtsG3b6fkhpvmwz4GYU3gWAmWHZ" },
  { symbol: "MSTRx", name: "Strategy xStock", underlying: "Strategy (MicroStrategy)", ref: "mstr.us", mint: "XsP7xzNPvEHS1m6qfanPUGjNmdnmsLKEoNAnHjdxxyZ" },
  { symbol: "GLDx", name: "Gold xStock", underlying: "SPDR Gold Shares (GLD)", ref: "gld.us", mint: "Xsv9hRk1z5ystj9MhnA7Lq4vjSsLwzL2nxrwmwtD3re" },
];

// StockLens risk floors (carried over from StockLens on Base):
export const FLOORS = {
  liquidityUsd: 50000, // top-pool reserve below this = thin
  volume24hUsd: 25000, // 24h volume below this = quiet
  untradeableGapPct: 1.0, // |gap| above this on thin liquidity = trap, not opportunity
};
