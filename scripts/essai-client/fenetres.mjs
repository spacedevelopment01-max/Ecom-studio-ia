/**
 * CE QU'ON FAIT DANS LES FENÊTRES (23 décembre 2026). `boutons.mjs` appuie sur chaque bouton d'un onglet ; ici, on entre dans chaque fenêtre qui
 * s'ouvre, on remplit ses champs, on choisit une photo quand elle en demande une, et on appuie sur chacun de ses boutons. Ce qu'il cherche : une carte
 * d'accord cachée derrière la fenêtre qui l'appelle, un bouton qui tourne sans fin, une erreur, un geste sans effet. Vu ce jour-là : les quatre
 * retouches de l'atelier ne partaient jamais, leur carte s'ouvrait derrière. Studio d'essai seulement (DOUBLURE=1), aucune dépense possible.
 *
 *   node scripts/essai-client/fenetres.mjs <ESSAI_DIR> <client> <sortie.json> [--onglet=atelier,images] [--telephone] [--max=14]
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import { contexte, lireEssai, ONGLETS } from "./captures.mjs";
const require = createRequire(process.cwd() + "/");
const { chromium } = require("playwright");
const [dir, cle, sortie, ...reste] = process.argv.slice(2), lu = (n) => reste.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const e = lireEssai(dir), client = e.clients[cle], telephone = reste.includes("--telephone"), max = Number(lu("max") ?? 14);
const JAMAIS = /^(Fermer|Annuler|Déconnexion|Supprimer.*|Résilier.*|Vider.*|Effacer.*)$/i, ACCORD = /avant de lancer|coût probable|accord/i;
const CIBLES = "main button, main summary";

/** La fenêtre du dessus : la marque, dit son titre, et si elle est vraiment visible (rien par-dessus). */
const dessus = (page) => page.evaluate(() => {
  const vus = [...document.querySelectorAll("[role=dialog]")].filter((d) => { const r = d.getBoundingClientRect(); return r.width > 40 && r.height > 40 && getComputedStyle(d).visibility !== "hidden" && !d.closest("[data-syna-shell] aside"); });
  document.querySelectorAll("[data-essai-dessus]").forEach((x) => x.removeAttribute("data-essai-dessus"));
  const l = vus.map((d) => ({ d, rang: Number(d.dataset.rang ?? 0) })).sort((a, b) => a.rang - b.rang), haut = l.at(-1)?.d;
  if (!haut) return null;
  haut.setAttribute("data-essai-dessus", "1");
  const r = haut.getBoundingClientRect(), sous = document.elementFromPoint(r.x + r.width / 2, Math.max(4, r.y + 18));
  return { n: l.length, titre: haut.getAttribute("aria-label") || haut.querySelector("h2,h3")?.innerText || "", texte: haut.innerText.slice(0, 1600), cachee: !haut.contains(sous),
    boutons: [...haut.querySelectorAll("button, summary, [role=tab]")].map((b, i) => ({ i, nom: (b.innerText || b.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 80), vu: b.getBoundingClientRect().width > 0, eteint: b.disabled || b.getAttribute("aria-disabled") === "true", choisi: ["aria-checked", "aria-pressed", "aria-selected", "aria-current"].some((k) => ["true", "page"].includes(b.getAttribute(k) ?? "")) })) };
});
const HAUT = "[data-essai-dessus='1']";
/** Tout ce qui se voit dans la page : les mots, ce qui est écrit dans les champs, ce qui est coché ou choisi, l'ordre des lignes. Une ligne retirée compte. */
const etat = (page) => page.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll("input, textarea, select")].map((c) => `${c.type}:${c.type === "checkbox" || c.type === "radio" ? c.checked : c.value}`),
  ...[...document.querySelectorAll("[aria-checked],[aria-pressed],[aria-selected],[aria-expanded],[aria-label]")].map((c) => ["aria-label", "aria-checked", "aria-pressed", "aria-selected", "aria-expanded"].map((a) => c.getAttribute(a) ?? "").join("/")), String(document.querySelectorAll("img").length)].join("\n"));

const browser = await chromium.launch(), ctx = await contexte(browser, dir, client.email, { telephone }), rapport = [], vues = new Set();
const note = (x) => { rapport.push(x); fs.writeFileSync(sortie, JSON.stringify(rapport, null, 1)); };

