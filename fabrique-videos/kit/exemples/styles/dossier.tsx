// Exemple complet du style « Le dossier d'enquête » (dossier) : « La Bête du Gévaudan », la vidéo de démonstration de Clap.
// Tout vient de moteur/src/formats/dossier.tsx : un grand tableau d'enquête (`TableauDossier`) où la caméra glisse d'un indice au suivant, un fil rouge entre eux,
// les gravures du domaine public (medias/gravures/g1, g3, g4.jpg) tirées sur papier et punaisées, les notes tapées à la machine, les tampons, le feutre, la loupe,
// la carte des départements (la Lozère, code 48, en rouge), le titre permanent. À la fin, la caméra recule et montre tout le tableau.
// Les temps (T) sont calés sur la voix par un petit script (caler.py) qui lit minutage.json : chaque clé est le début d'un mot dit.
// Ne recopie jamais ce sujet (recettes/sujets-pris.json) : c'est la manière qui sert d'exemple.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {useT} from '../formats/base';
import {usePretDossier, TableauDossier, CarteDossier, TapeDossier, TamponDossier, GravureDossier, EtiquetteDossier, FlecheDossier, EntoureDossier, RatureDossier, TitreDossier, type VueDossier} from '../formats/dossier';

const T: Record<string, number> = {"lozere": 0.84, "trois": 2.09, "roi": 5.05, "ete": 6.51, "gevaudan": 8.58, "bergers": 9.7, "attaques": 11.36, "temoins": 12.69, "grand": 14.54, "bande": 16.02, "versailles": 18.24, "louis": 19.07, "dragons": 19.98, "arquebuse": 21.25, "antoine": 22.44, "septembre": 23.86, "abat": 26.2, "empaille": 27.51, "expose": 28.33, "classee": 29.75, "sauf": 30.45, "reprennent": 32.58, "attendre": 33.71, "chasseur": 36.26, "chastel": 37.55, "mouchet": 39.99, "cettefois": 40.69, "arretent": 41.91, "centaine": 43.29, "recits": 44.89, "question": 46.22, "vraiment": 48.58, "fin_video": 51.66};

const FRANCE: VueDossier = {lon: 2.6, lat: 46.6, s: 3600}, LOZERE: VueDossier = {lon: 3.8, lat: 45.15, s: 17000};
const VERS: [number, number] = [2.1204, 48.8049], MENDE: [number, number] = [3.4993, 44.5181], MOUCHET: [number, number] = [3.4175, 45.0386];

