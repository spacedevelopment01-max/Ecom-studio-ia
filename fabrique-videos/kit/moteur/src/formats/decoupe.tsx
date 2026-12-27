// La découpe satisfaisante (style « decoupe ») : dans une vraie cuisine, un couteau de chef coupe un fruit, un gâteau ou la Terre entière dans les
// trois sens, puis tout s'écroule en morceaux. Manche après manche, de plus en plus de coupes, donc de plus en plus de morceaux (jusqu'à 120 000).
// Une enseigne suspendue au premier plan pose la question et compte les coupes et les morceaux.
//
// Tout le calcul est fait par outils/physique/decoupe.py : medias/decoupe.json (l'objet, la cuisine, les manches et leurs instants, la question).
// Dans plans.tsx :  import {Decoupe} from '../formats/decoupe';   export const PLANS = [[0, <duree>, () => <Decoupe />]];
//
// Aucune 3D de la carte graphique : la cuisine, le couteau et l'objet entier sont photographiés dans l'atelier (fabrique-videos/atelier3d/decoupes.py) ;
// chaque morceau est peint point par point (formats/decoupe/), avec son vrai bout de peau et sa vraie chair, là où il était dans le fruit.
// Les compteurs disent vrai : ils comptent les morceaux que l'on voit. Aucune lueur, aucun halo : seulement la lumière de la cuisine.
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {imageDe, useImages, toileDe} from '../relief';
import {Mots} from '../toile';
import {compter, IPS, useDonnees} from './physique';
import {BRICOLAGE, usePolicesA} from './trait';
import {INTERIEURS} from './decoupe/chairs';
import {filer, lesCoupes, peindreLame, placeLame, preparerLame, trajetDe, type Coupe, type Image, type Lame, type Place} from './decoupe/couteau';
import {ENCRES, LIBELLES, peindreEnseigne, placer, REPERES, type NomEnseigne} from './decoupe/enseigne';
import {CHUTE, couper, trancher, type Forme, type Morceaux, type Tranches} from './decoupe/morceaux';
import type {Lumiere, Vue} from './decoupe/rendu';
import {balayer, lesGouttes, peindreScene, preparerObjet, tracer, ZONE, type Goutte, type Objet, type Traits} from './decoupe/scene';

type Manche = {n: number; axes?: [number, number, number]; debut: number; duree: number; coupes: number; cubes: number; dc: number; accord: number; vague: number};
export type SceneDecoupe = {format: 'decoupe'; version?: number; graine: number; objet: string; teinte?: string; ambiance: string; couteau?: string; accroche: string; fin?: string; duree: number; chute: number; debutCoupes: number; manches: Manche[]};

/** les six cuisines, et l'enseigne qui va avec chacune (même liste dans outils/physique/decoupe.py) ; les vidéos d'avant disaient noyer, ardoise ou lin */
export const CUISINES: Record<string, NomEnseigne> = {campagne: 'ardoise', bistrot: 'ardoise', mer: 'email', chef: 'email', marche: 'bois', jardin: 'bois'};
const AVANT: Record<string, string> = {noyer: 'campagne', ardoise: 'bistrot', lin: 'mer'};
export const COUTEAUX = ['chef', 'nakiri'];
/** ce que chacun fait en touchant la planche : il s'écrase un peu, ou pas du tout */
const MOU: Record<string, number> = {gateau: .06, avocat: .035, savon: .012, terre: .02, bonbon: 0};

const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), doux = (x: number) => { const t = borne(x); return t * t * (3 - 2 * t); }, vers = (x: number) => 1 - (1 - borne(x)) ** 3;
const TOMBE = .42, OBTURE = .3 / IPS, AV = .08, AP = .32, VIENT = .2;     // l'objet touche la planche ; le temps qu'une image se prend ; le coup de lame qui débarrasse (avant, après la fin de la manche) ; il arrive

