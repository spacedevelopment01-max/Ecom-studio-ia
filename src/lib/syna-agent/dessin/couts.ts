/**
 * LES PRIX DU SITE DESSINÉ, en coulisses (le client ne voit qu'un pourcentage de son budget d'IA). Chaque temps a sa carte : les
 * dessins de son accueil, les dessins de ses autres pages, le vrai site, un changement sur ses dessins. Les mesures viennent des essais
 * réels, sinon c'est dit.
 */
import { currentAstraRoute } from "../../ai/astra";
import { auChangeEnVigueur } from "../../ai/config";
import { L } from "../../i18n-server";
import { imageReferencePrompt, photoRequestMaxMicro, PUBLICATION_PROMPT_MAX_BYTES } from "../../ai/media-providers";
import { getSetting } from "../../settings";
import type { CostEstimate } from "../types";
import { mockupImageRoute } from "../mockup-code/tools";
import { avecLesReprises, TAUX_DES_REPRISES } from "../reprises-comptees";
import { FICHES_ECRITES, PHOTOS_PAR_FICHE } from "./code";
import { ECRANS_DESSINES } from "./methode";
import type { PageADessiner } from "./pages";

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
/**
 * LA PLACE RÉSERVÉE SUIT LA TAILLE DU TRAVAIL (23 décembre 2026, vu à l'écran : une seule partie à ajouter s'arrêtait au milieu pour redemander
 * un accord). Un appel met de côté son maximum avant de partir ; réservé comme un accueil entier, le code d'une petite partie dépassait à lui
 * seul le double de ce qui était annoncé. Un accueil de neuf parties a demandé environ 22 000 jetons, réflexion comprise : la place reste au
 * moins deux fois celle qu'il faut.
 */
