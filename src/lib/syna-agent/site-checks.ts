import { L } from "../i18n-server";

/** Réutilisé à la fin de la tâche et au clic de validation, y compris pour un brouillon repris. */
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
  if (Number(m.photosFailed) > 0 || Number(m.photosLeft) > 0 || Number(m.failedEdits) > 0)
    return L("Il reste des photos ou des corrections à vérifier. Le site reste en brouillon.", "Photos or edits still need checking. The site remains a draft.");
  return null;
}
