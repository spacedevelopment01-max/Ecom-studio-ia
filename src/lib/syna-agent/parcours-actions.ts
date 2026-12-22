import { z } from "zod";
import { HttpError, ownedProject, type User } from "../auth";
import { all, one, tx } from "../db";
import { L } from "../i18n-server";
import { pendingJob } from "../jobs";
import { requirePlan } from "../plan-gates";
import { PISTES, readPiste, versionApresRetour, versionDuSite, type Piste } from "./custom-theme/pistes";
import { loadCustomTheme, saveCustomTheme, type CustomTheme } from "./custom-theme/theme";
import { currentStep, horsDuChemin, journeyOf, setStep, updateJourney, type Journey } from "./journey";
import { activeRun, addMessage } from "./store";
import { refusVerrou } from "./verrous";

export const ParcoursDecision = z.discriminatedUnion("action", [
  z.object({ action: z.literal("pick"), ticket: z.string().regex(/^[a-f0-9]{64}$/), piste: z.enum(PISTES) }).strict(),
  z.object({ action: z.literal("later"), step: z.union([z.literal(7), z.literal(10), z.literal(12)]) }).strict(),
]);
export type ParcoursDecision = z.infer<typeof ParcoursDecision>;
export function canDefer(j: Journey): 7 | 10 | 12 | null {
  const step = currentStep(j);
  if (horsDuChemin(j) || j.steps[step]?.status !== "todo") return null;
  if (step === 7 && j.customChosenAt) return 7;
  if (step === 10 && !j.ads && !j.films?.ad?.length) return 10;
  if (step === 12 && !j.blog?.jobs.length) return 12;
  return null;
}
/** La version de son site qu'il garde : au bouton, ou en le disant à SINA (site.version). Rien n'est refait ni payé. */
export function retenirLaVersion(cid: string, pid: string, piste: Piste) {
  const next = saveCustomTheme(pid, versionDuSite(loadCustomTheme(pid)!, piste));
  updateJourney(cid, (x) => {
    x.site!.choix = piste;
  });
  return next;
}
/** « Annuler », « rétablir », « restaurer » (dans la conversation ou dans l'onglet de son site) : le parcours dit toujours la version affichée. */
export function versionDefaite(pid: string, avant: CustomTheme | null, apres: CustomTheme) {
  if ((avant?.piste ?? null) === (apres.piste ?? null)) return;
  for (const { id } of all<{ id: string }>("SELECT id FROM agent_conversations WHERE project_id=?", pid))
    if (journeyOf(id).site?.comparaison) updateJourney(id, (x) => versionApresRetour(x, avant, apres));
}
export function decideParcours(user: User, cid: string, input: ParcoursDecision) {
  return tx(() => {
    const pid = one<{ project_id: string }>(
      "SELECT project_id FROM agent_conversations WHERE id=? AND user_id=?",
      cid,
      user.id,
    )?.project_id;
    if (!pid) throw new HttpError(404, L("Conversation introuvable.", "Conversation not found."));
    ownedProject(user, pid);
    requirePlan(user, pid);
    if (activeRun(cid) || pendingJob(pid, "syna.site"))
      throw new HttpError(409, L("Attends la fin de la tâche en cours.", "Wait for the current task to finish."));
    const j = journeyOf(cid);
    if (input.action === "pick") {
      const lock = refusVerrou(cid, "site.create");
      if (lock) throw new HttpError(409, lock.summary);
      readPiste(pid, j, input.ticket, input.piste); // le ticket : ce qu'il a sous les yeux est bien ce qui est enregistré
      retenirLaVersion(cid, pid, input.piste);
      addMessage(cid, "user", {
        text: L(`Je retiens la version ${input.piste} comme brouillon.`, `Use version ${input.piste} as my draft.`),
      });
      addMessage(cid, "assistant", {
        message: L(
          "Ton brouillon est enregistré. Tu peux demander des retouches ou le valider après relecture. Rien n’est en ligne.",
          "Draft saved. You can ask for edits or approve it after review. Nothing is live.",
        ),
        actions: [],
        done: true,
      });
    } else {
      if (canDefer(j) !== input.step) throw new HttpError(409, L("Cette étape a changé.", "This step has changed."));
      const text =
        input.step === 7
          ? L("Je garde le site en privé pour le moment.", "Keep the site private for now.")
          : input.step === 10
            ? L("Je continue sans publicité payante.", "Continue without paid ads.")
            : L("Je passe le blog pour le moment.", "Skip the blog for now.");
      updateJourney(cid, (x) => setStep(x, input.step, "skipped", text));
      addMessage(cid, "user", { text });
      addMessage(cid, "assistant", {
        message: L("C’est enregistré. Tu pourras y revenir plus tard.", "Saved. You can come back to this later."),
        actions: [],
        done: true,
      });
    }
  });
}
