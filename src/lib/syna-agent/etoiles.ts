/**
 * L'ÉTAT DE CHAQUE ÉTOILE, D'APRÈS LA VRAIE VIE DU PROJET (23 décembre 2026). La création s'arrête au site validé : la mise en ligne et la
 * publicité sont alors « à la demande ». Leur étoile disait « Sans objet », même avec un site en ligne. « Sans objet » ne se dit que de ce
 * dont le client a choisi de se passer.
 */
import { one } from "../db";
import { phaseStatus, type Journey, type Phase, type StepStatus } from "./journey";

/** Un site hébergé par le Studio est servi à ses visiteurs. */
const enLigne = (projectId: string): boolean => { try { return !!one("SELECT 1 FROM site_live WHERE project_id=?", projectId); } catch { return false; } };
/** Laissée pour plus tard par la livraison elle-même (`site-delivery.ts`), et non par le client. */
const aLaDemande = (j: Journey, n: number) => !!j.delivery && (n === 7 || /^(?:À la demande|On request)$/.test(j.steps[n]?.note ?? ""));

export function statutDeLEtoile(projectId: string, j: Journey, ph: Phase): StepStatus {
  const s = phaseStatus(j, ph);
  if (s !== "skipped" && s !== "todo") return s;
  if (ph.n === 6 && enLigne(projectId)) return "done";
  return s === "skipped" && (ph.steps as readonly number[]).every((n) => aLaDemande(j, n)) ? "todo" : s;
}
