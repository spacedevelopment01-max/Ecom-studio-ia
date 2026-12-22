import { currentAstraRoute } from "../../ai/astra";
import { avecLesPolicesDeLaMarque } from "../polices-du-projet";
import { recopieEnClair, strategieChoisie } from "../angles-v2/communication";
/**
 * La tâche de fond « dessiner puis coder » (syna.dessin) : le plan de l'accueil, le juge des faits, les dessins
 * (ordinateur et téléphone), les photos, le code du thème Shopify, puis les contrôles du Studio (Theme Check, affichage
 * réel sur téléphone, tablette et ordinateur). Chaque étape a son point de reprise : rien de fait n'est repayé.
 * Rien n'est posé sur le site du client : le résultat (dessins, captures, thème) est rangé dans ses fichiers.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import sharp from "sharp";
import { one } from "../../db";
import { L } from "../../i18n-server";
import { UserFacingError, type JobContext } from "../../jobs";
import { DATA_DIR } from "../../db";
import { loadProject, currentTheme, remember } from "../../projects";
import type { Project } from "../../projects";
import { assetData, assetUrl, getAsset, saveAsset } from "../../library";
import type { z } from "zod";
import { llmJson, plafondDuPremierAppel, type LlmCall } from "../../ai/llm";
import { withTrace } from "../../ai/trace";
import { aiSitePageMockup, aiSitePhoto, imageReferencePrompt, photoRequestMaxMicro, PUBLICATION_PROMPT_MAX_BYTES, withQuotedImageRoute } from "../../ai/media-providers";
import { auChangeEnVigueur } from "../../ai/config";
import { getSetting } from "../../settings";
import type { CostEstimate } from "../types";
import { jobSpentMicro } from "../budget";
import { journeyOf } from "../journey";
import { brandBrief, photothequeDe, siteCopyModel } from "../custom-theme/brand";
import { loadCustomTheme } from "../custom-theme/theme";
import { listProducts } from "../../products/catalog";
import { educated } from "../custom-theme/knowledge";
import { mockupImageRoute } from "../mockup-code/tools";
import { chromiumPath } from "../../theme/snapshot";
import { renderPage, fontFilePath } from "../../theme/render";
import { loadThemeCheck } from "../../theme/shopify-docs";
import type { ThemeSpec } from "../../theme/spec";
import { buildSpec } from "../../theme/directions";
import { contentFromInput, libraryFiller } from "../../theme/library-fill";
import { localCopy } from "../../engine/local-copy";
import { emptyProduct } from "../../project-types";
import { demandeImageDEssai, demandeImageDEssaiCorrigee, demandeRelectureImageDEssai, planAvecImagesDEssai, RELECTURE_IMAGE_D_ESSAI_SYSTEM, RelectureImageDEssaiSchema, ROLE_IMAGE_D_ESSAI, type RelectureImageDEssai, controleDuLogo, DESSINS_ORDINATEUR, ECRANS_DESSINES, recopiesDuPlan, recopiesPourLeJuge, appliquerJugement, consigneCorrigee, demandeDeRelecture, produitsDessinesALEssai, RELECTURE_DESSIN_SYSTEM, RelectureDessinSchema, type ProduitDuDessin, type RelectureDessin, insecables, FIDELE_SYSTEM, FideleSchema, morceauxSurs, nettoyerPlan, corrigerFichiers, textesDuCode, CODE_SYSTEM, CodeSchema, cheminSur, consignesDessins, demandeCode, JUGE_SYSTEM, JugementSchema, PLAN_SYSTEM, PlanSchema, slugMarque, type Identite, type PlanPage } from "./methode";
import { causePourLeClient } from "../../ai/phrase-pour-le-client";
import { phraseDuLogoFini } from "../planche-de-marque";
import { sinaModels } from "../models";
import { avecLesReprises, TAUX_DES_REPRISES } from "../reprises-comptees";
import { CostCapReached } from "../../ai/trace";
import { faitDe, faitsDuFil, nomsDonnes } from "../faits-a-montrer";

export const SINA_DESSIN_JOB = "syna.dessin";
/**
 * DESSINER PUIS CODER, EN DEUX TEMPS (29 novembre 2026, demande du propriétaire : « Il faut commencer par juste demander à
 * sina qu'elle nous fasse les images maquette de l'accueil ») : `phase: "dessins"` fait le plan, le juge et les
 * dessins (trois pour l'ordinateur, le premier écran du téléphone depuis le 30 novembre 2026), puis s'arrête ; le client les regarde et répond. `phase: "suite"` part de ces dessins validés (`depuis` : la
 * tâche des dessins, dont les étapes sont reprises telles quelles, jamais repayées) et fait les photos, le code et les
 * contrôles, avec ses retouches (`retouches`, ses mots). Sans `phase` : une ancienne création, faite d'une traite.
 */
export type DessinPhase = "dessins" | "suite";
export type DessinPayload = { projectId: string; userId: string; conversationId: string; runId: string; capMicro: number; consigne?: string | null; /** Numéro de la relance d'une création coupée (le Studio renvoie alors, une fois, l'appel coupé). */ relance?: number; phase?: DessinPhase; /** La tâche des dessins validés (phase « suite »). */ depuis?: string; /** Les retouches du client après les dessins, avec ses mots (phase « suite »). */ retouches?: string | null; /** La borne du Studio : 0 depuis le 30 novembre 2026 (les dessins refaits sont comptés au client) ; une tâche plus ancienne garde la sienne. */ studioCapMicro?: number };

/** Le modèle qui code (réglage « site.code_model ») : Sol 6.2 d'OpenAI, choisi par le propriétaire le 19 novembre 2026. */
export function codeModel(): { provider: "anthropic" | "openai" | "google"; model: string; effort?: "low" | "medium" | "high" } {
  const m = /^(anthropic|openai|google):([\w.-]+)$/.exec((getSetting("site.code_model") ?? "").trim());
  // Niveau de réflexion (réglage « site.code_effort » : low, medium ou high). Sans réglage : ÉLEVÉ (décision du
  // propriétaire du 20 novembre 2026, « Coder tous les thèmes en élevé », après l'essai sur Bécane : 0,22 € au lieu de
  // 0,17 €, et plus rien hors de l'écran sur téléphone et tablette).
  const e = (getSetting("site.code_effort") ?? "").trim();
  const effort = { effort: (e === "low" || e === "medium" || e === "high" ? e : "high") as "low" | "medium" | "high" };
  return { ...(m ? currentAstraRoute({ provider: m[1] as "anthropic" | "openai" | "google", model: m[2] }) : { provider: "openai" as const, model: "gpt-6.2-sol" }), ...effort };
}

/** Longueur de la réponse du code : assez pour un accueil entier (essai réel : environ 8 000 à 16 000 jetons). */
export const CODE_OUTPUT_TOKENS = 48_000;
/** Mesures de l'essai du 19 novembre 2026 (micro-euros), avec leur plafond. */
export const DESSIN_COUTS = {
  // Probable : le dernier essai réel de Havane (havane-3, 29 novembre 2026 au soir : plan 0,1816 € ; juge 0,0583 €). Les
  // deux essais d'avant : plan 0,1648 € et 0,2268 € ; juge 0,0474 € et 0,0604 €.
  plan: { probable: 182_000, max: 400_000 },
  juge: { probable: 58_000, max: 300_000 },
  // Réserve prise par le Studio avant chaque dessin : 0,186 € mesuré le 19 novembre 2026 (essai réel : un plafond de
  // 0,16 € a arrêté la tâche avant le premier dessin). Le plafond suit la vraie réserve (imageMaxMicro).
  image: { probable: 115_000, max: 200_000 },
  /**
   * UN DESSIN DE L'ORDINATEUR : la moyenne des trois dessins de l'essai réel havane-3 (29 novembre 2026, 1024 × 1536 :
   * 0,0443 à 0,0521 €, moyenne 0,0479 €). Le plafond est celui d'une image (imageMaxMicro).
   */
  dessin: { probable: 48_000 },
  /**
   * L'ÉCRAN DU TÉLÉPHONE (le premier, en-tête et ouverture) : 0,0540 € à l'essai réel havane-3 (1152 × 2048, deux images
   * jointes), 0,0559 € à havane-2 ; refait : 0,0548 €.
   */
  ecran: { probable: 55_000 },
  /**
   * LA RELECTURE D'UN DESSIN (29 novembre 2026) : le modèle de texte le plus fort, effort élevé, le dessin, le logo, la
   * demande, une réponse courte. Probable : la moyenne des quatre premières relectures de l'essai réel havane-3 (les trois
   * de l'ordinateur et le premier écran du téléphone : 0,0195 à 0,0411 €, la première écrit sa consigne en mémoire ;
   * moyenne 0,0279 €) ; une seconde relecture y a coûté 0,0239 €. Plafond : la borne de son premier appel, mesurée sans
   * appel sur la fiche de Havane (0,27 à 0,40 €).
   */
  relecture: { probable: 28_000, max: 420_000 },
  code: { probable: 300_000, max: 900_000 },
  /**
   * Contrôle de fidélité d'une photo qui met un produit en scène (deux images, une courte réponse). Plafond : la réserve
   * que le Studio prend avant l'envoi, 8 000 jetons de sortie au moins, soit environ 0,08 € (essai réel du 19 novembre
   * 2026 sur Braise : un plafond de 0,04 € a empêché les six contrôles de partir, et les vraies photos ont été posées).
   */
  fidele: { probable: 15_000, max: 120_000 },
} as const;
/**
 * Le coût ordinaire de chaque appel, au change en vigueur : les mesures ci-dessus ont été relevées en euros au change du jour
 * des essais (`auChangeEnVigueur`). C'est ce que comptent tous les devis des dessins.
 */
