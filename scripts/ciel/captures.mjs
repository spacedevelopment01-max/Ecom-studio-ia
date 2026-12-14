/**
 * Les captures du ciel, à 390, 820 et 1 440 px de large : la constellation du projet en construction et livrée, le ciel
 * partagé, un projet verrouillé, un projet ouvert en visite, l'accueil public (naissance et « votre future
 * constellation »), le décor de décembre et le feu d'artifice du 31. Relève aussi les erreurs de script et les boutons
 * coupés (un bouton qui dépasse de l'écran).
 *
 * Usage : node scripts/ciel/captures.mjs <dossier du Studio du ciel> <dossier de sortie>
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/")("playwright");

const [dossier, sortie] = process.argv.slice(2);
const c = JSON.parse(fs.readFileSync(path.join(dossier, "ciel.json"), "utf8"));
const origin = `http://localhost:${c.port}`;
fs.mkdirSync(sortie, { recursive: true });
const LARGEURS = [[390, 844], [820, 1180], [1440, 900]];
const browser = await chromium.launch();
const rapport = [];

async function contexte(w, h, connecte = true) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: "fr-FR", timezoneId: "Europe/Paris" });
  if (connecte) {
    const r = await ctx.request.post(`${origin}/api/auth/login`, { data: { email: c.client, password: c.password }, headers: { origin } });
    if (r.status() >= 400) throw new Error(`connexion : ${r.status()} ${(await r.text()).slice(0, 200)}`);
  }
  return ctx;
}

/** Les boutons visibles qui dépassent de l'écran (« jamais un bouton coupé »). */
async function boutonsCoupes(page) {
  return page.evaluate(() => {
    const W = document.documentElement.clientWidth, out = [];
    for (const b of document.querySelectorAll("button, a.cs-product, a.cs-requests, .ciel-astre, [role=button]")) {
      const r = b.getBoundingClientRect(), s = getComputedStyle(b);
      if (!r.width || !r.height || s.visibility === "hidden" || s.display === "none" || Number(s.opacity) === 0) continue;
      if (b.closest(".cs-world, .ciel-astres, .ciel-etoiles")) continue; // les étoiles suivent le ciel, elles peuvent en sortir en tournant
      // Un bouton dans une rangée qui défile de côté n'est pas coupé : on le fait venir en glissant.
      let defile = false;
      for (let e = b.parentElement; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if (o === "auto" || o === "scroll" || (o === "hidden" && e.scrollWidth > e.clientWidth + 1)) { defile = true; break; } }
      if (defile) continue;
      if (r.left < -1 || r.right > W + 1) out.push((b.textContent || b.getAttribute("aria-label") || "").trim().slice(0, 40));
    }
    return out;
  });
}

async function capture(nom, url, o = {}) {
  try { await capture1(nom, url, o); }
  catch (e) { console.log(nom, o.w, "ÉCHEC :", String(e.message).split("\n")[0]); rapport.push({ nom, largeur: o.w, echec: String(e.message).split("\n")[0] }); }
}
async function capture1(nom, url, { w, h, connecte = true, attente = 2500, avant, pleine = false } = {}) {
  const ctx = await contexte(w, h, connecte), page = await ctx.newPage(), erreurs = [];
  page.on("pageerror", (e) => erreurs.push(String(e.message).slice(0, 200)));
  page.on("console", (m) => { if (m.type() === "error") erreurs.push(m.text().slice(0, 200)); });
  await page.goto(origin + url, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(attente);
  if (avant) await avant(page);
  const fichier = path.join(sortie, `${nom}-${w}.png`);
  await page.screenshot({ path: fichier, fullPage: pleine });
  const coupes = await boutonsCoupes(page);
  rapport.push({ nom, largeur: w, fichier: path.basename(fichier), erreurs, coupes });
  console.log(nom, w, erreurs.length ? `erreurs : ${erreurs.join(" | ")}` : "", coupes.length ? `boutons coupés : ${coupes.join(", ")}` : "");
  await ctx.close();
}

const choix = process.argv[4]?.split(",") ?? null;
const veut = (n) => !choix || choix.includes(n);
for (const [w, h] of LARGEURS) {
  // Pendant la création, SINA est en grand sur téléphone : on ouvre la constellation par son bouton, comme le client.
  if (veut("construction")) await capture("constellation-en-construction", `/studio/${c.brume}/pilote`, { w, h, attente: 6000, avant: async (p) => {
    const b = p.locator(".ss-sky-return");
    if (await b.count() && await b.first().isVisible()) { await b.first().click(); await p.waitForTimeout(1500); }
    await p.evaluate(() => { const c = document.querySelector(".cs-map .cs-panorama"); if (c) scrollTo(0, c.getBoundingClientRect().top + scrollY - 70); });
    await p.waitForTimeout(1500);
  } });
  if (veut("livree")) await capture("constellation-livree", `/studio/${c.ondee}/pilote`, { w, h, attente: 6000 });
  if (veut("outils")) await capture("constellation-livree-outils", `/studio/${c.ondee}/pilote`, { w, h, attente: 6000, avant: async (p) => { await p.locator("[data-ciel-outils]").scrollIntoViewIfNeeded(); await p.waitForTimeout(800); } });
  if (veut("etoile")) await capture("entrer-dans-une-etoile", `/studio/${c.ondee}/pilote`, { w, h, attente: 5000, avant: async (p) => {
    // Un double appui rapproche l'étoile : de près, sa partie du projet apparaît dedans.
    const etoile = p.locator(`.cs-map:not([data-constellation=full]) .ciel-etoile[data-etoile="2"]`).first();
    // Les étoiles respirent : on les vise par leur bouton plutôt qu'au pixel près.
    await etoile.dispatchEvent("click"); await p.waitForTimeout(400); await etoile.dispatchEvent("dblclick");
    await p.waitForTimeout(1800);
  } });
  if (veut("decembre")) await capture("decor-de-decembre", `/studio/${c.ondee}/pilote?ciel-date=2026-12-14T21:30:00`, { w, h, attente: 9000 });
  if (veut("nouvel-an")) await capture("feu-d-artifice-du-31", `/studio/${c.ondee}/pilote?ciel-date=2026-12-31T23:30:00`, { w, h, attente: 7000 });
  if (veut("partage")) await capture("ciel-partage", `/studio`, { w, h, attente: 9000 });
  if (veut("verrou")) await capture("projet-verrouille", `/studio`, { w, h, attente: 6000, avant: async (p) => {
    await p.evaluate(() => { const b = document.querySelector('.ciel-astre[data-type="verrou"]'); b?.removeAttribute("hidden"); b?.click(); });
    await p.waitForTimeout(4500);
  } });
  if (veut("visite")) await capture("projet-ouvert-en-visite", `/studio/ciel/${c.copeau}`, { w, h, attente: 6000 });
  if (veut("public")) await capture("accueil-public-naissance", `/`, { w, h, connecte: false, attente: 22000 });
  if (veut("future")) await capture("accueil-public-future-constellation", `/`, { w, h, connecte: false, attente: 2000, avant: async (p) => {
    await p.fill("#ta-phrase", "Des bougies parfumées coulées à la main");
    await p.press("#ta-phrase", "Enter");
    await p.waitForTimeout(7000);
  } });
}
fs.writeFileSync(path.join(sortie, "rapport.json"), JSON.stringify(rapport, null, 2));
await browser.close();
