/** Ce que l'écran « Votre site » lit du serveur (custom-theme/edition.ts). */
export type Designe = { uid: string; page: string | null; kind: string; tag: string | null; path: string | null; text: string | null; src: string | null; role: string | null };
export type SectionVue = { uid: string; titre: string; page: string | null; place: string; cachee: boolean; fixe: boolean; constructions: { cle: string; titre: string }[]; construction: string | null; masques: string[]; photos: string[]; fond: string | null; rang: number; total: number };
export type LienMenu = { label: string; to: string; grand?: boolean; children?: { label: string; to: string; items?: { label: string; to: string }[] }[] };
export type EtatDuSite = {
  rev: number; services: boolean; /** Dessiné pour lui, page par page : une page ou une partie de plus se dessine aussi. */ dessine?: boolean; pages: { key: string; label: string; obligatoire: boolean; /** La fiche simple d'un produit, faite toute seule d'après son catalogue. */ suit?: boolean; sections: SectionVue[] }[]; autour: SectionVue[]; menu: LienMenu[];
  destinations: { vers: string; label: string }[]; palette: string[]; versions: { rev: number; le: number; quoi: string | null }[]; annuler: boolean; retablir: boolean;
  /** Le site que ses visiteurs voient (une entreprise de services, hébergée par le Studio). */ enLigne?: { adresse: string | null; aJour: boolean } | null;
  actuelle: { le: number; quoi: string | null }; prepare: { rev: number; versionId: string; numero: number; aJour: boolean; /** Le site a été retouché depuis ; sinon, c'est une information du projet qui a changé. */ retouche?: boolean } | null;
};
export type Element = { champs: { i: number; valeur: string }[]; lien: string | null; bouton: boolean; photo: string | null; couleur: string | null; fond: string | null } | { origine: "catalogue" | "coordonnees" | "site"; phrase: string };
export type Agir = (action: string, extra?: Record<string, unknown>) => Promise<{ rev: number; dit: string; uid?: string; page?: string } | null>;
