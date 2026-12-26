// Exemple complet du style « De chaque pays » (chaquepays) : « Les bonbons et gâteaux de chaque pays », la vidéo de
// démonstration de Clap. Pas de présentation : la vidéo s'ouvre directement sur la France déjà colorée, et le titre permanent
// est en haut dès la première image. Tout le mouvement est dans <VoyageSat> (moteur/src/formats/voyage.tsx) : le vol d'un pays
// à l'autre, la vraie Terre vue de l'espace pour les longs voyages, le pays qui se soulève quand la voix le nomme, ses choses qui en
// jaillissent, la question finale avec toutes les choses en orbite. Ici, on ne donne que les données :
//   COUCHES : medias/carte/couches.json, écrit par outils/carte.py (EOX Sentinel-2 sans nuages, CC BY 4.0) ;
//   T       : les moments, écrits par un petit script (caler.py) d'après phrases.txt ;
//   ETAPES  : les pays dans l'ordre du voyage. `image` = medias/logos/<image>.png, un vrai logo ou une vraie chose, détouré par
//             outils/autocollant.py ; `titre` écrit le nom d'une chose sous son autocollant quand elle n'a pas de logo.
// Ne recopie jamais ce sujet (recettes/sujets-pris.json) : c'est la manière qui sert d'exemple.
// Attention : cette démo date d'avant la règle « 2, 3 choses ou plus par pays » (recettes/styles/chaquepays.md ; ici, plusieurs pays
// n'en ont qu'une), et d'avant celle du premier pays : une nouvelle vidéo commence par celui dont la réponse surprend le plus.
import React from 'react';
import {usePolicesSat} from '../formats/satellite';
import {EtapeSat, VoyageSat} from '../formats/voyage';

const COUCHES = {"monde": {"x0": 0.0, "y0": 0.0, "x1": 1.0, "y1": 1.0, "l": 4096, "h": 4096, "ton": 1}, "europe": {"x0": 0.4609375, "y0": 0.28125, "x1": 0.5625, "y1": 0.40625, "l": 3328, "h": 4096, "ton": 1}, "nord": {"x0": 0.5, "y0": 0.203125, "x1": 0.59375, "y1": 0.328125, "l": 1536, "h": 2048, "ton": 1}, "turquie": {"x0": 0.5625, "y0": 0.359375, "x1": 0.640625, "y1": 0.40625, "l": 1280, "h": 768, "ton": 1}, "usa": {"x0": 0.140625, "y0": 0.328125, "x1": 0.328125, "y1": 0.4375, "l": 3072, "h": 1792, "ton": 1}, "japon": {"x0": 0.8359375, "y0": 0.3515625, "x1": 0.9140625, "y1": 0.421875, "l": 2560, "h": 2304, "ton": 1}, "canada": {"x0": 0.09375, "y0": 0.1875, "x1": 0.375, "y1": 0.40625, "l": 2304, "h": 1792, "ton": 1}, "mexique": {"x0": 0.171875, "y0": 0.390625, "x1": 0.265625, "y1": 0.46875, "l": 1536, "h": 1280, "ton": 1}, "bresil": {"x0": 0.28125, "y0": 0.46875, "x1": 0.4375, "y1": 0.625, "l": 1280, "h": 1280, "ton": 1}, "australie": {"x0": 0.796875, "y0": 0.515625, "x1": 0.9375, "y1": 0.65625, "l": 2304, "h": 2304, "ton": 1}};
// moments (en secondes)
const T = {"france": 0.56, "carambar": 1.51, "malabar": 2.35, "belgique": 3.25, "cotedor": 4.38, "paysbas": 5.04, "drop": 6.56, "allemagne": 7.42, "haribo": 8.85, "ritter": 9.96, "suisse": 11.22, "toblerone": 11.95, "italie": 13.96, "kinder": 15.62, "rocher": 16.31, "tictac": 17.4, "ru": 18.34, "cadbury": 19.29, "smarties": 20.33, "kitkat": 21.2, "suede": 22.22, "daim": 22.96, "finlande": 23.84, "salmiakki": 24.56, "turquie": 26.58, "ulker": 28.02, "canada": 30.42, "coffeecrisp": 31.43, "usa": 32.73, "mms": 33.56, "reeses": 34.38, "mexique": 35.04, "piment": 36.16, "bresil": 37.78, "lacta": 39.18, "japon": 39.98, "pocky": 41.18, "matcha": 42.8, "coree": 43.6, "pepero": 45.36, "australie": 46.56, "timtam": 47.56, "espagne": 49.13, "chupa": 50.0, "question": 56.45, "fin": 56.65, "fin_video": 59.47};

