// Exemple complet du style « Le dossier d'enquête » (dossier) : « La Bête du Gévaudan », la vidéo de démonstration de Clap.
// Tout vient de moteur/src/formats/dossier.tsx : le bureau, la carte des départements (la Lozère, code 48, en rouge), les
// gravures du domaine public (medias/gravures/g1, g3, g4.jpg), les notes tapées à la machine, les tampons, la rature, le titre
// permanent. Les temps (T) sont calés sur la voix par un petit script (caler.py) qui lit minutage.json : chaque clé est le
// début d'un mot dit. Ne recopie jamais ce sujet (recettes/sujets-pris.json) : c'est la manière qui sert d'exemple.
import React from 'react';
import {AbsoluteFill, Img, Easing} from 'remotion';
import {media, useT, ressort, entre} from '../formats/base';
import {usePretDossier, BureauDossier, CarteDossier, TapeDossier, TamponDossier, GravureDossier, FlecheDossier, RatureDossier,
	TitreDossier, melangeVue, VueDossier, CREME_DOS} from '../formats/dossier';

const T: Record<string, number> = {"lozere": 0.84, "trois": 2.09, "roi": 5.05, "ete": 6.51, "gevaudan": 8.58, "bergers": 9.7, "attaques": 11.36, "temoins": 12.69, "grand": 14.54, "bande": 16.02, "versailles": 18.24, "louis": 19.07, "dragons": 19.98, "arquebuse": 21.25, "antoine": 22.44, "septembre": 23.86, "abat": 26.2, "empaille": 27.51, "expose": 28.33, "classee": 29.75, "sauf": 30.45, "reprennent": 32.58, "attendre": 33.71, "chasseur": 36.26, "chastel": 37.55, "mouchet": 39.99, "cettefois": 40.69, "arretent": 41.91, "centaine": 43.29, "recits": 44.89, "question": 46.22, "vraiment": 48.58, "fin_video": 51.66};

const ease = Easing.inOut(Easing.cubic);
// la carte : la France entière, puis le gros plan sur la Lozère
const VUES: Record<string, VueDossier> = {
	france: {lon: 2.6, lat: 46.6, s: 4300},
	lozere: {lon: 3.45, lat: 44.75, s: 17000},
};

