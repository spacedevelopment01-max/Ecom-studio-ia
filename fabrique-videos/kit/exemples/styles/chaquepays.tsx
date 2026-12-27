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

const COUCHES = {"france": {"x0": 0.453125, "y0": 0.234375, "x1": 0.5625, "y1": 0.40625, "l": 1792, "h": 2816, "ton": 1, "ombre": 1}, "belgique": {"x0": 0.5, "y0": 0.3125, "x1": 0.5234375, "y1": 0.3515625, "l": 1536, "h": 2560, "ton": 1, "ombre": 1}, "paysbas": {"x0": 0.5, "y0": 0.296875, "x1": 0.53125, "y1": 0.3515625, "l": 1024, "h": 1792, "ton": 1, "ombre": 1}, "allemagne": {"x0": 0.484375, "y0": 0.234375, "x1": 0.578125, "y1": 0.375, "l": 1536, "h": 2304, "ton": 1, "ombre": 1}, "suisse": {"x0": 0.5078125, "y0": 0.32421875, "x1": 0.5390625, "y1": 0.3671875, "l": 2048, "h": 2816, "ton": 1, "ombre": 1}, "italie": {"x0": 0.484375, "y0": 0.25, "x1": 0.59375, "y1": 0.421875, "l": 1792, "h": 2816, "ton": 1, "ombre": 1}, "royaumeuni": {"x0": 0.4375, "y0": 0.1875, "x1": 0.546875, "y1": 0.375, "l": 1792, "h": 3072, "ton": 1, "ombre": 1}, "suede": {"x0": 0.4375, "y0": 0.0, "x1": 0.65625, "y1": 0.375, "l": 1792, "h": 3072, "ton": 1, "ombre": 1}, "finlande": {"x0": 0.46875, "y0": 0.0, "x1": 0.65625, "y1": 0.34375, "l": 1536, "h": 2816, "ton": 1, "ombre": 1}, "turquie": {"x0": 0.53125, "y0": 0.234375, "x1": 0.65625, "y1": 0.4375, "l": 2048, "h": 3328, "ton": 1, "ombre": 1}, "mexique": {"x0": 0.125, "y0": 0.15625, "x1": 0.3125, "y1": 0.53125, "l": 1536, "h": 3072, "ton": 1, "ombre": 1}, "japon": {"x0": 0.828125, "y0": 0.234375, "x1": 0.9375, "y1": 0.4375, "l": 1792, "h": 3328, "ton": 1, "ombre": 1}, "coreedusud": {"x0": 0.828125, "y0": 0.34375, "x1": 0.8828125, "y1": 0.421875, "l": 1792, "h": 2560, "ton": 1, "ombre": 1}, "australie": {"x0": 0.8359375, "y0": 0.51953125, "x1": 0.8515625, "y1": 0.54296875, "l": 1024, "h": 1536, "ton": 1, "ombre": 1}, "espagne": {"x0": 0.453125, "y0": 0.296875, "x1": 0.53125, "y1": 0.421875, "l": 1280, "h": 2048, "ton": 1, "ombre": 1}};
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

const Voyage: React.FC = () => {
	usePolicesSat();
	return <VoyageSat couches={COUCHES} etapes={ETAPES} question={T.question} fin={T.fin_video} texte="TU PRÉFÈRES LEQUEL ?"
		titre={[['LES BONBONS ET GÂTEAUX', '#fff'], ['DE CHAQUE PAYS', '#ffe14d']]} couleurTitre="#e8314a" />;
};

export const PLANS: [number, number, React.FC][] = [[0, T.fin_video, Voyage]];
