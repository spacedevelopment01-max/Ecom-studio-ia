/**
 * UNE CARTE QU'IL ACCEPTE PART TOUJOURS (22 décembre 2026). Conversation jouée : une cliente dit oui à la carte de sa marque,
 * et l'outil refuse après son clic parce qu'il restait des questions. « Ah bah je croyais que c'était parti moi, j'avais dit
 * oui. » Un accord pour rien abîme la confiance plus qu'un refus.
 *
 * Avant d'afficher la carte, le Studio joue donc le geste à blanc : il l'exécute pour de vrai dans une transaction, puis
 * annule tout. S'il aurait refusé, SINA le lit maintenant et règle ce qui bloque, sans que le client ait vu de carte.
 */
import { tx } from "../../db";
import { UserFacingError } from "../../jobs";
import { HttpError } from "../../auth";
import type { AgentTool, ToolContext, ToolResult } from "../types";
import { refusDeLaPhoto } from "../custom-theme/tools";
import { refusDesPublicites } from "../tools/steps-late";

/**
 * Les créations qui ne font qu'écrire dans la base et mettre une tâche en file : aucun fichier, aucun appel, rien qui
 * survive à l'annulation. Leur exécution n'attend jamais rien avant d'avoir fini (un essai le garantit) : une attente
 * laisserait la suite s'exécuter après l'annulation. Les autres (`custom.photo`, `images.demander`, les publicités,
 * l'atelier, une réponse à un avis) vérifient leurs conditions dans leur devis, ou ici à part.
 */
export const A_BLANC = new Set([
  "identity.propose", "identity.nom", "identity.images", "brand.finish", "logo.choisir", "logo.pistes", "logo.autre", "logo.couleurs", "logo.ameliorer",
  "angles.propose", "posts.plan", "posts.create", "site.create", "site.dessiner", "gallery.create", "blog.write",
]);

class Annule extends Error {}

/**
 * `refus` : ce que l'outil répondrait s'il partait maintenant. `rienALancer` : il réussirait sans rien créer (déjà fait, déjà
 * en cours) : aucune dépense, donc aucune carte. Vide : il partirait, ou on ne peut pas le savoir sans créer.
 */
export async function avantLaCarte(t: AgentTool, args: unknown, ctx: ToolContext): Promise<{ refus?: ToolResult; rienALancer?: true }> {
  const refuse = (r: ToolResult | null) => (r ? { refus: r } : {});
  if (t.name === "custom.photo") return refuse(refusDeLaPhoto(ctx, args as { uid: string; find: string }));
  if (t.name === "ads.create") return refuse(refusDesPublicites(ctx));
  // Une relance reprend une tâche existante : son devis a déjà vérifié qu'elle peut repartir.
  if (!A_BLANC.has(t.name) || (args as { relancer?: boolean } | null)?.relancer) return {};
  let rendu: unknown;
  try { tx(() => { rendu = t.run({ ...ctx }, args as never); throw new Annule(); }); }
  catch (e) {
    if (e instanceof Annule) { /* tout est annulé */ }
    // Un refus du moteur (un droit, un plafond du jour, une donnée qui manque) : c'est la réponse qu'il aurait eue.
    else if (e instanceof HttpError || e instanceof UserFacingError) return refuse({ ok: false, summary: String(e.message).slice(0, 1200) });
    else throw e;
  }
  const r = (rendu instanceof Promise ? await rendu.catch((e: unknown): ToolResult => ({ ok: false, summary: String((e as Error)?.message ?? e).slice(0, 1200) })) : rendu) as ToolResult | undefined;
  if (!r) return {};
  if (r.ok) return r.jobs?.length ? {} : { rienALancer: true };
  return refuse({ ok: false, summary: r.summary, ...(r.internal ? { internal: true } : {}), ...(r.hint ? { hint: r.hint } : {}), ...(r.ambiguous ? { ambiguous: r.ambiguous } : {}) });
}
