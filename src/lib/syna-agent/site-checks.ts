import { L } from "../i18n-server";

/**
 * Les contrôles que la création doit avoir faits : toutes les pages montées, les textes relus, les pages regardées. Réutilisé à la fin de
 * la tâche et au clic de validation, y compris pour un brouillon repris. Une photo ou un texte d'exemple resté sur le site, lui, se
 * vérifie sur le site TEL QU'IL EST au moment de le valider (`custom.choose`, `textesDExemple`) : réglé depuis par une retouche, il
 * n'arrête plus rien (22 décembre 2026 : il fallait repayer un contrôle entier pour une seule photo refaite).
 */
export function deliveryBlocker(report: {
  montage: Record<string, unknown> | null;
  siteNonRegarde?: string;
  ressemblance?: string;
  photosPagesLimitees?: unknown;
}): string | null {
  const m = report.montage;
  if (report.photosPagesLimitees)
    return L("Le montage n’a pas couvert toutes les pages. Le site reste en brouillon.", "Not all pages were built. The site remains a draft.");
  if (!m?.relecture || !m.sections || m.reviewIncomplete)
    return L("La relecture est incomplète. Le site reste en brouillon jusqu’à la fin des vérifications.", "Review is incomplete. Your site remains a draft until checks finish.");
  if (report.siteNonRegarde || report.ressemblance || m.regardNonFait || !(m.regards as { pages?: unknown[] } | null)?.pages?.length)
    return L("Le contrôle visuel du site doit être terminé et validé avant la livraison.", "The visual check must pass before delivery.");
  return null;
}
