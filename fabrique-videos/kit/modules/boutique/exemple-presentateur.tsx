// Exemple complet de « Pub de ma boutique » (clapshorts.fr, 25 s) : construction « Le présentateur », avec son propre texte
// (exemple-texte-presentateur.txt), jamais celui du bonhomme. T = le début de chaque phrase, lu dans phrases.txt.
import React from 'react';
import {Img, staticFile} from 'remotion';
import {Photo, Tampon, PolicesMarque, marque} from '../modules/boutique';
import {PlanPresentateur, Ecrit, Emojis, GrosChiffre, Compare} from '../formats';

const M = marque({fond: '#06070f', fond2: '#1e2142', accent: '#ffd23f', surAccent: '#13152b', titres: 'Bricolage Grotesque', corps: 'Instrument Sans'});
const B = 'medias/boutique/';
// un autre présentateur que celui de la première pub : lunettes, chemise bleue, bureau
const PERSO = {espece: 'humain', silhouette: 'homme', age: 'adulte', peau: '#c98c5e', visage: 'carre', coiffure: 'raie', cheveux: '#2b211c',
	sourcils: 'epais', nez: 'rond', barbe: 'barbe', lunettes: 'carrees', tenue: 'chemise', couleur_tenue: '#2f5aa8', accessoire: 'aucun', chapeau: 'aucun', joues: 'non'};
const P = (props: React.ComponentProps<typeof PlanPresentateur>) => () => <PlanPresentateur decor="bureau" personnage={PERSO} {...props} />;
// T = le début de chaque phrase (phrases.txt), FIN = la fin de la vidéo
const T = [0, 2.58, 4.82, 8.02, 11.53, 15.09, 18.36, 21.89], FIN = 25.5;

/** l'accroche en très grand, posée dès l'image 0 au-dessus du présentateur */
const Accroche: React.FC = () => (
	<div style={{position: 'absolute', left: 40, right: 40, top: 120, textAlign: 'center'}}>
		<PolicesMarque m={M} />
		<span style={{display: 'inline-block', padding: '26px 36px', background: '#fff', border: '8px solid #13152b', borderRadius: 40, boxShadow: '0 14px 0 rgba(19,21,43,.3)',
			font: "800 104px/1.02 'Bricolage Grotesque'", letterSpacing: '-0.035em', color: '#13152b'}}>
			Et si ta prochaine vidéo se faisait <span style={{background: '#ffd23f', padding: '0 14px', borderRadius: 16, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'}}>pendant que tu dors</span> ?
		</span>
	</div>
);

/** le logo du site (blanc) sur un cartouche aux couleurs de la boutique : il se lit sur le tableau blanc */
const Logo: React.FC<{top: number}> = ({top}) => (
	<div style={{position: 'absolute', left: 60, right: 60, top, padding: '26px 30px', borderRadius: 30, background: '#13152b', display: 'flex', justifyContent: 'center'}}>
		<Img src={staticFile('courante/' + B + 'images/logo-detoure.png')} style={{width: 380, objectFit: 'contain'}} />
	</div>
);

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : la promesse, dite et écrite dès l'image 0 (pas de bulle : ce serait la même phrase deux fois)
	[0, T[1] - 0.2, () => <><PlanPresentateur decor="bureau" personnage={PERSO} tableau={false} sousTitres={false} pose={[[0, 'index'], [1.6, 'bras_ouverts']]} expression={[[0, 'malicieux'], [1.6, 'sourire']]} /><Accroche /></>],
	// ce que c'est : Clap, sur ton ordinateur
	[T[1] - 0.2, T[2] - 0.2, P({cote: 'gauche', pose: [[0, 'montre'], [1.4, 'explique']], expression: [[0, 'sourire'], [1.4, 'content']],
		children: <><Logo top={110} /><Ecrit lignes={['sur ton', 'ordinateur 💻']} debut={1.0} y={330} taille={64} accent={1} vitesse={30} /></>})],
	// l'histoire, et les faits confirmés
	[T[2] - 0.2, T[3] - 0.2, P({pose: [[0, 'explique'], [1.6, 'index']], expression: [[0, 'serieux'], [1.6, 'malicieux']], titreTableau: 'CHAQUE FAIT',
		children: <><Emojis liste={['💡', '🔎', '🔎']} debut={0.1} ecart={0.5} taille={110} y={70} /><GrosChiffre valeur={2} legende="sources qui le confirment" debut={2.2} duree={0.4} y={250} /></>})],
	// la voix, le montage, le contrôleur : une vraie vidéo faite par Clap
	[T[3] - 0.2, T[4] - 0.2, P({cote: 'gauche', pose: [[0, 'parle'], [1.2, 'montre'], [3.0, 'pouce']], expression: [[0, 'sourire'], [3.0, 'content']], titreTableau: 'PUIS RELUE',
		children: <><Photo src={B + 'images/video-1.mp4'} video x={150} y={100} l={300} h={510} /><Tampon m={M} texte="CONTRÔLÉE" t0={2.8} x={300} y={420} /></>})],
	// les styles et les voix
	[T[4] - 0.2, T[5] - 0.2, P({pose: [[0, 'bras_ouverts'], [1.8, 'montre']], expression: [[0, 'rire'], [1.8, 'content']],
		children: <><Emojis liste={['❓', '📖', '🎙️']} debut={0.05} ecart={0.35} taille={90} y={20} /><GrosChiffre valeur={24} legende="styles de vidéos" debut={1.6} duree={0.6} y={140} /><GrosChiffre valeur={20} legende="voix prêtes" debut={2.6} duree={0.5} y={380} /></>})],
	// ta propre voix
	[T[5] - 0.2, T[6] - 0.2, P({cote: 'gauche', pose: [[0, 'index'], [1.5, 'explique']], expression: [[0, 'etonne'], [1.5, 'sourire']], titreTableau: 'TA PROPRE VOIX',
		children: <><Emojis liste={['🎙️']} debut={0.1} taille={170} y={90} /><GrosChiffre valeur={15} legende="secondes d'enregistrement" debut={2.4} duree={0.6} y={300} /></>})],
	// tu valides, ou Clap fait tout
	[T[6] - 0.2, T[7] - 0.2, P({pose: [[0, 'explique'], [1.6, 'haussement']], expression: [[0, 'serieux'], [1.6, 'malicieux']], titreTableau: 'À TOI DE VOIR',
		children: <Compare gauche={{emoji: '✅', titre: 'Tu valides', texte: 'chaque vidéo'}} droite={{emoji: '🎬', titre: 'Clap fait tout', texte: 'de A à Z'}} debut={0.2} ecart={1.1} />})],
	// la fin : le logo et l'appel des publications
	[T[7] - 0.2, FIN, P({cote: 'gauche', pose: [[0, 'montre'], [1.2, 'pouce']], expression: [[0, 'sourire'], [1.2, 'rire']],
		children: <><Logo top={90} /><Ecrit lignes={['Tu le veux aussi ?', 'Commente', '« JE VEUX »']} debut={0.15} y={300} taille={58} accent={2} vitesse={48} /></>})],
];
