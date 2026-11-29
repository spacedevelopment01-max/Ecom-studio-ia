// Exemple complet du style « A contre B » (recettes/styles/duel.md) : lion contre tigre, 32 s, un seul plan.
// Voix : « Lion contre tigre : qui gagne sur le papier ? / Le poids : un lion mâle pèse de 150 à 250 kilos, un tigre du
// Bengale de 180 à 260. Point pour le tigre. / La vitesse de pointe : les sources ne sont pas d'accord, alors pas de chiffre.
// / Le mode de vie : le lion vit en groupe, le tigre vit seul. / Alors, qui gagne ? [pause 2 s] / Sur la balance, le tigre.
// Dans un vrai face-à-face ? À toi de juger, en commentaire. »
// pauses.json : [{"apres": "Alors, qui gagne ?", "duree": 2}] ; config.json : "sousTitres": "bas", "sousTitresTaille": "petit".
// Chaque critère arrive au temps (t) où la voix commence à en parler (phrases.txt).
// Sources : lion mâle 150 à 250 kg (Toronto Zoo, Denver Zoo) ; tigre du Bengale mâle 180 à 260 kg (SeaWorld, WorldAtlas) ;
// vitesse : 50 à 60 km/h (Toronto Zoo) ou 80 km/h (Sydney Zoo) pour le lion, 40 à 80 km/h selon les sources pour le tigre :
// les sources se contredisent, donc aucun chiffre ; le lion est le seul grand félin qui vit en groupe, le tigre vit seul
// (Discover Wildlife, SeaWorld).
import React from 'react';
import {Duel} from '../formats';

export const PLANS: [number, number, React.FC][] = [
	[0, 32.28, () => <Duel
		gauche={{nom: 'Lion', sous: 'mâle adulte', dessin: 'lion'}}
		droite={{nom: 'Tigre', sous: 'mâle du Bengale', dessin: 'tigre'}}
		criteres={[
			// une fourchette : les barres prennent le milieu, l'écran écrit la fourchette (jamais un faux chiffre précis)
			{nom: 'Poids', t: 3.6, gauche: 200, droite: 220, texteGauche: '150 à 250 kg', texteDroite: '180 à 260 kg', gagnant: 'droite'},
			// les sources se contredisent : pas de chiffre, une phrase au centre
			{nom: 'Vitesse de pointe', t: 11.38, egal: "Les sources ne sont pas d'accord"},
			// un critère sans nombre
			{nom: 'Mode de vie', t: 17.05, texteGauche: 'en groupe', texteDroite: 'seul'},
		]}
		suspense={21.5}
		verdict={{t: 25.39, gagnant: 'juger', sous: 'Sur la balance : le tigre'}}
	/>],
];
