// « Pub de ma boutique » (copie personnelle du vendeur, jamais vendue) : ajoute le style « boutique » aux choix de la page.
// Dans « Nouvelle prise », on choisit ce style et on colle le lien de sa boutique à la place du sujet.
if (typeof STYLES !== 'undefined' && !STYLES.some((s) => s[0] === 'boutique')) {
	STYLES.push(['boutique', '🛍️', 'Pub de ma boutique', 'Une pub pour ta boutique, filmée sur ton site, à ses couleurs']);
	if (typeof CLAP_SANS_SUJET !== 'undefined' && !CLAP_SANS_SUJET.includes('boutique')) CLAP_SANS_SUJET.push('boutique');
	if (typeof prise === 'function') {
		const priseAvant = prise;
		prise = function () {
			let s = priseAvant();
			if (val('prise_style', '') === 'boutique') s = s
				.replace(/Ton sujet <small class="note" style="display:inline">\(facultatif\)<\/small>/, 'Le lien de ta boutique')
				.replace(/placeholder="[^"]*"/, 'placeholder="Colle le lien de ta boutique, par exemple https://clapshorts.fr"')
				.replace(/<p class="sous">[\s\S]*?<\/p>/, '<p class="sous">Colle le lien de ta boutique : je la visite, je filme ton site sur un téléphone, je lis tes produits et tes couleurs, puis je t’écris une pub avec trois accroches. Rien d’inventé : seulement ce qui est écrit sur ton site.</p>');
			return s;
		};
	}
	if (typeof A !== 'undefined' && A.tournerPrise) {
		const tournerAvant = A.tournerPrise;
		A.tournerPrise = async (b) => {
			if (val('prise_style', '') === 'boutique' && !/^(https?:\/\/)?[\w-]+(\.[\w-]+)+/.test(String(val('prise_sujet', '')).trim())) { dire('Colle d’abord le lien de ta boutique (par exemple https://clapshorts.fr).'); return; }
			return tournerAvant(b);
		};
	}
	try { afficher(); } catch {}
}
