import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 (« une nette amélioration visuelle dans tout, pas juste un fond ») : le sujet d'une photo se détache de son décor. Joué avec les vrais outils sur une
// image fabriquée (un disque rouge sur un décor vert), et dans un vrai navigateur pour le montage.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-profondeur-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const py = (code: string) => execFileSync("python3", ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`], { encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }).trim();
const DISQUE = `import numpy as np, json, pathlib
from PIL import Image
import autocollant, profondeur
D = pathlib.Path(${JSON.stringify(D)}); L, H = 900, 1600; Y, X = np.mgrid[0:H, 0:L]; d = np.hypot(X - 450, Y - 900)
photo = np.zeros((H, L, 3), np.uint8); photo[..., 1] = 90 + (Y * 100 // H); photo[d < 250] = (220, 30, 30); (D / 'v' / 'medias').mkdir(parents=True, exist_ok=True); Image.fromarray(photo).save(D / 'v' / 'medias' / 'x.jpg', quality=96)
appels = []
def faux(im, leger=None): appels.append(leger); y, x = np.mgrid[0:im.height, 0:im.width]; k = im.width / L; return np.clip((250 * k - np.hypot(x - 450 * k, y - 900 * k)) / 6 + 0.5, 0, 1).astype(np.float32)
autocollant.masque = faux`;

describe("3.34 : la profondeur des photos (outils/profondeur.py)", () => {
  it("prend les photos des plans, une fois chacune, dans l'ordre ; ni les vidéos, ni une photo floue ou fixe", () => {
    const plans = `<Media src="medias/a.jpg" titre="Un" /> <Media src="medias/b.mp4" duree={4} /> <Media src='medias/c.png' mouvement="avant" /> <Media mouvement="fixe" src="medias/d.jpg" /> <Media src="medias/e.jpg" flou={8} /> <Media src="medias/a.jpg" /> <Tirages images={[{src: 'medias/f.jpg'}]} />`;
    expect(JSON.parse(py(`import json, profondeur; print(json.dumps(profondeur.photos(${JSON.stringify(plans)})))`))).toEqual(["medias/a.jpg", "medias/c.png"]);
  });
  it("sépare le sujet de son décor : plus rien du sujet dans le décor, aucun liseré du décor autour du sujet, sa place exacte ; et ne le refait pas au montage suivant", () => {
    const r = JSON.parse(py(`${DISQUE}
(D / 'v' / 'plans.tsx').write_text('<Media src="medias/x.jpg" />'); P = D / 'public'; (P / 'medias').mkdir(parents=True, exist_ok=True)
import contextlib, io
with contextlib.redirect_stdout(io.StringIO()): a = profondeur.preparer(D / 'v', P); profondeur.preparer(D / 'v', P)
f = np.asarray(Image.open(P / 'medias' / 'x-fond.webp').convert('RGB')).astype(int); s = np.asarray(Image.open(P / 'medias' / 'x-sujet.webp').convert('RGBA')).astype(int); vu = s[..., 3] > 40
print(json.dumps({'fiche': a['medias/x.jpg'], 'rouge': int((f[..., 0] - f[..., 1]).max()), 'vert': int((s[..., 1] - s[..., 0])[vu].max()), 'taille': [s.shape[1], s.shape[0]], 'fond': [f.shape[1], f.shape[0]], 'appels': appels, 'json': json.loads((P / 'profondeur.json').read_text())}))`));
    expect(r.rouge).toBeLessThan(12); expect(r.vert).toBeLessThan(0); expect(r.appels).toEqual([true]);   // le modèle léger, une seule fois pour deux montages
    const [x, y, l, h] = r.fiche.b; expect(x).toBeCloseTo(200 / 900, 1); expect(y).toBeCloseTo(650 / 1600, 1); expect(l).toBeCloseTo(500 / 900, 1); expect(h).toBeCloseTo(500 / 1600, 1);
    expect(r.fiche.m).toHaveLength(27 * 48); expect(r.fiche.m[27 * 27 + 13]).toBe("1"); expect(r.fiche.m[0]).toBe("0"); expect(r.json).toEqual({ "medias/x.jpg": r.fiche });
  }, 60000);
  it("laisse entière une photo dont le sujet ne se détache pas nettement", () => {
    const r = JSON.parse(py(`import numpy as np, json, profondeur as P
Y, X = np.mgrid[0:1600, 0:900]; d = np.hypot(X - 450, Y - 800); z = lambda c: c.astype(np.float32)
print(json.dumps({'bon': P.nettete(z(d < 250)), 'petit': P.nettete(z(d < 60)), 'plein': P.nettete(z(d < 850)), 'flou': P.nettete(np.clip(1 - d / 500, 0, 1).astype(np.float32)), 'miettes': P.nettete(z((X // 90 + Y // 90) % 4 == 0))}))`));
    expect(r.bon).toBeNull(); expect(r.petit).toContain("petit"); expect(r.plein).toContain("toute la photo"); expect(r.flou).toContain("incertain"); expect(r.miettes).toContain("morceaux");
  }, 60000);
  it("un petit ordinateur prend le modèle léger : le grand demande 7 Go de mémoire pour une seule photo", () => {
    expect(JSON.parse(py(`import json, systeme, autocollant\nr = []\nfor g in (4, 8, 12, 16, 32, None):\n    systeme.memoire_go = lambda g=g: g; r.append(autocollant.peu_de_memoire())\nprint(json.dumps(r))`))).toEqual([true, true, true, false, false, true]);
  });
  it("si la découpe échoue ou s'arrête, la vidéo se monte quand même avec ses photos entières, et on ne réessaie pas avant demain", () => {
    const r = JSON.parse(py(`import json, pathlib, subprocess, types, rendu
D = pathlib.Path(${JSON.stringify(D)}) / 'panne'; (D / 'v').mkdir(parents=True); (D / 'p').mkdir(); (D / 'v' / 'plans.tsx').write_text('<Media src="medias/x.jpg" />'); rendu.RACINE = D; n = []
def lance(*a, **k): n.append(1); raise subprocess.TimeoutExpired('x', 600)
rendu.subprocess = types.SimpleNamespace(run=lance); import io, contextlib; s = io.StringIO()
with contextlib.redirect_stdout(s): a = rendu.profondeur(D / 'v', D / 'p'); b = rendu.profondeur(D / 'v', D / 'p')
print(json.dumps([a, b, len(n), s.getvalue()]))`));
    expect(r.slice(0, 3)).toEqual([{}, {}, 1]); expect(r[3]).toContain("photos restent entières");
  });
});

