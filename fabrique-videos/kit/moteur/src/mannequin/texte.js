// Les sous-titres des personnages blancs : deux lignes au plus, coupées là où la phrase respire. Un mot : {w, s, e} (le texte, son début, sa fin).
const colle = (d, m, entre) => { d.w += entre + m.w; d.e = m.e; };
/** « Non ! » : le signe seul rejoint son mot, le guillemet ouvrant aussi */
const coller = (L) => L.reduce((R, m) => { const d = R[R.length - 1]; if (d && /^[:;!?…]+[.,]?$/.test(m.w)) colle(d, m, /^…/.test(m.w) ? '' : '\u00a0'); else R.push({...m, w: m.w.replace(/\s+…/, '…')}); return R; }, []).reduce((R, m) => { const d = R[R.length - 1]; if (d && /^[«(]$/.test(d.w)) colle(d, m, '\u00a0'); else R.push(m); return R; }, []);
const LIGNE = 20, FIN = /[.!?…]\W*$/;
export const longueur = (g) => g.reduce((n, m) => n + m.w.length + 1, -1);
/** les mots de la voix, rangés en groupes affichés d'un coup : on coupe à la fin d'une phrase, à un silence, et à une virgule dès qu'il y a de quoi lire */
export function grouper(mots) {
	const G = []; let g = [];
	coller(mots).forEach((m, i, T) => { g.push(m); const s = T[i + 1]; if (!s || FIN.test(m.w) || s.s - m.e > 0.55 || (/[,;:]$/.test(m.w) && longueur(g) > 11) || longueur([...g, s]) > LIGNE * 2 - 4) { G.push(g); g = []; } });
	// un mot tout seul rejoint la phrase d'avant, si elle a la place
	for (let i = G.length - 1; i > 0; i--) if (G[i].length === 1 && longueur(G[i]) < 6 && !FIN.test(G[i - 1][G[i - 1].length - 1].w) && longueur([...G[i - 1], ...G[i]]) <= LIGNE * 2) G[i - 1].push(...G.splice(i, 1)[0]);
	return G;
}
/** une ligne, ou deux lignes de longueur voisine */
export function lignes(g) { if (longueur(g) <= LIGNE - 2 || g.length < 2) return [g]; let m = 1, mieux = 1e9; for (let i = 1; i < g.length; i++) { const d = Math.max(longueur(g.slice(0, i)), longueur(g.slice(i)) + 0.5); if (d < mieux) { mieux = d; m = i; } } return [g.slice(0, m), g.slice(m)]; }
/** le mot tel qu'il s'affiche : la ponctuation reste dans la phrase (« NON, NON ») et s'efface au bout du groupe */
export const ecrit = (w, fin) => (fin ? w.replace(/[\s.,;:]+$/, '') : w.trim()).replace(/'/g, '’').toLocaleUpperCase('fr');
