// Les sous-titres mot par mot, rangés en groupes affichés ensemble (sorti de Film.tsx en 3.17 pour être essayé à part).
export type Mot = {w: string; s: number; e: number};

/** 3.33 : la taille d'un groupe de grands sous-titres, selon sa largeur à 104 px. Avant, un groupe un peu trop large passait sur
 * deux lignes de 104 px, qui montaient jusqu'à y = 1290 et cachaient les étiquettes du dessin (les fiches des styles leur
 * donnent tout ce qui est au-dessus de 1350). Il rétrécit juste ce qu'il faut pour tenir sur une ligne ; trop long même en
 * petit, il passe sur deux lignes de 76 px, qui restent sous y = 1350. Et 830 px de large au plus : à droite de x = 950, les
 * boutons de TikTok, de Shorts et de Reels cachaient la fin des lignes. */
export const LARGE = 830, GRAND = 104, PETITE = 76;
export const tailleGroupe = (largeur: number) => (largeur <= LARGE ? GRAND : (largeur * PETITE) / GRAND <= LARGE ? Math.floor((GRAND * LARGE) / largeur) : PETITE);

/** 3.33 : les mots du minutage prêts à être écrits, partout pareil : la ponctuation seule se colle au mot d'avant, un nombre à ses
 * milliers et à son signe (« 5 000 », « 15 % », « 12 € », « 2 °C ») */
export const motsEcrits = (L: Mot[]): Mot[] => L.reduce((R: Mot[], m) => {
	const p = R[R.length - 1], w = m.w.trim();
	if (p && (/^[:;?!.,…]+$/.test(w) || (/^[+-]?\d{1,3}(\u00a0\d{3})*$/.test(p.w) && /^\d{3}\b/.test(w)) || (/\d$/.test(p.w) && /^(%|‰|°C?|€|\$|£)[.,;:!?…]*$/i.test(w))))
		{ p.w += (/^[.,…]/.test(w) ? '' : '\u00a0') + w; p.e = m.e; }
	else if (w) R.push({...m});
	return R;
}, []);

