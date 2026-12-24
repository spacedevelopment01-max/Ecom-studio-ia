/**
 * Regarde le Studio d'essai comme un client : chaque onglet de chaque projet inventé, sur ordinateur (1440) et sur
 * téléphone (390), avec le relevé des erreurs de script, des requêtes en échec, des débordements et de l'anglais oublié.
 *
 *   node scripts/essai-client/captures.mjs <ESSAI_DIR> <sortie> [--client=boutique,salon] [--onglet=gestion,pilote] [--appareil=telephone] [--entier]
 *
 * `ouvrir(cle, { telephone })` est réutilisable dans un script à soi : page connectée d'un client, prête à cliquer.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(process.cwd() + "/");
const { chromium } = require("playwright");

export const lireEssai = (dir) => JSON.parse(fs.readFileSync(path.join(dir, "essai.json"), "utf8"));
export const ONGLETS = ["pilote", "gestion", "produit", "strategie", "marque", "imprimes", "boutique", "catalogue", "biens", "carte", "realisations", "rendez-vous", "atelier", "images", "videos", "publications", "calendrier", "publicites", "blog", "prompts", "fichiers", "connexions"];

/** Un contexte connecté : le témoin de connexion est gardé, une seule connexion par compte. */
/** Toute autre option (taille de la fenêtre, doigt, sombre…) est appliquée telle quelle : une option ignorée faisait contrôler « au téléphone » un écran d'ordinateur. */
export async function contexte(browser, dir, email, { telephone = false, echelle = 1, ...autres } = {}) {
  const e = lireEssai(dir), f = path.join(dir, `session-${email.replace(/[^a-z0-9]/gi, "_")}.json`);
  const o = { ...(telephone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }), deviceScaleFactor: echelle, locale: "fr-FR", ...autres };
  // L'animation d'arrivée et la bulle des tutoriels, déjà vues : on regarde l'onglet (PREMIERE_VISITE=1 pour les revoir).
  const dejaVenu = async (c) => { if (!process.env.PREMIERE_VISITE) await c.addInitScript(() => { try { sessionStorage.setItem("ecsSeen", "1"); const lire = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /tuto|guides?-vus?|premiere/i.test(String(k)) ? "1" : lire.call(this, k); }; } catch { /* rien */ } }); return c; };
  if (fs.existsSync(f)) { const c = await dejaVenu(await browser.newContext({ ...o, storageState: f })); const r = await c.request.get(`${e.origine}/api/projects`).catch(() => null); if (r && r.status() < 400) return c; await c.close(); }
  const c = await dejaVenu(await browser.newContext(o));
  const r = await c.request.post(`${e.origine}/api/auth/login`, { data: { email, password: e.motDePasse }, headers: { origin: e.origine } });
  if (r.status() >= 400) throw new Error(`connexion ${email} : ${r.status()} ${(await r.text()).slice(0, 160)}`);
  await c.storageState({ path: f });
  return c;
}

/** Attend que la page soit au repos sans rester bloqué par une écoute permanente. */
export async function calme(page, ms = 1200) { await page.waitForLoadState("domcontentloaded").catch(() => {}); await page.waitForLoadState("networkidle", { timeout: 9000 }).catch(() => {}); await page.waitForTimeout(ms); }

export async function ouvrir(dir, cle, { telephone = false, onglet = "pilote", browser } = {}) {
  const e = lireEssai(dir), b = browser ?? await chromium.launch(), c = e.clients[cle], email = c?.email ?? e[cle] ?? cle;
  const ctx = await contexte(b, dir, email, { telephone }), page = await ctx.newPage();
  const relever = { erreurs: [], echecs: [] };
  page.on("pageerror", (x) => relever.erreurs.push(String(x.message).slice(0, 300)));
  page.on("console", (m) => { if (m.type() === "error") relever.erreurs.push(`console : ${m.text().slice(0, 300)}`); });
  page.on("response", (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) relever.echecs.push(`${r.status()} ${r.url().replace(e.origine, "").slice(0, 160)}`); });
  if (c) await page.goto(`${e.origine}/studio/${c.projet}/${onglet}`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await calme(page);
  return { browser: b, ctx, page, essai: e, client: c, relever };
}

const ANGLAIS = /\b(Loading|Submit|Cancel|Save|Delete|Upload|Preview|Settings|Search|Edit|Back|Next|Close|Error|Untitled|undefined|null|NaN|\[object)\b/g;
async function principal() {
  const args = process.argv.slice(2), dir = args[0], sortie = args[1], lu = (n) => args.find((a) => a.startsWith(`--${n}=`))?.split("=")[1]?.split(",");
  fs.mkdirSync(sortie, { recursive: true });
  const e = lireEssai(dir), browser = await chromium.launch(), rapport = [];
  for (const appareil of lu("appareil") ?? ["ordinateur", "telephone"]) for (const cle of lu("client") ?? Object.keys(e.clients)) {
    const c = e.clients[cle], ctx = await contexte(browser, dir, c.email, { telephone: appareil === "telephone" });
    for (const onglet of lu("onglet") ?? ONGLETS) {
      const page = await ctx.newPage(), erreurs = [], echecs = [];
      page.on("pageerror", (x) => erreurs.push(String(x.message).slice(0, 300)));
      page.on("console", (m) => { if (m.type() === "error") erreurs.push(`console : ${m.text().slice(0, 300)}`); });
      page.on("response", (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) echecs.push(`${r.status()} ${r.url().replace(e.origine, "").slice(0, 160)}`); });
      try { await page.goto(`${e.origine}/studio/${c.projet}/${onglet}`, { waitUntil: "domcontentloaded", timeout: 90000 }); await calme(page); } catch (x) { erreurs.push(`ouverture : ${String(x.message).slice(0, 200)}`); }
      const m = await page.evaluate((re) => {
        const d = document.documentElement, r = new RegExp(re, "g"), t = document.body.innerText;
        const larges = [...document.querySelectorAll("body *")].filter((x) => { const b = x.getBoundingClientRect(); return b.width > 0 && b.right > d.clientWidth + 2 && getComputedStyle(x).position !== "fixed" && !x.closest("[data-defile],.overflow-x-auto,.overflow-auto"); }).slice(0, 4).map((x) => `${x.tagName.toLowerCase()}.${String(x.className).slice(0, 60)}`);
        return { adresse: location.pathname, deborde: d.scrollWidth > d.clientWidth + 2, larges, signes: t.length, anglais: [...new Set(t.match(r) ?? [])].slice(0, 8), hauteur: d.scrollHeight };
      }, ANGLAIS.source).catch(() => null);
      const nom = `${cle}-${onglet}-${appareil}`;
      await page.screenshot({ path: path.join(sortie, `${nom}.jpg`), type: "jpeg", quality: 70, fullPage: args.includes("--entier") }).catch(() => {});
      const l = { nom, ...m, erreurs: [...new Set(erreurs)].slice(0, 6), echecs: [...new Set(echecs)].slice(0, 6) };
      rapport.push(l);
      if (l.erreurs.length || l.echecs.length || l.deborde || l.anglais?.length) console.log(`${nom} : ${[l.deborde && `déborde (${l.larges.join(", ")})`, l.anglais?.length && `anglais : ${l.anglais.join(", ")}`, ...l.erreurs, ...l.echecs].filter(Boolean).join(" | ")}`);
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(sortie, "rapport.json"), JSON.stringify(rapport, null, 2));
  console.log(`${rapport.length} écrans regardés, ${rapport.filter((l) => l.erreurs.length || l.echecs.length || l.deborde).length} avec un défaut relevé.`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await principal();