export function coutsProbables(): Record<keyof typeof DESSIN_COUTS, number> {
  return Object.fromEntries(Object.entries(DESSIN_COUTS).map(([k, c]) => [k, Math.round(auChangeEnVigueur(c.probable))])) as Record<keyof typeof DESSIN_COUTS, number>;
}
/** Plafond d'un dessin : la réserve que le Studio prend avant l'envoi (jamais moins), ordinateur (2:3) ou téléphone (9:16). */
export function imageMaxMicro(): number {
  try { return Math.max(DESSIN_COUTS.image.max, ...(["2:3", "9:16"] as const).map((aspect) => photoRequestMaxMicro(mockupImageRoute(), { prompt: "x".repeat(PUBLICATION_PROMPT_MAX_BYTES), references: 7, aspect, quality: "high" }))); } catch { return DESSIN_COUTS.image.max; }
}
/**
 * Plafond d'UN dessin, sur sa vraie demande (29 novembre 2026, règle « le premier appel normal part toujours ») : la
 * réserve que le Studio prend pour ce texte et ces images jointes, jamais moins que le plafond ordinaire d'un dessin.
 */
export function plafondDuDessin(prompt: string, roles: readonly string[], aspect: "2:3" | "9:16" = "2:3"): number {
  try { return Math.max(imageMaxMicro(), photoRequestMaxMicro(mockupImageRoute(), { prompt: imageReferencePrompt(prompt, roles), references: roles.length, aspect, quality: "high" })); } catch { return imageMaxMicro(); }
}
/** Nombre de photos voulues sur un accueil (essai : 9 sections, 8 photos). */
export const PHOTOS_ACCUEIL = 8;

/**
 * LES DESSINS REFAITS SONT COMPTÉS AU CLIENT (30 novembre 2026, correction du propriétaire, mot pour mot : « J'ai dit que
 * j'allais le studio prenais en charge les erreurs, c'est sur le compte des clients »). Un dessin refusé à la relecture
 * est refait une fois et relu, sur son budget d'IA, et la carte compte ces reprises dans son coût probable, à la part
 * MESURÉE dans le dernier essai réel (havane-3, 29 novembre 2026 au soir) :
 *  - l'ordinateur : aucun des trois dessins refusé (havane-2, avant les corrections de la reprise : deux sur trois) ;
 *  - le téléphone : cinq écrans refusés sur six (le premier écran, refusé dans havane-2 comme dans havane-3).
 */
export const PART_DES_DESSINS_REFAITS = { ordinateur: 0, telephone: 5 / 6 } as const;
/** Les dessins de l'ordinateur (trois morceaux). */
export const DESSINS_ORDINATEUR_N = 3;
/** Les écrans du téléphone comptés au devis : le seul dessiné, le premier (`ECRANS_DESSINES`, 30 novembre 2026). */
export const ECRANS_AU_DEVIS = ECRANS_DESSINES;
/** Les dessins de l'accueil comptés au devis : trois pour l'ordinateur, puis l'écran du téléphone. */
export const DESSINS_DE_L_ACCUEIL = DESSINS_ORDINATEUR_N + ECRANS_AU_DEVIS;
/** Le double du probable : au-delà, SINA demande toujours avant de continuer (règle de la dépense annoncée). */
export const MULTIPLE_DU_PLAFOND_DES_DESSINS = 2;
/**
 * Les appels les plus chers mesurés dans les essais réels des dessins de Havane (havane-2 et havane-3, 29 novembre 2026,
 * `appels.json`) : le plan 0,2268 €, le juge 0,0604 €, un dessin 0,0594 €, une relecture 0,0438 €. Ils servent au pire
 * cas du plafond de la tâche (chaque dessin refait et relu deux fois, chaque appel à son plus cher).
 */
export const PIRES_COUTS_MESURES = { plan: 226_839, juge: 60_372, dessin: 59_445, relecture: 43_816 } as const;
/** Les mêmes, au change en vigueur. */
export function piresCouts(): Record<keyof typeof PIRES_COUTS_MESURES, number> {
  return Object.fromEntries(Object.entries(PIRES_COUTS_MESURES).map(([k, v]) => [k, Math.round(auChangeEnVigueur(v))])) as Record<keyof typeof PIRES_COUTS_MESURES, number>;
}
/** Le prix de l'accueil dessiné puis codé, d'une traite (ancienne création) : le premier temps puis le second. */
export function dessinQuote(photosACreer: number, imagesDEssai = 0): CostEstimate {
  const d = dessinsQuote(), s = suiteQuote(photosACreer, imagesDEssai), probable = d.probableMicro! + s.probableMicro!;
  return { probableMicro: probable, maxMicro: Math.max(d.maxMicro, Math.min(d.maxMicro + s.maxMicro, Math.round(probable * 1.6))), studioMaxMicro: 0, studioProbableMicro: 0, label: L("l'accueil de ton site, réfléchi, dessiné sur ordinateur et sur téléphone, puis codé et vérifié", "your home page, planned, drawn, coded and checked") };
}
/**
 * Le prix du premier temps, tout au compte du client (30 novembre 2026) : le plan de la page, sa relecture par le juge,
 * les quatre dessins (trois pour l'ordinateur, le premier écran du téléphone), la première relecture de chacun, et les
 * dessins refaits avec leur seconde relecture.
 *  - Probable (le seul chiffre que voit le client, en pourcentage) : les reprises à leur part mesurée
 *    (`PART_DES_DESSINS_REFAITS`).
 *  - Plafond de la tâche (en coulisses) : TOUTES les reprises, chaque dessin refait une fois et relu deux fois, chaque
 *    appel à son plus cher mesuré, plus la réserve entière de la toute dernière relecture ; jamais moins que le double du
 *    probable. Aucune borne du Studio (`studioMaxMicro` 0) : rien n'est à sa charge.
 */
export function dessinsQuote(): CostEstimate {
  const c = DESSIN_COUTS, p = coutsProbables(), n = DESSINS_DE_L_ACCUEIL;
  const probable = p.plan + p.juge + probableDesDessins() + probableDesReprises();
  const max = Math.max(pireCasDesDessins(), Math.round(MULTIPLE_DU_PLAFOND_DES_DESSINS * probable));
  // Jamais au-delà de la somme des réserves de chaque appel (chaque dessin et chaque relecture faits deux fois).
  const reserves = c.plan.max + c.juge.max + 2 * n * (imageMaxMicro() + c.relecture.max);
  return { probableMicro: probable, maxMicro: Math.min(max, reserves), studioMaxMicro: 0, studioProbableMicro: 0, label: L("les dessins de ton accueil : je réfléchis à toute la page, je fais relire chaque fait, puis je la dessine sur ordinateur, avec le premier écran sur téléphone, et je relis chaque dessin", "your home page drawings: planned, fact-checked, drawn for desktop and the first phone screen") };
}
/**
 * Le pire cas de la tâche des dessins : chaque dessin refusé, refait et relu deux fois, chaque appel déjà fait à son plus
 * cher mesuré (`PIRES_COUTS_MESURES`), et la réserve entière de la dernière relecture (`DESSIN_COUTS.relecture.max`).
 */
export function pireCasDesDessins(): number {
  const w = piresCouts(), n = DESSINS_DE_L_ACCUEIL;
  return w.plan + w.juge + 2 * n * w.dessin + (2 * n - 1) * w.relecture + DESSIN_COUTS.relecture.max;
}
/** Le probable des dessins et de leur première relecture : trois morceaux d'ordinateur, puis l'écran du téléphone. */
export function probableDesDessins(): number {
  const p = coutsProbables();
  return DESSINS_ORDINATEUR_N * (p.dessin + p.relecture) + ECRANS_AU_DEVIS * (p.ecran + p.relecture);
}
/** Le probable des dessins refaits et de leur seconde relecture, à la part mesurée de chaque appareil. */
export function probableDesReprises(): number {
  const p = coutsProbables(), r = PART_DES_DESSINS_REFAITS;
  return Math.round(r.ordinateur * DESSINS_ORDINATEUR_N * (p.dessin + p.relecture) + r.telephone * ECRANS_AU_DEVIS * (p.ecran + p.relecture));
}
/**
 * LES IMAGES D'ESSAI DES PRODUITS (30 novembre 2026, studio d'essai seulement) : pour chaque produit sans photo, une image
 * (le modèle des photos du site, au prix d'une photo) et sa relecture par le relecteur le plus fort (au prix d'une relecture
 * de dessin) ; refusée, refaite une fois et relue, au compte du client comme toute reprise (`reprises-comptees.ts`).
 *  - Probable : les reprises à leur part (`TAUX_DES_REPRISES.imageDEssai`, non mesurée : une sur quatre).
 *  - Maximum : chaque image refaite et relue deux fois, chaque appel à sa réserve entière.
 */
export function imagesDEssaiQuote(produits: number): { probableMicro: number; maxMicro: number } {
  const p = coutsProbables(), n = Number.isFinite(produits) ? Math.max(0, Math.floor(produits)) : 0;
  const une = { probable: p.image + p.relecture, max: imageMaxMicro() + DESSIN_COUTS.relecture.max };
  return avecLesReprises({ probableMicro: n * une.probable, maxMicro: n * une.max }, une, { reprises: n, taux: TAUX_DES_REPRISES.imageDEssai.taux });
}
/**
 * Le prix du second temps, à partir des dessins validés : les photos, leur contrôle, le code et la relecture du code ; au
 * studio d'essai, les images d'essai des produits sans photo (`imagesDEssai` : leur nombre, 0 pour un vrai projet).
 */
