/**
 * L'ÉTAT DE CHAQUE ÉTOILE, D'APRÈS LA VRAIE VIE DU PROJET (23 décembre 2026). La création s'arrête au site validé : la mise en ligne et la
 * publicité sont alors « à la demande ». Leur étoile disait « Sans objet », même avec un site en ligne. « Sans objet » ne se dit que de ce
 * dont le client a choisi de se passer. « Dans la durée » ne finit pas : SINA revient avec des propositions. Elle se disait « Validé » le jour
 * même où le site l'était ; elle est « En cours », et ne compte comme validée que lorsque toutes les autres étapes le sont.
 */
import { etatDe, type EtatEtoile } from "../ciel/vue";
import { one } from "../db";
import { compteDesCreations } from "../media/compte";
import { phaseStatus, PHASES, type Journey, type Phase, type StepStatus } from "./journey";

/** Un site hébergé par le Studio est servi à ses visiteurs. */
const enLigne = (projectId: string): boolean => { try { return !!one("SELECT 1 FROM site_live WHERE project_id=?", projectId); } catch { return false; } };
/** Laissée pour plus tard par la livraison elle-même (`site-delivery.ts`), et non par le client. */
const aLaDemande = (j: Journey, n: number) => !!j.delivery && (n === 7 || /^(?:À la demande|On request)$/.test(j.steps[n]?.note ?? ""));

const DANS_LA_DUREE = 9;
export function statutDeLEtoile(projectId: string, j: Journey, ph: Phase): StepStatus {
  const s = phaseStatus(j, ph);
  if (ph.n === DANS_LA_DUREE && s === "done") return PHASES.every((x) => x.n === DANS_LA_DUREE || /^(?:done|skipped)$/.test(statutDeLEtoile(projectId, j, x))) ? "done" : "doing";
  if (s !== "skipped" && s !== "todo") return s;
  if (ph.n === 6 && enLigne(projectId)) return "done";
  return s === "skipped" && (ph.steps as readonly number[]).every((n) => aLaDemande(j, n)) ? "todo" : s;
}

/** L'étoile dessinée dans « Mes projets » et dans le ciel partagé : des publications ou des publicités faites sans passer par l'étape l'allument aussi, comme au tableau de bord. */
export function etoileDe(projectId: string, j: Journey, ph: Phase): EtatEtoile {
  const e = etatDe(statutDeLEtoile(projectId, j, ph));
  if (e !== "avenir" && e !== "sans") return e;
  const duTravail = ph.n === 8 ? compteDesCreations(projectId).publicites > 0 : ph.n === 7 && !!one("SELECT 1 FROM posts WHERE project_id=? AND status!='cancelled' LIMIT 1", projectId);
  return duTravail ? "cours" : e;
}
