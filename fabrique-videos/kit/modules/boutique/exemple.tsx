// Exemple complet de « Pub de ma boutique » (clapshorts.fr, 27 s) : construction « Le problème, puis la solution » avec le bonhomme
// bâton, d'après medias/boutique/fiche.json. L'accroche est dite et écrite en très grand dès l'image 0. Fin : « commente "je veux" ».
import React from 'react';
import {useCurrentFrame} from 'remotion';
import {Decor, PolicesMarque, Titre, Grand, Telephone, Ordinateur, Nombre, Tampon, Fin, SousTitres, marque, themeBh, papierMarque, vient} from '../modules/boutique';
import {PlanBh, Bonhomme, PictoBh, NoteBh, BulleBh, OnomatopeeBh, CocheBh} from '../formats';

const M = marque({fond: '#06070f', fond2: '#1e2142', accent: '#ffd23f', surAccent: '#13152b', texte: '#ffffff', doux: '#a9abc4',
	titres: 'Bricolage Grotesque', corps: 'Instrument Sans', fichiers: [
		{famille: 'Bricolage Grotesque', poids: '800', fichier: 'medias/boutique/polices/police-1.woff2'},
		{famille: 'Bricolage Grotesque', poids: '700', fichier: 'medias/boutique/polices/police-1.woff2'},
		{famille: 'Instrument Sans', poids: '400', fichier: 'medias/boutique/polices/police-2.woff2'},
		{famille: 'Instrument Sans', poids: '600', fichier: 'medias/boutique/polices/police-2.woff2'}]});
const TH = themeBh(M), MP = papierMarque(M);   // la scène dessinée, et la marque des textes posés dessus
const B = 'medias/boutique/';
const MOI = {cheveux: 'meche' as const, couleur: '#2f6fed'};

/** un plan sur le fond de la marque */
const P = (debut: number, c: React.ReactNode) => () => <><Decor m={M} />{c}<SousTitres m={M} debut={debut} /></>;
/** une scène dessinée du plateau aux couleurs de la marque (les dessins dans <PlanBh>, le texte de la marque à côté) */
const S = (debut: number, dessins: React.ReactNode, texte: React.ReactNode) => () => <><PlanBh fond={TH}>{dessins}</PlanBh><PolicesMarque m={M} />{texte}<SousTitres m={MP} debut={debut} /></>;