export function suiteQuote(photosACreer: number, imagesDEssai = 0): CostEstimate {
  const c = DESSIN_COUTS, p = coutsProbables(), n = Math.max(0, photosACreer), e = imagesDEssaiQuote(imagesDEssai);
  const probable = n * (p.image + p.fidele) + p.code + p.juge;
  const max = n * (imageMaxMicro() + c.fidele.max) + c.code.max + c.juge.max;
  return { probableMicro: probable + e.probableMicro, maxMicro: Math.min(max, Math.round(probable * 1.6)) + e.maxMicro, label: e.probableMicro ? L("les photos et le code de ton accueil, d'après tes dessins validés, avec une image d'essai de chaque produit sans photo (le plan et les dessins ne sont pas refaits)", "your home page photos and code, from your approved drawings, with a trial image of each product without a photo") : L("les photos et le code de ton accueil, d'après tes dessins validés (le plan et les dessins ne sont pas refaits)", "your home page photos and code, from your approved drawings") };
}
/** Le prix d'une création selon son temps (dessins, suite, ou d'une traite pour une ancienne création). */
export function quoteDeLaPhase(phase: DessinPhase | undefined, photosACreer: number, imagesDEssai = 0): CostEstimate {
  return phase === "dessins" ? dessinsQuote() : phase === "suite" ? suiteQuote(photosACreer, imagesDEssai) : dessinQuote(photosACreer, imagesDEssai);
}
/** Un texte sans accents ni majuscules, pour retrouver un nom de produit dans une phrase. */
const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’ʼ‘]/g, "'").toLowerCase().trim();
/**
 * Les dessins du téléphone d'une tâche des dessins, dans l'ordre : ses écrans (`tel-1`, `tel-2`…), ou les deux dessins
 * d'avant le 29 novembre 2026 (`4-tel-haut`, `5-tel-bas`) pour une tâche plus ancienne.
 */
export function dessinsDuTelephone(cp: Record<string, unknown>): string[] {
  const noms = Object.keys(cp).filter((k) => /^dessin:[^:]+$/.test(k)).map((k) => k.slice(7)).filter((n) => !(DESSINS_ORDINATEUR as readonly string[]).includes(n));
  const ecrans = noms.filter((n) => /^tel-\d+$/.test(n)).sort((x, y) => Number(x.slice(4)) - Number(y.slice(4)));
  return ecrans.length ? ecrans : ["4-tel-haut", "5-tel-bas"].filter((n) => noms.includes(n));
}
/**
 * Les écrans du téléphone que la suite reprend (30 novembre 2026) : le premier seulement (`ECRANS_DESSINES`), même d'une
 * tâche des dessins faite avant, à six écrans (havane-3) ; le code n'en a jamais reçu qu'un, et le reste du téléphone est
 * vérifié sur le vrai site. Les deux dessins du téléphone d'avant le 29 novembre (`4-tel-haut`, `5-tel-bas`) restent.
 */
export function ecransDeLaSuite(cp: Record<string, unknown>): string[] {
  const t = dessinsDuTelephone(cp);
  return t.length && /^tel-\d+$/.test(t[0]) ? t.slice(0, ECRANS_DESSINES) : t;
}
/** Les produits sans photo qui auront une image d'essai : au studio d'essai seulement (`produitsDessinesALEssai`), sinon aucun. */
export function produitsDEssai(produits: readonly ProduitDuDessin[], essai: boolean = produitsDessinesALEssai()): ProduitDuDessin[] {
  return essai ? produits.filter((x) => !x.photo && x.titre.trim()) : [];
}
/** Les étapes du premier temps, reprises telles quelles par la suite (jamais refaites ni repayées). */
export const etapesDesDessins = (cp: Record<string, unknown>) => Object.keys(cp).filter((k) => k === "plan" || k === "juge" || k.startsWith("dessin:") || k.startsWith("relecture:"));
/** Le dossier donné au plan et aux juges : la fiche (stratégie choisie et ses limites comprises), les photos, ses mots. */
export function dossierDuDessin(p: Project, j: ReturnType<typeof journeyOf> | null, o: { consigne?: string | null; retouches?: string | null } = {}): string {
  // L'état RÉEL des photos des produits, lu dans le catalogue (essai réel du 19 novembre 2026 : une vieille note disait les
  // photos « pas encore importées » alors qu'elles l'étaient, et l'ouverture est restée vide).
  const etatPhotos = p.business === "services" ? "" : `PHOTOS DES PRODUITS, ÉTAT ACTUEL DU CATALOGUE (fait foi, avant toute note plus ancienne) : ${listProducts(p.id).map((x) => `« ${x.data.title} » : ${x.data.images.some((im) => im.assetId) ? "a sa vraie photo (peut être mis en scène)" : "SANS photo (n'apparaît dans aucune photo ; sa carte garde « Ta photo ici »)"}`).join(" ; ")}.`;
  return [brandBrief(p, j), etatPhotos, o.consigne ? `DEMANDE DU CLIENT (ses mots, prioritaire) : « ${o.consigne} »` : "", o.retouches ? `RETOUCHES DEMANDÉES PAR LE CLIENT APRÈS LES DESSINS (ses mots, prioritaires) : « ${o.retouches} »` : ""].filter(Boolean).join("\n");
}

/**
 * Les produits de la marque pour les dessins : le catalogue (photo réelle ou non), puis les noms donnés sur sa fiche qui n'y
 * sont pas encore ; chacun avec sa fiche (mesure, teintes, matière), mot pour mot. Sans IA.
 */
export function produitsDuDessin(p: Project, conversationId: string | null | undefined): ProduitDuDessin[] {
  if (p.business === "services") return [];
  const faits = (() => { try { return conversationId ? faitsDuFil(conversationId) : []; } catch { return []; } })();
  const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const out: ProduitDuDessin[] = listProducts(p.id).map((x) => ({ titre: x.data.title, photo: x.data.images.some((im) => im.assetId) }));
  for (const n of nomsDonnes(faits)) if (!out.some((x) => plat(x.titre) === plat(n))) out.push({ titre: n, photo: false });
  const valeur = (sujet: string, titre: string) => { const f = faitDe(faits, sujet, titre); return f?.etat === "donne" && f.valeur?.trim() ? f.valeur.trim() : null; };
  return out.filter((x) => x.titre.trim()).map((x) => ({ ...x, mesure: valeur("formats", x.titre), teintes: valeur("finitions", x.titre), matiere: valeur("matieres", x.titre) }));
}

/** Le nom lisible d'une police du Studio (« archivo_black_n4 » → « Archivo Black »). */
export const nomPolice = (id: string | null | undefined) => (id ?? "").replace(/_[ni]\d$/, "").split("_").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

/** L'identité donnée aux dessins et au code (marque, couleurs, polices, menu, coordonnées). */
export function identiteDe(p0: Project): Identite {
  const p = avecLesPolicesDeLaMarque(p0);
  const b = p.brand, pal = b?.palette ?? {} as Record<string, string | undefined>;
  const t = loadCustomTheme(p.id);
  const menu = (t?.pages ?? []).filter((pg) => !/^(home|legal|404|cart|panier|search|recherche)/.test(pg.key)).map((pg) => pg.label).slice(0, 6);
  const sv = p.business === "services" ? p.services : null;
  return {
    boutique: p.business !== "services",
    marque: b?.name ?? p.name,
    couleurs: [pal.primary && `couleur principale ${pal.primary}`, pal.dark && `sombre ${pal.dark}`, pal.accent && `touches ${pal.accent}`, pal.light && `clair ${pal.light}`, pal.secondary && `secondaire ${pal.secondary}`].filter(Boolean).join(", "),
    polices: `Titres en ${nomPolice(b?.fonts?.heading) || "une linéale grasse"}, textes en ${nomPolice(b?.fonts?.body) || "une linéale simple"}`,
    menu: menu.length ? menu : [L("Accueil", "Home"), L("À propos", "About"), L("Contact", "Contact")],
    telephone: sv?.phone?.trim() || null, horaires: sv?.hours?.trim() || null, zone: sv?.area?.trim() || null,
    liensPied: [L("Mentions légales", "Legal notice"), L("Confidentialité", "Privacy"), L("Contact", "Contact")],
  };
}

/**
 * Le logo pour le pied de page d'un dessin, sans IA : sa version claire déjà posée sur le fond sombre de la marque, avec une
 * marge (essai réel du 29 novembre 2026 : joint foncé, le logo redessiné en clair par le modèle d'images perdait sa ligne
 * sous le nom). Le dessinateur n'a plus qu'à le poser tel quel.
 */
export async function logoSurFondSombre(png: Buffer, clair = "#FFF6E0", sombre = "#111111"): Promise<Buffer> {
  const net = await logoClair(png, clair), m = await sharp(net).metadata();
  const w = m.width ?? 1, h = m.height ?? 1, marge = Math.round(0.12 * Math.max(w, h));
  return sharp({ create: { width: w + 2 * marge, height: h + 2 * marge, channels: 4, background: sombre } }).composite([{ input: net, left: marge, top: marge }]).png().toBuffer();
}

/** Version claire du logo, sans IA : les pixels sombres passent à la couleur claire de la marque (fonds sombres). */
export async function logoClair(png: Buffer, clair = "#FFF6E0"): Promise<Buffer> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(clair.slice(i, i + 2), 16));
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 0 && data[i] < 90 && data[i + 1] < 90 && data[i + 2] < 120) { data[i] = r; data[i + 1] = g; data[i + 2] = b; }
  return sharp(data, { raw: info }).png().toBuffer();
}

/** Dossier du thème d'une tâche, dans les fichiers du projet. */
export const dossierTheme = (p: Project, jobId: string) => path.join(DATA_DIR, "storage", p.userId, p.id, "dessin", jobId, "theme");

/** Réglages par défaut du thème (Shopify les crée à l'installation), sans IA. */
export function reglagesParDefaut(schemaJson: string): string {
  const cur: Record<string, unknown> = {};
  try { for (const g of JSON.parse(schemaJson)) for (const s of g.settings ?? []) if (s.id && "default" in s) cur[s.id] = s.default; } catch { /* schéma illisible : aucun réglage */ }
  return JSON.stringify({ current: cur }, null, 1);
}

