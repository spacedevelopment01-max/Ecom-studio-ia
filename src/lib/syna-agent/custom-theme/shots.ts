import sharp from "sharp";
/**
 * Captures du thème sur mesure pour SINA (audit du 10 novembre 2026, exigence G11 « SINA voit ce qu'elle commente ») :
 * l'accueil sur ordinateur et sur téléphone, rendus par le Studio dans un Chromium local (gratuit, sans IA). Une seule
 * série par version du thème (mise en cache sur disque) : SINA les reçoit à chaque réponse de l'étape 6 sans relancer
 * de navigateur. Sans Chromium installé, rien n'est joint et SINA le dit honnêtement.
 */
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "../../db";
import { assetData, getAsset } from "../../library";
import { loadProject } from "../../projects";
import { fontFilePath } from "../../theme/render";
import { chromiumPath } from "../../theme/snapshot";
import { LIBRARY_DIR } from "./library";
import { loadCustomTheme } from "./theme";
import { renderCustomTheme } from "./render";
import { TENUE_FILES } from "./tenue";

const ORIGIN = "http://theme.sina";
const VIEWS = [
  { key: "ordinateur", width: 1280, height: 900, maxHeight: 3200 },
  { key: "téléphone", width: 390, height: 844, maxHeight: 3600 },
] as const;
type Vue = { key: string; width: number; height: number; maxHeight: number };

export type ThemeShot = { view: string; data: Buffer };

/** Dépendance remplaçable par les tests (aucun navigateur). */
export const shotDeps: { shoot?: (html: string, view: (typeof VIEWS)[number], pageKey?: string) => Promise<Buffer | null> } = {};

const cacheDir = () => path.join(DATA_DIR, "cache", "custom-theme-shots");

export async function customThemeShots(projectId: string): Promise<ThemeShot[]> {
  const t = loadCustomTheme(projectId);
  if (!t) return [];
  const dir = cacheDir();
  // Version de la bibliothèque (feuille et scripts communs) : une correction des sections refait aussi les captures.
  const lib = ["library.css", "library.js", ...TENUE_FILES.css, ...TENUE_FILES.js].map((f) => { try { return Math.round(fs.statSync(path.join(LIBRARY_DIR(), f)).mtimeMs).toString(36); } catch { return "0"; } }).join("");
  const key = (v: string) => path.join(dir, `${projectId}-${t.rev}-${lib}-${v === "ordinateur" ? "desk" : "phone"}.jpg`);
  const cached = VIEWS.map((v) => ({ view: v.key, file: key(v.key) })).filter((x) => fs.existsSync(x.file));
  if (cached.length === VIEWS.length) return cached.map((x) => ({ view: x.view, data: fs.readFileSync(x.file) }));
  const html = renderCustomTheme(loadProject(projectId), t, { embed: true });
  const out: ThemeShot[] = [];
  for (const v of VIEWS) {
    const data = await (shotDeps.shoot ?? shoot)(html, v).catch(() => null);
    if (!data) continue;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(key(v.key), data);
    out.push({ view: v.key, data });
  }
  return out;
}

/**
 * Captures sur téléphone de pages précises du thème (regards en image après le montage, lot 8 du 13 novembre 2026) :
 * la page est ouverte comme le fait un lien du site. Une capture par page et par version du thème (cache sur disque).
 * Sans Chromium, rien n'est rendu et c'est dit.
 */
export async function customThemePageShots(projectId: string, keys: string[]): Promise<{ key: string; label: string; data: Buffer }[]> {
  const t = loadCustomTheme(projectId);
  if (!t) return [];
  const dir = cacheDir(), phone = VIEWS[1];
  const lib = ["library.css", "library.js", ...TENUE_FILES.css, ...TENUE_FILES.js].map((f) => { try { return Math.round(fs.statSync(path.join(LIBRARY_DIR(), f)).mtimeMs).toString(36); } catch { return "0"; } }).join("");
  let html: string | null = null;
  const out: { key: string; label: string; data: Buffer }[] = [];
  for (const key of keys) {
    const pg = t.pages.find((x) => x.key === key);
    if (!pg) continue;
    const file = path.join(dir, `${projectId}-${t.rev}-${lib}-page-${key.replace(/[^a-z0-9-]/g, "")}.jpg`);
    if (fs.existsSync(file)) { out.push({ key, label: pg.label, data: fs.readFileSync(file) }); continue; }
    html ??= renderCustomTheme(loadProject(projectId), t, { embed: true });
    const data = await (shotDeps.shoot ?? shoot)(html, phone, key).catch(() => null);
    if (!data) continue;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, data);
    out.push({ key, label: pg.label, data });
  }
  return out;
}

