// Les sous-titres mot par mot, rangés en groupes affichés ensemble (sorti de Film.tsx en 3.17 pour être essayé à part).
export type Mot = {w: string; s: number; e: number};

export function grouperMots(MOTS: Mot[], MODE: string, PAR_GROUPE: number): Mot[][] {
	const GROUPES: Mot[][] = [];
	let g: Mot[] = [];
	// 3.17 (essai « col-dyatlov ») : au centre, la phrase se coupe au sens, jamais sur un petit mot qui attend la suite
	// (« sortent de » / « leur tente ») ni en laissant un bout seul (« En 2021, » seul 2 s) : on coupe à la ponctuation, à une
	// virgule ou à un silence quand le groupe a déjà 3 mots, et un groupe plein ne finit jamais sur « de », « la », « leur »…
	const PETITS_MOTS = /^(de|du|des|d'|d’|la|le|les|l'|l’|un|une|à|au|aux|en|et|ou|leur|leurs|son|sa|ses|sur|dans|par|pour|avec|sans|qui|que|qu'|qu’|ce|cette|ces|mon|ma|mes|ton|ta|tes|ne|n'|n’|se|s'|s’|il|elle|ils|elles|on|je|tu|nous|vous|plus|très|si|mais|car|comme)$/i;
	MOTS.forEach((m, i) => {
		g.push(m);
		// 3.17 (essai « poignee-portiere » : « sont et », « si il est ») : le bout de phrase qui finit sur une virgule ou un deux-points
		// rejoint le groupe d'avant (« à lui y sont, ») au lieu de partir avec le début de la phrase suivante
		const avant = GROUPES[GROUPES.length - 1], dernier = avant?.[avant.length - 1];
		if (/[,:;]$/.test(m.w) && g.length < (MODE === 'centre' ? 3 : 2) && dernier && !/[.!?…]$/.test(dernier.w)
			&& g[0].s - dernier.e < 0.35 && avant.length + g.length <= PAR_GROUPE + 1) { avant.push(...g); g = []; return; }
		const pause = MOTS[i + 1] && MOTS[i + 1].s - m.e > 0.35;
		if (MODE === 'centre') {
			if (/[.!?…]$/.test(m.w) || (g.length >= 3 && (/[,:;]$/.test(m.w) || pause))) { GROUPES.push(g); g = []; }
			else if (g.length >= PAR_GROUPE) {
				let k = g.length;
				while (k > 3 && PETITS_MOTS.test(g[k - 1].w.replace(/[«»"]/g, ''))) k--;
				GROUPES.push(g.slice(0, k)); g = g.slice(k);
			}
			return;
		}
		// 3.17 (essai « napoleon-assiette » : des mots seuls en sous-titre) : en bas aussi, jamais un mot seul. Une virgule ou un
		// silence ne coupent qu'après 2 mots ; un groupe plein garde le dernier mot de sa phrase plutôt que de le laisser seul
		// (« … en 1810. ») ; et il ne finit pas sur un petit mot qui attend la suite (« de », « la »…).
		const suivant = MOTS[i + 1];
		if (/[.!?…]$/.test(m.w) || (g.length >= 2 && (/[,:;]$/.test(m.w) || pause))) { GROUPES.push(g); g = []; }
		else if (g.length >= PAR_GROUPE && !(suivant && /[.!?…]$/.test(suivant.w) && g.length === PAR_GROUPE)) {
			let k = g.length;
			while (k > 2 && PETITS_MOTS.test(g[k - 1].w.replace(/[«»"]/g, ''))) k--;
			GROUPES.push(g.slice(0, k)); g = g.slice(k);
		}
	});
	if (g.length) GROUPES.push(g);
	return GROUPES;
}
