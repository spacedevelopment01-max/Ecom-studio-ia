/**
 * CMS Quality Gate V2 (phase 11A) — contrôle d'un export vers une plateforme, avec la barrière existante (politique
 * `cms_export_v2`, mêmes verdicts, mêmes traces). Trois dimensions INDÉPENDANTES :
 *  - technique (structure, compatibilité, installation, sécurité, médias, performances) ;
 *  - fidélité visuelle (pages, sections, typographies, couleurs, images, animations, responsive) ;
 *  - exploitabilité commerciale (navigation, boutons, formulaires, fonctions e-commerce, personnalisation native, SEO).
 * Chaque critère porte sa PROVENANCE (statique, test automatisé, navigateur local, installation locale, plateforme
 * réelle, humain). Un critère non mesuré n'est jamais compté comme réussi ; FINAL exige une installation (locale ou
 * réelle), tous les critères obligatoires mesurés, aucun défaut bloquant, et précise son périmètre.
 */
import { decide, type GateDecision } from "../quality/gate";
import { PROVENANCE_ORDER, type Provenance } from "./capabilities";
import type { CmsPlatform } from "./types";

export type CriterionKey =
  | "structure" | "compatibility" | "installation" | "page_fidelity" | "section_fidelity" | "typography" | "colors" | "images" | "animations"
  | "responsive" | "navigation" | "buttons" | "forms" | "ecommerce" | "native_editing" | "seo" | "accessibility" | "performance" | "security"
  | "media_integrity" | "data_preservation" | "edit_stability";

export const DIMENSIONS: Record<"technical" | "visual" | "commercial", CriterionKey[]> = {
  technical: ["structure", "compatibility", "installation", "security", "media_integrity", "performance", "data_preservation"],
  visual: ["page_fidelity", "section_fidelity", "typography", "colors", "images", "animations", "responsive"],
  commercial: ["navigation", "buttons", "forms", "ecommerce", "native_editing", "seo", "accessibility", "edit_stability"],
};

/** Un critère mesuré : note sur 10 et provenance de la mesure (jamais « simulé » présenté comme réel). */
export type Measure = { score: number; provenance: Provenance; detail?: string };
export type CmsCheckInput = {
  platform: CmsPlatform;
  /** Site de services (pas de fonctions e-commerce attendues). */
  services: boolean;
  measures: Partial<Record<CriterionKey, Measure>>;
  /** Codes de défauts (politique cms_export_v2 : bloquants, fatals). */
  codes: string[];
  issues: string[];
  attempt?: number;
};

export type CmsGateResult = {
  decision: GateDecision;
  /** Périmètre de la validation : niveau de preuve le plus élevé atteint par l'ensemble des critères obligatoires. */
  scope: Provenance | null;
  scopeLabel: { fr: string; en: string };
  dimensions: Record<keyof typeof DIMENSIONS, { score: number | null; measured: number; total: number }>;
  unmeasured: CriterionKey[];
  score: number | null;
};

/** Critères sans lesquels un export ne peut pas être FINAL (les fonctions e-commerce seulement pour une boutique). */
export function mandatoryCriteria(services: boolean): CriterionKey[] {
  const base: CriterionKey[] = ["structure", "compatibility", "installation", "security", "media_integrity", "page_fidelity", "section_fidelity", "typography", "colors", "responsive", "navigation", "buttons", "native_editing", "data_preservation"];
  return services ? [...base, "forms"] : [...base, "ecommerce"];
}

export const SCOPE_LABEL: Record<Provenance, { fr: string; en: string }> = {
  static: { fr: "validation statique (fichiers seulement)", en: "static validation (files only)" },
  automated: { fr: "tests automatisés", en: "automated tests" },
  browser_local: { fr: "rendu local dans un navigateur", en: "local browser rendering" },
  installed_local: { fr: "validation locale installée", en: "local installed validation" },
  real_platform: { fr: "validation sur plateforme réelle", en: "real platform validation" },
  human: { fr: "validation humaine", en: "human validation" },
};

const rank = (p: Provenance) => PROVENANCE_ORDER.indexOf(p);

