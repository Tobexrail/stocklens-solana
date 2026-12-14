const $ = (s) => document.querySelector(s);
const fmtUsd = (v, d = 2) => v === null || v === undefined ? "—" :
  "$" + Number(v).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtBig = (v) => v === null || v === undefined ? "—" :
  v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : v >= 1e3 ? "$" + (v / 1e3).toFixed(1) + "k" : fmtUsd(v, 0);
let state = { rows: [], sortDesc: true };

const FLAG_LABEL = {
  "thin-liquidity": ["thin liquidity", "warn"], "quiet-volume": ["quiet volume", "warn"],
  "untradeable-gap": ["untradeable gap", "bad"], "stale-reference": ["stale reference", "warn"],
  "mint-authority-live": ["mint authority live", "warn"], "freeze-authority-live": ["freeze authority live", "warn"],
  "low-gt-score": ["low GT score", "bad"],
};
const VERDICT_LABEL = {
  "tradeable-gap": "TRADEABLE GAP", "trap": "TRAP", "fair": "FAIR",
  "gap-thin": "GAP · THIN", "no-reference": "NO REF",
};

function renderBrief(brief, generatedAt) {
  const li = (items, cls = "") => items?.length
    ? `<ul class="${cls}">${items.map((i) => `<li>${i}</li>`).join("")}</ul>` : "";
  $("#brief").innerHTML = `
    <h3>📡 Radar brief <small style="color:var(--muted);font-weight:400">· ${new Date(generatedAt).toUTCString()}</small></h3>
    <p class="headline">${brief.headline}</p>
    ${brief.medianAbsGapPct !== null ? `<p style="color:var(--muted);margin:0">Median |gap| across the universe: <b style="color:var(--text)">${brief.medianAbsGapPct.toFixed(2)}%</b></p>` : ""}
    ${li(brief.tradeableGaps)}${li(brief.traps)}${li(brief.staleWarnings, "warn")}
    <p class="note">${brief.note}</p>`;
}

function renderRows() {
  const rows = [...state.rows].sort((a, b) =>
    (Math.abs(b.gapPct ?? -1) - Math.abs(a.gapPct ?? -1)) * (state.sortDesc ? 1 : -1));
  $("#rows").innerHTML = rows.map((r) => {
    const gapCls = r.gapPct === null ? "gap-flat" : Math.abs(r.gapPct) < 0.1 ? "gap-flat" : r.gapPct > 0 ? "gap-pos" : "gap-neg";
    const gap = r.gapPct === null ? "—" : `${r.gapPct >= 0 ? "+" : ""}${r.gapPct.toFixed(2)}%`;
    const refAge = r.referenceAgeHours === null ? "" :
      r.referenceAgeHours < 1 ? "just now" : r.referenceAgeHours < 48 ? `${r.referenceAgeHours}h old` : `${Math.round(r.referenceAgeHours / 24)}d old`;
    return `<tr data-symbol="${r.symbol}">
      <td><div class="token">${r.imageUrl ? `<img src="${r.imageUrl}" alt="" onerror="this.remove()">` : ""}<div><b>${r.symbol}</b><small>${r.underlying}</small></div></div></td>
      <td class="num">${fmtUsd(r.dexPrice)}</td>
      <td class="num ref">${fmtUsd(r.reference?.price)}<small>${refAge}</small></td>
      <td class="num ${gapCls}">${gap}</td>
      <td class="num">${fmtBig(r.reserveUsd)}</td>
      <td class="num">${fmtBig(r.volume24hUsd)}</td>
      <td class="num">${r.gtScore == null ? "—" : r.gtScore.toFixed(1)}</td>
      <td><span class="verdict v-${r.verdict}">${VERDICT_LABEL[r.verdict] ?? r.verdict}</span></td>
      <td class="flags">${r.flags.length ? r.flags.map((f) => `<span class="chip ${FLAG_LABEL[f]?.[1] ?? ""}">${FLAG_LABEL[f]?.[0] ?? f}</span>`).join("") : '<span class="chip">clean</span>'}</td>
    </tr>`;
  }).join("");
  document.querySelectorAll("#rows tr").forEach((tr) =>
    tr.addEventListener("click", () => renderDetail(state.rows.find((r) => r.symbol === tr.dataset.symbol))));
}

