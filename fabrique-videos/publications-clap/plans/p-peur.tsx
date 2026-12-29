// « Ton ordi vient de s'allumer tout seul » : un petit film d'horreur, et la chute : c'était juste Clap qui faisait la vidéo du jour.
// La chambre, la nuit, est celle du film en vraie 3D (les fichiers « nuit »).
import React from 'react';
import {OffthreadVideo} from 'remotion';
import {PlanPeur, SousTitresPeur} from '../formats';
import {media, useT} from '../formats/base';
import {Adresse, Ordi, monte} from './style/commun';

/** un plan de la chambre en 3D, qui avance doucement vers `vers` */
const Nuit: React.FC<{src: string; depart?: number; vit?: number; z?: [number, number]; vers?: string; duree?: number; allume?: number; mots?: string}> = ({src, depart = 0, vit = 1, z = [1, 1.08], vers = '50% 50%', duree = 4, allume, mots}) => {
	const t = useT(), film = (f: string, o = 1) => <OffthreadVideo src={media(f)} muted startFrom={Math.round(depart * 30)} playbackRate={vit} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: o}} />;
	// l'écran s'allume : il grésille deux fois, puis reste allumé
	const u = allume === undefined ? 0 : t - allume, feu = u < 0 ? 0 : u < 0.07 ? 0.8 : u < 0.16 ? 0.1 : u < 0.24 ? 1 : u < 0.31 ? 0.25 : 1;
	return <><div style={{position: 'absolute', inset: 0, transformOrigin: vers, transform: `scale(${(z[0] + (z[1] - z[0]) * Math.min(1, t / duree)).toFixed(4)})`}}>{film(src)}{allume !== undefined && film('medias/nuit-chambre.mp4', feu)}</div><SousTitresPeur couleur={mots} /></>;
};
/** la porte qui s'ouvre dans le noir : un trait de lumière, puis la lumière tombe sur le sol */
const Porte: React.FC<{pas: number[]; ouvre: number}> = ({pas, ouvre}) => {
	const t = useT(), k = monte(t, ouvre, 1.5), l = 5 + 330 * k, saut = pas.reduce((a, p) => a + (t > p ? Math.exp(-(t - p) * 7) * Math.sin((t - p) * 26) : 0), 0), z = 1 + 0.1 * pas.filter((p) => t > p).length + 0.35 * k, bleu = 0.55 + 0.05 * Math.sin(t * 9) * Math.sin(t * 3.1);
	return (
		<div style={{position: 'absolute', inset: 0, background: '#020308', overflow: 'hidden'}}>
			<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, transformOrigin: '540px 900px', transform: `translateY(${(saut * 9).toFixed(1)}px) scale(${z.toFixed(3)})`}}>
				<defs>
					<linearGradient id="lp" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#dbe9ff" /><stop offset="1" stopColor="#6f9be8" /></linearGradient>
					<linearGradient id="ls" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7ba6ee" stopOpacity="0.75" /><stop offset="1" stopColor="#7ba6ee" stopOpacity="0" /></linearGradient>
					<linearGradient id="mur" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#0a0f1c" /><stop offset="0.5" stopColor="#121a2e" /><stop offset="1" stopColor="#080c17" /></linearGradient>
					<linearGradient id="batt" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#1c2740" /><stop offset="1" stopColor="#0c1220" /></linearGradient>
				</defs>
				<rect x={-300} y={-300} width={1700} height={1640} fill="url(#mur)" />
				<rect x={-300} y={1240} width={1700} height={1000} fill="#05070e" />
				<rect x={336} y={396} width={408} height={848} rx={4} fill="#1a2338" />
				<rect x={360} y={420} width={360} height={820} fill="url(#lp)" opacity={bleu + 0.4 * k} />
				<path d={`M${360 + l} 420 L720 ${420 - 34 * k} L720 ${1240 + 46 * k} L${360 + l} 1240 Z`} fill="url(#batt)" />
				{[[470, 760], [820, 1180]].map(([a, b], i) => { const x0 = 360 + l + (360 - l) * 0.16, x1 = 360 + l + (360 - l) * 0.84; return <path key={i} d={`M${x0} ${a} L${x1} ${a - 20 * k} L${x1} ${b + 24 * k} L${x0} ${b} Z`} fill="none" stroke="#2b3958" strokeWidth={5} opacity={0.8} />; })}
				<circle cx={360 + l + (360 - l) * 0.1} cy={850} r={11} fill="#8d97ad" />
				<path d={`M360 1242 L${360 + l} 1242 L${360 + l * 2.1 + 40} 1920 L${330 - 60 * k} 1920 Z`} fill="url(#ls)" opacity={0.75 * bleu + 0.35 * k} />
			</svg>
			<div style={{position: 'absolute', inset: 0, boxShadow: 'inset 0 0 340px 120px #000'}} />
			<SousTitresPeur />
		</div>
	);
};
const Lune: React.FC<{children?: React.ReactNode}> = ({children}) => <><div style={{position: 'absolute', inset: 0, transformOrigin: '50% 0', transform: 'scale(1.2)'}}><PlanPeur lune={{x: 770, y: 195, r: 54}} ambiance={null} sousTitres={false} zoom={[[0, 1.32], [4, 1.36]]} vers={[540, 0]} /></div>{children}<SousTitresPeur /></>;

