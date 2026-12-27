import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT, navigateur, ouvrirMoteur } from "./clap-navigateur";

// 3.34 : la mini-série en marionnettes, dans de vrais lieux en volume (demande du 26 décembre : « une nette amélioration visuelle dans tout, pas juste un fond »).
// Tout est rejoué dans un vrai navigateur : la photo de l'écran, la place des textes, ce qui est repeint d'une image à l'autre.
const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-miniserie-")); afterAll(() => fs.rmSync(D, { recursive: true, force: true }));
const MOTS = "Mamie tu entends ce bruit bizarre dans la cave toute noire ? C'est rien mon lapin retourne vite te coucher maintenant ! Et la porte claque".split(" ").map((w, i) => ({ w, s: +(i * 0.24 + 0.1).toFixed(2), e: +(i * 0.24 + 0.32).toFixed(2) }));
const RECETTE = fs.readFileSync(path.join(KIT, "recettes/styles/miniserie.md"), "utf8");

describe.skipIf(!navigateur)("3.34 : la mini-série, dans un vrai navigateur", () => {
  let o: any; const fautes: string[] = [];
  const J = <T = any>(f: (a: any) => any, a?: any): Promise<T> => o.p.evaluate(f, a);
  beforeAll(async () => {
    o = await ouvrirMoteur(D, `import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';
      import {regarder} from './regard'; import {chargerPolices} from './Film'; import {DECORS_PATE, PiecePate} from './decors-pate'; import {ObjetDessin} from './pate'; import {EXPRESSIONS} from './personnage/dessin';
      import {episode, Scene, Acteur, Dessin, Generique, Heure, Precedemment, CoupeNette, Porte, quiParle} from './formats/miniserie';
      const fiche = (nom, tenue, plus) => ({nom, couleur: '#2a8fd8', config: {espece: 'humain', silhouette: 'homme', age: 'jeune', peau: '#e8b48a', visage: 'ovale', coiffure: 'courts', cheveux: '#5b3a24', sourcils: 'epais', nez: 'petit', barbe: 'aucune', lunettes: 'aucune', tenue: 'sweat', couleur_tenue: tenue, accessoire: 'aucun', chapeau: 'aucun', joues: 'non', ...plus}});
      const ACTEURS = {leo: fiche('Léo', '#1f6fd0'), mamie: fiche('Mamie Odette', '#7a4fb0', {silhouette: 'femme', age: 'age', coiffure: 'chignon'})}, SERIE = {serie: 'Mamie cache quelque chose', numero: 1, acteurs: ACTEURS, repliques: [[0, 'leo'], [2.6, 'mamie'], [5.1, 'narration']]};
      const pave = <Dessin><rect x={340} y={900} width={400} height={500} fill="#e8d21f" /></Dessin>, leo = <Acteur qui="leo" cadre="genoux" x={540} />;
      const X = {
        lieu: (p) => <Scene {...p} sousTitres={false} />, plein: ({qui, cadre, camera, ...p}) => <Scene {...p} camera={camera} sousTitres={false}><Acteur qui={qui} cadre={cadre} /></Scene>,
        acteur: ({muet, qui}) => <Scene decor="noir" sousTitres={false}><Acteur qui={qui} cadre="gros" muet={muet} /></Scene>, matiere: ({scene}) => <Scene decor="salon" matiere={scene} sousTitres={false}><Acteur qui="leo" cadre="genoux" x={760} /></Scene>,
        torche: () => <Scene decor="noir" lumiere="lampe" lampe={[540, 960]} bouge={0} sousTitres={false}><Dessin><rect x={-900} y={-900} width={3000} height={3800} fill="#ffffff" data-argile="plat" data-ton="rien" /></Dessin></Scene>,
        devant: () => <Scene decor="noir" sousTitres={false}>{leo}{pave}</Scene>, derriere: () => <Scene decor="noir" sousTitres={false}><>{pave}{leo}</></Scene>,
        suit: ({camera}) => <Scene decor="noir" camera={camera} vise={[0, 0]} bouge={0} sousTitres={false}><Generique fin={30} /><Heure texte="Le lendemain matin" duree={30} /><Dessin><rect x={300} y={600} width={200} height={200} fill="#e8d21f" /></Dessin><div id="page" style={{position: 'absolute', left: 300, top: 600, width: 200, height: 200}} /></Scene>,
        heure: ({texte}) => <Scene decor="salon" sousTitres={false}><Heure texte={texte} duree={30} /></Scene>, avant: () => <Scene decor="salon"><Precedemment lignes={['Léo a entendu frapper dans la cave.', 'Mamie dit que ce n’est rien, et elle n’a pas l’air de plaisanter du tout.']} fin={30} /></Scene>,
        coupe: ({appel}) => <CoupeNette a={2} appel={appel}><Scene decor="cave" lumiere="lampe"><Acteur qui="mamie" cadre="buste" pose={[[0, 'parle'], [1.9, 'danser']]} /></Scene></CoupeNette>, noms: () => <Scene decor="salon"><Acteur qui="leo" cadre="buste" /></Scene>,
        plateaux: ({n}) => <Scene decor="taverne" plateaux={n} sousTitres={false}><Acteur qui="leo" cadre="genoux" x={760} /></Scene>, porte: ({t}) => <Scene decor="couloir" porte="CAVE" bouge={0} tremble={[[0, 0], [1, 1], [1.2, 0]]} sousTitres={false} />, seule: () => <svg width={1080} height={1920}><Porte x={300} y={300} texte="GRENIER" /></svg>,
        recette: () => <Scene decor="noir" sousTitres={false}><Dessin><PiecePate nom="coffre" x={540} y={1500} s={1.6} /></Dessin><Dessin><ObjetDessin e="🗝️" x={540} y={800} taille={260} /></Dessin></Scene>,
      };
      let r = null; const neuf = () => { if (r) r.unmount(); document.body.innerHTML = '<div id="r" data-film="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#000"></div>'; r = createRoot(document.getElementById('r')); };
      window.montrer = async (nom, p = {}, f = 30, suite = false) => { window.__f = f; episode({...SERIE, ...p.episode}); if (!suite) neuf(); const E = X[nom]; flushSync(() => r.render(<E {...p} />)); await new Promise((z) => setTimeout(z, 25)); };
      window.finesse = (k) => Object.defineProperty(window, 'devicePixelRatio', {value: k, configurable: true});
      const toiles = () => [...document.querySelectorAll('canvas')].filter((c) => c.style.display !== 'none'), lire = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      /** le lieu, en petit : la part laissée vide, sa clarté, ses couleurs */
      window.lieu = () => { const d = lire(toiles()[0]); let nu = 0, clair = 0; const T = []; for (let i = 0; i < d.length; i += 4) { if (Math.abs(d[i] - 7) < 2 && Math.abs(d[i + 1] - 7) < 2 && Math.abs(d[i + 2] - 12) < 2) nu++; clair += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; if (i % 4004 === 0) T.push(d[i], d[i + 1], d[i + 2]); } return {nu: nu / (d.length / 4), clair: clair / (d.length / 4) / 255, T}; };
      window.grain = () => toiles().slice(0, 2).map((c) => { const d = lire(c); let s = 0; const T = []; for (let i = 0; i < d.length; i += 4004) T.push(d[i], d[i + 1], d[i + 2]); return T; });
      window.bouche = () => [...document.querySelectorAll('#r svg g[data-bloc="4"]')].map((e) => e.innerHTML).join(); window.angle = () => +/rotate\\((-?[\\d.]+)/.exec([...document.querySelectorAll('#r svg text')].find((e) => e.textContent === 'CAVE').closest('g[transform^="rotate"]').getAttribute('transform'))[1];
      window.place = (q) => { const e = q === 'pave' ? [...document.querySelectorAll('#r svg rect')].find((x) => x.getAttribute('fill') === '#e8d21f') : document.querySelector(q), b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((v) => Math.round(v * 10) / 10); };
      window.textes = () => { const T = [], w = document.createTreeWalker(document.getElementById('r'), NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (!n.textContent.trim() || n.parentElement.closest('style,defs')) continue; const g = document.createRange(); g.selectNodeContents(n); const b = (n.parentElement.closest('svg') ? n.parentElement : g).getBoundingClientRect(); T.push({mot: n.textContent.trim(), x: b.left, y: b.top, x2: b.right, y2: b.bottom}); } return T; };
      window.aiguilles = () => [...document.querySelectorAll('#r svg path')].filter((e) => /^M58 52V/.test(e.getAttribute('d'))).map((e) => +/rotate\\((-?[\\d.]+)/.exec(e.getAttribute('transform'))[1]); window.signe = () => [...document.querySelectorAll('#r svg image, #r svg text')].map((e) => e.getAttribute('href') || e.textContent).join();
      window.regard = () => regarder(document.querySelector('[data-film]')).map((x) => JSON.stringify(x));
      window.repeintes = async (nom, p, de, n) => { const P = CanvasRenderingContext2D.prototype, S = new Map(), V = {}; let k = 0; await window.montrer(nom, p, de); const T = toiles(); for (const q of ['drawImage', 'fill', 'fillRect', 'clearRect']) { V[q] = P[q]; P[q] = function (...a) { if (this.canvas.isConnected) { const s = S.get(this.canvas) || new Set(); s.add(k); S.set(this.canvas, s); } return V[q].apply(this, a); }; } for (k = 1; k <= n; k++) await window.montrer(nom, p, de + k, true); for (const q of Object.keys(V)) P[q] = V[q]; return T.map((c) => (S.get(c) || new Set()).size); };
      window.photo = async (b64, P) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return P.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3)); };
      window.lieux = () => Object.keys(DECORS_PATE); window.qui = (t) => quiParle(t); window.pret = async () => { await chargerPolices(); await document.fonts.ready; };`, { courante: { minutage: { mots: MOTS } } });
    o.p.on("pageerror", (e: any) => fautes.push(String(e))); await J(() => (window as any).pret());
  }, 120000);
  afterAll(async () => { await o?.b.close(); expect(fautes).toEqual([]); });
  const montrer = (nom: string, p: Record<string, unknown> = {}, f = 30, suite = false) => J(([a, b, c, d]) => (window as any).montrer(a, b, c, d), [nom, p, f, suite]);
  const photo = async (P: number[][]) => J<number[][]>(([b, q]) => (window as any).photo(b, q), [(await o.p.screenshot({ type: "png" })).toString("base64"), P]);
  const clarte = (p: number[]) => (p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11) / 255, loin = (a: number[], b: number[]) => a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0) / a.length;

  it("la série va partout : la maison, le couloir et les 39 lieux de la réserve remplissent l'écran, de loin comme derrière un visage, de jour comme de nuit", async () => {
    await J(() => (window as any).finesse(0.125));
    const lieux = [...(await J<string[]>(() => (window as any).lieux())), "maison", "couloir"]; expect(lieux.length).toBe(41); const vus: string[] = [];
    for (const decor of lieux) {
      await montrer("lieu", { decor, lumiere: "jour" }); const jour = await J(() => (window as any).lieu()); await montrer("lieu", { decor, lumiere: "nuit" }); const nuit = await J(() => (window as any).lieu());
      if (jour.nu > 0.004 || nuit.nu > 0.02) vus.push(`${decor} : du vide (${jour.nu.toFixed(3)}, ${nuit.nu.toFixed(3)})`); if (!["espace", "fond_marin", "cave", "grotte"].includes(decor) && nuit.clair > jour.clair * 0.8) vus.push(`${decor} : la nuit est aussi claire que le jour`);
      for (const [qui, cadre, camera] of [["leo", "visage", 1], ["mamie", "visage", 1.5], ["leo", "buste", 1.3], ["mamie", "genoux", 1]] as const) { await montrer("plein", { decor, qui, cadre, camera }); const s = await J(() => (window as any).lieu()); if (s.nu > 0.004) vus.push(`${decor}, ${qui} en ${cadre} : du vide (${s.nu.toFixed(3)})`); }
    }
    expect(vus).toEqual([]);
    // un lieu inventé ne laisse jamais un écran noir ; « noir » reste noir
    await montrer("lieu", { decor: "chez-le-voisin" }); expect((await J(() => (window as any).lieu())).nu).toBeLessThan(0.004); await montrer("lieu", { decor: "noir" }); expect(await J(() => document.querySelectorAll("canvas").length)).toBe(0);
    await J(() => (window as any).finesse(1));
  }, 170000);

  it("les couleurs d'un lieu se règlent une fois pour toute la série, et un plan peut avoir les siennes", async () => {
    await J(() => (window as any).finesse(0.25)); const T = async (p: Record<string, unknown>) => { await montrer("lieu", { decor: "salon", ...p }); return (await J(() => (window as any).lieu())).T as number[]; };
    const nu = await T({}), serie = await T({ episode: { couleurs: { salon: ["#c02020", "#20a040"] } } }), autre = await T({ episode: { couleurs: { cuisine: ["#c02020", "#20a040"] } } }), plan = await T({ couleurs: ["#2030c0", "#e0a020"], episode: { couleurs: { salon: ["#c02020", "#20a040"] } } });
    expect(loin(nu, serie)).toBeGreaterThan(12); expect(loin(nu, autre)).toBeLessThan(0.5); expect(loin(plan, serie)).toBeGreaterThan(12); await J(() => (window as any).finesse(1));
  }, 30000);

  it("personnages et lieux sont faits de la même matière : celle de la chaîne, celle de la série si elle est dite, celle du plan d'abord", async () => {
    await J(() => (window as any).finesse(0.5)); const G = async (p: Record<string, unknown>) => { await montrer("matiere", p); return J<number[][]>(() => (window as any).grain()); };
    const pate = await G({}), pate2 = await G({ episode: { matiere: "pate" } }), papier = await G({ episode: { matiere: "papier" } }), vinyle = await G({ scene: "vinyle", episode: { matiere: "papier" } }), vinyle2 = await G({ episode: { matiere: "vinyle" } });
    for (const i of [0, 1]) { const nom = i ? "le personnage" : "le lieu"; expect(loin(pate[i], pate2[i]), nom).toBeLessThan(0.6); expect(loin(pate[i], papier[i]), nom).toBeGreaterThan(1.2); expect(loin(vinyle[i], papier[i]), nom).toBeGreaterThan(1.2); expect(loin(vinyle[i], vinyle2[i]), nom).toBeLessThan(0.6); }
    await J(() => (window as any).finesse(1));
  }, 30000);

  it("la lampe torche éclaire un rond net : aucun halo, trois clartés seulement, et presque plus rien autour", async () => {
    await montrer("torche", {}, 60); const V = (await photo(Array.from({ length: 52 }, (_, i) => [540, 960 - i * 18 - 6]))).map(clarte), sauts = V.slice(1).map((v, i) => Math.abs(v - V[i])).filter((d) => d > 0.02);
    expect(V[0]).toBeGreaterThan(0.97); expect(V[27], "encore clair juste avant le bord").toBeGreaterThan(0.97); expect(V[51]).toBeLessThan(0.1); expect(sauts.length, "la clarté tombe d'un coup, deux fois : " + V.map((v) => v.toFixed(2)).join(" ")).toBe(2);
  }, 20000);

  it("seul celui qui parle ouvre la bouche, et jamais un personnage muet", async () => {
    const bouches = async (p: Record<string, unknown>, de: number, n: number) => { const S = new Set<string>(); for (let f = de; f < de + n; f += 2) { await montrer("acteur", p, f, f > de); S.add(await J(() => (window as any).bouche())); } return S.size; };
    expect(await J(() => [0.5, 3, 5.6].map((t) => (window as any).qui(t)))).toEqual(["leo", "mamie", "narration"]);
    expect(await bouches({ qui: "leo" }, 14, 40)).toBeGreaterThan(5); expect(await bouches({ qui: "mamie" }, 14, 40)).toBe(1); expect(await bouches({ qui: "mamie" }, 86, 40)).toBeGreaterThan(5); expect(await bouches({ qui: "leo", muet: true }, 14, 40)).toBe(1);
  }, 60000);

  it("un dessin du client passe devant ou derrière le personnage selon l'ordre où il est écrit, même dans un fragment ; il suit la caméra comme le reste, pas le générique", async () => {
    await montrer("devant", {}, 40); expect((await photo([[540, 1200]]))[0][0], "le pavé jaune devant").toBeGreaterThan(170); await montrer("derriere", {}, 40); const [p] = await photo([[540, 1200]]); expect(p[2], "le pull bleu devant").toBeGreaterThan(p[0] + 40);
    await montrer("suit", { camera: 1 }, 40); const a = await J(() => ["pave", "#page"].map((q) => (window as any).place(q))), ga = (await J<any[]>(() => (window as any).textes())).map((t) => Math.round(t.x)); await montrer("suit", { camera: 1.5 }, 40); const b = await J(() => ["pave", "#page"].map((q) => (window as any).place(q))), gb = (await J<any[]>(() => (window as any).textes())).map((t) => Math.round(t.x));
    for (const [u, v] of [[a[0], a[1]], [b[0], b[1]]]) for (let i = 0; i < 4; i++) expect(Math.abs(u[i] - v[i]), `${u} / ${v}`).toBeLessThan(1.5); expect(b[0][2] / a[0][2]).toBeCloseTo(1.5, 1); expect(ga.length).toBeGreaterThan(2); expect(gb, "le générique et l'heure ne bougent pas").toEqual(ga);
  }, 30000);

  it("la petite horloge marque l'heure écrite ; sans heure : un soleil, une lune ou un calendrier", async () => {
    const T: [string, number, number][] = [["3 h 00 du matin", 90, 0], ["23h45", 352.5, 270], ["Minuit", 0, 0], ["18 heures 30", 195, 180]];
    for (const [texte, h, m] of T) { await montrer("heure", { texte }, 60); const [a, b] = await J<number[]>(() => (window as any).aiguilles()); expect(((a % 360) + 360) % 360, texte).toBeCloseTo(h, 0); expect(((b % 360) + 360) % 360, texte).toBeCloseTo(m, 0); }
    for (const [texte, code] of [["Le lendemain matin", "☀️"], ["Au milieu de la nuit", "🌙"], ["Trois jours plus tard", "📅"]]) { await montrer("heure", { texte }, 60); expect(await J(() => (window as any).aiguilles())).toEqual([]); expect(await J(() => (window as any).signe()), texte).toContain(code); }
  }, 30000);

  it("textes : rien sous les onglets de l'application, rien de coupé ni de caché, du générique à la pancarte de fin", async () => {
    for (const [nom, p, f] of [["suit", { camera: 1 }, 40], ["heure", { texte: "Trois semaines plus tard, au petit matin" }, 70], ["avant", {}, 200], ["noms", {}, 24], ["noms", {}, 90], ["coupe", {}, 200], ["coupe", { appel: "Abonne-toi : la suite arrive demain soir à 18 h, promis juré" }, 200]] as const) { await montrer(nom, p as any, f); expect(await J(() => (window as any).regard()), `${nom} à l'image ${f}`).toEqual([]); }
  }, 60000);

  it("la coupe nette : l'image se fige au bon moment, puis la pancarte annonce l'épisode suivant et l'appel, en entier dans l'écran", async () => {
    await montrer("coupe", {}, 58); expect((await J<any[]>(() => (window as any).textes())).some((t) => /suivre/.test(t.mot)), "pas avant").toBe(false);
    const R = await J(() => (window as any).repeintes("coupe", {}, 66, 24)); expect(R[0], "le lieu figé n'est plus repeint").toBe(0); expect(R[1], "ni le personnage").toBe(0); expect(R[2], "la pancarte, elle, se balance").toBeGreaterThan(20);
    await montrer("coupe", { episode: { numero: 7 } }, 200); const T = await J<any[]>(() => (window as any).textes()); for (const mot of ["À suivre…", "ÉPISODE 8", "Mamie cache quelque chose"]) { const t = T.find((x) => x.mot.replace(/\u00a0/g, " ") === mot); expect(t, mot).toBeTruthy(); expect(t.x).toBeGreaterThan(40); expect(t.x2).toBeLessThan(1040); expect(t.y).toBeGreaterThan(190); expect(t.y2).toBeLessThan(1400); }
  }, 30000);

  it("quand on frappe, la plaque de la porte se balance puis se calme ; les plateaux se posent sur une table, dans n'importe quel lieu", async () => {
    const plaque = async (f: number) => { await montrer("porte", {}, f); return J<number>(() => (window as any).angle()); }, repos = await plaque(20), apres: number[] = []; for (let f = 32; f < 70; f += 2) apres.push(await plaque(f));
    expect(Math.max(...apres.map((a) => a - repos))).toBeGreaterThan(3); expect(Math.min(...apres.map((a) => a - repos))).toBeLessThan(-1.5); expect(Math.abs((await plaque(200)) - repos)).toBeLessThan(0.1);
    await montrer("plateaux", { n: 0 }); const n0 = await J(() => document.querySelectorAll("canvas").length), sans = (await photo([[300, 1700]]))[0]; await montrer("plateaux", { n: 2 }); expect(await J(() => document.querySelectorAll("canvas").length)).toBe(n0 + 1); expect(loin(sans, (await photo([[300, 1700]]))[0])).toBeGreaterThan(20);
    await montrer("seule"); expect((await J<any[]>(() => (window as any).textes())).map((t) => t.mot)).toContain("GRENIER");
  }, 30000);

  it("le montage reste rapide : tant que la caméra glisse doucement, le lieu n'est repeint qu'une image sur quatre", async () => {
    const [lieu, eux] = await J(() => (window as any).repeintes("plein", { decor: "salon", qui: "leo", cadre: "genoux" }, 40, 24)); expect(lieu).toBeLessThanOrEqual(7); expect(lieu).toBeGreaterThan(2); expect(eux, "le personnage, lui, vit à chaque image").toBeGreaterThan(20);
  }, 60000);

  it("la fiche du style : tous les lieux y sont, aucun d'inventé, et ce qu'elle fait écrire dessine vraiment", async () => {
    const lieux = await J<string[]>(() => (window as any).lieux()), d = /Dehors : ([^.]+)\. Dedans : ([^.]+)\./.exec(RECETTE.replace(/\s+/g, " "))!, dits = (d[1] + ", " + d[2]).split(",").map((x) => x.trim()); expect([...dits].sort()).toEqual([...lieux].sort());
    for (const x of ["couloir", "maison", "noir"]) expect(RECETTE).toContain("`" + x + "`"); expect(RECETTE).toContain('<PiecePate nom="coffre" x={540} y={1500} s={1.6} />'); expect(RECETTE).toContain('<ObjetDessin e="🗝️" x={540} y={1300} taille={260} />');
    await montrer("recette", {}, 40); await montrer("recette", {}, 41, true); const P = await photo([[540, 1400], [540, 800]]); for (const p of P) expect(clarte(p)).toBeGreaterThan(0.1); expect(RECETTE).not.toMatch(/dans un halo|avec une lueur/);
  }, 30000);
});
