// « Tu préfères… ? » : trois dilemmes très faciles, et la réponse les réunit : Clap.
import React from 'react';
import {Dilemme} from '../formats';
import {useT} from '../formats/base';
import {Emo} from '../relief';
import {Adresse, Coches, Decor, Dit, Ordi, monte} from './style/commun';

const Pizza: React.FC<{t0: number}> = ({t0}) => { const t = useT(), k = monte(t, t0, 0.45); return t < t0 ? null : <div style={{position: 'absolute', left: 270, top: 500, transform: `translateY(${((1 - k) * -700).toFixed(1)}px) rotate(${(8 * Math.sin(t * 2.2)).toFixed(2)}deg) scale(${(1 + 0.03 * Math.sin(t * 5)).toFixed(3)})`}}><Emo e="🍕" taille={560} /></div>; };

export const PLANS: [number, number, React.FC][] = [
	[0, T(1)-.1, () => <Dilemme numero={1} total={3} couleurs="rougebleu" haut={{texte: 'Monter ta vidéo toute la soirée', emoji: '😩'}} bas={{texte: 'Manger une pizza, elle se monte seule', emoji: '🍕'}} tHaut={0} tBas={T(0,'manger')-.1} compteA={F(0)+.1} reflexion={2} />],
	[T(1)-.1, T(2)-.1, () => <Dilemme numero={2} total={3} couleurs="violetvert" haut={{texte: 'Montrer ta tête', emoji: '🤳'}} bas={{texte: 'Rester bien caché', emoji: '🥷'}} tHaut={0.1} tBas={R(1,'rester')-.1} compteA={F(1)-T(1)+.2} reflexion={2} />],
	[T(2)-.1, T(3)-.1, () => <Dilemme numero={3} total={3} titre="La plus facile…" couleurs="orangeturquoise" haut={{texte: 'Tous les mois', emoji: '📅'}} bas={{texte: 'Une seule fois', emoji: '💳'}} tHaut={R(2,'Payer')-.1} tBas={R(2,'payer',2)-.1} compteA={F(2)-T(2)+.2} reflexion={2} />],
	[T(3)-.1, T(4)-.1, () => <Decor palette="violet" objets={['🍕', '🎬', '😎', '🛋️']}><Ordi y={250} l={960} t0={-0.05} vues={[[0, 'medias/c-styles-0.jpg', 20, 700, 1240], [R(3,'Clap')-.05, 'medias/p-fini.jpg', 1180, 700, 1000]]} /><Coches y={1040} pas={122} taille={62} liste={[[R(3,'pizza')-.1, 'la pizza'], [R(3,'écran')-.1, 'bien caché'], [R(3,'seule')-.1, 'une seule fois']]} /><Dit /></Decor>],
	[T(4)-.1, T(5)+1.7, () => <Decor palette="violet" objets={['🍕', '🎬', '😎', '🛋️']}><Ordi y={250} l={960} t0={-2} vues={[[0, 'medias/p-monter-2.jpg', 650, 700, 1240]]} /><Pizza t0={R(4,'toi')-.1} /><Adresse t0={R(4,'manges')-.05} y={1130} /><Dit /></Decor>],
];