const Film: React.FC = () => {
	const geo = usePretDossier(), t = useT(); if (!geo) return null;
	const ailleurs = T.attendre - 1;   // la caméra est loin de la première place : on y change deux pièces avant d'y revenir
	return (
		<AbsoluteFill>
			<TableauDossier t={t} vues={[
				// 1. l'ouverture : dès l'image 0, le lieu en rouge et la pièce la plus troublante, posée sur la carte
				{a: 0, contenu: <>
					<CarteDossier geo={geo} vue={LOZERE} t={t} code="48" feuille epingles={[{lon: MENDE[0], lat: MENDE[1], nom: 'LOZÈRE', a: 0.9}, {lon: MOUCHET[0], lat: MOUCHET[1], nom: 'MONT MOUCHET', a: T.mouchet, couleur: '#2f8f5b'}]} />
					<GravureDossier t={t} a={-1} image="g3" x={735} y={430} l={540} angle={5} legende="Portrait publié en 1765" />
					<TapeDossier t={t} a={T.trois} texte="1764 — 1767" x={520} y={1190} taille={56} fin={ailleurs} />
					<TamponDossier t={t} a={T.roi + 0.3} texte="LE ROI S'EN MÊLE" x={330} y={720} taille={60} angle={-8} fin={ailleurs} />
					{/* …et quand on y revient, trois ans plus tard */}
					<TapeDossier t={t} a={T.attendre + 0.3} texte={'19 JUIN\n1767'} x={96} y={380} taille={72} />
					<TapeDossier t={t} a={T.chastel} texte={'Jean Chastel,\nchasseur du pays'} x={430} y={1190} taille={48} />
					<TamponDossier t={t} a={T.arretent} texte="FIN DES ATTAQUES" x={640} y={655} couleur="#2f6b3a" taille={64} angle={-6} />
				</>},
				// 2. les premières attaques
				{a: T.ete, contenu: <>
					<GravureDossier t={t} a={T.ete - 0.3} image="g1" y={450} l={880} legende="Gravure de 1764" />
					<EtiquetteDossier t={t} a={T.ete + 0.15} texte="ÉTÉ 1764" x={262} y={356} taille={52} angle={-3} />
					<TapeDossier t={t} a={T.bergers} texte={'Attaqués : des bergers,\nsouvent des enfants.'} x={0} y={1230} taille={50} centre largeur={760} />
				</>},
				// 3. le portrait de la bête : le feutre, puis la loupe
				{a: T.temoins, contenu: <>
					<GravureDossier t={t} a={T.temoins - 0.3} image="g3" y={440} l={860} angle={2} legende="Portrait publié en 1765" loupe={{a: T.bande, de: [0.22, 0.62], vers: [0.5, 0.5], zoom: 1.7}} />
					<TapeDossier t={t} a={T.temoins} texte="CE QUE DISENT LES TÉMOINS :" x={82} y={325} taille={44} />
					<TapeDossier t={t} a={T.grand} texte="Plus grand qu'un loup" x={82} y={1185} taille={50} />
					<EntoureDossier t={t} a={T.grand + 0.2} x={600} y={690} l={440} h={420} />
					<TapeDossier t={t} a={T.bande} texte="Une bande noire sur le dos" x={300} y={1290} taille={50} />
				</>},
				{a: T.grand, vise: [560, 830], zoom: 1.22},
				{a: T.bande},
				// 4. le roi envoie ses hommes
				{a: T.versailles, contenu: <>
					<CarteDossier geo={geo} vue={FRANCE} t={t} a={T.versailles - 0.35} code="48" cy={745} epingles={[{lon: VERS[0], lat: VERS[1], nom: 'VERSAILLES', a: T.versailles, couleur: '#f0c04a'}, {lon: MENDE[0], lat: MENDE[1], nom: 'GÉVAUDAN', a: T.versailles + 0.6}]} fil={{de: VERS, vers: MENDE, a: T.versailles + 0.35}} />
					<TapeDossier t={t} a={T.louis} texte={'ENVOYÉS PAR\nLOUIS XV :'} x={82} y={345} taille={46} tenue="scotch" />
					<TapeDossier t={t} a={T.dragons} texte="1. des dragons (soldats à cheval)" x={82} y={1130} taille={44} />
					<TapeDossier t={t} a={T.antoine} texte={'2. François Antoine,\n   porte-arquebuse du roi'} x={190} y={1232} taille={44} tenue="scotch" />
				</>},
				// 5. l'affaire classée… qui ne l'est pas
				{a: T.septembre, contenu: <>
					<GravureDossier t={t} a={T.septembre - 0.3} image="g4" y={450} l={860} angle={-1.5} legende="Antoine abat un grand loup (1765)" />
					<EtiquetteDossier t={t} a={T.septembre + 0.15} texte="SEPTEMBRE 1765" x={800} y={352} taille={42} angle={2.4} />
					<TapeDossier t={t} a={T.empaille} texte={'Empaillé, exposé à la cour\nde Versailles.'} x={0} y={1190} taille={46} centre largeur={760} fin={T.classee - 0.35} />
					<TamponDossier t={t} a={T.classee} texte="AFFAIRE CLASSÉE" x={540} y={1240} couleur="#2f6b3a" />
					<RatureDossier t={t} a={T.sauf + 0.15} x={190} y={1170} l={700} h={150} />
					<TamponDossier t={t} a={T.reprennent} texte={'LES ATTAQUES\nREPRENNENT'} x={540} y={700} taille={96} angle={-6} />
				</>},
				// 6. on revient à la première place : la fin de l'affaire
				{a: T.attendre, retour: 0},
				// 7. tout le tableau
				{a: T.centaine, tout: true},
			]}>
				<TapeDossier t={t} a={T.centaine + 0.5} texte={'≈ 100 MORTS\nselon les récits de l’époque'} x={0} y={1130} taille={56} centre largeur={880} tenue="rien" fin={T.question - 0.2} />
				<TapeDossier t={t} a={T.question + 0.2} texte={'QU’ÉTAIT VRAIMENT\nLA BÊTE ?\n '} x={0} y={1060} taille={74} centre largeur={860} tenue="rien" />
				<TamponDossier t={t} a={T.vraiment + 0.6} texte="NON RÉSOLU" x={540} y={1316} taille={84} angle={-5} carte={false} />
			</TableauDossier>
			{/* le sujet de la vidéo, toujours en haut */}
			<TitreDossier numero="48" titre="LA BÊTE DU GÉVAUDAN" />
		</AbsoluteFill>
	);
};

export const PLANS: [number, number, React.FC][] = [[0, T.fin_video, Film]];
