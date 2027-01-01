/* Le combat (style « combat ») : deux géants de matière vivante s'affrontent comme au cinéma. Tout vient de medias/combat.json, écrit par
   outils/physique/combat.py : les combattants, les lieux, la suite des prises sur les temps de la musique. L'image est calculée par
   ../combat (corps sculptés, vrais gestes filmés sur des acteurs, vrais lieux photographiés, lumière, fumée, éclairs), sur le processeur, comme
   tout Clap : rien à installer, rien à payer. Ici on ne fait que la demander image par image et poser les textes dessus. */
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {preparer} from '../combat/scene.js';
import {MATIERES} from '../combat/matieres.js';
import {useDonnees} from './physique';
import {COUVERTURE_A} from './trait';

type Combattant = {nom: string; matiere: string};
export type SceneCombat = {format: 'combat'; version: number; graine: number; temps: number; duree: number; lieux: string[]; combattants: [Combattant, Combattant]; prises: unknown[]; textes: {t: number; d: number; nom: string; qui: number}[]; accroche: string; fin: string};
const W = 1080, H = 1920, PL = 810, PH = 1440, IPS = 30;

const lire = async (n: string) => { const r = await fetch(staticFile(`combat/${n}`)); if (!r.ok) throw new Error(`introuvable : combat/${n}`); return r.arrayBuffer(); };
const image = async (n: string) => {
	const b = await createImageBitmap(new Blob([await lire(n)]), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'}), c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d', {willReadFrequently: true})! as any;
	g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, b.width, b.height).data; const r = {data: d, w: b.width, h: b.height}; b.close(); return r;
};
/** le combat n'est préparé qu'une fois par page ; les images se calculent l'une après l'autre, jamais deux à la fois */
let PRET: {cle: string; film: Promise<any>} | null = null, FILE: Promise<unknown> = Promise.resolve();
const film = (S: SceneCombat) => { const cle = `${S.graine}|${S.duree}|${S.combattants.map((c) => c.matiere)}`; if (PRET?.cle !== cle) PRET = {cle, film: preparer(S as any, lire, image)}; return PRET.film; };

/* ---------- les textes : une police étroite et forte (Oswald, libre de droits) ---------- */
let POLICE: Promise<void> | null = null;
const police = () => POLICE || (POLICE = new FontFace('Oswald', `url(${staticFile('polices/Oswald-variable.ttf')})`, {weight: '200 700'}).load().then((p) => { (document.fonts as any).add(p); }));
const usePolice = () => { const [h] = useState(() => delayRender('police du combat')), [pret, setPret] = useState(false); useEffect(() => { police().then(() => setPret(true), (e) => cancelRender(e)); }, []); useEffect(() => { if (pret) continueRender(h); }, [pret, h]); return pret; };

