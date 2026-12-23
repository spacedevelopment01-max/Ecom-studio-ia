/**
 * CE QU'IL A SOUS LES YEUX, DIT À SINA (22 décembre 2026) : l'onglet et ce qui y est ouvert, relus dans la base. « Celle-ci », « ça », « ici »
 * ont enfin un sens. Une ligne courte, rien quand il est sur son tableau de bord : elle n'a pas à commenter où il clique.
 */
import { z } from "zod";
import { one } from "../db";
import { nomMontre } from "../nom-de-fichier";
import { SPACES } from "../studio-nav";

export const GENRES_A_L_ECRAN = ["publication", "campagne", "publicite", "produit", "article", "document", "fichier", "video", "bien", "plat", "realisation", "page"] as const;
export type GenreALEcran = (typeof GENRES_A_L_ECRAN)[number];
export const ecranSchema = z.object({
  onglet: z.string().regex(/^[a-z-]{3,20}$/),
  objet: z.object({ genre: z.enum(GENRES_A_L_ECRAN), id: z.string().regex(/^[\w:./-]{1,120}$/), nom: z.string().max(120).optional(), ouvert: z.boolean() }).strict().optional(),
}).strict();
export type Ecran = z.infer<typeof ecranSchema>;

const ONGLETS: Record<string, string> = {
  gestion: "Gestion (demandes, clients, devis, factures, marges)", produit: "Activité", strategie: "Angles", marque: "Marque", imprimes: "Imprimés (code à scanner, carte, étiquette, affiche, véhicule)", boutique: "son site, dans l'aperçu", catalogue: "Catalogue (ses produits)", biens: "Biens", carte: "Carte (ses plats)",
  realisations: "Réalisations", "rendez-vous": "Rendez-vous", atelier: "Atelier (images et vidéos)", images: "Images", videos: "Vidéos", publications: "Publications", calendrier: "Calendrier", publicites: "Publicités", blog: "Blog", prompts: "Demandes prêtes", fichiers: "Fichiers", connexions: "Connexions",
};
const GENRE: Record<GenreALEcran, [string, "ouvert" | "ouverte"]> = {
  publication: ["la publication", "ouverte"], campagne: ["la campagne", "ouverte"], publicite: ["la publicité", "ouverte"], produit: ["le produit", "ouvert"], article: ["l'article", "ouvert"], document: ["le document", "ouvert"], fichier: ["le fichier", "ouvert"],
  video: ["la vidéo", "ouverte"], bien: ["le bien", "ouvert"], plat: ["le plat", "ouvert"], realisation: ["la réalisation", "ouverte"], page: ["la page", "ouverte"],
};
const propre = (t: string) => t.replace(/[<>\n\r]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 90);

/** Son nom, relu dans SON projet ; `undefined` : cet objet n'existe pas chez lui, rien n'est dit. */
function nomDe(pid: string, o: NonNullable<Ecran["objet"]>): string | undefined {
  const lu = <T>(sql: string) => one<T>(sql, o.id, pid);
  switch (o.genre) {
    case "publication": { const r = lu<{ title: string; caption: string }>("SELECT title,caption FROM posts WHERE id=? AND project_id=?"); return r && (r.title || r.caption.split("\n")[0] || "sans titre"); }
    case "campagne": return lu<{ name: string }>("SELECT name FROM campaigns WHERE id=? AND project_id=?")?.name;
    case "produit": return lu<{ t: string }>("SELECT json_extract(data_json,'$.title') t FROM studio_products WHERE id=? AND project_id=?")?.t;
    case "article": return lu<{ title: string }>("SELECT title FROM blog_articles WHERE id=? AND project_id=?")?.title;
    case "fichier": { const r = lu<{ name: string; role: string | null; origin: string; meta: string }>("SELECT name,role,origin,meta FROM assets WHERE id=? AND project_id=?"); return r && nomMontre(r); }
    default: return o.nom ?? "";
  }
}

export function direLEcran(projectId: string | null, e: Ecran | undefined): string | undefined {
  if (!e || !projectId || e.onglet === "pilote" || !SPACES.some((s) => s.id === e.onglet)) return undefined;
  let objet = "";
  try {
    const nom = e.objet ? nomDe(projectId, e.objet) : undefined;
    if (e.objet && nom !== undefined) { const [quoi, ouvert] = GENRE[e.objet.genre]; objet = `, ${quoi}${nom ? ` « ${propre(nom)} »` : ""} (${e.objet.id}) ${e.objet.ouvert ? ouvert : "qu'il vient de refermer"}`; }
  } catch { /* l'écran aide, il ne bloque jamais un message */ }
  return `${e.onglet === "boutique" ? ONGLETS.boutique : `l'onglet ${ONGLETS[e.onglet] ?? e.onglet}`}${objet}`;
}
