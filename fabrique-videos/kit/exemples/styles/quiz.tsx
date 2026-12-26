// Exemple des styles « Quiz » et « Vrai ou faux » (recettes/jeux.md, recettes/styles/quiz.md et vraifaux.md), raccourci à deux
// questions : une vraie vidéo en a 4. Ce qu'il montre : chaque question a son image, en clair, au milieu du jeu (`illustration`),
// et cette image change quand la réponse tombe (`illustrationApres`). Ici ce sont des dessins (SVG de 940 × 440) ; une vraie photo
// ou une vraie vidéo s'écrit `illustration="medias/pieuvre-1.jpg"`.
// Voix : « Quiz : tu fais 2 sur 2 sur les géants ? / Une pieuvre a combien de cœurs ? [pause 3,5 s] Trois ! Et quand elle nage,
// il y en a un qui s'arrête. / En été, la tour Eiffel grandit. Vrai ou faux ? [pause 3,5 s] Vrai ! Le fer gonfle avec la chaleur. »
import React from 'react';
import {IntroQuiz, Quiz, VraiFaux, FinQuiz} from '../formats';
import {useT} from '../formats/base';

const TRAIT = '#1b1430';
/** la mer ; `coeurs` : les trois cœurs s'allument, seulement une fois la réponse donnée */
const Pieuvre: React.FC<{coeurs?: boolean}> = ({coeurs}) => {
	const t = useT(), bras = [-165, -118, -70, -24, 24, 70, 118, 165];
	return (
		<g>
			<defs><linearGradient id="mer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3fb3d9" /><stop offset="1" stopColor="#0d4a7a" /></linearGradient></defs>
			<rect width={940} height={440} fill="url(#mer)" />
			{[90, 250, 700, 860].map((x, i) => <circle key={i} cx={x} cy={440 - ((t * 60 + i * 130) % 460)} r={9 + i * 2} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={4} />)}
			<path d="M0 440 V404 Q230 372 470 400 T940 392 V440 Z" fill="#e6c98d" />
			<g transform={`translate(470 ${205 + Math.sin(t * 2.4) * 8}) scale(.92)`}>
				{bras.map((x, i) => { const o = Math.sin(t * 3 + i) * 22; return <path key={i} d={`M${x * 0.5} 60 Q${x * 0.9 + o} 130 ${x * 1.15} 168 T${x * 1.5 + o} 196`} fill="none" stroke={TRAIT} strokeWidth={42} strokeLinecap="round" />; })}
				{bras.map((x, i) => { const o = Math.sin(t * 3 + i) * 22; return <path key={i} d={`M${x * 0.5} 60 Q${x * 0.9 + o} 130 ${x * 1.15} 168 T${x * 1.5 + o} 196`} fill="none" stroke="#ff6f61" strokeWidth={29} strokeLinecap="round" />; })}
				<path d="M-118 60 C-150 -190 150 -190 118 60 Q0 116 -118 60 Z" fill="#ff6f61" stroke={TRAIT} strokeWidth={8} />
				<circle cx={-44} cy={18} r={25} fill="#fff" stroke={TRAIT} strokeWidth={5} /><circle cx={44} cy={18} r={25} fill="#fff" stroke={TRAIT} strokeWidth={5} />
				<circle cx={-40} cy={22} r={11} fill={TRAIT} /><circle cx={40} cy={22} r={11} fill={TRAIT} />
				{coeurs && [[-52, -58], [0, -88], [52, -58]].map(([x, y], i) => <path key={i} transform={`translate(${x} ${y}) scale(${1.15 + 0.16 * Math.abs(Math.sin(t * 5 + i))})`} d="M0 18 C-30 -4 -17 -26 0 -12 C17 -26 30 -4 0 18 Z" fill="#e01f3d" stroke="#fff" strokeWidth={4} />)}
			</g>
		</g>
	);
};
/** Paris ; `ete` : le soleil tape et la tour dépasse son trait */
const Tour: React.FC<{ete?: boolean}> = ({ete}) => {
	const t = useT(), k = ete ? 1.12 : 1;
	return (
		<g>
			<rect width={940} height={440} fill={ete ? '#ffd98a' : '#bfe3f5'} />
			<circle cx={770} cy={95} r={ete ? 58 + 4 * Math.sin(t * 6) : 40} fill="#ffb020" stroke={TRAIT} strokeWidth={6} />
			<path d="M0 392 Q240 372 470 392 T940 388 V440 H0 Z" fill="#6fb56a" stroke={TRAIT} strokeWidth={6} />
			<g transform={`translate(400 398) scale(.9 ${0.9 * k})`} stroke={TRAIT} strokeLinejoin="round">
				<path d="M-118 0 C-70 -70 -26 -190 -12 -330 H12 C26 -190 70 -70 118 0 H70 Q0 -96 -70 0 Z" fill="#a8744a" strokeWidth={8} />
				<path d="M-66 -96 H66 M-36 -186 H36" fill="none" strokeWidth={16} strokeLinecap="round" />
				<path d="M0 -330 V-364" strokeWidth={10} strokeLinecap="round" />
			</g>
			<path d="M250 70 H560" stroke="#e01f3d" strokeWidth={7} strokeDasharray="20 14" />
			{ete && <path d={`M640 ${150 + 6 * Math.sin(t * 7)} V${60 + 6 * Math.sin(t * 7)} M612 88 L640 56 L668 88`} fill="none" stroke="#e01f3d" strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />}
		</g>
	);
};

export const PLANS: [number, number, React.FC][] = [
	[0, 1.4, () => <IntroQuiz total={2} theme="Les géants" chances={[3, 2]} />],
	[1.4, 9.4, () => <Quiz numero={1} total={2} defi={{total: 2, chances: [3, 2]}} question="Une pieuvre a combien de cœurs ?" choix={['Un seul', 'Trois', 'Huit']} bonne={1} reflexion={3} compteA={2.2}
		explication="Et quand elle nage, l'un des trois s'arrête." illustration={<Pieuvre />} illustrationApres={<Pieuvre coeurs />} />],
	[9.4, 17.4, () => <VraiFaux numero={2} total={2} affirmation="En été, la tour Eiffel grandit de quelques centimètres." reponse={true} reflexion={3} compteA={2.6}
		explication="Le fer gonfle avec la chaleur." illustration={<Tour />} illustrationApres={<Tour ete />} />],
	[17.4, 20, () => <FinQuiz total={2} />],
];