const Film: React.FC = () => {
	const geo = usePretDossier();
	const t = useT();
	if (!geo) return null;
	// la carte est là au début (France puis Lozère), pendant Versailles (France), et pour le mont Mouchet (gros plan)
	const carte1 = 1 - entre(t, T.ete - 0.3, T.ete);
	const carte2 = entre(t, T.versailles - 0.4, T.versailles) * (1 - entre(t, T.septembre - 0.3, T.septembre));
	const carte3 = entre(t, T.attendre - 0.4, T.attendre) * (1 - entre(t, T.centaine - 0.3, T.centaine));
	let vue: VueDossier = VUES.france;
	if (t < T.ete) vue = melangeVue(VUES.france, VUES.lozere, ease(entre(t, -0.7, 1)));
	else if (t < T.septembre) vue = melangeVue(VUES.lozere, VUES.france, ease(entre(t, T.versailles - 0.4, T.versailles + 0.3)));
	else vue = melangeVue(VUES.france, VUES.lozere, ease(entre(t, T.chasseur - 0.4, T.chasseur + 0.8)));
	const opCarte = Math.max(carte1, carte2, carte3);
	const VERS: [number, number] = [2.1204, 48.8049], MENDE: [number, number] = [3.4993, 44.5181], MOUCHET: [number, number] = [3.4175, 45.0386];

	return (
		<AbsoluteFill style={{overflow: 'hidden'}}>
			<BureauDossier t={t} />
			{opCarte > 0 && (
				<AbsoluteFill style={{opacity: opCarte}}>
					<CarteDossier geo={geo} vue={vue} t={t} code="48"
						epingles={[
							...(t < T.ete ? [{lon: MENDE[0], lat: MENDE[1], nom: 'LOZÈRE', a: 1.2}] : []),
							...(t >= T.ete && t < T.septembre ? [{lon: VERS[0], lat: VERS[1], nom: 'VERSAILLES', a: T.versailles, couleur: '#f0c04a'}, {lon: MENDE[0], lat: MENDE[1], nom: 'GÉVAUDAN', a: T.versailles + 0.2}] : []),
							...(t >= T.septembre ? [{lon: MOUCHET[0], lat: MOUCHET[1], nom: 'MONT MOUCHET', a: T.mouchet}] : []),
						]}
						fil={t >= T.ete && t < T.septembre ? {de: VERS, vers: MENDE, a: T.versailles + 0.3} : undefined} />
				</AbsoluteFill>
			)}

			{/* 1. l'ouverture : dès l'image 0, le lieu rougi et la pièce la plus troublante, posée sur la carte */}
			<GravureDossier t={t} a={-1} b={T.ete - 0.4} image="g3" x={735} y={410} l={450} angle={5} legende="Portrait publié en 1765" />
			<TapeDossier t={t} a={T.trois} texte="1764 — 1767" x={0} y={1110} taille={64} centre largeur={560} fin={T.ete - 0.3} />
			<TamponDossier t={t} a={T.roi + 0.3} texte="LE ROI S'EN MÊLE" x={430} y={600} fin={T.ete - 0.3} />

			{/* 2. les premières attaques */}
			<GravureDossier t={t} a={T.ete - 0.1} b={T.temoins - 0.25} image="g1" y={420} legende="Gravure de 1764" />
			<TapeDossier t={t} a={T.ete + 0.1} texte="ÉTÉ 1764 — GÉVAUDAN" x={70} y={300} taille={50} fin={T.temoins - 0.25} />
			<TapeDossier t={t} a={T.bergers} texte={'Attaqués : des bergers,\nsouvent des enfants.'} x={0} y={1200} taille={48} centre largeur={760} fin={T.temoins - 0.25} />

			{/* 3. le portrait de la bête */}
			<GravureDossier t={t} a={T.temoins - 0.1} b={T.versailles - 0.4} image="g3" y={430} l={860} angle={2} legende="Portrait publié en 1765" />
			<TapeDossier t={t} a={T.temoins} texte="CE QUE DISENT LES TÉMOINS :" x={70} y={300} taille={44} fin={T.versailles - 0.4} />
			<TapeDossier t={t} a={T.grand} texte="Plus grand qu'un loup" x={60} y={1155} taille={50} fin={T.versailles - 0.4} />
			<FlecheDossier t={t} a={T.grand + 0.2} x1={330} y1={1145} x2={440} y2={900} fin={T.versailles - 0.4} />
			<TapeDossier t={t} a={T.bande} texte="Une bande noire sur le dos" x={300} y={1255} taille={50} fin={T.versailles - 0.4} />
			<FlecheDossier t={t} a={T.bande + 0.2} x1={700} y1={1245} x2={640} y2={720} fin={T.versailles - 0.4} />

			{/* 4. le roi envoie ses hommes */}
			<TapeDossier t={t} a={T.louis} texte={'ENVOYÉS PAR LOUIS XV :'} x={70} y={300} taille={46} fin={T.septembre - 0.3} />
			<TapeDossier t={t} a={T.dragons} texte="1. des dragons (soldats à cheval)" x={70} y={1180} taille={46} fond={false} couleur={CREME_DOS} fin={T.septembre - 0.3} />
			<TapeDossier t={t} a={T.antoine} texte={"2. François Antoine,\n   porte-arquebuse du roi"} x={70} y={1260} taille={46} fond={false} couleur={CREME_DOS} fin={T.septembre - 0.3} />

			{/* 5. l'affaire classée… qui ne l'est pas */}
			<GravureDossier t={t} a={T.septembre - 0.1} b={T.sauf - 0.1} image="g4" y={430} l={860} angle={-1.5} legende="Antoine abat un grand loup (1765)" />
			<TapeDossier t={t} a={T.septembre} texte="SEPTEMBRE 1765" x={70} y={300} taille={50} fin={T.sauf - 0.1} />
			<TapeDossier t={t} a={T.empaille} texte={'Empaillé, exposé à la cour\nde Versailles.'} x={0} y={1170} taille={44} centre largeur={760} fin={T.classee - 0.2} />
			<TamponDossier t={t} a={T.classee} texte="AFFAIRE CLASSÉE" x={540} y={1240} couleur="#2f6b3a" fin={T.sauf - 0.1} />
			<TamponDossier t={t} a={T.sauf + 0.15} texte="AFFAIRE CLASSÉE" x={540} y={700} couleur="#2f6b3a" fin={T.attendre - 0.3} />
			<RatureDossier t={t} a={T.reprennent} x={150} y={640} l={780} h={120} fin={T.attendre - 0.3} />
			<TapeDossier t={t} a={T.sauf + 0.2} texte="3 MOIS PLUS TARD :" x={0} y={880} taille={46} centre largeur={600} fin={T.attendre - 0.3} />
			<TamponDossier t={t} a={T.reprennent} texte="LES ATTAQUES REPRENNENT" x={540} y={1110} taille={62} angle={-4} fin={T.attendre - 0.3} />

			{/* 6. Jean Chastel */}
			<TapeDossier t={t} a={T.attendre + 0.2} texte="19 JUIN 1767" x={0} y={290} taille={74} centre largeur={640} fin={T.centaine - 0.3} />
			<TapeDossier t={t} a={T.chastel} texte={'Jean Chastel,\nchasseur du pays'} x={0} y={1170} taille={46} centre largeur={620} fin={T.centaine - 0.3} />
			<TamponDossier t={t} a={T.arretent} texte="FIN DES ATTAQUES" x={540} y={500} couleur="#2f6b3a" taille={74} angle={-5} fin={T.centaine - 0.3} />

			{/* 7. la question */}
			{(() => {
				const k = ressort(t, T.centaine - 0.1, 140, 15);
				if (k <= 0.001) return null;
				return (
					<div style={{position: 'absolute', left: 90, top: 380, width: 900, height: 760, transform: `scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 1.4), display: 'flex', alignItems: 'center', justifyContent: 'center', filter: 'sepia(.55) contrast(1.05)'}}>
						<Img src={media('medias/logos/loup.png')} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain'}} />
					</div>
				);
			})()}
			<TapeDossier t={t} a={T.centaine} texte={'≈ 100 MORTS\nselon les récits de l’époque'} x={0} y={260} taille={50} centre largeur={760} fin={T.question - 0.2} />
			<TapeDossier t={t} a={T.question + 0.2} texte={'QU’ÉTAIT VRAIMENT\nLA BÊTE ?'} x={0} y={260} taille={62} centre largeur={820} />
			<TamponDossier t={t} a={T.vraiment + 0.6} texte="NON RÉSOLU" x={540} y={1250} taille={96} />

			{/* le sujet de la vidéo, toujours en haut */}
			<TitreDossier numero="48" titre="LA BÊTE DU GÉVAUDAN" />
		</AbsoluteFill>
	);
};

export const PLANS: [number, number, React.FC][] = [[0, T.fin_video, Film]];