const ETAPES: EtapeSat[] = [
	{geo: 'France', nom: 'FRANCE', lon: 2.4, lat: 46.6, z: 19000, couleur: '#4d7cff', t: T.france, choses: [{image: 'carambar', t: T.carambar}, {image: 'malabar', t: T.malabar}]},
	{geo: 'Belgium', nom: 'BELGIQUE', lon: 4.6, lat: 50.6, z: 30000, couleur: '#9b5cff', t: T.belgique, choses: [{image: 'cotedor', t: T.cotedor}]},
	{geo: 'Netherlands', nom: 'PAYS-BAS', lon: 5.5, lat: 52.2, z: 28000, couleur: '#ff9a3c', t: T.paysbas, choses: [{image: 'drop', t: T.drop}]},
	{geo: 'Germany', nom: 'ALLEMAGNE', lon: 10.4, lat: 51.0, z: 15000, couleur: '#ffc93a', t: T.allemagne, choses: [{image: 'haribo', t: T.haribo}, {image: 'ritter', t: T.ritter}]},
	{geo: 'Switzerland', nom: 'SUISSE', lon: 8.2, lat: 46.8, z: 30000, couleur: '#ff5b5b', t: T.suisse, choses: [{image: 'toblerone', t: T.toblerone}]},
	{geo: 'Italy', nom: 'ITALIE', lon: 12.6, lat: 42.6, z: 12500, couleur: '#2fcf8a', t: T.italie, choses: [{image: 'kinder', t: T.kinder}, {image: 'rocher', t: T.rocher}, {image: 'tictac', t: T.tictac}]},
	{geo: 'United Kingdom', nom: 'ROYAUME-UNI', lon: -2.2, lat: 53.6, z: 12500, couleur: '#ff6f9e', t: T.ru, choses: [{image: 'cadbury', t: T.cadbury}, {image: 'smarties', t: T.smarties}, {image: 'kitkat', t: T.kitkat}]},
	{geo: 'Sweden', nom: 'SUÈDE', lon: 16, lat: 61.5, z: 8300, couleur: '#4d7cff', t: T.suede, choses: [{image: 'daim', t: T.daim}]},
	{geo: 'Finland', nom: 'FINLANDE', lon: 26, lat: 64.5, z: 9500, couleur: '#ff6f9e', t: T.finlande, choses: [{image: 'salmiakki', t: T.salmiakki}]},
	{geo: 'Turkey', nom: 'TURQUIE', lon: 35, lat: 39, z: 12500, couleur: '#ff5b5b', t: T.turquie, choses: [{image: 'ulker', t: T.ulker}]},
	{geo: 'Canada', nom: 'CANADA', lon: -96, lat: 54, z: 3600, couleur: '#ffc93a', t: T.canada, choses: [{image: 'coffeecrisp', t: T.coffeecrisp}]},
	{geo: 'United States of America', nom: 'ÉTATS-UNIS', lon: -97, lat: 39, z: 3400, couleur: '#9b5cff', t: T.usa, choses: [{image: 'mms', t: T.mms}, {image: 'reeses', t: T.reeses}]},
	{geo: 'Mexico', nom: 'MEXIQUE', lon: -102, lat: 23.5, z: 7800, couleur: '#2fcf8a', t: T.mexique, choses: [{image: 'piment', t: T.piment}]},
	{geo: 'Brazil', nom: 'BRÉSIL', lon: -53, lat: -12, z: 6200, couleur: '#ffc93a', t: T.bresil, choses: [{image: 'lacta', t: T.lacta}]},
	{geo: 'Japan', nom: 'JAPON', lon: 137.5, lat: 36.8, z: 9000, couleur: '#ff6f9e', t: T.japon, choses: [{image: 'pocky', t: T.pocky}, {image: 'matcha', t: T.matcha}]},
	{geo: 'South Korea', nom: 'CORÉE DU SUD', lon: 127.8, lat: 36.3, z: 26000, couleur: '#4d7cff', t: T.coree, choses: [{image: 'lotte', t: T.pepero}]},
	{geo: 'Australia', nom: 'AUSTRALIE', lon: 134, lat: -25, z: 4000, couleur: '#9b5cff', t: T.australie, choses: [{image: 'arnotts', t: T.timtam}]},
	{geo: 'Spain', nom: 'ESPAGNE', lon: -3.7, lat: 40.2, z: 14000, couleur: '#ff9a3c', t: T.espagne, choses: [{image: 'chupa', t: T.chupa}]},
];

const Voyage: React.FC = () => {
	usePolicesSat();
	return <VoyageSat couches={COUCHES} etapes={ETAPES} question={T.question} fin={T.fin_video} texte="TU PRÉFÈRES LEQUEL ?"
		titre={[['LES BONBONS ET GÂTEAUX', '#fff'], ['DE CHAQUE PAYS', '#ffe14d']]} couleurTitre="#e8314a" />;
};

export const PLANS: [number, number, React.FC][] = [[0, T.fin_video, Voyage]];
