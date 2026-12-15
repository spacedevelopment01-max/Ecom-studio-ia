// Exemple complet du style « decryptage » (« Le décryptage ») : le 49.3, environ 48 s, noir et or.
// Une vraie vidéo suit recettes/styles/decryptage.md : un sujet public expliqué comme un dossier, chaque fait dans deux
// sources sérieuses, chaque image avec sa source écrite en bas, les vraies photos seulement de personnes publiques dans leur
// rôle public (Wikimédia Commons, licence libre, auteur et licence recopiés de medias.json), jamais retouchées.
// config.json : "sousTitres": "bas", "sousTitresTaille": "petit". Les temps viennent de phrases.txt (secondes de la vidéo).
// La carte vue du ciel : python3 outils/carte.py <dossier> '…' (medias/carte/) ; les photos : outils/medias.py --commons.
import React from 'react';
import {PlanDecryptage, TitreDec, CarteDuCiel, GrandNumero, TexteOfficiel, Hemicycle, FichePersonne, GrandChiffre, Compteur, ListeCoches,
	LivreSalle, PorteSalle} from '../formats/decryptage';

// le cadre de toute la vidéo : le sujet écrit en haut, les chapitres en bas
const CADRE = {sujet: "L'ARTICLE 49.3", chapitres: ['LE TEXTE', 'LA CENSURE', '2023', 'LE RECORD', "AUJOURD'HUI"]};
// les moments clés (secondes de la vidéo), lus dans phrases.txt
const T = {livre: 3.01, numero: 5.09, article: 6.96, texte: 8.76, engage: 9.39, adopte: 11.56, sansVote: 12.75, porte: 13.27, renverser: 14.84, majorite: 15.9,
	borne: 19.18, reforme: 22.15, age: 23.28, vote: 25.8, n278: 27.93, fallait: 29.62, manque: 30.86, compteur: 31.95, rocard: 34.64, vingthuit: 36.07, rocard2: 36.89,
	limite: 39.98, budgets: 41.78, unSeul: 42.28, fin: 44.01, duree: 48.0};
