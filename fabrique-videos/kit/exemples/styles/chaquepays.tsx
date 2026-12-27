// Exemple complet du style « De chaque pays » (chaquepays) : « Les bonbons et gâteaux de chaque pays », la vidéo de
// démonstration de Clap. Pas de présentation : la vidéo s'ouvre directement sur la France déjà colorée, et le titre permanent
// est en haut dès la première image. Tout le mouvement est dans <VoyageSat> (moteur/src/formats/voyage.tsx) : le vol d'un pays
// à l'autre au-dessus de la vraie Terre en relief, l'avion, les nuages, le pays qui se soulève en bloc avec son drapeau quand la voix le
// nomme, sa plaque, ses choses plantées dessus, la question finale avec tous les pays soulevés et toutes les choses en orbite. Ici, on ne
// donne que les données :
//   T       : les moments, écrits par un petit script (caler.py) d'après phrases.txt ;
//   ETAPES  : les pays dans l'ordre du voyage. `geo` = le nom du pays, en français : Clap connaît sa place, sa taille et son drapeau.
//             `image` = medias/logos/<image>.png, un vrai logo ou une vraie chose, détouré par outils/autocollant.py ; `titre` écrit le nom
//             d'une chose dessous quand elle n'a pas de logo.
// Les cartes se préparent en une commande, avec les mêmes noms : python3 outils/carte.py <dossier> --pays France Belgique "Pays-Bas" …
// Ne recopie jamais ce sujet (recettes/sujets-pris.json) : c'est la manière qui sert d'exemple.
// Attention : cette démo date d'avant la règle « 2, 3 choses ou plus par pays » (recettes/styles/chaquepays.md ; ici, plusieurs pays
// n'en ont qu'une), et d'avant celle du premier pays : une nouvelle vidéo commence par celui dont la réponse surprend le plus.
import React from 'react';
import {EtapeSat, VoyageSat} from '../formats/voyage';

// moments (en secondes)
const T = {"france": 0.56, "carambar": 1.51, "malabar": 2.35, "belgique": 3.25, "cotedor": 4.38, "paysbas": 5.04, "drop": 6.56, "allemagne": 7.42, "haribo": 8.85, "ritter": 9.96, "suisse": 11.22, "toblerone": 11.95, "italie": 13.96, "kinder": 15.62, "rocher": 16.31, "tictac": 17.4, "ru": 18.34, "cadbury": 19.29, "smarties": 20.33, "kitkat": 21.2, "suede": 22.22, "daim": 22.96, "finlande": 23.84, "salmiakki": 24.56, "turquie": 26.58, "ulker": 28.02, "canada": 30.42, "coffeecrisp": 31.43, "usa": 32.73, "mms": 33.56, "reeses": 34.38, "mexique": 35.04, "piment": 36.16, "bresil": 37.78, "lacta": 39.18, "japon": 39.98, "pocky": 41.18, "matcha": 42.8, "coree": 43.6, "pepero": 45.36, "australie": 46.56, "timtam": 47.56, "espagne": 49.13, "chupa": 50.0, "question": 56.45, "fin": 56.65, "fin_video": 59.47};

const ETAPES: EtapeSat[] = [
	{geo: 'France', t: T.france, choses: [{image: 'carambar', t: T.carambar}, {image: 'malabar', t: T.malabar}]},
	{geo: 'Belgique', t: T.belgique, choses: [{image: 'cotedor', t: T.cotedor}]},
	{geo: 'Pays-Bas', t: T.paysbas, choses: [{image: 'drop', t: T.drop}]},
	{geo: 'Allemagne', t: T.allemagne, choses: [{image: 'haribo', t: T.haribo}, {image: 'ritter', t: T.ritter}]},
	{geo: 'Suisse', t: T.suisse, choses: [{image: 'toblerone', t: T.toblerone}]},
	{geo: 'Italie', t: T.italie, choses: [{image: 'kinder', t: T.kinder}, {image: 'rocher', t: T.rocher}, {image: 'tictac', t: T.tictac}]},
	{geo: 'Royaume-Uni', t: T.ru, choses: [{image: 'cadbury', t: T.cadbury}, {image: 'smarties', t: T.smarties}, {image: 'kitkat', t: T.kitkat}]},
	{geo: 'Suède', t: T.suede, choses: [{image: 'daim', t: T.daim}]},
	{geo: 'Finlande', t: T.finlande, choses: [{image: 'salmiakki', t: T.salmiakki}]},
	{geo: 'Turquie', t: T.turquie, choses: [{image: 'ulker', t: T.ulker}]},
	{geo: 'Canada', t: T.canada, choses: [{image: 'coffeecrisp', t: T.coffeecrisp}]},
	{geo: 'États-Unis', t: T.usa, choses: [{image: 'mms', t: T.mms}, {image: 'reeses', t: T.reeses}]},
	{geo: 'Mexique', t: T.mexique, choses: [{image: 'piment', t: T.piment}]},
	{geo: 'Brésil', t: T.bresil, choses: [{image: 'lacta', t: T.lacta}]},
	{geo: 'Japon', t: T.japon, choses: [{image: 'pocky', t: T.pocky}, {image: 'matcha', t: T.matcha}]},
	{geo: 'Corée du Sud', t: T.coree, choses: [{image: 'lotte', t: T.pepero}]},
	{geo: 'Australie', t: T.australie, choses: [{image: 'arnotts', t: T.timtam}]},
	{geo: 'Espagne', t: T.espagne, choses: [{image: 'chupa', t: T.chupa}]},
];

const Voyage: React.FC = () => <VoyageSat etapes={ETAPES} question={T.question} fin={T.fin_video} texte="TU PRÉFÈRES LEQUEL ?"
	titre={[['LES BONBONS ET GÂTEAUX', '#fff'], ['DE CHAQUE PAYS', '#ffe14d']]} couleurTitre="#e8314a" />;

export const PLANS: [number, number, React.FC][] = [[0, T.fin_video, Voyage]];
