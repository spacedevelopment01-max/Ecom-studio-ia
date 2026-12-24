/**
 * Étape 5 du parcours SINA (#492) : outils de l'activité complète (plan, coordonnées, validation). Gratuits. Les
 * produits se créent avec catalogue.create (onglet Produits du Studio), après accord du client sur la liste et les prix.
 */
import { z } from "zod";
import { L } from "../../i18n-server";
import type { AgentTool } from "../types";
import { etapeDesAnglesPassee, journeyOf, ouvrirLaSuite, setStep, updateJourney } from "../journey";
import { activityGaps, activityPlan, companyLater, companyNone, saveCompany, COMPANY_FIELDS } from "../activity";
import { changerDeFuseau } from "../../fuseau-du-projet";
import { FUSEAUX, fuseauDit, fuseauDuLieu } from "../../fuseaux";
import { project } from "./common";

const planTool: AgentTool<Record<string, never>> = {
  name: "activity.plan", module: "activité", kind: "read", needsProject: true,
  description: "Étape 5 : prépare et AFFICHE au client le plan de son activité (gratuit) : fiche de l'entreprise, angle principal et sa stratégie (accroche, messages clés, objections et réponses tirés de la recherche), offre et prix confirmés, produits de l'onglet Produits. Renvoie ce qui manque (questions à poser une par une). À rappeler après chaque réponse ou création de produit pour mettre la carte à jour.",
  args: z.object({}).strict(),
  run: (ctx) => {
    const p = project(ctx);
    const j = journeyOf(ctx.conversationId);
    if (!etapeDesAnglesPassee(j)) return { ok: false, summary: L("L'angle marketing (étape 4) doit être choisi avant l'activité complète (ou ton choix de ne pas en faire).", "Choose the angle first (step 4).") };
    const plan = activityPlan(p.id, j);
    const gaps = activityGaps(plan);
    updateJourney(ctx.conversationId, (x) => { x.activity = plan; if (x.steps[5]?.status !== "done") setStep(x, 5, gaps.length ? "doing" : "review"); });
    return {
      ok: true,
      summary: gaps.length
        // La carte affiche déjà ce qui manque : la ligne d'état ne le répète pas (le détail va à SINA).
        ? L("Plan de l'activité affiché.", "Activity plan shown, gaps remain.")
        : L("Plan de l'activité complet et affiché.", "Activity plan complete."),
      hint: gaps.length
        ? `Encore à compléter : ${gaps.join(" ; ")}. Questions à poser au client (les faits simples ensemble, numérotés, six au plus ; un choix ou un accord seul) : ${plan.missing.map((m) => `[${m.key}${m.required ? "" : ", facultatif"}] ${m.question}`).join(" | ") || "aucune"}.`
        : "Demande au client s'il valide son activité (activity.validate).",
      data: { manque: gaps, questions: plan.missing, produits: plan.products, prix: plan.offer.price, angle: plan.angle?.title ?? null },
    };
  },
};

