/**
 * LE SITE EN LIGNE DIT-IL ENCORE VRAI ? (22 décembre 2026). Ce qui est en ligne est figé : un plat marqué « plus disponible », un horaire
 * changé, un bien vendu ne s'y voient qu'après une nouvelle mise en ligne. Un seul endroit le sait et le règle d'un geste, pour les
 * onglets (Carte, Biens, Réalisations, Activité, Rendez-vous, Gestion) comme pour SINA. Aucune IA, aucune dépense.
 */
import { loadCustomTheme } from "../syna-agent/custom-theme/theme";
import { preparerLaMiseEnLigne, versionPreparee } from "../syna-agent/custom-theme/edition";
import { journeyDuProjet } from "../syna-agent/fiche";
import { L } from "../i18n-server";
import { publishSite, PublishBlocked, siteFreshness } from "./publish";
import { adressePubliqueDuSite, livePublication } from "./store";

export type EtatEnLigne = { /** Des visiteurs peuvent le voir. */ enLigne: boolean; /** Ils voient tout ce qu'il a changé. */ aJour: boolean; /** Son site a aussi été retouché : ces retouches partiront avec. */ retouches: boolean; /** Son site a été refait et attend son oui : ses visiteurs voient l'ancien. */ aValider: boolean };
/** Un site entièrement refait après une première livraison, qu'il n'a pas encore validé : rien ne le met en ligne à sa place. */
const refaitSansSonOui = (projectId: string): boolean => {
  if (loadCustomTheme(projectId)?.chosen !== false) return false;
  const j = journeyDuProjet(projectId)?.j;
  return !!j?.delivery && j.steps[6]?.status === "review";
};

export function siteEnLigneAJour(projectId: string): EtatEnLigne {
  if (!livePublication(projectId)) return { enLigne: false, aJour: true, retouches: false, aValider: false };
  const f = siteFreshness(projectId), prep = versionPreparee(projectId), sien = !!loadCustomTheme(projectId);
  // Un site monté par SINA n'est à jour que si la version préparée dit vrai ET si c'est elle qui est en ligne. Une amélioration du Studio seul ne
  // lui est pas dite comme un changement à lui : la relecture du mois la lui propose (sites/relecture.ts).
  return { enLigne: true, aJour: f.upToDate && (!sien || !!prep?.aJour || !!prep?.duStudio), retouches: f.themeChanged || !!prep?.retouche || (sien && !prep), aValider: refaitSansSonOui(projectId) };
}

/** Ce que voient ses visiteurs : l'adresse, et si elle montre tout ce qu'il a changé. null : rien n'est en ligne (ou sa boutique est chez une plateforme). */
export function siteVuEnLigne(projectId: string): { adresse: string | null; aJour: boolean } | null {
  const e = siteEnLigneAJour(projectId);
  return e.enLigne ? { adresse: adressePubliqueDuSite(projectId), aJour: e.aJour } : null;
}

/**
 * LE FICHIER DE SON SITE, TEL QU'IL EST AUJOURD'HUI (23 décembre 2026). Dans la conversation, « Télécharger pour Shopify » redonnait la toute
 * première version livrée, avec ses anciens prix. S'il a changé depuis, il se prépare ici ; un site refait qu'il n'a pas encore validé ne part
 * pas : c'est l'ancien qui se télécharge. Rend la version, ou ce qui manque pour qu'il puisse partir.
 */
export function siteATelecharger(projectId: string): { versionId: string | null; manque: string[] } {
  const sien = loadCustomTheme(projectId), prep = versionPreparee(projectId);
  if (!sien?.chosen || prep?.aJour) return { versionId: prep?.versionId ?? null, manque: [] };
  const r = preparerLaMiseEnLigne(projectId, sien.rev);
  return r.ok ? { versionId: r.versionId, manque: [] } : { versionId: null, manque: r.bloquants };
}

/** Met en ligne son site tel qu'il est aujourd'hui. Rend ce qui l'empêche ; vide : c'est en ligne. */
export async function mettreLeSiteEnLigne(projectId: string, userId: string): Promise<string[]> {
  const sien = loadCustomTheme(projectId);
  if (refaitSansSonOui(projectId)) return [L("Ton nouveau site attend ton avis : tes visiteurs voient toujours l'ancien. Dis à SINA qu'il te va, ou prépare-le dans son onglet.", "Your new site is waiting for your approval: your visitors still see the previous one. Tell SINA you're happy with it, or prepare it in its tab.")];
  if (sien && !versionPreparee(projectId)?.aJour) {
    const r = preparerLaMiseEnLigne(projectId, sien.rev);
    if (!r.ok) return r.bloquants;
  }
  try { await publishSite(projectId, userId); } catch (e) { if (e instanceof PublishBlocked) return e.reasons; throw e; }
  return [];
}
