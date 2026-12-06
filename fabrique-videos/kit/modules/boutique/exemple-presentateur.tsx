// Pub de ma boutique : clapshorts.fr, version « présentateur ». Même texte et même voix que la version dessinée ; un présentateur
// devant un écran présente la boutique, et l'écran montre ses vraies vidéos, ses chiffres et son logo.
import React from 'react';
import {Img, staticFile} from 'remotion';
import {Photo, Tampon, marque} from '../modules/boutique';
import {PlanPresentateur, Ecrit, Emojis, Liste, GrosChiffre} from '../formats';

const M = marque({fond: '#06070f', fond2: '#1e2142', accent: '#ffd23f', surAccent: '#13152b', titres: 'Bricolage Grotesque', corps: 'Instrument Sans'});
const B = 'medias/boutique/';
// le présentateur de cette pub : un homme d'une quarantaine d'années, comme la voix (net et assuré)
const PERSO = {espece: 'humain', silhouette: 'homme', age: 'adulte', peau: '#e8b48a', visage: 'ovale', coiffure: 'courts', cheveux: '#2b211c',
	sourcils: 'epais', nez: 'petit', barbe: 'bouc', lunettes: 'aucune', tenue: 'sweat', couleur_tenue: '#e3a72f', accessoire: 'aucun', chapeau: 'aucun', joues: 'non'};
const P = (props: React.ComponentProps<typeof PlanPresentateur>) => () => <PlanPresentateur decor="studio" personnage={PERSO} {...props} />;

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : la galère, dès la première image
	[0, 3.0, P({titre: '2 h du matin…\nToujours pas montée ?', accent: 'pas montée', pose: [[0, 'haussement'], [1.4, 'montre']], expression: [[0, 'inquiet'], [1.4, 'serieux']], titreTableau: 'CE SOIR ENCORE',
		children: <><Emojis liste={['⏰', '😩']} debut={-0.5} taille={150} y={120} /><Ecrit lignes={['2 h du matin…']} debut={-0.4} y={360} taille={66} accent={0} vitesse={30} /></>})],
	// tout ce qu'il faut faire, pour chaque vidéo
	[3.0, 7.35, P({pose: [[0, 'explique'], [1.0, 'montre'], [3.4, 'bras_ouverts']], expression: [[0, 'serieux'], [3.4, 'etonne']], titreTableau: 'TOUS LES SOIRS',
		children: <Liste items={['💡 trouver l’histoire', '🔎 vérifier', '✍️ écrire', '🎙️ enregistrer', '🎬 monter…']} debut={0.04} ecart={0.72} y={110} taille={46} />})],
	// la solution : Clap, et sa vraie démonstration
	[7.35, 10.95, P({cote: 'gauche', pose: [[0, 'montre'], [1.6, 'pouce']], expression: [[0, 'sourire'], [1.6, 'content']], titreTableau: 'AVEC CLAP',
		children: <><Photo src={B + 'images/video-2.mp4'} video depuis={2} x={22} y={130} l={536} h={302} t0={0.05} /><Ecrit lignes={['sur ton ordinateur']} debut={2.4} y={470} taille={46} accent={0} vitesse={34} /></>})],
	// les faits vérifiés
	[10.95, 13.8, P({cote: 'gauche', pose: [[0, 'index'], [1.8, 'montre']], expression: [[0, 'malicieux'], [1.8, 'content']], titreTableau: 'CHAQUE FAIT',
		children: <GrosChiffre valeur={2} legende="sources vérifiées pour chaque fait" debut={1.6} duree={0.4} y={170} />})],
	// une vraie vidéo faite par Clap, puis relue
	[13.8, 18.25, P({pose: [[0, 'explique'], [1.0, 'montre'], [3.1, 'pouce']], expression: [[0, 'sourire'], [3.1, 'content']], titreTableau: 'PUIS RELUE',
		children: <><Photo src={B + 'images/video-1.mp4'} video x={150} y={100} l={300} h={510} /><Tampon m={M} texte="CONTRÔLÉE" t0={3.1} x={300} y={420} /></>})],
	// la publication pendant la nuit
	[18.25, 20.5, P({pose: [[0, 'parle'], [0.9, 'bras_ouverts']], expression: [[0, 'malicieux'], [0.9, 'rire']], titreTableau: 'À LA BONNE HEURE',
		children: <><Emojis liste={['📱', '✅']} debut={-0.3} taille={130} y={110} /><Ecrit lignes={['Publiée…', 'et toi, tu dors 😴']} debut={0.6} y={340} taille={54} accent={1} vitesse={30} /></>})],
	// les chiffres du site
	[20.5, 22.5, P({cote: 'gauche', pose: [[0, 'montre']], expression: 'content',
		children: <><GrosChiffre valeur={24} legende="styles de vidéos" debut={0.1} duree={0.6} y={40} /><GrosChiffre valeur={20} legende="voix prêtes" debut={1.14} duree={0.5} y={330} /></>})],
	// la fin : le logo, et l'appel des publications
	[22.5, 27.5, P({cote: 'gauche', pose: [[0, 'montre'], [1.2, 'pouce']], expression: [[0, 'sourire'], [1.2, 'rire']],
		children: <><Img src={staticFile('courante/' + B + 'images/logo-detoure.png')} style={{position: 'absolute', left: 80, top: 90, width: 420, objectFit: 'contain'}} /><Ecrit lignes={['Tu le veux aussi ?', 'Commente', '« JE VEUX »']} debut={0.9} y={300} taille={56} accent={2} vitesse={30} /></>})],
];