/** une source vérifiée : une carte qui arrive, puis sa coche */
const Source: React.FC<{x: number; y: number; nom: string; debut: number; coche: number}> = ({x, y, nom, debut, coche}) => {
	const a = vient(useCurrentFrame() / 30, debut, 0.35);
	return (
		<g opacity={a} transform={`translate(${x} ${y + (1 - a) * 40})`}>
			<rect x={-170} y={-70} width={340} height={140} rx={26} fill={TH.tete} stroke={TH.encre} strokeWidth={6} />
			<rect x={-130} y={-34} width={150} height={14} rx={7} fill={TH.doux} /><rect x={-130} y={-6} width={190} height={14} rx={7} fill={TH.doux} /><rect x={-130} y={22} width={120} height={14} rx={7} fill={TH.doux} />
			<text x={-130} y={-84} fill={TH.encre} style={{font: `700 34px 'Instrument Sans'`}}>{nom}</text>
			<CocheBh x={115} y={0} s={1.1} debut={coche} />
		</g>
	);
};

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : la galère du client, dès la première image
	// (l'accroche est dite et écrite en très grand dès l'image 0 ; pas de sous-titres sous elle : ce serait la même phrase deux fois)
	[0, 2.4, () => <><PlanBh fond={TH}>
		<Bonhomme x={330} y={1560} s={1.4} pose="tete_mains" humeur="ko" tenue={MOI} entree="aucune" parle={false} />
		<PictoBh nom="horloge" x={790} y={920} s={1.8} debut={-1} />
		<PictoBh nom="cafe" x={800} y={1400} s={1.1} debut={0.4} />
	</PlanBh><PolicesMarque m={M} /><Grand m={MP} texte="Il est 2 h du matin… et tu montes encore ta vidéo ?" mot="encore" t0={-1} y={110} taille={118} /></>],
	// tout ce qu'il faut faire, pour chaque vidéo : les tâches tombent une à une
	[2.4, 6.9, S(2.4, <>
		<Bonhomme x={540} y={1330} s={1} pose={[[0, 'court'], [3.4, 'bras_leves']]} humeur={[[0, 'perdu'], [3.4, 'fache']]} tenue={MOI} entree="aucune" parle={false} />
		<PictoBh nom="ampoule" x={220} y={560} s={0.9} debut={0.04} /><NoteBh x={140} y={700} texte="l'histoire" debut={0.1} />
		<PictoBh nom="loupe" x={850} y={560} s={0.9} debut={1.0} /><NoteBh x={770} y={700} texte="vérifier" debut={1.05} />
		<PictoBh nom="livre" x={200} y={930} s={0.9} debut={1.7} /><NoteBh x={120} y={1070} texte="écrire" debut={1.75} />
		<PictoBh nom="note" x={850} y={930} s={0.9} debut={2.25} /><NoteBh x={700} y={1070} texte="enregistrer" debut={2.3} />
		<PictoBh nom="telephone" x={540} y={480} s={0.9} debut={2.95} /><NoteBh x={475} y={610} texte="monter" debut={3.0} />
		<OnomatopeeBh x={760} y={1230} texte="ENCORE ?!" debut={3.5} rot={-8} />
	</>, <Titre m={MP} etiquette="Pour chaque vidéo" avant="Et ça," mot="tous les soirs." taille={84} />)],
	// la solution : Clap, et sa vraie démonstration (la vidéo du site)
	[6.9, 10.45, P(6.9, <>
		<Titre m={M} etiquette="Clap" avant="Avec Clap," mot="tu cliques." taille={84} />
		<Ordinateur video={B + 'images/video-2.mp4'} y={520} l={960} t0={0.05} />
		<Tampon m={M} texte="SUR TON ORDINATEUR" t0={2.4} x={540} y={1170} />
	</>)],
	// les faits vérifiés : deux sources, deux coches
	[10.45, 13.3, S(10.45, <>
		<Bonhomme x={250} y={1330} s={1} pose="montre" humeur="malin" tenue={MOI} entree="aucune" parle={false} />
		<PictoBh nom="loupe" x={470} y={980} s={0.8} debut={0.1} />
		<Source x={760} y={640} nom="Source 1" debut={0.3} coche={1.9} />
		<Source x={760} y={950} nom="Source 2" debut={0.6} coche={2.2} />
	</>, <Titre m={MP} etiquette="Les faits" avant="Chaque fait," mot="deux sources." taille={84} />)],
	// la voix, le montage, le contrôleur : une vraie vidéo faite par Clap
	[13.3, 17.8, P(13.3, <>
		<Titre m={M} etiquette="La voix, le montage, le contrôle" avant="Fabriquée," mot="puis relue." taille={84} />
		<Telephone video={B + 'images/video-1.mp4'} y={380} l={440} incline={-3} />
		<Tampon m={M} texte="CONTRÔLÉE" t0={3.1} x={800} y={980} />
	</>)],
	// la publication pendant la nuit
	[17.8, 20.05, S(17.8, <>
		<PictoBh nom="lit" x={560} y={1060} s={2.3} debut={-1} flotte={false} />
		<PictoBh nom="zzz" x={760} y={800} s={1} debut={1.6} />
		<PictoBh nom="telephone" x={230} y={640} s={0.9} debut={-1} />
		<BulleBh x={330} y={480} w={400} texte="Publiée ✓" debut={0.15} queue={[270, 600]} />
	</>, <Titre m={MP} etiquette="À la bonne heure" avant="Et toi ?" mot="Tu dors." t0={-1} taille={84} />)],
	// les chiffres du site
	[20.05, 22.05, P(20.05, <>
		<Nombre m={M} a={24} legende="styles de vidéos" y={300} t0={0.1} duree={0.7} taille={240} />
		<Nombre m={M} a={20} legende="voix prêtes" y={820} t0={1.14} duree={0.6} taille={240} />
	</>)],
	// la fin : le logo, la promesse, l'appel
	[22.05, 27.0, () => <><Decor m={M} /><Fin m={M} logo={B + 'images/logo-detoure.png'} phrase="Ta chaîne publie. Toi, tu dors." bouton="Commente « JE VEUX »" tBouton={2.0} /><SousTitres m={M} debut={22.05} /></>],
];
