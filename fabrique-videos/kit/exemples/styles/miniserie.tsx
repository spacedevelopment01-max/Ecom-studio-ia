// Exemple complet du style « miniserie » (La mini-série) : l'épisode 1 de « Mamie cache quelque chose », une vraie vidéo
// de 40 s (trois voix gratuites : la narratrice, l'ado, la mamie), plan par plan. Une vraie vidéo suit recettes/styles/miniserie.md.
// À retenir : episode() en haut (la série, le numéro, la distribution de la bible, le début de chaque réplique) ; un plan par
// réplique ou presque, en variant les cadres (genoux, gros, visage) et les lieux ; l'heure tapée à chaque saut de temps ;
// les silences de suspense (pauses.json) laissent entendre la clé et les trois coups ; la coupe nette fige la dernière image
// juste après la dernière réplique, et l'appel à s'abonner est écrit sur la carte, jamais dit.
// Le sujet de cet exemple est pris (recettes/sujets-pris.json) : ne le reprends jamais, ni ses personnages, ni ses répliques.
import React from 'react';
import {episode, Scene, Acteur, Generique, Heure, CoupeNette, Fiche} from '../formats/miniserie';

// la distribution (dans une vraie série : la bible, series.<sid>.bible.personnages)
const ACTEURS: Record<string, Fiche> = {
	leo: {nom: 'Léo', couleur: '#2a8fd8', voix: 'q-ado', config: {espece: 'humain', silhouette: 'homme', age: 'jeune', peau: '#e8b48a', visage: 'ovale', coiffure: 'herisses', cheveux: '#5b3a24', sourcils: 'epais', nez: 'petit', barbe: 'aucune', lunettes: 'aucune', tenue: 'sweat', couleur_tenue: '#2aa3b8', accessoire: 'aucun', chapeau: 'aucun', joues: 'non'}},
	mamie: {nom: 'Mamie Odette', couleur: '#9a4fc0', voix: 'q-mamie', config: {espece: 'humain', silhouette: 'femme', age: 'age', peau: '#f6cba6', visage: 'rond', coiffure: 'chignon', cheveux: '#f2f2ee', sourcils: 'fins', nez: 'petit', barbe: 'aucune', lunettes: 'rondes', tenue: 'robe', couleur_tenue: '#7a4fb0', accessoire: 'collier', chapeau: 'aucun', joues: 'oui'}},
};
// qui parle quand (temps de la vidéo, d'après phrases.txt)
episode({serie: 'Mamie cache quelque chose', numero: 1, acteurs: ACTEURS, repliques: [
	[0, 'leo'], [1.55, 'mamie'], [5.82, 'leo'], [8.45, 'mamie'], [10.65, 'narration'], [16.0, 'leo'], [18.05, 'mamie'],
	[22.1, 'narration'], [31.05, 'leo'], [31.78, 'narration'], [34.97, 'mamie'],
]});

const LEO_PEUR = [[0, 'inquiet']] as [number, 'inquiet'][];

