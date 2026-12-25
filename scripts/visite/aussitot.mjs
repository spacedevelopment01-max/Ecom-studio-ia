// aussitot.mjs <adresse de index.html> : un geste dans la visite, puis la page rechargée tout de suite, comme quelqu'un qui vérifie. Rien ne doit se perdre, ni repasser un instant par l'exemple.
import { chromium } from "playwright";
const U = process.argv[2], b = await chromium.launch(); let mal = 0;
const note = (quoi, vu, bon) => { if (!bon) mal++; console.log(bon ? "bon" : "MAUVAIS", quoi, typeof vu === "string" ? vu : JSON.stringify(vu)); };
const arriver = async () => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, locale: "fr-FR" }), p = await ctx.newPage(); p.setDefaultTimeout(20_000);
  p.on("pageerror", (x) => { mal++; console.log("ERREUR", x.message.slice(0, 200)); });
  // Ce qui se voit, image par image, depuis l'ouverture.
  await ctx.addInitScript(() => { if (!/studio\.html/.test(location.pathname)) return; window.__vus = []; let avant = ""; const voir = () => { const h = document.documentElement; if (h && document.body) { const x = `${h.dataset.theme ?? "-"}/${h.dataset.texte ?? "-"}/${document.querySelector(".syna-ui[data-syna-mode]")?.dataset.synaMode ?? "?"}`; if (x !== avant) window.__vus.push(avant = x); } requestAnimationFrame(voir); }; requestAnimationFrame(voir); });
  await p.goto(U + "#studio"); const f = await cadre(p); await p.waitForTimeout(3500); return { ctx, p, f };
};
const cadre = async (p) => { const f = await (await p.waitForSelector("#v-studio")).contentFrame(); await f.waitForFunction(() => window.next?.router && document.querySelector("main button, main a"), null, { timeout: 45_000 }); return f; };
const produits = (f) => f.evaluate(async () => (await (await fetch(`/api/projects/${window.__VISITE.projet}/products`)).json()).products);
for (const delai of [0, 60, 200]) {
  let { ctx, p, f } = await arriver();
  await f.locator("[data-open-menu]").locator("visible=true").first().click(); await p.waitForTimeout(400); await f.getByRole("menuitem", { name: /Personnaliser/ }).click(); await p.waitForTimeout(700); const d = f.locator("#ss-customize");
  await d.locator(".ss-mode[data-mode=plein]").click(); await d.getByRole("button", { name: "Grande", exact: true }).click(); await d.getByRole("button", { name: "Sombre" }).click(); if (delai) await p.waitForTimeout(delai);
  await p.reload(); f = await cadre(p); await p.waitForTimeout(6500); const vus = await f.evaluate(() => window.__vus);
  note(`sombre, texte grand, grand écran, rechargé après ${delai} ms`, vus.join(" > "), vus.every((x) => x.startsWith("dark/large/")) && vus.at(-1).endsWith("/plein"));
  if (delai) { await ctx.close(); continue; }
  await p.getByRole("button", { name: "Tout remettre comme au début" }).click(); await p.waitForTimeout(6000); f = await cadre(p); await p.waitForTimeout(3000);
  const fin = await f.evaluate(async () => ({ ...document.documentElement.dataset, compte: (await (await fetch("/api/studio/ui-prefs?projectId=" + window.__VISITE.projet)).json()).account })); note("tout remis comme au début", fin, !fin.theme && !fin.texte && !Object.keys(fin.compte).length); await ctx.close();
}
for (const attendre of [true, false]) {
  let { ctx, p, f } = await arriver(); const x = (await produits(f))[0], nom = `Essai ${Date.now()}`;
  await f.evaluate(async ([x, nom, attendre]) => { const r = fetch(`/api/projects/${window.__VISITE.projet}/products`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: x.id, version: x.version, product: { title: nom } }) }); if (attendre) await r; }, [x, nom, attendre]);
  await p.reload(); f = await cadre(p); await p.waitForTimeout(1500); const lu = (await produits(f)).find((y) => y.id === x.id).data.title; note(attendre ? "un nom de produit, rechargé dès la réponse" : "un nom de produit, rechargé sans attendre la réponse", lu, lu === nom); await ctx.close();
}
console.log(mal ? `${mal} à regarder` : "tout tient"); await b.close(); process.exit(mal ? 1 : 0);
