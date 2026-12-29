// « Cinq vidéos impossibles à lâcher, toutes faites par un logiciel » : le top 5 de Clap, avec ses vraies vidéos.
import React from 'react';
import {IntroClassement, Place, Media, Titre3D} from '../formats';
import {Adresse} from './style/commun';

const P = 'nuit';
export const PLANS: [number, number, React.FC][] = [
	[0, T(1)-.08, () => <IntroClassement titre="vidéos qui scotchent" sous="Toutes faites par un logiciel" image="medias/mur.mp4" imageDuree={5} palette={P} />],
	[T(1)-.08, T(1)+1.0, () => <Place rang={5} titre="Le motif sans fin" src="medias/motif.mp4" palette={P} />],
	[T(1)+1.0, T(2)-.08, () => <Media src="medias/motif.mp4" duree={8} depart={1.1} assombrir={0} />],
	[T(2)-.08, T(2)+1.0, () => <Place rang={4} titre="La balle qui casse tout" src="medias/echappe.mp4" palette={P} />],
	[T(2)+1.0, T(3)-.08, () => <Media src="medias/echappe.mp4" duree={8} depart={1.1} assombrir={0} />],
	[T(3)-.08, T(3)+1.0, () => <Place rang={3} titre="Le couteau fou" src="medias/decoupe.mp4" palette={P} />],
	[T(3)+1.0, T(4)-.08, () => <Media src="medias/decoupe.mp4" duree={8} depart={1.1} assombrir={0} />],
	[T(4)-.08, T(4)+1.0, () => <Place rang={2} titre="La course de couleurs" src="medias/descente.mp4" palette={P} />],
	[T(4)+1.0, T(5)-.08, () => <Media src="medias/descente.mp4" duree={8} depart={1.1} assombrir={0} />],
	[T(5)-.08, T(5)+1.0, () => <Place rang={1} titre="L’image qui te ment" src="medias/illusion.mp4" palette={P} />],
	[T(5)+1.0, T(6)-.08, () => <Media src="medias/illusion.mp4" duree={8} depart={1.1} assombrir={0} />],
	[T(6)-.08, T(7)-.1, () => <><Media src="medias/mur.mp4" duree={5} assombrir={0.3} /><Titre3D texte="CLAP" y={640} t0={R(6,'Clap')-.08} taille={300} profondeur={20} /><Titre3D texte="37 styles" y={930} t0={R(6,'trente')-.08} taille={170} couleur="#ffffff" /></>],
	[T(7)-.1, T(8)+1.7, () => <><Media src="medias/mur.mp4" duree={5} depart={2} assombrir={0.62} flou={5} /><Titre3D texte="Laquelle" y={520} t0={-0.1} taille={190} /><Titre3D texte="en premier ?" y={745} t0={R(7,'premier')-.4} taille={150} couleur="#ffffff" /><Adresse t0={0.5} y={1010} /></>],
];
