/** Ce que `fenetres.mjs`, `dedans.mjs` et `largeurs.mjs` partagent : ouvrir un onglet et noter ce qui se passe, dire si quelque chose a changé à l'écran, attendre le calme. */
export async function ouvrirOnglet(ctx, e, client, onglet, taille) {
  const page = await ctx.newPage(), vu = { erreurs: [], appels: [], enCours: 0, demandes: 0, fichier: false, ailleurs: false, question: false };
  const api = (q) => q.url().includes("/api/");
  page.on("request", (q) => { if (api(q)) { vu.enCours++; vu.demandes++; } }); page.on("requestfinished", (q) => { if (api(q)) vu.enCours--; }); page.on("requestfailed", (q) => { if (api(q)) vu.enCours--; });
  page.on("pageerror", (x) => vu.erreurs.push(String(x.message).slice(0, 220)));
  page.on("response", (r) => { const m = r.request().method(); if (r.url().includes("/api/") && (m !== "GET" || r.status() >= 400)) vu.appels.push(`${m} ${r.url().replace(e.origine, "").replace(client.projet, "…").slice(0, 90)} ${r.status()}`); });
  page.on("filechooser", () => { vu.fichier = true; }); page.on("download", () => { vu.fichier = true; });
  page.on("dialog", (d) => { vu.question = true; d.dismiss().catch(() => {}); }); page.on("popup", (p) => { vu.ailleurs = true; p.close().catch(() => {}); });
  // La taille avant la page : ouverte en grand puis rétrécie, SINA resterait ouverte par-dessus, ce qu'un vrai téléphone ne fait pas.
  if (taille) await page.setViewportSize(taille);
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

/**
 * Ce qui se voit mal, sans lire l'image : la page qui déborde, un bouton coupé ou collé au bord de sa carte, un texte serré en colonne (un mot par
 * ligne), un titre coupé, deux boutons l'un sur l'autre. La fenêtre ouverte si elle existe, sinon la page.
 */
export const miseEnPage = (page) => page.evaluate(() => {
  const dit = (n) => (n.innerText || n.value || n.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 48), D = new Set(), L = innerWidth;
  const vu = (n) => { const r = n.getBoundingClientRect(), s = getComputedStyle(n); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && Number(s.opacity) > 0.05 && (n.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true); };
  const fenetres = [...document.querySelectorAll("[role=dialog]")].filter((d) => vu(d) && !d.closest("[data-syna-shell] aside")), racine = fenetres.at(-1) ?? document.querySelector("main");
  if (!racine) return [];
  if (document.documentElement.scrollWidth > L + 1) D.add(`la page déborde de ${document.documentElement.scrollWidth - L} px`);
  const ciel = (n) => n.closest("canvas, [data-ciel], .cs-map, .ciel, iframe");
  // 1. Un bouton ou un champ coupé, ou collé au bord droit de la carte qui le coupe.
  const boutons = [...racine.querySelectorAll("button, a, input, select, textarea, [role=button], [role=tab]")].filter((n) => vu(n) && !ciel(n));
  for (const n of boutons) {
    const r = n.getBoundingClientRect(), s = getComputedStyle(n), dessine = s.borderTopWidth !== "0px" || s.backgroundColor !== "rgba(0, 0, 0, 0)" || s.boxShadow !== "none";
    for (let p = n.parentElement; p && p !== document.body; p = p.parentElement) {
      const q = p.getBoundingClientRect(), o = getComputedStyle(p).overflowX;
      if (/auto|scroll/.test(o)) break;
      if (/hidden|clip/.test(o)) {
        if (r.right > q.right + 1.5 || r.left < q.left - 1.5) D.add(`coupé : « ${dit(n)} » (${Math.round(Math.max(r.right - q.right, q.left - r.left))} px)`);
        else if (dessine && r.right > q.right - 2.5 && r.left > q.left + 6 && q.width - r.width > 6 && getComputedStyle(p).borderRadius !== "0px" && p.closest("[class*=card], [class*=border], [class*=ring]")) D.add(`collé au bord : « ${dit(n)} »`);
        break;
      }
      if (p === racine) { if (r.right > L + 1) D.add(`sort de l'écran : « ${dit(n)} »`); break; }
    }
    if (n.matches("button, a") && dessine && n.scrollWidth > n.clientWidth + 2 && s.overflowX !== "visible" && !/truncate|line-clamp/.test(n.outerHTML)) D.add(`mots coupés dans le bouton « ${dit(n)} »`);
  }
  // 2. Un texte en colonne : peu de lettres par ligne sur beaucoup de lignes. 3. Un titre coupé par des points.
  for (const n of racine.querySelectorAll("p, h1, h2, h3, h4, li, label, span, dd, dt, td, div")) {
    const mots = [...n.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent).join(" ").replace(/\s+/g, " ").trim();
    if (mots.length < 14 || !vu(n) || ciel(n)) continue;
    const s = getComputedStyle(n), hauts = new Set();
    for (const x of n.childNodes) if (x.nodeType === 3 && x.textContent.trim()) { const g = document.createRange(); g.selectNodeContents(x); for (const q of g.getClientRects()) if (q.width > 1) hauts.add(Math.round(q.top / 4)); }
    // Un texte limité à deux ou trois lignes garde ses lignes cachées dans la page : on ne compte que celles qui se voient.
    const lignes = Math.min(hauts.size, Number(s.webkitLineClamp) || 99);
    if (mots.length >= 24 && lignes >= 4 && mots.length / lignes < 13) D.add(`en colonne : « ${mots.slice(0, 40)} » sur ${lignes} lignes`);
    if (/^H[1-4]$/.test(n.tagName) && s.textOverflow === "ellipsis" && n.scrollWidth > n.clientWidth + 1) D.add(`titre coupé : « ${mots.slice(0, 40)} »`);
  }
  // 4. Deux boutons l'un sur l'autre (hors barres collées et panneaux posés exprès par-dessus).
  const pose = (n) => { for (let p = n; p && p !== racine.parentElement; p = p.parentElement) if (/fixed|sticky/.test(getComputedStyle(p).position)) return true; return false; };
  const seuls = boutons.filter((n) => n.matches("button, a, [role=button], [role=tab]") && !pose(n)).slice(0, 260).map((n) => ({ n, r: n.getBoundingClientRect() }));
  for (let i = 0; i < seuls.length; i++) for (let j = i + 1; j < seuls.length; j++) {
    const a = seuls[i], b = seuls[j]; if (a.n.contains(b.n) || b.n.contains(a.n)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w <= 3 || h <= 3 || w * h < 0.25 * Math.min(a.r.width * a.r.height, b.r.width * b.r.height)) continue;
    // Une image cliquable qui porte son propre bouton : voulu. Deux boutons côte à côte qui se recouvrent : non.
    if (a.n.querySelector("img, video") || b.n.querySelector("img, video") || /absolute/.test(getComputedStyle(a.n).position + getComputedStyle(b.n).position)) continue;
    D.add(`l'un sur l'autre : « ${dit(a.n)} » et « ${dit(b.n)} »`);
  }
  return [...D].slice(0, 12);
}).catch((x) => [`contrôle impossible : ${String(x).slice(0, 80)}`]);
