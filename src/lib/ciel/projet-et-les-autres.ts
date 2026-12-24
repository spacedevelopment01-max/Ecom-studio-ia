/**
 * Ce que le propriétaire règle entre son projet et les autres, relu pour les volets sous sa constellation : le badge de son site, ses
 * partenaires, et pour l'administrateur seulement, l'exemple du Studio. Rien ici ne sort chez quelqu'un d'autre : ce que les autres
 * voient est décidé dans `ciel-commun.ts`.
 */
import { one } from "../db";
import { apercuDuBadge, badgeAllume } from "../sites/badge";
import { phraseDeLExemple } from "./exemples";
import { partenairesDuProjet, type PartenairesDuProjet } from "./ponts";

export type ProjetEtLesAutres = {
  /** Son projet est ouvert aux visites. */
  ouvert: boolean;
  /** Le badge « Fait avec E-COM STUDIO IA » : allumé ou non, et tel qu'il sera sur son site. */
  badge: { allume: boolean; apercu: string };
  partenaires: PartenairesDuProjet;
  /** L'administrateur seulement : la phrase de l'exemple, ou `null` si ce projet n'en est pas un. */
  exemple?: { phrase: string | null };
};

/** `null` : ce projet n'est pas à lui. */
export function projetEtLesAutres(user: { id: string; role: string }, projectId: string): ProjetEtLesAutres | null {
  const p = one<{ ciel_ouvert: number }>("SELECT ciel_ouvert FROM projects WHERE id=? AND user_id=? AND archived=0", projectId, user.id);
  if (!p) return null;
  return { ouvert: !!p.ciel_ouvert, badge: { allume: badgeAllume(projectId), apercu: apercuDuBadge(projectId) }, partenaires: partenairesDuProjet(projectId), ...(user.role === "admin" ? { exemple: { phrase: phraseDeLExemple(projectId) } } : {}) };
}