const clair = (m: string) => { const h = ((MATIERES as any)[m]?.aura?.[1] as string) || '#ffffff', v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return `rgb(${v.map((x) => Math.round(x + (255 - x) * 0.20)).join(',')})`; };
const sans = (s: string) => s.toLowerCase().replace(/[’']/g, '’');
/** la phrase en capitales, en lignes courtes ; le nom de chaque combattant prend la couleur de sa puissance */
function lignes(texte: string, C: Combattant[], max: number) {
	const mots = texte.trim().split(/\s+/).map((m) => ({m, c: ''}));
	for (const c of C) { const n = sans(c.nom).split(/\s+/); for (let i = 0; i + n.length <= mots.length; i++) if (n.every((x, j) => sans(mots[i + j].m).replace(/[.,!?:]+$/, '') === x)) { for (let j = 0; j < n.length; j++) mots[i + j].c = clair(c.matiere); break; } }
	const L: {m: string; c: string}[][] = [[]]; let l = 0;
	for (const x of mots) { const fin = /[.!?:]$/.test(x.m), seul = /^[!?:]$/.test(x.m); if (l && l + x.m.length + 1 > max && !seul) { L.push([]); l = 0; } L[L.length - 1].push(x); l += x.m.length + 1; if (fin && x !== mots[mots.length - 1] && !/^[!?:]$/.test(mots[mots.indexOf(x) + 1]?.m || '')) { L.push([]); l = 0; } }
	return L.filter((x) => x.length);
}
const OMBRE = '0 3px 0 rgba(0,0,0,.55), 0 0 26px rgba(0,0,0,.55), 0 0 4px rgba(0,0,0,.9)';
const Titre: React.FC<{texte: string; C: Combattant[]; u: number; y: number}> = ({texte, C, u, y}) => {
	const L = useMemo(() => lignes(texte, C, 17), [texte, C]), large = Math.max(...L.map((l) => l.reduce((a, x) => a + x.m.length + 1, -1))), T = Math.min(112, Math.round(1900 / Math.max(10, large))), k = 1 + 0.10 * Math.exp(-u * 16);
	return <div style={{position: 'absolute', left: 60, right: 60, top: y, textAlign: 'center', fontFamily: 'Oswald, Impact, sans-serif', fontWeight: 700, fontSize: T, lineHeight: 1.12, textTransform: 'uppercase', color: '#fff', textShadow: OMBRE, transform: `scale(${k.toFixed(4)})`, letterSpacing: '-0.01em'}}>
		{L.map((l, i) => <div key={i} style={{whiteSpace: 'nowrap'}}>{l.map((x, j) => <span key={j} style={x.c ? {color: x.c} : undefined}>{(j ? (/^[!?:]$/.test(x.m) ? '\u00a0' : ' ') : '') + x.m}</span>)}</div>)}
	</div>;
};
/** le nom d'un combattant, en bas, pendant qu'on voit son visage */
const Nom: React.FC<{nom: string; couleur: string; u: number; d: number}> = ({nom, couleur, u, d}) => {
	const e = 1 - Math.pow(1 - Math.min(1, u / 0.16), 3), s = Math.max(0, (u - d + 0.10) / 0.10), T = Math.min(170, Math.round(1900 / Math.max(8, nom.length)));
	return <div style={{position: 'absolute', left: 84, top: 1270, opacity: 1 - s, transform: `translateX(${((1 - e) * -90).toFixed(1)}px)`}}>
		<div style={{width: 150 * e, height: 10, background: couleur, marginBottom: 14, boxShadow: '0 0 12px rgba(0,0,0,.5)'}} />
		<div style={{fontFamily: 'Oswald, Impact, sans-serif', fontWeight: 700, fontSize: T, lineHeight: 1.05, textTransform: 'uppercase', color: '#fff', textShadow: OMBRE, whiteSpace: 'nowrap', letterSpacing: '-0.01em'}}>{nom}</div>
	</div>;
};

/** `accroche` et `fin` se changent ici sans refaire le calcul */
export const Combat: React.FC<{accroche?: string; fin?: string}> = ({accroche, fin}) => {
	const S = useDonnees<SceneCombat>('combat.json'), polices = usePolice(), f = useCurrentFrame(), toile = useRef<HTMLCanvasElement>(null), t = f / IPS;
	useLayoutEffect(() => {
		if (!S) return; const h = delayRender(`combat, image ${f}`, {timeoutInMilliseconds: 280000}); let vivant = true;
		FILE = FILE.then(async () => {
			if (!vivant) return; const F = await film(S), px: Uint8ClampedArray = await F.image(Math.min(t, S.duree - 1e-3), PL, PH); if (!vivant || !toile.current) return;
			const o = new OffscreenCanvas(PL, PH); (o.getContext('2d')! as any).putImageData(new ImageData(new Uint8ClampedArray(px), PL, PH), 0, 0);
			const g = toile.current.getContext('2d', {alpha: false})!; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(o, 0, 0, W, H);
		}).then(() => continueRender(h), (e) => cancelRender(e));
		return () => { vivant = false; continueRender(h); };
	}, [S, f, t]);
	const C = S?.combattants, debut = accroche || S?.accroche || '', question = fin || S?.fin || '', nom = S?.textes.find((x) => t >= x.t && t < x.t + x.d), finT = (S?.duree || 99) - 2.5;
	return <AbsoluteFill style={{background: '#000'}}>
		<canvas ref={toile} width={W} height={H} style={{position: 'absolute', left: 0, top: 0, width: W, height: H}} />
		{S && C && polices && <>
			{(t < 2.45 || COUVERTURE_A) && debut ? <Titre texte={debut} C={C} u={COUVERTURE_A ? 9 : t + 0.2} y={1225} /> : null}
			{nom && !COUVERTURE_A ? <Nom nom={nom.nom} couleur={clair(C[nom.qui].matiere)} u={t - nom.t} d={nom.d} /> : null}
			{t >= finT && !COUVERTURE_A && question ? <Titre texte={question} C={C} u={t - finT} y={1225} /> : null}
		</>}
	</AbsoluteFill>;
};
