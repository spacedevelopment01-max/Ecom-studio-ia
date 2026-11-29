/**
 * LA NOUVELLE CHAÎNE DES ANGLES (méthode retenue par le propriétaire le 28 novembre 2026 : « Parfait donc incorpore cette
 * façon de faire dans sina ») : docs/studio/METHODE-ANGLES-RETENUE.md. Une seule façon de faire, derrière le réglage
 * `sina.angles.v2` (éteint jusqu'à la preuve réelle). Quatre étapes, dans cet ordre :
 *
 *   1. La recherche (OpenAI, réglage figé), déposée en arrière-plan et relue toutes les 30 s. Faite UNE fois par projet :
 *      une nouvelle proposition repart de l'étude gardée ; la demande n'est jamais renvoyée.
 *   2. La vérification documentaire, par un autre (le code relit les pages, un modèle à part juge le reste).
 *   3. La création (OpenAI, libre) : la demande créative du propriétaire mot pour mot, les faits, l'étude vérifiée, et
 *      aucune règle de plus.
 *   4. La vérification après coup, par un autre modèle : les conditions, sans réécrire les accroches.
 *
 * Tâche de fond : chaque étape payante est un point de reprise ; l'étude, sa vérification et les stratégies sont gardées
 * dans la mémoire du projet (dossier.ts) et réutilisées par le site, les publications, les publicités et les e-mails.
 */
import { z } from "zod";
import { UserFacingError, type JobContext } from "../../jobs";
import { L } from "../../i18n-server";
import { loadProject } from "../../projects";
import { llmJson } from "../../ai/llm";
import { withTrace } from "../../ai/trace";
import { demandeDeposee, type ReponseGardee } from "../../ai/reponse-differee";
import { peopleAllowed } from "../../people-policy";
import { journeyOf, setStep, updateJourney } from "../journey";
import { sinaModels } from "../models";
import { paysDuProjet } from "../pays-du-projet";
import type { SinaAngle, SinaAngles } from "../angles";
import { consigneCreative, consigneDeRecherche, demandesDuProprietaire, faitsPourLaVerification, ficheDesAngles, sansInterdits, type FicheDesAngles } from "./consignes";
import { CARACTERES_PAR_JETON, devisDesAnglesV2, VERIFICATIONS } from "./devis";
import { dernierTour, ecrireDossier, lireDossier, verificationEnClair, type EtudeGardee, type StrategieV2, type VerificationDeLEtude } from "./dossier";
import { corpsDeLaRecherche, etudeDeLaReponse } from "./recherche";
import { VerificateurSchema, VERIFICATEUR_SYSTEM, verifierLEtude } from "./verification-etude";
import { demandeAuRelecteur, marqueMixte, RELECTEUR_SYSTEM, RelecteurSchema, strategiesVerifiees } from "./verification-strategies";
import { ANGLES_V2_MODELS } from "../models";

export const SINA_ANGLES_V2_JOB = "syna.angles.v2";

/** Les appels payants de la chaîne (remplaçables dans les tests : aucun appel réel). */
export type AnglesV2Ai = {
  deposer: (d: { etape: "recherche" | "creation"; usageKey: string; promptKey: string; corps: Record<string, unknown> & { model: string }; maxMicro: number }) => Promise<ReponseGardee>;
  juger: <S extends z.ZodType>(d: { etape: "etude" | "strategies"; usageKey: string; system: string; prompt: string; schema: S }) => Promise<z.infer<S>>;
};
export const anglesV2Deps: { ai?: (ctx: JobContext) => AnglesV2Ai } = {};

/**
 * Le juge des deux vérifications (le modèle « métier » pour l'étude, « fort » pour les stratégies), sous le plafond donné.
 * Le même pour la chaîne et pour le rejeu des vérifications sur un dossier déjà payé (scripts/syna-recette).
 */