async function ouvrir(onglet) {
  const page = await ctx.newPage(), vu = { erreurs: [], appels: [], enCours: 0, demandes: 0 };
  page.on("request", (q) => { if (q.url().includes("/api/")) { vu.enCours++; vu.demandes++; } }); page.on("requestfinished", (q) => { if (q.url().includes("/api/")) vu.enCours--; }); page.on("requestfailed", (q) => { if (q.url().includes("/api/")) vu.enCours--; });
  page.on("pageerror", (x) => vu.erreurs.push(String(x.message).slice(0, 220)));
  page.on("response", (r) => { const m = r.request().method(); if (r.url().includes("/api/") && (m !== "GET" || r.status() >= 400)) vu.appels.push(`${m} ${r.url().replace(e.origine, "").replace(client.projet, "…").slice(0, 90)} ${r.status()}`); });
  page.on("filechooser", () => { vu.fichier = true; });
  page.on("dialog", (d) => d.dismiss().catch(() => {})); page.on("popup", (p) => p.close().catch(() => {}));
  await page.goto(`${e.origine}/studio/${client.projet}/${onglet}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => { const m = document.querySelector("main"); return m && m.innerText.trim().length > 40 && !m.querySelector(".animate-spin"); }, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(450);
  return { page, vu };
}
const calme = async (page, vu, ms = 6000) => { const t0 = Date.now(); await page.waitForTimeout(500); while (vu.enCours > 0 && Date.now() - t0 < ms) await page.waitForTimeout(200); await page.waitForTimeout(300); };
/** Remplit ce qui est vide : un bouton éteint faute de texte ne dit rien. */
async function remplir(page) {
  const champs = page.locator(`${HAUT} input:visible, ${HAUT} textarea:visible, ${HAUT} select:visible`), n = Math.min(await champs.count(), 16);
  for (let i = 0; i < n; i++) {
    const c = champs.nth(i), t = await c.evaluate((x) => ({ balise: x.tagName, type: x.type, valeur: x.value, options: x.options ? [...x.options].map((o) => o.value).filter(Boolean) : [], ro: x.readOnly || x.disabled })).catch(() => null);
    if (!t || t.ro || t.valeur || ["checkbox", "radio", "file", "range", "color", "hidden"].includes(t.type)) continue;
    const v = t.type === "number" ? "10" : t.type === "date" ? new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10) : t.type === "time" ? "10:00" : t.type === "email" ? "client@exemple.test" : t.type === "tel" ? "06 00 00 00 01" : t.type === "url" ? "https://exemple.test" : "Une lumière douce du matin";
    if (t.balise === "SELECT") { if (t.options.length) await c.selectOption(t.options[0]).catch(() => {}); } else await c.fill(v, { timeout: 1500 }).catch(() => {});
  }
  const photo = page.locator(`${HAUT} button`).filter({ hasText: /^(Choisir une (image|photo)|Choisir ma photo|Ajouter une photo)$/ }).first();
  if (await photo.count().catch(() => 0)) {
    await photo.click({ timeout: 2500 }).catch(() => {}); await page.waitForTimeout(1500); await dessus(page);
    const image = page.locator(`${HAUT} button:has(img)`).first();
    if (await image.count()) { await image.click({ timeout: 2500 }).catch(() => {}); await page.waitForTimeout(400); await page.getByRole("button", { name: /^(Utiliser ce fichier|Utiliser)/ }).first().click({ timeout: 2500 }).catch(() => {}); await page.waitForTimeout(700); }
    await dessus(page);
  }
}
/** Ouvre la fenêtre : le bouton de l'onglet, puis (s'il y en a) celui qui mène plus loin. */
async function entrer(onglet, porte, encore = 2) {
  const o = await ouvrir(onglet), b = o.page.locator(CIBLES), i = await b.evaluateAll((l, voulu) => l.findIndex((x) => (x.innerText || x.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 80) === voulu && x.getBoundingClientRect().width > 0), porte);
  if (i < 0) { await o.page.close(); return null; }
  await b.nth(i).click({ timeout: 5000 }); await calme(o.page, o.vu, 4000);
  const f = await dessus(o.page);
  // Machine chargée : la page se lisait déjà, ses boutons ne répondaient pas encore. On recommence avant de dire que la fenêtre manque.
  if (!f && encore > 1) { await o.page.waitForTimeout(1500); const g = await dessus(o.page); if (g) return { ...o, f: g }; if (o.page.url().includes(`/${onglet}`)) { await o.page.close(); return entrer(onglet, porte, encore - 1); } }
  return { ...o, f };
}

for (const onglet of lu("onglet")?.split(",") ?? ONGLETS) {
  let premiere; try { premiere = await ouvrir(onglet); } catch { console.log(`${onglet} : ouverture impossible`); continue; }
  if (!premiere.page.url().includes(`/${onglet}`)) { await premiere.page.close(); continue; }
  const portes = [...new Set((await premiere.page.locator(CIBLES).evaluateAll((l) => l.filter((x) => x.getBoundingClientRect().width > 0 && !x.disabled).map((b) => (b.innerText || b.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 80)))).filter((x) => x && !JAMAIS.test(x)))];
  await premiere.page.close();
  let fenetres = 0, gestes = 0; const avant = rapport.length;
  for (const porte of portes) {
    let x; try { x = await entrer(onglet, porte, 1); } catch { continue; }
    if (!x) continue;
    if (!x.f || !x.f.titre) { await x.page.close(); continue; }
    const cleF = `${onglet}|${x.f.titre}|${x.f.boutons.length}`;
    if (vues.has(cleF)) { await x.page.close(); continue; }
    vues.add(cleF); fenetres++;
    if (x.f.cachee) note({ onglet, porte, fenetre: x.f.titre, effet: "CACHÉE" });
    await remplir(x.page).catch(() => {});
    const f = (await dessus(x.page)) ?? x.f; await x.page.close();
    // Le bouton qui lance est presque toujours le dernier : il passe avant les autres si la fenêtre en a beaucoup.
    const tous = [...new Map(f.boutons.filter((b) => b.vu && b.nom && !b.choisi && !JAMAIS.test(b.nom)).map((b) => [b.nom, b])).values()], dedans = tous.length > max ? [...tous.slice(-3), ...tous.slice(0, max - 3)] : tous;
    for (const b of dedans) {
      gestes++;
      let y; try { y = await entrer(onglet, porte); } catch { continue; }
      if (!y?.f) { note({ onglet, porte, fenetre: f.titre, bouton: b.nom, effet: "fenêtre perdue" }); await y?.page.close(); continue; }
      const { page, vu } = y;
      try {
        await remplir(page); const d0 = await dessus(page);
        const cible = page.locator(`${HAUT} button, ${HAUT} summary, ${HAUT} [role=tab]`), i = d0.boutons.findIndex((q) => q.nom === b.nom && q.vu);
        if (i < 0) { note({ onglet, porte, fenetre: f.titre, bouton: b.nom, effet: "disparu" }); await page.close(); continue; }
        if (d0.boutons[i].eteint) { note({ onglet, porte, fenetre: f.titre, bouton: b.nom, effet: "éteint" }); await page.close(); continue; }
        const texte0 = await page.evaluate(() => document.body.innerText), etat0 = await etat(page); vu.appels.length = 0; vu.fichier = false; vu.erreurs.length = 0;
        await cible.nth(i).click({ timeout: 5000 }); await calme(page, vu, 9000);
        let d = await dessus(page), effet = !d ? "fermée" : d.titre !== d0.titre || d.n !== d0.n ? `fenêtre « ${d.titre.slice(0, 60)} »` : "";
        if (d?.cachee) effet = `CACHÉE : ${d.titre}`;
        // La carte d'accord : on dit oui, comme lui, et la création doit partir (ou un refus se lire).
        else if (d && d.titre !== d0.titre && ACCORD.test(`${d.titre} ${d.texte}`)) {
          const ouiI = d.boutons.findIndex((q) => q.vu && !q.eteint && !JAMAIS.test(q.nom) && /lancer|créer|confirmer|continuer|oui|valider|d'accord/i.test(q.nom));
          if (ouiI >= 0) { vu.appels.length = 0; await page.locator(`${HAUT} button, ${HAUT} summary, ${HAUT} [role=tab]`).nth(ouiI).click({ timeout: 5000 }); await calme(page, vu, 12000); await page.waitForTimeout(1500); d = await dessus(page); effet += ` puis accord : ${vu.appels.length ? "envoyé" : "RIEN N'EST PARTI"}${d?.cachee ? " ; CACHÉE" : ""}`; }
        }
        const neuf = (await page.evaluate(() => document.body.innerText)).split("\n").map((q) => q.trim()).filter((q) => q && !texte0.includes(q));
        // Un bouton qui tourne encore sans plus rien demander au Studio : personne ne le finira. (Un travail long, lui, demande régulièrement où il en est.)
        const tourne = () => page.locator(`${HAUT} [aria-busy=true]`).count().catch(() => 0);
        if (vu.enCours <= 0 && await tourne()) { const n0 = vu.demandes; await page.waitForTimeout(6000); if (vu.enCours <= 0 && vu.demandes === n0 && await tourne()) effet = `TOURNE SANS FIN ${effet}`; }
        note({ onglet, porte, fenetre: f.titre, bouton: b.nom, effet: effet || (neuf.length ? "contenu" : vu.fichier ? "choix d'un fichier" : await etat(page) !== etat0 ? "change" : vu.appels.length ? "envoi" : "RIEN"), lu: neuf.slice(0, 6).join(" | ").slice(0, 320), appels: [...new Set(vu.appels)].slice(0, 6), erreurs: vu.erreurs.slice(0, 3) });
      } catch (x2) { note({ onglet, porte, fenetre: f.titre, bouton: b.nom, effet: `IMPOSSIBLE : ${String(x2.message).split("\n")[0].slice(0, 160)}` }); }
      await page.close().catch(() => {});
    }
  }
  const pb = rapport.slice(avant).filter((x) => /CACHÉE|TOURNE|RIEN|IMPOSSIBLE|perdue/.test(x.effet) || x.erreurs?.length || x.appels?.some((a) => / 5\d\d$/.test(a)));
  console.log(`${onglet} : ${fenetres} fenêtres, ${gestes} gestes, ${pb.length} à regarder${pb.length ? `\n${pb.map((x) => `   [${x.fenetre}] ${x.bouton ?? ""} => ${x.effet}`).join("\n").slice(0, 2500)}` : ""}`);
}
await browser.close();