/* ---------- ce qu'il faut avoir lu avant de peindre ---------- */
const FICHES = new Map<string, Promise<unknown>>(), LUES = new Map<string, any>();
const lire = (f: string) => { let p = FICHES.get(f); if (!p) { p = fetch(staticFile('objets/decoupe/' + f)).then((r) => { if (!r.ok) throw new Error('Il manque un fichier à la découpe : ' + f); return r.json(); }).then((x) => { LUES.set(f, x); return x; }); FICHES.set(f, p); } return p; };
const useFiches = (noms: string[]) => { const [, bouge] = useState(0), cle = noms.join('|'); useEffect(() => { let vivant = true; if (!noms.every((n) => LUES.has(n))) Promise.all(noms.map(lire)).then(() => { if (vivant) bouge((v) => v + 1); }); return () => { vivant = false; }; }, [cle]); return noms.length > 0 && noms.every((n) => LUES.has(n)); };
const pointsDe = (nom: string): ImageData => { const im = imageDe(nom)! as HTMLImageElement, c = toileDe(im.width, im.height), g = c.getContext('2d', {willReadFrequently: true})!; g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height); };

type Table = {O: Objet; L: Lumiere; lames: Lame[]; cuisine: string; enseigne: NomEnseigne; nom: string; teinte?: string};
export const choisir = (S: SceneDecoupe) => { const cuisine = CUISINES[S.ambiance] ? S.ambiance : AVANT[S.ambiance] || 'campagne'; return {nom: INTERIEURS[S.objet] ? S.objet : 'pomme', cuisine, enseigne: CUISINES[cuisine], couteau: COUTEAUX.includes(S.couteau || '') ? S.couteau! : COUTEAUX[S.graine % 2]}; };
const adresses = (S: SceneDecoupe) => { const c = choisir(S); return {images: [`cuisine-${c.cuisine}`, `enseigne-${c.enseigne}`, c.nom, `${c.nom}-peau`, ...['x', 'y', 'z'].map((s) => `lame-${c.couteau}-${s}`)].map((n) => `objets/decoupe/${n}.webp`), fiches: [`${c.nom}.json`, 'lames.json', 'lumiere.json']}; };
const TABLES = new Map<string, Table>();
/** l'objet et le couteau, prêts à servir (une fois par vidéo) */
const dresser = (S: SceneDecoupe): Table => {
  const c = choisir(S), cle = [c.nom, c.cuisine, c.couteau, S.teinte].join('|'), deja = TABLES.get(cle); if (deja) return deja; const A = adresses(S).images, [F, J, L] = adresses(S).fiches.map((f) => LUES.get(f)), forme: Forme = {R: F.R, rayons: F.rayons}, ph = pointsDe(A[2]), pe = pointsDe(A[3]), boite = [F.boite[0], F.boite[1], ph.width, ph.height];
  if (c.nom === 'savon') teindre([ph, pe], S.teinte || '#b9a3e3');
  const T: Table = {O: preparerObjet(c.nom, forme, boite, new Uint32Array(ph.data.buffer), new Uint32Array(pe.data.buffer), pe.width, pe.height), L, lames: ['x', 'y', 'z'].map((s, i) => { const d = pointsDe(A[4 + i]), [x, y, k] = J[c.couteau][s]; return preparerLame(d.data, d.width, d.height, x, y, k); }), cuisine: c.cuisine, enseigne: c.enseigne, nom: c.nom, teinte: S.teinte};
  if (TABLES.size > 2) TABLES.clear(); TABLES.set(cle, T); return T;
};
/** le savon est photographié blanc : il prend sa couleur ici, ses veines et ses reflets restent */
const teindre = (I: ImageData[], teinte: string) => { const c = [1, 3, 5].map((i) => parseInt(teinte.slice(i, i + 2), 16) / 255); for (const {data: d} of I) for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 765, s = Math.max(0, (l - .86) / .14); for (let k = 0; k < 3; k++) d[i + k] *= c[k] + (1 - c[k]) * s * s; } };

