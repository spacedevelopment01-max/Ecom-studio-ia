import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

// Les vrais dessins de Clap (moteur/src et exemples/styles) dans un vrai navigateur, sans passer par un rendu : une image se voit en
// quelques millisecondes. Remotion est le vrai, sauf ce qui demande un rendu (le temps, les sons, les vidéos).
export const KIT = path.join(process.cwd(), "fabrique-videos/kit"), MOTEUR = path.join(KIT, "moteur");
const R = createRequire(path.join(process.cwd(), "package.json"));
export const navigateur = (() => {
  try {
    const { chromium } = R("playwright"), f = [chromium.executablePath(), "/opt/pw-browsers/chromium"].find((x: string) => x && fs.existsSync(x) && fs.statSync(x).isFile());
    R.resolve("esbuild"); R.resolve("sharp"); return f && fs.existsSync(path.join(MOTEUR, "node_modules/remotion/dist/esm/index.mjs")) ? { chromium, f } : null;
  } catch { return null; }
})();
const FAUX_REMOTION = `import React from 'react'; import {Internals as Dedans, AbsoluteFill as VraiFond} from ${JSON.stringify(path.join(MOTEUR, "node_modules/remotion/dist/esm/index.mjs"))}; export * from ${JSON.stringify(path.join(MOTEUR, "node_modules/remotion/dist/esm/index.mjs"))};
const Decalage = React.createContext(0), Duree = React.createContext(9000), plein = {position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%', display: 'flex', flexDirection: 'column'};
export const useCurrentFrame = () => (window.__f || 0) - React.useContext(Decalage);
export const useVideoConfig = () => ({fps: 30, width: 1080, height: 1920, durationInFrames: React.useContext(Duree), id: 'Video', defaultProps: {}, props: {}});   // dans une séquence : sa durée à elle, comme le vrai
export const Internals = {...Dedans, useUnsafeVideoConfig: () => { const d = React.useContext(Duree); return d < 9000 ? {fps: 30, width: 1080, height: 1920, durationInFrames: d} : null; }};
export const Sequence = ({from = 0, durationInFrames = 1e9, layout, style, children}) => { const d = React.useContext(Decalage), f = (window.__f || 0) - d - from, duree = Math.min(React.useContext(Duree), durationInFrames);
  if (f < 0 || f >= durationInFrames) return null; const x = React.createElement(Dedans.SequenceContext.Provider, {value: {cumulatedFrom: d, relativeFrom: from, durationInFrames: duree}}, React.createElement(Duree.Provider, {value: duree}, React.createElement(Decalage.Provider, {value: d + from}, children))); return layout === 'none' ? x : React.createElement('div', {style: {...plein, ...style}}, x); };
// le vrai fond plein écran se fait passer pour une séquence de toute la vidéo (il efface la durée du plan) : window.__vraiFond le joue tel quel
export const AbsoluteFill = (p) => { const d = React.useContext(Duree), x = React.createElement(VraiFond, p); return window.__vraiFond && d < 9000 ? React.createElement(Duree.Provider, {value: window.__vraiFond}, x) : x; };
export const Freeze = ({frame, children}) => { const vrai = window.__f || 0; return React.createElement(Decalage.Provider, {value: vrai - frame}, children); };
export const getInputProps = () => ({}); export const Audio = () => null; export const Loop = ({children}) => children; export const staticFile = (f) => '/' + f;
const PRISES = new Map(); let prise = 0; window.__attend = () => PRISES.size; window.__attendus = () => [...PRISES.values()];   // ce que le vrai montage attendrait avant de prendre l'image (des photos, des polices)
export const delayRender = (nom) => { PRISES.set(++prise, String(nom || '?')); return prise; }; export const continueRender = (h) => { PRISES.delete(h); }; export const cancelRender = (e) => { window.__faute = String(e); };
export const Img = ({src, style, ...p}) => React.createElement('img', {src, style, ...Object.fromEntries(Object.entries(p).filter(([k]) => k.startsWith('data-')))});
const film = ({style}) => React.createElement('div', {'data-video': 1, style: {background: '#3a6b8c', ...style}}); export const OffthreadVideo = film, Video = film, Html5Video = film;
export const getRemotionEnvironment = () => ({isRendering: true, isStudio: false, isPlayer: false});`;

/** `code` : du React qui remplit `window` (imports relatifs à moteur/src) ; `courante` : les fichiers de la vidéo en cours ;
 *  `servir` : ce que la page reçoit pour une adresse, avant les vrais fichiers de moteur/public */
