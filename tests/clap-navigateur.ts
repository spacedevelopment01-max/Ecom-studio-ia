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
const FAUX_REMOTION = `import React from 'react'; import {Internals as Dedans} from ${JSON.stringify(path.join(MOTEUR, "node_modules/remotion/dist/esm/index.mjs"))}; export * from ${JSON.stringify(path.join(MOTEUR, "node_modules/remotion/dist/esm/index.mjs"))};
const Decalage = React.createContext(0), Duree = React.createContext(9000), plein = {position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%', display: 'flex', flexDirection: 'column'};
export const useCurrentFrame = () => (window.__f || 0) - React.useContext(Decalage);
export const useVideoConfig = () => ({fps: 30, width: 1080, height: 1920, durationInFrames: React.useContext(Duree), id: 'Video', defaultProps: {}, props: {}});   // dans une séquence : sa durée à elle, comme le vrai
export const Internals = {...Dedans, useUnsafeVideoConfig: () => { const d = React.useContext(Duree); return d < 9000 ? {fps: 30, width: 1080, height: 1920, durationInFrames: d} : null; }};
export const Sequence = ({from = 0, durationInFrames = 1e9, layout, style, children}) => { const d = React.useContext(Decalage), f = (window.__f || 0) - d - from, duree = Math.min(React.useContext(Duree), durationInFrames);
  if (f < 0 || f >= durationInFrames) return null; const x = React.createElement(Dedans.SequenceContext.Provider, {value: {cumulatedFrom: d, relativeFrom: from, durationInFrames: duree}}, React.createElement(Duree.Provider, {value: duree}, React.createElement(Decalage.Provider, {value: d + from}, children))); return layout === 'none' ? x : React.createElement('div', {style: {...plein, ...style}}, x); };
export const Freeze = ({frame, children}) => { const vrai = window.__f || 0; return React.createElement(Decalage.Provider, {value: vrai - frame}, children); };
export const getInputProps = () => ({}); export const Audio = () => null; export const Loop = ({children}) => children; export const staticFile = (f) => '/' + f;
export const delayRender = () => 1; export const continueRender = () => {}; export const cancelRender = (e) => { window.__faute = String(e); };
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
        const n = path.basename(a.path, ".json"); if (n === "plans") return { contents: "export const PLANS = [];", loader: "js" };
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
    const f = path.join(MOTEUR, "public", u); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: "" });
  });
  await p.goto("http://clap.test/"); await p.addScriptTag({ content: js });
  return { b, p, js };
}