function renderDetail(r) {
  if (!r) return;
  const d = $("#detail"); d.hidden = false;
  d.innerHTML = `
    <h3>${r.symbol} — ${r.name}</h3>
    <p style="color:var(--muted);margin:0">Tracks ${r.underlying}. Verdict: <span class="verdict v-${r.verdict}">${VERDICT_LABEL[r.verdict]}</span>
    ${r.flags.length ? "· " + r.flags.map((f) => FLAG_LABEL[f]?.[0] ?? f).join(", ") : "· no risk flags"}</p>
    <div class="grid">
      <div class="kv"><small>DEX price (Solana pools)</small><b>${fmtUsd(r.dexPrice, 4)}</b></div>
      <div class="kv"><small>Reference (${r.reference?.source ?? "—"})</small><b>${fmtUsd(r.reference?.price)}</b><small>${r.reference?.time ?? ""} ${r.reference?.exchange ?? ""}</small></div>
      <div class="kv"><small>Premium / discount</small><b>${r.gapPct === null ? "—" : (r.gapPct >= 0 ? "+" : "") + r.gapPct.toFixed(3) + "%"}</b></div>
      <div class="kv"><small>Pool reserve / 24h volume</small><b>${fmtBig(r.reserveUsd)} / ${fmtBig(r.volume24hUsd)}</b><small>floors $50k / $25k</small></div>
      <div class="kv"><small>GT Score · holders</small><b>${r.gtScore == null ? "—" : r.gtScore.toFixed(1)} · ${r.holders?.toLocaleString() ?? "—"}</b></div>
      <div class="kv"><small>Mint / freeze authority</small><b>${r.mintAuthority ? "live" : "none"} / ${r.freezeAuthority ? "live" : "none"}</b></div>
      <div class="kv"><small>24h DEX change · FDV</small><b>${r.priceChange24hPct === null ? "—" : r.priceChange24hPct.toFixed(2) + "%"} · ${fmtBig(r.fdvUsd)}</b></div>
      <div class="kv"><small>Solana mint</small><span class="mint">${r.mint}</span>
        <small><a href="https://solscan.io/token/${r.mint}" target="_blank" rel="noopener">Solscan ↗</a>
        ${r.coingeckoCoinId ? `· <a href="https://www.coingecko.com/en/coins/${r.coingeckoCoinId}" target="_blank" rel="noopener">CoinGecko ↗</a>` : ""}</small></div>
    </div>`;
  d.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function load() {
  $("#mode").textContent = "loading…";
  let data;
  try {
    const r = await fetch("/api/radar");
    if (!r.ok) throw new Error(r.status);
    data = await r.json();
  } catch {
    data = await (await fetch("/snapshot.json")).json();
  }
  state.rows = data.rows;
  const isSnap = data.mode === "snapshot-fallback";
  $("#mode").className = "mode " + (isSnap ? "snapshot" : "live");
  $("#mode").textContent = isSnap ? "◐ snapshot fallback (labelled)" :
    data.mode === "live-coingecko-demo" ? "● live · CoinGecko Onchain API" : "● live · GeckoTerminal keyless";
  $("#updated").textContent = `updated ${new Date(data.generatedAt).toLocaleTimeString()} · ${data.dexSource.split("—")[0].trim()}`;
  if (data.attribution) $("#attribution").textContent = data.attribution;
  renderBrief(data.brief, data.generatedAt);
  renderRows();
}
$("#refresh").addEventListener("click", load);
$("#th-gap").addEventListener("click", () => { state.sortDesc = !state.sortDesc; renderRows(); });
load();