const r = (x: number, a: number) => x - a;   // un moment de la vidéo, en temps du plan qui commence à a
const IGN = 'Photo aérienne : IGN, Licence Ouverte', CONST = 'Texte : Constitution de 1958, art. 49 (Légifrance)', AN = 'Source : Assemblée nationale, scrutin du 20 mars 2023';
const BORNE = 'Photo : European Parliament, CC BY 2.0, Wikimedia Commons', ROCARD = 'Photo : Roland Godefroy, CC BY 3.0, Wikimedia Commons', CLAP3D = 'Image en 3D : Clap';
const COMPTE = 'Sources : Assemblée nationale, vie-publique.fr';

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : à l'image 0, le lieu déjà là, son contour doré qui monte, et l'enjeu écrit (« une loi adoptée sans vote »)
	[0, T.livre, () => (
		<PlanDecryptage {...CADRE} chapitre={0} image={1} tag="PARIS · 7e" credit={IGN}>
			<CarteDuCiel image="medias/carte/bourbon.jpg" contour={[[1030, 945], [1175, 930], [1260, 1045], [1255, 1170], [1145, 1165], [1140, 1070], [1045, 1065]]} centre={[1150, 1050]}
				nom="ASSEMBLÉE NATIONALE" sous="PALAIS BOURBON · PARIS · 577 DÉPUTÉS" d={T.livre} />
			<TitreDec a={-1} texte="UNE LOI ADOPTÉE SANS VOTE" y={260} taille={66} />
		</PlanDecryptage>
	)],
	[T.livre, T.numero, () => (
		<PlanDecryptage {...CADRE} chapitre={0} image={2} tag="CONSTITUTION" credit={CLAP3D}>
			<LivreSalle titre="Constitution" sous="de la République française" bas="4 octobre 1958" grand="49.3" />
			<TitreDec a={0.2} texte="ÉCRIT DANS LA CONSTITUTION" y={1150} taille={56} />
		</PlanDecryptage>
	)],
	[T.numero, T.texte, () => (
		<PlanDecryptage {...CADRE} chapitre={0} image={3} tag="ARTICLE 49" credit={CONST}>
			<GrandNumero texte="49.3" sous="ARTICLE 49 · ALINÉA 3" sous2="CONSTITUTION DU 4 OCTOBRE 1958" a={r(T.article, T.numero)} />
		</PlanDecryptage>
	)],
	// le texte exact, recopié de Légifrance ; deux passages se surlignent quand la voix les dit, puis le tampon (+ le son « tampon »)
	[T.texte, T.porte, () => (
		<PlanDecryptage {...CADRE} chapitre={0} image={4} tag="CONSTITUTION" credit={CONST}>
			<TexteOfficiel numero="49" titre="ARTICLE · ALINÉA 3" tampon={{texte: 'SANS VOTE', a: r(T.sansVote, T.texte)}} morceaux={[
				['Le Premier ministre peut, après délibération du Conseil des ministres, '], ['engager la responsabilité du Gouvernement', r(T.engage, T.texte)],
				[" devant l'Assemblée nationale sur le vote d'un projet de loi de finances ou de financement de la sécurité sociale. Dans ce cas, ce projet est "],
				['considéré comme adopté', r(T.adopte, T.texte)], [', sauf si une '], ['motion de censure'],
				[", déposée dans les vingt-quatre heures qui suivent, est votée dans les conditions prévues à l'alinéa précédent."]]} />
		</PlanDecryptage>
	)],
	[T.porte, T.majorite, () => (
		<PlanDecryptage {...CADRE} chapitre={1} image={5} tag="LA SEULE PORTE" credit={CLAP3D}>
			<PorteSalle plaque="Motion de censure" ouvre={r(T.renverser, T.porte)} />
			<TitreDec a={r(T.renverser, T.porte)} texte="RENVERSER LE GOUVERNEMENT" y={1180} taille={56} />
		</PlanDecryptage>
	)],
	[T.majorite, T.borne, () => (
		<PlanDecryptage {...CADRE} chapitre={1} image={6} tag="CENSURE" credit="Source : Constitution de 1958, art. 49 al. 2">
			<Hemicycle allumes={300} ordre="balayage" ligneMilieu titre="LA MAJORITÉ ABSOLUE" sous="PLUS DE LA MOITIÉ DES DÉPUTÉS" />
		</PlanDecryptage>
	)],
	// une personne publique, dans son rôle public : vraie photo libre, auteur et licence dans le crédit
	[T.borne, T.age, () => (
		<PlanDecryptage {...CADRE} chapitre={2} image={7} tag="GOUVERNEMENT" credit={BORNE}>
			<FichePersonne photo="borne-c2.jpg" nom="ÉLISABETH BORNE" fonction="PREMIÈRE MINISTRE · 2022 – 2024"
				lignes={[['16 MARS 2023', '49.3', 0.6], ['LE TEXTE', 'RÉFORME DES RETRAITES', r(T.reforme, T.borne)]]} />
		</PlanDecryptage>
	)],
	[T.age, T.vote, () => (
		<PlanDecryptage {...CADRE} chapitre={2} image={8} tag="RETRAITES" credit="Source : loi du 14 avril 2023 (Légifrance)">
			<GrandChiffre de={62} vers={64} unite="ANS" haut="RÉFORME DES RETRAITES · 2023" legende="L'ÂGE DE DÉPART" />
		</PlanDecryptage>
	)],
	[T.vote, T.compteur, () => (
		<PlanDecryptage {...CADRE} chapitre={2} image={9} tag="VOTE" credit={AN}>
			<Hemicycle allumes={278} remplir={[0.2, r(T.n278, T.vote) + 0.3]} haut="MOTION DE CENSURE · 20 MARS 2023"
				compte={{sur: 287, legende: 'IL EN FALLAIT 287 POUR RENVERSER LE GOUVERNEMENT', a: r(T.fallait, T.vote)}} verdict={{texte: 'IL A MANQUÉ 9 VOIX', a: r(T.manque, T.vote)}} />
		</PlanDecryptage>
	)],
	[T.compteur, T.rocard, () => (
		<PlanDecryptage {...CADRE} chapitre={3} image={10} tag="LE COMPTE" credit={COMPTE}>
			<Compteur titre="LE 49.3, COMPTÉ" max={28} lignes={[{nom: 'ÉLISABETH BORNE', n: 23, unite: 'FOIS', a: 0.1, duree: 1.6, note: 'OCT. 2022 → DÉC. 2023 · 14 MOIS'}]} />
		</PlanDecryptage>
	)],
	[T.rocard, T.rocard2, () => (
		<PlanDecryptage {...CADRE} chapitre={3} image={11} tag="ARCHIVE" credit={ROCARD}>
			<FichePersonne photo="rocard-c1.jpg" nom="MICHEL ROCARD" fonction="PREMIER MINISTRE · 1988 – 1991" archive="ARCHIVE"
				lignes={[['49.3 UTILISÉS', '28 FOIS', r(T.vingthuit, T.rocard)], ['RECORD', 'TOUJOURS PAS BATTU', r(T.vingthuit, T.rocard) + 0.6]]} />
		</PlanDecryptage>
	)],
	// le compteur reprend : la première ligne déjà remplie (a négatif), la seconde se remplit
	[T.rocard2, T.limite, () => (
		<PlanDecryptage {...CADRE} chapitre={3} image={12} tag="LE RECORD" credit={COMPTE}>
			<Compteur titre="LE 49.3, COMPTÉ" max={28} lignes={[{nom: 'ÉLISABETH BORNE', n: 23, unite: 'FOIS', a: -3, note: 'OCT. 2022 → DÉC. 2023 · 14 MOIS'},
				{nom: 'MICHEL ROCARD', n: 28, unite: 'FOIS', a: 0.1, duree: 1.4, note: '1988 → 1991 · LE RECORD'}]} />
		</PlanDecryptage>
	)],
	[T.limite, T.fin, () => (
		<PlanDecryptage {...CADRE} chapitre={4} image={13} tag="RÉVISION" credit="Source : loi constitutionnelle du 23 juillet 2008">
			<ListeCoches grand="2008" sous="RÉVISION DE LA CONSTITUTION" lignes={[["LES BUDGETS DE L'ÉTAT ET DE LA SÉCURITÉ SOCIALE", r(T.budgets, T.limite)], ['+ UN SEUL AUTRE TEXTE PAR SESSION', r(T.unSeul, T.limite)]]} />
		</PlanDecryptage>
	)],
	// la chute : retour au livre, la caméra recule
	[T.fin, T.duree, () => (
		<PlanDecryptage {...CADRE} chapitre={4} image={14} tag="CONSTITUTION" credit={CLAP3D}>
			<LivreSalle titre="Constitution" sous="de la République française" bas="4 octobre 1958" grand="49.3" cles={[[0, [1.7, 2.3, 2.6]], [5, [4.4, 3.8, 6.0]]]} cible={[0, 0.6, 0]} />
			<TitreDec a={0.3} texte="L'ARME EST TOUJOURS LÀ" y={1160} taille={64} />
		</PlanDecryptage>
	)],
];