export const PLANS: [number, number, React.FC][] = [
	[0, T(0,'Et')-.12, () => <Nuit src="medias/nuit-eteint.mp4" depart={0.3} z={[1.12, 1.24]} vers="42% 66%" duree={1.6} />],
	[T(0,'Et')-.12, T(1)-.1, () => <Nuit src="medias/nuit-eteint.mp4" depart={2.95} vit={1.12} z={[1, 1.03]} allume={R(0,'allumer')} />],
	[T(1)-.1, T(2)-.1, () => <Nuit src="medias/nuit-ecrit.mp4" vit={0.62} z={[1.7, 1.95]} vers="46% 88%" duree={2.4} />],
	[T(2)-.1, T(3)-.1, () => <Nuit src="medias/nuit-raconte.mp4" z={[1.1, 1.25]} vers="50% 56%" />],
	[T(3)-.1, T(4)-.08, () => <Porte pas={[R(3,'Un')+.1, R(3,'Deux')+.1]} ouvre={R(3,'pousses')} />],
	[T(4)-.08, T(4,'et')-.05, () => <Nuit src="medias/nuit-chambre.mp4" depart={5} vit={0.8} z={[1.25, 1.7]} vers="42% 60%" duree={1.4} />],
	[T(4,'et')-.05, T(5)-.1, () => <Lune><Ordi y={400} l={960} t0={-0.35} vues={[[0, 'medias/p-fini.jpg', 1180, 700, 1000]]} /></Lune>],
	// la chute : un grand coup de clap, en pleine lumière
	[T(5)-.1, T(5,'nuit')-.3, () => <Nuit src="medias/nuit-clap.mp4" vit={1.5} z={[1.15, 1.2]} vers="50% 45%" duree={1} mots="#fff" />],
	[T(5,'nuit')-.3, T(5,'écrit')-.12, () => <Nuit src="medias/nuit-cherche.mp4" vit={1.25} z={[1, 1.05]} />],
	[T(5,'écrit')-.12, T(5,'fait')-.19, () => <Nuit src="medias/nuit-ecrit.mp4" depart={0.6} z={[1, 1.06]} duree={0.8} />],
	[T(5,'fait')-.19, T(5,'et')-.04, () => <Nuit src="medias/nuit-raconte.mp4" depart={1.6} z={[1, 1.05]} duree={0.6} />],
	[T(5,'et')-.04, T(6,'ça')-.1, () => <Nuit src="medias/nuit-monte.mp4" depart={0.9} vit={1.06} z={[1, 1]} />],
	[T(6,'ça')-.1, T(7)-.1, () => <Lune><Ordi y={400} l={960} t0={-1} vues={[[0, 'medias/p-fini.jpg', 1180, 700, 1000]]} /><Adresse t0={0} y={1150} /></Lune>],
	[T(7)-.1, T(8)+1.7, () => <Nuit src="medias/nuit-chambre.mp4" depart={0.2} vit={0.8} z={[1.3, 1.12]} vers="42% 66%" />],
];