export function jugeDesAnglesV2(who: { userId: string; projectId: string; jobId: string | null; capMicro: number }): AnglesV2Ai["juger"] {
  const s = sinaModels();
  return (d) => {
    const v = VERIFICATIONS[d.etape], m = s[v.tier], effort = d.etape === "strategies" ? VERIFICATIONS.strategies.effort : m.effort;
    return withTrace({ jobId: who.jobId, projectId: who.projectId, step: `angles-v2-verification-${d.etape}`, costCapMicro: who.capMicro }, () => llmJson({
      task: "strategy", userId: who.userId, projectId: who.projectId, jobId: who.jobId, system: d.system, prompt: d.prompt, promptKey: `syna-angles-v2-verification-${d.etape}`,
      // Bornée au devis : la sortie réservée n'est jamais redemandée plus longue (arrêt au double tenu à chaque étape).
      maxTokens: v.max, maxOutputTokens: v.max, sansRelanceCoupee: true, usageKey: d.usageKey, teteUnique: true,
      routing: { difficulty: v.tier === "strong" ? "complex" : "standard", prefer: { ...m, effort } },
    }, d.schema));
  };
}

function vraiesIA(ctx: JobContext, who: { userId: string; projectId: string }, capMicro: number): AnglesV2Ai {
  return {
    deposer: (d) => withTrace({ jobId: ctx.job.id, projectId: who.projectId, step: `angles-v2-${d.etape}`, costCapMicro: capMicro }, () => demandeDeposee({ userId: who.userId, projectId: who.projectId, jobId: ctx.job.id, task: "strategy", usageKey: d.usageKey, promptKey: d.promptKey, corps: d.corps, maxMicro: d.maxMicro })),
    juger: jugeDesAnglesV2({ ...who, jobId: ctx.job.id, capMicro }),
  };
}

/** Étape 2 : la vérification documentaire de l'étude (affirmations simples, pages relues par le code, le reste jugé). */
export function verificationDeLEtudeV2(etude: EtudeGardee, fiche: FicheDesAngles, juger: AnglesV2Ai["juger"], usageKey: string): Promise<VerificationDeLEtude> {
  return verifierLEtude(etude, (prompt) => juger({ etape: "etude", usageKey, system: VERIFICATEUR_SYSTEM, prompt, schema: VerificateurSchema }), (VERIFICATIONS.etude.inputMax * CARACTERES_PAR_JETON) - VERIFICATEUR_SYSTEM.length, { marque: fiche.nom, faits: faitsPourLaVerification(fiche) });
}

/** Étape 4 : la vérification après coup des stratégies écrites (le texte du créatif tel quel), les conditions par le code et le relecteur. */
export async function verificationDesStrategiesV2(o: { projectId: string; fiche: FicheDesAngles; verification: VerificationDeLEtude; texte: string; juger: AnglesV2Ai["juger"]; usageKey: string }): Promise<{ strategies: StrategieV2[]; issues: string[] }> {
  // Le nom, l'offre et les faits donnés arrivent au vérificateur ET aux contrôles du code.
  const faits = faitsPourLaVerification(o.fiche), mixte = marqueMixte(`${o.fiche.clientele} ${o.fiche.offre}`), personnesPermises = peopleAllowed(o.projectId);
  const relu = await o.juger({
    etape: "strategies", usageKey: o.usageKey, system: RELECTEUR_SYSTEM, schema: RelecteurSchema,
    prompt: sansInterdits(demandeAuRelecteur({ faits, verification: verificationEnClair(o.verification), texte: o.texte, mixte, personnesPermises, maxCaracteres: (VERIFICATIONS.strategies.inputMax * CARACTERES_PAR_JETON) - RELECTEUR_SYSTEM.length }), o.fiche.interdits),
  });
  return strategiesVerifiees(relu, o.texte, { faits, mixte, personnesPermises });
}

const Payload = z.object({
  projectId: z.string(), conversationId: z.string(), capMicro: z.number().int().positive(),
  round: z.number().int().positive(),
  /** Nouvelle proposition demandée par le client, avec ses mots. */
  guidance: z.string().max(1500).optional(),
});
export type AnglesV2Payload = z.infer<typeof Payload>;

