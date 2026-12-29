// « Trente secondes de vidéo, c'est sept étapes » : le graphique animé de Clap. Un objet par étape, puis les vrais écrans.
import React from 'react';
import {PlanMotion, Mots, Titre3D, Pastille, Defile, Particules, Anime, Bille, ressort, useT} from '../formats';
import {Adresse, Ordi} from './style/commun';

const SEPT = ['💡', '✏️', '🎙️', '🖼️', '🎼', '✂️', '🔍'];
/** les sept étapes en haut : celles qui sont passées gardent leur couleur ; `tout` = toutes validées, l'une après l'autre */
const Suivi: React.FC<{n?: number; tout?: number}> = ({n = 0, tout}) => { const t = useT(); return <>{SEPT.map((e, i) => { const la = tout !== undefined ? t >= tout + i * 0.17 : i < n, k = tout !== undefined ? ressort(t, tout + i * 0.17, 240, 11) : i === n - 1 ? ressort(t, -0.02, 240, 11) : 1; return (
	<div key={e} style={{position: 'absolute', left: 540 + (i - 3) * 128, top: 385, transform: `scale(${la ? (0.6 + 0.4 * k).toFixed(3) : 1})`}}><Bille r={la ? 48 : 30} couleur={la ? (tout !== undefined ? '#2fc46f' : '#ffd42e') : '#8b90a3'} />
		{la && <div style={{position: 'absolute', left: -40, top: -40, width: 80, height: 80, display: 'grid', placeItems: 'center', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: 48, color: tout !== undefined ? '#fff' : '#17130a'}}>{tout !== undefined ? '✓' : i + 1}</div>}</div>); })}</>; };
