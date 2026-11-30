// EXEMPLE DE NIVEAU (jamais à recopier) : la photo de profil d'une chaîne d'histoires vraies qui font peur, « Minuit Moins Une ».
// Un seul signe fort, lisible dans un rond de 40 pixels : une horloge-lune qui marque minuit moins une.
// Profondeur (dégradé, halo, étoiles), lumière qui vient d'un côté, deux ou trois couleurs, aucun texte.
import React from 'react';
import {AbsoluteFill} from 'remotion';

const hasard = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ETOILES = Array.from({length: 60}, (_, i) => ({x: hasard(i) * 800, y: hasard(i + 99) * 800, r: 0.6 + hasard(i + 7) * 1.6, o: 0.25 + hasard(i + 3) * 0.6}));

export const APERCU: React.FC = () => {
	const c = 400, R = 250;
	const aiguille = (angle: number, long: number, larg: number) => {
		const a = (angle - 90) * Math.PI / 180;
		return <line x1={c} y1={c} x2={c + Math.cos(a) * long} y2={c + Math.sin(a) * long} stroke="url(#or)" strokeWidth={larg} strokeLinecap="round" />;
	};
	return (
		<AbsoluteFill>
			<svg width={800} height={800} viewBox="0 0 800 800">
				<defs>
					<radialGradient id="ciel" cx="0.42" cy="0.38" r="0.75"><stop offset="0" stopColor="#2a2f6e" /><stop offset="0.55" stopColor="#121538" /><stop offset="1" stopColor="#05060f" /></radialGradient>
					<radialGradient id="lune" cx="0.38" cy="0.34" r="0.7"><stop offset="0" stopColor="#fff7dc" /><stop offset="0.6" stopColor="#f1dfa8" /><stop offset="1" stopColor="#c9a95e" /></radialGradient>
					<radialGradient id="halo" cx="0.5" cy="0.5" r="0.5"><stop offset="0.45" stopColor="#6f6bd8" stopOpacity="0.32" /><stop offset="0.75" stopColor="#f6e3a6" stopOpacity="0.1" /><stop offset="1" stopColor="#f6e3a6" stopOpacity="0" /></radialGradient>
					<linearGradient id="or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe9a8" /><stop offset="1" stopColor="#d4a23c" /></linearGradient>
					<mask id="croissant"><rect width="800" height="800" fill="#fff" /><circle cx={c + 92} cy={c - 64} r={R - 6} fill="#000" /></mask>
					<filter id="lueur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7" /></filter>
				</defs>
				<rect width="800" height="800" fill="url(#ciel)" />
				{ETOILES.map((e, i) => <circle key={i} cx={e.x} cy={e.y} r={e.r} fill="#fff" opacity={e.o} />)}
				<circle cx={c} cy={c} r={R + 110} fill="url(#halo)" />
				{/* la lune en croissant */}
				<circle cx={c} cy={c} r={R} fill="url(#lune)" mask="url(#croissant)" />
				{/* le cadran : 12 traits, celui de minuit plus long */}
				{Array.from({length: 60}, (_, i) => { const a = (i * 6 - 90) * Math.PI / 180, grand = i % 5 === 0, r1 = R + 26, r2 = r1 + (i === 0 ? 34 : grand ? 22 : 9);
					return <line key={i} x1={c + Math.cos(a) * r1} y1={c + Math.sin(a) * r1} x2={c + Math.cos(a) * r2} y2={c + Math.sin(a) * r2} stroke={i === 0 ? '#ffe9a8' : '#e9d9a8'} strokeOpacity={i === 0 ? 1 : grand ? 0.85 : 0.35} strokeWidth={i === 0 ? 9 : grand ? 6 : 3} strokeLinecap="round" />; })}
				{/* les aiguilles : minuit moins une, avec une lueur */}
				<g filter="url(#lueur)" opacity="0.7">{aiguille(-0.5, 150, 22)}{aiguille(-6, 215, 14)}</g>
				{aiguille(-0.5, 150, 20)}{aiguille(-6, 215, 11)}
				<circle cx={c} cy={c} r={17} fill="url(#or)" /><circle cx={c} cy={c} r={7} fill="#3a2a10" />
			</svg>
		</AbsoluteFill>
	);
};
