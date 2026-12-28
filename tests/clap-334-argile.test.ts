import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : « je veux une nette amélioration visuelle dans tout, pas juste un fond », puis « est-ce que clap sera capable de le faire tout seul ? ».
// Le sculpteur (moteur/src/argile.js) donne du volume à n'importe quel dessin de Clap, et la réserve (pieces-pate, decors-pate) lui donne des lieux
// tout prêts. Rien n'est cherché dans le code : chaque dessin est refait ici dans un vrai navigateur, et ce sont ses points de couleur qu'on regarde.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-argile-"));
afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const RECETTE = fs.readFileSync(path.join(KIT, "recettes/styles/dessin.md"), "utf8"), COMMUNE = fs.readFileSync(path.join(KIT, "recettes/dessin.md"), "utf8");
/** ce que la fiche du style fait écrire à Clap, tel quel */
const MODELES = [...RECETTE.matchAll(/`(<(?:DecorPate|PiecePate|SallePate|ObjetDessin|EauPate) [^`]*>)`/g)].map((m) => m[1]);

describe.skipIf(!navigateur)("3.34 : le sculpteur, dans un vrai navigateur", () => {
  let o: any; const fautes: string[] = [];
  const J = <T = any>(f: (a: any) => any, a?: any): Promise<T> => o.p.evaluate(f, a);
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';
      import {regarder} from './regard'; import {chargerPolices} from './Film'; import {Plan} from './scene'; import {Argile, ObjetDessin} from './pate'; import {modeler, clarteDe} from './argile';
      import {Bloc, DecorPate, DECORS_PATE, EauPate, PiecePate, SallePate, SOL_PATE, ton} from './decors-pate'; import {PIECES_PATE, PIECES_VIVES} from './pieces-pate';
      const boule = <circle cx={200} cy={200} r={90} fill="#d9402f" />, Tout = ({children, ...p}) => <Argile viewBox="0 0 400 400" largeur={400} hauteur={400} marge={0} {...p}>{children}</Argile>;
      const maison = (k) => <><rect x={60} y={120} width={280} height={240} rx={10} fill="#c98a5a" /><path d="M40 130L200 30L360 130Z" fill="#a8483a" /><rect x={160} y={240} width={80} height={120} rx={8} fill={k ? '#3f8a86' : '#4a2f26'} /></>;
      const X = {
        boule: () => <Tout>{boule}</Tout>, posee: () => <Tout><rect width={400} height={400} fill="#e8d6b0" />{boule}</Tout>, approche: () => <Tout><g transform={'translate(200 200) scale(' + (1 + window.__f * 0.002) + ') translate(-200 -200)'}>{maison(0)}</g></Tout>,
        bouge: () => <Tout><g transform={'translate(' + (window.__f - 30) + ' 0)'}><circle cx={200} cy={200} r={60} fill="#3f8ac8" /></g></Tout>,
        refuse: () => <Tout><defs><circle id="rond" r={60} /></defs><use href="#rond" x={200} y={200} fill="#d9402f" /></Tout>,
        page: () => <Tout>{boule}<foreignObject x={0} y={0} width={100} height={40}><div id="reste">un mot</div></foreignObject></Tout>,
        egare: () => <Tout><div>un morceau de page, au mauvais endroit</div><g><span>un autre</span>{boule}</g></Tout>,
        titre: () => <Tout><text x={30} y={230} fontFamily="Lilita" fontSize={110} fill="#ffd23f" stroke="#1d1433" strokeWidth={16} style={{paintOrder: 'stroke'}}>Miel</text></Tout>,
        coupe: () => <Plan debut={0} fin={3} sansEntree cam={() => ({z: 1})}>{() => <><text x={-120} y={900} fontFamily="Lilita" fontSize={90} fill="#fff">Un mot coupé</text><g opacity={0}><text x={-120} y={1200} fontSize={90} fill="#fff">Pas encore là</text></g></>}</Plan>,
        groupe: () => <Tout>{maison(0)}</Tout>, bloc: () => <Tout><g data-bloc="">{maison(0)}</g></Tout>, change: () => <Tout><g data-bloc="">{maison(window.__f >= 10)}</g></Tout>,
        vif: () => <Tout><g data-bloc=""><circle cx={100 + 4 * window.__f} cy={200} r={50} fill="#3f8ac8" /></g></Tout>,
        jour: () => <Tout><rect width={400} height={400} fill="#e8d6b0" /><rect x={150} y={150} width={100} height={100} fill="#ffd27a" /></Tout>,
        nuit: () => <Tout><g data-ton={ton('nuit')}><rect width={400} height={400} fill="#e8d6b0" /><rect x={150} y={150} width={100} height={100} fill="#ffd27a" data-ton="rien" /></g></Tout>,
        ombre: () => <Tout><rect width={400} height={400} fill="#e8d6b0" /><g data-bloc="24"><circle cx={200} cy={190} r={80} fill="#d9402f" /></g></Tout>, sansombre: () => <Tout><rect width={400} height={400} fill="#e8d6b0" /><g data-bloc=""><circle cx={200} cy={190} r={80} fill="#d9402f" /></g></Tout>,
        droite: () => <Tout><g data-bloc="">{boule}</g></Tout>, tournee: () => <Tout><g data-bloc="" transform="rotate(180 200 200)">{boule}</g></Tout>, retournee: () => <Tout><g data-bloc="" transform="translate(400 0) scale(-1 1)">{boule}</g></Tout>, penchee: () => <Tout><g data-bloc="" transform="rotate(-70 200 200)">{boule}</g></Tout>,
        trait: () => <Tout><rect width={400} height={400} fill="#e2b48a" /><path d="M90 200H310" stroke="#8a4a3a" strokeWidth={10} data-argile="creux" /></Tout>,
        feutre: () => <Tout><rect width={400} height={400} fill="#fff6e6" /><path d="M60 200H340" stroke="#1d1d1f" strokeWidth={14} fill="none" data-argile="encre" /></Tout>,
        craie: () => <Tout><rect width={400} height={400} fill="#2f4a3c" /><path d="M60 200H340" stroke="#ffffff" strokeWidth={14} fill="none" data-argile="craie" /></Tout>,
        cordon: () => <Tout><rect width={400} height={400} fill="#fff6e6" /><path d={'M80 ' + (200 + window.__f) + 'Q200 ' + (120 + window.__f) + ' 320 ' + (200 + window.__f)} stroke="#d9402f" strokeWidth={40} fill="none" strokeLinecap="round" data-argile="cordon" /></Tout>,
        amoitie: () => <Tout><rect width={400} height={400} fill="#fff6e6" /><path d="M60 200H340" stroke="#1d1d1f" strokeWidth={14} fill="none" pathLength={1} strokeDasharray={1} strokeDashoffset={0.5} data-argile="encre" /></Tout>,
        droit: () => <Tout><rect width={400} height={400} fill="#fff6e6" /><g data-bloc=""><path d="M200 60V340" stroke="#d9402f" strokeWidth={30} fill="none" /></g></Tout>,
        carte: () => <Tout matiere={window.__q ? 'pate' : 'papier'}><rect x={40} y={80} width={320} height={240} rx={20} fill="#ffffff" /></Tout>,
        ciel: () => <Tout><defs><linearGradient id="ciel" gradientUnits="userSpaceOnUse" x1="0" y1="-1000" x2="0" y2="1000"><stop offset="0" stopColor={window.__f >= 900 ? '#c81e1e' : '#1e50c8'} /><stop offset="1" stopColor="#f0a050" /></linearGradient></defs><g transform={'translate(0 ' + (window.__f % 900) * 4 + ')'}><rect x={-900} y={-2000} width={2200} height={4000} fill="url(#ciel)" /></g></Tout>,
        degrades: () => <Tout><defs><linearGradient id="place" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="400" y2="0"><stop offset="0" stopColor="#1e50c8" /><stop offset="1" stopColor="#f0a050" /></linearGradient></defs><rect x={20} y={40} width={150} height={120} fill="url(#place)" data-argile="plat" /><rect x={230} y={40} width={150} height={120} fill="url(#place)" data-argile="plat" /><circle cx={300} cy={290} r={70} fill="url(#place)" data-argile="plat" /></Tout>,
        objet: () => <Tout><ObjetDessin e="🍅" x={200} y={200} taille={240} /></Tout>, blocobjet: () => <Tout><rect width={400} height={400} fill="#e8d6b0" /><g data-bloc="20"><rect x={60} y={60} width={280} height={280} rx={30} fill="#3f8ac8" /><ObjetDessin e="🫐" x={200} y={200} taille={200} /></g></Tout>, sansobjet: () => <Tout><rect width={400} height={400} fill="#e8d6b0" /><g data-bloc="20"><rect x={60} y={60} width={280} height={280} rx={30} fill="#3f8ac8" /></g></Tout>,
        enseigne: () => <Tout><g data-bloc=""><rect x={10} y={120} width={380} height={160} rx={20} fill="#1d4f8a" /><text x={200} y={235} textAnchor="middle" fontFamily="Tardive, serif" fontSize={110} fill="#ffd23f">Miel</text></g></Tout>,
        penche: () => { const w = (window.__f * Math.PI) / 180, P = [[-450, -150], [450, -150], [450, 150], [-450, 150]].map(([x, y], i) => (i ? 'L' : 'M') + (540 + x * Math.cos(w) - y * Math.sin(w)) + ' ' + (450 + x * Math.sin(w) + y * Math.cos(w))).join(''); return <Argile viewBox="0 0 1080 900" largeur={1080} hauteur={900}><path d={P + 'Z'} fill="#e8b06a" /></Argile>; },
        recette: () => <Plan debut={0} fin={3} sansEntree cam={() => ({z: 1})}>{(t) => [${MODELES.map((m) => `<>${m}</>`).join(", ")}][window.__q]}</Plan>,
        eau: () => <Argile viewBox="0 0 1080 1920" largeur={1080} hauteur={1920} fixe><rect x={-400} y={-400} width={1900} height={2700} fill="#ff2020" data-argile="plat" /><EauPate y={900} bas={window.__q ? 1300 : undefined} calme={window.__q === 1} autour={[[540, 300]]} /></Argile>,
        passage: () => <Plan debut={0} fin={3} cam={() => ({z: 1})}>{() => <><DecorPate nom="salon" t={0} heure="soir" /><PiecePate nom="chaise" x={540} y={SOL_PATE} t={0} /></>}</Plan>,
      };
      for (const m of ['pate', 'papier', 'vinyle']) X['m-' + m] = () => <Tout matiere={m}>{boule}</Tout>;
      let r = null; const neuf = () => { if (r) r.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden"></div>'; r = createRoot(document.getElementById('r')); };
      window.montrer = async (nom, f = 0, suite = false) => { window.__f = f; if (!suite) neuf(); const E = X[nom]; flushSync(() => r.render(<E k={f} />)); await new Promise((q) => setTimeout(q, 30)); };
      const lire = () => { const c = [...document.querySelectorAll('canvas')].find((x) => x.style.display !== 'none'); if (!c) return null; const g = c.getContext('2d'); return {c, d: g.getImageData(0, 0, c.width, c.height).data}; };
      const point = (L, x, y, n = 3) => { let R = [0, 0, 0, 0], k = 0; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const p = ((y + j) * L.c.width + x + i) * 4; for (let q = 0; q < 4; q++) R[q] += L.d[p + q]; k++; } return R.map((v) => Math.round(v / k)); };
      window.points = (P) => { const L = lire(); return L && P.map(([x, y, n]) => point(L, x, y, n)); };
      window.image = () => { const L = lire(); return L && Array.from({length: 40 * 40}, (_, i) => point(L, 5 + (i % 40) * 10, 5 + Math.floor(i / 40) * 10, 2)); };
      window.boite = (rouge = 0) => { const L = lire(); let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let i = 3, n = 0; i < L.d.length; i += 4, n++) if (L.d[i] > 200) { const x = n % L.c.width, y = Math.floor(n / L.c.width); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1, y1]; };
      window.etat = () => { const s = document.querySelector('svg[data-modele]'), c = document.querySelector('canvas'); return {dessin: s.style.opacity, toile: c.style.display, tri: s.hasAttribute('data-tri'), boule: s.querySelector('circle,rect') ? getComputedStyle(s.querySelector('circle,rect')).opacity : '', reste: document.getElementById('reste') ? getComputedStyle(document.getElementById('reste')).opacity : ''}; };
      window.regard = () => regarder(document.querySelector('[data-film]')); window.pret = async () => { await chargerPolices(); await document.fonts.ready; };
      /** un dessin de la réserve en petit (270 × 480) : la part couverte, ce que montrent les bords, ses couleurs, et le balisage */
      window.petit = (nom, heure, piece) => { neuf(); flushSync(() => r.render(<svg id="s" viewBox="0 0 1080 1920" width={1080} height={1920} style={{overflow: 'visible'}}>{piece ? <PiecePate nom={nom} x={540} y={1300} t={1.3} etat={heure} /> : <DecorPate nom={nom} t={1.3} heure={heure} />}</svg>));
        const s = document.getElementById('s'), c = document.createElement('canvas'); c.width = 270; c.height = 480; const ok = modeler(s, c, {res: 0.25, gros: 96}), d = c.getContext('2d').getImageData(0, 0, 270, 480).data; let plein = 0; const trous = []; const C = new Set(); let clair = 0;
        for (let n = 0; n < 270 * 480; n++) { const a = d[n * 4 + 3]; if (a > 250) { plein++; clair += (d[n * 4] * 0.3 + d[n * 4 + 1] * 0.59 + d[n * 4 + 2] * 0.11) / 255; } else if (!piece && trous.length < 4) trous.push([n % 270, Math.floor(n / 270)]); if (n % 37 === 0) C.add((d[n * 4] >> 4) * 256 + (d[n * 4 + 1] >> 4) * 16 + (d[n * 4 + 2] >> 4)); }
        return {ok, plein: plein / (270 * 480), trous, couleurs: C.size, clair: clair / Math.max(1, plein), faux: /NaN|undefined|Infinity/.test(s.innerHTML), taille: s.innerHTML.length}; };
      window.noms = () => ({decors: Object.keys(DECORS_PATE), pieces: Object.keys(PIECES_PATE)});
      /** les pièces dont le dessin change avec le temps, et celles qui se modèlent d'un seul bloc */
      window.vives = () => { const L = {bougent: [], blocs: [], dedans: []}; for (const nom of Object.keys(PIECES_PATE)) for (const etat of ['jour', 'allume']) { const V = [0, 0.37, 1.9].map((t) => { neuf(); flushSync(() => r.render(<svg id="s"><PiecePate nom={nom} t={t} etat={etat} /></svg>)); return document.getElementById('s').innerHTML; }); if (new Set(V).size > 1 && !L.bougent.includes(nom)) L.bougent.push(nom); if (etat === 'jour') { if (document.querySelector('#s > g').hasAttribute('data-bloc')) L.blocs.push(nom); neuf(); flushSync(() => r.render(<svg id="s"><Bloc><PiecePate nom={nom} /></Bloc></svg>)); if (document.querySelectorAll('#s [data-bloc]').length !== 1) L.dedans.push(nom); } } return {...L, dites: [...PIECES_VIVES]}; };
      /** ce qui est posé sur la toile affichée pendant une image */
      window.poses = async (nom, f) => { const P = CanvasRenderingContext2D.prototype, V = {}; let n = 0; for (const k of ['drawImage', 'fill', 'fillRect']) { V[k] = P[k]; P[k] = function (...a) { if (this.canvas.isConnected) n++; return V[k].apply(this, a); }; } await window.montrer(nom, f, true); for (const k of Object.keys(V)) P[k] = V[k]; return n; };
      window.arrive = async () => { const f = await new FontFace('Tardive', 'url(/Lilita.woff2)').load(); document.fonts.add(f); };
      /** le bas d'un grand rectangle penché de a degrés : de combien sa clarté saute le long du bord, à 2, 4 et 7 points de lui (0 = parfaitement régulier) */
      window.bordure = (a) => { const L = lire(), W = L.c.width, w = (a * Math.PI) / 180, lu = (x, y) => { const o = (Math.round(y) * W + Math.round(x)) * 4; return (L.d[o] * 0.3 + L.d[o + 1] * 0.59 + L.d[o + 2] * 0.11) / 255; }; let pire = 0; for (const e of [2, 4, 7]) { const V = []; for (let x = -360; x < 360; x++) V.push(lu(540 + x * Math.cos(w) - (150 - e) * Math.sin(w), 450 + x * Math.sin(w) + (150 - e) * Math.cos(w))); const m = V.map((v, i) => { const Q = V.slice(Math.max(0, i - 30), i + 31); return Q.reduce((a, b) => a + b, 0) / Q.length; }); pire = Math.max(pire, Math.sqrt(V.reduce((a, v, i) => a + (v - m[i]) ** 2, 0) / V.length)); } return pire; };
      window.compter = () => { const P = CanvasRenderingContext2D.prototype, f = P.getImageData; window.__calculs = 0; if (!P.__vrai) { P.__vrai = f; P.getImageData = function (...a) { window.__calculs++; return f.apply(this, a); }; } };`);
    o.p.on("pageerror", (e: any) => fautes.push(String(e))); await J(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b.close(); });
  const montrer = (nom: string, f = 0, suite = false) => J(([a, b, c]) => (window as any).montrer(a, b, c), [nom, f, suite]);
  const points = (P: number[][]) => J<number[][]>((x) => (window as any).points(x), P), clarte = (p: number[]) => (p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11) / 255;
  const ecart = (a: number[][], b: number[][]) => a.reduce((s, p, i) => s + Math.abs(p[0] - b[i][0]) + Math.abs(p[1] - b[i][1]) + Math.abs(p[2] - b[i][2]) + Math.abs(p[3] - b[i][3]), 0) / (a.length * 4);

  it("une forme plate devient un volume : éclairée en haut à gauche, dans l'ombre en bas à droite, sa couleur au milieu, son ombre posée dessous", async () => {
    await montrer("boule"); const [haut, milieu, bas, vide] = await points([[142, 142], [200, 205], [254, 258], [20, 20]]);
    expect(clarte(haut)).toBeGreaterThan(clarte(milieu) + 0.03); expect(clarte(bas)).toBeLessThan(clarte(milieu) - 0.08);
    expect(Math.abs(milieu[0] - 0xd9) + Math.abs(milieu[1] - 0x40) + Math.abs(milieu[2] - 0x2f), "la couleur demandée se reconnaît").toBeLessThan(75);
    expect(vide[3], "rien autour").toBe(0); expect(await J(() => (window as any).etat())).toMatchObject({ dessin: "0", toile: "block" });
    await montrer("posee"); const [ombre, mur] = await points([[272, 282], [40, 40]]); expect(clarte(ombre), "son ombre sur ce qui est derrière").toBeLessThan(clarte(mur) - 0.03); expect(clarte(ombre), "douce, jamais noire").toBeGreaterThan(0.35);
  });
  it("ce qui bouge dans le dessin bouge d'autant dans la pâte", async () => {
    await montrer("bouge", 0); const a = await J(() => (window as any).boite()); await montrer("bouge", 60, true); const b = await J(() => (window as any).boite());
    expect(b[0] - a[0]).toBeGreaterThanOrEqual(59); expect(b[0] - a[0]).toBeLessThanOrEqual(61); expect(Math.abs(b[1] - a[1])).toBeLessThanOrEqual(1); expect(Math.abs(a[2] - a[0] - 120)).toBeLessThan(6);
  });
  it("un dessin que le sculpteur ne sait pas lire s'affiche tel quel : jamais un trou ; un morceau de page posé dedans reste visible", async () => {
    await montrer("refuse"); expect(await J(() => (window as any).etat())).toMatchObject({ dessin: "1", toile: "none" });
    await montrer("page"); const e = await J(() => (window as any).etat()); expect(e).toMatchObject({ dessin: "1", toile: "block", tri: true, boule: "0", reste: "1" });
    // un morceau de page glissé par erreur dans un dessin ne s'affiche pas (comme avant), et n'arrête pas le montage
    await montrer("egare"); expect((await J(() => (window as any).etat())).toile).toBe("block"); expect((await J(() => (window as any).points([[200, 200]])))[0][0]).toBeGreaterThan(150);
  });
  it("les lettres prennent du volume et restent lisibles : claires en haut, plus sombres en bas, cernées de sombre", async () => {
    await montrer("titre"); const I: number[][] = await J(() => (window as any).image()), pleins = I.filter((p) => p[3] > 240), jaunes = pleins.filter((p) => p[0] > 150 && p[1] > 100 && p[2] < 130), sombres = pleins.filter((p) => clarte(p) < 0.3);
    expect(jaunes.length).toBeGreaterThan(40); expect(sombres.length).toBeGreaterThan(20); const C = jaunes.map(clarte); expect(Math.max(...C) - Math.min(...C), "du relief, pas un aplat").toBeGreaterThan(0.15); expect(Math.max(...C)).toBeGreaterThan(0.75);
  });
  it("les textes d'un dessin modelé restent relus : un mot coupé est signalé, un mot pas encore là ne l'est pas", async () => {
    await montrer("coupe", 45); const L: any[] = await J(() => (window as any).regard()); expect(L.some((x) => /mot coup/.test(x.t)), JSON.stringify(L)).toBe(true); expect(L.some((x) => /Pas encore/.test(x.t))).toBe(false);
  });
  it("un décor qui ne bouge pas (`data-bloc`) est sculpté une fois, donne la même image, et suit tout de suite s'il change", async () => {
    await montrer("groupe"); const a = await J(() => (window as any).image()); await montrer("bloc"); const b = await J(() => (window as any).image()); expect(ecart(a, b)).toBeLessThan(5);
    await montrer("change", 0); const p0 = (await points([[200, 300]]))[0]; await montrer("change", 12, true); const p1 = (await points([[200, 300]]))[0]; expect(p0[0], "porte brune").toBeGreaterThan(p0[2]); expect(p1[1], "porte verte, dès cette image").toBeGreaterThan(p1[0] + 30);
    for (let f = 0; f < 8; f++) { await montrer("vif", f, f > 0); const q = await J(() => (window as any).boite()); expect(Math.abs(q[0] - (50 + 4 * f)), `image ${f}`).toBeLessThan(4); }
  });
  it("un bloc qui porte un mot se refait quand sa police arrive ; un bloc qui porte un objet se refait quand l'objet arrive", async () => {
    await montrer("enseigne"); const a = await J(() => (window as any).image()); await J(() => (window as any).arrive()); await montrer("enseigne", 1, true); const b = await J(() => (window as any).image()); expect(ecart(a, b), "le mot est resté dans la police de secours").toBeGreaterThan(4);
    await montrer("sansobjet"); const [sans] = await points([[200, 215, 6]]); await montrer("blocobjet"); await J(() => new Promise((q) => setTimeout(q, 250))); await montrer("blocobjet", 1, true); const [avec] = await points([[200, 215, 6]]); expect(Math.abs(sans[0] - avec[0]) + Math.abs(sans[1] - avec[1]) + Math.abs(sans[2] - avec[2]), `${sans} / ${avec}`).toBeGreaterThan(60);
  });
  it("le bord d'une grande forme penchée est régulier : ni tirets sombres, ni dents", async () => {
    const V: Record<string, number> = {}; for (const a of [1, 5, 11, 24]) { await montrer("penche", a); V[a] = Math.round(1000 * (await J((x) => (window as any).bordure(x), a))); } if (process.env.MESURE) fs.writeFileSync(process.env.MESURE, JSON.stringify(V));
    for (const [a, max] of [[1, 30], [5, 45], [11, 26], [24, 20]]) expect(V[a], `penchée de ${a} degrés : ${JSON.stringify(V)}`).toBeLessThan(max);
  });
  it("un groupe posé devant autre chose (`data-bloc` avec une épaisseur) lui fait de l'ombre ; sans épaisseur, non", async () => {
    await montrer("ombre"); const [a, loin] = await points([[212, 280], [40, 40]]); await montrer("sansombre"); const [b] = await points([[212, 280]]);
    expect(clarte(a)).toBeLessThan(clarte(b) - 0.06); expect(clarte(a), "douce").toBeGreaterThan(0.3); expect(Math.abs(clarte(b) - clarte(loin))).toBeLessThan(0.04);
  });
  it("la lumière vient toujours d'en haut à gauche, même sur une main levée, tournée ou retournée", async () => {
    for (const v of ["droite", "tournee", "retournee", "penchee"]) { await montrer(v); const [haut, bas] = await points([[146, 146], [252, 254]]); expect(clarte(haut), v).toBeGreaterThan(clarte(bas) + 0.1); }
  });
  it("un trait gravé (`creux`) : sombre dans le trait, un filet de lumière sur son bord du bas", async () => {
    await montrer("trait"); const [trait, sous, plat] = await points([[200, 200, 2], [200, 207, 0], [200, 120, 3]]); expect(clarte(trait)).toBeLessThan(clarte(plat) - 0.15); expect(clarte(sous)).toBeGreaterThan(clarte(plat));
  });
  it("un trait de feutre est plat et plein, un trait de craie laisse voir l'ardoise ; à moitié tracé, il s'arrête au milieu", async () => {
    await montrer("feutre"); const [f, papier] = await points([[200, 200, 4], [200, 320, 4]]); expect(clarte(f), "l'encre est sombre").toBeLessThan(0.3); expect(clarte(papier)).toBeGreaterThan(0.85);
    const plat = await points([[200, 196, 1], [200, 204, 1]]); expect(Math.abs(clarte(plat[0]) - clarte(plat[1])), "aucun volume : ni bord clair, ni bord sombre").toBeLessThan(0.08);
    await montrer("craie"); const L = await points(Array.from({ length: 60 }, (_, i) => [80 + i * 4, 200, 0])), C = L.map(clarte); expect(Math.max(...C), "des grains bien blancs").toBeGreaterThan(0.8); expect(Math.min(...C), "et des trous où l'ardoise se voit").toBeLessThan(0.55); expect(C.reduce((a, b) => a + b) / C.length).toBeGreaterThan(0.55);
    await montrer("amoitie"); const [avant, apres] = await points([[150, 200, 3], [270, 200, 3]]); expect(clarte(avant)).toBeLessThan(0.35); expect(clarte(apres), "la seconde moitié n'est pas encore là").toBeGreaterThan(0.85);
  });
  it("un bras qui bouge (`cordon`) reste un tube : clair en haut, sombre en bas, sans une bande, et il suit son mouvement", async () => {
    await montrer("cordon"); const V = (await points(Array.from({ length: 33 }, (_, i) => [200, 144 + i, 0]))).map(clarte), haut = V.indexOf(Math.max(...V)), bas = V.at(-1)!;
    expect(haut, "la lumière est sur le dessus").toBeLessThan(18); expect(Math.max(...V) - bas, "l'ombre est dessous").toBeGreaterThan(0.12); for (let i = V.indexOf(Math.max(...V)) + 7; i < V.length; i++) expect(Math.abs(V[i] - V[i - 1]), `sous le reflet, d'un point à l'autre, à ${i}`).toBeLessThan(0.09);
    const [ici] = await points([[200, 160, 2]]); await montrer("cordon", 60, true); const [la, vide] = await points([[200, 220, 2], [200, 160, 2]]); expect(Math.abs(clarte(la) - clarte(ici))).toBeLessThan(0.06); expect(clarte(vide), "il n'est plus à son ancienne place").toBeGreaterThan(0.85);
  });
  it("un trait tout droit, seul dans son groupe, se voit ; une carte en papier est vraiment blanche, plus que la même en pâte", async () => {
    await montrer("droit"); const [t] = await points([[200, 200, 3]]); expect(t[0]).toBeGreaterThan(t[2] + 80);
    await J(() => { (window as any).__q = 0; }); await montrer("carte"); const [papier] = await points([[200, 200, 20]]); await J(() => { (window as any).__q = 1; }); await montrer("carte"); const [pate] = await points([[200, 200, 20]]); await J(() => { (window as any).__q = 0; });
    expect(clarte(papier)).toBeGreaterThan(0.95); expect(clarte(papier)).toBeGreaterThan(clarte(pate) + 0.01);
  });
  it("un ciel est peint une fois puis posé : la bonne couleur partout où va la caméra, et tout de suite quand il change", async () => {
    const vrai = (f: number, y: number, c: number[]) => { const k = Math.min(1, Math.max(0, (y - (f % 900) * 4 + 1000) / 2000)); return [0, 1, 2].map((i) => c[i] + ([0xf0, 0xa0, 0x50][i] - c[i]) * k); };
    for (const [f, suite] of [[0, false], [3, true], [40, true], [140, true], [905, true]] as [number, boolean][]) { await montrer("ciel", f, suite); for (const [x, y] of [[20, 20], [200, 200], [380, 380]]) { const p = (await points([[x, y, 6]]))[0], q = vrai(f, y, f >= 900 ? [0xc8, 0x1e, 0x1e] : [0x1e, 0x50, 0xc8]); expect(p[3]).toBe(255); expect(Math.max(...[0, 1, 2].map((i) => Math.abs(p[i] - q[i]))), `image ${f}, point ${x} ${y} : ${p} / ${q.map(Math.round)}`).toBeLessThan(16); } }
  });
  it("un dégradé donné en coordonnées du dessin tombe au bon endroit, quelle que soit la place de la forme", async () => {
    await montrer("degrades"); for (const [x, y] of [[40, 100], [150, 100], [250, 100], [360, 100], [260, 290], [340, 290]]) { const p = (await points([[x, y, 3]]))[0], q = [0, 1, 2].map((i) => [0x1e, 0x50, 0xc8][i] + ([0xf0, 0xa0, 0x50][i] - [0x1e, 0x50, 0xc8][i]) * (x / 400)); expect(Math.max(...[0, 1, 2].map((i) => Math.abs(p[i] - q[i]))), `${x} ${y} : ${p} / ${q.map(Math.round)}`).toBeLessThan(26); }
  });
  it("un dessin qui n'a pas changé n'est pas repeint", async () => {
    await montrer("groupe", 0); await montrer("groupe", 1, true); expect(await J(() => (window as any).poses("groupe", 2))).toBe(0); await montrer("bouge", 0); expect(await J(() => (window as any).poses("bouge", 1))).toBeGreaterThan(0);
  });
  it("la réserve se monte vite : une pièce qui ne bouge pas se modèle d'un bloc, une pièce vive partie par partie, et dans un décor déjà modelé rien n'est modelé deux fois", async () => {
    const V = await J(() => (window as any).vives()); expect([...V.bougent].sort(), "les pièces dites vives sont celles qui bougent").toEqual([...V.dites].sort()); const { pieces } = await J(() => (window as any).noms()); expect([...V.blocs, ...V.dites].sort()).toEqual([...pieces].sort()); expect(V.dedans).toEqual([]);
  }, 60000);
  it("la nuit assombrit tout sauf ce qui est allumé", async () => {
    await montrer("jour"); const [mj, fj] = await points([[60, 330], [200, 200]]); await montrer("nuit"); const [mn, fn] = await points([[60, 330], [200, 200]]);
    expect(clarte(mn)).toBeLessThan(clarte(mj) * 0.65); expect(mn[2], "une nuit bleue").toBeGreaterThan(mn[0]); expect(Math.abs(clarte(fn) - clarte(fj)), "la fenêtre allumée garde sa clarté").toBeLessThan(0.06);
  });
  it("les trois matières se voient, sans changer la forme ni la couleur", async () => {
    const V: Record<string, number[][]> = {}, B: number[][] = []; for (const m of ["pate", "papier", "vinyle"]) { await montrer("m-" + m); V[m] = await J(() => (window as any).image()); B.push(await J(() => (window as any).boite())); const c = V[m][20 * 40 + 20]; expect(c[0], m).toBeGreaterThan(c[1] + 60); }
    const N = Object.keys(V); for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) expect(ecart(V[N[i]], V[N[j]]), `${N[i]} et ${N[j]}`).toBeGreaterThan(0.7);
    for (const b of B) for (let k = 0; k < 4; k++) expect(Math.abs(b[k] - B[0][k])).toBeLessThan(12);
  });
  it("un objet 3D de la réserve se pose dans un dessin", async () => {
    await montrer("objet"); for (let i = 0; i < 40 && !(await J(() => (window as any).image())).some((p: number[]) => p[3] > 200); i++) await o.p.waitForTimeout(50);
    const c = (await points([[200, 215]]))[0]; expect(c[3]).toBe(255); expect(c[0], "une tomate rouge").toBeGreaterThan(c[1] + 60);
  });
  it("chaque lieu de la réserve remplit l'écran, à toute heure, sans un trou ; la nuit y est plus sombre que le jour", async () => {
    const { decors } = await J(() => (window as any).noms()); expect(decors.length).toBeGreaterThanOrEqual(38); const V: string[] = [];
    for (const d of decors) {
      const E: any = {}; for (const h of ["jour", "nuit", "neige"]) { const e = (E[h] = await J(([a, b]) => (window as any).petit(a, b), [d, h])); if (!e.ok || e.faux || e.trous.length || e.couleurs < 18) V.push(`${d} ${h} : ${JSON.stringify(e)}`); }
      if (!(E.nuit.clair < E.jour.clair + 0.01)) V.push(`${d} : la nuit est aussi claire que le jour (${E.nuit.clair} / ${E.jour.clair})`);
    }
    expect(V).toEqual([]);
  }, 180000);
  it("chaque pièce de la réserve dessine quelque chose, dans chacun de ses états ; un nom inventé ne dessine rien", async () => {
    const { pieces } = await J(() => (window as any).noms()); expect(pieces.length).toBeGreaterThanOrEqual(100); const V: string[] = [];
    for (const p of pieces) for (const e of ["jour", "allume", "neige"]) { const x = await J(([a, b]) => (window as any).petit(a, b, true), [p, e]); if (!x.ok || x.faux || x.plein < 0.0012 || x.plein > 0.75) V.push(`${p} ${e} : ${JSON.stringify(x)}`); }
    expect(V).toEqual([]); expect((await J(() => (window as any).petit("licorne_volante", "jour", true))).plein).toBe(0); expect((await J(() => (window as any).petit("chateau_volant", "jour"))).plein).toBe(0);
  }, 180000);
  it("la fiche du style : chaque lieu et chaque chose cités existent, tous y sont, et ce qu'elle fait écrire dessine vraiment", async () => {
    const { decors, pieces } = await J(() => (window as any).noms()), liste = (t: string) => t.split(",").map((x) => x.trim()), d = RECETTE.match(/ses deux couleurs\. Dehors : ([^.]+)\. Dedans : ([^.]+)\./)!, p = RECETTE.match(/Nature : ([^.]+)\. Dehors : ([^.]+)\. Maison : ([^.]+)\. Travail et science : ([^.]+)\. Grands lieux : ([^.]+)\./)!;
    expect([...liste(d[1]), ...liste(d[2])].sort()).toEqual([...decors].sort()); expect(p.slice(1).flatMap(liste).sort()).toEqual([...pieces].sort());
    expect(MODELES.length).toBeGreaterThanOrEqual(4); for (let q = 0; q < MODELES.length; q++) { await J((x) => { (window as any).__q = x; }, q); await montrer("recette", 30); await o.p.waitForTimeout(150); const c = (await J(() => (window as any).points([[540, 1100, 40], [420, 1150, 30], [540, 900, 40], [540, 1400, 40]]))) as number[][]; expect(c.some((x) => x[0] + x[1] + x[2] > 40), MODELES[q]).toBe(true); }
    for (const t of [RECETTE, COMMUNE]) expect(t).not.toMatch(/<Lueur|<Rayons|<Eclat/); expect(COMMUNE).toMatch(/Pas de halo, de lueur, de rayon ni de poussière lumineuse par habitude/);
  });
  it("l'eau devant quelqu'un : elle bouge toute seule, couvre tout sans un trou, s'arrête où on lui dit, et rien n'est resculpté d'une image à l'autre", async () => {
    const X = [2, 200, 420, 540, 700, 900, 1077], rouge = (c: number[]) => c[0] > c[2] + 60;
    await J(() => { (window as any).__q = 0; }); await montrer("eau", 0); await J(() => (window as any).compter()); for (let f = 1; f <= 60; f++) await montrer("eau", f, true); expect(await J(() => (window as any).__calculs), "les vagues glissent, elles ne se resculptent pas").toBeLessThanOrEqual(4);
    const vues = new Set<string>();
    for (let f = 61; f <= 121; f += 6) {
      await montrer("eau", f, true); const sous = await points([1000, 1150, 1300, 1450, 1600, 1750, 1900].flatMap((y) => X.map((x) => [x, y, 2]))), dessus = await points(X.map((x) => [x, 840, 2]));
      expect(sous.filter(rouge), `image ${f} : l'eau laisse voir ce qu'elle doit cacher`).toEqual([]); expect(dessus.every(rouge), `image ${f} : au-dessus, rien`).toBe(true); vues.add(JSON.stringify(sous));
    }
    expect(vues.size, "elle bouge sans qu'on lui donne le temps").toBeGreaterThan(8);
    for (const q of [1, 2]) { await J((x) => { (window as any).__q = x; }, q); await montrer("eau", 40); expect((await points(X.map((x) => [x, 1360, 2]))).every(rouge), "la rivière a un autre bord").toBe(true); expect((await points(X.map((x) => [x, 1180, 2]))).some(rouge)).toBe(false); }
  }, 60000);
  it("une caméra qui s'approche doucement ne fait presque rien recalculer", async () => {
    await montrer("approche", 0); await J(() => (window as any).compter()); await J(() => { (window as any).__calculs = 0; }); for (let f = 1; f <= 30; f++) await montrer("approche", f, true); expect(await J(() => (window as any).__calculs)).toBeLessThanOrEqual(6);
  });
  it("pendant l'arrivée d'un plan, rien n'est resculpté : tout est calculé à la première image, pour sa taille au repos", async () => {
    await montrer("passage", 1); await J(() => (window as any).compter()); const N: number[] = []; for (let f = 2; f < 20; f++) { await J(() => { (window as any).__calculs = 0; }); await montrer("passage", f, true); N.push(await J(() => (window as any).__calculs)); }
    expect(N.reduce((a, b) => a + b, 0), N.join(" ")).toBeLessThanOrEqual(2); expect(fautes).toEqual([]);
  }, 60000);
});