export async function runDessinJob(ctx: JobContext) {
  const a = ctx.payload as DessinPayload;
  const p = loadProject(a.projectId);
  const j = (() => { try { return journeyOf(a.conversationId); } catch { return null; } })();
  const left = () => Math.max(0, a.capMicro - jobSpentMicro(ctx.job.id));
  const trace = (step: string, cap: number) => ({ jobId: ctx.job.id, projectId: p.id, step, costCapMicro: jobSpentMicro(ctx.job.id) + Math.min(cap, left()) });
  /**
   * Un appel de texte plafonné au coût maximal de SA vraie demande (29 novembre 2026, règle « le premier appel normal part
   * toujours » : mesuré sur la fiche enrichie de Havane, le juge du plan frôlait son plafond fixe), jamais sous le plafond
   * mesuré de l'étape, toujours dans le plafond de la tâche. Le devis ne change pas.
   */
  const demander = async <S extends z.ZodType>(etape: string, cap: number, call: LlmCall, schema: S): Promise<z.infer<S>> => {
    const vraie = (await plafondDuPremierAppel(call, schema, { strict: true })).totalMicro;
    return withTrace(trace(etape, Math.max(cap, vraie)), () => llmJson(call, schema, { strict: true }));
  };
  const logoId = p.brand?.logo?.assetId;
  const logoAsset = logoId ? getAsset(logoId) : null;
  if (!logoAsset) throw new UserFacingError(L("Il faut d'abord le logo de la marque.", "The brand logo is needed first."));
  const logo = assetData(logoAsset);
  const id = identiteDe(p), slug = slugMarque(id.marque);
  const dossier = dossierDuDessin(p, j, { consigne: a.consigne, retouches: a.phase === "suite" ? a.retouches : null });
  // Second temps : le plan, sa relecture et les dessins validés sont repris de la tâche des dessins, tels quels (jamais
  // refaits ni repayés : leurs étapes sont déjà faites).
  if (a.phase === "suite" && a.depuis) {
    const src = one<{ checkpoint: string | null; project_id: string; status: string }>("SELECT checkpoint, project_id, status FROM jobs WHERE id = ? AND type = ?", a.depuis, SINA_DESSIN_JOB);
    const cp = (() => { try { return JSON.parse(src?.checkpoint ?? "{}") as Record<string, unknown>; } catch { return {}; } })();
    const reprises = src?.project_id === p.id && src.status === "done" ? etapesDesDessins(cp) : [];
    if (!reprises.includes("plan") || !reprises.includes("juge") || !DESSINS_ORDINATEUR.every((n) => reprises.includes(`dessin:${n}`)) || dessinsDuTelephone(cp).length < 1) throw new UserFacingError(L("Les dessins validés de ton accueil sont introuvables : rien n'a été dépensé.", "Your approved drawings could not be found: nothing was spent."));
    for (const k of reprises) if (!(k in ctx.checkpoint)) ctx.save(k, cp[k]);
  }

  // La stratégie choisie (méthode retenue) : elle guide les textes, jamais recopiée (hors accroche et signature).
  const strategie = strategieChoisie(j);
  // 1) Le plan de toute la page (le dessinateur choisit seul les 8 à 10 sections).
  ctx.progress(0.03, L("Je réfléchis à ton accueil, section par section", "Planning your home page"));
  const plan0 = await ctx.step("plan", () =>
    demander("dessin-plan", DESSIN_COUTS.plan.max, { nouvelleSiChangee: true, sansRelanceCoupee: true, task: "strategy", userId: p.userId, projectId: p.id, jobId: ctx.job.id, system: educated(PLAN_SYSTEM, "dessinateur"), promptKey: "syna-dessin-plan-1", prompt: dossier, maxTokens: 12_000, maxOutputTokens: 12_000, usageKey: `${ctx.job.id}:plan`, routing: { difficulty: "complex", prefer: siteCopyModel() } }, PlanSchema));
  // 2) Le juge des faits, avant le moindre dessin payé.
  ctx.progress(0.12, L("Je relis chaque texte contre ton dossier", "Checking every fact"));
  const jugement = await ctx.step("juge", () =>
    demander("dessin-juge", DESSIN_COUTS.juge.max, { nouvelleSiChangee: true, sansRelanceCoupee: true, task: "quality_control", userId: p.userId, projectId: p.id, jobId: ctx.job.id, system: educated(JUGE_SYSTEM, "jugeDessin"), promptKey: "syna-dessin-juge-1", prompt: `DOSSIER DU PROJET :\n${dossier}\n\nPLAN À RELIRE :\n${plan0.sections.map((s, i) => `${i + 1}. « ${s.nom} » : ${s.textes.map((t) => `« ${t} »`).join(" ")}`).join("\n")}${recopiesPourLeJuge(recopiesDuPlan(plan0, strategie))}`, maxTokens: 6_000, maxOutputTokens: 6_000, usageKey: `${ctx.job.id}:juge`, routing: { difficulty: "complex" } }, JugementSchema));
  const juge = appliquerJugement(plan0, jugement);
  const net = nettoyerPlan(juge.plan);
  const plan: PlanPage = net.plan;
  // La stratégie jamais recopiée : ce que le juge n'a pas réécrit est signalé dans le compte rendu, jamais laissé en silence.
  const recopies = recopiesDuPlan(plan, strategie).map((x) => `section ${x.section} : ${x.recopies.map(recopieEnClair).join(" ; ")}`);

  // 3) Les dessins : trois pour l'ordinateur, le premier écran du téléphone, chacun relu avant d'être montré.
  const produitsAvecPhoto = p.business === "services" ? [] : listProducts(p.id).flatMap((x) => { const ph = x.data.images.find((im) => im.assetId)?.assetId; return ph ? [{ titre: x.data.title, photo: ph }] : []; }).slice(0, 4);
  const produits = produitsDuDessin(p, a.conversationId);
  // Le studio privé d'essai seulement, avec son réglage explicite : un produit sans photo y est dessiné d'après sa fiche.
  const essai = produitsDessinesALEssai();
  // Les lignes écrites sous le nom dans le logo (sa phrase choisie, méthode des graphistes), dites au dessinateur.
  const ligneDuLogo = (() => { try { return phraseDuLogoFini(j?.graphistes, logoId); } catch { return undefined; } })();
  const consignes = consignesDessins(plan, id, { produits, essai, ...(ligneDuLogo ? { ligneDuLogo } : {}) });
  const dessins: Record<string, string> = {};
  const relectures: { nom: string; refait: boolean; defauts: string[] }[] = [];
  // Le logo du pied de page : déjà clair, posé sur le fond sombre de la marque (fait par le code, sans IA).
  const logoDuPied = await logoSurFondSombre(logo, p.brand?.palette?.light ?? "#FFF6E0", p.brand?.palette?.dark ?? "#111111");
  const petit = async (b: Buffer, cote: number) => sharp(b).resize(cote, cote, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
  const sinaFort = sinaModels().strong;
  // Second temps : les dessins validés sont repris tels quels (le dernier fait de chacun), sans redessiner ni relire ; les
  // écrans du téléphone sont ceux de la tâche des dessins, quel qu'en soit le nombre (ou les deux d'avant le 29 novembre).
  // Une tâche des dessins plus ancienne, à six écrans : seul le premier est repris (`ecransDeLaSuite`).
  const aDessiner = a.phase === "suite" ? [...DESSINS_ORDINATEUR, ...ecransDeLaSuite(ctx.checkpoint)].map((nom) => ({ nom })) : consignes;
  for (const [i, c0] of aDessiner.entries()) {
    if (a.phase === "suite") {
      const fait = (ctx.checkpoint[`dessin:${c0.nom}:reprise`] ?? ctx.checkpoint[`dessin:${c0.nom}`]) as string | undefined;
      if (!fait) throw new UserFacingError(L("Un dessin validé de ton accueil manque : rien n'est redessiné dans la suite.", "An approved drawing is missing: nothing is redrawn."));
      dessins[c0.nom] = fait;
      continue;
    }
    const c = consignes[i];
    ctx.progress(0.18 + 0.32 * (i / consignes.length), L(`Je dessine ton accueil : ${c.appareil === "ordinateur" ? "ordinateur" : `téléphone, écran ${c.ecran?.n ?? 1}`} (${i + 1} sur ${consignes.length})`, `Drawing (${i + 1}/${consignes.length})`));
    const refs: { role: "logo" | "suite" | "allure" | "scene"; data: Buffer }[] = c.refs.map((r) => ({ role: r.role, data: r.cle === "logo" ? logo : r.cle === "logo-clair" ? logoDuPied : assetData(getAsset(dessins[r.cle])!) }));
    // Les vraies photos des produits, pour que les produits dessinés soient les vrais (essai réel du 19 novembre 2026 :
    // les sacs dessinés étaient inventés). Un écran du téléphone ne reçoit que celles des produits que ses sections
    // nomment : six écrans, chacun avec toutes les photos, multiplieraient les images payées sans rien montrer de plus.
    const premier = refs.length + 1;
    const nommes = c.appareil === "telephone" ? produitsAvecPhoto.filter((x) => c.sections.some((n) => { const s = plan.sections[n - 1]; return s.produit === x.titre || s.textes.some((t) => plat(t).includes(plat(x.titre))); })) : produitsAvecPhoto;
    for (const x of nommes) refs.push({ role: "scene", data: assetData(getAsset(x.photo)!) });
    const prompt = nommes.length ? `${c.prompt}\nLES PRODUITS : les images ${premier} à ${refs.length} sont les VRAIES photos des produits (${nommes.map((x) => `« ${x.titre} »`).join(", ")}, dans cet ordre). Chaque produit dessiné est EXACTEMENT l'un d'eux : même forme, même couleur, mêmes détails ; jamais un produit inventé.` : c.prompt;
    const dessiner = (cle: string, texte: string) => ctx.step(cle, async () => {
      const img = await withTrace(trace(`dessin-${cle.slice(7)}`, plafondDuDessin(texte, refs.map((r) => r.role), c.aspect)), () => withQuotedImageRoute(mockupImageRoute(), () => aiSitePageMockup({ userId: p.userId, projectId: p.id, jobId: ctx.job.id, usageKey: `${ctx.job.id}:${cle}` }, { prompt: texte, references: refs, aspect: c.aspect })));
      const asset = await saveAsset({ projectId: p.id, userId: p.userId, data: img as Buffer, name: `dessin-accueil-${cle.slice(7).replace(/:/g, "-")}.png`, mime: "image/png", role: "dessin", origin: "generated", meta: { dessin: { jobId: ctx.job.id, morceau: c.nom, reprise: cle.endsWith(":reprise") } } });
      return asset.id;
    }) as Promise<string>;
    // LA RELECTURE (29 novembre 2026) : le modèle de texte le plus fort, qui n'a pas dessiné, regarde le dessin et le logo.
    const relire = (cle: string, assetId: string) => ctx.step(cle, async () => demander(`dessin-${cle}`, DESSIN_COUTS.relecture.max, {
      nouvelleSiChangee: true, sansRelanceCoupee: true, task: "quality_control", userId: p.userId, projectId: p.id, jobId: ctx.job.id, system: RELECTURE_DESSIN_SYSTEM, promptKey: "syna-dessin-relecture-1",
      prompt: demandeDeRelecture(plan, c, { produits, essai }), images: [{ data: await petit(assetData(getAsset(assetId)!), 1536), label: "dessin" }, { data: await petit(logo, 512), label: "logo" }],
      maxTokens: 8_000, maxOutputTokens: 8_000, usageKey: `${ctx.job.id}:${cle}`, routing: { difficulty: "complex", prefer: { provider: sinaFort.provider, model: sinaFort.model, effort: "high" } },
    }, RelectureDessinSchema)) as Promise<RelectureDessin>;
    const premierDessin = await dessiner(`dessin:${c.nom}`, prompt);
    const v1 = await relire(`relecture:${c.nom}`, premierDessin);
    let final = premierDessin, verdict = v1;
    // Refusé : refait UNE fois, la même consigne avec au début ce qu'il faut corriger, puis relu. Refusé encore : montré
    // tel quel, son défaut dit honnêtement au client (jamais un troisième dessin).
    // Le dessin refait et sa seconde relecture sont comptés au CLIENT, comme le premier essai (30 novembre 2026, « c'est
    // sur le compte des clients ») ; la carte les compte dans son coût probable.
    if (v1.defauts.length) {
      final = await dessiner(`dessin:${c.nom}:reprise`, consigneCorrigee(prompt, v1, c.deja.length ? { deja: c.deja.map((n) => `${n} « ${plan.sections[n - 1].nom} »`).join(", "), premiere: c.sections[0] } : {}));
      verdict = await relire(`relecture:${c.nom}:reprise`, final);
    }
    dessins[c.nom] = final;
    relectures.push({ nom: c.nom, refait: v1.defauts.length > 0, defauts: verdict.defauts.map((d) => d.detail) });
  }

  // Fin du premier temps : les dessins sont montrés au client (site.dessin.voir) ; aucune photo du site ni code tant qu'il
  // ne les a pas validés (sa réponse lance le second temps, sur une nouvelle carte).
  if (a.phase === "dessins") {
    const res = { etape: "dessins" as const, plan: { idee: plan.idee, sections: plan.sections.map((s) => s.nom) }, juge: { corrections: juge.appliquees, ignorees: juge.ignorees, avis: jugement.avis, prixACompleter: net.prix.length, ...(recopies.length ? { recopies } : {}) }, dessins: consignes.map((c) => dessins[c.nom]), relecture: relectures };
    remember(p.id, { kind: "artifact", key: `syna.dessin.${ctx.job.id}`, value: JSON.stringify(res), source: "local", origin: "system" as never });
    ctx.progress(1, L("Les dessins de ton accueil sont prêts", "Your home page drawings are ready"));
    return res;
  }

  // 3 bis) LES IMAGES D'ESSAI DES PRODUITS (30 novembre 2026, studio d'essai SEULEMENT : « pour l'instant c'est du test
  // donc oui il faut inventer les produits pas le choix ») : chaque produit sans photo reçoit une image créée d'après sa
  // fiche, par le modèle des photos du site, relue contre sa fiche par le relecteur le plus fort, refaite une fois si elle
  // est refusée (au compte du client, comme toute reprise). Rangée à part (`ROLE_IMAGE_D_ESSAI`), jamais comme une photo du
  // client ; refusée deux fois ou ratée, elle n'est pas posée et le cadre « Ta photo ici » reste. Sans le réglage d'essai,
  // rien de tout cela : ni créée, ni lue, même si une image d'essai existe déjà.
  const aImaginer = produitsDEssai(produits, essai);
  const imagesDEssai: { titre: string; id: string | null; gardee: boolean; refait: boolean; defauts: string[] }[] = [];
  for (const [k, x] of aImaginer.entries()) {
    const cle = `produit-essai:${k + 1}`, prompt = demandeImageDEssai(x);
    ctx.progress(0.47 + 0.03 * (k / aImaginer.length), L(`Je crée l'image d'essai de « ${x.titre} » (${k + 1} sur ${aImaginer.length})`, `Creating the trial image of "${x.titre}" (${k + 1}/${aImaginer.length})`));
    const creer = (c: string, texte: string) => ctx.step(c, async () => {
      const img = await withTrace(trace(`dessin-${c}`, imageMaxMicro()), () => withQuotedImageRoute(mockupImageRoute(), () => aiSitePhoto({ userId: p.userId, projectId: p.id, jobId: ctx.job.id, usageKey: `${ctx.job.id}:${c}` }, { prompt: texte, references: [], aspect: "1:1" })));
      const asset = await saveAsset({ projectId: p.id, userId: p.userId, data: img as Buffer, name: `image-d-essai-${slugMarque(x.titre)}${c.endsWith(":reprise") ? "-reprise" : ""}.png`, mime: "image/png", role: ROLE_IMAGE_D_ESSAI, origin: "generated", meta: { imageDEssai: { jobId: ctx.job.id, produit: x.titre, reprise: c.endsWith(":reprise") } } });
      return asset.id;
    }) as Promise<string>;
    const relire = (c: string, assetId: string) => ctx.step(c, async () => demander(`dessin-${c}`, DESSIN_COUTS.relecture.max, {
      nouvelleSiChangee: true, sansRelanceCoupee: true, task: "quality_control", userId: p.userId, projectId: p.id, jobId: ctx.job.id, system: RELECTURE_IMAGE_D_ESSAI_SYSTEM, promptKey: "syna-dessin-image-d-essai-relecture-1",
      prompt: demandeRelectureImageDEssai(x), images: [{ data: await petit(assetData(getAsset(assetId)!), 1024), label: "photo du produit" }],
      maxTokens: 4_000, maxOutputTokens: 4_000, usageKey: `${ctx.job.id}:${c}`, routing: { difficulty: "complex", prefer: { provider: sinaFort.provider, model: sinaFort.model, effort: "high" } },
    }, RelectureImageDEssaiSchema)) as Promise<RelectureImageDEssai>;
    try {
      const premiere = await creer(cle, prompt);
      const v1 = await relire(`relecture-${cle}`, premiere);
      let final = premiere, v = v1;
      if (v1.defauts.length) { final = await creer(`${cle}:reprise`, demandeImageDEssaiCorrigee(prompt, v1)); v = await relire(`relecture-${cle}:reprise`, final); }
      imagesDEssai.push({ titre: x.titre, id: final, gardee: !v.defauts.length, refait: v1.defauts.length > 0, defauts: v.defauts.map((d) => d.detail) });
    } catch (e) {
      // Un plafond ou la dépense annoncée arrête la tâche (jamais en silence) ; une création ratée laisse le cadre.
      if (e instanceof CostCapReached) throw e;
      imagesDEssai.push({ titre: x.titre, id: null, gardee: false, refait: false, defauts: [`création ratée : ${causePourLeClient(e).slice(0, 120)}`] });
    }
  }
  const gardees = imagesDEssai.filter((x) => x.gardee && x.id);

  // 4) Les photos (décision du propriétaire du 19 novembre 2026 : « sina doit forcément faire toutes les images du site
  // en dehors de celle du produit ») : une photo CRÉÉE par section du plan, dans l'allure de son dessin ; un produit qui a
  // sa vraie photo y est mis en scène (sa photo jointe en modèle) ; un produit sans photo n'apparaît dans aucune image.
  // Les cartes des produits prennent leurs vraies photos. Une photo qui échoue prend une photo déjà faite pour la marque.
  const theme = dossierTheme(p, ctx.job.id);
  fs.mkdirSync(path.join(theme, "assets"), { recursive: true });
  const catalogue: { titre: string; photo: string | null; essai?: boolean }[] = p.business === "services" ? [] : listProducts(p.id).map((x) => ({ titre: x.data.title, photo: x.data.images.find((im) => im.assetId)?.assetId ?? null }));
  // Studio d'essai : une image d'essai gardée prend la place de la photo qui manque (sa carte, ses mises en scène).
  for (const g of gardees) {
    const c = catalogue.find((x) => plat(x.titre) === plat(g.titre));
    if (c && !c.photo) Object.assign(c, { photo: g.id, essai: true }); else if (!c) catalogue.push({ titre: g.titre, photo: g.id, essai: true });
  }
  const [m1, m2] = morceauxSurs(plan);
  const voulues = plan.sections.map((s, i) => ({ s, n: i + 1 })).filter((x) => x.s.photo).slice(0, PHOTOS_ACCUEIL);
  const creees = await ctx.step("photos", async () => {
    const out: { n: number; id: string | null; description: string; produit: string | null; refusee?: string; produitPhoto?: string; essai?: boolean }[] = [];
    for (const [i, { s, n }] of voulues.entries()) {
      ctx.progress(0.5 + 0.1 * (i / Math.max(1, voulues.length)), L(`Je crée les photos de ton accueil (${i + 1} sur ${voulues.length})`, `Creating photos (${i + 1}/${voulues.length})`));
      const prod = s.produit ? catalogue.find((x) => x.titre.trim().toLowerCase() === s.produit!.trim().toLowerCase() && x.photo) : undefined;
      const dessin = dessins[m1.includes(n) ? "1-haut" : m2.includes(n) ? "2-milieu" : "3-bas"];
      const refs: { role: "product" | "style"; data: Buffer }[] = [...(prod ? [{ role: "product" as const, data: assetData(getAsset(prod.photo!)!) }] : []), ...(dessin ? [{ role: "style" as const, data: assetData(getAsset(dessin)!) }] : [])];
      const aspect = n === 1 || s.format === "paysage" ? "3:2" : s.format === "portrait" ? "2:3" : "1:1";
      // Variété (essai réel : même rebord de pierre et même fenêtre sur les huit photos, la même besace trois fois).
      const deja = out.filter((o) => o.id).map((o) => `- ${o.description.slice(0, 160)}${o.produit ? ` (avec « ${o.produit} »)` : ""}`);
      const prompt = `Photo de site pour la marque « ${id.marque} », section « ${s.nom} » : ${s.photo}. ${prod ? `Le produit « ${prod.titre} » est mis en scène : UN seul exemplaire, fidèle à ${prod.essai ? "son image jointe" : "sa vraie photo jointe"} (forme, matière, détails), dans EXACTEMENT la même couleur que sur sa photo (jamais une autre teinte), entier, jamais déformé.` : "Aucun produit de la marque n'apparaît dans cette photo (un produit ne s'invente jamais)."}${deja.length ? ` PHOTOS DÉJÀ FAITES POUR CETTE PAGE (la tienne est NETTEMENT différente : un autre décor, une autre surface, un autre cadrage ou une autre distance, une autre lumière du jour ; pas la même fenêtre ni le même rebord) :\n${deja.join("\n")}\n` : ""} La photo suit l'allure de la page dessinée jointe (lumière, couleurs, ambiance) mais n'en recopie ni la mise en page ni les textes. Couleurs : ${id.couleurs}. Lumière naturelle travaillée, niveau d'une campagne haut de gamme. Aucune personne, aucun visage, aucune main. Aucun texte, aucune lettre, aucun chiffre, aucun logo.`;
      try {
        const img = await withTrace(trace(`dessin-photo-${n}`, imageMaxMicro()), () => withQuotedImageRoute(mockupImageRoute(), () => aiSitePhoto({ userId: p.userId, projectId: p.id, jobId: ctx.job.id, usageKey: `${ctx.job.id}:photo:${n}` }, { prompt, references: refs, aspect })));
        const asset = await saveAsset({ projectId: p.id, userId: p.userId, data: img as Buffer, name: `photo-accueil-section-${n}.png`, mime: "image/png", role: "site", origin: "generated", meta: { dessin: { jobId: ctx.job.id, section: n, produit: prod?.titre ?? null } } });
        // Le produit mis en scène est-il le vrai ? (essai réel du 19 novembre 2026 : une besace déformée en demi-lune.)
        // Un autre modèle que celui qui a créé l'image compare les deux ; refusée, la vraie photo du produit prend sa place.
        let refusee: string | undefined;
        if (prod) {
          try {
            const deux = [{ data: await sharp(assetData(getAsset(prod.photo!)!)).resize(768, 768, { fit: "inside" }).png().toBuffer(), label: "vraie photo" }, { data: await sharp(img as Buffer).resize(768, 768, { fit: "inside" }).png().toBuffer(), label: "photo créée" }];
            const v = await withTrace(trace(`dessin-fidele-${n}`, DESSIN_COUTS.fidele.max), () => llmJson({ nouvelleSiChangee: true, sansRelanceCoupee: true, task: "quality_control", userId: p.userId, projectId: p.id, jobId: ctx.job.id, system: FIDELE_SYSTEM, promptKey: "syna-dessin-fidele-1", prompt: `Produit : « ${prod.titre} ». Image 1 : ${prod.essai ? "son image de référence (créée d'après sa fiche pour l'essai)" : "sa VRAIE photo"}. Image 2 : la photo créée pour le site, qui doit le mettre en scène.`, images: deux, maxTokens: 1_000, maxOutputTokens: 1_000, usageKey: `${ctx.job.id}:fidele:${n}`, routing: { difficulty: "standard", prefer: { provider: "anthropic", model: "claude-sonnet-5-5" } } }, FideleSchema, { strict: true }));
            if (!v.fidele) refusee = v.defaut || "produit différent de sa vraie photo";
          } catch (e) { refusee = `contrôle de fidélité non fait (${causePourLeClient(e).slice(0, 80)}) : ${prod.essai ? "son image d'essai" : "la vraie photo"} est posée par prudence`; }
        }
        out.push({ n, id: asset.id, description: s.photo!, produit: prod?.titre ?? null, ...(refusee ? { refusee, produitPhoto: prod!.photo!, ...(prod!.essai ? { essai: true } : {}) } : {}) });
      } catch (e) { out.push({ n, id: null, description: `${s.photo} (création ratée : ${(e as Error).message.slice(0, 120)})`, produit: null }); }
    }
    return out;
  });
  const phototheque = photothequeDe(p.id, loadCustomTheme(p.id), p.business === "services" ? "services" : "products", []);
  let secours = 0;
  const photos: { fichier: string; format: string; description: string }[] = [];
  const poser = async (assetId: string, fichier: string, description: string) => {
    const ast = getAsset(assetId);
    if (!ast) return false;
    const img = sharp(assetData(ast)).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true });
    const meta = await img.metadata();
    fs.writeFileSync(path.join(theme, "assets", fichier), await img.webp({ quality: 82 }).toBuffer());
    photos.push({ fichier, format: `${meta.width ?? 0}x${meta.height ?? 0}`, description: description.split(". ").slice(0, 3).join(". ").slice(0, 420) });
    return true;
  };
  for (const [i, x] of catalogue.filter((x) => x.photo).entries()) {
    if (x.essai) await poser(x.photo!, `${slug}-produit-essai-${i + 1}.webp`, `IMAGE D'ESSAI DU PRODUIT « ${x.titre} » (créée d'après sa fiche pour l'essai, ce n'est pas sa vraie photo : à poser sur la carte ou le bloc de ce produit, à la place du cadre « Ta photo ici », jamais pour une autre section)`);
    else await poser(x.photo!, `${slug}-produit-${i + 1}.webp`, `PHOTO DU PRODUIT « ${x.titre} » (sa vraie photo, à poser telle quelle sur la carte ou le bloc de ce produit, jamais pour une autre section)`);
  }
  for (const c of creees) {
    // Photo refusée au contrôle de fidélité : la vraie photo du produit à sa place.
    const id0 = c.refusee ? c.produitPhoto! : c.id ?? phototheque[secours]?.id;
    if (!c.id && id0) secours++;
    if (id0) await poser(id0, `${slug}-section-${c.n}.webp`, `PHOTO DE LA SECTION ${c.n} « ${plan.sections[c.n - 1].nom} » (${c.id ? "créée pour elle" : "photo de la marque, à défaut"}) : ${c.description}${c.produit ? ` — met en scène le produit « ${c.produit} »` : ""}`);
  }
  const logoFichier = `${slug}-logo.png`, logoClairFichier = `${slug}-logo-clair.png`;
  const logoPng = await sharp(logo).resize(600, 600, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
  fs.writeFileSync(path.join(theme, "assets", logoFichier), logoPng);
  fs.writeFileSync(path.join(theme, "assets", logoClairFichier), await logoClair(logoPng, p.brand?.palette?.light ?? "#FFF6E0"));

  // 5) Le code : d'après le plan (les textes) et les dessins (l'allure).
  ctx.progress(0.6, L("J'écris le code de ton accueil", "Coding your home page"));
  const code = await ctx.step("code", () =>
    demander("dessin-code", DESSIN_COUTS.code.max, { nouvelleSiChangee: true, sansRelanceCoupee: true, task: "strategy", userId: p.userId, projectId: p.id, jobId: ctx.job.id, system: educated(CODE_SYSTEM, "codeur"), promptKey: "syna-dessin-code-1",
      prompt: demandeCode(planAvecImagesDEssai(plan, aImaginer.map((x) => x.titre), gardees.map((x) => x.titre)), id, { photos, logo: logoFichier, logoClair: logoClairFichier, liens: "l'action principale vers la page de réservation ou de contact ; les autres pages vers /pages/<nom>.", retouches: a.phase === "suite" ? a.retouches : null, ...(gardees.length ? { imagesDEssai: gardees.map((x) => x.titre) } : {}) }),
      images: [...DESSINS_ORDINATEUR, dessinsDuTelephone(ctx.checkpoint)[0]].map((n) => ({ data: assetData(getAsset(dessins[n])!), label: n })),
      arrierePlan: true, maxTokens: CODE_OUTPUT_TOKENS, maxOutputTokens: CODE_OUTPUT_TOKENS, usageKey: `${ctx.job.id}:code`, routing: { difficulty: "complex", prefer: codeModel() } }, CodeSchema));
  let ecrits = 0;
  for (const f of code.files) {
    const rel = f.path.replace(/^\/+/, "");
    if (!cheminSur(rel) || rel.startsWith("assets/") && /\.(png|webp|jpe?g)$/.test(rel)) continue;
    fs.mkdirSync(path.dirname(path.join(theme, rel)), { recursive: true });
    fs.writeFileSync(path.join(theme, rel), f.content);
    ecrits++;
  }
  const schemaFile = path.join(theme, "config/settings_schema.json");
  if (!fs.existsSync(schemaFile)) { fs.mkdirSync(path.dirname(schemaFile), { recursive: true }); fs.writeFileSync(schemaFile, JSON.stringify([{ name: "theme_info", theme_name: id.marque, theme_version: "0.1.0", theme_author: "SINA", theme_documentation_url: "https://help.shopify.com", theme_support_url: "https://help.shopify.com" }], null, 2)); }
  // theme_info complet (essai réel : le schéma écrit par le modèle de code en oubliait deux champs, refusés par Shopify).
  try { const sch = JSON.parse(fs.readFileSync(schemaFile, "utf8")); const info = Array.isArray(sch) ? sch.find((g: { name?: string }) => g.name === "theme_info") : null; if (info) { info.theme_name ??= id.marque; info.theme_version ??= "0.1.0"; info.theme_author ??= "SINA"; info.theme_documentation_url ??= "https://help.shopify.com"; info.theme_support_url ??= "https://help.shopify.com"; fs.writeFileSync(schemaFile, JSON.stringify(sch, null, 2)); } } catch { /* schéma illisible : Theme Check le dira */ }
  if (!fs.existsSync(path.join(theme, "config/settings_data.json"))) fs.writeFileSync(path.join(theme, "config/settings_data.json"), reglagesParDefaut(fs.readFileSync(schemaFile, "utf8")));
  fs.mkdirSync(path.join(theme, "locales"), { recursive: true });
  if (!fs.existsSync(path.join(theme, "locales/fr.default.json"))) fs.writeFileSync(path.join(theme, "locales/fr.default.json"), "{}");

  // 5 bis) Le juge relit les textes du site CODÉ contre le dossier (essai réel : « Une urgence ? Appelle-moi », un
  // service jamais proposé, était passé). Ses corrections sont posées dans les fichiers du thème.
  ctx.progress(0.8, L("Je fais relire les textes du code", "Checking the coded copy"));
  const lus = fs.readdirSync(path.join(theme, "templates")).map((f) => `templates/${f}`).concat(["sections/header.liquid", "sections/footer.liquid"]).filter((f) => fs.existsSync(path.join(theme, f))).map((f) => ({ path: f, content: fs.readFileSync(path.join(theme, f), "utf8") }));
  const jugeCode = await ctx.step("juge-code", () =>
    demander("dessin-juge-code", DESSIN_COUTS.juge.max, { nouvelleSiChangee: true, sansRelanceCoupee: true, task: "quality_control", userId: p.userId, projectId: p.id, jobId: ctx.job.id, system: educated(JUGE_SYSTEM, "jugeDessin"), promptKey: "syna-dessin-juge-code-1", prompt: `DOSSIER DU PROJET :\n${dossier}\n\nTEXTES DU SITE CODÉ (section 1 pour tous ; « avant » = le passage exact à remplacer) :\n${textesDuCode(lus)}`, maxTokens: 6_000, maxOutputTokens: 6_000, usageKey: `${ctx.job.id}:juge-code`, routing: { difficulty: "complex" } }, JugementSchema));
  const fichiersTheme: { path: string; content: string }[] = [];
  const walkT = (d: string) => { for (const f of fs.readdirSync(d)) { const x = path.join(d, f); if (fs.statSync(x).isDirectory()) walkT(x); else if (/\.(liquid|json)$/.test(f)) fichiersTheme.push({ path: path.relative(theme, x), content: fs.readFileSync(x, "utf8") }); } };
  walkT(theme);
  let corrigesCode = 0;
  for (const c of jugeCode.corrections) if (c.avant.trim().length > 3 && corrigerFichiers(fichiersTheme, c.avant.trim(), c.apres.trim())) corrigesCode++;
  // Prix et quantités jamais coupés en fin de ligne (espace insécable), dans tous les textes du thème.
  for (const f of fichiersTheme) fs.writeFileSync(path.join(theme, f.path), insecables(f.content));

  // 6) Les contrôles du Studio, sans IA : Theme Check, puis l'affichage réel.
  ctx.progress(0.85, L("Je vérifie le code et l'affichage sur téléphone, tablette et ordinateur", "Checking the code and the display"));
  const controle = await ctx.step("controle", async () => {
    let erreurs = 0, avertissements = 0;
    const exemples: string[] = [];
    try {
      const { check } = await loadThemeCheck();
      for (const o of await check(theme)) { if (o.severity === 0) { erreurs++; if (exemples.length < 5) exemples.push(`${o.check} : ${String(o.message).slice(0, 140)}`); } else if (o.severity === 1) avertissements++; }
    } catch (e) { exemples.push(`contrôle de Shopify non fait (${(e as Error).message.slice(0, 120)})`); }
    const captures = await capturesAccueil(p, ctx.job.id, theme);
    // Le logo : l'en-tête et le pied chargent les vrais fichiers du Studio, jamais un logo dessiné (gratuit, sans IA).
    const lus: { path: string; content: string }[] = [];
    const lire = (d: string) => { for (const f of fs.readdirSync(d)) { const x = path.join(d, f); if (fs.statSync(x).isDirectory()) lire(x); else if (f.endsWith(".liquid")) lus.push({ path: path.relative(theme, x), content: fs.readFileSync(x, "utf8") }); } };
    lire(theme);
    const logo = controleDuLogo(lus, logoFichier, logoClairFichier);
    return { erreurs, avertissements, exemples, captures, logo };
  });

  const res = { plan: { idee: plan.idee, sections: plan.sections.map((s) => s.nom) }, juge: { corrections: juge.appliquees, ignorees: juge.ignorees, avis: jugement.avis, ...(recopies.length ? { recopies } : {}), code: { corrections: corrigesCode, demandees: jugeCode.corrections.length, avis: jugeCode.avis } }, dessins: Object.values(dessins), photosCreees: creees.filter((c) => c.id).length, photosSecours: secours, photosRefusees: creees.filter((c) => c.refusee).map((c) => ({ section: c.n, produit: c.produit, defaut: c.refusee, assetId: c.id, ...(c.essai ? { essai: true } : {}) })), ...(imagesDEssai.length ? { imagesDEssai } : {}), fichiers: ecrits, notes: code.notes, controle };
  remember(p.id, { kind: "artifact", key: `syna.dessin.${ctx.job.id}`, value: JSON.stringify(res), source: "local", origin: "system" as never });
  ctx.progress(1, L("Terminé", "Done"));
  return res;
}

