import React from 'react';
import {Media, Legende, POV, Conversation, Quiz, VraiFaux, FinQuiz, IntroClassement, Place, Compteur, Comparaison, Barres, Carte, AvantApres, Expression} from '../formats';

export const PLANS: [number, number, React.FC][] = [
	[0, 6, () => <><Media src="medias/lion-dort-1.mp4" duree={14.2} /><Legende texte="Un lion dort jusqu'à 20 heures par jour" sous="Images réelles" /></>],
	[6, 13, () => <><Media src="medias/boulangerie-2.jpg" mouvement="gauche" /><POV texte="tu es boulanger à Paris en 1789" /></>],
	[13, 23, () => <Conversation contact="Maman" avatar="👩" messages={[
		{de: 'moi', texte: "Maman, j'ai un truc à te dire", t: 0.5}, {de: 'lui', texte: 'Quoi ?? 😳', t: 2}, {de: 'moi', texte: "J'ai mangé le gâteau du mariage", t: 3.6},
		{de: 'lui', texte: 'LE gâteau ?', t: 5.2}, {de: 'lui', texte: 'Celui de ta sœur ???', t: 6.4}, {de: 'moi', texte: 'Il était très bon 🙂', t: 8}]} />],
	// Dans une vraie vidéo quiz ou vrai ou faux, le PREMIER plan est l'ouverture, avec le vrai nombre de questions :
	// [0, 1.3, () => <IntroQuiz total={5} theme="Animaux" reflexion={3} chances={3} />],   (la voix : « Tu fais 5 sur 5 ? », rien d'autre)
	// puis la question 1 avant 1,5 s, le défi écrit en haut : <Quiz numero={1} total={5} defi={{total: 5, chances: 3}} … />
	[23, 31, () => <Quiz numero={1} total={5} question="Quel animal dort le plus ?" choix={['Le chat', 'Le koala', 'Le chien']} bonne={1} explication="Le koala dort jusqu'à 22 heures par jour." />],
	[31, 39, () => <VraiFaux affirmation="Le cœur d'une crevette se trouve dans sa tête." reponse={true} explication="Il est logé dans la partie avant de son corps, avec la tête." />],
	[39, 42, () => <IntroClassement titre="Les animaux les plus rapides" sous="Le numéro 1 va te surprendre" />],
	[42, 47, () => <Place rang={3} titre="Le lion" sous="jusqu'à 80 km/h" src="medias/lion-1.jpg" />],
	[47, 52, () => <Place rang={1} titre="Le guépard" sous="jusqu'à 110 km/h" src="medias/guepard-1.jpg" />],
	[52, 58, () => <Compteur avant="Pour compter jusqu'à un milliard, il te faudrait…" a={31.7} decimales={1} unite="ans" legende="à un nombre par seconde, sans jamais dormir" />],
	[58, 65, () => <Comparaison titre="Si la Terre était une bille…" gauche={{nom: 'la Terre : une bille', emoji: '🌍', taille: 1}} droite={{nom: 'le Soleil : la hauteur d’une porte', emoji: '☀️', taille: 109}} />],
	[65, 71, () => <Barres titre="Vitesse maximale" unite="km/h" elements={[{nom: 'Guépard', valeur: 110, emoji: '🐆'}, {nom: 'Cheval', valeur: 88, emoji: '🐎'}, {nom: 'Lion', valeur: 80, emoji: '🦁'}, {nom: 'Humain', valeur: 44, emoji: '🏃'}]} />],
	[71, 79, () => <Carte titre="Le voyage de Magellan (1519)" centre={[-20, 5]} zoom={0.95} zoomFin={1.05} duree={8} pays={['Spain', 'Philippines']} trajet={[[-6.3, 36.8], [-15.5, 28.1], [-43.2, -22.9], [-70.9, -53.2], [-120, -20], [123.9, 10.3]]} trajetDuree={5} points={[{nom: 'Espagne', lon: -6.3, lat: 36.8, t: 0.4}, {nom: 'Philippines', lon: 123.9, lat: 10.3, t: 5.5}]} />],
	[79, 87, () => <AvantApres titre="La tour Eiffel" avant={{src: 'medias/paris-avant-1.jpg', etiquette: '1887', texte: 'Le contrat de construction'}} apres={{src: 'medias/paris-apres-1.jpg', etiquette: "Aujourd'hui", texte: 'Plus de 6 millions de visiteurs par an'}} />],
	[87, 94, () => <Expression expression="Poser un lapin" sens="Ne pas venir à un rendez-vous, sans prévenir." />],
	[94, 98, () => <FinQuiz texte="11 nouveaux formats" sous="dans Clap 🎬" />],
];
