// Exemple complet du style « Et si c'était chez toi ? » (cheztoi), d'après « Tchernobyl posé sur Paris », la vidéo de démonstration de Clap.
// Un seul composant, <ChezToi> (moteur/src/formats/cheztoi.tsx) : il reçoit les lieux, les phrases et les moments de la voix, et fait tout le reste. Dès la
// première image, un vrai morceau de terrain de 30 km est posé sur Paris, avec ses falaises, ses barrières et les panneaux des lieux connus ; la caméra part en
// Ukraine voir d'où il vient ; le terrain s'arrache du sol, traverse l'Europe et retombe sur Paris.
// Avant : python3 outils/poser.py <dossier> "Centrale nucléaire de Tchernobyl" --rayon 30 --agrandie 39 --sur Paris --lieux Versailles "Aéroport d'Orly" \
//   "Aéroport de Paris-Charles-de-Gaulle" "Disneyland Paris=48.8722,2.7758" (les vraies positions, les vraies distances et les cartes, d'un coup), et trois images détourées avec
// outils/autocollant.py : le monument de la ville, la grande roue de Pripiat, l'arche de la centrale. Les temps (T) sont écrits d'après minutage.json. La voix :
//   « Si Tchernobyl était à Paris, tout ce cercle serait vidé. Versailles, évacué. Orly et Roissy, fermés. Et ce cercle existe pour de
//   vrai, en Ukraine. Le 26 avril 1986, la centrale explose. On évacue tout, à trente kilomètres à la ronde. À Pripiat, juste à côté,
//   quarante-neuf mille habitants partent en quelques heures. Et à Paris ? Disneyland est à trente et un kilomètres : sauvé, de justesse.
//   Sauf que la zone a encore été agrandie. Quarante ans après, on n'a toujours pas le droit d'y habiter. Et toi, tu serais dans le cercle ? »
// Ne recopie jamais ce sujet (recettes/sujets-pris.json) : c'est la manière qui sert d'exemple.
import React from 'react';
import {ChezToi, LieuChez, PhotoChez, PhraseChez} from '../formats/cheztoi';

const T = {tout: 1.9, versailles: 4.0, evacue: 4.95, orly: 5.75, roissy: 6.25, fermes: 6.95, ukraine: 8.6, date: 11.1, centrale: 12.35, explose: 13.2, vide: 14.05,
	trente: 15.9, pripiat: 17.5, h49: 19.5, heures: 21.6, retour: 23.2, disney: 24.7, d31: 25.9, sauve: 27.3, sauf: 29.0, agrandie: 30.7, quarante: 31.9, habiter: 34.2, toi: 36.1, fin_video: 39.2};

// les noms sont ceux qu'on a donnés à outils/poser.py : leur place et leur distance viennent de là
const LIEUX: LieuChez[] = [
	{nom: 'Versailles', t: T.versailles, etat: ['Évacué', T.evacue]},
	{nom: "Aéroport d'Orly", texte: 'Orly', t: T.orly, etat: ['Fermé', T.fermes]},
	{nom: 'Aéroport de Paris-Charles-de-Gaulle', texte: 'Roissy', t: T.roissy, etat: ['Fermé', T.fermes]},
	{nom: 'Centrale nucléaire de Tchernobyl', texte: 'Centrale de Tchernobyl', t: T.centrale - 0.9, fin: T.explose},
	{nom: 'Disneyland Paris', texte: 'Disneyland', t: T.disney, mesure: T.d31, etat: [['Sauvé', T.sauve, 'vert'], ['Dedans ?', T.agrandie, 'jaune']]},
];
const PHRASES: PhraseChez[] = [
	{texte: ['Tout Paris', 'est dedans'], t: T.tout, fin: T.versailles - 0.15},
	{texte: '26 avril 1986', t: T.date, fin: T.vide - 0.1},
	{texte: 'Zone évacuée', t: T.vide, fin: T.pripiat - 0.2},
	{texte: ['49 000', 'habitants'], t: T.h49, fin: T.heures - 0.1},
	{texte: ['Vidée en', 'quelques heures'], t: T.heures, fin: T.retour - 0.25},
	{texte: ['La zone a été', 'agrandie'], t: T.sauf, fin: T.quarante - 0.2},
	{texte: ['40 ans plus tard'], t: T.quarante, fin: T.habiter - 0.1},
	{texte: ['Interdit', "d'y vivre"], t: T.habiter, fin: T.toi - 0.3},
];
const PHOTOS: PhotoChez[] = [
	{image: 'pripiat', titre: 'Pripiat', t: T.pripiat, fin: T.retour - 0.25},
	{image: 'arche', titre: "Tchernobyl aujourd'hui", t: T.quarante, fin: T.toi - 0.25},
];

const Film: React.FC = () => (
	<ChezToi titre={['Tchernobyl', 'posé sur Paris']} vols={[T.ukraine, T.retour]} lieux={LIEUX} phrases={PHRASES} photos={PHOTOS} repere="notredame"
		explosion={T.explose} vide={T.vide} rayon={T.trente} agrandie={T.agrandie} question={T.toi} texte={['Et toi, tu serais', 'dans le cercle ?']} fin={T.fin_video} />
);
export const PLANS: [number, number, React.FC][] = [[0, T.fin_video, Film]];
