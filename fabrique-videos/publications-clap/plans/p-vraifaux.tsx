// « Trois idées sur les vidéos sans visage » : un vrai ou faux monté avec les jeux de Clap. Le dessin animé montré est celui que Clap a fait seul.
import React from 'react';
import {IntroQuiz, VraiFaux, FinQuiz, Media} from '../formats';
import {Adresse, Coches, Ordi} from './style/commun';

export const PLANS: [number, number, React.FC][] = [
	[0, T(1)-.1, () => <IntroQuiz total={3} theme="Vrai ou faux" defi="Vidéos sans visage" chances={2} palette="violet" objets="🎬 🎙️ 🤖 💻 🎨 🎵" />],
	[T(1)-.1, T(2,'Il')-.12, () => <VraiFaux numero={1} total={3} defi={{total: 3, chances: 2}} palette="soleil" affirmation="Un logiciel peut faire ce dessin animé tout seul." reponse={true} reflexion={2} compteA={R(2)-2.05} explication="Oui, du début à la fin." illustration="medias/facteur-l.mp4" illustrationDuree={3.5} />],
	[T(2,'Il')-.12, T(3)-.1, () => <><Media src="medias/facteur-reve.mp4" duree={3.95} assombrir={0} /><Coches y={715} pas={122} taille={60} liste={[[R(2,'idée')-.1, 'l’idée'], [R(2,'écrit')-.1, 'le texte'], [R(2,'dessine')-.1, 'le dessin'], [R(2,'voix')-.1, 'la voix'], [R(2,'monte')-.1, 'le montage']]} /></>],
	[T(3)-.1, T(4,'Une')-.12, () => <VraiFaux numero={2} total={3} palette="ocean" affirmation="Pour faire des vidéos, il faut montrer sa tête." reponse={false} reflexion={2} compteA={R(4)-2.05} explication="On peut rester caché." illustration="🤳" illustrationApres="🎙️ 🎬" />],
	[T(4,'Une')-.12, T(4,'les')-.1, () => <Media src="medias/facteur-mur.mp4" duree={6} depart={0.3} assombrir={0} />],
	[T(4,'les')-.1, T(4,'et')-.1, () => <Media src="medias/decoupe.mp4" duree={8} depart={1} assombrir={0} />],
	[T(4,'et')-.1, T(5)-.1, () => <Media src="medias/illusion.mp4" duree={8} depart={2} assombrir={0} />],
	[T(5)-.1, T(6,'Il')-.12, () => <VraiFaux numero={3} total={3} palette="nuit" affirmation="Ce logiciel, tu le paies tous les mois." reponse={false} reflexion={2} compteA={R(6)-2.05} explication="Une seule fois." illustration="💳 📅" illustrationApres="💳 ✅" />],
	[T(6,'Il')-.12, T(7)-.1, () => <><Media src="medias/facteur-mur.mp4" duree={6} depart={3.4} assombrir={0.4} flou={16} /><Ordi y={330} l={960} t0={-0.05} vues={[[0, 'medias/p-fini.jpg', 1180, 700, 1000], [R(6,'et')-.05, 'medias/c-styles-0.jpg', 20, 700, 1240]]} /><Adresse t0={R(6,'et')-.1} y={1130} /></>],
	[T(7)-.1, T(8)+1.7, () => <><FinQuiz total={3} texte="Combien sur 3 ?" palette="foret" /></>],
];
