// « Devine l'image en pixels » (style « pixels »), sans voix. Une vraie table vue d'en haut (une confiserie, une savonnerie, un goûter, un atelier de
// mosaïque, une chocolaterie, un coin bricolage) ; dessus, un pavé de matière colorée qu'un long couteau coupe bande par bande. Chaque petit carré
// prend la couleur moyenne de la photo à cet endroit : 1, 2, 4, 6, 8, 12, 16… jusqu'à 16 384 en 254 coups. On devine de plus en plus, puis les carrés
// se retournent, la photo nette apparaît, et la plaque de la réponse tombe sur la question.
//
// Tout le calcul est fait par outils/physique/pixels.py : medias/pixels.json (chaque coup : son axe, sa place en 128es, son temps ; la table, le couteau),
// medias/pixels.bin (la photo en 128 × 128 carrés), medias/pixels.jpg (la photo nette).
// Dans plans.tsx :  import {Pixels} from '../formats/pixels';   export const PLANS = [[0, <duree>, () => <Pixels />]];
//
// Aucune 3D de la carte graphique : les tables, les panneaux, les couteaux et les plaques sont photographiés dans l'atelier (fabrique-videos/atelier3d/carres.py) ;
// le pavé est peint point par point (formats/pixels/). Aucune lueur, aucun halo, aucun rayon : seulement le jour de la fenêtre.
// La réponse n'est jamais visible avant la fin, et les compteurs disent vrai : ils comptent ce que l'on voit.
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {imageDe, toileDe, useImages} from '../relief';
import {Mots} from '../toile';
import {poser} from './peintre';
import {IPS, useDonnees, useOctets} from './physique';
import {BRICOLAGE, usePolicesA} from './trait';
import {couleurs, peindrePave, ZONE} from './pixels/carres';
import {AVANCE, FINI, lesMiettes, peindreFin, peindreMiettes, preparerFin, type Fin, type Miette} from './pixels/fin';
import {instant} from './pixels/geste';
import {peindreLame, poseA, preparer, type Photo, type Pose} from './pixels/lame';
import {AVANT, ecrireQuestion, LIBELLES, peindreComptes, plaque, question as lignesQuestion, reperes, reponse as lignesReponse, TABLES, TAILLE_LIBELLE, type Table} from './pixels/panneau';
import {borne, contact, doux, sommes, type Etape} from './pixels/table';

export type ScenePixels = {format: 'pixels'; graine: number; ambiance: string; couteau?: string; question: string; reponse: string; chute?: string | null; duree: number; revele: number; balancement?: number; etapes: Etape[]};
export const COUTEAUX = ['confiseur', 'sujihiki'];
/** la table et le couteau de cette vidéo (les vidéos d'avant nommaient une planche) */
export const choisir = (S: ScenePixels) => ({nom: TABLES[S.ambiance] ? S.ambiance : AVANT[S.ambiance] || 'confiserie', couteau: COUTEAUX.includes(S.couteau || '') ? S.couteau! : COUTEAUX[S.graine % 2]});
const PHOTO = 'courante/medias/pixels.jpg', adresses = (S: ScenePixels) => { const c = choisir(S); return [`objets/pixels/table-${c.nom}.webp`, `objets/pixels/plaque-${c.nom}.webp`, `objets/pixels/lame-${c.couteau}-x.webp`, `objets/pixels/lame-${c.couteau}-z.webp`, PHOTO]; };

/* ---------- ce qu'il faut avoir lu avant de peindre : la place de chaque photo de l'atelier ---------- */
type Places = {lames: Record<string, Record<'x' | 'z', [number, number, number]>>; plaques: Record<string, [number, number, number, number]>};
let PLACES: Places | null = null, ENCOURS: Promise<void> | null = null;
const usePlaces = () => { const [, bouge] = useState(0); useEffect(() => { let la = true; if (!PLACES) (ENCOURS = ENCOURS || fetch(staticFile('objets/pixels/places.json')).then((r) => { if (!r.ok) throw new Error('Il manque un fichier au style pixels : places.json'); return r.json(); }).then((x) => { PLACES = x as Places; })).then(() => { if (la) bouge((v) => v + 1); }); return () => { la = false; }; }, []); return PLACES !== null; };
const points = (nom: string, cote?: number): ImageData => { const im = imageDe(nom)! as HTMLImageElement, c = toileDe(cote || im.width, cote || im.height), g = c.getContext('2d', {willReadFrequently: true})!; g.drawImage(im, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height); };

