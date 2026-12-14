/**
 * La comparaison demandée par le propriétaire : l'accueil avec la galaxie (l'ébauche de référence) et la constellation
 * du Studio, côte à côte, à la même taille, pour voir que la finition est la même.
 *
 * Usage : node scripts/ciel/comparaison.mjs <page de l'accueil de référence.html> <dossier du Studio du ciel> <sortie>
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const req = createRequire(process.cwd() + "/");
const { chromium } = req("playwright"), sharp = req("sharp");
const [accueil, dossier, sortie] = process.argv.slice(2);
const c = JSON.parse(fs.readFileSync(path.join(dossier, "ciel.json"), "utf8"));
const origin = `http://localhost:${c.port}`;
fs.mkdirSync(sortie, { recursive: true });
const browser = await chromium.launch();
for (const [w, h, nom] of [[1440, 900, "1440"], [390, 844, "390"]]) {
  // L'accueil de référence, arrêté sur le chapitre où toutes les étoiles du projet sont allumées.
  const a = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
  await a.goto("file://" + path.resolve(accueil), { waitUntil: "load" });
  await a.evaluate(() => { const v = document.getElementById("voyage"); scrollTo(0, v.offsetTop + (v.offsetHeight - innerHeight) * 7 / 8); });
  await a.waitForTimeout(6000);
  const imgA = await a.screenshot();
  // La constellation du Studio, à la même taille : son cadre seul.
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.request.post(`${origin}/api/auth/login`, { data: { email: c.client, password: c.password }, headers: { origin } });
  const s = await ctx.newPage();
  await s.goto(`${origin}/studio/${c.ondee}/pilote`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await s.waitForTimeout(9000);
  const cadre = s.locator(".cs-map:not([data-constellation=full]) .cs-panorama").first();
  const imgS = await cadre.screenshot();
  const H = w > 600 ? 620 : 760;
  const [ra, rs] = await Promise.all([sharp(imgA).resize({ height: H }).toBuffer(), sharp(imgS).resize({ height: H }).toBuffer()]);
  const [ma, ms] = await Promise.all([sharp(ra).metadata(), sharp(rs).metadata()]);
  const marge = 24, titre = 56, W = ma.width + ms.width + marge * 3;
  const legende = Buffer.from(`<svg width="${W}" height="${titre}" xmlns="http://www.w3.org/2000/svg"><style>text{font:600 20px sans-serif;fill:#E9EDFF}</style><text x="${marge}" y="36">L'accueil (référence)</text><text x="${marge * 2 + ma.width}" y="36">La constellation du Studio</text></svg>`);
  await sharp({ create: { width: W, height: H + titre + marge, channels: 3, background: "#04060F" } })
    .composite([{ input: legende, left: 0, top: 0 }, { input: ra, left: marge, top: titre }, { input: rs, left: marge * 2 + ma.width, top: titre }])
    .png().toFile(path.join(sortie, `comparaison-accueil-et-studio-${nom}.png`));
  console.log("comparaison", nom);
}
await browser.close();