/** Leur nom se comprend seul : la notice ne les traduit pas. */
const SE_COMPRENNENT = new Set<string>(["email", "siret", "mediateur", "hebergeur", "capital", "registre"]);
const companyTool: AgentTool<{ fields?: Record<string, string | undefined>; later?: string[]; none?: string[]; addressDiscreet?: boolean; fuseau?: string }> = {
  name: "activity.company", module: "activité", kind: "write", needsProject: true,
  description: `Étape 5 gratuite. Coordonnées du client MOT POUR MOT (rien d'ajouté ni reformulé, même le statut). ${COMPANY_FIELDS.filter((f) => !SE_COMPRENNENT.has(f.key)).map((f) => `${f.key} = ${f.label}`).join(", ")}. Facultatifs seuls, later reporte, none exclut sans redemander. addressDiscreet = « adresse discrète ». true limite l’adresse au légal, affiche la zone desservie, jamais pied, contact, carte ou itinéraire. false si accueil public et adresse souhaitée. Sans local public, demande puis privilégie true si doute. Respecte ce choix sur tout le site. fuseau : où il vit (« La Réunion », « Québec »), seulement hors de la France métropolitaine ; ses publications et ses rappels suivent son heure.`,
  args: z.object({ fields: z.object(Object.fromEntries(COMPANY_FIELDS.map((f) => [f.key, z.string().min(1).max(600).optional()])) as Record<string, z.ZodOptional<z.ZodString>>).strict().optional(), later: z.array(z.enum(COMPANY_FIELDS.map((f) => f.key) as [string, ...string[]])).max(9).optional(), none: z.array(z.enum(COMPANY_FIELDS.map((f) => f.key) as [string, ...string[]])).max(7).optional(), addressDiscreet: z.boolean().optional(), fuseau: z.string().min(2).max(60).optional() }).strict(),
  run: (ctx, a) => {
    const p = project(ctx);
    const fuseau = a.fuseau ? fuseauDuLieu(a.fuseau) : null;
    if (a.fuseau && !fuseau) return { ok: false, summary: L(`Le Studio ne connaît pas l'heure de « ${a.fuseau} » : rien n'a changé.`, `The Studio doesn't know the time in “${a.fuseau}”: nothing changed.`), hint: `Rappelle l'outil avec le lieu de cette liste qui vit à la même heure : ${FUSEAUX.map((f) => f.fr).join(" ; ")}.` };
    const recalees = fuseau ? changerDeFuseau(p.id, fuseau) : 0, heure = fuseau ? `à l'heure de ${fuseauDit(fuseau, "fr")}${recalees ? `, ${recalees} publication(s) prévue(s) recalée(s)` : ""}` : "";
    const saved = a.fields || typeof a.addressDiscreet === "boolean" ? saveCompany(p.id, { ...(a.fields ?? {}), ...(typeof a.addressDiscreet === "boolean" ? { addressDiscreet: a.addressDiscreet } : {}) } as any) : null;
    const discreet = typeof a.addressDiscreet === "boolean" ? (a.addressDiscreet ? "adresse discrète : elle ne s'écrit que dans les informations légales" : "adresse affichée sur le site") : "";
    // Libellés du client (essai réel du 7 novembre : « legalName, email » affiché tel quel).
    // Minuscule en tête de phrase seulement, jamais sur un sigle (« SIRET »).
    const label = (k: string) => (COMPANY_FIELDS.find((f) => f.key === k)?.label ?? k).replace(/^(\p{Lu})(?!\p{Lu})/u, (c) => c.toLocaleLowerCase("fr-FR"));
    const postponed = a.later?.length ? companyLater(p.id, a.later as any, ctx.natif) : [];
    const declined = a.none?.length ? companyNone(p.id, a.none as any) : [];
    const refused = [...(a.later ?? []).filter((k) => !postponed.includes(k as any)), ...(a.none ?? []).filter((k) => !declined.includes(k as any))];
    return {
      ok: !refused.length,
      summary: L(`${[Object.keys(a.fields ?? {}).length ? `Coordonnées enregistrées : ${Object.keys(a.fields ?? {}).map(label).join(", ")}` : "", postponed.length ? `à donner plus tard : ${postponed.map(label).join(", ")}` : "", declined.length ? `pas sur le site (ton choix) : ${declined.map(label).join(", ")}` : "", discreet, heure].filter(Boolean).join(" ; ").replace(/^./, (c) => c.toUpperCase()) || "Rien d'enregistré"}${refused.length ? ` ; impossible (obligatoire pour le site) : ${refused.map(label).join(", ")}` : ""}.`, "Company details saved."),
      changes: [...Object.entries(a.fields ?? {}).filter((e): e is [string, string] => typeof e[1] === "string").map(([k, v]) => ({ module: "activité", object: COMPANY_FIELDS.find((f) => f.key === k)!.label, summary: v, after: saved?.[k as keyof typeof saved] ?? null, verified: saved?.[k as keyof typeof saved] === v.trim() })),
        ...(typeof a.addressDiscreet === "boolean" ? [{ module: "activité", object: L("Adresse sur le site", "Address on the site"), summary: discreet, after: saved?.addressDiscreet ?? null, verified: saved?.addressDiscreet === a.addressDiscreet }] : []),
        ...(fuseau ? [{ module: "activité", object: L("Heure de l'entreprise", "Business time zone"), summary: heure, after: fuseau, verified: project(ctx).settings.timezone === fuseau }] : [])],
    };
  },
};

const validateTool: AgentTool<Record<string, never>> = {
  name: "activity.validate", module: "activité", kind: "write", needsProject: true,
  description: "Étape 5 : enregistre la validation du plan de l'activité PAR LE CLIENT (jamais à sa place). Refusé s'il manque une coordonnée obligatoire, un produit ou un prix : dis-le au client. Ouvre l'étape 6 (son site). Gratuit.",
  args: z.object({}).strict(),
  run: (ctx) => {
    const p = project(ctx);
    const j = journeyOf(ctx.conversationId);
    const plan = activityPlan(p.id, j);
    const gaps = activityGaps(plan);
    if (gaps.length) return { ok: false, summary: L(`Impossible de valider : ${gaps.join(" ; ")}.`, "Cannot validate yet.") };
    updateJourney(ctx.conversationId, (x) => { x.activity = plan; setStep(x, 5, "done"); ouvrirLaSuite(x, 6); });
    return { ok: true, summary: ["todo", "doing"].includes(j.steps[6]?.status ?? "todo") ? L("Activité complète validée. Étape 5 terminée. Prochaine étape : ton site.", "Activity validated.") : L("Ton activité est validée, avec ce qui vient de changer. Ton site garde sa place.", "Activity validated again; your site has not moved."), changes: [{ module: "activité", object: L("plan de l'activité", "activity plan"), summary: L("validé par le client", "validated"), verified: true }] };
  },
};

/** Les enregistrements gratuits de l'étape 5 : chacun remet la carte « Ton activité » à jour, sans rappel de activity.plan. */
export const ECRITURES_DE_L_ACTIVITE = new Set(["activity.company", "catalogue.create", "catalogue.update", "services.profile", "shop.offers", "prix.preuve"]);

/**
 * Après un enregistrement à l'étape 5 : la carte se met à jour seule (gratuit) et ce qui manque encore est rendu en une
 * ligne (audit de la conversation du 22 novembre 2026 : deux ou trois réflexions par réponse du client). null hors de
 * l'étape, ou quand la carte n'a pas encore été montrée.
 */
export function carteActiviteAJour(projectId: string, conversationId: string): string | null {
  const j = journeyOf(conversationId);
  if (!etapeDesAnglesPassee(j) || j.steps[5]?.status === "done" || !j.activity) return null;
  const plan = activityPlan(projectId, j), gaps = activityGaps(plan);
  updateJourney(conversationId, (x) => { x.activity = plan; setStep(x, 5, gaps.length ? "doing" : "review"); });
  return gaps.length
    ? `Carte « Ton activité » mise à jour. Encore à compléter : ${plan.missing.map((m) => `[${m.key}${m.required ? "" : ", facultatif"}] ${m.question}`).join(" ; ")}.`
    : "Carte « Ton activité » mise à jour : rien ne manque. Demande-lui s'il valide (activity.validate).";
}

export const activityTools: AgentTool[] = [planTool, companyTool, validateTool];
