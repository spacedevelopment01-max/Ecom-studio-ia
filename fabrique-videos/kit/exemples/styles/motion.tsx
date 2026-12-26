// Exemple complet du style « motion » (« Le graphique animé ») : le motion design, plan par plan (environ 31 s).
// Une vraie vidéo suit recettes/styles/motion.md : un fait qui se montre mieux qu'il ne se raconte (une échelle, une
// comparaison, une proportion, des étapes), chaque chiffre vérifié ; les mots-clés tombent avec la voix ; rien n'est figé.
// config.json : "sousTitres": "bas". Les temps de chaque plan viennent de phrases.txt (ici : une voix d'environ 31 s).
import React from 'react';
import {useT} from '../formats/base';
import {PlanMotion, Mots, Defile, Titre3D, IconeTrait, Pastille, Fleche, Trace, Camera, Couche, Anime, Volet, Anneau, Frise, Partage,
	Particules, FinMotion, Morph, avance, mixCouleur} from '../formats';

// un dessin propre à cette vidéo, dans l'esprit du style : formes plates, aplats, une ombre douce
const Soleil: React.FC<{x: number; y: number; r: number; eteint?: number}> = ({x, y, r, eteint = 0}) => {
	const t = useT(), c = mixCouleur('#ffc93c', '#4a4f6a', eteint);
	return (
		<svg width={r * 4} height={r * 4} viewBox="-2 -2 4 4" style={{position: 'absolute', left: x - r * 2, top: y - r * 2, overflow: 'visible'}}>
			<defs><radialGradient id="halo"><stop offset="0.55" stopColor="#ffd23f" stopOpacity={0.55} /><stop offset="1" stopColor="#ffd23f" stopOpacity={0} /></radialGradient></defs>
			<circle r={1.9} fill="url(#halo)" opacity={1 - eteint} />
			<g transform={`rotate(${t * 20})`} opacity={1 - eteint}>
				{Array.from({length: 12}, (_, i) => <rect key={i} x={-0.07} y={-1.45} width={0.14} height={0.32} rx={0.07} fill={c} transform={`rotate(${i * 30})`} />)}
			</g>
			<circle r={1} fill={c} />
			<circle cx={-0.3} cy={-0.3} r={0.35} fill="#ffffff" opacity={0.25 * (1 - eteint)} />
		</svg>
	);
};
const Terre: React.FC<{x: number; y: number; r: number}> = ({x, y, r}) => (
	<svg width={r * 2} height={r * 2} viewBox="-1 -1 2 2" style={{position: 'absolute', left: x - r, top: y - r, filter: 'drop-shadow(0 16px 24px rgba(0,0,0,.35))'}}>
		<circle r={1} fill="#4d9de0" />
		<path d="M-0.6 -0.5 q0.3 -0.2 0.5 0 t0.3 0.3 q-0.2 0.3 -0.5 0.2 z M0.2 0.2 q0.3 -0.1 0.45 0.15 t-0.1 0.4 q-0.3 0 -0.35 -0.25 z" fill="#3ddc97" />
	</svg>
);

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : à l'image 0, le Soleil, son rayon déjà sur la main et les mots-clés en grand (« La lumière du Soleil qui
	// touche ta peau, là, elle est partie il y a huit minutes. »)
	[0, 2.4, () => (
		<PlanMotion motif="formes">
			<Soleil x={250} y={560} r={130} />
			<Trace d="M 440 700 L 730 900" t0={-0.6} duree={0.5} couleur="#ffd23f" epaisseur={14} pointille />
			<Pastille e="🖐️" x={820} y={960} taille={230} t0={-0.4} couleur="#ff9f1c" />
			<Mots texte="Partie il y a *8 minutes*" y={1100} t0={-1} pas={0.1} taille={104} mode="monte" />
		</PlanMotion>
	)],
	[2.4, 4.6, () => (
		<PlanMotion clair motif="points">
			<Anneau valeur={8 / 60} y={600} r={250} t0={0.1} duree={1.3} couleur="#ff5d73" />
			<IconeTrait nom="horloge" x={540} y={600} taille={330} rond="#ff5d73" t0={-0.15} />
			<Defile a={8} y={930} t0={0} duree={1.2} apres="minutes" legende="de retard" taille={250} />
		</PlanMotion>
	)],
	// la caméra voyage du Soleil à la Terre dans une grande scène ; les étoiles lointaines bougent moins (profondeur)
	[4.6, 7.6, () => (
		<PlanMotion motif="uni">
			<Camera largeur={1080} hauteur={4200} cles={[[0, 540, 700, 1], [2.2, 540, 3500, 1], [3, 540, 3500, 1.05]]}>
				<Couche profondeur={0.4}>
					{Array.from({length: 40}, (_, i) => <div key={i} style={{position: 'absolute', left: (i * 263) % 1080, top: (i * 977) % 4200, width: 6, height: 6, borderRadius: 9, background: '#ffffff', opacity: 0.5}} />)}
				</Couche>
				<Soleil x={540} y={620} r={170} />
				<Trace d="M 540 900 C 300 1800, 800 2600, 540 3300" duree={2.2} couleur="#ffd23f" epaisseur={10} pointille />
				<Terre x={540} y={3480} r={150} />
			</Camera>
			{/* `fond` : le chiffre garde sa pastille, le Soleil et la trace passent derrière sans le gêner */}
			<Defile a={150} y={330} t0={-0.2} duree={2.2} apres="millions de km" taille={150} fond />
		</PlanMotion>
	)],
	// la vitesse : le chiffre frappé comme un tampon, des grains de lumière qui filent du Soleil à la Terre sans arrêt
	[7.6, 10.6, () => (
		<PlanMotion clair motif="grille" couleur="#fff4d6">
			<IconeTrait nom="eclair" x={540} y={300} taille={170} t0={0} rond="#ff9f1c" />
			<Mots texte="*300 000* km" y={520} t0={0.1} mode="tampon" taille={150} />
			<Mots texte="par seconde" y={720} t0={0.6} mode="flou" taille={84} police="texte" />
			{/* la piste de la lumière, du Soleil à la Terre : des traits de vitesse et des grains de lumière qui partent sans arrêt */}
			{Array.from({length: 14}, (_, i) => 0.1 + i * 0.2).map((d, i) => (
				<Anime key={i} de={{x: -1000}} vers={{x: 1000}} t0={d} duree={0.42} courbe="lin" trainee>
					<div style={{position: 'absolute', left: 300 + (i % 3) * 120, top: 880 + ((i * 7) % 6) * 74, width: 200 + (i % 2) * 140, height: 10, borderRadius: 9, background: i % 2 ? '#ff9f1c' : '#ffd23f', opacity: 0.7}} />
				</Anime>
			))}
			<Trace d="M 200 1070 L 880 1070" duree={0.5} t0={0.2} couleur="#ff9f1c" epaisseur={8} pointille />
			{[0.3, 0.8, 1.3, 1.8, 2.3].map((d, i) => (
				<Anime key={'l' + i} de={{x: -340, o: 1}} vers={{x: 340, o: 0.3}} t0={d} duree={0.5} courbe="lin" trainee>
					<div style={{position: 'absolute', left: 495, top: 1025, width: 90, height: 90, borderRadius: 99, background: '#fff3b0', boxShadow: '0 0 40px 18px #ffd23f, 0 0 90px 40px rgba(255,159,28,.4)'}} />
				</Anime>
			))}
			<Soleil x={150} y={1070} r={95} />
			<Terre x={940} y={1070} r={90} />
			<Particules type="etincelles" x={900} y={1070} t0={0.85} nombre={22} />
		</PlanMotion>
	)],
	// le trajet qui se remplit pendant que la voix parle, puis le chiffre qui surprend, en relief ; le plan se ferme sur un balayage
	[10.6, 15.2, () => (
		<PlanMotion motif="rayons">
			<Mots texte="Et pourtant…" y={330} t0={-0.3} mode="glisse" taille={96} />
			<Titre3D texte="8 MIN 20" y={490} t0={0.9} taille={210} />
			<Anneau valeur={1} y={1010} r={230} t0={-0.1} duree={3.9} texte="☀️ → 🌍" legende="le trajet" />
			<Volet sens="couvre" t0={4.25} type="balaye" />
		</PlanMotion>
	)],
	// le retournement : le Soleil s'éteint… et tu ne le vois pas
	[15.2, 19.6, () => {
		const t = useT();
		return (
			<PlanMotion motif="formes">
				<Volet sens="decouvre" t0={0} type="balaye" />
				<Soleil x={540} y={720} r={190} eteint={avance(t, 1.2, 1.2, 'douce')} />
				<Mots texte="S'il *s'éteignait*…" y={1000} t0={0.5} mode="flou" taille={110} />
				<IconeTrait nom="oeil" x={540} y={1210} taille={130} t0={2.6} />
			</PlanMotion>
		);
	}],
	// la frise : il s'éteint à 0, tu le vois à 8 minutes
	[19.6, 23.2, () => (
		<PlanMotion clair motif="points">
			<Mots texte="Il brille *encore*" y={350} t0={-0.25} mode="lettres" taille={120} />
			<Frise y={620} hauteur={560} etapes={[[0.1, '0 min', 'Il s’éteint'], [1.4, '4 min', 'Il brille encore'], [2.2, '8 min', 'Le noir']]} />
			<IconeTrait nom="soleil" x={880} y={880} taille={170} t0={1.3} rond="#ff9f1c" />
		</PlanMotion>
	)],
	// la comparaison : la Lune contre le Soleil
	[23.2, 26.8, () => (
		<PlanMotion motif="grille">
			<Partage titreG="La Lune" titreD="Le Soleil" t0={-0.2} y={380} hauteur={620}
				gauche={<><Pastille e="🌙" x={235} y={205} taille={270} t0={0} /><Mots texte="*1* seconde" y={360} t0={0.7} taille={66} largeur={440} x={15} /></>}
				droite={<><Soleil x={235} y={205} r={100} /><Mots texte="*8* minutes" y={360} t0={1.6} taille={66} largeur={440} x={15} /></>} />
		</PlanMotion>
	)],
	// la chute : une forme qui se transforme (le Soleil devient étoile), la phrase en grand, des étoiles autour
	[26.8, 28.6, () => (
		<PlanMotion motif="uni">
			<Particules type="etoiles" x={540} y={760} t0={-0.2} nombre={40} />
			<Pastille e="🔭" x={540} y={720} taille={330} t0={-0.2} couleur="#4d9de0" />
			<Mots texte="Quand tu regardes *le ciel*" y={1000} t0={-0.2} mode="flou" taille={108} largeur={800} />
		</PlanMotion>
	)],
	[28.6, 32, () => (
		<PlanMotion motif="uni">
			<Morph formes={['rond', 'etoile']} temps={[0, 1.0]} couleurs={['#ffc93c', '#ffffff']} x={540} y={440} taille={330} />
			<FinMotion texte="Tu regardes toujours *le passé*" t0={-0.2} confettis={false} />
			<Particules type="etoiles" x={540} y={440} t0={1.0} nombre={24} />
		</PlanMotion>
	)],
];