/**
 * Les données de boutique de l'aperçu (nom, couleurs, coordonnées, langue) : celles du site actuel s'il en a une
 * version, sinon fabriquées depuis le projet. L'accueil codé porte ses propres textes : seules ces données-là servent.
 */
export function specApercu(p: Project): ThemeSpec | undefined {
  const cur = currentTheme(p.id)?.spec as ThemeSpec | undefined;
  if (cur) return cur;
  try {
    const name = p.brand?.name ?? p.name, pal: Record<string, string | undefined> = p.brand?.palette ?? {};
    const palette = { primary: pal.primary ?? "#222222", secondary: pal.secondary ?? "#EEEEEE", accent: pal.accent ?? pal.primary ?? "#222222", light: pal.light ?? "#FFFFFF", dark: pal.dark ?? "#111111" };
    const services = p.business === "services" ? p.services : undefined;
    const copy = localCopy({ ...emptyProduct(), name, summary: p.brand?.positioning ?? "", facts: [] }, { name, tagline: p.brand?.tagline ?? "", story: "", values: [] }, services ? { business: "services", services } : null);
    const input = { direction: "atelier" as const, shopName: name, palette, copy, images: {}, files: {}, product: { title: name, handle: slugMarque(name), vendor: name, description_html: "", price: null, compare_at_price: null, currency: "EUR", options: [], variants: [], images: [], tags: [] }, language: "fr" as const, ...(services ? { business: "services" as const, services } : {}) };
    return buildSpec({ ...input, fill: libraryFiller(input.files, contentFromInput(input as never), undefined) } as never);
  } catch { return undefined; }
}

