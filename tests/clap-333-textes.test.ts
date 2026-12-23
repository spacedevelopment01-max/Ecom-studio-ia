import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import ts from "typescript";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Refonte (3.33) : les textes à l'écran. Vu dans les exemples de Clap et dans ses vraies vidéos : des titres coupés au bord, des
// étiquettes sous les sous-titres, « passe-/le » coupé en deux, un « ? » seul à la ligne, des fins de lignes sous les boutons des
// applications. Clap regarde maintenant lui-même ses textes pendant le montage, et la typographie se règle toute seule.
const KIT = path.join(process.cwd(), "fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-textes-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));

/** les fonctions simples d'un fichier du moteur, sans React ni Remotion */
const fonctions = (f: string, noms: string[]) => {
  const js = ts.transpileModule(lire(f), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React } }).outputText;
  const m: any = { exports: {} };
  new Function("module", "exports", "require", js)(m, m.exports, () => ({ default: {}, useLayoutEffect: () => {}, useCurrentFrame: () => 0 }));
  return Object.fromEntries(noms.map((n) => { expect(m.exports[n], n).toBeDefined(); return [n, m.exports[n]]; })) as any;
};
const py = (code: string, args: string[] = []) => {
  const r = spawnSync("python3", ["-c", "import sys, json, pathlib; sys.path.insert(0, 'outils')\n" + code, ...args], { cwd: KIT, encoding: "utf8", timeout: 60000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  return { ...r, json: () => { expect(r.stderr).toBe(""); return JSON.parse(r.stdout.trim().split("\n").pop()!); } };
};
const pillow = (() => { try { execFileSync("python3", ["-c", "import PIL"], { stdio: "ignore" }); return true; } catch { return false; } })();

describe("3.33 : la typographie française se règle toute seule", () => {
  const I = fonctions("moteur/src/insecable.tsx", ["insecable", "motsEntiers", "sansCoupure"]);
  it("un « ? » ou un « ! » ne part jamais seul à la ligne, un nombre garde ses milliers et son unité", () => {
    expect(I.insecable("Tu fais 4 sur 4 ?")).toBe("Tu fais 4 sur 4\u00a0?");
    expect(I.insecable("Il a dit « non » !")).toBe("Il a dit «\u00a0non\u00a0»\u00a0!");
    expect(I.insecable("384 400 km")).toBe("384\u00a0400\u00a0km");
    expect(I.insecable("90 % des gens")).toBe("90\u00a0% des gens");
    // « 3 mille » n'est pas « 3 m » : seule une vraie unité, seule, reste collée au nombre
    expect(I.insecable("3 mille ans, 5 hommes, 12 ans")).toBe("3 mille ans, 5 hommes, 12\u00a0ans");
    expect(I.insecable("déjà\u00a0prêt ici")).toBe("déjà\u00a0prêt ici");
  });
  it("un texte qui arrive mot par mot garde sa ponctuation avec son mot", () => {
    expect(I.motsEntiers("Pourquoi ce trou ?")).toEqual(["Pourquoi", "ce", "trou\u00a0?"]);
    expect(I.motsEntiers("  300 000 km   de fil ! ")).toEqual(["300\u00a0000\u00a0km", "de", "fil\u00a0!"]);
  });
  it("un petit mot à trait d'union reste entier, un long peut toujours se couper", () => {
    expect(I.sansCoupure("Passe-le ici, peut-être")).toBe("Passe-\u2060le ici, peut-\u2060être");
    expect(I.sansCoupure("un sous-marin-extraordinaire")).toBe("un sous-marin-extraordinaire");
    expect(I.sansCoupure(I.sansCoupure("passe-le"))).toBe("passe-\u2060le");   // repassé à chaque image : rien ne s'ajoute
  });
  it("elle passe sur toutes les vidéos et sur tous les aperçus", () => {
    expect(lire("moteur/src/Film.tsx")).toContain("<Insecables />");
    expect(lire("moteur/src/Root.tsx")).toContain("<Insecables />");
  });
});

describe("3.33 : les grands sous-titres tiennent sur une ligne, loin des boutons des applications", () => {
  const G = fonctions("moteur/src/groupes.ts", ["LARGE", "GRAND", "PETITE", "tailleGroupe"]);
  it("la taille normale quand ça tient, juste ce qu'il faut de moins quand ça dépasse, jamais sous la petite taille", () => {
    expect(G.tailleGroupe(600)).toBe(G.GRAND); expect(G.tailleGroupe(G.LARGE)).toBe(G.GRAND);
    for (const l of [840, 900, 1000, 1100]) {
      const t = G.tailleGroupe(l); expect(t).toBeLessThan(G.GRAND); expect(t).toBeGreaterThanOrEqual(G.PETITE);
      expect((l * t) / G.GRAND).toBeLessThanOrEqual(G.LARGE);   // la ligne rétrécie tient vraiment
    }
    expect(G.tailleGroupe(1600)).toBe(G.PETITE);   // trop long même en petit : deux petites lignes
  });
  it("centrée, une ligne ne passe jamais sous les boutons de droite (x > 960)", () => {
    expect((1080 + G.LARGE) / 2).toBeLessThanOrEqual(960);
  });
});

describe("3.33 : ce que le moteur a vu des textes pendant le montage", () => {
  it("un défaut compte s'il dure (une seconde pour un texte au bord), un nombre qui défile est le même texte, dans l'ordre de la vidéo", () => {
    const R = py(`
import rendu as R
d = lambda q, t, **k: dict(q=q, t=t, y=100, **k)
R.VUS.update({
  0: [d('sous-titres', 'Métier raté')], 15: [d('sous-titres', 'Métier raté'), d('bord', 'Titre qui passe', cote='à droite', px=90)],
  30: [d('bord', 'Titre qui passe', cote='à droite', px=90)],
  60: [d('bord', '1 200 km', cote='à droite', px=30)], 75: [d('bord', '3 400 km', cote='à droite', px=80)], 90: [d('bord', '5 000 km', cote='à droite', px=60)],
  120: [d('texte', 'Avant', par='Après')], 135: [d('texte', 'Avant', par='Après')],
  200: [d('dessin', 'Une seule image', par='rect')]})
print(json.dumps(R.textes_a_revoir()))`).json();
    // une entrée rapide (« Titre qui passe », une demi-seconde) et une image seule ne comptent pas
    expect(R.map((x: any) => [x.t, x.de, x.a])).toEqual([["Métier raté", 0, 0.5], ["3 400 km", 2, 3], ["Avant", 4, 4.5]]);
    expect(R[0].quoi).toContain("caché par les sous-titres");
    expect(R[1].quoi).toContain("60 pixels dehors");   // le pire moment du compteur, pas le dernier
    expect(R[2].quoi).toContain("« Après »");
    for (const x of R) expect(x.quoi).not.toMatch(/undefined|None|NaN/);
  });
  it("les lignes du regard sont gardées, tout le reste du journal s'affiche, et un montage raté reste un échec", () => {
    fs.writeFileSync(path.join(D, "faux.py"), `import sys
print('[Tab 1, http://localhost:3000]', file=sys.stderr)
print('[clap-textes] {"f": 15, "d": [{"q": "bord", "t": "Coupé", "cote": "à droite", "px": 60, "y": 10}, {"t": ""}]}', file=sys.stderr)
print('[Tab 2, http://localhost:3000]', file=sys.stderr)
print('Une vraie erreur du dessin', file=sys.stderr)
print('[clap-textes] {abîmé}', file=sys.stderr)
sys.exit(int(sys.argv[1]))
`);
    const r = py(`
import rendu as R, subprocess
f = sys.argv[1]
R.rendre(sys.executable, f, '0')
try: R.rendre(sys.executable, f, '3'); rate = 0
except subprocess.CalledProcessError as x: rate = x.returncode
print(json.dumps({'vus': R.VUS, 'rate': rate}))`, [path.join(D, "faux.py")]);
    const o = JSON.parse(r.stdout.trim());
    expect(o.vus["15"]).toEqual([{ q: "bord", t: "Coupé", cote: "à droite", px: 60, y: 10 }]);
    expect(o.rate).toBe(3);
    expect(r.stderr).toContain("Une vraie erreur du dessin");
    expect(r.stderr).toContain("[Tab 2");           // l'onglet qui a vraiment une erreur reste nommé
    expect(r.stderr).not.toContain("Coupé");        // les lignes du regard ne s'affichent pas
    expect(r.stderr).not.toContain("[Tab 1");       // ni l'onglet qui les annonce
  });
  it.skipIf(!pillow)("le brouillon : une image par seconde sur des planches de 12, sans le son ni la vidéo entière", () => {
    const V = path.join(D, "video"); fs.mkdirSync(V);
    fs.writeFileSync(path.join(V, "controle-7.jpg"), "vieux"); fs.writeFileSync(path.join(V, "brouillon.mp4"), "vieux");
    fs.writeFileSync(path.join(D, "moteur.py"), `import sys, pathlib
from PIL import Image
o = pathlib.Path(sys.argv[4]); o.mkdir(parents=True)
assert '--sequence' in sys.argv and '--every-nth-frame=15' in sys.argv, sys.argv
for k in range(51): Image.new('RGB', (270, 480), (k * 5, 90, 160)).save(o / f'element-{k:02d}.jpeg')
for f in (30, 45): print('[clap-textes] {"f": %d, "d": [{"q": "sous-titres", "t": "La preuve", "y": 1400}]}' % f, file=sys.stderr)
`);
    const r = py(`
import rendu as R
R.brouillon_rapide(pathlib.Path(sys.argv[1]), [sys.executable, sys.argv[2]], [], ['--concurrency=1'], False)`, [V, path.join(D, "moteur.py")]);
    expect(r.stderr).toBe(""); expect(r.status).toBe(0);
    // 51 images d'une demi-seconde = 26 secondes : trois planches, l'ancienne suite et l'ancien brouillon partis
    expect(fs.readdirSync(V).sort()).toEqual(["controle-2.jpg", "controle-3.jpg", "controle.jpg"]);
    expect(r.stdout).toContain("ces 3 planches"); expect(r.stdout).toContain("une image par seconde");
    expect(r.stdout).toContain("de 1 à 1,5 s : « La preuve » est caché par les sous-titres");
  });
  it("le contrôle donne ces textes au relecteur comme un conseil, seulement s'ils parlent de cette vidéo-là", () => {
    const V = path.join(D, "faite"); fs.mkdirSync(V); fs.writeFileSync(path.join(V, "video.mp4"), "12345");
    const essai = (octets: number, textes: any) => {
      fs.writeFileSync(path.join(V, "textes.json"), JSON.stringify({ octets, textes }));
      return py(`
import verifier as C
P = []; d = pathlib.Path(sys.argv[1]); C.verifier_lisible(d / 'video.mp4', d, P); print(json.dumps(P))`, [V]).json();
    };
    const un = [{ de: 4, a: 6, t: "384 400 km", q: "bord", quoi: "sort de l'écran à droite" }];
    const P = essai(5, un);
    expect(P).toHaveLength(1); expect(P[0].gravite).toBe("a_regarder"); expect(P[0].quoi).toContain("« 384 400 km » sort de l'écran à droite"); expect(P[0].moment).toBe("4,0 s");
    expect(essai(6, un)).toEqual([]);                       // une autre vidéo : ces remarques ne valent plus
    expect(essai(5, [null, { t: "" }, "x"])).toEqual([]);   // un fichier abîmé ne fait rien perdre
    expect(essai(5, null)).toEqual([]);
    fs.unlinkSync(path.join(V, "textes.json"));
    expect(py(`
import verifier as C
P = []; d = pathlib.Path(sys.argv[1]); C.verifier_lisible(d / 'video.mp4', d, P); print(json.dumps(P))`, [V]).json()).toEqual([]);
  });
  it("une version remise revient avec ses remarques à elle", () => {
    expect(py("import juge_debut as J; print(json.dumps('textes.json' in J.FICHIERS_VERSION))").json()).toBe(true);
  });
});

// le vrai regard, dans un vrai navigateur : sur l'image elle-même, comme pendant un montage
const R = createRequire(import.meta.url);
const navigateur = (() => {
  try {
    const { chromium } = R("playwright"), f = [chromium.executablePath(), "/opt/pw-browsers/chromium"].find((x: string) => x && fs.existsSync(x) && fs.statSync(x).isFile());
    R.resolve("esbuild"); R.resolve("react-dom"); return f ? { chromium, f } : null;
  } catch { return null; }
})();
describe.skipIf(!navigateur)("3.33 : le regard sur les textes, dans un vrai navigateur", () => {
  let b: any, p: any;
  beforeAll(async () => {
    const racine = path.dirname(R.resolve("react/package.json")), dom = path.dirname(R.resolve("react-dom/package.json"));
    const js = R("esbuild").buildSync({
      stdin: { contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';
        import {regarder} from './regard'; import {Insecables} from './insecable';
        window.montrer = (html) => { document.body.innerHTML = '<div data-film style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#123">' + html + '</div>'; return regarder(document.querySelector('[data-film]')); };
        window.typo = (textes) => { document.body.innerHTML = '<div id="r"></div>'; const r = createRoot(document.getElementById('r')), V = [];
          for (const t of textes) { flushSync(() => r.render(<div data-film><p>{t}</p><Insecables /></div>)); V.push(document.querySelector('p').textContent); } return V; };`,
      resolveDir: path.join(KIT, "moteur/src"), loader: "tsx" },
      bundle: true, write: false, format: "iife", define: { "process.env.NODE_ENV": '"production"' }, logLevel: "silent",
      alias: { react: racine, "react-dom": dom, remotion: (() => { const f = path.join(D, "remotion.js"); fs.writeFileSync(f, "export const useCurrentFrame = () => 0; export const getRemotionEnvironment = () => ({isRendering: true});"); return f; })() },
    }).outputFiles[0].text;
    b = await navigateur!.chromium.launch({ executablePath: navigateur!.f, args: ["--no-sandbox"] });
    p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    await p.setContent("<!doctype html><html><body style='margin:0'></body></html>"); await p.addScriptTag({ content: js });
  }, 60000);
  afterAll(async () => { await b?.close(); });
  const bloc = (x: number, y: number, t: string, s = "") => `<div style="position:absolute;left:${x}px;top:${y}px;font:900 80px sans-serif;color:#fff;white-space:nowrap;${s}">${t}</div>`;
  const voir = (h: string) => p.evaluate((x: string) => (window as any).montrer(x), h);
  it("il voit un texte coupé, caché par les sous-titres, écrit sur un autre ou recouvert en partie", async () => {
    expect((await voir(bloc(700, 400, "Beaucoup trop long"))).map((x: any) => [x.q, x.cote])).toEqual([["bord", "à droite"]]);
    expect((await voir(bloc(200, 1400, "La preuve") + `<div data-sous-titres>${bloc(230, 1410, "et là, plus rien")}</div>`)).map((x: any) => [x.q, x.t])).toEqual([["sous-titres", "La preuve"]]);
    expect((await voir(bloc(200, 600, "Avant") + bloc(230, 620, "Après"))).map((x: any) => x.q)).toEqual(["texte"]);
    expect((await voir(bloc(200, 600, "La réponse") + `<div style="position:absolute;left:200px;top:580px;width:230px;height:140px;background:#e33"></div>`)).map((x: any) => x.q)).toEqual(["dessin"]);
  });
  it("il ne se plaint pas de ce qui est voulu : un texte à sa place, un voile, une carte qui cache tout, un tampon de travers", async () => {
    expect(await voir(bloc(200, 400, "Bien placé"))).toEqual([]);
    expect(await voir(bloc(200, 600, "Sous un voile") + `<div style="position:absolute;inset:0;background:rgba(0,0,0,.35)"></div>`)).toEqual([]);
    expect(await voir(bloc(200, 600, "Caché") + `<div style="position:absolute;left:100px;top:500px;width:800px;height:400px;background:#fff"></div>`)).toEqual([]);
    expect(await voir(bloc(200, 600, "Vrai ou faux") + `<div style="position:absolute;left:250px;top:560px;width:260px;height:160px;background:#fff;transform:rotate(-12deg)"></div>`)).toEqual([]);
    expect(await voir(bloc(200, 600, "Presque parti", "opacity:.4") + bloc(230, 620, "Arrivé"))).toEqual([]);
  });
  it("la scène d'avant s'éteint sous un voile sombre, la suite s'écrit par-dessus : rien à signaler ; sous un voile léger, si", async () => {
    const suite = (a: number) => bloc(200, 600, "Fermé") + `<div style="position:absolute;inset:0;background:rgba(0,0,0,${a})"></div>` + bloc(230, 620, "Aujourd'hui");
    expect(await voir(suite(0.7))).toEqual([]); expect((await voir(suite(0.2))).map((x: any) => x.q)).toEqual(["texte"]);
    const carte = (a: number) => bloc(200, 600, "La réponse") + `<div style="position:absolute;inset:0;background:rgba(0,0,0,${a})"></div><div style="position:absolute;left:200px;top:580px;width:230px;height:140px;background:#e33"></div>`;
    expect(await voir(carte(0.7))).toEqual([]); expect((await voir(carte(0.2))).map((x: any) => x.q)).toEqual(["dessin"]);
  });
  // trouvé en relisant, sur de vrais montages : « PIÈCE À CONVICTION », penchée de 4 degrés avec sa carte, « recouverte par un dessin »
  const carte = (a: number, dedans: string) => `<div style="position:absolute;left:240px;top:600px;width:600px;height:300px;background:#f4e8c8;transform:rotate(${a}deg)"></div><div style="position:absolute;left:240px;top:600px;width:600px;height:300px;transform:rotate(${a}deg)">${dedans}</div>`;
  const svg = (a: number, dedans: string) => `<svg width="1080" height="1920" style="position:absolute;left:0;top:0"><g transform="translate(540 900) rotate(${a})"><rect x="-300" y="-150" width="600" height="300" fill="#f4e8c8"/>${dedans}</g></svg>`;
  const ligne = (y: number, t: string, plus = "") => `<div style="position:absolute;left:40px;top:${y}px;font:900 56px sans-serif;color:#111;white-space:nowrap;${plus}">${t}</div>`, dit = (y: number, t: string) => `<text y="${y}" text-anchor="middle" font-size="56" font-weight="900" font-family="sans-serif" fill="#111">${t}</text>`;
  it("une étiquette penchée avec sa carte n'est pas « recouverte », deux lignes penchées ne sont pas l'une sur l'autre", async () => {
    for (const a of [-12, -8, -5, -4, -2, 0, 3, 4, 6, 9, 14, 30, 90]) {
      expect(await voir(carte(a, ligne(60, "Pièce à conviction") + ligne(125, "Trouvée en 1987"))), `HTML ${a}`).toEqual([]);
      expect(await voir(svg(a, dit(-20, "Pièce à conviction") + dit(45, "Trouvée en 1987"))), `SVG ${a}`).toEqual([]);
    }
  });
  it("un mot barré exprès n'est pas recouvert, que le trait soit droit ou de travers", async () => {
    for (const a of [0, -4, 3]) for (const e of [8, 14]) {
      expect(await voir(bloc(200, 600, "Impossible") + `<div style="position:absolute;left:190px;top:${648 - e / 2}px;width:460px;height:${e}px;background:#e33;transform:rotate(${a}deg)"></div>`), `${a} ${e}`).toEqual([]);
      expect(await voir(bloc(200, 600, "Impossible") + `<svg width="1080" height="1920" style="position:absolute;left:0;top:0"><line x1="190" y1="${650 - 20 * Math.sign(a)}" x2="650" y2="${650 + 20 * Math.sign(a)}" stroke="#e33" stroke-width="${e}"/></svg>`), `SVG ${a} ${e}`).toEqual([]);
    }
  });
  it("un mot barré d'une croix (deux traits) n'est pas recouvert ; un aplat dessiné, avec ou sans contour, si", async () => {
    const croix = (balise: (a: string) => string) => bloc(200, 600, "LAIT") + `<svg width="1080" height="1920" style="position:absolute;left:0;top:0">${balise("190,600 420,700")}${balise("420,600 190,700")}</svg>`;
    expect(await voir(croix((a) => `<path d="M${a.replace(" ", " L")}" stroke="#e33" stroke-width="16"/>`))).toEqual([]);   // sans « fill=none » : le navigateur le croit plein
    expect(await voir(croix((a) => { const [p, q] = a.split(" ").map((v) => v.split(",")); return `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="#e33" stroke-width="18"/>`; }))).toEqual([]);
    for (const c of ['', ' stroke="#111" stroke-width="6"']) expect((await voir(bloc(200, 600, "La réponse") + `<svg width="1080" height="1920" style="position:absolute;left:0;top:0"><path d="M190 580 L430 580 L430 720 L190 720 Z" fill="#e33"${c}/></svg>`)).map((x: any) => x.q)).toEqual(["dessin"]);
  });
  it("un vrai dessin posé sur le texte se voit toujours : le bas des lettres, le milieu, et sur une étiquette penchée", async () => {
    const pose = (x: number, y: number, w: number, h: number, a = 0) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:#e33;transform:rotate(${a}deg)"></div>`;
    for (const c of [pose(150, 645, 700, 120), pose(330, 560, 200, 200), pose(150, 540, 700, 105)]) expect((await voir(bloc(200, 600, "La réponse est là") + c)).map((x: any) => x.q)).toEqual(["dessin"]);
    for (const a of [-8, 6]) expect((await voir(carte(a, ligne(100, "Pièce à conviction")) + `<div style="position:absolute;left:240px;top:600px;width:600px;height:300px;transform:rotate(${a}deg)">${`<div style="position:absolute;left:20px;top:80px;width:240px;height:120px;background:#e33"></div>`}</div>`)).map((x: any) => x.q), String(a)).toEqual(["dessin"]);
    for (const a of [-8, 0, 6]) expect((await voir(carte(a, ligne(100, "Pièce à conviction") + ligne(112, "Trouvée en 1987")))).map((x: any) => x.q), String(a)).toEqual(["texte"]);
  });
  it("la typographie se corrige sur l'image, et de nouveau quand le texte change", async () => {
    expect(await p.evaluate(() => (window as any).typo(["Tu fais 4 sur 4 ?", "Passe-le !", "Passe-le !", "5 000 km"]))).toEqual(["Tu fais 4 sur 4\u00a0?", "Passe-\u2060le\u00a0!", "Passe-\u2060le\u00a0!", "5\u00a0000\u00a0km"]);
  });
});
