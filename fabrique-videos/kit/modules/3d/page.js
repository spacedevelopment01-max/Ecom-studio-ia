// Nouveauté « Explications en 3D » : ajoute le style 3d aux choix de la page (styles du compte, idées, « mon sujet »).
if (typeof STYLES !== 'undefined' && !STYLES.some((s) => s[0] === '3d')) {
	STYLES.push(['3d', '🧊', 'Explication en 3D', 'Comment ça marche, en vraie 3D animée']);
	try { afficher(); } catch {}
}