/** Capture de l'écran du bas d'une page sur téléphone (ce que voit le visiteur arrivé en bas : barre d'achat comprise). */
export const shootPageBottom = (html: string, pageKey: string, scale = 1, quality?: number) => shoot(html, VIEWS[1], pageKey, { bottom: true, scale, quality });
/** Capture d'une page entière sur téléphone, à l'échelle voulue (2 : image nette à montrer à quelqu'un). */
export const shootPhonePage = (html: string, pageKey: string, scale = 1, quality?: number) => shoot(html, VIEWS[1], pageKey, { scale, quality });

/**
 * Tout est servi par le Studio lui-même : la bibliothèque de sections, les photos du projet, les polices ; rien d'autre
 * ne sort (les polices en ligne sont remplacées par celles de la marque).
 */
async function serve(page: import("playwright").Page, html: string) {
  await page.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.origin !== ORIGIN) return route.abort();
    if (u.pathname === "/") return route.fulfill({ body: html, contentType: "text/html; charset=utf-8" });
    if (u.pathname.startsWith("/sections/")) {
      const f = path.join(LIBRARY_DIR(), decodeURIComponent(u.pathname.slice("/sections/".length)));
      if (!f.startsWith(LIBRARY_DIR()) || !fs.existsSync(f)) return route.fulfill({ status: 404 });
      return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : f.endsWith(".js") ? "text/javascript" : f.endsWith(".webp") ? "image/webp" : "image/jpeg" });
    }
    const file = /^\/api\/files\/([\w-]+)/.exec(u.pathname);
    if (file) { const a = getAsset(file[1]); return a ? route.fulfill({ body: assetData(a), contentType: a.mime }) : route.fulfill({ status: 404 }); }
    const font = /^\/api\/syna\/fonts\/(.+)$/.exec(u.pathname);
    if (font) { const f = fontFilePath(decodeURIComponent(font[1])); return f ? route.fulfill({ body: fs.readFileSync(f), contentType: "font/ttf" }) : route.fulfill({ status: 404 }); }
    return route.fulfill({ status: 404 });
  });
}

/**
 * Plusieurs pages d'un même thème, capturées dans un seul navigateur (planches de contrôle des sections) : l'image de
 * chaque page et son débordement en largeur (0 : rien ne dépasse de l'écran). Sans Chromium : null.
 */
export async function shootPages(html: string, keys: string[], o: { view: "ordinateur" | "téléphone"; quality?: number; maxHeight?: number; /** 2 : capture deux fois plus fine, pour une image à montrer. */ scale?: number }): Promise<{ key: string; data: Buffer; overflow: number }[] | null> {
  const v = VIEWS.find((x) => x.key === o.view)!;
  const opened = await open(html, v, o.scale);
  if (!opened) return null;
  const { browser, page } = opened;
  try {
    const out: { key: string; data: Buffer; overflow: number }[] = [];
    await page.addStyleTag({ content: ".tn-barre{display:none!important}" });
    for (const key of keys) {
      await page.evaluate((k) => { const go = (window as unknown as { ctGo?: (key: string) => void }).ctGo; if (go) go(k); scrollTo(0, 0); }, key);
      await page.waitForTimeout(180);
      await photosChargees(page);
      const m = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, vw: innerWidth }));
      const data = await page.screenshot({ type: "jpeg", quality: o.quality ?? 80, fullPage: true, clip: { x: 0, y: 0, width: v.width, height: Math.min(m.h, o.maxHeight ?? v.maxHeight) } });
      out.push({ key, data, overflow: Math.max(0, m.w - m.vw) });
    }
    return out;
  } finally { await browser.close().catch(() => {}); }
}

/**
 * Une photo plus bas que l'écran ne se charge qu'au défilement : ici, toutes arrivent avant la capture. Arrivée ne suffit pas : une
 * photo « decoding=async » reste blanche tant qu'elle n'est pas dépliée (vu le 23 décembre 2026 : des parties entières sans photo sur
 * les vues d'un site, que le relecteur aurait prises pour un défaut). On attend donc qu'elle soit prête à être peinte.
 */