/** Les clés des demandes : la recherche une seule fois par projet (jamais refaite), la création une fois par proposition. */
export const cleDeLaRecherche = (projectId: string) => `angles-v2:${projectId}:recherche`;
export const cleDeLaCreation = (projectId: string, round: number) => `angles-v2:${projectId}:creation:${round}`;

/** Une stratégie, telle que la lisent le fil, l'écran des angles et les étapes suivantes (forme commune des angles). */
export function angleDeLaStrategie(s: StrategieV2): SinaAngle {
  return {
    id: s.id, title: s.titre, audience: s.clientele, motivation: s.psychologie, message: s.accroche, emotion: s.emotion,
    proofsToConfirm: s.conditions, arguments: [], sources: [], goal: s.positionnement, why: s.pourquoi,
    story: s.campagne, show: s.campagne, organicExample: s.campagne, cta: "", promise: s.positionnement,
    client: { name: s.titre, who: s.clientele, wants: s.psychologie, needs: "" }, strategie: s,
  };
}

export async function runSinaAnglesV2Job(ctx: JobContext) {
  const a = Payload.parse(ctx.payload);
  const p = loadProject(a.projectId);
  const j = journeyOf(a.conversationId);
  try { demandesDuProprietaire(); } catch { throw new UserFacingError(L("La création de tes angles ne peut pas commencer : un cahier de métier de SINA manque. Rien n'a été décompté.", "Angle creation cannot start: a knowledge file is missing. Nothing was charged.")); }
  const ai = anglesV2Deps.ai ? anglesV2Deps.ai(ctx) : vraiesIA(ctx, { userId: p.userId, projectId: p.id }, a.capMicro);
  const fiche = ficheDesAngles(j, p.id);
  const avant = lireDossier(p.id);
  const devis = devisDesAnglesV2({ avecRecherche: !avant.etude });
  if (!devis) throw new UserFacingError(L("La création de tes angles n'est pas disponible pour l'instant (un réglage du Studio manque). Rien n'a été décompté.", "Angle creation is unavailable for now. Nothing was charged."));

  // 1. La recherche : une seule fois par projet. Déjà gardée : reprise telle quelle, jamais repayée ni redemandée.
  ctx.progress(0.05, L("Je fais une vraie recherche sur ton marché (quelques minutes)", "Researching your market (a few minutes)"));
  const etude = avant.etude ?? await ctx.step("angles-v2:recherche", async () => {
    const r = await ai.deposer({ etape: "recherche", usageKey: cleDeLaRecherche(p.id), promptKey: "syna-angles-v2-recherche", corps: corpsDeLaRecherche(consigneDeRecherche(fiche), paysDuProjet(j)), maxMicro: devis.parties.recherche.maxMicro });
    if (!r.texte.trim()) throw new UserFacingError(L("Ma recherche sur ton marché n'a rien rendu d'utilisable. Je ne la relance pas d'office : dis-moi si tu veux que je reprenne.", "My market research returned nothing usable."));
    const e = etudeDeLaReponse(r);
    ecrireDossier(p.id, (d) => { d.etude = e; });
    return e;
  });

  // 2. La vérification documentaire, par un autre : le code découpe l'étude en affirmations simples (un chiffre, un prix ou un
  // fait, chacun avec sa page) et relit chaque page une fois ; un modèle à part juge ce qui ne se compare pas.
  ctx.progress(0.45, L("Je vérifie les chiffres et les citations de l'étude sur leurs pages", "Checking the study's figures on their pages"));
  const verification = lireDossier(p.id).verification ?? await ctx.step("angles-v2:verification-etude", async () => {
    const v = await verificationDeLEtudeV2(etude, fiche, ai.juger, `${p.id}:angles-v2:verification-etude`);
    ecrireDossier(p.id, (d) => { d.verification = v; });
    return v;
  });

  // 3. La création : la demande du propriétaire mot pour mot, puis les faits, puis l'étude vérifiée ; aucune règle de plus.
  ctx.progress(0.6, L("J'imagine trois façons différentes de vendre ta marque", "Imagining three ways to sell your brand"));
  const enClair = verificationEnClair(verification);
  const creation = await ctx.step(`angles-v2:creation:${a.round}`, async () => {
    const corps = { model: ANGLES_V2_MODELS.creation.model, input: consigneCreative({ fiche, etude: etude.texte, verification: enClair, demandeDuClient: a.guidance }), reasoning: { effort: ANGLES_V2_MODELS.creation.effort }, max_output_tokens: 32_000 };
    const r = await ai.deposer({ etape: "creation", usageKey: cleDeLaCreation(p.id, a.round), promptKey: "syna-angles-v2-creation", corps, maxMicro: devis.parties.creation.maxMicro });
    if (!r.texte.trim()) throw new UserFacingError(L("Je n'ai pas réussi à écrire tes trois stratégies cette fois. Je ne relance rien d'office : dis-moi si tu veux que je reprenne.", "The three strategies could not be written."));
    return { texte: r.texte, reponseId: r.id };
  });

  // 4. La vérification après coup, par un autre modèle : les conditions, jamais une accroche réécrite.
  ctx.progress(0.85, L("Je relis chaque stratégie face à tes faits et à l'étude", "Checking each strategy against your facts and the study"));
  // Le point de reprise garde la réponse du relecteur (comme avant) ; les contrôles du code se refont sans appel.
  const jugerUneFois: AnglesV2Ai["juger"] = (d) => ctx.step(`angles-v2:verification-strategies:${a.round}`, () => ai.juger(d));
  const { strategies, issues } = await verificationDesStrategiesV2({ projectId: p.id, fiche, verification, texte: creation.texte, juger: jugerUneFois, usageKey: `${p.id}:angles-v2:verification-strategies:${a.round}` });
  if (strategies.some((s) => !s.clientele || !s.accroche)) throw new UserFacingError(L("Une de tes trois stratégies n'a pas pu être relue en entier. Je ne la montre pas à moitié : dis-moi si tu veux que je reprenne.", "One of the three strategies could not be fully checked."));
  ecrireDossier(p.id, (d) => { d.tours = [...d.tours.filter((t) => t.round !== a.round), { round: a.round, texte: creation.texte, reponseId: creation.reponseId, strategies, issues, at: Date.now(), ...(a.guidance ? { demandeDuClient: a.guidance } : {}) }]; });

  const list = strategies.map(angleDeLaStrategie);
  const result: SinaAngles = {
    methode: "v2", list, shown: list.map((x) => ({ id: x.id })), recommendedId: null, recommendation: "",
    sourceCount: etude.sources.length, quoteCount: 0, at: Date.now(), judged: "juges", issues: [], round: a.round, chainJobId: ctx.job.id,
    ...(a.guidance ? { guidance: a.guidance } : {}),
  };
  updateJourney(a.conversationId, (x) => {
    x.angles = result;
    x.sansAngle = undefined;
    // Nouvelle proposition après un choix : l'ancien choix ne désigne plus ces stratégies ; l'angle actif reste jusqu'au nouveau choix.
    if (x.angleChoice) x.angleChoice = undefined;
    setStep(x, 4, "review");
  });
  const tour = dernierTour(lireDossier(p.id));
  return {
    strategies: strategies.map((s) => ({ id: s.id, titre: s.titre, clientele: s.clientele.slice(0, 200), accroche: s.accroche, conditions: s.conditions.length, controlesEnDefaut: s.controles.filter((c) => !c.ok).map((c) => c.regle) })),
    etude: { recherches: etude.recherches.length, sources: etude.sources.length, affirmations: etude.affirmations.length, reutilisee: !!avant.etude },
    verification: { lignes: verification.lignes.length, confirmees: verification.lignes.filter((l) => l.verdict === "confirme").length, nonVerifiables: verification.lignes.filter((l) => l.verdict === "non_verifiable").length },
    issues, tour: tour?.round ?? a.round,
  };
}
