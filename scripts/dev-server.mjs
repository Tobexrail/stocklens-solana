// Local dev server (no Netlify CLI needed): serves public/ and /api/radar
// using the same core as the Netlify function. PORT env, default 4173.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { buildRadar } from "../lib/radar-core.mjs";

const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json" };
let cache = { at: 0, body: null };
createServer(async (req, res) => {
  try {
    if (req.url.startsWith("/api/radar")) {
      if (!cache.body || Date.now() - cache.at > 90_000) {
        try {
          cache = { at: Date.now(), body: JSON.stringify(await buildRadar({ apiKey: process.env.COINGECKO_DEMO_API_KEY || null })) };
        } catch (e) {
          const snap = JSON.parse(await readFile(new URL("../data/snapshot.json", import.meta.url), "utf8"));
          cache = { at: Date.now(), body: JSON.stringify({ ...snap, servedBecause: e.message }) };
        }
      }
      res.writeHead(200, { "Content-Type": "application/json" }); return res.end(cache.body);
    }
    const path = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    const file = join(new URL("../public", import.meta.url).pathname, path);
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch { res.writeHead(404); res.end("not found"); }
}).listen(process.env.PORT || 4173, () => console.log(`dev server http://localhost:${process.env.PORT || 4173}`));
