// EXEMPLE DE NIVEAU (jamais à recopier) : la bannière YouTube de « Minuit Moins Une » (2560 × 1440).
// Tout ce qui compte (nom, phrase) tient dans la zone visible partout : 1546 × 423 au centre (x 507 à 2053, y 508 à 931).
// Autour : un vrai décor de papier découpé, étage après étage (la nuit, la lune, trois forêts), qui peut être coupé sans rien perdre.
// <Argile> donne à chaque feuille son épaisseur et sa vraie ombre. Ni halo ni lueur : c'est l'ombre entre les étages qui fait la profondeur.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Argile} from '../pate';

const W = 2560, H = 1440;
const hasard = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** des étoiles : des ronds de papier, jamais derrière les mots */
const ETOILES = Array.from({length: 120}, (_, i) => ({x: hasard(i) * W, y: hasard(i + 999) * 900, r: 3.5 + hasard(i + 5) * 6})).filter((e) => !(e.x > 480 && e.x < 2080 && e.y > 470) && Math.hypot(e.x - 2200, e.y - 380) > 260);
/** un nuage découpé aux ciseaux : des bosses inégales sur un bas presque droit (x, y : son coin en bas à gauche ; l : sa largeur) */
const nuage = (x: number, y: number, l: number, sens = 1) => {
	const P = ([[0, 0], [.12, -.11], [.33, -.2], [.62, -.17], [.86, -.09], [1, 0]] as const).map(([a, b]) => [x + (sens > 0 ? a : 1 - a) * l, y + b * l]); let d = `M ${P[0][0]} ${P[0][1]}`;
	for (let i = 1; i < P.length; i++) { const c = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) * .54; d += ` A ${c} ${c} 0 0 ${sens > 0 ? 1 : 0} ${P[i][0]} ${P[i][1]}`; } return `${d} Q ${x + l / 2} ${y + l * .035} ${P[0][0]} ${P[0][1]} Z`;
};
/** une rangée de sapins en une seule découpe, du sol jusqu'en bas */
const foret = (graine: number, sol: number, hMin: number, hMax: number, pas: number) => {
	let d = `M -60 ${H + 60} L -60 ${sol} `;
	for (let x = -40, k = 0; x < W + 80; x += pas * (0.7 + hasard(graine + k) * 0.6), k++) {
		const h = hMin + hasard(graine + k * 3) * (hMax - hMin), l = h * 0.26;
		d += `L${x - l} ${sol} L${x - l * 0.55} ${sol - h * 0.36} L${x - l * 0.8} ${sol - h * 0.34} L${x - l * 0.38} ${sol - h * 0.68} L${x - l * 0.55} ${sol - h * 0.66} L${x} ${sol - h} L${x + l * 0.55} ${sol - h * 0.66} L${x + l * 0.38} ${sol - h * 0.68} L${x + l * 0.8} ${sol - h * 0.34} L${x + l * 0.55} ${sol - h * 0.36} L${x + l} ${sol} `;
	}
	return d + `L${W + 60} ${sol} L${W + 60} ${H + 60} Z`;
};

export const APERCU: React.FC = () => (
	<AbsoluteFill>
		<Argile viewBox={`0 0 ${W} ${H}`} largeur={W} hauteur={H} matiere="papier" fixe>
			<rect x={-60} y={-60} width={W + 120} height={H + 120} fill="#333d84" />
			{ETOILES.map((e, i) => <circle key={i} cx={e.x} cy={e.y} r={e.r} fill="#f3e6bf" data-argile="fin" />)}
			{/* la lune, à droite : une boule de pâte et ses cratères */}
			<g data-matiere="pate" data-bloc="40">
				<circle cx={2200} cy={380} r={205} fill="#f7e6b6" />
				{([[2108, 352, 52], [2196, 268, 20], [2312, 402, 30], [2236, 372, 14]] as const).map(([x, y, r], i) => <g key={i}><circle cx={x} cy={y} r={r} fill="#c9a764" data-argile="plat" /><circle cx={x + r * .13} cy={y + r * .15} r={r * .84} fill="#ead8a2" data-argile="plat" /></g>)}
			</g>
			{/* des nuages de papier, dont un passe devant la lune */}
			{([[1880, 590, 520, -1, '#4a57a6'], [-150, 330, 860, 1, '#2a3172'], [1080, 200, 560, -1, '#2a3172'], [2130, 130, 760, 1, '#1b2050'], [-260, 170, 700, -1, '#1b2050'], [560, 60, 640, 1, '#1b2050']] as const).map(([x, y, l, sens, c], i) => <g key={i} data-bloc="44"><path d={nuage(x, y, l, sens)} fill={c} /></g>)}
			{/* trois forêts, de plus en plus sombres en venant vers nous */}
			<g data-bloc="40"><path d={foret(1, 1120, 130, 230, 78)} fill="#2a3172" /></g>
			<g data-bloc="44"><path d={foret(50, 1230, 180, 300, 104)} fill="#1b2050" /></g>
			<g data-bloc="48"><path d={foret(200, 1360, 240, 400, 150)} fill="#0e1130" /></g>
			{/* les mots, en relief, dans la zone visible partout */}
			<text x={1280} y={590} textAnchor="middle" fontFamily="Instrument Sans" fontWeight={700} fontSize={46} letterSpacing={12} fill="#f0b73e">23 H 59 · HISTOIRES VRAIES</text>
			<text x={1280} y={772} textAnchor="middle" fontFamily="Caladea" fontWeight={700} fontSize={190} fill="#fbf1d6">Minuit Moins Une</text>
			<text x={1280} y={872} textAnchor="middle" fontFamily="Instrument Sans" fontWeight={400} fontSize={52} fill="#d5daff" data-argile="plat">Celles qu’on se raconte à voix basse, une par soir.</text>
		</Argile>
	</AbsoluteFill>
);
