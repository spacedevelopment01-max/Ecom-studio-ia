/**
 * CHAQUE BOUTON FAIT QUELQUE CHOSE (23 décembre 2026, le propriétaire : « chaque onglet dans le studio doit fonctionner »). Ouvre chaque onglet d'un
 * client inventé, appuie sur chaque bouton, un par un, et note ce qu'il voit : une fenêtre, un changement, un message, une erreur, ou rien.
 * À lancer sur le Studio d'essai (`parcours.mts`, DOUBLURE=1 pour les boutons payants) : aucune dépense possible, base jetable.
 *
 *   node scripts/essai-client/boutons.mjs <ESSAI_DIR> <client> <sortie.json> [--onglet=images,blog] [--telephone] [--max=60]
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import { contexte, lireEssai, ONGLETS } from "./captures.mjs";
const require = createRequire(process.cwd() + "/");
const { chromium } = require("playwright");
const [dir, cle, sortie, ...reste] = process.argv.slice(2), lu = (n) => reste.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const e = lireEssai(dir), client = e.clients[cle], telephone = reste.includes("--telephone"), max = Number(lu("max") ?? 60);
/** Jamais pressés : ils quittent le compte ou effacent le projet, la suite n'aurait plus rien à regarder. */
const JAMAIS = /^(Déconnexion|Supprimer (?:ce|le|mon) projet|Supprimer mon compte|Résilier.*)$/i;
const CIBLES = "main button, main summary, main [role=tab], main [role=radio], main a[href^='#']";

const decrire = (page) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((b, i) => {
  const r = b.getBoundingClientRect(), s = getComputedStyle(b);
  return { i, nom: (b.innerText || b.getAttribute("aria-label") || b.getAttribute("title") || "").replace(/\s+/g, " ").trim().slice(0, 90), vu: r.width > 0 && r.height > 0 && s.visibility !== "hidden" && (b.checkVisibility?.() ?? true), eteint: b.disabled || b.getAttribute("aria-disabled") === "true", pourquoi: b.getAttribute("title") ?? "", ou: b.innerText ? "" : b.outerHTML.slice(0, 160) };
}), CIBLES);
const etat = (page) => page.evaluate(() => ({ url: location.href, texte: document.body.innerText, fenetres: document.querySelectorAll("[role=dialog],dialog[open]").length, sig: [...document.querySelectorAll("[aria-pressed],[aria-selected],[aria-checked],[aria-expanded],[open]")].map((x) => `${x.getAttribute("aria-pressed")}${x.getAttribute("aria-selected")}${x.getAttribute("aria-checked")}${x.getAttribute("aria-expanded")}${x.hasAttribute("open")}`).join(""), n: document.querySelectorAll("*").length,
  saisi: [...document.querySelectorAll("input,textarea,select")].map((x) => (x.type === "checkbox" || x.type === "radio" ? x.checked : x.value)).join("¦"), actif: /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? "") ? document.activeElement.id || "champ" : "",
  defile: [scrollY, ...[...document.querySelectorAll("main, main *, [data-syna-shell] *")].map((x) => x.scrollTop).filter(Boolean)].join(","),
  dessin: [...document.querySelectorAll("canvas")].map((c) => { try { const p = document.createElement("canvas"); p.width = p.height = 24; const g = p.getContext("2d"); g.drawImage(c, 0, 0, 24, 24); return g.getImageData(0, 0, 24, 24).data.reduce((a, x, i) => (a * 31 + x * (i % 7)) >>> 0, 7); } catch { return 0; } }).join(","), classes: [...document.querySelectorAll("main button, main [data-state]")].map((x) => x.className?.length ?? 0).join("") }));

