// Exemple du dessin vectoriel « explication » (3.21) : trois plans, un décor complet chacun, des personnes aux vraies
// proportions qui bougent (elles parlent, montrent, lèvent les mains), et le titre en bandes empilées, fixe de la première
// à la dernière image. Toutes les briques sont dans moteur/src/vectoriel.tsx (import '../vectoriel').
import React from 'react';
import {Plan, Couche, Ecran} from '../scene';
import {lin} from '../dessins';
import {DecorBureau, DecorDesert, DecorVille, Bureau, Personne, PersonneAllongee, gensAuHasard, TitreBandesPlan, Gens} from '../vectoriel';

const PATRON: Gens = {haut: 'costume', couleur: '#2b3448', coiffure: 'degarni', cheveux: '#5a4a40', barbe: 'courte', lunettes: 'carrees'};
const TITRE = <Ecran><TitreBandesPlan lignes={['Il a tout perdu', 'en une nuit']} y={200} /></Ecran>;

export const PLANS: [number, number, React.FC][] = [
	// plan 1 (ouverture : sansEntree, tout est déjà là à l'image 0) : le patron à son bureau, il parle, inquiet
	[0, 3, () => <Plan debut={0} fin={3} sansEntree cam={(t) => ({z: lin(t, [0, 3], [1.05, 1.16]), x: 0, y: -120})}>{(t) => <>
		<Couche d={0.4}><DecorBureau t={t} /></Couche>
		<Couche d={1}><Personne x={540} y={1180} h={860} assis pose={t < 1.6 ? 'assis_bureau' : 'explique'} humeur="inquiet" parle t={t} gens={PATRON} /><Bureau x={540} y={1240} l={860} t={t} /></Couche>
		{TITRE}
	</>}</Plan>],
	// plan 2 : le désert, l'un montre l'horizon, l'autre lève les mains ; un troisième guette aux jumelles
	[3, 5.5, () => <Plan debut={3} fin={5.5}>{(t) => <>
		<Couche d={0.3}><DecorDesert t={t} /></Couche>
		<Couche d={1}>
			<Personne x={300} y={1340} h={600} pose="montre" humeur="choc" t={t} gens={{haut: 'uniforme', couleur: '#8a7a52', bas: '#6b5d40', coiffure: 'rases', chapeau: 'casquette', peau: '#b67a52'}} />
			<Personne x={780} y={1380} h={560} pose="mains_en_l_air" humeur="inquiet" t={t} flip gens={{haut: 'tshirt', couleur: '#d9a23a', coiffure: 'queue', femme: true, cheveux: '#7a4d2a'}} />
		</Couche>
		<Couche d={1.3}><PersonneAllongee x={560} y={1700} h={480} t={t} /></Couche>
		{TITRE}
	</>}</Plan>],
	// plan 3 : la ville la nuit, des figurants tirés au hasard (toujours les mêmes pour la même graine), qui marchent
	[5.5, 8, () => <Plan debut={5.5} fin={8} nuit>{(t) => <>
		<Couche d={0.3}><DecorVille t={t} sol={1330} /></Couche>
		<Couche d={1}>{[0, 1, 2, 3].map((i) => <Personne key={i} x={((160 + i * 260 + (t - 5.5) * 60 * (i % 2 ? 1 : -1)) % 1200 + 1200) % 1200 - 60} y={1400} h={480} pose={i === 1 ? 'telephone' : 'marche'} t={t + i} flip={i % 2 === 0} gens={gensAuHasard(i + 11)} />)}</Couche>
		{TITRE}
	</>}</Plan>],
];
