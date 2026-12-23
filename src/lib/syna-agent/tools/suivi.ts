/**
 * Les outils du suivi dans la durée (22 novembre 2026, recherche 08, points 7 et 11), allumés par décision du chef
 * d'orchestre au nom des engagements acceptés le 15 novembre (référence, partie 14). Chacun garde son interrupteur
 * (`suivi.ficheGoogle`, `suivi.brasDroit`) : « 0 » dans le réglage le ferme.
 *  - google.fiche : ce qu'il a à coller sur sa fiche Google, ses publications à venir et le guide geste par geste (gratuit) ;
 *  - google.avis : la réponse propre à un avis, relue par le code (un appel, moins d'un centime estimé) ;
 *  - droit.informer : le bras droit, qui informe à partir des pages officielles ouvertes et datées, sans consulter.
 */
import { z } from "zod";
import { L } from "../../i18n-server";
import { aiActiveFor } from "../../ai/access";
import { estimateCallMicro, jsonCallMaxMicro } from "../../ai/llm";
import { TEXT_MODEL_BY_TIER } from "../../orchestrator/policy";
import { suiviAllume } from "../../suivi/reglages";
import { avisInterdits } from "../../suivi/avis-interdits";
import { guideFicheGoogle, reponseAvis } from "../../suivi/fiche-google";
import { maFicheGoogle } from "../../suivi/ma-fiche-google";
import { CONSIGNE_BRAS_DROIT, domaineDe, ouvrirPage, professionnelPour, sourceOfficielle, SOURCES_OFFICIELLES, verifierCitations, type PageOuverte } from "../../suivi/bras-droit";
import type { AgentTool } from "../types";
import { project } from "./common";
import { TAUX_DES_REPRISES } from "../reprises-comptees";

/** La formule du bras droit, mot pour mot (décision du chef d'orchestre, 22 novembre 2026). */
export const FORMULE_BRAS_DROIT = {
  fr: "Je t'informe à partir des pages officielles (datées). Pour une décision qui t'engage, voici le professionnel à consulter et les questions à lui poser.",
  en: "I'm informing you from the official pages (dated). For a decision that commits you, here is the professional to consult and the questions to ask them.",
} as const;

const eteint = (quoi: string) => ({ ok: false, summary: L(`${quoi} est fermé dans les réglages du Studio.`, `${quoi} is turned off in the Studio settings.`), hint: "Dis-le simplement au client, sans rien proposer à la place." });

const ficheTool: AgentTool<Record<string, never>> = {
  name: "google.fiche", module: "fiche Google", kind: "read", needsProject: true,
  description: "Sa fiche Google, tenue par lui et guidée par toi (gratuit) : ce qu'il a à y coller, écrit d'après sa fiche (nom, description, horaires, prestations ou produits…), ce qui a changé depuis qu'il l'a collé, ses publications à venir (une par semaine, reprises de celles qu'il a acceptées, sans téléphone ni mot-dièse), ses avis sans réponse, et le guide geste par geste avec la page d'aide de Google. Aucun branchement à Google.",
  args: z.object({}).strict(),
  run: (ctx) => {
    if (!suiviAllume("ficheGoogle")) return eteint(L("Le guide de la fiche Google", "The Google profile guide"));
    const p = project(ctx), m = maFicheGoogle(p), gestes = guideFicheGoogle(false, !!avisInterdits(p.id)), changes = m.morceaux.filter((x) => x.etat === "change"), sansReponse = m.avis.filter((x) => !x.reponse);
    return {
      ok: true,
      summary: L(`Ta fiche Google : ${changes.length ? `${changes.length} chose(s) à mettre à jour` : m.jamaisCollee ? "tout est prêt à coller" : "à jour"} ; ${m.publications.length} publication(s) à venir${sansReponse.length ? ` ; ${sansReponse.length} avis sans réponse` : ""}.`, `Your Google profile: ${changes.length ? `${changes.length} thing(s) to update` : m.jamaisCollee ? "everything is ready to paste" : "up to date"}; ${m.publications.length} upcoming post(s)${sansReponse.length ? `; ${sansReponse.length} review(s) without a reply` : ""}.`),
      data: {
        ecran: `/studio/${p.id}/publications#google`, a_coller: m.morceaux.map((x) => ({ quoi: x.nom, texte: x.texte.slice(0, 900), ...(x.manque ? { manque: x.manque.dit } : {}), ...(x.etat === "change" ? { sur_google_maintenant: x.avant } : {}) })),
        publications: m.publications.map((x) => ({ quand: `${x.jour}, ${x.heure}`, texte: x.texte, image: x.image, faite: x.faite })), avis_sans_reponse: sansReponse.map((x) => ({ auteur: x.auteur, note: x.note, texte: x.avis })), gestes,
      },
      hint: `Envoie-le sur l'écran : chaque morceau y a son bouton « Copier ». ${changes.length ? "Commence par ce qui a changé : un horaire faux sur Google, c'est quelqu'un qui vient pour rien. " : ""}Montre un geste à la fois, avec le chemin exact et la page de Google. ${m.publications.length ? "Les publications sont les siennes, à leur date : ne change pas leur texte." : "Aucune publication acceptée n'est à venir : dis-le, n'en invente aucune."} Pour un avis, google.avis (il colle l'avis ou te transfère l'e-mail de Google).`,
    };
  },
};

