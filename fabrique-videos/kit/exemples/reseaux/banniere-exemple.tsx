// EXEMPLE DE NIVEAU (jamais à recopier) : la bannière YouTube de « Minuit Moins Une » (2560 × 1440).
// Tout ce qui compte (nom, phrase) tient dans la zone visible partout : 1546 × 423 au centre (x 507 à 2053, y 508 à 931).
// Autour : un vrai décor, en plusieurs plans (ciel, lune, brume, forêts), qui peut être coupé sans rien perdre.
import React from 'react';
import {AbsoluteFill} from 'remotion';

const W = 2560, H = 1440;
const hasard = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ETOILES = Array.from({length: 260}, (_, i) => ({x: hasard(i) * W, y: hasard(i + 999) * 820, r: 0.7 + hasard(i + 5) * 2, o: 0.2 + hasard(i + 17) * 0.7}));
/** une rangée de sapins en silhouette (un seul chemin), du sol jusqu'en bas */
const foret = (graine: number, sol: number, hMin: number, hMax: number, pas: number) => {
	let d = `M0 ${H} L0 ${sol} `;
	for (let x = -40, k = 0; x < W + 80; x += pas * (0.7 + hasard(graine + k) * 0.6), k++) {
		const h = hMin + hasard(graine + k * 3) * (hMax - hMin), l = h * 0.26;
		d += `L${x - l} ${sol} L${x - l * 0.55} ${sol - h * 0.38} L${x - l * 0.8} ${sol - h * 0.38} L${x - l * 0.35} ${sol - h * 0.7} L${x - l * 0.55} ${sol - h * 0.7} L${x} ${sol - h} L${x + l * 0.55} ${sol - h * 0.7} L${x + l * 0.35} ${sol - h * 0.7} L${x + l * 0.8} ${sol - h * 0.38} L${x + l * 0.55} ${sol - h * 0.38} L${x + l} ${sol} `;
	}
	return d + `L${W} ${sol} L${W} ${H} Z`;
};

export const APERCU: React.FC = () => (
	<AbsoluteFill>
		<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
			<defs>
				<linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#04050d" /><stop offset="0.45" stopColor="#121539" /><stop offset="0.72" stopColor="#2b2556" /><stop offset="1" stopColor="#3a2c5c" /></linearGradient>
				<radialGradient id="lune" cx="0.4" cy="0.36" r="0.7"><stop offset="0" stopColor="#fffaf0" /><stop offset="0.65" stopColor="#f3e3b3" /><stop offset="1" stopColor="#cdb070" /></radialGradient>
				<radialGradient id="halo" cx="0.5" cy="0.5" r="0.5"><stop offset="0.3" stopColor="#f5e2a8" stopOpacity="0.35" /><stop offset="1" stopColor="#f5e2a8" stopOpacity="0" /></radialGradient>
				<linearGradient id="brume" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b9b2e0" stopOpacity="0" /><stop offset="0.5" stopColor="#b9b2e0" stopOpacity="0.32" /><stop offset="1" stopColor="#b9b2e0" stopOpacity="0" /></linearGradient>
				<radialGradient id="voile" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#04050d" stopOpacity="0.6" /><stop offset="0.6" stopColor="#04050d" stopOpacity="0.3" /><stop offset="1" stopColor="#04050d" stopOpacity="0" /></radialGradient>
				<filter id="flou" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="18" /></filter>
				<filter id="lueurTexte" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="14" /></filter>
			</defs>
			<rect width={W} height={H} fill="url(#ciel)" />
			{ETOILES.map((e, i) => <circle key={i} cx={e.x} cy={e.y} r={e.r} fill="#fff" opacity={e.o} />)}
			{/* la lune, à droite, avec son halo */}
			<circle cx={2230} cy={400} r={460} fill="url(#halo)" />
			<circle cx={2230} cy={400} r={175} fill="url(#lune)" />
			<circle cx={2180} cy={360} r={24} fill="#cdb070" opacity="0.25" /><circle cx={2270} cy={460} r={36} fill="#cdb070" opacity="0.2" /><circle cx={2285} cy={355} r={14} fill="#cdb070" opacity="0.25" />
			{/* trois plans de forêt, de plus en plus sombres, et la brume entre eux */}
			<path d={foret(1, 1090, 150, 260, 70)} fill="#2a2450" />
			<rect x={0} y={930} width={W} height={240} fill="url(#brume)" filter="url(#flou)" />
			<path d={foret(50, 1180, 220, 380, 95)} fill="#181634" />
			<rect x={0} y={1080} width={W} height={220} fill="url(#brume)" filter="url(#flou)" opacity="0.8" />
			<path d={foret(200, 1330, 300, 520, 130)} fill="#07070f" />
			{/* le texte, dans la zone visible partout, sur un voile qui le rend lisible */}
			<ellipse cx={1280} cy={700} rx={1050} ry={330} fill="url(#voile)" />
			<text x={600} y={585} fontFamily="Instrument Sans" fontWeight={700} fontSize={40} letterSpacing={14} fill="#e8c86a">23 H 59 · HISTOIRES VRAIES</text>
			<text x={594} y={740} fontFamily="Caladea" fontWeight={700} fontSize={170} fill="#f6e7bd" filter="url(#lueurTexte)" opacity="0.55">Minuit Moins Une</text>
			<text x={594} y={740} fontFamily="Caladea" fontWeight={700} fontSize={170} fill="#fbf1d6">Minuit Moins Une</text>
			<text x={600} y={830} fontFamily="Instrument Sans" fontWeight={400} fontSize={50} fill="#c9c3ea">Celles qu’on se raconte à voix basse, une par soir.</text>
		</svg>
	</AbsoluteFill>
);
