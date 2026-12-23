// Exemple complet du style « dessinvie » (Le dessin qui prend vie) : tout ce que le format sait faire, plan par plan (36 s).
// Une vraie vidéo suit recettes/styles/dessinvie.md : les plans sont calés sur phrases.txt, chaque dessin se trace PENDANT
// que la voix le dit, puis se colore, puis vit ; la caméra plonge dans le dessin pour passer au suivant.
// config.json : "sousTitres": "aucun" (le format écrit ses sous-titres à l'encre, en bas),
// "musique": {"fichier": "composee", "ambiance": "reveuse", "volume": 0.14, "fort": <le rebondissement>}.
import React from 'react';
import {PageDv, DessinDv, PapillonDv, PapillonVolDv, ChenilleDv, ChrysalideDv, SapinDv, MontagnesDv, SoleilDv, NuageDv, OiseauDv, MerDv, ArbreDv, FleurDv, MaisonDv, BateauDv, LuneDv, EtoileDv, CadreDv, FlecheDv, SigneDv, EcritDv, TamponDv, CheminDv, VoyageDv, lisseDv, ovaleDv, respirerDv} from '../formats/dessinvie';

// Un dessin propre à la vidéo, fait de traits : une baleine dessinée à partir de quelques points (lisseDv), qui respire.
const CORPS = lisseDv([[-330, 0], [-200, -120], [40, -150], [260, -90], [330, 10], [250, 80], [0, 110], [-230, 80]]);
const QUEUE = 'M -320 0 C -380 -40 -430 -90 -460 -130 C -420 -60 -420 40 -460 110 C -430 70 -380 30 -320 0 Z';
const Baleine: React.FC<{x: number; y: number; debut: number}> = ({x, y, debut}) => (
	<DessinDv x={x} y={y} s={1} debut={debut} duree={2.2} ep={7}
		traits={[CORPS, QUEUE, ovaleDv(200, -40, 10, 10), 'M 60 40 C 120 70 200 70 260 40', 'M 120 -150 C 110 -220 90 -260 70 -300 M 120 -150 C 140 -220 170 -250 200 -280']}
		lavis={[{d: CORPS, c: '#4f7fa8'}, {d: QUEUE, c: '#4f7fa8'}]}
		vie={respirerDv(0, 0, 0.03, 0.4)} />
);

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : le titre écrit à la main dès l'image 0 ; le papillon est déjà à moitié tracé à l'image 0 (debut négatif),
	// puis se colore et bat des ailes ; la caméra plonge dedans à la fin (sortie)
	[0, 6, () => (
		<PageDv fond="creme" titre="Le voyage impossible" zoom={[[0, 1], [4, 1.08]]} vers={[540, 880]} entree="aucune" sortie={5.3} sortieVers={[540, 880]}>
			<PapillonDv x={540} y={900} s={1.25} debut={-1.1} duree={2.6} />
		</PageDv>
	)],
	// une carte tracée à la main, un trajet en pointillés, un essaim qui voyage dessus, un chiffre qui tombe
	[6, 13, () => {
		const terre = lisseDv([[180, 420], [420, 330], [760, 380], [820, 640], [720, 900], [560, 1060], [420, 1200], [300, 1020], [220, 760]]);
		const route = 'M 700 520 C 650 720 540 900 440 1110';
		return (
			<PageDv fond="aquarelle" zoom={[[0, 1], [5, 1.2]]} vers={[460, 1000]}>
				<DessinDv debut={0} duree={1.6} traits={[terre]} lavis={[{d: terre, c: '#cbd9a6'}]} />
				<EcritDv x={560} y={470} texte="Canada" debut={1.2} />
				<EcritDv x={430} y={1130} texte="Mexique" debut={1.6} />
				<CheminDv d={route} debut={2} duree={2.6} />
				{[0, 0.4, 0.8].map((d, i) => <VoyageDv key={i} d={route} debut={2.2 + d} duree={3.4}><PapillonVolDv s={0.12} phase={i * 0.3} /></VoyageDv>)}
				<TamponDv x={750} y={960} taille={78} texte="≈ 5 000 km" debut={4.2} />
			</PageDv>
		);
	}],
	// le grand sapin couvert de grappes orange, les papillons qui volent autour
	[13, 19, () => (
		<PageDv fond="creme" titre="sur un seul arbre" titreDebut={2.4} entree="page" zoom={[[0, 1], [6, 1.1]]} vers={[540, 900]}>
			<MontagnesDv x={540} y={1300} s={1.1} debut={0} duree={1} />
			<SapinDv x={540} y={1330} s={1} debut={0.4} duree={1.8} grappes={22} />
			{[0, 1, 2, 3, 4].map((i) => <PapillonVolDv key={i} x={250 + i * 140} y={500 + (i % 2) * 120} s={0.1} rot={-15 + i * 8} phase={i * 0.2} op={i < 5 ? 1 : 0} />)}
		</PageDv>
	)],
	// le cycle de la vie : œuf → chenille → chrysalide → papillon, reliés par des flèches
	[19, 25, () => (
		<PageDv fond="bleu" titre="3 ou 4 générations" entree="zoom">
			<ChenilleDv x={540} y={1180} s={0.7} debut={0} />
			<FlecheDv de={[540, 1080]} a={[540, 940]} debut={1.4} />
			<ChrysalideDv x={540} y={700} s={0.8} debut={1.8} />
			<FlecheDv de={[640, 760]} a={[780, 640]} debut={3} />
			<PapillonDv x={800} y={480} s={0.45} debut={3.4} duree={1.8} />
			<EcritDv x={300} y={1300} texte="≈ 1 mois" debut={0.8} align="start" souligne />
		</PageDv>
	)],
	// des portraits dans des cadres ovales, une grande interrogation
	[25, 30, () => (
		<PageDv fond="kraft" entree="page">
			<CadreDv x={540} y={700} debut={0}><PapillonDv x={0} y={0} s={0.42} debut={0.5} duree={1.6} /></CadreDv>
			<SigneDv x={860} y={420} s={0.9} debut={2.2} />
			<EcritDv x={540} y={1060} texte="jamais venu ici" debut={2.6} souligne />
		</PageDv>
	)],
	// la nuit : lune, étoiles, mer qui coule, bateau qui tangue, maison, arbre, fleur, soleil, nuage, oiseau (la bibliothèque)
	[30, 36, () => (
		<PageDv fond="nuit" entree="zoom">
			<LuneDv x={820} y={360} debut={0} />
			<EtoileDv x={260} y={300} s={0.6} debut={0.4} />
			<EtoileDv x={480} y={420} s={0.4} debut={0.6} />
			<MerDv x={540} y={1100} debut={0.6} duree={1.2} />
			<BateauDv x={420} y={1080} s={0.7} debut={1.2} />
			<Baleine x={700} y={1250} debut={2} />
		</PageDv>
	)],
];
// Autres dessins prêts, à placer de la même façon : ArbreDv, FleurDv, MaisonDv, SoleilDv, NuageDv, OiseauDv.
export const AUTRES = [ArbreDv, FleurDv, MaisonDv, SoleilDv, NuageDv, OiseauDv];