/* ---------- une manche, calculée une fois ---------- */
type Prete = {M: Morceaux; X: Tranches; T: Traits; C: Coupe[]; G: Goutte[]; tri: number[]};
const MANCHES = new Map<string, Prete>();
const manche = (S: SceneDecoupe, B: Table, i: number): Prete => {
  const cle = `${S.graine}|${S.objet}|${S.teinte}|${S.duree}|${i}`, deja = MANCHES.get(cle); if (deja) return deja; const m = S.manches[i], F = B.O.F, axes = m.axes || [m.n, m.n, m.n] as [number, number, number], cote = 2 * Math.cbrt(F.R[0] * F.R[1] * F.R[2] / ((axes[0] + 1) * (axes[1] + 1) * (axes[2] + 1)));
  const M = couper(F, axes, 0, m.vague, S.graine + i, cote * 300 > 16), C = lesCoupes(axes, F.R, S.debutCoupes, m.dc), P: Prete = {M, X: trancher(M, B.nom, B.teinte), T: tracer(B.O, M), C, G: lesGouttes(B.nom, F, C, S.graine + i, B.teinte), tri: Array.from(M.t).sort((a, b) => a - b)};
  while (MANCHES.size > 1) MANCHES.delete(MANCHES.keys().next().value as string); MANCHES.set(cle, P); return P;
};

/* ---------- l'image à l'instant t ---------- */
const quelle = (S: SceneDecoupe, t: number) => { let i = S.manches.findIndex((m) => t < m.debut + m.duree); if (i < 0) i = S.manches.length - 1; return {i, m: S.manches[i], u: t - S.manches[i].debut}; };
/** la caméra s'approche pendant qu'on coupe, recule quand tout s'écroule (le tas tient en entier), et revient doucement sur le dernier tas ; un petit coup à chaque lame, un plus fort quand l'objet tombe */
const camera = (S: SceneDecoupe, i: number, u: number, C: Coupe[]): Vue => {
  const m = S.manches[i], der = i === S.manches.length - 1, a = u - m.accord, z = a > 0 ? 1.075 + (.955 - 1.075) * vers(a / .7) + (der ? .04 * doux((a - .7) / 2) : 0) : 1 + (i ? -.045 * (1 - doux(u / TOMBE)) : 0) + .075 * doux((u - (i ? TOMBE : 0)) / (m.accord - (i ? TOMBE : 0)));
  let dy = 0; if (i && u >= TOMBE) { const s = u - TOMBE; dy += 10 * Math.exp(-s / .06) * Math.cos(s * 52); } if (a >= 0) dy += 5 * Math.exp(-a / .09) * Math.cos(a * 60); const n = C.filter((c) => c.tc <= u).length; if (n && a < 0) dy += (n % 2 ? 2.6 : 1.8) * Math.exp(-(u - C[n - 1].tc) / .03); return {zoom: z, cx: 540, cy: 960 + Math.round(dy)};
};
const chute = (u: number) => u >= TOMBE ? 0 : 3.4 * (1 - (u / TOMBE) ** 2);
const front = (k: number) => 2.25 - 9.4 * borne(k) ** 1.75;

const TOILES = new Map<string, HTMLCanvasElement>();
/** pose une couche. Sa toile sert d'une image à l'autre : toujours la même taille, et le tour est effacé, sinon le bord de l'image d'avant déteint sur celle-ci
 *  (deux onglets se partagent la vidéo : une image ne dépend jamais de celle qu'on a peinte avant elle) */
const poser = (g: CanvasRenderingContext2D, cle: string, I: Image | null) => {
  if (!I) return; let c = TOILES.get(cle); if (!c) TOILES.set(cle, c = toileDe(1088, 1928)); const p = c.getContext('2d')!; p.clearRect(I.l, 0, 2, I.h + 2); p.clearRect(0, I.h, I.l + 2, 2); p.putImageData(new ImageData(I.d as unknown as Uint8ClampedArray<ArrayBuffer>, I.l, I.h), 0, 0); g.drawImage(c, 0, 0, I.l, I.h, I.x, I.y, I.l * I.q, I.h * I.q);
};
const COUCHES: Uint8ClampedArray[] = [], zone = (i: number) => COUCHES[i] || (COUCHES[i] = new Uint8ClampedArray(ZONE.l * ZONE.h * 4));
/** les lignes peintes d'une couche */
const bande = (d: Uint8ClampedArray, [a, b]: number[]) => { const l = ZONE.l * 4; return {x: ZONE.x, y: ZONE.y + (a & ~1), l: ZONE.l, h: Math.max(0, b - (a & ~1) + 1), d: d.subarray((a & ~1) * l, (b + 1) * l), q: 1}; };
const net = (g: CanvasRenderingContext2D, d: Uint8ClampedArray, vu: number[]) => { const I = bande(d, vu); if (I.h > 0) poser(g, 'scene', I); };
const file = (g: CanvasRenderingContext2D, d: Uint8ClampedArray, vu: number[], trajet: [number, number][]) => { const I = bande(d, vu); if (I.h > 1) poser(g, 'file', filer(I.d, I.x, I.y, I.l, I.h, trajet)); };
const PRISES = [-.5, -.25, 0, .25, .5];

