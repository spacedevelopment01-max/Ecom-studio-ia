// L'identité visuelle de la chaîne (3.17) : écrite dans src/courante/identite.json par outils/rendu.py et outils/apercu.py
// (outils/identite.py la tire à la création de la chaîne). Vide : le rendu de base de Clap. Les formats la lisent ici :
// les fonds (Fond), les étiquettes, le bandeau du défi, la police des titres et le mot dit des sous-titres.
import brut from './courante/identite.json';

export type Identite = {
	palette: string; police: string; titre: {fichier: string; graisse: string; nom: string};
	fonds: [string, string, string][]; accent: string; sur_accent: string;
	etiquette: 'pilule' | 'carre' | 'biseau'; motif: 'points' | 'lignes' | 'grille' | 'grain' | 'aucun'; coins: number;
	sous_titres: {dit: string; police: 'titre' | 'lilita'};
	/** de quoi sont faits les dessins de la chaîne (3.34) */
	matiere?: Matiere;
};
export type Matiere = 'pate' | 'feutrine' | 'laine' | 'bois' | 'papier' | 'vinyle';
const B = brut as unknown as Partial<Identite>;
export const ID: Identite | null = B && Array.isArray(B.fonds) && B.fonds.length && B.titre ? (B as Identite) : null;
/** la police des titres de la chaîne (chargée sous le nom « ClapTitre ») */
export const POLICE_TITRE = ID ? 'ClapTitre, Lilita, Inter, sans-serif' : 'Lilita, Inter, sans-serif';
/** une palette nommée d'un format (« violet », « nuit »…) devient toujours la même des trois palettes de la chaîne */
export const fondsChaine = (nom: string): [string, string, string] | null => {
	if (!ID) return null;
	let h = 0; for (const c of nom) h = (h * 31 + c.charCodeAt(0)) >>> 0;
	return ID.fonds[h % ID.fonds.length];
};
/** la couleur vive de la chaîne (le jaune de Clap sans identité), et la couleur d'un texte posé dessus */
export const ACCENT = ID?.accent || '#ffd23f';
export const SUR_ACCENT = ID?.sur_accent || '#0b1020';
/** l'arrondi d'une étiquette selon la forme de la chaîne */
export const arrondiEtiquette = (taille: number) => !ID || ID.etiquette === 'pilule' ? 999 : ID.etiquette === 'carre' ? Math.round(taille * 0.22) : 0;
/** la matière des dessins de la chaîne : la pâte à modeler, sauf si son identité en dit une autre */
export const MATIERE: Matiere = ID?.matiere || 'pate';