async function photosChargees(page: import("playwright").Page) {
  await page.evaluate(async () => {
    for (const i of document.querySelectorAll<HTMLImageElement>('img[loading="lazy"]')) i.loading = "eager";
    const montrees = [...document.images].filter((i) => i.offsetParent !== null || i.getClientRects().length > 0);
    for (const i of montrees) i.decoding = "sync";
    await Promise.race([Promise.all(montrees.map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 9000))]);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

/** Un défaut vu par le Studio sur une page affichée : où, sur quel écran, dans quelle partie, et quoi corriger. */
export type DefautAffiche = { page: string; ecran: "téléphone" | "tablette" | "ordinateur"; uid: string | null; quoi: string };
export type PageAffichee = { page: string; ecran: DefautAffiche["ecran"]; image: Buffer; parties: { uid: string; haut: number; hauteur: number }[] };
/** La couleur d'une partie, unie d'un bord à l'autre (sinon null), et si elle finit par un espace (dessinees.ts, `unSeulEspace`). */
export type AirMesure = { page: string; ecran: DefautAffiche["ecran"]; uid: string; fond: string | null; fin: boolean };
/**
 * L'ŒIL DU STUDIO SUR LES PAGES D'UN SITE DESSINÉ (23 décembre 2026), sans IA : chaque page est affichée sur téléphone, tablette et
 * ordinateur, et ce qui se mesure est mesuré : un élément qui sort de l'écran ou s'y coupe, deux textes l'un sur l'autre, un texte
 * trop petit ou trop pâle, un bouton trop bas pour un doigt, une photo absente, un grand vide. Le goût, lui, se juge en image.
 * Sans navigateur : null, jamais un faux « tout va bien ».
 */
export async function controlerPages(html: string, pages: readonly string[], o: { images?: boolean; /** Les trois par défaut. */ ecrans?: readonly DefautAffiche["ecran"][] } = {}): Promise<{ defauts: DefautAffiche[]; vues: PageAffichee[]; airs: AirMesure[] } | null> {
  const defauts: DefautAffiche[] = [], vues: PageAffichee[] = [], airs: AirMesure[] = [];
  for (const v of [{ key: "téléphone", width: 390, height: 844, maxHeight: 9000 }, { key: "tablette", width: 820, height: 1180, maxHeight: 9000 }, { key: "ordinateur", width: 1280, height: 860, maxHeight: 9000 }] as const) {
    if (o.ecrans && !o.ecrans.includes(v.key)) continue;
    const opened = await open(html, v);
    if (!opened) return null;
    const { browser, page } = opened;
    try {
      // Le code qui part dans le navigateur ne connaît pas l'aide « __name » de l'outil de compilation.
      await page.evaluate("window.__name=(f)=>f");
      await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important}.tn-barre{display:none!important}" });
      for (const cle of pages) {
        await page.evaluate((k) => { const go = (window as unknown as { ctGo?: (key: string) => void }).ctGo; if (go) go(k); scrollTo(0, 0); }, cle);
        await page.waitForTimeout(150);
        await photosChargees(page);
        const vu = await page.evaluate(({ doigt, trou }) => {
          const W = document.documentElement.clientWidth, out: { uid: string; quoi: string }[] = [], parties: { uid: string; haut: number; hauteur: number }[] = [], airs: { uid: string; fond: string | null; fin: boolean; el: HTMLElement; avant: number; apres: number }[] = [];
          const lum = (c: number[]) => { const f = c.map((x) => { const y = x / 255; return y <= 0.03928 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
          const rgba = (s: string) => { const m = s.match(/[\d.]+/g)?.map(Number) ?? []; return /^color\(srgb/.test(s) ? [m[0] * 255, m[1] * 255, m[2] * 255, m[3] ?? 1] : [m[0] ?? 0, m[1] ?? 0, m[2] ?? 0, m[3] ?? 1]; };
          const dit = (e: Element) => `« ${(e.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 46)} »`;
          for (const partie of document.querySelectorAll<HTMLElement>("main.tb-pg:not([hidden]) > .dz[data-ct]")) {
            const uid = partie.dataset.ct!, cadre = partie.getBoundingClientRect();
            if (cadre.height < 8) continue;
            parties.push({ uid, haut: Math.round(cadre.top + scrollY), hauteur: Math.round(cadre.height) });
            const visibles = [...partie.querySelectorAll<HTMLElement>("*")].filter((e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && Number(s.opacity) > 0.05 && !e.closest("details:not([open]) > :not(summary)"); });
            const defile = (e: HTMLElement) => { for (let x = e.parentElement; x && x !== partie.parentElement; x = x.parentElement) if (/(auto|scroll)/.test(getComputedStyle(x).overflowX) && x.scrollWidth > x.clientWidth + 2) return true; return false; };
            const textes = visibles.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 1));
            for (const e of new Set([...textes, ...visibles.filter((x) => x.matches("a,button,input,select,textarea"))])) {
              const r = e.getBoundingClientRect();
              if ((r.right > W + 2 || r.left < -2) && !defile(e)) out.push({ uid, quoi: `${dit(e)} sort de l'écran` });
              const s = getComputedStyle(e);
              if (/(hidden|clip)/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 3 && s.textOverflow !== "ellipsis") out.push({ uid, quoi: `${dit(e)} est coupé dans sa boîte` });
            }
            for (const e of textes) {
              const s = getComputedStyle(e), px = parseFloat(s.fontSize);
              if (px < 12.5) out.push({ uid, quoi: `${dit(e)} est écrit trop petit (${Math.round(px)} px)` });
              // Sur un fond uni seulement : posé sur une photo, le texte se juge en image.
              const r = e.getBoundingClientRect(), dessus = [...partie.querySelectorAll("img")].some((i) => { const q = i.getBoundingClientRect(); return q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; });
              let fond: number[] | null = null;
              for (let x: HTMLElement | null = e; x && !fond; x = x.parentElement) { const st = getComputedStyle(x); if (st.backgroundImage !== "none") break; const c = rgba(st.backgroundColor); if (c[3] > 0.9) fond = c; }
              if (!fond) continue;
              // Posé sur une photo, un texte se juge en image ; ici, seulement ce qui se voit avant qu'elle arrive (réseau lent) : un titre blanc sur un fond clair disparaît.
              const c = rgba(s.color), melee = [0, 1, 2].map((k) => c[k] * c[3] + fond![k] * (1 - c[3])), a = lum(melee), b = lum(fond), contraste = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
              if (dessus) { if (contraste < 1.7) out.push({ uid, quoi: `${dit(e)} disparaît tant que la photo n'est pas arrivée : donne à la partie une couleur de fond (sombre sous un texte clair)` }); }
              else if (contraste < (px >= 24 ? 2.6 : 3.6)) out.push({ uid, quoi: `${dit(e)} se lit mal sur son fond (contraste ${contraste.toFixed(1)})` });
            }
            // Deux textes l'un sur l'autre.
            const boites = textes.filter((e) => !e.querySelector("p,h1,h2,h3,h4,li,a,span")).map((e) => ({ e, r: e.getBoundingClientRect() }));
            for (let i = 0; i < boites.length; i++) for (let j = i + 1; j < boites.length; j++) { const a = boites[i], b = boites[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue; const l = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top); if (l > 6 && h > 6) { out.push({ uid, quoi: `${dit(a.e)} et ${dit(b.e)} se superposent` }); break; } }
            if (doigt) for (const e of visibles.filter((x) => x.matches("a,button"))) { const s = getComputedStyle(e), r = e.getBoundingClientRect(), bouton = rgba(s.backgroundColor)[3] > 0.5 || parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderLeftWidth) > 0; if (bouton && r.height < 40 && (e.textContent ?? "").trim()) out.push({ uid, quoi: `le bouton ${dit(e)} est trop bas pour un doigt (${Math.round(r.height)} px)` }); }
            for (const i of partie.querySelectorAll("img")) if (i.complete && !i.naturalWidth) out.push({ uid, quoi: `une photo ne s'affiche pas (« ${i.alt.slice(0, 40)} »)` });
            // Un bouton sans texte (essai réel du 20 novembre 2026) ; une photo dont le cadre cache une grande part (essai réel Braise : on ne voyait
            // que le bas d'un sachet). Une photo pleine sous un titre se juge en image : sur téléphone, elle est toujours très recadrée.
            for (const e of visibles.filter((x) => x.matches("a,button"))) if (!(e.textContent ?? "").trim() && !e.querySelector("img") && !e.getAttribute("aria-label")) out.push({ uid, quoi: "un bouton ou un lien sans texte" });
            for (const i of partie.querySelectorAll("img")) {
              const r = i.getBoundingClientRect(), c = getComputedStyle(i);
              if (!i.naturalWidth || r.width < 180 || r.height < 120 || c.objectFit !== "cover" || i.closest("[data-dz-liste]") || textes.some((e) => { const q = e.getBoundingClientRect(); return q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; })) continue;
              const a = r.width / r.height, b = i.naturalWidth / i.naturalHeight, garde = Math.round(100 * Math.min(a / b, b / a));
              if (garde < 67) out.push({ uid, quoi: `la photo « ${i.alt.slice(0, 40)} » ne se voit qu'à ${garde} % dans son cadre : rapproche le cadre des proportions du fichier` });
            }
            // Une liste vivante remplit sa ligne, qu'il y ait un, deux ou trois produits ; la photo d'un produit s'y voit presque entière.
            for (const l of partie.querySelectorAll<HTMLElement>("[data-dz-liste]")) {
              const s = getComputedStyle(l), n = [...l.children].filter((x) => x.getBoundingClientRect().width > 1).length, colonnes = s.display === "grid" ? s.gridTemplateColumns.split(" ").filter((x) => parseFloat(x) > 1).length : 0;
              if (n && colonnes > n && !defile(l) && s.gridAutoFlow.indexOf("column") < 0) out.push({ uid, quoi: `la liste laisse un vide au bout de sa ligne : ${n} élément${n > 1 ? "s" : ""} pour ${colonnes} colonnes ; la grille doit se remplir quel que soit leur nombre` });
              for (const i of l.querySelectorAll<HTMLImageElement>("img")) { const r = i.getBoundingClientRect(); if (!i.naturalWidth || r.width < 120 || getComputedStyle(i).objectFit !== "cover") continue; const a = r.width / r.height, b = i.naturalWidth / i.naturalHeight, perdu = 1 - Math.min(a / b, b / a); if (perdu > 0.36) { out.push({ uid, quoi: `les photos de la liste sont coupées de ${Math.round(perdu * 100)} % dans leur cadre` }); break; } }
            }
            // Un grand vide : une longue bande de la partie où rien ne se voit.
            const plein = visibles.filter((e) => e.matches("img,input,textarea,select,button") || textes.includes(e)).map((e) => e.getBoundingClientRect()).map((r) => [r.top, r.bottom]).sort((a, b) => a[0] - b[0]);
            let bas = cadre.top, vide = 0;
            for (const [h, b] of [...plein, [cadre.bottom, cadre.bottom]]) { vide = Math.max(vide, h - bas); bas = Math.max(bas, b); }
            if (vide > (doigt ? 300 : 380)) out.push({ uid, quoi: `un grand vide de ${Math.round(vide)} px` });
            // Sa couleur en haut et en bas (le dernier élément qui va d'un bord à l'autre), et l'espace laissé avant et après ce qui s'y voit.
            const bord = (haut: boolean) => { let c: string | null = null; for (const e of [partie, ...visibles]) { const r = e.getBoundingClientRect(); if (r.left > 2 || r.right < W - 2 || (haut ? r.top > cadre.top + 2 : r.bottom < cadre.bottom - 2)) continue; const st = getComputedStyle(e), k = rgba(st.backgroundColor); if (e.matches("img,video,iframe") || st.backgroundImage !== "none") c = null; else if (k[3] > 0.98) c = k.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, "0")).join(""); } return c; };
            const trait = getComputedStyle(partie), lignes = parseFloat(trait.borderTopWidth) + parseFloat(trait.borderBottomWidth), fond = !lignes && bord(true) === bord(false) ? bord(true) : null;
            const blocs = [...plein, ...visibles.filter((e) => { const st = getComputedStyle(e), k = rgba(st.backgroundColor), r = e.getBoundingClientRect(); return e.matches("hr,video,iframe") || st.backgroundImage !== "none" || ["Top", "Bottom"].some((b) => parseFloat(st.getPropertyValue(`border-${b.toLowerCase()}-width`)) > 0) || (k[3] > 0.5 && r.width < W - 4); }).map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.bottom]; })];
            if (blocs.length) { const apres = cadre.bottom - Math.max(...blocs.map((x) => x[1])); airs.push({ uid, fond, fin: apres >= (doigt ? 36 : 56), el: partie, avant: Math.min(...blocs.map((x) => x[0])) - cadre.top, apres }); }
          }
          // Deux voisines de même couleur : au-delà d'un seul espace, c'est un trou.
          for (let i = 1; i < airs.length; i++) { const a = airs[i - 1], b = airs[i], ecart = Math.round(a.apres + b.avant); if (a.fond && a.fond === b.fond && a.el.nextElementSibling === b.el && ecart > trou) out.push({ uid: b.uid, quoi: `un vide de ${ecart} px la sépare de la partie d'avant, de la même couleur : un seul espace suffit entre les deux` }); }
          return { out, parties, airs: airs.map(({ uid, fond, fin }) => ({ uid, fond, fin })), hauteur: document.documentElement.scrollHeight, deborde: document.documentElement.scrollWidth - W };
        }, { doigt: v.key === "téléphone", trou: v.key === "téléphone" ? 130 : v.key === "tablette" ? 180 : 220 });
        const deja = new Set<string>();
        for (const d of vu.out) { const k = `${d.uid}|${d.quoi}`; if (!deja.has(k)) { deja.add(k); defauts.push({ page: cle, ecran: v.key, uid: d.uid, quoi: d.quoi }); } }
        if (vu.deborde > 1) defauts.push({ page: cle, ecran: v.key, uid: null, quoi: `la page dépasse l'écran de ${vu.deborde} px` });
        airs.push(...vu.airs.map((x) => ({ page: cle, ecran: v.key, ...x })));
        if (o.images && v.key !== "tablette") vues.push({ page: cle, ecran: v.key, parties: vu.parties, image: await page.screenshot({ type: "jpeg", quality: 78, fullPage: true, clip: { x: 0, y: 0, width: v.width, height: Math.min(vu.hauteur, v.maxHeight) } }) });
      }
    } finally { await browser.close().catch(() => {}); }
  }
  return { defauts, vues, airs };
}