export const peindreDecoupe = (g: CanvasRenderingContext2D, S: SceneDecoupe, t: number, image: number, question: string, fin: string) => {
  const B = dresser(S), {i, m, u} = quelle(S, t), P = manche(S, B, i), der = i === S.manches.length - 1, V = camera(S, i, u, P.C), z = V.zoom, geste = {L: P.C, R: B.O.F.R, premiere: i === 0};
  g.globalAlpha = 1; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium'; g.drawImage(imageDe(`objets/decoupe/cuisine-${B.cuisine}.webp`)!, V.cx - 580 * z, V.cy - 1031 * z, 1160 * z, 2062 * z);
  const k = !der && u > m.duree - AV ? (u - m.duree + AV) / (AV + AP) : i > 0 && u < AP ? (u + AV) / (AV + AP) : -1, lame = (L: (Place | null)[], E: Parameters<typeof peindreLame>[3]) => { const M = L.filter((p): p is Place => p !== null); if (L[2] && M.length) poser(g, 'lame', peindreLame(B.lames[L[2].axe], V, M, E)); };
  if (k >= 0) {   // un grand coup de lame débarrasse la planche
    const Q = k * (AV + AP) < AV ? P : manche(S, B, i - 1), L = PRISES.map((d): Place => ({axe: 0, p: front(k + d * OBTURE * 2 / (AV + AP)), h: 0, ox: 0, oy: 0})), vus = balayer(V, B.L, B.O, Q.M, Q.X, L[2].p, zone(0), zone(1), zone(2));
    net(g, zone(0), vus[0]); lame(L, null); file(g, zone(1), vus[1], trajetDe(V, L)); net(g, zone(2), vus[2]);
  }
  if (i > 0 && u >= 0 && u < TOMBE && (k < 0 || u > .1)) {   // l'objet suivant tombe
    const y = (v: number) => -chute(v) * 276 * z, T = PRISES.map((d): [number, number] => [0, y(Math.min(TOMBE, u + d * OBTURE * 2)) - y(u)]); const {vu} = peindreScene(V, B.L, B.O, null, null, null, {t: 0, faites: [0, 0, 0], haut: chute(u), ecrase: 0}, zone(0)); file(g, zone(0), vu, T);
  } else if (k < 0) {
    const a = u - m.accord, faites = [0, 1, 2].map((x) => P.C.filter((c) => c.axe === x && c.tc <= u).length) as [number, number, number], s = i ? u - TOMBE : 9, mou = MOU[B.nom] ?? .03, vient = der ? -1 : (u - (m.duree - AV - VIENT)) / VIENT;
    const L = PRISES.map((d): Place | null => { const v = u + d * OBTURE * 2; if (vient >= 0) { const e = 1 - borne((v - (m.duree - AV - VIENT)) / VIENT), c = e * e; return {axe: 0, p: front(0), h: 0, ox: 900 * c, oy: -620 * c}; } return a > 0 ? null : placeLame(geste, v); });
    const {E, vu} = peindreScene(V, B.L, B.O, P.M, a > 0 ? P.X : null, P.T, {t: Math.max(0, a), faites, haut: 0, ecrase: s < .4 ? mou * Math.exp(-s / .07) * Math.cos(s * 38) : 0, lame: L[2], gouttes: a < .9 ? P.G : undefined, u}, zone(0)); net(g, zone(0), vu); lame(L, E);
  }
  // l'enseigne
  const nc = P.C.filter((c) => c.tc <= u).length, nk = compter(P.tri, u - m.accord), av = compter(P.tri, u - m.accord - 1 / IPS), tour = doux((t - (S.duree - 2.2)) / .44), vieux = i > 0 && u < .26 ? S.manches[i - 1] : null, r = vieux ? 1 - doux(u / .26) : 0, danse = nc && u < m.accord ? 1.8 * Math.exp(-(u - P.C[nc - 1].tc) / .035) : 0;
  const compte = vieux ? {coupes: Math.round(vieux.coupes * r), morceaux: Math.round(manche(S, B, i - 1).M.n * r), vite: 0, image} : {coupes: nc ? nc - 1 + vers((u - P.C[nc - 1].tc) / .05) : 0, morceaux: nk, vite: nk < P.M.n ? nk - av : 0, image};
  peindreEnseigne(g, B.enseigne, imageDe(`objets/decoupe/enseigne-${B.enseigne}.webp`)!, question, fin, compte, tour, Math.round(danse)); return {coupes: nc, morceaux: nk, tour};
};
/** pour les contrôles : tout ce qui se calcule sans peindre */
export const mecaniqueDecoupe = {choisir, dresser, manche, quelle, camera, adresses, CHUTE};

