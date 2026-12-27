// Toutes les animations hypnotiques du fond (style fondhypnotique), rangées par familles. outils/physique/fond.py en tire
// une au hasard (sans reprendre celles que la chaîne a vues récemment) et l'écrit dans medias/fond.json :
// {mode: 'motif', motif: <id>, graine}. La liste des identifiants est aussi dans liste.json (lue par fond.py) : un test
// vérifie que les deux disent la même chose.
import {MOTIFS_A} from './motifs-a';
import {MOTIFS_B} from './motifs-b';
import {MOTIFS_C} from './motifs-c';
import {MOTIFS_D} from './motifs-d';
import {MOTIFS_E} from './motifs-e';
import {rngDe, H, L, type Motif} from './outils';
import {dessinAnneaux, dessinGalton, dessinPendules, fixeGalton, fixePendules, solCalcule, type Calcule} from './calcules';
import {adresseSol, poserSol, type Sol} from './matieres';
import {imageDe} from '../../relief';

export const MOTIFS: Motif[] = [...MOTIFS_A, ...MOTIFS_B, ...MOTIFS_C, ...MOTIFS_D, ...MOTIFS_E];
const parId: Record<string, Motif> = Object.fromEntries(MOTIFS.map((m) => [m.id, m]));
const reglagesMemo: Record<string, any> = {}, PLATEAUX = new Map<string, HTMLCanvasElement>();
const trouver = (id: string) => { const m = parId[id]; if (!m) throw new Error('Animation hypnotique inconnue : ' + id); return m; };
/** le plateau tiré par la graine */
export const solDe = (id: string, graine: number): Sol => { const m = trouver(id); return m.sol[Math.floor(rngDe(graine * 31 + id.length * 7 + 5)() * m.sol.length) % m.sol.length]; };
/** les images que l'animation attend avant de se dessiner */
export const imagesDe = (id: string, graine: number): string[] => [adresseSol(solDe(id, graine))];

/** le plateau et ce qui n'y bouge pas, peints une seule fois (dès que son image est là) */
const plateau = (cle: string, sol: Sol, fixe: (g: CanvasRenderingContext2D) => void) => { let f = PLATEAUX.get(cle); if (f) return f; f = document.createElement('canvas'); f.width = L; f.height = H; const g = f.getContext('2d', {alpha: false})!; poserSol(g, sol); g.save(); fixe(g); g.restore(); if (imageDe(adresseSol(sol))) { if (PLATEAUX.size > 3) PLATEAUX.clear(); PLATEAUX.set(cle, f); } return f; };
/** le plateau, puis ce qui bouge, dans la moitié basse : `haut` = l'ordonnée de son bord haut sur la toile */
const scene = (c: CanvasRenderingContext2D, haut: number, f: HTMLCanvasElement, bouge: () => void) => { c.save(); c.translate(0, haut); c.beginPath(); c.rect(0, 0, L, H); c.clip(); const lisse = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false; c.drawImage(f, 0, 0); c.imageSmoothingEnabled = lisse; bouge(); c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };

/** dessine le motif `id` (graine `graine`) à la seconde t */
export function dessinerMotif(c: CanvasRenderingContext2D, id: string, graine: number, t: number, haut = 0) {
	const m = trouver(id), k = id + '/' + graine, p = reglagesMemo[k] || (reglagesMemo[k] = {...m.reglages(rngDe(graine * 2654435761 + id.length * 97)), sol: solDe(id, graine)});
	scene(c, haut, plateau(k, p.sol, (g) => m.fixe?.(g, p)), () => m.dessiner(c, t, p));
}

/** les trois animations calculées par fond.py : l'image de leur plateau, puis leur dessin */
export const imagesCalcule = (S: Calcule): string[] => [adresseSol(solCalcule(S))];
export function dessinerCalcule(c: CanvasRenderingContext2D, S: Calcule, T: Float32Array, t: number, haut = 0) {
	const sol = solCalcule(S), f = plateau(S.mode + '/' + S.graine, sol, (g) => (S.mode === 'galton' ? fixeGalton(g, S, sol) : S.mode === 'pendules' ? fixePendules(g, S) : undefined));
	scene(c, haut, f, () => (S.mode === 'galton' ? dessinGalton(c, S, T, t, sol) : S.mode === 'pendules' ? dessinPendules(c, S, t) : dessinAnneaux(c, S, T, t, sol)));
}
export type {Calcule} from './calcules';