/**
 * Le contrôle par l'image (ressemblance.ts, 17 novembre 2026) : l'accueil entier, tel que le visiteur le voit une fois
 * descendu jusqu'en bas (photos chargées, éléments révélés), animations et transitions coupées pour que deux captures du
 * même site soient identiques. Jusqu'à `maxHeight` pixels de haut. Sans Chromium : null (jamais une fausse capture).
 */
export async function shootAccueil(html: string, view: "ordinateur" | "téléphone", maxHeight: number): Promise<{ image: Buffer; masses: Buffer; sections: { uid: string; role: string; top: number; height: number }[] } | null> {
  const v = VIEWS.find((x) => x.key === view)!;
  const opened = await open(html, v);
  if (!opened) return null;
  const { browser, page } = opened;
  try {
    await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}.tn-barre{display:none!important}" });
    await page.evaluate(async (max) => {
      for (let y = 0; y < Math.min(document.documentElement.scrollHeight, max); y += Math.round(innerHeight * 0.7)) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
      scrollTo(0, 0);
      const wait = [...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; }));
      await Promise.race([Promise.all(wait), new Promise((r) => setTimeout(r, 4000))]);
    }, maxHeight);
    await page.waitForTimeout(400);
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    // Les sections de l'accueil telles qu'elles se voient (place et hauteur dans la page), de haut en bas : l'en-tête, les
    // pièces de la page, le pied. Une section dans une autre n'est pas comptée deux fois.
    const sections = await page.evaluate(() => {
      const list = [...document.querySelectorAll<HTMLElement>("[data-ct]")].filter((e) => !e.parentElement?.closest("[data-ct]"));
      return list.map((e) => { const r = e.getBoundingClientRect(); return { uid: e.dataset.ct ?? "", role: e.dataset.ctRole ?? "", top: Math.round(r.top + scrollY), height: Math.round(r.height) }; })
        .filter((x) => x.height > 8).sort((a, b) => a.top - b.top);
    });
    const clip = { x: 0, y: 0, width: v.width, height: Math.min(h, maxHeight) };
    const image = await page.screenshot({ type: "jpeg", quality: 85, fullPage: true, clip });
    // L'image des masses : les mêmes pixels, chaque photo (posée ou en fond) peinte en gris moyen, les textes posés dessus
    // gardés. Le contrôle compare ainsi la place des photos et la disposition, pas ce que les photos montrent.
    await page.evaluate(() => {
      const st = document.createElement("style");
      st.textContent = "img,video,picture,canvas{filter:brightness(0) invert(.5)!important}";
      document.head.appendChild(st);
      for (const e of document.querySelectorAll<HTMLElement>("body *")) {
        const bg = getComputedStyle(e).backgroundImage;
        if (!/url\(/.test(bg)) continue;
        const r = e.getBoundingClientRect();
        if (r.width < 60 || r.height < 60) continue;
        e.style.setProperty("background-image", bg.split(/,(?![^(]*\))/).filter((x) => !/url\(/.test(x)).join(",") || "none", "important");
        e.style.setProperty("background-color", "rgb(128,128,128)", "important");
      }
    });
    await page.waitForTimeout(150);
    const masses = await page.screenshot({ type: "jpeg", quality: 85, fullPage: true, clip });
    return { image, masses, sections: sections.filter((x) => x.top < maxHeight) };
  } finally { await browser.close().catch(() => {}); }
}

