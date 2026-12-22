import { one, tx } from "../db";
import { L } from "../i18n-server";
import { deliveryBlocker } from "./site-checks";
import { sortProjectFiles } from "../library";
import { currentStep, journeyOf, setStep, updateJourney, type Journey } from "./journey";

export function finishSiteJourney(j: Journey, delivery: NonNullable<Journey["delivery"]>) {
  if (!j.siteFirst || j.outside || j.delivery || j.siteReviewPending || currentStep(j) !== 6 ||
      j.steps[6]?.status !== "review" || !j.site || (j.site.comparaison && !j.site.choix)) {
    throw new Error(L("Relis la version actuelle du site avant de la valider.", "Review the current site before approving it."));
  }
  const blocker = deliveryBlocker(j.site.report);
  if (blocker) throw new Error(blocker);
  j.delivery = delivery;
  j.customChosenAt = delivery.at;
  setStep(j, 6, "done", L("Site validé par le client", "Site approved by the client"));
  setStep(j, 7, "skipped", L("Ton site reste privé.", "Your site stays private."));
  setStep(j, 8, "skipped", L("Thème sur mesure", "Custom theme"));
  // Aucun accord, calendrier ou achat n'est déduit de la validation du site.
  for (const n of [9, 10, 11, 12]) {
    if (j.steps[n]?.status === "todo") setStep(j, n, "skipped", L("À la demande", "On request"));
  }
  setStep(j, 13, "done", L("Fichiers rangés", "Files sorted"));
}

export function recordDelivery(cid: string, pid: string, uid: string, versionId: string, runId: string) {
  return tx(() => {
    if (!one("SELECT 1 FROM agent_conversations WHERE id=? AND project_id=? AND user_id=?", cid, pid, uid))
      throw new Error(L("Projet introuvable.", "Project not found."));
    const existing = journeyOf(cid).delivery;
    if (existing) {
      if (existing.versionId !== versionId) throw new Error(L("Un autre thème vient d’être validé.", "Another theme was just approved."));
      return existing;
    }
    const { moved } = sortProjectFiles(pid, uid);
    if (one("SELECT 1 FROM assets WHERE project_id=? AND deleted_at IS NULL AND folder_id IS NULL LIMIT 1", pid))
      throw new Error(L("Certains fichiers restent à classer.", "Some files still need sorting."));
    const delivery = { versionId, runId, at: Date.now(), sorted: moved };
    updateJourney(cid, (j) => finishSiteJourney(j, delivery));
    return delivery;
  });
}