export async function ouvrirMoteur(dossier: string, code: string, { courante = {}, servir }: { courante?: Record<string, unknown>; servir?: (u: string) => Buffer | string | null } = {}) {
  const stub = path.join(dossier, "remotion.js"); fs.writeFileSync(stub, FAUX_REMOTION);
  const js = (await R("esbuild").build({
    stdin: { contents: code, resolveDir: path.join(MOTEUR, "src"), loader: "tsx" }, bundle: true, write: false, format: "iife",
    define: { "process.env.NODE_ENV": '"production"' }, logLevel: "silent", nodePaths: [path.join(MOTEUR, "node_modules")],
    alias: { react: path.join(MOTEUR, "node_modules/react"), "react-dom": path.join(MOTEUR, "node_modules/react-dom") },   // un seul React : celui du moteur
    plugins: [{ name: "clap", setup(x: any) {
      x.onResolve({ filter: /^remotion$/ }, (a: any) => a.importer === stub ? undefined : { path: stub });
      // un exemple importe « ../<fichier> » comme s'il était dans src/courante : tout fichier du moteur, même ajouté demain
      x.onResolve({ filter: /^\.\.\/[a-z]/ }, (a: any) => /exemples/.test(a.importer) && ["", ".tsx", ".ts", ".js"].some((e) => fs.existsSync(path.join(MOTEUR, "src", a.path.slice(3) + e))) ? x.resolve("./" + a.path.slice(3), { resolveDir: path.join(MOTEUR, "src"), kind: a.kind }) : undefined);
      x.onResolve({ filter: /courante\// }, (a: any) => ({ path: a.path, namespace: "courante" }));
      x.onResolve({ filter: /^\.\/[a-z-]+\.json$/ }, (a: any) => /exemples/.test(a.importer) ? { path: a.path, namespace: "courante" } : undefined);   // un exemple est écrit comme un plans.tsx de src/courante
      x.onLoad({ filter: /.*/, namespace: "courante" }, (a: any) => {
        const n = path.basename(a.path, ".json"); if (!a.path.endsWith(".json") && typeof courante[n] === "string") return { contents: courante[n], loader: "tsx", resolveDir: path.join(MOTEUR, "src/courante") };   // un fichier donné en toutes lettres (apercu)
        if (n === "plans") return { contents: "export const PLANS = [];", loader: "js" };
        return { contents: JSON.stringify(n in courante ? courante[n] : n === "minutage" ? { mots: [] } : n === "personnage" ? null : {}), loader: "json" };
      });
    } }],
  })).outputFiles[0].text;
  const b = await navigateur!.chromium.launch({ executablePath: navigateur!.f, args: ["--no-sandbox"] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  // une adresse inventée, jamais demandée au réseau : tout vient de moteur/public ou du test
  await p.route("**/*", async (r: any) => {
    const u = decodeURIComponent(new URL(r.request().url()).pathname).slice(1); if (!u) return r.fulfill({ contentType: "text/html", body: "<!doctype html><html><style>*{box-sizing:border-box}</style><body style='margin:0'></body></html>" });
    const x = servir?.(u) ?? null; if (x !== null) return r.fulfill({ body: x });
    const f = path.join(MOTEUR, "public", u); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ body: fs.readFileSync(f), ...(f.endsWith(".svg") ? { contentType: "image/svg+xml" } : {}) }) : r.fulfill({ status: 404, body: "" });
  });
  await p.goto("http://clap.test/"); await p.addScriptTag({ content: js });
  return { b, p, js };
}

/** Ce qui fait une lueur dans l'image affichée (« je vois que tu en mets de partout et ça va pas me plaire ») : un rond clair qui s'éteint, des
 *  rayons, une forme claire et floue, une lumière ajoutée par-dessus. N'en sont pas : une ombre sombre, un reflet net sur une matière, une joue rose,
 *  une photo, ni un décor entier hors de la mise au point derrière un personnage.
 *  Se joue dans la page : `await o.p.evaluate(lueurs)`. */
export const lueurs = () => {
  const L = new Set<string>(), nombres = (c: string) => (c.match(/[\d.]+/g) || []).map(Number), clair = (c: string, o = 1) => { const v = nombres(c); return v.length > 2 && Math.max(v[0], v[1], v[2]) > 90 && (v[3] ?? 1) * o >= 0.08; }, eteint = (c: string, o = 1) => (nombres(c)[3] ?? 1) * o < 0.04;
  const vu = (e: Element) => { for (let p: Element | null = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === "none" || (!p.hasAttribute("data-modele") && +s.opacity < 0.03)) return false; } return true; };
  for (const e of document.querySelectorAll("[data-film] *")) {
    const s = getComputedStyle(e), b = e.getBoundingClientRect(), g = Math.max(b.width, b.height); if (!(g > 1) || e.closest("defs,clipPath,mask")) continue;
    const T: string[] = [], fond = s.backgroundImage, ombres = [s.boxShadow, s.textShadow].join(" ") + [...s.filter.matchAll(/drop-shadow\(((?:[^()]|\([^)]*\))*)\)/g)].map((m) => m[1]).join(" ");
    if (/screen|plus-lighter|color-dodge/.test(s.mixBlendMode)) T.push("lumière ajoutée");
    for (const m of fond.matchAll(/(radial|conic)-gradient\(((?:[^()]|\([^()]*\))*)\)/g)) { const C = m[2].match(/rgba?\([^)]*\)/g) || []; if (m[1] === "radial" && g > 60 && C.length > 1 && clair(C[0]) && eteint(C.at(-1)!)) T.push("rond clair qui s'éteint"); if (m[1] === "conic" && C.length > 5) T.push("rayons"); }
    for (const m of ombres.matchAll(/(rgba?\([^)]*\)) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px/g)) if (clair(m[1], 0.4) && +m[4] >= 10 && Math.hypot(+m[2], +m[3]) < +m[4] / 2) T.push("lueur autour");
    const forme = e instanceof SVGGeometryElement || e instanceof SVGTextElement, peinture = [s.fill, s.stroke];
    if (forme) for (const c of peinture) { const u = /url\("?#([^")]+)/.exec(c), d = u && document.getElementById(u[1]); if (d?.localName === "radialGradient" && g > 120 && !/joue/.test(d.id)) { const P = [...d.querySelectorAll("stop")].map((x) => getComputedStyle(x)); if (P.length > 1 && clair(P[0].stopColor, +P[0].stopOpacity) && eteint(P.at(-1)!.stopColor, +P.at(-1)!.stopOpacity)) T.push("rond clair qui s'éteint"); } }
    let flou = 0; for (let p: Element | null = e; p && !p.hasAttribute("data-film"); p = p.parentElement) { const r = p.getBoundingClientRect(); if (r.width >= 1000 && r.height >= 1700 && p.querySelectorAll("path,rect,circle,ellipse").length > 12) continue; const f = getComputedStyle(p).filter, u = /url\("?#([^")]+)/.exec(f + (p.getAttribute("filter") || "")), d = u && document.getElementById(u[1]); flou = Math.max(flou, +(/blur\(([\d.]+)px/.exec(f)?.[1] || 0), ...(d ? [...d.querySelectorAll("feGaussianBlur")].map((x) => parseFloat(x.getAttribute("stdDeviation") || "0")) : [0])); }
    if (flou >= 7 && g > 60 && (forme ? peinture.some((c) => c !== "none" && clair(c, +s.fillOpacity)) : clair(s.backgroundColor))) T.push("forme claire et floue");
    if (T.length && vu(e)) for (const q of T) L.add(`${q} (${e.localName}, ${Math.round(b.width)} × ${Math.round(b.height)})`);
  }
  return [...L];
};

