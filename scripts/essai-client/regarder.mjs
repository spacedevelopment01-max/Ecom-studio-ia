/** Ce que `fenetres.mjs` et `dedans.mjs` partagent : ouvrir un onglet et noter ce qui se passe, dire si quelque chose a changé à l'écran, attendre le calme. */
export async function ouvrirOnglet(ctx, e, client, onglet) {
  const page = await ctx.newPage(), vu = { erreurs: [], appels: [], enCours: 0, demandes: 0, fichier: false, ailleurs: false, question: false };
  const api = (q) => q.url().includes("/api/");
  page.on("request", (q) => { if (api(q)) { vu.enCours++; vu.demandes++; } }); page.on("requestfinished", (q) => { if (api(q)) vu.enCours--; }); page.on("requestfailed", (q) => { if (api(q)) vu.enCours--; });
  page.on("pageerror", (x) => vu.erreurs.push(String(x.message).slice(0, 220)));
  page.on("response", (r) => { const m = r.request().method(); if (r.url().includes("/api/") && (m !== "GET" || r.status() >= 400)) vu.appels.push(`${m} ${r.url().replace(e.origine, "").replace(client.projet, "…").slice(0, 90)} ${r.status()}`); });
  page.on("filechooser", () => { vu.fichier = true; }); page.on("download", () => { vu.fichier = true; });
  page.on("dialog", (d) => { vu.question = true; d.dismiss().catch(() => {}); }); page.on("popup", (p) => { vu.ailleurs = true; p.close().catch(() => {}); });
  await page.goto(`${e.origine}/studio/${client.projet}/${onglet}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => { const m = document.querySelector("main"); return m && m.innerText.trim().length > 40 && !m.querySelector(".animate-spin"); }, null, { timeout: 9000 }).catch(() => {});
  // La page se lit avant que ses boutons ne répondent : on attend qu'ils soient branchés, sinon le premier clic se perd (machine chargée).
  await page.waitForFunction(() => { const b = [...document.querySelectorAll("main button")]; return !b.length || b.some((x) => Object.keys(x).some((k) => k.startsWith("__reactProps"))); }, null, { timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(450);
  return { page, vu };
}
/** Tout ce qui se voit dans la page : les mots, ce qui est écrit dans les champs, ce qui est coché ou choisi, l'ordre des lignes et des photos. Une ligne retirée compte. */
export const etat = (page) => page.evaluate(() => [location.href, document.body.innerText, ...[...document.querySelectorAll("input, textarea, select")].map((c) => `${c.type}:${c.type === "checkbox" || c.type === "radio" ? c.checked : c.value}`),
  ...[...document.querySelectorAll("[aria-checked],[aria-pressed],[aria-selected],[aria-expanded],[aria-label]")].map((c) => ["aria-label", "aria-checked", "aria-pressed", "aria-selected", "aria-expanded"].map((a) => c.getAttribute(a) ?? "").join("/")),
  ...[...document.querySelectorAll("main [style]")].slice(0, 400).map((c) => c.getAttribute("style")), [...document.querySelectorAll("img")].slice(0, 90).map((i) => (i.currentSrc || i.src).slice(-70)).join(" "), String(document.querySelectorAll("details[open]").length)].join("\n"));
export const calme = async (page, vu, ms = 6000) => { const t0 = Date.now(); await page.waitForTimeout(500); while (vu.enCours > 0 && Date.now() - t0 < ms) await page.waitForTimeout(200); await page.waitForTimeout(300); };
export const nomDe = (b) => (b.innerText || b.getAttribute("aria-label") || b.getAttribute("title") || "").replace(/\s+/g, " ").trim().slice(0, 80);
