/**
 * LA RECHERCHE (étape 1 de la méthode retenue, réglage figé du 28 novembre 2026,
 * docs/studio/banc-angles-poppy/METHODE-RECHERCHE-OPENAI.md sur la branche du chef d'orchestre) : la Responses API avec
 * l'outil de recherche web, réflexion haute, contexte de recherche haut, accès au web réel, outil obligatoire, sources
 * rendues, 16 recherches au plus, 16 000 jetons de sortie au plus ; déposée en arrière-plan et relue toutes les 30 s
 * (reponse-differee.ts). Le pays du client est donné à l'outil (il cherche comme depuis ce pays). Le modèle est celui de
 * la création (correction du propriétaire du 28 novembre 2026 : « La recherche par sol pas par astra »), effort haut.
 */
import { lieuDeRecherche } from "../../ai/web-search";
import { ANGLES_V2_MODELS } from "../models";
import type { ReponseGardee } from "../../ai/reponse-differee";
import type { Affirmation, EtudeGardee } from "./dossier";
import { affirmationsSimples, citationsDuTexte } from "./affirmations-simples";

export const RECHERCHE = { maxToolCalls: 16, maxOutputTokens: 16_000 } as const;

/** Le corps exact de la demande de recherche (sans `background` ni `store`, posés au dépôt). */
export function corpsDeLaRecherche(consigne: string, pays?: string | null): Record<string, unknown> & { model: string } {
  const m = ANGLES_V2_MODELS.recherche;
  return {
    model: m.model,
    input: consigne,
    reasoning: { effort: m.effort },
    tools: [{ type: "web_search", search_context_size: "high", external_web_access: true, ...lieuDeRecherche(pays) }],
    tool_choice: "required",
    include: ["web_search_call.action.sources"],
    max_tool_calls: RECHERCHE.maxToolCalls,
    max_output_tokens: RECHERCHE.maxOutputTokens,
  };
}

/**
 * Les affirmations de l'étude, en affirmations simples (affirmations-simples.ts) : un chiffre, un prix ou un fait, chacun
 * avec sa page (la source nommée dans la phrase, sinon la citation la plus proche). La vérification les redécoupe avec le
 * nom et les faits du client (ses prix ne sont pas des affirmations de l'étude).
 */
export function affirmationsDeLEtude(r: Pick<ReponseGardee, "texte" | "citations">): Affirmation[] {
  return affirmationsSimples(r.texte, r.citations.length ? r.citations : citationsDuTexte(r.texte));
}

/** L'étude telle qu'elle est gardée (texte rendu, affirmations citées, recherches réellement faites). */
export function etudeDeLaReponse(r: ReponseGardee): EtudeGardee {
  return {
    texte: r.texte, affirmations: affirmationsDeLEtude(r), citations: r.citations.map((c) => ({ url: c.url, titre: c.titre, debut: c.debut, fin: c.fin })),
    recherches: r.recherches.map((x) => ({ type: x.type, requete: x.requete, url: x.url })),
    // Les sources rendues par l'outil, puis les pages qu'il a ouvertes et celles que l'étude cite (jamais vide quand
    // l'étude cite des pages, même si l'outil n'a pas rendu sa liste).
    sources: [...new Set([...r.recherches.flatMap((x) => x.sources), ...r.recherches.flatMap((x) => (x.url ? [x.url] : [])), ...r.citations.map((c) => c.url)])].slice(0, 400),
    reponseId: r.id, modele: r.model, at: Date.now(),
  };
}
