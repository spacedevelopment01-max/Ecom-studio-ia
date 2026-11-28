// Le film : assemble les plans de la vidéo courante (src/courante/plans.tsx), la voix, les sous-titres mot par mot,
// la musique et les bruitages (src/courante/config.json). Ce fichier ne change pas d'une vidéo à l'autre.
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, delayRender, continueRender, interpolate, Easing} from 'remotion';
import {PLANS} from './courante/plans';
import minutage from './courante/minutage.json';
import config from './courante/config.json';

const FPS = 30;
type Config = {duree: number; musique?: {fichier: string; volume: number} | null; sons: [number, string, number?][]};
const C = config as unknown as Config;
export const DUREE = Math.round(C.duree * FPS);
const fr = (s: number) => Math.round(s * FPS);

type Mot = {w: string; s: number; e: number};
const MOTS = (minutage as {mots: Mot[]}).mots.map((m) => ({...m, w: m.w.replace(/[«»]/g, '')})).filter((m) => m.w.trim());
const GROUPES: Mot[][] = [];
let g: Mot[] = [];
MOTS.forEach((m, i) => {
	g.push(m);
	if (/[.,!?…:]$/.test(m.w) || g.length >= 3 || (MOTS[i + 1] && MOTS[i + 1].s - m.e > 0.35)) { GROUPES.push(g); g = []; }
});
if (g.length) GROUPES.push(g);

const SousTitres: React.FC = () => {
	const t = useCurrentFrame() / FPS;
	const idx = GROUPES.findIndex((gr, i) => t >= gr[0].s - 0.05 && t < (GROUPES[i + 1] ? Math.min(GROUPES[i + 1][0].s - 0.05, gr[gr.length - 1].e + 0.6) : gr[gr.length - 1].e + 0.6));
	if (idx < 0) return null;
	const gr = GROUPES[idx];
	const k = interpolate(t, [gr[0].s - 0.05, gr[0].s + 0.12], [0.75, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.back(2.5))});
	return (
		<AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'center', paddingTop: 1395}}>
			<div style={{transform: `scale(${k})`, textAlign: 'center', maxWidth: 980, lineHeight: 1.05}}>
				{gr.map((m, i) => (
					<span key={i} style={{fontFamily: 'Lilita', fontSize: 104, color: t >= m.s - 0.03 ? '#FFD23F' : '#ffffff', WebkitTextStroke: '20px #1a0f08', paintOrder: 'stroke fill', margin: '0 12px', display: 'inline-block', textShadow: '0 10px 0 rgba(0,0,0,0.35)'}}>
						{m.w.replace(/[.,:]$/, '')}
					</span>
				))}
			</div>
		</AbsoluteFill>
	);
};

export const Film: React.FC = () => {
	const [h] = useState(() => delayRender('police'));
	useEffect(() => {
		const ff = new FontFace('Lilita', `url(${staticFile('Lilita.woff2')})`);
		ff.load().then(() => { (document.fonts as any).add(ff); continueRender(h); }).catch(() => continueRender(h));
	}, [h]);
	const mus = C.musique === undefined ? {fichier: 'sons/marche.wav', volume: 0.16} : C.musique;
	return (
		<AbsoluteFill style={{background: '#000'}}>
			{PLANS.map(([a, b, P], i) => (
				<Sequence key={i} from={fr(a)} durationInFrames={Math.max(1, fr(b) - fr(a))}>
					<P />
				</Sequence>
			))}
			<SousTitres />
			<Audio src={staticFile('courante/voix.wav')} />
			{mus && <Audio src={staticFile(mus.fichier)} volume={(f) => interpolate(f, [0, 15, DUREE - 60, DUREE], [0, mus.volume, mus.volume, 0], {extrapolateRight: 'clamp'})} />}
			{C.sons.map(([s, n, v], i) => (
				<Sequence key={'s' + i} from={fr(s)} durationInFrames={fr(1.5)}>
					<Audio src={staticFile(`sons/${n}.wav`)} volume={v ?? 0.45} />
				</Sequence>
			))}
		</AbsoluteFill>
	);
};