export function gateCmsExport(input: CmsCheckInput): CmsGateResult {
  const mandatory = mandatoryCriteria(input.services);
  const m = input.measures;
  const unmeasured = mandatory.filter((k) => !m[k]);
  const criteria: Record<string, number> = {};
  for (const [k, v] of Object.entries(m)) if (v) criteria[k] = Math.round(v.score * 10) / 10;
  const vals = Object.values(criteria);
  const score = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
  // Périmètre : la preuve la plus FAIBLE parmi les critères obligatoires mesurés (une chaîne vaut son maillon faible).
  const levels = mandatory.filter((k) => m[k]).map((k) => m[k]!.provenance);
  const scope = levels.length ? levels.reduce((a, b) => (rank(a) <= rank(b) ? a : b)) : null;
  const installed = scope !== null && rank(scope) >= rank("installed_local");
  const issues = [...input.issues, ...unmeasured.map((k) => `non mesuré : ${k}`)];
  // Provenance « local » (peut conclure) seulement si tout l'obligatoire est mesuré sur un site installé ; sinon
  // « metadata » : le résultat est au mieux PROVISOIRE.
  const checker = installed && !unmeasured.length ? "local" : "metadata";
  const decision = decide("cms_export_v2", { checker, score, criteria, codes: input.codes, issues, confidence: installed && !unmeasured.length ? (scope === "installed_local" ? 0.9 : 0.95) : 0.6 }, { attempt: input.attempt ?? 0 });
  const dims = Object.fromEntries(
    (Object.keys(DIMENSIONS) as (keyof typeof DIMENSIONS)[]).map((d) => {
      const keys = DIMENSIONS[d].filter((k) => input.services ? k !== "ecommerce" : true);
      const got = keys.filter((k) => m[k]).map((k) => m[k]!.score);
      return [d, { score: got.length ? Math.round((got.reduce((a, b) => a + b, 0) / got.length) * 10) / 10 : null, measured: got.length, total: keys.length }];
    }),
  ) as CmsGateResult["dimensions"];
  return { decision, scope, scopeLabel: scope ? SCOPE_LABEL[scope] : { fr: "aucune vérification", en: "no verification" }, dimensions: dims, unmeasured, score };
}

const PLATEFORME: Record<CmsPlatform, string> = { shopify: "Shopify", woocommerce: "WordPress", prestashop: "PrestaShop", wix: "Wix", squarespace: "Squarespace" };
/** « à corriger : une image refusée… » : la raison seule, sans son préfixe. */
const raisonSeule = (r: string) => r.replace(/^(?:à corriger|à ne pas garder|to fix|not to be kept)\s*:\s*/i, "");

/** Message clair pour le client (jamais « boutique prête à vendre » sans preuve). */
export function verdictMessage(platform: CmsPlatform, r: CmsGateResult, lang: "fr" | "en"): string {
  const t = (fr: string, en: string) => (lang === "en" ? en : fr);
  const label = PLATEFORME[platform], v = r.decision.verdict, pourquoi = raisonSeule(r.decision.reason);
  // Wix et Squarespace : un dossier pour refaire le site, jamais présenté comme un site prêt à installer.
  if (platform === "wix" || platform === "squarespace") {
    if (v === "REJECTED") return t(`Le dossier pour ${label} n'est pas prêt : ${pourquoi}.`, `The ${label} folder isn't ready: ${pourquoi}.`);
    return t(`Votre dossier pour ${label} est prêt : textes, photos, couleurs, polices et plan des pages. ${label} n'accepte pas l'import d'un site : il se refait à la main dans son éditeur, en suivant le guide.`, `Your ${label} folder is ready: text, photos, colours, fonts and page plan. ${label} doesn't accept imported sites: it's rebuilt by hand in its editor, following the guide.`);
  }
  if (v === "REJECTED") return t(`Le fichier pour ${label} n'est pas prêt : ${pourquoi}. Il ne vous est pas donné tel quel.`, `The ${label} file isn't ready: ${pourquoi}. It isn't handed to you as is.`);
  if (v === "RETRY") return t(`Le fichier pour ${label} est fait, mais un défaut reste à corriger : ${pourquoi}. Attendez la correction avant de l'installer.`, `The ${label} file is made, but one flaw still needs fixing: ${pourquoi}. Wait for the fix before installing it.`);
  const regardez = t("Une fois installé, regardez chaque page avant de la publier : l'affichage chez vous reste à vérifier.", "Once installed, look at every page before publishing: how it displays on your side remains to be verified.");
  if (v === "FINAL") return t(`Votre site pour ${label} est prêt : le Studio l'a contrôlé et installé sur un site d'essai. ${regardez}`, `Your site for ${label} is ready: the Studio checked it and installed it on a trial site. ${regardez}`);
  return t(`Votre site pour ${label} est prêt à installer : le Studio a contrôlé ses fichiers. ${regardez}`, `Your site for ${label} is ready to install: the Studio checked its files. ${regardez}`);
}
