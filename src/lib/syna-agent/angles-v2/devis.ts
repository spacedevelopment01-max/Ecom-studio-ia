/**
 * LE DEVIS DE LA NOUVELLE CHAÎNE DES ANGLES, d'après les essais du 28 novembre 2026 (docs/studio/METHODE-ANGLES-RETENUE.md) :
 * création mesurée de 0,13 € à 0,15 € ; recherche ESTIMÉE au tarif du modèle de la création (jamais encore essayée avec
 * lui) ; plus les deux vérifications. La carte n'annonce que le coût probable, en pourcentage du budget d'IA du client (« Le coût probable
 * seul ») ; le plafond reste en coulisses : chaque appel est réservé avant de partir, et la tâche s'arrête avant de
 * dépasser le double de ce qui a été annoncé (depense-annoncee.ts).
 *
 * Une nouvelle proposition (redo) ne refait jamais la recherche : son devis ne la compte pas.
 */
import { getJsonSetting } from "../../settings";
import { EUR } from "../../billing";
import { priceFor, usdToEur } from "../../ai/config";
import { estimateCallMicro, jsonCallMaxMicro } from "../../ai/llm";
import { borneDeLaDemande } from "../../ai/reponse-differee";
import { ANGLES_V2_MODELS, sinaModels } from "../models";
import { RECHERCHE } from "./recherche";

/** Les coûts réels mesurés (µ€), avant coefficient. */
export const MESURES_DES_ANGLES = {
  creation: { micro: 140_000, source: "essais réels du 28 novembre 2026 : 0,13 € et 0,15 € pour deux créations complètes (13 600 et 15 600 jetons écrits, réflexion comprise)" },
} as const;
/**
 * La recherche se fait avec le modèle de la création (correction du propriétaire, 28 novembre 2026 : « La recherche par sol
 * pas par astra »). Ce réglage n'a JAMAIS été essayé avec ce modèle : son coût probable est une ESTIMATION, au tarif du
 * modèle, sur les volumes mesurés aux essais avec l'autre modèle (111 000 et 137 000 jetons lus, 7 000 et 8 000 écrits,
 * 14 et 17 recherches). À mesurer à l'essai réel.
 */
export const VOLUMES_DE_LA_RECHERCHE = { entree: 124_000, sortie: 7_500, recherches: 16, source: "estimation : volumes mesurés aux essais du 28 novembre 2026 avec l'autre modèle, jamais avec celui-ci" } as const;
function rechercheProbableMicro(): number {
  const p = estimateCallMicro("openai", ANGLES_V2_MODELS.recherche.model, VOLUMES_DE_LA_RECHERCHE.entree, VOLUMES_DE_LA_RECHERCHE.sortie);
  if (p == null) throw new Error("tarif manquant");
  const s = priceFor("openai", "web_search");
  if (!s || s.unit !== "call") throw new Error("tarif de la recherche manquant");
  return p + Math.ceil(VOLUMES_DE_LA_RECHERCHE.recherches * s.perCall * usdToEur() * EUR * coefficient());
}

/** Jetons lus par recherche, au plus, pour la borne (mesuré : environ 8 000 par recherche ; réglable). */
export const jetonsParRecherche = () => Math.max(8_000, getJsonSetting<number>("sina.angles.v2.jetonsParRecherche", 15_000));
/** Recherches comptées dans la borne : celles demandées, plus une marge (un essai en a compté 17 pour 16 demandées). */
export const RECHERCHES_DE_LA_BORNE = RECHERCHE.maxToolCalls + 4;

/** Les appels de vérification : entrée et sortie habituelles, entrée et sortie au plus. */
export const VERIFICATIONS = {
  etude: { tier: "craft", input: 12_000, output: 3_000, inputMax: 30_000, max: 8_000 },
  strategies: { tier: "strong", input: 9_000, output: 6_000, inputMax: 24_000, max: 16_000, effort: "high" },
} as const;

export type DevisDesAngles = { maxMicro: number; probableMicro: number; parties: Record<"recherche" | "verificationEtude" | "creation" | "verificationStrategies", { maxMicro: number; probableMicro: number }> };

const coefficient = () => Math.max(1, getJsonSetting<number>("billing.markup", 1));

/**
 * Le devis. `avecRecherche` : faux quand l'étude est déjà gardée (nouvelle proposition) : la recherche et sa
 * vérification ne sont pas recomptées. null : un modèle n'est pas confirmé ou un tarif manque (rien n'est proposé).
 */
export function devisDesAnglesV2(o: { avecRecherche: boolean }): DevisDesAngles | null {
  try {
    const s = sinaModels(), k = coefficient();
    const zero = { maxMicro: 0, probableMicro: 0 };
    const recherche = o.avecRecherche ? {
      maxMicro: borneDeLaDemande(ANGLES_V2_MODELS.recherche.model, { entree: 4_000 + RECHERCHE.maxToolCalls * jetonsParRecherche(), sortieMax: RECHERCHE.maxOutputTokens, appelsMax: RECHERCHES_DE_LA_BORNE }),
      probableMicro: rechercheProbableMicro(),
    } : zero;
    const creation = { maxMicro: borneDeLaDemande(ANGLES_V2_MODELS.creation.model, { entree: 40_000, sortieMax: 32_000 }), probableMicro: Math.ceil(MESURES_DES_ANGLES.creation.micro * k) };
    const verif = (v: (typeof VERIFICATIONS)[keyof typeof VERIFICATIONS], effort: string) => {
      const m = s[v.tier];
      const max = jsonCallMaxMicro(m.provider, m.model, v.inputMax, v.max, v.max + 6_000, effort)?.maxMicro, probable = estimateCallMicro(m.provider, m.model, v.input, v.output);
      if (max == null || probable == null) throw new Error("tarif manquant");
      return { maxMicro: max, probableMicro: probable };
    };
    const verificationEtude = o.avecRecherche ? verif(VERIFICATIONS.etude, s.craft.effort) : zero;
    const verificationStrategies = verif(VERIFICATIONS.strategies, VERIFICATIONS.strategies.effort);
    const parties = { recherche, verificationEtude, creation, verificationStrategies };
    const somme = (f: "maxMicro" | "probableMicro") => Object.values(parties).reduce((t, p) => t + p[f], 0);
    return { maxMicro: somme("maxMicro"), probableMicro: Math.min(somme("maxMicro"), somme("probableMicro")), parties };
  } catch { return null; }
}
