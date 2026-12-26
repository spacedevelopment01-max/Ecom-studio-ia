// Exemple des styles « Quiz » et « Vrai ou faux » (recettes/jeux.md, recettes/styles/quiz.md et vraifaux.md), raccourci à deux
// questions : une vraie vidéo en a 4. Ce qu'il montre : chaque question a son image, en clair, au milieu du jeu (`illustration`),
// et cette image change quand la réponse tombe (`illustrationApres`). Un objet en vraie 3D s'écrit avec son émoji (`illustration="🐙"`,
// plusieurs séparés par une espace) ; une vraie photo ou une vraie vidéo : `illustration="medias/pieuvre-1.jpg"`.
// Voix : « Quiz : tu fais 2 sur 2 sur les géants ? / Une pieuvre a combien de cœurs ? [pause 3,5 s] Trois ! Et quand elle nage,
// il y en a un qui s'arrête. / En été, la tour Eiffel grandit. Vrai ou faux ? [pause 3,5 s] Vrai ! Le fer gonfle avec la chaleur. »
import React from 'react';
import {IntroQuiz, Quiz, VraiFaux, FinQuiz} from '../formats';

export const PLANS: [number, number, React.FC][] = [
	[0, 1.4, () => <IntroQuiz total={2} theme="Les géants" chances={[3, 2]} />],
	[1.4, 9.4, () => <Quiz numero={1} total={2} defi={{total: 2, chances: [3, 2]}} question="Une pieuvre a combien de cœurs ?" choix={['Un seul', 'Trois', 'Huit']} bonne={1} reflexion={3} compteA={2.2}
		explication="Et quand elle nage, l'un des trois s'arrête." illustration="🐙" illustrationApres="❤️ ❤️ ❤️" />],
	[9.4, 17.4, () => <VraiFaux numero={2} total={2} affirmation="En été, la tour Eiffel grandit de quelques centimètres." reponse={true} reflexion={3} compteA={2.6}
		explication="Le fer gonfle avec la chaleur." illustration="🗼" illustrationApres="🗼 ☀️" />],
	[17.4, 20, () => <FinQuiz total={2} />],
];
