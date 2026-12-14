/**
 * Les amas du ciel partagé : de grandes familles de métiers, jamais le métier précis d'un projet. Un projet verrouillé
 * ne dit que sa famille (« l'amas des artisans »), pour se ranger près des projets proches, sans rien révéler de plus.
 */
export type Famille = "artisans" | "style" | "maison" | "gout" | "corps" | "conseil" | "autres";

const PAR_SECTEUR: Record<string, Famille> = {
  batiment: "artisans", artisanat: "artisans",
  beaute: "style", mode: "style", bijoux: "style", bienetre: "style",
  maison: "maison", enfants: "maison", animaux: "maison", domicile: "maison",
  alimentation: "gout", restauration: "gout",
  sport: "corps", coaching: "corps", sante: "corps", formation: "corps",
  conseil: "conseil", agence: "conseil", immobilier: "conseil", evenementiel: "conseil", hightech: "conseil",
};

export const FAMILLES: Record<Famille, { fr: string; en: string }> = {
  artisans: { fr: "L'amas des artisans", en: "The craftspeople cluster" },
  style: { fr: "L'amas de la mode et de la beauté", en: "The fashion and beauty cluster" },
  maison: { fr: "L'amas de la maison et de la famille", en: "The home and family cluster" },
  gout: { fr: "L'amas du goût", en: "The food cluster" },
  corps: { fr: "L'amas du sport, de la santé et des savoirs", en: "The sport, health and learning cluster" },
  conseil: { fr: "L'amas du conseil et de l'image", en: "The advice and image cluster" },
  autres: { fr: "L'amas des autres métiers", en: "The other trades cluster" },
};

/** La famille d'un secteur ; un secteur inconnu ou vide va dans « autres ». */
export const familleDe = (secteur: string | null | undefined): Famille => (secteur && PAR_SECTEUR[secteur]) || "autres";
