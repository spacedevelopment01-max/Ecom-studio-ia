/**
 * LES EXEMPLES DU STUDIO DANS LE CIEL (23 décembre 2026) : l'administrateur marque un de SES projets « Exemple du Studio », avec une
 * phrase courte. Tout le monde les voit alors à leur propre place, s'y promène et les visite sans rien pouvoir modifier ; la visite
 * guidée vole de l'un à l'autre. Aucun exemple : rien n'apparaît, aucune place vide. Rien n'est inventé ici : la phrase est la sienne,
 * la constellation, la marque et le site sont ceux du vrai projet. Le droit est vérifié à l'écriture ET à chaque lecture.
 */
import { all, run } from "../db";

export const PHRASE_MAX = 140;
/** Les projets montrés en exemple, du plus ancien au plus récent : l'ordre de la visite guidée ne bouge pas. */
export const lesExemples = (): { id: string; phrase: string }[] => all<{ id: string; phrase: string }>("SELECT p.id, p.ciel_exemple phrase FROM projects p JOIN users u ON u.id=p.user_id WHERE u.role='admin' AND p.ciel_exemple IS NOT NULL AND p.archived=0 AND p.hidden=0 ORDER BY p.created_at, p.id");
export const phraseDeLExemple = (projectId: string): string | null => lesExemples().find((x) => x.id === projectId)?.phrase ?? null;

/** Faux : ce n'est pas un administrateur, ou ce projet n'est pas à lui. */
export function marquerExemple(user: { id: string; role: string }, projectId: string, phrase: string | null): boolean {
  const mots = phrase?.replace(/\s+/g, " ").trim().slice(0, PHRASE_MAX) || null;
  return user.role === "admin" && run("UPDATE projects SET ciel_exemple=? WHERE id=? AND user_id=? AND archived=0", mots, projectId, user.id).changes === 1;
}
