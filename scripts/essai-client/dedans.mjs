/**
 * CE QU'ON FAIT DANS LES ÉCRANS PROFONDS (23 décembre 2026). `boutons.mjs` appuie sur les boutons d'un onglet, `fenetres.mjs` sur ceux des fenêtres ; ici, on
 * ouvre d'abord un écran (éditeur de publicité, d'article, de vidéo, sections du site, devis…) par les mêmes clics qu'un client, puis on appuie sur chacun
 * des boutons qui viennent d'apparaître, un par un, depuis une page neuve. Studio d'essai seulement (DOUBLURE=1), aucune dépense possible.
 *
 *   node scripts/essai-client/dedans.mjs <ESSAI_DIR> <client> <sortie.json> <onglet> '<étapes JSON>' [--telephone] [--max=60]
 *
 * Une étape : "Modifier" (le bouton qui porte ce nom), {"css":"…"}, {"apercu":"h1"} (un clic dans l'aperçu du site), {"ecris":["css","texte"]}, {"attends":800}.
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import { contexte, lireEssai } from "./captures.mjs";
import { calme, etat, ouvrirOnglet } from "./regarder.mjs";
const require = createRequire(process.cwd() + "/");
const { chromium } = require("playwright");
const [dir, cle, sortie, onglet, etapesJson, ...reste] = process.argv.slice(2), lu = (n) => reste.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const e = lireEssai(dir), client = e.clients[cle], telephone = reste.includes("--telephone"), max = Number(lu("max") ?? 60), etapes = JSON.parse(etapesJson);
const JAMAIS = /^(Déconnexion|Supprimer (?:ce|le|mon) (?:projet|compte)|Résilier.*)$/i, ACCORD = /avant de lancer|coût probable|accord/i;
const CIBLES = "main button, main summary, main [role=tab], main [role=radio], [role=dialog] button, [role=dialog] summary, [role=dialog] [role=tab], [role=dialog] [role=radio]";

const browser = await chromium.launch(), ctx = await contexte(browser, dir, client.email, { telephone }), rapport = [];
const liste = (page) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((b, i) => {
  const r = b.getBoundingClientRect(), s = getComputedStyle(b);
  return { i, nom: (b.innerText || b.getAttribute("aria-label") || b.getAttribute("title") || "").replace(/\s+/g, " ").trim().slice(0, 80), vu: r.width > 0 && r.height > 0 && s.visibility !== "hidden" && !b.closest("[data-syna-shell] aside"), eteint: b.disabled || b.getAttribute("aria-disabled") === "true", choisi: ["aria-checked", "aria-pressed", "aria-selected"].some((a) => b.getAttribute(a) === "true") };
}), CIBLES);
async function entrer() {
  const o = await ouvrirOnglet(ctx, e, client, onglet), avant = new Set((await liste(o.page)).filter((b) => b.vu).map((b) => b.nom));
  for (const q of etapes) {
    if (q.attends) await o.page.waitForTimeout(q.attends);
    else if (q.ecris) await o.page.locator(q.ecris[0]).first().fill(q.ecris[1], { timeout: 5000 });
    else if (q.apercu) await o.page.frameLocator("iframe").first().locator(q.apercu).first().click({ timeout: 8000 });
    else if (q.css) await o.page.locator(q.css).first().click({ timeout: 8000 });
    else await o.page.locator("main button:visible, main summary:visible, main a:visible, [role=dialog] button:visible").filter({ hasText: q }).or(o.page.locator(`main [aria-label=${JSON.stringify(q)}]:visible`)).first().click({ timeout: 8000 });
    await calme(o.page, o.vu, 7000);
  }
  return { ...o, avant };
}

const premier = await entrer(), tout = (await liste(premier.page)).filter((b) => b.vu && b.nom);
await premier.page.screenshot({ path: sortie.replace(/\.json$/, ".jpg"), quality: 60, type: "jpeg" }).catch(() => {});
const neufs = [...new Map(tout.filter((b) => !premier.avant.has(b.nom) && !JAMAIS.test(b.nom)).map((b) => [b.nom, b])).values()];
console.log(`${onglet} ${etapesJson.slice(0, 90)} : ${neufs.length} boutons nouveaux (${neufs.filter((b) => b.eteint).length} éteints)`);
await premier.page.close();
for (const b of neufs.filter((x) => !x.eteint && !x.choisi).slice(0, max)) {
  let o; try { o = await entrer(); } catch (x) { rapport.push({ bouton: b.nom, effet: `ENTRÉE IMPOSSIBLE : ${String(x.message).split("\n")[0].slice(0, 120)}` }); continue; }
  const { page, vu } = o;
  try {
    const l = await liste(page), i = l.findIndex((x) => x.nom === b.nom && x.vu && !x.eteint);
    if (i < 0) { rapport.push({ bouton: b.nom, effet: "disparu" }); await page.close(); continue; }
    const avant = await etat(page), texte = await page.evaluate(() => document.body.innerText); vu.appels.length = 0; vu.erreurs.length = 0; vu.fichier = vu.ailleurs = vu.question = false;
    await page.locator(CIBLES).nth(i).click({ timeout: 5000 }); await calme(page, vu, 9000);
    const neuf = (await page.evaluate(() => document.body.innerText)).split("\n").map((q) => q.trim()).filter((q) => q && !texte.includes(q));
    let effet = vu.fichier ? "fichier" : vu.question ? "question du navigateur" : vu.ailleurs ? "nouvelle page" : await etat(page) !== avant ? "change" : vu.appels.length ? "envoi" : "RIEN";
    if (ACCORD.test(neuf.join(" "))) effet = `accord demandé (${effet})`;
    const tourne = () => page.locator("main [aria-busy=true], [role=dialog] [aria-busy=true]").count().catch(() => 0);
    if (vu.enCours <= 0 && await tourne()) { const n0 = vu.demandes; await page.waitForTimeout(6000); if (vu.enCours <= 0 && vu.demandes === n0 && await tourne()) effet = `TOURNE SANS FIN ${effet}`; }
    rapport.push({ bouton: b.nom, effet, lu: neuf.slice(0, 5).join(" | ").slice(0, 280), appels: [...new Set(vu.appels)].slice(0, 5), erreurs: vu.erreurs.slice(0, 3) });
  } catch (x) { rapport.push({ bouton: b.nom, effet: `IMPOSSIBLE : ${String(x.message).split("\n")[0].slice(0, 160)}` }); }
  fs.writeFileSync(sortie, JSON.stringify(rapport, null, 1));
  await page.close().catch(() => {});
}
fs.writeFileSync(sortie, JSON.stringify(rapport, null, 1));
for (const x of rapport) if (/RIEN|TOURNE|IMPOSSIBLE|disparu/.test(x.effet) || x.erreurs?.length || x.appels?.some((a) => / [45]\d\d$/.test(a))) console.log(`   ${x.bouton} => ${x.effet} | ${x.lu ?? ""} | ${(x.appels ?? []).filter((a) => !/ 2\d\d$/.test(a)).join(", ")} ${x.erreurs?.join(" ") ?? ""}`);
console.log(`   ${rapport.length} essayés`);
await browser.close();
