// Exemple complet du style « motion » (« Le graphique animé ») : le motion design en relief, plan par plan (environ 31 s).
// Une vraie vidéo suit recettes/styles/motion.md : un fait qui se montre mieux qu'il ne se raconte (une échelle, une
// comparaison, une proportion, des étapes), chaque chiffre vérifié ; les mots-clés tombent avec la voix ; rien n'est figé.
// Ce qu'on montre est grand et vrai : ici, le vrai Soleil, la vraie Terre, la vraie Lune et le vrai ciel. Jamais un petit dessin
// perdu au milieu d'un fond vide, jamais de halo, de rayon ni de lueur derrière les choses.
// config.json : "sousTitres": "bas". Les temps de chaque plan viennent de phrases.txt (ici : une voix d'environ 31 s).
import React from 'react';
import {useT} from '../formats/base';
import {PlanMotion, Mots, Defile, Titre3D, Pastille, Trace, Camera, Anime, Volet, Anneau, Frise, Partage,
	FinMotion, Morph, Astre, Bille, avance} from '../formats';

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : à l'image 0, le Soleil en grand, sa lumière déjà sur la main et les mots-clés (« La lumière du Soleil qui
	// touche ta peau, là, elle est partie il y a huit minutes. »)
	[0, 2.4, () => (
		<PlanMotion motif="formes">
			<Trace d="M 480 640 Q 640 690 760 830" t0={-0.8} duree={0.6} couleur="#ffd23f" epaisseur={16} pointille />
			<Astre nom="soleil" r={350} x={215} y={520} />
			<Pastille e="🖐️" x={815} y={900} taille={400} t0={-0.6} anneau={false} />
			<Mots texte="Partie il y a *8 minutes*" y={1105} t0={-1} pas={0.1} taille={112} mode="monte" />
		</PlanMotion>
	)],
	[2.4, 4.6, () => (
		<PlanMotion clair motif="points">
			<Anneau valeur={8 / 60} y={560} r={290} t0={-0.1} duree={1.4} couleur="#ff5d73" texte="⏰" />
			<Defile a={8} y={945} t0={-0.1} duree={1.2} apres="minutes" legende="de retard" taille={270} />
		</PlanMotion>
	)],
	// la caméra voyage du Soleil à la Terre dans une grande scène, devant le vrai ciel
	[4.6, 7.6, () => (
		<PlanMotion motif="ciel">
			<Camera largeur={1080} hauteur={4400} cles={[[0, 540, 820, 1], [2.2, 540, 3560, 1], [3, 540, 3560, 1.06]]}>
				<Trace d="M 540 1150 C 300 1900, 800 2500, 560 3200" t0={-0.4} duree={2.4} couleur="#ffd23f" epaisseur={15} pointille />
				<Astre nom="soleil" r={520} x={540} y={620} />
				<Astre nom="terre" r={400} x={540} y={3620} tourne={16} />
				<Astre nom="lune" r={78} x={940} y={3190} />
			</Camera>
			{/* `fond` : le chiffre garde sa plaque, le Soleil passe derrière sans le gêner */}
			<Defile a={150} y={330} t0={-0.2} duree={2.2} apres="millions de km" taille={160} fond />
		</PlanMotion>
	)],
	// la vitesse : le chiffre frappé comme un tampon, des grains de lumière qui filent du Soleil à la Terre sans arrêt
	[7.6, 10.6, () => (
		<PlanMotion clair motif="grille">
			<Pastille e="⚡" x={540} y={320} taille={250} t0={-0.2} />
			<Mots texte="*300 000* km" y={490} t0={0.1} mode="tampon" taille={160} />
			<Mots texte="par seconde" y={705} t0={0.6} mode="flou" taille={92} police="texte" />
			{Array.from({length: 36}, (_, i) => i * 0.085 - 0.3).map((d, i) => (
				<Anime key={i} de={{x: -330}} vers={{x: 330}} t0={d} duree={0.55} courbe="lin">
					<div style={{position: 'absolute', left: 540, top: 1050 + [0, 92, -92, 46, -46][(i * 2) % 5]}}><Bille r={[24, 17, 20][i % 3]} couleur="#ffc22e" /></div>
				</Anime>
			))}
			<Astre nom="soleil" r={215} x={150} y={1050} />
			<Astre nom="terre" r={185} x={905} y={1050} lumiere={[-0.85, -0.3, 0.45]} />
		</PlanMotion>
	)],
	// le trajet qui se remplit pendant que la voix parle, puis le chiffre qui surprend, en relief ; le plan se ferme sur un balayage
	[10.6, 15.2, () => (
		<PlanMotion motif="rayons">
			<Anneau valeur={1} y={905} r={300} t0={-0.1} duree={3.9} texte=" " />
			<Astre nom="terre" r={228} x={540} y={905} tourne={20} />
			<Mots texte="Et pourtant…" y={215} t0={-0.3} mode="glisse" taille={100} />
			<Titre3D texte="8 MIN 20" y={335} t0={0.9} taille={225} />
			<Volet sens="couvre" t0={4.25} type="balaye" />
		</PlanMotion>
	)],
	// le retournement : le Soleil s'éteint… et tu ne le vois pas
	[15.2, 19.6, () => {
		const t = useT();
		return (
			<PlanMotion motif="ciel">
				<Astre nom="soleil" r={410} x={540} y={680} eteint={avance(t, 1.2, 1.2, 'douce')} />
				<Mots texte="S'il *s'éteignait*…" y={1170} t0={0.5} mode="flou" taille={106} largeur={820} />
				<Volet sens="decouvre" t0={0} type="balaye" />
			</PlanMotion>
		);
	}],
	// la frise : il s'éteint à 0, tu le vois à 8 minutes
	[19.6, 23.2, () => {
		const t = useT();
		return (
			<PlanMotion clair motif="points">
				<Mots texte="Il brille *encore*" y={300} t0={-0.25} mode="lettres" taille={132} />
				<Frise y={650} hauteur={600} etapes={[[0.1, '0 min', 'Il s’éteint'], [1.4, '4 min', 'Il brille encore'], [2.2, '8 min', 'Le noir']]} />
				<Astre nom="soleil" r={125} x={860} y={650} eteint={avance(t, 2.2, 0.5, 'douce')} />
			</PlanMotion>
		);
	}],
	// la comparaison : la Lune contre le Soleil
	[23.2, 26.8, () => (
		<PlanMotion motif="grille">
			<Partage titreG="La Lune" titreD="Le Soleil" couleurG="#7f8fc4" couleurD="#f2843a" t0={-0.2} y={360} hauteur={800}
				gauche={<><Astre nom="lune" r={185} x={237} y={230} /><Mots texte="*1* seconde" y={500} t0={0.7} taille={74} largeur={450} x={12} /></>}
				droite={<><Astre nom="soleil" r={185} x={237} y={230} /><Mots texte="*8* minutes" y={500} t0={1.6} taille={74} largeur={450} x={12} /></>} />
		</PlanMotion>
	)],
	// la chute : le ciel, puis la phrase en grand au-dessus de la Terre
	[26.8, 28.6, () => (
		<PlanMotion motif="etoiles">
			<Pastille e="🔭" x={540} y={640} taille={620} t0={-0.3} anneau={false} boucle="balance" />
			<Mots texte="Quand tu regardes *le ciel*" y={1060} t0={-0.2} mode="flou" taille={118} largeur={900} />
		</PlanMotion>
	)],
	[28.6, 32, () => (
		<PlanMotion motif="ciel">
			<Astre nom="terre" r={760} x={540} y={2020} tourne={5} lumiere={[-0.4, -0.75, 0.5]} />
			<Morph formes={['rond', 'etoile']} temps={[0, 1.0]} couleurs={['#ffc93c', '#ffffff']} x={540} y={430} taille={340} />
			<FinMotion texte="Tu regardes toujours *le passé*" t0={-0.2} confettis={false} />
		</PlanMotion>
	)],
];
