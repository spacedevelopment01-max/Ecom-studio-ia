/**
 * Vérification locale du Studio de démonstration créé par studio-du-ciel.mts.
 * Lancer avec node scripts/ciel/verifier-parcours.mjs <dossier contenant ciel.json>.
 * Aucun message envoyé à SINA, aucune commande, aucune publication.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const compte = JSON.parse(fs.readFileSync(path.resolve(process.argv[2], "ciel.json"), "utf8"));
assert(Number.isInteger(compte.port) && compte.port > 0 && compte.port <= 65535);
const origine = "http://localhost:" + compte.port;
const navigateur = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
const erreurs = [];
const carte = "section[data-constellation] .ciel-projet";
const etoile = (n) => carte + ' [data-node="' + n + '"]';
const destinations = [[], ["marque"], ["strategie"], ["catalogue"], ["boutique"], ["connexions"],
  ["publications", "calendrier"], ["publicites"], ["fichiers"]];

async function ouvrir(page, chemin, selecteur) {
  const reponse = await page.goto(origine + chemin, { waitUntil: "domcontentloaded" });
  assert.equal(reponse?.status(), 200, chemin);
  const passer = page.locator("#ecs-splash .ecs-skip");
  if (await passer.isVisible()) await passer.click({ timeout: 3000 }).catch(() => {});
  await page.locator(selecteur).first().waitFor();
}

async function verifier(width, height) {
  const tactile = width < 1000;
  const contexte = await navigateur.newContext({
    viewport: { width, height }, hasTouch: tactile, isMobile: tactile,
    locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce",
  });
  try {
    await contexte.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origine) return route.abort();
      if (route.request().method() === "POST" && /^\/api\/syna\/[a-z0-9]{16}$/.test(url.pathname)) {
        erreurs.push("Envoi non demandé à SINA");
        return route.abort();
      }
      return route.continue();
    });
    const connexion = await contexte.request.post(origine + "/api/auth/login", {
      data: { email: compte.client, password: compte.password }, headers: { origin: origine },
    });
    assert.equal(connexion.status(), 200);
    const page = await contexte.newPage();
    page.on("pageerror", (e) => erreurs.push(e.message));
    const base = "/studio/" + compte.ondee + "/";
    await ouvrir(page, "/studio/" + compte.brume + "/pilote", etoile(2) + " small");
    assert.equal(await page.locator(etoile(2) + " small").innerText(), "À valider");
    assert.equal(await page.locator(carte + " [data-ici]").count(), 0);

    await ouvrir(page, base + "pilote", etoile(1));
    await page.waitForFunction((s) => !!document.querySelector(s)?.style.transform, etoile(1));
    const retour = page.locator(".ss-sky-return");
    if (await retour.isVisible()) await retour.click();
    assert.equal(await page.locator(carte + " [data-node]").count(), 9);
    const questions = new Set();
    for (let n = 1; n <= 9; n++) {
      await page.locator(carte).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const b = await page.locator(etoile(n)).boundingBox();
      assert(b, "Étoile absente " + n);
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      if (tactile) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      await page.waitForSelector(etoile(n) + '[aria-pressed="true"]', { timeout: 5000 });
      const question = await page.locator(".cs-question p").last().innerText();
      assert(question.trim().length > 8);
      questions.add(question);
      const liens = await page.locator(".cs-actions .cs-open").evaluateAll((liens) => liens.map((l) => l.pathname));
      assert.deepEqual(liens, destinations[n - 1].map((suite) => base + suite));
    }
    assert.equal(questions.size, 9);
    await page.locator(".cs-more").first().click();
    await page.waitForFunction(() => document.activeElement?.id === "sina-phase-9");
    assert.equal(new URL(page.url()).hash, "");
    await page.locator(".cs-actions .cs-open").first().click();
    await page.waitForURL(origine + base + "fichiers");
    await page.goBack({ waitUntil: "domcontentloaded" });
    await page.waitForSelector(etoile(9) + '[aria-pressed="true"]');
    await page.locator(carte + ' a[data-satellite="demandes"]').click();
    await page.waitForSelector("[data-request-inbox] [data-site-request]");
    assert.equal(await page.locator("[data-request-inbox] [data-site-request]").count(), 2);
    await page.keyboard.press("Escape");
    await page.waitForURL((u) => !u.searchParams.has("demandes"));
    await ouvrir(page, "/accueil-ciel", ".ac .bascule");
    // Le navigateur demande moins d’animations, la page doit passer seule en vue fixe.
    await page.locator("#champ2").waitFor();
    await page.waitForFunction(() => document.querySelectorAll(".ac .fixe .fx-img img").length === 9);
    assert.deepEqual(erreurs, []);
    console.log(width, "px — neuf étoiles, questions, liens, retour, demandes et vue fixe validés");
  } finally { await contexte.close(); }
}

try {
  for (const [w, h] of [[390, 844], [820, 1180], [1440, 900]]) await verifier(w, h);
} finally { await navigateur.close(); }