export const jetonsDuCode = (parties: number): number => Math.min(CODE_OUTPUT_TOKENS, 14_000 + 6_000 * Math.max(1, parties));
/** Les fiches de produits et leur relecture : une seule fiche ne réserve pas la place de quatre. */
export const jetonsDesFiches = (n: number): { ecrire: number; juger: number } => ({ ecrire: Math.min(20_000, 6_000 + 3_500 * Math.max(1, n)), juger: Math.min(14_000, 5_000 + 2_250 * Math.max(1, n)) });
/** Mesures de l'essai du 19 novembre 2026 (micro-euros), avec leur plafond. */
export const DESSIN_COUTS = {
  // Probable : le dernier essai réel de Havane (havane-3, 29 novembre 2026 au soir : plan 0,1816 €). Les deux essais
  // d'avant : 0,1648 € et 0,2268 €.
  plan: { probable: 182_000, max: 400_000 },
  // Le juge des faits, au niveau de réflexion élevé depuis le 23 décembre 2026 comme tous les autres juges du Studio (un fait inventé est ce
  // qu'il y a de pire sur le site d'un client). Calculé ; les 0,0583 € mesurés l'étaient au niveau faible.
  juge: { probable: 115_000, max: 450_000 },
  /**
   * UNE PHOTO DU SITE (1536 × 1024, son dessin et parfois son produit joints) : le même modèle, la même finesse et le même nombre de pixels
   * qu'un dessin de l'ordinateur, mesuré de 0,0443 à 0,0594 € aux essais réels du 29 novembre 2026. Elle était comptée 0,115 € jusqu'au
   * 23 décembre 2026, plus de deux fois son prix. Le plafond suit la vraie réserve (`imageMaxMicro`).
   */
  image: { probable: 52_000, max: 200_000 },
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
  // CE QUI SUIT N'A PAS ENCORE ÉTÉ MESURÉ (23 décembre 2026, les autres pages et le vrai site) : calculé sur les prix du catalogue et la
  // longueur des demandes et des réponses attendues ; à remplacer par les mesures du premier essai réel.
  planPages: { probable: 320_000, max: 1_100_000 },
  /** Une page ou une partie de plus, pensée avec tout son site sous les yeux. */
  planAjout: { probable: 170_000, max: 600_000 },
  jugePages: { probable: 170_000, max: 650_000 },
  /** Le code d'une autre page que l'accueil (son style commun est déjà écrit). */
  codePage: { probable: 140_000, max: 650_000 },
  /** Les mots des pièces qui fonctionnent, tout le site en un appel. */
  mots: { probable: 55_000, max: 350_000 },
  /** Les fiches des autres produits, tous en un appel (quatre fiches). */
  fiches: { probable: 130_000, max: 450_000 },
  /** Ces fiches relues par le juge des faits (23 décembre 2026) : une fiche ne dit que ce qui est vrai de SON produit. */
  jugeFiches: { probable: 115_000, max: 450_000 },
  /** Une photo du site relue seule, à côté de la vraie photo du produit qu'elle met en scène : le même relecteur et la même taille que pour un dessin. */
  relecturePhoto: { probable: 28_000, max: 420_000 },
  /** Les photos du site regardées ensemble, sur une planche. */
  planchePhotos: { probable: 45_000, max: 420_000 },
  /** Une page affichée, regardée à côté de ses dessins. */
  regard: { probable: 85_000, max: 420_000 },
  /** Les parties à reprendre d'une page, en un appel. */
  corriger: { probable: 120_000, max: 650_000 },
  /** Une demande de changement comprise et traduite dans le plan. */
  retouche: { probable: 80_000, max: 450_000 },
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
export function plafondDuDessin(prompt: string, roles: readonly string[], aspect: "2:3" | "9:16" | "3:2" = "2:3"): number {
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
 * `appels.json`) : le plan 0,2268 €, un dessin 0,0594 €, une relecture 0,0438 €. Le juge, lui, est calculé : 0,0604 € au
 * plus cher au niveau faible, il réfléchit au niveau élevé depuis le 23 décembre 2026. Ils servent au pire cas du plafond
 * de la tâche (chaque dessin refait et relu deux fois, chaque appel à son plus cher).
 */
export const PIRES_COUTS_MESURES = { plan: 226_839, juge: 150_000, dessin: 59_445, relecture: 43_816 } as const;
/** Les mêmes, au change en vigueur. */
export function piresCouts(): Record<keyof typeof PIRES_COUTS_MESURES, number> {
  return Object.fromEntries(Object.entries(PIRES_COUTS_MESURES).map(([k, v]) => [k, Math.round(auChangeEnVigueur(v))])) as Record<keyof typeof PIRES_COUTS_MESURES, number>;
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

/** La part des dessins refaits sur une page (non mesurée : une sur quatre), et celle des pages reprises après le regard. */
export const PART_DES_PAGES_REPRISES = 0.5;
/** Photos du site refaites après leur relecture : 7 refusées sur 25 à l'essai réel du 17 novembre 2026 (le relecteur d'alors ; à mesurer avec celui-ci). */
export const PART_DES_PHOTOS_REFAITES = 7 / 25;
/** Photos regardées ensemble sur une planche. */
export const PHOTOS_PAR_PLANCHE = 9;
const dessinsDes = (pages: readonly Pick<PageADessiner, "dessins">[]) => pages.reduce((n, p) => n + p.dessins, 0);

/**
 * LE DEUXIÈME TEMPS : toutes les autres pages pensées d'un coup, relues par le juge, dessinées et relues. Probable : un dessin sur quatre
 * refait. Maximum : chaque dessin refait et relu deux fois, chaque appel de texte à sa réserve entière.
 */
export function pagesQuote(pages: readonly Pick<PageADessiner, "dessins">[]): CostEstimate {
  const p = coutsProbables(), c = DESSIN_COUTS, n = dessinsDes(pages), un = p.dessin + p.relecture;
  const probable = p.planPages + p.jugePages + Math.round(n * un * (1 + TAUX_DES_REPRISES.imageDEssai.taux));
  const w = piresCouts(), pire = c.planPages.max + c.jugePages.max + 2 * n * (w.dessin + w.relecture) + c.relecture.max;
  return { probableMicro: probable, maxMicro: Math.max(pire, Math.round(MULTIPLE_DU_PLAFOND_DES_DESSINS * probable)), studioMaxMicro: 0, studioProbableMicro: 0, label: L("les dessins de toutes les autres pages de ton site : je pense chaque page, je fais relire chaque fait, puis je les dessine dans l'allure de ton accueil", "the drawings of every other page of your site, in the style of your home page") };
}

/** Ce que le vrai site demande : ses pages à coder, ses photos à créer, les fiches des autres produits. */
export type TailleDuSite = { pages: number; photos: number; autresProduits: number; imagesDEssai?: number };
/** LE TROISIÈME TEMPS : les photos, le code de chaque page, les contrôles et une reprise de ce qui n'est pas juste. */
export function siteCodeQuote(t: TailleDuSite): CostEstimate {
  const p = coutsProbables(), c = DESSIN_COUTS, fiches = Math.min(FICHES_ECRITES, t.autresProduits), photos = t.photos + fiches * PHOTOS_PAR_FICHE, une = p.image + p.relecturePhoto, planches = Math.ceil(t.photos / PHOTOS_PAR_PLANCHE), e = imagesDEssaiQuote(t.imagesDEssai ?? 0);
  const probable = Math.round(photos * une * (1 + PART_DES_PHOTOS_REFAITES) + planches * p.planchePhotos + p.code + t.pages * p.codePage + p.mots + (fiches ? p.fiches + p.jugeFiches : 0) + (t.pages + 1) * (p.regard + PART_DES_PAGES_REPRISES * p.corriger));
  // Au pire : chaque photo refaite et relue une fois, un peu plus chères que prévu, chaque page reprise, et de quoi laisser partir le dernier appel (sa réserve entière).
  const pire = Math.round(2.4 * photos * une + 1.5 * planches * p.planchePhotos + 1.8 * p.code + t.pages * 1.8 * p.codePage + 2 * p.mots + (fiches ? 2 * p.fiches + 1.5 * p.jugeFiches : 0) + (t.pages + 1) * (1.5 * p.regard + 1.5 * p.corriger)) + Math.max(c.code.max, imageMaxMicro());
  return { probableMicro: probable + e.probableMicro, maxMicro: pire + e.maxMicro, studioMaxMicro: 0, studioProbableMicro: 0, label: L("ton vrai site, fait d'après tes dessins : les photos, le code de chaque page, puis la vérification sur téléphone, tablette et ordinateur", "your real site, built from your drawings: photos, code for every page, then checks on phone, tablet and desktop") };
}
/** LA FICHE DE PRODUITS AJOUTÉS DEPUIS, écrite dans la mise en page de celle qu'il a validée : leurs mots, relus par le juge des faits, et une photo chacun quand la mise en page en demande une. */
export function fichesQuote(produits: number, photos: number): CostEstimate {
  const n = Math.max(1, Math.min(FICHES_ECRITES, produits)), p = coutsProbables(), c = DESSIN_COUTS, une = p.image + p.relecturePhoto, k = Math.max(0, photos);
  const probable = Math.round(p.fiches * (0.5 + 0.5 * (n / FICHES_ECRITES)) + p.jugeFiches * (0.5 + 0.5 * (n / FICHES_ECRITES)) + k * une * (1 + PART_DES_PHOTOS_REFAITES));
  const pire = Math.round(2.4 * k * une) + c.fiches.max + c.jugeFiches.max + (k ? imageMaxMicro() : 0);
  return { probableMicro: probable, maxMicro: Math.max(pire, Math.round(MULTIPLE_DU_PLAFOND_DES_DESSINS * probable)), studioMaxMicro: 0, studioProbableMicro: 0, label: n > 1 ? L("les fiches de tes produits, écrites dans la mise en page de celle que tu as validée", "your products' pages, written in the layout you approved") : L("la fiche de ton produit, écrite dans la mise en page de celle que tu as validée", "your product's page, written in the layout you approved") };
}
/** REGARDER SEULEMENT le vrai site déjà posé, page par page (rien n'est recréé). */
export function regardQuote(pages: number): CostEstimate {
  const n = Math.max(1, pages), p = coutsProbables();
  return { probableMicro: Math.round(n * p.regard), maxMicro: Math.round(n * p.regard * 1.6) + DESSIN_COUTS.regard.max, studioMaxMicro: 0, studioProbableMicro: 0, label: L("la vérification de ton site, page par page, tel qu'il est aujourd'hui : rien n'est recréé", "checking your site, page by page, as it is today: nothing is rebuilt") };
}
/** UNE PAGE OU UNE PARTIE DE PLUS, DESSINÉE : pensée, relue par le juge, dessinée (deux dessins pour une page, un seul pour une partie). */
export function ajoutQuote(genre: "page" | "partie"): CostEstimate {
  const p = coutsProbables(), c = DESSIN_COUTS, w = piresCouts(), n = genre === "page" ? 2 : 1, un = p.dessin + p.relecture;
  const probable = Math.round(p.planAjout + p.juge + n * un * (1 + TAUX_DES_REPRISES.imageDEssai.taux));
  return { probableMicro: probable, maxMicro: Math.max(c.planAjout.max + c.juge.max + 2 * n * (w.dessin + w.relecture) + c.relecture.max, Math.round(MULTIPLE_DU_PLAFOND_DES_DESSINS * probable)), studioMaxMicro: 0, studioProbableMicro: 0,
    label: genre === "page" ? L("ta nouvelle page, dessinée dans l'allure de ton site après relecture de chaque fait", "your new page, drawn in the style of your site") : L("ta nouvelle partie, dessinée dans l'allure de ton site après relecture de chaque fait", "your new section, drawn in the style of your site") };
}
/** ELLE SEULE CONSTRUITE d'après son dessin : ses photos, son code, le contrôle et une reprise. Le reste de son site ne se refait pas. */
export function ajoutSiteQuote(photos: number, genre: "page" | "partie"): CostEstimate {
  const p = coutsProbables(), c = DESSIN_COUTS, une = p.image + p.relecturePhoto, planche = photos > 1 ? p.planchePhotos : 0;
  const probable = Math.round(photos * une * (1 + PART_DES_PHOTOS_REFAITES) + planche + p.codePage + p.regard + PART_DES_PAGES_REPRISES * p.corriger);
  const pire = Math.round(2.4 * photos * une + 1.5 * planche + 1.8 * p.codePage + 1.5 * p.regard + 1.5 * p.corriger) + Math.max(c.codePage.max, imageMaxMicro());
  return { probableMicro: probable, maxMicro: Math.max(pire, Math.round(MULTIPLE_DU_PLAFOND_DES_DESSINS * probable)), studioMaxMicro: 0, studioProbableMicro: 0,
    label: genre === "page" ? L("ta nouvelle page, construite d'après son dessin et posée dans ton site : ses photos, son code, puis la vérification sur téléphone, tablette et ordinateur", "your new page, built from its drawing and added to your site") : L("ta nouvelle partie, construite d'après son dessin et posée dans ta page : sa photo, son code, puis la vérification sur téléphone, tablette et ordinateur", "your new section, built from its drawing and added to your page") };
}
/** UN CHANGEMENT SUR SES DESSINS : le comprendre, corriger le plan, refaire les dessins concernés (un ou deux d'ordinaire). */
export function retoucheQuote(dessins: number): CostEstimate {
  const p = coutsProbables(), c = DESSIN_COUTS, w = piresCouts(), n = Math.max(1, dessins), un = p.dessin + p.relecture, usuel = Math.min(n, 2);
  return { probableMicro: Math.round(p.retouche + p.juge + usuel * un * (1 + TAUX_DES_REPRISES.imageDEssai.taux)), maxMicro: c.retouche.max + c.juge.max + 2 * n * (w.dessin + w.relecture) + c.relecture.max, studioMaxMicro: 0, studioProbableMicro: 0, label: L("ton changement sur les dessins : je refais seulement ceux qu'il touche", "your change to the drawings: only the ones it affects are redrawn") };
}