const Etape: React.FC<{n: number; mot: string; clair?: boolean; motif: 'formes' | 'grille' | 'points' | 'uni'; mode: 'tampon' | 'zoom' | 'ressort' | 'monte'; sens: number}> = ({n, mot, clair, motif, mode, sens}) => (
	<PlanMotion clair={clair} motif={motif}>
		<Suivi n={n} />
		<Anime de={{x: 260 * sens, r: 16 * sens, s: 0.8}} vers={{x: 0, r: 0, s: 1}} t0={-0.06} duree={0.26}><Pastille e={SEPT[n - 1]} x={540} y={790} taille={600} t0={-1} anneau={false} boucle="balance" /></Anime>
		<Mots texte={mot} y={1190} t0={-0.04} mode={mode} taille={n === 7 ? 118 : 158} />
	</PlanMotion>
);
export const PLANS: [number, number, React.FC][] = [
	[0, T(1)-.06, () => (
		<PlanMotion motif="formes">
			<Mots texte="*30 secondes* de vidéo" y={330} t0={-1} mode="monte" taille={86} />
			{SEPT.map((e, i) => <Pastille key={e} e={e} x={[205, 540, 875, 205, 875, 205, 875][i]} y={[640, 600, 640, 930, 930, 1220, 1220][i]} taille={225} t0={i * 0.16 - 0.75} anneau={false} />)}
			<Defile a={7} y={800} t0={R(0,'sept')-.45} duree={0.5} taille={400} legende="étapes" />
		</PlanMotion>
	)],
	[T(1)-.06, T(1,'texte')-.2, () => <Etape n={1} mot="*L’idée*" clair motif="points" mode="tampon" sens={1} />],
	[T(1,'texte')-.2, T(1,'voix')-.2, () => <Etape n={2} mot="*Le texte*" motif="grille" mode="ressort" sens={-1} />],
	[T(1,'voix')-.2, T(1,'images')-.2, () => <Etape n={3} mot="*La voix*" clair motif="formes" mode="tampon" sens={1} />],
	[T(1,'images')-.2, T(1,'musique')-.2, () => <Etape n={4} mot="*Les images*" motif="uni" mode="ressort" sens={-1} />],
	[T(1,'musique')-.2, T(1,'montage')-.2, () => <Etape n={5} mot="*La musique*" clair motif="grille" mode="tampon" sens={1} />],
	[T(1,'montage')-.2, T(1,'vérif')-.2, () => <Etape n={6} mot="*Le montage*" motif="formes" mode="ressort" sens={-1} />],
	[T(1,'vérif')-.2, T(2)-.08, () => <Etape n={7} mot="*La vérification*" clair motif="points" mode="tampon" sens={1} />],
	[T(2)-.08, T(3)-.08, () => (
		<PlanMotion motif="uni">
			<Mots texte="Avec *Clap*, toi, t’en fais…" y={420} t0={-0.2} mode="monte" taille={80} />
			<Titre3D texte="ZÉRO" y={800} t0={R(2,'zéro')-.08} taille={330} profondeur={22} />
			<Particules type="confettis" t0={R(2,'zéro')+.02} y={760} />
		</PlanMotion>
	)],
	[T(3)-.08, T(3,'tu',2)-.08, () => (
		<PlanMotion clair motif="points">
			<Mots texte="Tu choisis *un style*" y={385} t0={-0.1} mode="glisse" taille={92} />
			<Ordi y={560} l={980} t0={-0.1} vues={[[0, 'medias/c-styles-0.jpg', 20, 700, 1240], [R(3,'style')-.08, 'medias/c-styles-1.jpg', 20, 700, 1240], [R(3,'style')+.16, 'medias/c-styles-2.jpg', 20, 700, 1240], [R(3,'style')+.4, 'medias/c-styles-3.jpg', 20, 700, 1240]]} />
		</PlanMotion>
	)],
	[T(3,'tu',2)-.08, T(3,'et')-.08, () => (
		<PlanMotion clair motif="points">
			<Mots texte="Tu choisis *un thème*" y={385} t0={-0.1} mode="glisse" taille={88} />
			<Ordi y={560} l={980} t0={-1} vues={[[0, 'medias/c-themes-0.jpg', 960, 880, 860], [R(3,'thème')-.08, 'medias/c-themes-1.jpg', 960, 880, 860], [R(3,'thème')+.16, 'medias/c-themes-2.jpg', 960, 880, 860], [R(3,'thème')+.4, 'medias/c-themes-3.jpg', 960, 880, 860]]} />
		</PlanMotion>
	)],
	[T(3,'et')-.08, T(4)-.08, () => (
		<PlanMotion motif="grille">
			<Suivi tout={0.12} />
			<Ordi y={560} l={980} t0={-1} vues={[[0, 'medias/p-idee-3.jpg', 20, 700, 1000], [0.6, 'medias/p-voix-2.jpg', 260, 700, 1000], [1.15, 'medias/p-voix-3.jpg', 260, 700, 1000], [1.7, 'medias/p-monter-2.jpg', 560, 700, 1000], [2.25, 'medias/p-fini.jpg', 1180, 700, 1000]]} />
			<Mots texte="Les 7 se font *toutes seules*" y={1330} t0={R(3,'sept')-.1} mode="monte" taille={64} />
			<Mots texte="sur ton ordi" y={1450} t0={R(3,'sur')-.08} mode="monte" taille={76} />
		</PlanMotion>
	)],
	[T(4)-.08, T(5)-.1, () => (
		<PlanMotion clair motif="formes">
			<Mots texte="*Clap*, ça se paie" y={330} t0={-0.1} mode="monte" taille={92} />
			<Pastille e="💳" x={540} y={660} taille={430} t0={-0.1} anneau={false} boucle="balance" />
			<Titre3D texte="1 seule fois" y={985} t0={R(4,'une')-.08} taille={165} />
			<Adresse t0={R(4,'fois')-.05} y={1200} />
		</PlanMotion>
	)],
	[T(5)-.1, T(6)+1.7, () => (
		<PlanMotion motif="formes">
			{['🦊', '🚀', '⚽', '🏰', '🍕', '👻', '🦖', '🧠'].map((e, i) => { const a = (i / 8) * Math.PI * 2 - Math.PI / 2; return <Pastille key={e} e={e} x={540 + 340 * Math.cos(a)} y={850 + 310 * Math.sin(a)} taille={200} t0={i * 0.12 - 0.3} anneau={false} />; })}
			<Titre3D texte="?" y={700} t0={R(5,'quoi')-.35} taille={300} profondeur={20} />
			<Mots texte="Ta *première vidéo* ?" y={290} t0={R(5,'ta')-.1} mode="monte" taille={88} />
			<Adresse t0={R(5,'quoi')+.2} y={1310} />
		</PlanMotion>
	)],
];
