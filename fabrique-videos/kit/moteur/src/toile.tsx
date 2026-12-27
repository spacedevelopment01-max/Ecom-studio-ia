// 3.34 : une toile peinte une seule fois, puis seulement déplacée (le tableau d'enquête, les archives du décryptage) : c'est ce qui garde le montage rapide.
import React, {createContext, useContext, useLayoutEffect, useRef, useState} from 'react';
import {attendreImages} from './pate';
import {TITRES_DOS, adressesOutil, empreinte, outil, type Pinceau} from './papiers';

/** à combien de points par point d'écran on peint : 1 d'habitude, plus quand la caméra est tout près, moins quand elle montre le tableau entier */
export const Regie = createContext<{res: number}>({res: 1});
export type Zone = {x: number; y: number; l: number; h: number};
/** `cle` : ce qui est peint (une autre clé : tout est repeint, `depuis` = -1) ; `suite` : des lettres qui s'ajoutent, sans rien refaire ; `local` : la toile se déplace sans se repeindre */
export const Toile: React.FC<Zone & {cle: string; suite?: number; images?: string[]; peindre: (g: Pinceau, depuis: number) => void; opaque?: boolean; local?: boolean; style?: React.CSSProperties}> = ({x, y, l, h, cle, suite = 0, images = [], peindre, opaque, local, style}) => {
	const {res} = useContext(Regie), r = useRef<HTMLCanvasElement>(null), fait = useRef<{cle: string; suite: number} | null>(null), [, encore] = useState(0);
	const X = Math.floor(x), Y = Math.floor(y), L = Math.max(1, Math.ceil(l)), H = Math.max(1, Math.ceil(h)), k = `${cle}|${local ? '' : `${X}|${Y}`}|${L}|${H}|${res}`;
	useLayoutEffect(() => {
		const c = r.current; if (!c || !attendreImages(images, () => encore((n) => n + 1))) return;
		const f = fait.current; if (f && f.cle === k && f.suite === suite) return;
		const g = c.getContext('2d', {alpha: !opaque})!, neuf = !f || f.cle !== k || f.suite > suite, w = Math.max(1, Math.round(L * res)), v = Math.max(1, Math.round(H * res));
		if (neuf) { if (c.width !== w || c.height !== v) { c.width = w; c.height = v; } else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, v); } }
		g.setTransform(res, 0, 0, res, local ? 0 : -X * res, local ? 0 : -Y * res); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; peindre(g, neuf ? -1 : f!.suite); fait.current = {cle: k, suite};
	});
	return <canvas ref={r} width={1} height={1} style={{position: 'absolute', left: X, top: Y, width: L, height: H, ...style}} />;
};
/** les mots peints sur une toile, invisibles mais à leur place : Clap les relit (un mot coupé, caché, ou sous les boutons d'une application) */
export const Mots: React.FC<{x: number; y: number; texte: string; police: string; taille: number; pas?: number; angle?: number; centre?: boolean; largeur?: number; graisse?: number}> = ({x, y, texte, police, taille, pas = 1.2, angle = 0, centre = true, largeur, graisse}) => (
	<div data-modele="" style={{position: 'absolute', left: x, top: y, transform: `translate(${centre ? -50 : 0}%, -50%) rotate(${angle.toFixed(2)}deg)`, opacity: 0, fontFamily: police, fontSize: taille, fontWeight: graisse, lineHeight: pas, whiteSpace: 'pre', textAlign: centre ? 'center' : 'left', width: largeur}}>{texte}</div>
);
const entre = (x: number) => Math.min(1, Math.max(0, x)), rad = (d: number) => (d * Math.PI) / 180;
/** un tampon de bois tombe, frappe à `a` et repart : son encre reste sur ce qu'il y a dessous, autour de (x, y). `encre={false}` : elle est peinte ailleurs */
export const CoupDeTampon: React.FC<{t: number; a: number; texte: string; x: number; y: number; couleur: string; taille: number; angle: number; fin?: number; encre?: boolean}> = ({t, a, texte, x, y, couleur, taille, angle, fin = 999, encre = true}) => {
	if (t < a - 0.2) return null;
	const e = empreinte(texte, taille, couleur), u = t - a, d = Math.abs(rad(angle)), l = Math.ceil(e.l * Math.cos(d) + e.h * Math.sin(d) + 60), h = Math.ceil(e.h * Math.cos(d) + e.l * Math.sin(d) + 60);
	const p = entre((u + 0.2) / 0.25), s = entre((u - 0.14) / 0.3), loin = u < 0.05 ? 1 - p * p : s * s, k = Math.min(1.75, Math.max(0.9, e.l / 470)), tx = x + loin * 460, ty = y - loin * 1050;
	return (
		<>
			{encre && u >= 0.05 && t < fin + 0.25 && <Toile x={x - l / 2} y={y - h / 2} l={l} h={h} cle={`encre|${texte}|${taille}|${couleur}|${angle}`} style={{opacity: 1 - entre((t - fin) / 0.25)}} peindre={(g) => { g.translate(x, y); g.rotate(rad(angle)); g.globalAlpha = 0.93; g.drawImage(e.c, -e.c.width / 2, -e.c.height / 2); }} />}
			{u >= 0.05 && t < fin && <Mots x={x} y={y + 4} texte={texte} police={TITRES_DOS} taille={taille} pas={1.02} angle={angle} graisse={700} />}
			{u > -0.2 && u < 0.44 && <Toile x={tx - 620} y={ty - 760} l={1260} h={1080} images={adressesOutil('tampon')} cle={`bois|${t.toFixed(3)}`} peindre={(g) => outil(g, 'tampon', tx, ty, {e: k, haut: 300 * loin, tourne: angle * 0.6, force: 1 - loin})} />}
		</>
	);
};
