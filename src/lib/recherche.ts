/**
 * LA RECHERCHE DU STUDIO, comme on la tape : sans tenir compte des accents ni des majuscules, les mots dans n'importe quel
 * ordre (« creme brulee » trouve « Crème brûlée »). La même règle pour tous les écrans et pour la base (`sans_accents`,
 * posée à l'ouverture de la base dans db.ts). Utilisable côté navigateur et serveur.
 */
export const sansAccents = (s: string): string => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’ʼ‘]/g, "'").replace(/œ/gi, "oe").replace(/æ/gi, "ae").toLowerCase();
/** Les mots cherchés, prêts à comparer (vide : aucune recherche). */
export const motsCherches = (q: string | null | undefined): string[] => sansAccents(q ?? "").split(/\s+/).filter(Boolean);
/** Tous les mots cherchés sont dans ces textes. Une recherche vide garde tout. */
export function contient(textes: string | readonly (string | number | null | undefined)[], q: string): boolean {
  const mots = motsCherches(q);
  if (!mots.length) return true;
  const texte = sansAccents(typeof textes === "string" ? textes : textes.filter((x) => x !== null && x !== undefined && x !== "").join(" "));
  return mots.every((m) => texte.includes(m));
}
