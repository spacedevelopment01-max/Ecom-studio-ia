// navigations.mjs <base> <sortie> <depart> chemin… : le passage d'un onglet à l'autre, tel que le Studio le demande
import fs from "node:fs"; import { createRequire } from "node:module"; import { pathToFileURL } from "node:url"; const F = process.cwd();
const { chromium } = createRequire(F + "/")("playwright"), { contexte, lireEssai } = await import(pathToFileURL(F + "/scripts/essai-client/captures.mjs").href);
const [base, sortie, depart, ...chemins] = process.argv.slice(2), e = lireEssai(base), c = (e.clients[process.env.VISITE_CLIENT] ?? Object.values(e.clients)[0]), b = await chromium.launch(), ctx = await contexte(b, base, c.email, {}), p = await ctx.newPage(), R = {}, cle = (u) => u.replace(e.origine, "").replace(/([?&])_rsc=[^&]*&?/, "$1").replace(/[?&]$/, "");
await ctx.route("**/api/**", (r) => (r.request().method() === "GET" || /syna\/open$|campaigns\/v2$/.test(r.request().url()) ? r.continue() : r.fulfill({ status: 409, contentType: "application/json", body: '{"error":"visite"}' })));
p.on("response", async (r) => { const q = r.request(), h = q.headers(), u = r.url(); if (!u.startsWith(e.origine) || /_next\/static/.test(u) || r.status() >= 300 || q.method() !== "GET") return; const ct = r.headers()["content-type"] ?? ""; if (!/json|component|html/.test(ct)) return; const k = cle(u) + (h.rsc ? (h["next-router-prefetch"] ? "|pre" : "|rsc") : ""); try { R[k] ??= { ct, t: (await r.body()).toString("utf8") }; } catch {} });
const url = (x) => (x.startsWith("/") ? x : `/studio/${c.projet}/${x}`);
await p.goto(e.origine + url(depart), { waitUntil: "domcontentloaded" }); await p.waitForTimeout(2500);
for (const x of chemins) { await p.evaluate((u) => window.next.router.push(u), url(x)); await p.waitForTimeout(1500); console.log(x, p.url().replace(e.origine, ""), R[url(x) + "|rsc"]?.t.length ?? "—"); }
fs.writeFileSync(sortie, JSON.stringify({ R })); await b.close();
