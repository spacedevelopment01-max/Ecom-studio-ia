/**
 * TOUT SE VOIT BIEN, À TOUTES LES TAILLES (23 décembre 2026). Les autres outils regardent le Studio sur un grand ordinateur et sur un téléphone. Entre les
 * deux, SINA ouverte à côté ne laisse que 590 px à l'onglet sur un petit ordinateur : c'est là qu'un texte tombait mot par mot et qu'un bouton « Copier »
 * était coupé. Ici : chaque onglet, chacune de ses parties (les pastilles et les menus) et chaque fenêtre, à chaque largeur demandée.
 *
 *   node scripts/essai-client/largeurs.mjs <ESSAI_DIR> <client> <dossier des images> [--ecran=1280x720,820x1180,1440x900r] [--onglet=blog,marque] [--sans-fenetres]
 *
 * « r » après la taille : SINA repliée. --grand : avec « Taille du texte : Grande ». Sort une ligne par défaut, et l'image de l'écran où il se voit. Studio d'essai seulement.
 */
import path from "node:path";
import { createRequire } from "node:module";
import { contexte, lireEssai, ONGLETS } from "./captures.mjs";
import { calme, miseEnPage, ouvrirOnglet } from "./regarder.mjs";
const require = createRequire(process.cwd() + "/");
const { chromium } = require("playwright");
const [dir, cle, sortie, ...reste] = process.argv.slice(2), lu = (n) => reste.find((a) => a.startsWith(`--${n}=`))?.split("=")[1]?.split(",");
const e = lireEssai(dir), client = e.clients[cle], browser = await chromium.launch(), trouves = new Map();
const JAMAIS = /^(Déconnexion|Supprimer.*|Résilier.*|Vider.*|Effacer.*|Archiver.*|Retirer.*|Annuler.*)$/i;
const noms = (page, sel) => page.locator(sel).evaluateAll((l) => l.map((b, i) => ({ i, nom: (b.innerText || b.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 60), vu: b.getBoundingClientRect().width > 0 && !b.disabled })).filter((b) => b.vu && b.nom));

for (const taille of lu("ecran") ?? ["1280x720"]) {
  const [, l, h, replie] = taille.match(/^(\d+)x(\d+)(r?)$/), ctx = await contexte(browser, dir, client.email, {});
  const texte = (textSize) => ctx.request.put(`${e.origine}/api/studio/ui-prefs`, { data: { scope: "account", prefs: { textSize }, fusion: true }, headers: { origin: e.origine } });
  if (reste.includes("--grand")) await texte("large");
  let ecrans = 0, n = 0;
  const regarder = async (page, ou) => {
    ecrans++; const d = await miseEnPage(page); if (!d.length) return;
    const neufs = d.filter((x) => !trouves.has(`${taille}|${ou.split(" › ")[0]}|${x}`)); for (const x of neufs) trouves.set(`${taille}|${ou.split(" › ")[0]}|${x}`, ou);
    if (!neufs.length) return;
    const image = `${cle}-${taille}-${String(++n).padStart(2, "0")}.jpg`; await page.screenshot({ path: path.join(sortie, image), type: "jpeg", quality: 72 }).catch(() => {});
    console.log(`${cle} ${taille} ${ou} [${image}] : ${neufs.join(" | ")}`);
  };
  const ouvrir = async (onglet) => {
    const o = await ouvrirOnglet(ctx, e, client, onglet, { width: Number(l), height: Number(h) });
    if (replie) { const f = o.page.getByRole("button", { name: "Replier SINA" }).locator("visible=true").first(); if (await f.count()) { await f.click().catch(() => {}); await o.page.waitForTimeout(500); } }
    return o;
  };
  for (const onglet of lu("onglet") ?? ONGLETS) {
    let o; try { o = await ouvrir(onglet); } catch { console.log(`${cle} ${taille} ${onglet} : ouverture impossible`); continue; }
    if (!o.page.url().includes(`/${onglet}`)) { await o.page.close(); continue; }
    await regarder(o.page, onglet);
    // Ses parties : les pastilles et les onglets intérieurs, sur la même page.
    const PARTIES = "main [role=tab], main [aria-pressed], main [role=radio], main nav button, main nav a", parties = [...new Set((await noms(o.page, PARTIES)).map((b) => b.nom))].slice(0, 22);
    for (const nom of parties) {
      const i = (await noms(o.page, PARTIES)).find((b) => b.nom === nom)?.i; if (i === undefined) continue;
      await o.page.locator(PARTIES).nth(i).click({ timeout: 2500 }).catch(() => {}); await calme(o.page, o.vu, 3500);
      if (!o.page.url().includes(`/studio/${client.projet}/`)) break;
      await regarder(o.page, `${onglet} › ${nom}`);
    }
    await o.page.close();
    if (reste.includes("--sans-fenetres")) continue;
    // Ses fenêtres : chaque bouton qui en ouvre une.
    let p = await ouvrir(onglet); const portes = [...new Set((await noms(p.page, "main button")).map((b) => b.nom))].filter((x) => !JAMAIS.test(x)), vues = new Set();
    for (const porte of portes.slice(0, 40)) {
      if (p.page.isClosed()) p = await ouvrir(onglet);
      const i = (await noms(p.page, "main button")).find((b) => b.nom === porte)?.i; if (i === undefined) continue;
      await p.page.locator("main button").nth(i).click({ timeout: 2500 }).catch(() => {}); await calme(p.page, p.vu, 3500);
      const titre = await p.page.evaluate(() => { const d = [...document.querySelectorAll("[role=dialog]")].filter((x) => x.getBoundingClientRect().width > 40 && !x.closest("[data-syna-shell] aside")).at(-1); return d ? d.getAttribute("aria-label") || d.querySelector("h2,h3")?.innerText || "fenêtre" : null; }).catch(() => null);
      if (titre && !vues.has(titre)) { vues.add(titre); await regarder(p.page, `${onglet} › fenêtre « ${titre.slice(0, 40)} »`); }
      if (titre || !p.page.url().includes(`/${onglet}`)) { await p.page.close(); }
    }
    if (!p.page.isClosed()) await p.page.close();
  }
  console.log(`— ${cle} ${taille} : ${ecrans} écrans regardés`); if (reste.includes("--grand")) await texte("normal"); await ctx.close();
}
console.log(trouves.size ? `${trouves.size} défaut(s) de mise en page.` : "Rien de coupé, de serré ni de superposé.");
await browser.close();
