// types du sculpteur (argile.js est partagé avec la page de Clap, en JavaScript simple)
export type ReglagesArgile = {
	/** pixels de la toile par pixel du dessin */ res?: number; /** où tombe le coin du dessin sur la toile, en pixels */ dx?: number; dy?: number;
	/** la couleur derrière un dessin plein écran (la toile est alors opaque, et plus rapide) */ fond?: string | null;
	/** les morceaux de page (`foreignObject`) restent affichés par-dessus la toile */ html?: boolean;
	/** [agrandissement, x, y] que tout le dessin ne subit qu'un instant (l'arrivée et le départ d'un plan) */ elan?: [number, number, number] | null;
	/** de quoi le dessin est fait */ matiere?: 'pate' | 'feutrine' | 'laine' | 'bois' | 'papier' | 'vinyle';
	/** l'épaisseur que rien ne dépasse, en pixels */ gros?: number; /** la force des ombres posées, 0 à 1 */ ombre?: number;
	/** rend une image posée dans le dessin (`<image href>`), ou null si elle n'est pas prête ; `teinte` : la couleur que prend la partie marquée par son repérage (`data-teinte`) */ images?: ((adresse: string, teinte?: string | null) => HTMLImageElement | HTMLCanvasElement | null) | null;
	/** rend l'objet 3D de la réserve pour un émoji écrit seul, ou null */ objet?: ((emoji: string) => HTMLImageElement | null) | null;
	/** combien de polices sont chargées : un bloc qui porte du texte se refait quand la sienne arrive */ polices?: number;
	/** les images demandées mais pas encore là : un bloc peint sans l'une d'elles n'est pas gardé */ manque?: Set<string> | null;
	/** ce qui trace et colore les groupes `data-croquis` (croquis.ts) */ croquis?: ((g: CanvasRenderingContext2D, o: any, R: number[], aide: any) => void) | null;
};
export function modeler(racine: SVGSVGElement, toile: HTMLCanvasElement, reglages?: ReglagesArgile): boolean;
export const MATIERES: Record<string, {id: string}>;
export function couleurDe(c: string | null | undefined): [number, number, number, number] | null;
export function clarteDe(c: number[]): number;
/** ce que croquis.ts emprunte au sculpteur : la place d'un dessin sur la toile, sa lecture forme par forme, la couleur moyenne d'un dégradé, un émoji écrit seul */
export function poser(g: CanvasRenderingContext2D, R: number[], m: DOMMatrix): void;
export function marcher(racine: SVGElement, ops: any[], clips: Map<string, any>, images: any, html: boolean, legs?: any, tour?: DOMMatrix | null, ouvert?: boolean): boolean;
export function epurer(ops: any[]): void;
export function moyenDegrade(racine: Element, id: string, boite: {x: number; y: number; width: number; height: number}): number[] | null;
export const SEUL: RegExp;
/** combien d'images ont été demandées en vain */
export function attendus(manque: Set<string> | null | undefined): number;
