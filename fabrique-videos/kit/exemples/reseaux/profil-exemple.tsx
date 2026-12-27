// EXEMPLE DE NIVEAU (jamais à recopier) : la photo de profil d'une chaîne d'histoires vraies qui font peur, « Minuit Moins Une ».
// Un seul signe fort, lisible dans un rond de 40 pixels : une horloge-lune qui marque minuit moins une.
// De la vraie matière au lieu d'un dessin plat : quatre étages de papier découpé, une lune modelée, des aiguilles posées dessus, chacun
// avec sa vraie ombre (<Argile> sculpte tout ce qu'on dessine dedans). Deux ou trois couleurs, aucun texte, ni halo ni lueur.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Argile} from '../pate';

const C = 400, au = (a: number, r: number): [number, number] => { const q = (a - 90) * Math.PI / 180; return [C + Math.cos(q) * r, C + Math.sin(q) * r]; };
/** un trou au bord festonné, comme un nuage découpé aux ciseaux */
const nuage = (r: number, n: number, creux: number, tour: number) => { let d = ''; for (let i = 0; i <= n; i++) { const [x, y] = au(tour + i * 360 / n, r); d += i ? ` A ${creux} ${creux} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}` : `M ${x.toFixed(1)} ${y.toFixed(1)}`; } return d + ' Z'; };
const feuille = (trou: string) => `M -40 -40 H 840 V 840 H -40 Z ${trou}`;
const aiguille = (a: number, long: number, gros: number, bout: number) => { const [x, y] = au(a, long), [u, v] = au(a + 180, 46); return <g><path d={`M ${u} ${v} L ${x} ${y}`} stroke="#f0b73e" strokeWidth={gros} strokeLinecap="round" fill="none" /><circle cx={x} cy={y} r={bout} fill="#f0b73e" /></g>; };

export const APERCU: React.FC = () => (
	<AbsoluteFill>
		<Argile viewBox="0 0 800 800" largeur={800} hauteur={800} matiere="papier" fixe>
			<rect x={-40} y={-40} width={880} height={880} fill="#5563b4" />
			{/* trois feuilles trouées, de plus en plus sombres en venant vers nous : on regarde au fond de la nuit */}
			<g data-bloc="44"><path d={feuille(nuage(340, 11, 112, 8))} fillRule="evenodd" fill="#38438f" /></g>
			<g data-bloc="44"><path d={feuille(nuage(372, 9, 150, 30))} fillRule="evenodd" fill="#252c68" /></g>
			{/* les douze heures */}
			{Array.from({length: 12}, (_, i) => { const [x, y] = au(i * 30, 296), [u, v] = au(i * 30, i ? 308 : 322); return <path key={i} d={`M ${x} ${y} L ${u} ${v}`} stroke={i ? '#dfe3ff' : '#f0b73e'} strokeWidth={i ? 17 : 27} strokeLinecap="round" />; })}
			{/* la lune : un croissant bien rond, en pâte, avec ses cratères */}
			<g data-matiere="pate" data-bloc="22">
				<path d="M 470 148 A 262 262 0 1 0 652 470 A 214 214 0 1 1 470 148 Z" fill="#f7e6b6" />
				{([[214, 330, 26], [262, 496, 36], [356, 590, 22], [196, 432, 15]] as const).map(([x, y, r], i) => <g key={i}><circle cx={x} cy={y} r={r} fill="#c9a764" data-argile="plat" /><circle cx={x + r * .13} cy={y + r * .15} r={r * .84} fill="#ead8a2" data-argile="plat" /></g>)}
			</g>
			{/* minuit moins une */}
			<g data-matiere="vinyle" data-bloc="18">{aiguille(-1, 140, 38, 0)}{aiguille(-6, 238, 25, 0)}<circle cx={C} cy={C} r={34} fill="#f0b73e" /><circle cx={C} cy={C} r={13} fill="#7a4a12" /></g>
			<g data-bloc="44"><path d={feuille(nuage(404, 13, 108, 0))} fillRule="evenodd" fill="#141840" /></g>
		</Argile>
	</AbsoluteFill>
);