/* ---------- la vidéo prête à peindre ---------- */
type Prete = {S: ScenePixels; T: Table; fond: HTMLCanvasElement; plaque: HTMLCanvasElement; boite: number[]; lames: Record<'x' | 'z', Photo>; som: Float64Array; M: Miette[]; fin: Fin | null; O: Uint32Array; vu: Uint8ClampedArray};
const PRETES = new Map<string, Prete>(), MX = 40, MY = 71;
const dresser = (S: ScenePixels, octets: ArrayBuffer, question: string, reponse: string): Prete => {
  const {nom, couteau} = choisir(S), cle = [S.graine, nom, couteau, S.duree, question, reponse].join('|'), deja = PRETES.get(cle); if (deja) return deja; const T = TABLES[nom], A = adresses(S), P = PLACES!, boite = P.plaques[nom];
  const fond = toileDe(1080 + 2 * MX, 1920 + 2 * MY), g = fond.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(imageDe(A[0])!, 0, 0, fond.width, fond.height); g.translate(MX, MY); ecrireQuestion(g, question, T);
  const lame = (i: number, s: 'x' | 'z') => { const d = points(A[i]), [x, y, k] = P.lames[couteau][s]; return preparer(d.data, d.width, d.height, x, y, k); }, som = sommes(new Uint8Array(octets)), O = new Uint32Array(ZONE.l * ZONE.h);
  const V: Prete = {S, T, fond, plaque: plaque(imageDe(A[1])!, boite, reponse, T), boite, lames: {x: lame(2, 'x'), z: lame(3, 'z')}, som, M: lesMiettes(S.etapes, som, S.revele), fin: null, O, vu: new Uint8ClampedArray(O.buffer)}; if (PRETES.size > 1) PRETES.clear(); PRETES.set(cle, V); return V;
};
const laFin = (V: Prete): Fin => V.fin || (V.fin = preparerFin(V.S.etapes, couleurs(V.S.etapes, V.som, V.S.etapes.length - 1, 1).C, new Uint32Array(points(PHOTO, 1024).data.buffer), 1024, V.T.carre));

/** la caméra ne bouge pas pendant qu'on coupe : on devine. À la réponse, elle avance doucement ; dans la version décalée, elle bondit et tremble */
const cadre = (S: ScenePixels, t: number) => { const u = t - S.revele; if (u <= 0) return {z: 1, dx: 0, dy: 0}; const lent = .045 * doux(u / Math.max(1, S.duree - S.revele)); if (!S.chute) return {z: 1 + lent, dx: 0, dy: 0}; const k = borne(u / .16), r = Math.exp(-u / .16); return {z: 1 + lent + .10 * (1 - (1 - k) ** 3) + .05 * r * Math.sin(u * 34), dx: 9 * r * Math.sin(u * 61), dy: 9 * r * Math.sin(u * 47)}; };
const PRISES = [-.5, -.25, 0, .25, .5], OBTURE = .3 / IPS, TOMBE = .10, ARRIVE = .20, MONTE = 9;     // la plaque tombe un instant après la réponse, un peu plus haut que la question : les deux mots des compteurs restent lisibles
export type Vu = {coupes: number; pixels: number; fini: boolean};
let TAMPON: HTMLCanvasElement | null = null;