/**
 * Captures de l'accueil codé (téléphone 390, tablette 820, ordinateur 1 440), sans IA, avec le moteur d'aperçu du
 * Studio : débordements, boutons hors de l'écran, images manquantes. Chaque capture est rangée dans les fichiers.
 * Le moteur d'aperçu écrit déjà le nom d'une police entre guillemets : la copie d'aperçu le dit comme Shopify.
 */
export async function capturesAccueil(p: Project, jobId: string, theme: string): Promise<{ appareil: string; assetId: string | null; debordement: boolean; horsEcran: string[]; manquantes: number; panier?: boolean; produitsAbsents?: string[]; photosRecadrees?: { photo: string; garde: number }[] }[]> {
  const spec = specApercu(p);
  // Produits du catalogue : un produit sans photo garde sa carte avec « Ta photo ici » (règle du propriétaire), donc ces
  // emplacements-là ne sont pas des manques ; un produit absent de la page en est un (essai réel : une carte cachée).
  const produits = p.business === "services" ? [] : listProducts(p.id).map((x) => ({ titre: x.data.title, photo: x.data.images.some((im) => im.assetId) }));
  const attendus = produits.map((x) => x.titre), sansPhoto = produits.filter((x) => !x.photo).length;
  const exe = chromiumPath();
  if (!spec || !exe) return [];
  const files = new Map<string, string>();
  const walk = (d: string) => { for (const f of fs.readdirSync(d)) { const x = path.join(d, f); if (fs.statSync(x).isDirectory()) walk(x); else if (/\.(liquid|json|css|js)$/.test(f)) files.set(path.relative(theme, x), fs.readFileSync(x, "utf8").replace(/\.family \| json/g, ".family")); } };
  walk(theme);
  const types: Record<string, string> = { css: "text/css", js: "application/javascript", webp: "image/webp", png: "image/png", jpg: "image/jpeg", svg: "image/svg+xml" };
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url!, "http://x"), pth = decodeURIComponent(u.pathname.replace(/^\/p/, "") || "/");
    if (pth.startsWith("/assets/")) { const f = path.join(theme, "assets", path.basename(pth)); if (!fs.existsSync(f)) return void res.writeHead(404).end(); res.writeHead(200, { "Content-Type": types[f.split(".").pop()!] ?? "application/octet-stream" }); return void res.end(fs.readFileSync(f)); }
    if (pth.startsWith("/__fonts/")) { const f = fontFilePath(pth.slice(9)); if (!f) return void res.writeHead(404).end(); res.writeHead(200, { "Content-Type": "font/ttf" }); return void res.end(fs.readFileSync(f)); }
    try { const r = await renderPage({ spec, base: "/p", files, cart: [] }, pth, u.searchParams); res.writeHead(r.status, { "Content-Type": "text/html; charset=utf-8" }); res.end(r.html); } catch (e) { res.writeHead(500).end(String((e as Error).message)); }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as { port: number }).port;
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const out: { appareil: string; assetId: string | null; debordement: boolean; horsEcran: string[]; manquantes: number; panier?: boolean; produitsAbsents?: string[]; photosRecadrees?: { photo: string; garde: number }[] }[] = [];
  try {
    for (const [appareil, vp] of [["telephone", { width: 390, height: 844 }], ["tablette", { width: 820, height: 1180 }], ["ordinateur", { width: 1440, height: 900 }]] as const) {
      const phone = appareil === "telephone";
      const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone });
      await page.goto(`http://127.0.0.1:${port}/p/`, { waitUntil: "networkidle", timeout: 60_000 }).catch(() => undefined);
      await page.addStyleTag({ content: "*{animation:none!important;transition:none!important}" });
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } window.scrollTo(0, 0); });
      const m = await page.evaluate(({ attendus, sansPhoto }) => {
        const W = window.innerWidth, hors: string[] = [];
        for (const el of document.querySelectorAll("a,button,[role=button]")) { const b = el.getBoundingClientRect(); const cs = getComputedStyle(el); if (!b.width || !b.height || cs.visibility === "hidden") continue; if (b.left < -1 || b.right > W + 1) hors.push((el.textContent ?? "").trim().slice(0, 40)); }
        // Bouton ou lien visible sans aucun texte ni nom (essai réel : un bouton vide après une correction du juge).
        const vides = [...document.querySelectorAll("a,button")].filter((el) => { const b = el.getBoundingClientRect(); const cs = getComputedStyle(el); return b.width > 20 && b.height > 16 && cs.visibility !== "hidden" && !(el.textContent ?? "").trim() && !el.getAttribute("aria-label") && !el.querySelector("img,svg"); }).length;
        const panier = !!document.querySelector('header a[href*="/cart"], [class*=header] a[href*="/cart"]');
        // Aucune fonction nommée ici : ce code part dans le navigateur, où l'aide « __name » de tsx n'existe pas (essai réel
        // du 20 novembre 2026 : le contrôle d'affichage a planté sur « __name is not defined »).
        const texte = document.body.innerText, plat = texte.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ");
        const tenantsPlace = Math.max(0, (texte.match(/Ta photo ici/g) ?? []).length - sansPhoto);
        const absents = attendus.filter((t) => !plat.includes(t.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ")));
        // Photos très recadrées (essai réel : le cadre en bandeau d'une photo verticale ne montrait que le bas du sachet) :
        // part de la photo gardée à l'écran, sous les deux tiers = défaut. Calcul en ligne (aucune fonction nommée).
        const recadrees = [...document.images].filter((i) => getComputedStyle(i).objectFit === "cover" && i.naturalWidth > 0 && i.clientWidth > 120 && i.clientHeight > 80).map((i) => ({ photo: (i.currentSrc || i.src).split("/").pop()!.split("?")[0], garde: Math.round(100 * Math.min((i.naturalWidth / i.naturalHeight) / (i.clientWidth / i.clientHeight), (i.clientWidth / i.clientHeight) / (i.naturalWidth / i.naturalHeight))) })).filter((x) => x.garde < 67);
        return { panier, absents, recadrees, debordement: document.documentElement.scrollWidth > W + 1, hors: hors.slice(0, 6), manquantes: [...document.images].filter((i) => !i.complete || !i.naturalWidth).length + tenantsPlace + (texte.match(/\[À compléter/g) ?? []).length + vides };
      }, { attendus, sansPhoto });
      const shot = await page.screenshot({ fullPage: true, type: "jpeg", quality: 72 });
      await page.close();
      const asset = await saveAsset({ projectId: p.id, userId: p.userId, data: Buffer.from(shot), name: `accueil-code-${appareil}.jpg`, mime: "image/jpeg", role: "dessin-capture", origin: "generated", meta: { dessin: { jobId, appareil } } });
      out.push({ appareil, assetId: asset.id, debordement: m.debordement, horsEcran: m.hors, manquantes: m.manquantes, panier: m.panier, produitsAbsents: m.absents, photosRecadrees: m.recadrees });
    }
  } finally { await browser.close(); server.close(); }
  return out;
}

