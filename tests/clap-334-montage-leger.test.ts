import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : les nouvelles animations ne doivent pas ralentir le montage chez les clients. Ce qui ne change pas d'une image à l'autre (une photo, une
// lumière, un papier, un grain) est peint UNE fois, sur sa propre couche, puis seulement déplacé. Joué ici dans un vrai navigateur.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-leger-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const sharp = navigateur && createRequire(path.join(process.cwd(), "package.json"))("sharp");

describe.skipIf(!navigateur)("3.34 : un montage léger", () => {
  let o: any; const fautes: string[] = [];
  beforeAll(async () => {
    const photo = await sharp({ create: { width: 700, height: 500, channels: 3, background: "#4a6fa5" } }).jpeg().toBuffer();
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom'; import {Sequence, AbsoluteFill} from 'remotion';
      import {Grain, chargerPolices} from './Film'; import {Trame} from './vie'; import {Media, Fond, Duel, PlanBh, PageDv, Devinette, GrilleIntrus, Differences} from './formats'; import {MOTIF} from './formats/base';
      import {PLANS as peur} from ${JSON.stringify(path.join(KIT, "exemples/styles/peur"))}; import {PLANS as dossier} from ${JSON.stringify(path.join(KIT, "exemples/styles/dossier"))};
      import {PLANS as dessinvie} from ${JSON.stringify(path.join(KIT, "exemples/styles/dessinvie"))}; import {PLANS as miniserie} from ${JSON.stringify(path.join(KIT, "exemples/styles/miniserie"))};
      const EX = {peur, dossier, dessinvie, miniserie}, cadre = (l, h, e) => <div data-cadre="1" style={{position: 'absolute', left: 120, top: 300, width: l, height: h, overflow: 'hidden'}}>{e}</div>;
      const vues = {}; for (const m of ['', 'avant', 'arriere', 'gauche', 'droite', 'fixe', 'marche']) { vues['plein-' + m] = () => <Media src="p.jpg" mouvement={m || undefined} />; vues['petit-' + m] = () => cadre(520, 300, <Media src="p.jpg" mouvement={m || undefined} />); }
      const X = {...vues,
        nuit: () => <AbsoluteFill><Fond palette="nuit" /><Grain /></AbsoluteFill>, papier: () => <AbsoluteFill><Fond palette="creme" /><Grain /></AbsoluteFill>,
        bonhommes: () => <AbsoluteFill><PlanBh>{null}</PlanBh><Grain /></AbsoluteFill>, ardoise: () => <AbsoluteFill><PlanBh fond="ardoise">{null}</PlanBh><Grain /></AbsoluteFill>, page: () => <AbsoluteFill><PageDv>{null}</PageDv><Grain /></AbsoluteFill>,
        fond: () => <Fond />, bruit: () => <AbsoluteFill><svg width={0} height={0}><filter id="essai-bruit"><feTurbulence type="fractalNoise" baseFrequency="0.8" /></filter></svg><div style={{position: 'absolute', inset: 0, filter: 'url(#essai-bruit)'}} /></AbsoluteFill>,
        trame: () => cadre(600, 400, <Trame t={window.__f / 30} pas={[40, 40]} vx={-26} vy={17} style={{background: '#fff'}} />),
        motifs: () => <>{['points', 'lignes', 'grille', 'grain'].map((m) => <div key={m} data-cadre={m} style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>{MOTIF[m]('#fff', window.__f / 30, 0.1)}</div>)}</>,
        duel: () => <Duel gauche={{nom: 'Lion', couleur: '#f2b632', visuel: 'p.jpg'}} droite={{nom: 'Tigre', couleur: '#f47b20', visuel: 'p.jpg'}} criteres={[{t: 1, nom: 'Poids', gauche: 180, droite: 260, unite: 'kg', gagnant: 'droite'}]} />,
        devinette: () => <Devinette emojis={['🦁', '👑']} reponse="Le roi" categorie="Un film" compteA={1} reflexion={3} />, grille: () => <GrilleIntrus motif="🦁" intrus="🐯" colonnes={5} lignes={6} position={[2, 3]} categorie="Un essai" compteA={1} reflexion={3} />,
        scene: () => <Differences decor="prairie" objets={[{e: '🌳', x: 200, y: 300, taille: 120}]} categorie="Un essai" compteA={1} reflexion={3} />};
      let r = null, peint = 0; const vrai = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (...a) { peint++; return vrai.apply(this, a); };
      window.peintures = () => { const n = peint; peint = 0; return n; };   // combien de fois une image a été repeinte sur une toile depuis la dernière question
      const poser = (E, duree) => flushSync(() => r.render(<Sequence from={0} durationInFrames={duree ? duree * 30 : undefined}><E /></Sequence>)), page = () => { if (r) r.unmount(); document.body.innerHTML = '<div id="r" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#000"></div>'; r = createRoot(document.getElementById('r')); };
      window.montrer = (nom, f, duree) => { window.__f = f; page(); poser(X[nom], duree); };
      window.avancer = (nom, f, duree) => { window.__f = f; poser(X[nom], duree); };
      const boite = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; };
      window.couvre = (sel) => { const c = document.querySelector('[data-cadre]'), a = c ? boite(c) : [0, 0, 1080, 1920], b = boite(document.querySelector(sel)); return Math.min(a[0] - b[0], a[1] - b[1], b[2] - a[2], b[3] - a[3]); };
      window.motifs = () => [...document.querySelectorAll('[data-cadre]')].map((c) => Math.min(...[...c.children].map((e) => { const a = boite(c), b = boite(e); return Math.min(a[0] - b[0], a[1] - b[1], b[2] - a[2], b[3] - a[3]); })));
      // le grain qu'on voit : un seul calque à la fois, et sa force mesurée sur ses vrais points (peinte dedans, jamais demandée au navigateur à chaque image)
      window.grain = async () => { for (let i = 0; i < 100 && [...document.querySelectorAll('[data-grain]')].some((g) => !g.dataset.peint); i++) await new Promise((s) => setTimeout(s, 30)); const V = [...document.querySelectorAll('[data-grain]')].filter((g) => getComputedStyle(g).display !== 'none'), g = V[0], p = g.getContext('2d').getImageData(200, 200, 400, 400).data; let a = 0; for (let i = 3; i < p.length; i += 4) a += p[i]; return {vus: V.length, opacite: Number(getComputedStyle(g).opacity), force: a / 160000 / 255, place: boite(g)}; };
      // une couche peinte une fois : d'une image à la suivante, rien n'y change, sauf sa place (transform)
      const propre = (e) => { const c = e.cloneNode(true); c.style.transform = ''; return c.outerHTML; };
      // les grands calques (plus de la moitié de l'écran) et la taille qu'ils ont à l'écran : un grand calque qui grossit se repeint tout entier à chaque image
      // (le décor lui-même, peint une fois sur sa propre couche, respire un peu : mesuré, cela ne coûte rien ; ce qui coûte, c'est de grossir ce qui le contient)
      window.grands = () => [...document.querySelectorAll('#r *')].filter((e) => !(e.tagName === 'CANVAS' && e.style.willChange)).map((e) => e.getBoundingClientRect()).filter((q) => q.width * q.height > 0.5 * 1080 * 1920).map((q) => q.width.toFixed(2) + 'x' + q.height.toFixed(2));
      window.couches = () => [...document.querySelectorAll('#r [style*="will-change"]')].filter((e) => !e.querySelector('[style*="will-change"]')).map(propre);
      // un bruit (feTurbulence) posé sur presque tout l'écran, et recalculé d'une image à l'autre
      const bruits = () => [...document.querySelectorAll('#r *')].flatMap((e) => { const m = /url\\("?#([^")]+)/.exec(getComputedStyle(e).filter || ''), F = m && document.getElementById(m[1]); if (!F || !F.querySelector('feTurbulence')) return [];
        const q = e.getBoundingClientRect(); return q.width * q.height > 0.6 * 1080 * 1920 ? [F.outerHTML + e.tagName + (e.closest('[style*="will-change"]') ? '' : ' pas sur sa couche')] : []; });
      window.exemple = (nom, i, f) => { const [a, b, E] = EX[nom][i], v = () => flushSync(() => r.render(<Sequence from={Math.round(a * 30)}><E /></Sequence>)); page(); window.__f = Math.round(a * 30) + f; v(); const avant = bruits(); window.__f++; v(); const apres = bruits();
        return {n: avant.length, refaits: apres.filter((x) => !avant.includes(x) || x.endsWith('pas sur sa couche')).length}; };
      window.bruits = () => bruits().length; window.nombre = (nom) => EX[nom].length; window.pret = async () => { await chargerPolices(); await document.fonts.ready; };`,
    { servir: (u) => (/p\.jpg$/.test(u) ? photo : null) });
    o.p.on("pageerror", (e: any) => fautes.push(String(e))); await o.p.evaluate(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b.close(); });
  const f = (nom: string, ...a: any[]) => o.p.evaluate(([n, x]: any) => (window as any)[n](...x), [nom, a]) as Promise<any>;

  it("une photo couvre toujours sa place, en plein écran comme dans un petit cadre, du début à la fin de chaque mouvement", async () => {
    for (const place of ["plein", "petit"]) for (const m of ["", "avant", "arriere", "gauche", "droite", "fixe", "marche"]) for (const duree of [2.2, 5, 9]) {
      await f("montrer", `${place}-${m}`, 0, duree);
      for (let t = 0; t < duree; t += 0.4) { await f("avancer", `${place}-${m}`, Math.round(t * 30), duree); expect(await f("couvre", "img"), `${place} « ${m} » ${duree} s, à ${t.toFixed(1)} s`).toBeGreaterThanOrEqual(0); }
    }
  }, 60000);

  it("le grain couvre tout l'écran, change de place à chaque image, et se fait quatre fois plus léger sur un fond clair", async () => {
    const force: Record<string, number> = {};
    for (const fond of ["nuit", "papier", "bonhommes", "ardoise", "page"]) { await f("montrer", fond, 30); const g = await f("grain"); expect([g.vus, g.opacite], fond).toEqual([1, 1]); force[fond] = g.force; }
    expect(force.nuit).toBeGreaterThan(0.006); expect(force.nuit).toBeLessThan(0.05); expect(force.ardoise).toBe(force.nuit);
    for (const clair of ["papier", "bonhommes", "page"]) { expect(force[clair] / force.nuit, clair).toBeGreaterThan(0.12); expect(force[clair] / force.nuit, clair).toBeLessThan(0.36); }
    const places = new Set<string>(); await f("montrer", "nuit", 0);
    for (let i = 0; i < 40; i++) { await f("avancer", "nuit", i); const [x, y, x2, y2] = (await f("grain")).place; expect(x).toBeLessThanOrEqual(0); expect(y).toBeLessThanOrEqual(0); expect(x2).toBeGreaterThanOrEqual(1080); expect(y2).toBeGreaterThanOrEqual(1920); places.add(`${x} ${y}`); }
    expect(places.size, "un grain figé se verrait comme une vitre sale").toBeGreaterThan(36);
  }, 30000);

  it("un motif qui glisse n'a pas de bord : il couvre sa place à tout moment, même après cinq minutes", async () => {
    for (const i of [0, 1, 17, 46, 47, 300, 9000]) { await f("montrer", "trame", i); expect(await f("couvre", "[data-cadre] > div"), `image ${i}`).toBeGreaterThanOrEqual(0); await f("montrer", "motifs", i); for (const m of await f("motifs")) expect(m, `image ${i}`).toBeGreaterThanOrEqual(0); }
  }, 30000);

  it("d'une image à la suivante, une photo, une lumière, une matière ou une moitié de duel ne sont pas repeintes : elles bougent", async () => {
    for (const nom of ["plein-", "petit-marche", "fond", "nuit", "trame", "motifs", "duel"]) {
      // les pièces en 3D se peignent quand leur image est arrivée : on attend qu'elles soient posées, puis on avance d'une image
      await f("montrer", nom, 90, 9); let avant: string[] = await f("couches"); for (let i = 0; i < 60; i++) { await o.p.waitForTimeout(40); const b = await f("couches"); if (i > 4 && b.join() === avant.join()) break; avant = b; } expect(avant.length, nom).toBeGreaterThan(0);
      await f("peintures"); await f("avancer", nom, 91, 9); const apres: string[] = await f("couches"); expect(apres.length, nom).toBe(avant.length); expect(await f("peintures"), `${nom} : aucune pièce en 3D repeinte`).toBe(0);
      apres.forEach((c, i) => expect(c === avant[i], `${nom}, couche ${i} : ${c.slice(0, 160)}`).toBe(true));
    }
  }, 30000);

  it("le carnet de croquis respire avec sa caméra : son bureau et sa feuille sont une seule image peinte d'avance, reposée d'un geste", async () => {
    await f("montrer", "page", 90, 9); for (let i = 0, avant = -1; i < 60; i++) { await o.p.waitForTimeout(40); const n = await f("peintures"); if (i > 4 && n === 0 && avant === 0) break; avant = n; }
    for (const i of [91, 92, 93]) { await f("avancer", "page", i, 9); const n = await f("peintures"); expect(n, `image ${i} : elle bouge`).toBeGreaterThan(0); expect(n, `image ${i} : le carnet et les trois petits signes des coins, rien d'autre`).toBeLessThanOrEqual(4); }
  }, 30000);

  it("aucun bruit de plein écran n'est recalculé à chaque image (peur, dossier, dessin qui prend vie, mini-série)", async () => {
    await f("montrer", "bruit", 24, 9); expect(await f("bruits"), "un bruit de plein écran se remarque bien").toBeGreaterThan(0);
    let vus = 0;
    for (const nom of ["peur", "dossier", "dessinvie", "miniserie"]) for (let i = 0; i < await f("nombre", nom); i++) { const x = await f("exemple", nom, i, 24); vus += x.n; expect(x.refaits, `${nom}, plan ${i + 1}`).toBe(0); }
    expect(vus, "3.34 : leurs papiers, leurs murs et leurs brumes sont peints d'avance : il n'en reste aucun à calculer").toBe(0);
  }, 60000);

  it("pendant qu'on cherche, le décor des jeux ne grossit pas (sinon tout l'écran se repeint : une devinette prenait deux fois plus de temps à monter)", async () => {
    for (const jeu of ["devinette", "grille", "scene"]) {
      await f("montrer", jeu, 36, 8); const debut = await f("grands"); expect(debut.length, jeu).toBeGreaterThan(0);
      for (const image of [50, 70, 88]) {   // (la dernière seconde, le panneau de l’intrus tremble exprès)
        await f("avancer", jeu, image, 8); expect(await f("grands"), `${jeu}, image ${image}`).toEqual(debut); }
    }
  }, 60000);

  it("rien n'a planté", () => expect(fautes).toEqual([]));
});