/** La vidéo entière : toutes les manches à la suite (un seul plan, de 0 à la durée de config.json). */
export const Decoupe: React.FC<{accroche?: string; fin?: string}> = ({accroche, fin}) => {
  const S = useDonnees<SceneDecoupe>('decoupe.json'), f = useCurrentFrame(), t = f / IPS, A = S ? adresses(S) : {images: [], fiches: []}, images = useImages(A.images), fiches = useFiches(A.fiches), polices = usePolicesA(), pret = S !== null && images && fiches && polices, c = useRef<HTMLCanvasElement>(null), fait = useRef(''), [h] = useState(() => delayRender('la découpe se prépare')), [dit, dire] = useState<{coupes: number; morceaux: number; tour: number} | null>(null);
  const question = accroche || S?.accroche || '', mot = fin || S?.fin || question;
  useLayoutEffect(() => { if (!pret || !c.current) return; const cle = `${f}|${question}|${mot}`; if (fait.current === cle) return; const r = peindreDecoupe(c.current.getContext('2d', {alpha: false})!, S!, Math.min(t, S!.duree - .001), f, question, mot); fait.current = cle; if (!dit || dit.coupes !== r.coupes || dit.morceaux !== r.morceaux || (dit.tour >= .5) !== (r.tour >= .5)) dire(r); });
  useEffect(() => { if (fait.current) continueRender(h); });
  const nom = S ? choisir(S).enseigne : 'ardoise', E = ENCRES[nom], P = pret ? placer(dit && dit.tour >= .5 ? mot : question, nom) : null;
  return <AbsoluteFill style={{background: '#2a1d14'}}>
    <canvas ref={c} width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920}} />
    {P && dit && <>
      <Mots x={REPERES.titre.x} y={REPERES.titre.y + (P.y[0] + P.y[P.y.length - 1]) / 2} texte={P.lignes.map((l) => l.join(' ')).join('\n')} police={E.police} taille={P.T} pas={1.06} graisse={E.graisse} />
      <Mots x={REPERES.coupes.x} y={REPERES.coupes.y} texte={LIBELLES[0]} police={BRICOLAGE} taille={27} graisse={800} /><Mots x={REPERES.morceaux.x} y={REPERES.morceaux.y} texte={LIBELLES[1]} police={BRICOLAGE} taille={27} graisse={800} />
      <Mots x={REPERES.coupes.x} y={REPERES.chiffres} texte={String(dit.coupes)} police="Inter" taille={66} graisse={900} /><Mots x={REPERES.morceaux.x} y={REPERES.chiffres} texte={String(dit.morceaux)} police="Inter" taille={66} graisse={900} />
    </>}
  </AbsoluteFill>;
};