const browser = await chromium.launch(), ctx = await contexte(browser, dir, client.email, { telephone }), rapport = [];
for (const onglet of (lu("onglet")?.split(",") ?? ONGLETS)) {
  const adresse = `${e.origine}/studio/${client.projet}/${onglet}`;
  const ouvrir = async () => {
    const page = await ctx.newPage(), vu = { erreurs: [], appels: [], nouvelles: 0, fichiers: 0, boites: 0, enCours: 0 };
    page.on("request", (q) => { if (q.url().includes("/api/")) vu.enCours++; }); page.on("requestfinished", (q) => { if (q.url().includes("/api/")) vu.enCours--; }); page.on("requestfailed", (q) => { if (q.url().includes("/api/")) vu.enCours--; });
    page.on("pageerror", (x) => vu.erreurs.push(String(x.message).slice(0, 220)));
    page.on("response", (r) => { const m = r.request().method(); if (r.url().includes("/api/") && (m !== "GET" || r.status() >= 400)) vu.appels.push(`${m} ${r.url().replace(e.origine, "").replace(client.projet, "…").slice(0, 110)} ${r.status()}`); });
    page.on("popup", (p) => { vu.nouvelles++; p.close().catch(() => {}); }); page.on("download", () => vu.fichiers++); page.on("filechooser", () => vu.fichiers++); page.on("dialog", (d) => { vu.boites++; d.dismiss().catch(() => {}); });
    // Prêt : le contenu est là et plus rien ne tourne (les relevés permanents empêchent un vrai silence du réseau).
    await page.goto(adresse, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => { const m = document.querySelector("main"); return m && m.innerText.trim().length > 40 && !m.querySelector(".animate-spin"); }, null, { timeout: 9000 }).catch(() => {});
    await page.waitForTimeout(450);
    return { page, vu };
  };
  let premiere; try { premiere = await ouvrir(); } catch (x) { console.log(`${onglet} : ouverture impossible, ${String(x.message).slice(0, 120)}`); continue; }
  if (!premiere.page.url().includes(`/${onglet}`)) { console.log(`${onglet} : pas pour ce client`); await premiere.page.close(); continue; }
  const tous = (await decrire(premiere.page)).filter((b) => b.vu), noms = new Map();
  for (const b of tous) if (b.nom && !JAMAIS.test(b.nom) && !noms.has(b.nom)) noms.set(b.nom, b);
  await premiere.page.close();
  const muets = tous.filter((b) => !b.nom);
  if (muets.length) rapport.push({ onglet, bouton: `(${muets.length} sans nom)`, effet: "SANS NOM", lu: [...new Set(muets.map((b) => b.ou))].slice(0, 6).join(" | ") });
  let faits = 0;
  for (const b of noms.values()) {
    if (faits++ >= max) break;
    if (b.eteint) { rapport.push({ onglet, bouton: b.nom, effet: "éteint", pourquoi: b.pourquoi }); continue; }
    const { page, vu } = await ouvrir().catch(() => ({ page: null }));
    if (!page) { rapport.push({ onglet, bouton: b.nom, effet: "page perdue" }); continue; }
    try {
      const ici = (await decrire(page)).find((x) => x.nom === b.nom && x.vu);
      if (!ici) { rapport.push({ onglet, bouton: b.nom, effet: "disparu" }); await page.close(); continue; }
      vu.appels.length = 0; vu.erreurs.length = 0;
      const avant = await etat(page);
      await page.locator(CIBLES).nth(ici.i).click({ timeout: 5000 }); await page.waitForTimeout(700);
      for (let k = 0; k < 12 && vu.enCours > 0; k++) await page.waitForTimeout(250);
      await page.waitForTimeout(250);
      if (/image|vidéo|PDF|télécharg|export|fond d'écran|imprimer/i.test(b.nom)) await page.waitForTimeout(2500);
      const apres = await etat(page), neuf = apres.texte.split("\n").map((x) => x.trim()).filter((x) => x && !avant.texte.includes(x));
      const effet = [apres.fenetres > avant.fenetres && "fenêtre", apres.url !== avant.url && `→ ${apres.url.replace(adresse, "").replace(e.origine, "").slice(0, 80)}`, vu.nouvelles && "nouvelle page", vu.fichiers && "fichier", vu.boites && "question du navigateur", apres.sig !== avant.sig && "choix", (neuf.length || apres.n !== avant.n) && "contenu", apres.saisi !== avant.saisi && "texte écrit", apres.defile !== avant.defile && "défile", apres.dessin !== avant.dessin && "dessin", apres.classes !== avant.classes && "allure", apres.actif && apres.actif !== avant.actif && "curseur"].filter(Boolean).join(", ");
      rapport.push({ onglet, bouton: b.nom, effet: effet || (vu.appels.length ? "envoi" : "RIEN"), lu: neuf.slice(0, 6).join(" | ").slice(0, 360), appels: [...new Set(vu.appels)].slice(0, 5), erreurs: vu.erreurs.slice(0, 3) });
    } catch (x) { rapport.push({ onglet, bouton: b.nom, effet: `IMPOSSIBLE : ${String(x.message).split("\n")[0].slice(0, 160)}` }); }
    await page.close().catch(() => {});
  }
  const l = rapport.filter((x) => x.onglet === onglet), pb = l.filter((x) => /RIEN|IMPOSSIBLE|SANS NOM/.test(x.effet) || x.erreurs?.length || x.appels?.some((a) => / [45]\d\d$/.test(a)));
  console.log(`${onglet} : ${l.length} boutons, ${pb.length} à regarder${pb.length ? ` (${pb.map((x) => x.bouton.slice(0, 40)).join(" ; ").slice(0, 400)})` : ""}`);
  fs.writeFileSync(sortie, JSON.stringify(rapport, null, 1));
}
await browser.close();