export const peindrePixels = (g: CanvasRenderingContext2D, S: ScenePixels, octets: ArrayBuffer, t: number, image: number, question: string, reponse: string): Vu => {
  const V = dresser(S, octets, question, reponse), E = S.etapes, u = t - S.revele + AVANCE, F = cadre(S, t), I = instant(E, t), av = instant(E, t - 1 / IPS).pixels, gros = F.z !== 1 || F.dx !== 0 || F.dy !== 0;
  let p = g; if (gros) { if (!TAMPON) TAMPON = toileDe(1080 + 2 * MX, 1920 + 2 * MY); p = TAMPON.getContext('2d', {alpha: false})!; p.setTransform(1, 0, 0, 1, MX, MY); }     // quand la caméra bouge, tout se peint d'abord à sa taille, avec sa marge
  const tombe = S.revele + TOMBE + ARRIVE, choc = t >= tombe ? Math.round(5 * Math.exp(-(t - tombe) / .06) * Math.cos((t - tombe) * 58)) : 0, dy = u < 0 ? I.dy : choc;
  p.globalAlpha = 1; p.save(); p.translate(0, dy); p.imageSmoothingEnabled = false; p.drawImage(V.fond, -MX, -MY); p.imageSmoothingEnabled = true; p.imageSmoothingQuality = 'medium';
  peindreComptes(p, V.T, I.coupes, I.pixels, I.pixels - av > 9 && I.pixels > 100 && I.coupes < E.length - 1 ? I.pixels - av : 0, image);
  let bande: [number, number];
  if (u <= 0) bande = peindrePave(V.O, V.T.carre, couleurs(E, V.som, I.i, I.k), I.G); else { peindreFin(V.O, laFin(V), u); bande = [60, ZONE.h - 1]; }
  const a = bande[0], b = bande[1]; poser(p, 'pave', {x: ZONE.x, y: ZONE.y + a, l: ZONE.l, h: b - a + 1, d: V.vu.subarray(a * ZONE.l * 4, (b + 1) * ZONE.l * 4), q: 1});
  peindreMiettes(p, V.M, t, V.T.carre === 'gelee');
  const L = I.pose ? PRISES.map((d) => poseA(E, t + d * OBTURE * 2)).filter((q): q is Pose => q !== null) : []; if (L.length) poser(p, 'lame', peindreLame(V.lames, L, V.O));
  const w = (t - S.revele - TOMBE) / ARRIVE;
  if (w >= 0) {     // la plaque de la réponse, jetée sur la question
    const [x, y, l, h] = V.boite, k = Math.min(1, w), z = 1 + .75 * (1 - k * k), apres = w > 1 ? .028 * Math.exp(-(w - 1) * ARRIVE / .07) * Math.sin((w - 1) * ARRIVE * 48) : 0; p.save(); p.translate(x + l / 2 + 30 * (1 - k), y + h / 2 - MONTE - 160 * (1 - k * k)); p.rotate(-.10 * (1 - k)); p.scale(z + apres, z - apres); p.drawImage(V.plaque, -l / 2, -h / 2); p.restore();
  }
  p.restore();
  if (gros) { const cx = 540, cy = 905; g.globalAlpha = 1; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium'; g.drawImage(TAMPON!, cx - (cx + MX) * F.z + F.dx, cy - (cy + MY) * F.z + F.dy, (1080 + 2 * MX) * F.z, (1920 + 2 * MY) * F.z); }
  return {coupes: I.coupes, pixels: I.pixels, fini: w >= 1};
};
/** pour les contrôles : tout ce qui se calcule sans peindre */
export const mecaniquePixels = {choisir, adresses, instant, cadre, contact, FINI, AVANCE, TOMBE, ARRIVE};

/** La vidéo entière (un seul plan, de 0 à la durée de config.json). La question, la réponse et la chute se changent ici sans refaire le calcul. */
export const Pixels: React.FC<{question?: string; reponse?: string; chute?: string}> = ({question, reponse, chute}) => {
  const S = useDonnees<ScenePixels>('pixels.json'), octets = useOctets('pixels.bin'), f = useCurrentFrame(), t = f / IPS, A = S ? adresses(S) : [], images = useImages(A), places = usePlaces(), polices = usePolicesA(), pret = S !== null && octets !== null && images && places && polices, c = useRef<HTMLCanvasElement>(null), fait = useRef(''), [h] = useState(() => delayRender('la table se prépare')), [dit, dire] = useState<Vu | null>(null);
  const q = question || S?.question || '', r = chute || S?.chute || reponse || S?.reponse || '';
  useLayoutEffect(() => { if (!pret || !c.current) return; const cle = `${f}|${q}|${r}`; if (fait.current === cle) return; const v = peindrePixels(c.current.getContext('2d', {alpha: false})!, S!, octets!, Math.min(t, S!.duree - .001), f, q, r); fait.current = cle; if (!dit || dit.coupes !== v.coupes || dit.pixels !== v.pixels || dit.fini !== v.fini) dire(v); });
  useEffect(() => { if (fait.current) continueRender(h); });
  const T = S ? TABLES[choisir(S).nom] : null, R = T ? reperes(T) : null, D = pret && dit && T ? (dit.fini ? lignesReponse(r, T) : lignesQuestion(q, T)) : null;
  return <AbsoluteFill style={{background: '#e9ddd2'}}>
    <canvas ref={c} width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920}} />
    {D && R && T && dit && <>
      <Mots x={R.titre.x} y={R.titre.y} texte={D.lignes.map((l) => l.join(' ')).join('\n')} police={dit.fini ? BRICOLAGE : T.encre.police} taille={D.T * R.titre.k} pas={.98} graisse={dit.fini ? 800 : T.encre.graisse} />
      <Mots x={R.coupes.x} y={R.coupes.y} texte={LIBELLES[0]} police={BRICOLAGE} taille={TAILLE_LIBELLE * R.coupes.k} graisse={800} /><Mots x={R.pixels.x} y={R.pixels.y} texte={LIBELLES[1]} police={BRICOLAGE} taille={TAILLE_LIBELLE * R.pixels.k} graisse={800} />
      <Mots x={R.nc.x} y={R.nc.y} texte={String(dit.coupes)} police="Inter" taille={80 * R.nc.k} graisse={900} /><Mots x={R.np.x} y={R.np.y} texte={String(dit.pixels)} police="Inter" taille={80 * R.np.k} graisse={900} />
    </>}
  </AbsoluteFill>;
};
