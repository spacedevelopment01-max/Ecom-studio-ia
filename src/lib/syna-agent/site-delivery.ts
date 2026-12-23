import { one, tx } from "../db";
import { L } from "../i18n-server";
import { deliveryBlocker } from "./site-checks";
import { preparerLaMiseEnLigne } from "./custom-theme/edition";
import { loadCustomTheme, saveCustomTheme } from "./custom-theme/theme";
import { journeyDuProjet } from "./fiche";
import { apresValidation } from "./verrous";
import { sortProjectFiles } from "../library";
import { currentStep, journeyOf, JOURNEY_STEPS, setStep, updateJourney, type Journey } from "./journey";

export function finishSiteJourney(j: Journey, delivery: NonNullable<Journey["delivery"]>) {
  // Une étape d'avant attend encore (une image de sa marque refaite après coup, par exemple) : c'est elle qui se dit, pas le site.
  const reste = JOURNEY_STEPS.find((s) => s.n === currentStep(j));
  if (j.siteFirst && !j.outside && j.steps[6]?.status === "review" && reste && reste.n < 6)
    throw new Error(L(`Avant de valider son site, une étape attend encore : « ${reste.fr} »${j.steps[reste.n]?.status === "review" ? ", à lui montrer et à valider avec lui" : ""}.`, `Before approving the site, one step is still open: "${reste.en}".`));
  // Déjà livré une fois et refait depuis : il attend sa validation, comme la première fois.
  if (!j.siteFirst || j.outside || j.siteReviewPending || currentStep(j) !== 6 ||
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
    const j0 = journeyOf(cid), existing = j0.delivery;
    if (existing && j0.steps[6]?.status !== "review") {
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

/**
 * « CE SITE ME VA : LE PRÉPARER », dans son onglet (23 décembre 2026). C'est sa validation, comme s'il l'avait dit à SINA : sans ce lien, son site
 * pouvait être en ligne et SINA lui demandait encore de le valider, et sa constellation gardait « à valider ». Ce qui empêche son parcours de la
 * noter (une vérification pas finie, sa marque à valider d'abord) se règle avec elle ; son site, lui, est préparé.
 */
export function ceSiteMeVa(projectId: string, uid: string, rev: number): ReturnType<typeof preparerLaMiseEnLigne> {
  const refus = { r: null as ReturnType<typeof preparerLaMiseEnLigne> | null };
  try {
    return tx(() => {
      const t = loadCustomTheme(projectId), garde = t && t.rev === rev && !t.chosen ? saveCustomTheme(projectId, { ...t, chosen: true }, { history: false }) : null;
      const r = preparerLaMiseEnLigne(projectId, garde?.rev ?? rev);
      // Il manque encore quelque chose : rien n'est validé à sa place.
      if (!r.ok) { refus.r = r; throw new Error("pas prêt"); }
      const fil = journeyDuProjet(projectId);
      if (fil?.j.siteFirst && fil.j.steps[6]?.status === "review") {
        try { recordDelivery(fil.cid, projectId, uid, r.versionId, "onglet"); apresValidation(fil.cid, "custom.choose", { ok: true, summary: L("Validé par le client dans l'onglet de son site.", "Approved by the client in the site tab.") }); } catch { /* à régler avec SINA */ }
      }
      return r;
    });
  } catch (e) { if (refus.r) return refus.r; throw e; }
}
