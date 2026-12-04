// Toutes les animations hypnotiques du fond (style fondhypnotique), rangées par familles. outils/physique/fond.py en tire
// une au hasard (sans reprendre celles que la chaîne a vues récemment) et l'écrit dans medias/fond.json :
// {mode: 'motif', motif: <id>, graine}. La liste des identifiants est aussi dans liste.json (lue par fond.py) : un test
// vérifie que les deux disent la même chose.
import {MOTIFS_A} from './motifs-a';
import {MOTIFS_B} from './motifs-b';
import {MOTIFS_C} from './motifs-c';
import {MOTIFS_D} from './motifs-d';
import {MOTIFS_E} from './motifs-e';
import {fondSombre, rngDe, H, L, type Motif} from './outils';

export const MOTIFS: Motif[] = [...MOTIFS_A, ...MOTIFS_B, ...MOTIFS_C, ...MOTIFS_D, ...MOTIFS_E];
const parId: Record<string, Motif> = Object.fromEntries(MOTIFS.map((m) => [m.id, m]));
const reglagesMemo: Record<string, any> = {};

/** dessine le motif `id` (graine `graine`) à la seconde t, dans la moitié basse d'un canvas 1080 × 1920 (y de 960 à 1920) */
export function dessinerMotif(c: CanvasRenderingContext2D, id: string, graine: number, t: number, haut = 960) {
	const m = parId[id];
	if (!m) throw new Error('Animation hypnotique inconnue : ' + id);
	const k = id + '/' + graine;
	const p = reglagesMemo[k] || (reglagesMemo[k] = m.reglages(rngDe(graine * 2654435761 + id.length * 97)));
	c.save();
	c.translate(0, haut);
	c.beginPath(); c.rect(0, 0, L, H); c.clip();
	fondSombre(c);
	m.dessiner(c, t, p);
	c.restore();
	c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
