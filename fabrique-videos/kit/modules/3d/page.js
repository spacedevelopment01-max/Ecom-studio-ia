// Nouveauté « Explications en 3D » : ajoute ses deux styles (3d et corps3d) aux choix de la page (styles du compte, idées, « mon sujet »).
if (typeof STYLES !== 'undefined') {
	let ajoute = false;
	if (!STYLES.some((s) => s[0] === '3d')) { STYLES.push(['3d', '🧊', 'Explication en 3D', 'Comment ça marche, en vraie 3D animée']); ajoute = true; }
	if (!STYLES.some((s) => s[0] === 'corps3d')) { STYLES.push(['corps3d', '🫀', 'Ton corps en 3D', 'Ce qui se passe dans ton corps si…, en 3D']); ajoute = true; }
	if (ajoute) { try { afficher(); } catch {} }
}
