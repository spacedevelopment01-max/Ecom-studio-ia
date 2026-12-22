/**
 * LA PLANCHE DE MARQUE REFAITE ENTIÈRE : son logo du jour (celui posé en dernier, jamais celui de l'ancienne image), le nom que porte la
 * marque, et les valeurs du métier déjà écrites, reprises sans être repayées. Deux moments s'en servent : la reprise demandée d'une
 * planche (`identity.images`, « un autre logo ») et la fin de la marque, quand le logo a changé entre-temps.
 */
import { json as parseJson } from "../db";
import { L } from "../i18n-server";
import { getJob, type JobContext } from "../jobs";
import { peopleAllowed } from "../people-policy";
import type { Route } from "./brand-routes";
import { faitsDuProjet, faitsPermisDuProjet } from "./faits-a-montrer";
import { ficheTexte, notesDuProjet, notesPubliques } from "./fiche";
import { journeyOf } from "./journey";
import { logoDeLaPlanche, nomPourLaPlanche } from "./planche-qui-suit";

export async function refaireLaPlanche(o: { ctx: JobContext; userId: string; projectId: string; conversationId: string; route: Route; round: number; kind: "produits" | "services" }): Promise<{ route: Route; issues: string[]; notes: string[] }> {
  const { ctx, projectId } = o, j = journeyOf(o.conversationId), logoAssetId = logoDeLaPlanche(o.route)!;
  const route: Route = { ...o.route, name: nomPourLaPlanche(j, o.route.key) ?? o.route.name };
  const T = await import("./planche-de-marque-tache");
  const plancheAi = T.plancheDeps.ai ? T.plancheDeps.ai(ctx.job.id) : T.vraisAppelsDeLaPlanche({ userId: o.userId, projectId, jobId: ctx.job.id });
  const personnes = peopleAllowed(projectId), metier = j.graphistes?.metier?.metier ?? "";
  // Les valeurs du métier déjà écrites par la tâche qui a fait les planches : reprises telles quelles, jamais repayées.
  const avant = j.identities?.chainJobId ? parseJson<Record<string, unknown>>(getJob(j.identities.chainJobId)?.checkpoint ?? "{}", {}) : {};
  for (const [k, v] of Object.entries(avant)) if (k.startsWith("brand:planche:valeurs:") && !(k in ctx.checkpoint)) ctx.save(k, v);
  const faits = faitsPermisDuProjet(projectId);
  const valeurs = metier ? await T.valeursDuClient(ctx, plancheAi, { nom: route.name, metier, fiche: ficheTexte({ j, notes: notesPubliques(notesDuProjet(projectId)), projectId, faits: faitsDuProjet(projectId) }), personnes, kind: o.kind, faits }) : { ok: false as const, raison: L("le métier n'est pas encore écrit", "the trade is not written yet"), notes: [] };
  // La phrase choisie par le client sous ce logo, reprise mot pour mot sur la planche refaite.
  const phrase = (await import("./planche-de-marque")).phraseDuLogoFini(j.graphistes, logoAssetId);
  const r = await T.plancheDeLaRoute({ ctx, ai: plancheAi, who: { userId: o.userId, projectId }, route, round: o.round, valeurs, logoAssetId, personnes, ...(phrase ? { phrase } : {}), faits });
  return { route: r.route, issues: r.issues, notes: [...valeurs.notes, ...r.notes] };
}