/** Les mêmes lueurs, peintes cette fois dans un canvas (là où `lueurs` ne voit rien) : une lumière ajoutée, un rond clair qui s'éteint, une
 *  ombre claire tout autour. S'installe avant de monter le style (`await o.p.evaluate(guetter)`), puis se lit dans `window.__lueurs`. */
export const guetter = () => {
  const L: Set<string> = ((window as any).__lueurs = new Set<string>()), C = CanvasRenderingContext2D.prototype as any, essai = document.createElement("canvas").getContext("2d")!;
  const lire = (c: string) => { essai.fillStyle = "#000"; essai.fillStyle = c; const x = essai.fillStyle as string; return x[0] === "#" ? [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)).concat(1) : (x.match(/[\d.]+/g) || []).map(Number); };
  const clair = (c: string) => { const v = lire(c); return Math.max(v[0], v[1], v[2]) > 90 && v[3] >= 0.08; }, ronds = new WeakMap<CanvasGradient, { r: number; T: [number, string][] }>();
  const vrai = C.createRadialGradient; C.createRadialGradient = function (...a: number[]) { const g = vrai.apply(this, a); ronds.set(g, { r: Math.max(a[2], a[5]), T: [] }); return g; };
  const stop = CanvasGradient.prototype.addColorStop; CanvasGradient.prototype.addColorStop = function (o: number, c: string) { ronds.get(this)?.T.push([o, c]); return stop.call(this, o, c); };
  const melange = Object.getOwnPropertyDescriptor(C, "globalCompositeOperation")!; Object.defineProperty(C, "globalCompositeOperation", { ...melange, set(v: string) { if (/^(lighter|screen|plus-lighter|color-dodge)$/.test(v) && this.canvas.dataset?.lumiere !== "rendue") L.add(`lumière ajoutée (${v})`); melange.set!.call(this, v); } });
  for (const n of ["fill", "fillRect", "fillText", "stroke", "drawImage"]) { const f = C[n]; C[n] = function (...a: unknown[]) {
    const s = this as CanvasRenderingContext2D, g = ronds.get(s.fillStyle as CanvasGradient), m = s.getTransform(), e = Math.hypot(m.a, m.b);
    if (g && n.startsWith("fill") && g.T.length > 1 && g.r * e >= 30) { const T = [...g.T].sort((x, y) => x[0] - y[0]); if (clair(T[0][1]) && lire(T[T.length - 1][1])[3] < 0.04) L.add(`rond clair qui s'éteint (${Math.round(g.r * e)} points, ${T[0][1]})`); }
    if (s.shadowBlur >= 8 && clair(s.shadowColor) && Math.hypot(s.shadowOffsetX, s.shadowOffsetY) < s.shadowBlur / 2) L.add(`lueur autour (${s.shadowColor})`);
    return f.apply(this, a);
  }; }
};