export const PLANS: [number, number, React.FC][] = [
	// 1. la nuit, la porte « CAVE » tremble, Léo en pyjama dans le couloir ; le générique est déjà là
	[0, 2.6, () => (
		<Scene decor="couloir" lumiere="nuit" porte="CAVE" tremble={[[0, 0.7], [0.3, 0], [1.2, 1], [1.38, 0], [1.5, 1], [1.68, 0], [1.8, 1], [2.0, 0]]} camera={[[0, 1.02], [2.6, 1.12]]} vise={[640, 1100]}>
			<Acteur qui="leo" cadre="genoux" x={250} regard={[[0, 1], [1.6, -1]]} expression={LEO_PEUR} pose={[[0, 'montre'], [1.5, 'repos']]} />
			<Generique fin={2.2} />
		</Scene>
	)],
	// 2. Mamie, en gros plan, l'air de rien
	[2.6, 5.85, () => (
		<Scene decor="couloir" lumiere="nuit" porte="CAVE" flou={7} camera={[[0, 1], [3.2, 1.06]]} vise={[540, 900]}>
			<Acteur qui="mamie" cadre="gros" x={560} regard={-0.3} expression={[[0, 'sourire'], [2.0, 'content']]} pose={[[0, 'parle'], [1.9, 'explique']]} />
			<Heure texte="3 h 00 du matin" debut={0.15} duree={2.2} />
		</Scene>
	)],
	// 3. Léo montre la plaque de la porte
	[5.85, 8.45, () => (
		<Scene decor="couloir" lumiere="nuit" porte="CAVE" camera={[[0, 1.05], [2.6, 1.2]]} vise={[700, 1000]}>
			<Acteur qui="leo" cadre="genoux" x={260} regard={[[0, -0.6], [0.7, 1]]} expression={[[0, 'serieux'], [0.8, 'etonne']]} pose={[[0, 'repos'], [0.6, 'montre']]} />
		</Scene>
	)],
	// 4. Mamie, très gros plan : « de la décoration »
	[8.45, 10.65, () => (
		<Scene decor="couloir" lumiere="nuit" flou={9} camera={[[0, 1], [2.2, 1.1]]} vise={[540, 860]} bouge={0.2}>
			<Acteur qui="mamie" cadre="visage" x={540} expression={[[0, 'serieux'], [0.6, 'neutre'], [1.2, 'sourire']]} regard={[[0, 0.4], [1.0, 0]]} />
		</Scene>
	)],
	// 5. le lendemain matin, la cuisine : deux plateaux
	[10.65, 15.95, () => (
		<Scene decor="cuisine" lumiere="matin" plateaux={2} camera={[[0, 1], [3.4, 1.04], [3.9, 1.12]]} vise={[500, 1200]}>
			<Acteur qui="mamie" cadre="genoux" x={750} regard={-1} expression={[[0, 'content'], [3.2, 'malicieux']]} pose={[[0, 'repos'], [1.3, 'montre'], [3.5, 'repos']]} />
			<Heure texte="Le lendemain matin" debut={0.1} duree={2.6} />
		</Scene>
	)],
	// 6. Léo, en face, pas dupe
	[15.95, 18.05, () => (
		<Scene decor="cuisine" lumiere="matin" flou={7} camera={[[0, 1], [2, 1.06]]} vise={[540, 900]}>
			<Acteur qui="leo" cadre="buste" x={520} regard={0.5} expression={[[0, 'etonne'], [1.0, 'serieux']]} pose={[[0, 'repos'], [0.5, 'index']]} />
		</Scene>
	)],
	// 7. Mamie : « un appétit d'oiseau… un très gros oiseau »
	[18.05, 22.05, () => (
		<Scene decor="cuisine" lumiere="matin" flou={7} camera={[[0, 1], [2.6, 1.04], [2.9, 1.14]]} vise={[540, 880]}>
			<Acteur qui="mamie" cadre="gros" x={540} regard={-0.2} expression={[[0, 'sourire'], [1.4, 'content'], [2.8, 'rire']]} pose={[[0, 'parle'], [2.75, 'bras_ouverts']]} />
		</Scene>
	)],
	// 8. le jour, la porte de la cave est ouverte : Mamie y descend
	[22.05, 23.85, () => (
		<Scene decor="couloir" lumiere="jour" porte="CAVE" ouverte={0.85} camera={[[0, 1], [1.8, 1.08]]} vise={[600, 1100]}>
			<Acteur qui="mamie" cadre="pied" x={600} decale={60} regard={1} expression="malicieux" pose="repos" />
		</Scene>
	)],
	// 9. la porte se ferme, la clé tourne deux fois (le silence laisse entendre la serrure)
	[23.85, 28.15, () => (
		<Scene decor="couloir" lumiere="jour" porte="CAVE" ouverte={[[0, 0.85], [1.4, 0.85], [1.65, 0]]} cle={[[0, 0], [3.3, 0], [4.3, 2]]} camera={[[0, 1.3], [4.3, 1.55]]} vise={[780, 1180]} bouge={0.25} />
	)],
	// 10. cette nuit-là : Léo, l'oreille contre la porte
	[28.15, 31.05, () => (
		<Scene decor="couloir" lumiere="nuit" porte="CAVE" camera={[[0, 1.05], [2.9, 1.28]]} vise={[620, 1100]}>
			<Acteur qui="leo" cadre="genoux" x={400} regard={1} expression={LEO_PEUR} pose="reflechit" />
		</Scene>
	)],
	// 11. Léo chuchote
	[31.05, 31.75, () => (
		<Scene decor="couloir" lumiere="nuit" porte="CAVE" flou={8} camera={[[0, 1.08], [0.7, 1.13]]} vise={[540, 900]} bouge={0.6}>
			<Acteur qui="leo" cadre="gros" x={500} regard={1} expression={LEO_PEUR} />
		</Scene>
	)],
	// 12. trois coups, dans la porte (pendant le silence)
	[31.75, 34.95, () => (
		<Scene decor="couloir" lumiere="nuit" porte="CAVE" camera={[[0, 1.35], [3.2, 1.6]]} vise={[640, 1140]} bouge={0.5}
			tremble={[[0, 0], [1.45, 0], [1.5, 1], [1.68, 0], [1.8, 1], [1.98, 0], [2.1, 1], [2.3, 0]]} />
	)],
	// 13. la lampe s'allume : Mamie est derrière lui. Coupe nette sur « À suivre… »
	[34.95, 40.6, () => (
		<CoupeNette a={2.45}>
			<Scene decor="couloir" lumiere="lampe" lampe={[560, 980]} porte="CAVE" camera={[[0, 1], [2.4, 1.1]]} vise={[560, 900]} bouge={0.3}>
				<Acteur qui="mamie" cadre="gros" x={560} regard={-0.3} expression={[[0, 'serieux'], [1.6, 'malicieux']]} />
			</Scene>
		</CoupeNette>
	)],
];