/** Ouvre le thème dans un Chromium local ; tout est servi par le Studio lui-même. */
async function open(html: string, v: Vue, scale?: number) {
  const executablePath = chromiumPath();
  if (!executablePath) return null;
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ executablePath, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const context = await browser.newContext({ viewport: { width: v.width, height: v.height }, reducedMotion: "reduce", ...(scale && scale > 1 ? { deviceScaleFactor: scale } : {}) });
    const page = await context.newPage();
    await serve(page, html);
    await page.goto(`${ORIGIN}/`, { waitUntil: "load", timeout: 45_000 });
    return { browser, page };
  } catch (e) { await browser.close().catch(() => {}); throw e; }
}

async function shoot(html: string, v: (typeof VIEWS)[number], pageKey?: string, o: { bottom?: boolean; scale?: number; quality?: number } = {}): Promise<Buffer | null> {
  const opened = await open(html, v, o.scale);
  if (!opened) return null;
  const { browser, page } = opened;
  try {
    // Page précise : ouverte par le même chemin qu'un lien du site.
    if (pageKey) await page.evaluate((k) => { const go = (window as unknown as { ctGo?: (key: string) => void }).ctGo; if (go) go(k); }, pageKey);
    await page.evaluate(async () => {
      for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 6000); y += Math.round(innerHeight * 0.8)) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 50)); }
      scrollTo(0, 0);
    });
    await page.waitForTimeout(600);
    const quality = o.quality ?? (o.scale && o.scale > 1 ? 90 : 72);
    if (o.bottom) { await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(700); return await page.screenshot({ type: "jpeg", quality }); }
    // Capture de la page entière : la barre d'achat appartient à l'écran, pas à la page (elle est montrée par la capture du bas).
    await page.addStyleTag({ content: ".tn-barre{display:none!important}" });
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    return await page.screenshot({ type: "jpeg", quality, fullPage: true, clip: { x: 0, y: 0, width: v.width, height: Math.min(h, o.scale && o.scale > 1 ? 6000 : v.maxHeight) } });
  } finally {
    await browser.close().catch(() => {});
  }
}

/**
 * Une capture découpée en bandes lisibles, de haut en bas (audit du site du 22 novembre 2026, partie 8) : une page
 * entière envoyée d'un bloc est réduite à 170 points de large, où aucun texte ne se lit. Téléphone : 1 200 points par
 * bande ; quatre bandes au plus.
 */
export async function bandesDeLaCapture(data: Buffer, o: { band?: number; max?: number } = {}): Promise<Buffer[]> {
  const band = o.band ?? 1200, max = o.max ?? 4;
  const meta = await sharp(data).metadata().catch(() => null);
  if (!meta?.width || !meta.height || meta.height <= band) return [data];
  const out: Buffer[] = [];
  for (let top = 0; top < meta.height && out.length < max; top += band) {
    const height = Math.min(band, meta.height - top);
    if (height < 120) break;
    const part = await sharp(data).extract({ left: 0, top, width: meta.width, height }).jpeg({ quality: 78 }).toBuffer().catch(() => null);
    if (part) out.push(part);
  }
  return out.length ? out : [data];
}
