// 3.33 : la typographie française, pour tous les textes d'une vidéo, ceux des formats de Clap comme ceux d'un dessin fait pour
// elle. Un « ? » ou un « ! » ne part jamais seul à la ligne, « 5 000 km » ne se coupe pas, « passe-le » non plus. Avant, chaque
// format devait y penser, et il en restait (« passe-/le » dans l'exemple d'une astuce).
import React, {useLayoutEffect} from 'react';
import {useCurrentFrame} from 'remotion';

/** les espaces qui ne doivent jamais finir une ligne deviennent insécables */
export const insecable = (s: string) => s
	.replace(/ ([?!:;»%€])/g, '\u00a0$1')
	.replace(/« /g, '«\u00a0')
	.replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0')
	.replace(/(\d) (?=(?:°|m|km|cm|mm|kg|g|t|L|s|h|min|ans?|fois)(?![\p{L}\p{N}]))/gu, '$1\u00a0');

/** les mots d'un texte, chacun avec sa ponctuation (« quoi ? » est un seul morceau), pour les textes qui arrivent mot par mot */
export const motsEntiers = (s: string) => insecable(s).split(/[ \t\r\n]+/).filter(Boolean);

/** un petit mot à trait d'union reste entier (« passe-le », « peut-être ») ; un long peut toujours se couper */
export const sansCoupure = (s: string) => insecable(s).replace(/[\p{L}\p{N}’']+(?:-[\p{L}\p{N}’']+)+/gu, (m) => (m.length <= 14 ? m.replace(/-/g, '-\u2060') : m));

/** posé une fois en haut de l'image : passe sur tous ses textes, à chaque image */
export const Insecables: React.FC = () => {
	useCurrentFrame();
	useLayoutEffect(() => {
		const w = document.createTreeWalker(document.querySelector('[data-film]') || document.body, NodeFilter.SHOW_TEXT);
		for (let n = w.nextNode(); n; n = w.nextNode()) {
			const t = n.nodeValue || '', e = n.parentElement;
			// un texte dessiné en SVG ne va jamais à la ligne tout seul ; une règle de style n'est pas un texte
			if (t.length < 3 || !e || e instanceof SVGElement || /^(style|script)$/i.test(e.tagName)) continue;
			const v = sansCoupure(t); if (v !== t) n.nodeValue = v;
		}
	});
	return null;
};