type AvisArgs = { auteur: string; texte: string; note?: number; signature: string };
const avisMax = () => jsonCallMaxMicro("anthropic", TEXT_MODEL_BY_TIER.strong, 2500, 800, 800, "low")?.maxMicro ?? 50_000;
/** Ce qu'une réponse coûte d'ordinaire (23 décembre 2026) : le prix annoncé était celui du pire cas, plus de vingt fois trop. */
const avisProbable = () => estimateCallMicro("anthropic", TEXT_MODEL_BY_TIER.strong, 2_500, 500) ?? 20_000;

const avisTool: AgentTool<AvisArgs> = {
  name: "google.avis", module: "fiche Google", kind: "generate", needsProject: true,
  description: "Écrit la réponse publique à UN avis Google qu'il t'a collé ou transféré (PAYANT, moins d'un centime estimé) : prénom de l'auteur, un détail de son avis, sa signature à la fin, aucune offre ni coordonnée, jamais proche d'une réponse déjà donnée ; relue par le code avant de lui être montrée. auteur, texte et note : recopiés de l'avis, mot pour mot ; signature : la sienne (demande-la si tu ne l'as pas). Il la publie lui-même (geste « avis » de google.fiche).",
  args: z.object({ auteur: z.string().min(1).max(80), texte: z.string().min(1).max(4000), note: z.number().int().min(1).max(5).optional(), signature: z.string().min(1).max(120) }).strict(),
  // La réponse et sa réécriture après la relecture du code, comptées au client (30 novembre 2026) : le plafond compte les
  // deux, le probable la réécriture à sa part (`TAUX_DES_REPRISES.avisGoogle`).
  estimate: () => ({ maxMicro: avisMax() * 2, probableMicro: Math.ceil(avisProbable() * (1 + TAUX_DES_REPRISES.avisGoogle.taux)), label: L("la réponse à cet avis Google, relue avant de t'être montrée", "the reply to this Google review, checked before it's shown") }),
  run: async (ctx, a) => {
    if (!suiviAllume("ficheGoogle")) return eteint(L("La réponse aux avis", "Review replies"));
    const p = project(ctx);
    if (!aiActiveFor(p.userId, p.id)) return { ok: false, summary: L("L'IA n'est pas active pour ce projet : aucune réponse ne peut être écrite.", "AI is not active for this project.") };
    try {
      const r = await reponseAvis({ id: p.id, userId: p.userId, name: p.name }, { auteur: a.auteur, texte: a.texte, note: a.note ?? null }, a.signature);
      return { ok: true, summary: L("Réponse à l'avis prête, relue.", "Review reply ready."), data: { reponse: r.reponse, avisNegatif: r.negatif }, hint: `Montre-lui la réponse telle quelle, à copier dans sa fiche (« Voir les avis », « Répondre »).${r.negatif ? " Avis négatif : propose-lui d'en parler aussi directement avec la personne." : ""}` };
    } catch (e) { return { ok: false, summary: (e as Error).message, hint: "Dis-lui honnêtement que la réponse n'a pas passé la relecture, sans la relancer toi-même." }; }
  },
};