describe.skipIf(!navigateur)("3.34 : la profondeur au montage (formats/media.tsx)", () => {
  let o: any; const fautes: string[] = [], sharp = navigateur && createRequire(path.join(process.cwd(), "package.json"))("sharp");
  // un sujet dont la tête est en haut au milieu, et un autre dont la tête laisse de la place au-dessus
  const carte = (f: (x: number, y: number) => boolean) => Array.from({ length: 48 * 27 }, (_, i) => (f((i % 27 + 0.5) / 27, (Math.floor(i / 27) + 0.5) / 48) ? "1" : "0")).join("");
  const haut = { b: [0.2, 0.08, 0.6, 0.9], m: carte((x, y) => x > 0.2 && x < 0.8 && y > 0.08) }, bas = { b: [0.3, 0.215, 0.4, 0.78], m: carte((x, y) => x > 0.38 && x < 0.62 && y > 0.215) };
  beforeAll(async () => {
    const photo = await sharp({ create: { width: 540, height: 960, channels: 3, background: "#4a6fa5" } }).webp().toBuffer();
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {Sequence} from 'remotion'; import {Media} from './formats'; import {chargerPolices} from './Film';
      const X = {haut: () => <Media src="medias/haut.jpg" titre="110 km/h" sous="la vitesse d'une voiture" />, bas: () => <Media src="medias/bas.jpg" titre="Le grand calme" />, entiere: () => <Media src="medias/autre.jpg" titre="Paris, 1911" />}; let r = null;
      window.montrer = (nom, f) => { window.__f = f; if (!r) { document.body.innerHTML = '<div id="r" style="position:absolute;left:0;top:0;width:1080px;height:1920px"></div>'; r = createRoot(document.getElementById('r')); } const E = X[nom]; flushSync(() => r.render(<Sequence from={0} durationInFrames={90}><E key={nom} /></Sequence>));
        const b = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; }, I = [...document.querySelectorAll('img')].map((e) => ({src: e.getAttribute('src'), b: b(e)})), L = document.querySelector('[data-derriere]'), T = [...document.querySelectorAll('canvas')].map(b).filter((q) => q[2] - q[0] > 30);
        return {I, derriere: !!L, avant: L ? !!(L.compareDocumentPosition(document.querySelector('img[src*="-sujet"]')) & 4) : null, haut: Math.min(...T.map((q) => q[1])), T}; };
      window.pret = async () => { await chargerPolices(); await document.fonts.ready; };`, { courante: { config: { duree: 9, sons: [], style: "reel", sousTitres: "aucun", profondeur: { "medias/haut.jpg": haut, "medias/bas.jpg": bas } } }, servir: (u) => (/\.(jpg|webp)$/.test(u) && !/objets/.test(u) ? photo : null) });
    o.p.on("pageerror", (e: any) => fautes.push(String(e))); await o.p.evaluate(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b.close(); });
  const vue = (nom: string, f: number) => o.p.evaluate(([n, i]: any) => (window as any).montrer(n, i), [nom, f]) as Promise<any>;
  const large = (v: any, q: string) => { const b = v.I.find((i: any) => i.src.includes(q)).b; return b[2] - b[0]; };

  it("le sujet avance plus que son décor, qui couvre toujours l'écran ; une photo sans fiche reste d'un seul morceau", async () => {
    const a = await vue("haut", 0), b = await vue("haut", 80); expect(a.I.map((i: any) => i.src).filter((s: string) => /medias/.test(s))).toEqual([expect.stringContaining("haut-fond.webp"), expect.stringContaining("haut-sujet.webp")]);
    expect(large(b, "-sujet") / large(a, "-sujet")).toBeGreaterThan(1.04 * (large(b, "-fond") / large(a, "-fond")));
    for (const v of [a, b]) { const f = v.I.find((i: any) => i.src.includes("-fond")).b; expect(f[0]).toBeLessThanOrEqual(0); expect(f[1]).toBeLessThanOrEqual(0); expect(f[2]).toBeGreaterThanOrEqual(1080); expect(f[3]).toBeGreaterThanOrEqual(1920); }
    const e = await vue("entiere", 30); expect(e.I.filter((i: any) => /medias/.test(i.src))).toHaveLength(1); expect(fautes).toEqual([]);
  }, 60000);
  it("le titre ne couvre jamais une tête : il descend sous elle, ou passe derrière le sujet qui ne mord que sur le bas des lettres", async () => {
    const a = await vue("haut", 60); expect(a.derriere).toBe(false); expect(a.haut).toBeGreaterThan(0.08 * 1920 + 0.9 * 1920 * 0.38);   // sous le haut du sujet
    const b = await vue("bas", 30); expect(b.derriere).toBe(true); expect(b.avant, "le sujet est peint après le titre").toBe(true); const lettres = b.T.filter((q: number[]) => q[1] < 700); expect(lettres.length).toBeGreaterThan(0);
    const tete = b.I.find((i: any) => i.src.includes("-sujet")).b[1], y1 = Math.min(...lettres.map((q: number[]) => q[1])), y2 = Math.max(...lettres.map((q: number[]) => q[3])); expect(tete).toBeGreaterThan(y1 + 0.4 * (y2 - y1)); expect(tete).toBeLessThan(y2);
  }, 60000);
});