/** Ce que SINA montre au client : les dessins et les captures du code, avec leurs liens. */
export function resultatDessin(projectId: string, jobId?: string) {
  const row = jobId
    ? one<{ result: string | null }>("SELECT result FROM jobs WHERE id = ? AND project_id = ? AND type = ?", jobId, projectId, SINA_DESSIN_JOB)
    : one<{ result: string | null }>("SELECT result FROM jobs WHERE project_id = ? AND type = ? AND status = 'done' ORDER BY created_at DESC LIMIT 1", projectId, SINA_DESSIN_JOB);
  if (!row?.result) return null;
  const d = JSON.parse(row.result) as { etape?: "dessins"; plan: { idee: string; sections: string[] }; juge: { corrections: number; avis: string }; dessins: string[]; relecture?: { nom: string; refait: boolean; defauts: string[] }[] };
  // Premier temps : seulement les dessins, en grand, avec des mots simples (jamais « maquette »).
  if (d.etape === "dessins") {
    const lien = (id: string | null) => (id ? assetUrl({ id }) : null);
    // Les trois morceaux de l'ordinateur, puis le premier écran du téléphone (depuis le 30 novembre 2026) ; une tâche plus
    // ancienne : ses écrans dans l'ordre (six au plus), ou ses deux dessins du téléphone.
    const ecrans = Math.max(0, d.dessins.length - 3);
    const tel = (k: number) => (ecrans === 1 ? L("Téléphone : le premier écran (le reste du téléphone est vérifié sur le vrai site)", "Phone: the first screen (the rest of the phone is checked on the real site)") : L(`Téléphone : écran ${k + 1} sur ${ecrans}`, `Phone: screen ${k + 1} of ${ecrans}`));
    const noms = [L("Ordinateur : le haut de la page", "Desktop: top of the page"), L("Ordinateur : le milieu de la page", "Desktop: middle of the page"), L("Ordinateur : le bas de la page", "Desktop: bottom of the page"), ...Array.from({ length: ecrans }, (_x, k) => tel(k))];
    // Un dessin refusé deux fois à la relecture est montré avec son défaut, dit honnêtement (29 novembre 2026).
    const restes = (d.relecture ?? []).filter((x) => x.defauts.length);
    const defautDe = (i: number) => d.relecture?.[i]?.defauts ?? [];
    return { etape: "dessins" as const, plan: d.plan, juge: d.juge, dessins: d.dessins, restes, ecransDuTelephone: ecrans, images: d.dessins.map((id, i) => ({ href: lien(id), label: `${noms[i] ?? L("Dessin de ton accueil", "Home page drawing")}${defautDe(i).length ? L(` — encore à reprendre : ${defautDe(i).join(" ; ")}`, ` — still to fix: ${defautDe(i).join("; ")}`) : ""}`, appareil: (i < 3 ? "ordinateur" : "telephone") as "ordinateur" | "telephone" })).filter((x) => x.href) };
  }
  const r = JSON.parse(row.result) as { imagesDEssai?: { titre: string; id: string | null; gardee: boolean; refait: boolean; defauts: string[] }[]; photosRefusees?: { section: number; produit: string | null; defaut?: string; assetId: string | null; essai?: boolean }[]; plan: { idee: string; sections: string[] }; juge: { corrections: number; avis: string }; dessins: string[]; controle: { erreurs: number; avertissements: number; exemples: string[]; captures: { appareil: string; assetId: string | null; debordement: boolean; horsEcran: string[]; manquantes: number; panier?: boolean; produitsAbsents?: string[]; photosRecadrees?: { photo: string; garde: number }[] }[]; /** Les défauts du logo du site codé (absent des anciennes tâches). */ logo?: string[] }; notes: string; photosCreees: number };
  const lien = (id: string | null) => (id ? assetUrl({ id }) : null);
  // Les images d'essai des produits : vues seulement au studio d'essai, avec son réglage (jamais sur un vrai projet, même
  // si une tâche d'essai les a gardées dans son résultat).
  const essais = produitsDessinesALEssai() ? r.imagesDEssai ?? [] : [];
  const { imagesDEssai: _cachees, ...vues } = r;
  return { ...vues, ...(essais.length ? { imagesDEssai: essais } : {}), etape: "code" as const, images: [
    ...r.dessins.map((id, i) => ({ href: lien(id), label: i < 3 ? L(`Dessin, ordinateur (${i + 1}/3)`, `Drawing, desktop (${i + 1}/3)`) : r.dessins.length === 4 ? L("Dessin, téléphone, le premier écran", "Drawing, phone, the first screen") : L(`Dessin, téléphone, écran ${i - 2}/${r.dessins.length - 3}`, `Drawing, phone, screen ${i - 2}/${r.dessins.length - 3}`) })),
    ...r.controle.captures.map((c) => ({ href: lien(c.assetId), label: L(`Le code affiché sur ${c.appareil}`, `The code on ${c.appareil}`) })),
    // Les photos refusées au contrôle de fidélité se montrent aussi (règle du propriétaire : montrer les images refusées).
    ...(r.photosRefusees ?? []).map((x) => ({ href: lien(x.assetId), label: L(`Photo refusée (section ${x.section}${x.produit ? `, « ${x.produit} »` : ""}) : ${x.defaut ?? ""} — ${x.essai ? "son image d'essai" : "sa vraie photo"} est posée à la place`, "Rejected photo") })),
    // Une image d'essai refusée deux fois se montre aussi, dite refusée (le cadre « Ta photo ici » est resté sur le site).
    ...essais.map((x) => ({ href: lien(x.id), label: x.gardee ? L(`Image d'essai de « ${x.titre} » (créée d'après sa fiche, ce n'est pas une vraie photo)`, `Trial image of "${x.titre}" (not a real photo)`) : L(`Image d'essai de « ${x.titre} » refusée : ${x.defauts.join(" ; ")} — le cadre « Ta photo ici » est resté`, `Rejected trial image of "${x.titre}"`) })),
  ].filter((x) => x.href) };
}