/** Les passages d'une page qui parlent de la question (phrases qui reprennent ses mots), dans l'ordre de la page. */
export function passages(texte: string, question: string, max = 2500): string {
  const mots = new Set(question.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z]{5,}/g) ?? []);
  const phrases = texte.split(/(?<=[.!?»])\s+/).map((s, i) => ({ s: s.trim(), i, n: [...new Set(s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z]{5,}/g) ?? [])].filter((w) => mots.has(w)).length })).filter((x) => x.s.length > 30 && x.s.length < 600);
  const pris = [...phrases].sort((a, b) => b.n - a.n || a.i - b.i).filter((x) => x.n > 0).slice(0, 14).sort((a, b) => a.i - b.i);
  let out = "";
  for (const x of pris) { if (out.length + x.s.length > max) break; out += `${out ? " […] " : ""}${x.s}`; }
  return out || texte.slice(0, max);
}

type DroitArgs = { question: string; pages: string[]; brouillon?: string };
const droitTool: AgentTool<DroitArgs> = {
  name: "droit.informer", module: "bras droit", kind: "read", needsProject: true,
  description: "Le bras droit, gratuit, pour une question de droit, de comptabilité ou d'impôts du client : ouvre 1 à 3 pages officielles (liste fixe : service-public.gouv.fr, legifrance.gouv.fr, impots.gouv.fr, urssaf.fr, cnil.fr…) et rend leurs passages utiles, la date qu'elles affichent, le professionnel à voir et ses questions. Tu informes, tu ne consultes pas. brouillon : ta réponse, relue avant envoi (adresses et phrases entre guillemets prises sur les pages ouvertes).",
  args: z.object({ question: z.string().min(3).max(800), pages: z.array(z.string().url().max(400)).min(1).max(3), brouillon: z.string().max(6000).optional() }).strict(),
  run: async (ctx, a) => {
    if (!suiviAllume("brasDroit")) return eteint(L("Le bras droit", "The right-hand helper"));
    project(ctx);
    const hors = a.pages.filter((u) => !sourceOfficielle(u));
    if (hors.length) return { ok: false, internal: true, summary: `Pages refusées sans être ouvertes (hors de la liste officielle) : ${hors.join(", ")}.`, hint: `Seulement : ${SOURCES_OFFICIELLES.join(", ")}.` };
    const ouvertes: PageOuverte[] = [], echecs: string[] = [];
    for (const u of a.pages) { try { ouvertes.push(await ouvrirPage(u)); } catch (e) { echecs.push(`${u} : ${(e as Error).message}`); } }
    if (!ouvertes.length) return { ok: false, summary: L("Aucune page officielle n'a pu être ouverte : je ne cite rien.", "No official page could be opened."), data: { echecs }, hint: "Dis-le au client honnêtement, et donne-lui seulement le professionnel à consulter si la question l'engage." };
    const formule = L(FORMULE_BRAS_DROIT.fr, FORMULE_BRAS_DROIT.en);
    const relecture = a.brouillon ? verifierCitations(a.brouillon, ouvertes) : null;
    return {
      ok: relecture ? !relecture.length : true,
      ...(relecture?.length ? { internal: true } : {}),
      summary: relecture?.length ? L(`Brouillon refusé : ${relecture.join(" ; ")}.`, "Draft refused.") : formule,
      data: {
        domaine: domaineDe(a.question),
        formule,
        pages: ouvertes.map((p) => ({ url: p.url, titre: p.titre, date: p.verifieLe ?? L("non disponible : la page n'affiche pas de date", "not available: the page shows no date"), passages: passages(p.texte, a.question) })),
        professionnel: professionnelPour(a.question),
        ...(echecs.length ? { nonOuvertes: echecs } : {}),
        ...(relecture ? { relecture: relecture.length ? relecture : "aucun problème" } : {}),
      },
      hint: `${CONSIGNE_BRAS_DROIT} Commence ta réponse par cette phrase, mot pour mot : « ${formule} » Puis la règle générale avec chaque page et sa date ; puis, s'il y a un professionnel, lequel et ses questions. Relis ton brouillon avec ce même outil (brouillon) avant de l'envoyer.`,
    };
  },
};

export const suiviTools: AgentTool[] = [ficheTool, avisTool, droitTool];