const sansPonct = (w: string) => w.replace(/[.,!?…:;)»"']+$/, '').trim();
const NOMBRE = /^[+-]?\d+([\u00a0 ]\d{3})*([.,]\d+)?$/, HEURE = /^(\d{1,2})h?$/;
const UNITE = /^(km|km\/h|kilomètres?|m|mètres?|cm|centimètres?|mm|millimètres?|kg|kilos?|g|grammes?|t|tonnes?|l|litres?|ml|ha|hectares?|ans?|années?|mois|semaines?|jours?|h|heures?|min|minutes?|s|secondes?|degrés?|euros?|dollars?|livres?|fois|millions?|milliards?|mille|centaines?|dizaines?|siècles?|habitants?|personnes?|watts?|volts?|km²|m²|m³)$/i;
/** 3.33 : un nombre en toutes lettres (« Un gamin de cinq | ans appuie » : l'écran coupait « cinq ans » en deux). « Neuf » veut aussi dire
 * « nouveau » : il ne compte que devant ce qui se mesure ; « un » et « une » sont déjà de petits mots. */
const L10 = '(?:deux|trois|quatre|cinq|six|sept|huit|dix|onze|douze|treize|quatorze|quinze|seize|vingts?|trente|quarante|cinquante|soixante|cents?|mille)';
const LETTRES = new RegExp(`^(?:${L10}(?:-(?:et-)?(?:une?|neuf|${L10}))*|neuf)$`, 'i');
/** « 1 000 000 de dollars », « des centaines de personnes » : le nombre, « de » et ce qu'il compte restent ensemble */
const QUANTITE = /^(millions?|milliards?|milliers?|centaines?|dizaines?)$/i, ANNEE = /^(1\d|20)\d\d$/;
const MOIS = /^(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)$/i;
const OUTILS = /^(et|ou|à|au|aux|de|des|du|le|la|les|un|une|en|dans|sur|sous|pour|par|avec|sans|que|qui|quand|mais|donc|car|se|ne|il|elle|ils|elles|on|je|tu|nous|vous|ce|cet|cette|ces|son|sa|ses|leur|leurs|mon|ma|mes|ton|ta|tes|est|sont|était|a|ont|y|plus|moins|comme|puis|alors|ni)$/i;
/** un nombre ne se sépare jamais de ce qu'il compte (« 5 000 kilomètres », « 4 générations »), une fourchette de sa fin (« 3 ou 4 »),
 * un score (« 4 sur 4 »), une heure de ses minutes (« 17 h 30 »), un mois de son année (« juillet 1789 ») : ce mot doit-il rester avec le suivant ? */
export const lieAuSuivant = (m?: Mot, suiv?: Mot, apres?: Mot, avant?: Mot): boolean => {
	if (!m || !suiv || /[.!?…,:;]$/.test(m.w)) return false;
	const a = sansPonct(m.w), b = sansPonct(suiv.w), nombre = (x?: Mot) => !!x && NOMBRE.test(sansPonct(x.w)), compte = (x?: Mot) => nombre(x) || (!!x && LETTRES.test(sansPonct(x.w)));
	if (/^pour$/i.test(b) ? compte(m) && /^cent$/i.test(sansPonct(apres?.w || '')) : /^pour$/i.test(a) && /^cent$/i.test(b) && compte(avant)) return true;   // « vingt pour cent »
	if (LETTRES.test(a)) return UNITE.test(b) || (LETTRES.test(b) && !/^neuf$/i.test(a) && !/^neuf$/i.test(b)) || (/^(ou|à)$/i.test(b) && LETTRES.test(sansPonct(apres?.w || '')));
	if (/^(de|d['’].*)$/i.test(b) && (QUANTITE.test(a) || (NOMBRE.test(a) && !ANNEE.test(a)))) return true;
	if (/^de$/i.test(a) && avant) { const v = sansPonct(avant.w); return QUANTITE.test(v) || (NOMBRE.test(v) && !ANNEE.test(v)); }
	if (NOMBRE.test(a)) {
		if (/^(ou|sur|-|–)$/i.test(b)) return nombre(apres);
		if (/^(à|et)$/i.test(b)) return a.length <= 3 && nombre(apres) && !/^h/i.test(b);
		return UNITE.test(b) || (!OUTILS.test(b) && !/^(d|l|qu|n|j|s|c|m|t)['’]/i.test(b) && /^[a-zàâäéèêëîïôöùûüçœ]/.test(b));
	}
	if (/^(ou|à)$/i.test(a) && avant && LETTRES.test(sansPonct(avant.w))) return LETTRES.test(b);
	if (/^(ou|à|et|sur|-|–)$/i.test(a)) return nombre(avant) && avant!.w.length <= 3 && nombre(suiv);
	if (/^h$/i.test(a)) return nombre(avant) && HEURE.test(sansPonct(avant!.w)) && /^\d{2}$/.test(b);
	return MOIS.test(a) && /^\d{4}$/.test(b);
};
/** les petits mots qui attendent la suite : un groupe ne finit jamais dessus (« sortent de » / « leur tente ») */
const PETITS_MOTS = /^(de|du|des|d'|d’|la|le|les|l'|l’|un|une|à|au|aux|en|et|ou|leur|leurs|son|sa|ses|sur|dans|par|pour|avec|sans|qui|que|qu'|qu’|ce|cette|ces|mon|ma|mes|ton|ta|tes|ne|n'|n’|se|s'|s’|me|te|lui|y|il|elle|ils|elles|on|je|tu|nous|vous|plus|très|si|mais|car|comme|est|sont|a|ont|était|étaient|avait|avaient|c'est|c’est|fait|même|quand|dont|où|chaque|tout|tous|toute|toutes|deux|trois|quatre|cinq|six|sept|huit|dix|onze|douze|quinze|vingt|trente|quarante|cinquante|soixante|cent|cents|mille|pendant|vers|chez|entre|sous|depuis|contre|après|jusqu'à|jusqu’à|jusqu'au|jusqu’au|leurs|aucun|aucune|cet)$/i;
const petit = (m: Mot) => PETITS_MOTS.test(m.w.replace(/[«»"]/g, ''));
/** 3.33 : « Un gamin | de cinq ans appuie », « la mer | du Titanic » : un nom garde sa suite quand elle tient sur la ligne. C'est un nom quand un
 * article ou un nombre le précède ; après un verbe (« elle vient | de Vienne »), couper là se lit bien. */
const ARTICLE = /^(le|la|les|un|une|des|du|au|aux|ce|cet|cette|ces|mon|ma|mes|ton|ta|tes|son|sa|ses|notre|votre|nos|vos|leur|leurs|chaque|quelques|plusieurs|quel|quelle|\d+)$/i;
const complement = (L: Mot[], i: number) => i > 0 && /^(de|du|des|d['’].*)$/i.test(L[i].w) && !/[,:;]$/.test(L[i - 1].w) && !petit(L[i - 1])
	&& (/^[ld]['’]./i.test(L[i - 1].w) || (i > 1 && (ARTICLE.test(L[i - 2].w) || LETTRES.test(L[i - 2].w))));
/** le silence de la voix entre deux mots, en secondes */
const blanc = (m: Mot, suiv?: Mot) => (suiv ? suiv.s - m.e : 0);

/**
 * 3.33 : une phrase, coupée au mieux. Avant, les mots s'ajoutaient jusqu'à trois et on coupait là : « Il a parcouru 5 | 000 kilomètres »,
 * « Elle coûte 12 | € », « exactement pareille depuis » (trop long pour une ligne). Ici, chaque façon de couper la phrase a un prix, et
 * la moins chère gagne : un nombre reste avec ce qu'il compte ; un groupe ne finit pas sur un petit mot qui attend la suite ; il tient
 * sur une ligne (`ideal` = les signes qui tiennent à la taille normale) ; il reste assez longtemps pour être lu ; un mot n'est pas seul ;
 * une virgule ou un silence de la voix coupent. Plus le silence est long, plus il coupe : la pause posée avant une chute (« Nager devient…
 * impossible. ») écrivait le dernier mot une seconde avant que la voix le dise.
 */
export function couperPhrase(L: Mot[], parGroupe: number, ideal: number): Mot[][] {
	const n = L.length, meilleur: number[] = [0], depuis: number[] = [0];
	for (let j = 1; j <= n; j++) {
		meilleur[j] = Infinity;
		for (let i = j - 1; i >= 0 && j - i <= parGroupe + 3; i--) {
			const g = L.slice(i, j), c = g.map((m) => m.w).join(' ').length, t = g[g.length - 1].e - g[0].s;
			let p = meilleur[i] + 2;
			p += c <= ideal ? 0 : c <= ideal + 4 ? 0.8 : c <= ideal + 6 ? 3 : c <= ideal + 12 ? 7 : 20 + (c - ideal) * 2;
			p += g.length === 1 ? (c >= 12 ? 3 : 8) : g.length > parGroupe + 1 ? 1.5 * (g.length - parGroupe - 1) : 0;
			if (t < 0.5) p += (0.5 - t) * 16;
			if (complement(L, i)) p += 1.5;
			for (let k = i; k < j - 1; k++) { if (/[,:;]$/.test(L[k].w)) p += /,$/.test(L[k].w) ? 12 : 15; const s = blanc(L[k], L[k + 1]); if (s > 0.35) p += 8 + Math.max(0, s - 0.5) * 90; }
			if (j < n) { if (lieAuSuivant(L[j - 1], L[j], L[j + 1], L[j - 2])) p += QUANTITE.test(sansPonct(L[j - 1].w)) ? 25 : 40; else if (petit(L[j - 1])) p += /^(de|du|des|le|la|les|un|une|à|au|aux)$/i.test(L[j - 1].w) ? 7 : 6; else if (/^(pas|jamais|rien|presque|juste|trop|bien|encore|toujours)$/i.test(L[j - 1].w)) p += 1.5; }
			if (p < meilleur[j]) { meilleur[j] = p; depuis[j] = i; }
		}
	}
	const G: Mot[][] = [];
	for (let j = n; j > 0; j = depuis[j]) G.unshift(L.slice(depuis[j], j));
	return G;
}

export function grouperMots(MOTS: Mot[], MODE: string, PAR_GROUPE: number, IDEAL = 18): Mot[][] {
	const GROUPES: Mot[][] = [];
	let g: Mot[] = [];
	if (MODE !== 'centre') {
		MOTS.forEach((m) => { g.push(m); if (/[.!?…]$/.test(m.w)) { GROUPES.push(...couperPhrase(g, PAR_GROUPE, IDEAL)); g = []; } });
		if (g.length) GROUPES.push(...couperPhrase(g, PAR_GROUPE, IDEAL));
		return GROUPES;
	}
	// 3.17 (essai « col-dyatlov ») : au centre, la phrase se coupe au sens, jamais sur un petit mot qui attend la suite
	// (« sortent de » / « leur tente ») ni en laissant un bout seul (« En 2021, » seul 2 s) : on coupe à la ponctuation, à une
	// virgule ou à un silence quand le groupe a déjà 3 mots, et un groupe plein ne finit jamais sur « de », « la », « leur »…
	const lie = (j: number) => lieAuSuivant(MOTS[j], MOTS[j + 1], MOTS[j + 2], MOTS[j - 1]);
	MOTS.forEach((m, i) => {
		g.push(m);
		// 3.17 (essai « poignee-portiere » : « sont et », « si il est ») : le bout de phrase qui finit sur une virgule ou un deux-points
		// rejoint le groupe d'avant (« à lui y sont, ») au lieu de partir avec le début de la phrase suivante
		const avant = GROUPES[GROUPES.length - 1], dernier = avant?.[avant.length - 1];
		if (/[,:;]$/.test(m.w) && g.length < 3 && dernier && !/[.!?…]$/.test(dernier.w)
			&& g[0].s - dernier.e < 0.35 && avant.length + g.length <= PAR_GROUPE + 1) { avant.push(...g); g = []; return; }
		const pause = blanc(m, MOTS[i + 1]) > 0.35;
		// 3.33 : la voix s'arrête exprès : la suite attend. Une virgule respire toute seule (« En 2021, ») : il en faut un peu plus
		const arret = blanc(m, MOTS[i + 1]) >= (/[,:;]$/.test(m.w) ? 0.8 : 0.6);
		if (/[.!?…]$/.test(m.w) || arret || (g.length >= 3 && (/[,:;]$/.test(m.w) || pause))) { GROUPES.push(g); g = []; }
		else if (g.length >= PAR_GROUPE) {
			let k = g.length;
			while (k > 3 && (petit(g[k - 1]) || lie(i - g.length + k))) k--;   // 3.33 : ni au milieu d'un nombre
			if (k === 3 && lie(i - g.length + 3)) {
				if (!petit(g[1]) && !lie(i - g.length + 2)) k = 2;   // « Il faut trois | ou quatre minutes »
				else if (g.length === PAR_GROUPE && MOTS[i + 1]) return;   // « à cent cinquante millions de » : un mot de plus finit le nombre
			}
			GROUPES.push(g.slice(0, k)); g = g.slice(k);
		}
	});
	if (g.length) GROUPES.push(g);
	return GROUPES;
}
