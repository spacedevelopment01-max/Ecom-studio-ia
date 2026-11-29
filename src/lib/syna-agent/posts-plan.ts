/**
 * Étape 9 du parcours SINA : le PLAN des 3 groupes de publications (carte des spécialistes, lot 5, 13 novembre 2026).
 * Les images coûtent : le plan est écrit, contrôlé, jugé et montré au client AVANT qu'une seule image soit créée.
 *
 *  1) La STRATÈGE DES CONTENUS écrit trois groupes « sans aucune ressemblance » (charte de qualité § 7) : sujet utile,
 *     titre en deux temps, trois points au plus, appel à l'action, texte, hashtags, et la photo à créer.
 *  2) Le Studio contrôle sans IA : angle choisi par le client, produit du catalogue, 0 à 3 mots-dièse sans générique
 *     vide, aucune légende ni pastille qui finit sur un ordre au lecteur (décision du 22 novembre 2026, `fin-de-legende.ts`),
 *     trois sujets différents, aucune promesse non confirmée. Ce qui reste fautif après la reprise est corrigé par le code
 *     (ordre retiré, mots-dièse ramenés à 3), sans nouvel appel.
 * La stratège et le juge lisent leurs cahiers de métier et les modèles de publication du secteur du client
 * (posts-knowledge.ts, 14 novembre 2026). Les images sont créées par le modèle d'images d'OpenAI, obligatoire
 * (usage « social_image », src/lib/ai/media-routing.ts).
 *  3) Un JUGE séparé lit le plan entier (celui qui écrit n'est jamais celui qui juge) et dit « garde » ou « reprendre ».
 *  4) Les groupes refusés (par le juge ou par les contrôles) sont réécrits UNE fois, puis relus par le juge.
 *     Un groupe encore refusé est montré avec le doute de SA DERNIÈRE lecture : rien n'est montré sans avoir été relu.
 *     La réserve de la seconde lecture est comptée dès le départ (29 novembre 2026) ; si elle ne part vraiment pas, le
 *     plan est dit « non relu » (nonRelu), jamais montré comme prêt, et il se relit ensuite sans être réécrit (relire).
 *  5) Un groupe dont la photo montre un produit du client le désigne (product) : la création de l'image reçoit sa vraie
 *     photo ; sans photo, « Ta photo ici » tient sa place, le produit n'est jamais dessiné.
 * La création des visuels (posts.create) passe ensuite par le moteur de publications du Studio (modèle d'images et
 * relecture en image) ; le concept de chaque image est celui du plan (22 novembre 2026), pas réécrit par un rédacteur.
 */
import { z } from "zod";
import { L } from "../i18n-server";
import { UserFacingError, type JobContext } from "../jobs";
import { loadProject, type Project } from "../projects";
import { llmJson, plafondDuPremierAppel, type LlmCall } from "../ai/llm";
import { lintClaims } from "../ai/tasks";
import { extraDesFaits, faitsDuFil, nomsDonnes, plat } from "./faits-a-montrer";
import { accrocheSansOrdre, limitesDuProjet } from "./angles-v2/communication";
import { DepassementDeLAnnonce, arreteeParLAnnonce, depensesDeLaTache, withTrace } from "../ai/trace";
import { arreteeParLEssai } from "../ai/plafond-essai";
import { getAsset } from "../library";
import { listProducts } from "../products/catalog";
import { peopleAllowed } from "../people-policy";
import { journeyOf, setStep, updateJourney, type Journey } from "./journey";
import { brandBrief, boardLook } from "./custom-theme/brand";
import { CONSIGNE_FIN_DE_LEGENDE, MOTS_DIESE_MAX, bornerMotsDiese, estUnOrdre, ordreEnFin, sansOrdreEnFin } from "../social-v2/fin-de-legende";
import { postsEducated, postsKnowledgeCapMicro, postsKnowledgeReady, postsKnowledgeTypicalMicro, publicationModelsFor } from "./posts-knowledge";

export const POSTS_PLAN_JOB = "syna.posts.plan";
/** Plafonds par appel (stratège, juge, reprise, seconde lecture) et coût habituel du plan entier, hors savoir de métier. */
export const POSTS_PLAN_CAP_MICRO = 300_000;
export const POSTS_JUDGE_CAP_MICRO = 150_000;
export const POSTS_PLAN_MAX_MICRO = POSTS_PLAN_CAP_MICRO * 2 + POSTS_JUDGE_CAP_MICRO * 2;
export const POSTS_PLAN_TYPICAL_MICRO = 220_000;
/** Plafond d'UN appel, lecture de ses cahiers et des modèles du secteur comprise. */
export const postsPlanCallCapMicro = () => POSTS_PLAN_CAP_MICRO + postsKnowledgeCapMicro("stratege", "strategy");
export const postsJudgeCallCapMicro = () => POSTS_JUDGE_CAP_MICRO + postsKnowledgeCapMicro("juge", "quality_control");
/** Plafond du plan entier (stratège, juge, reprise, seconde lecture), savoir de métier compris : c'est le devis montré. */
export const postsPlanMaxMicro = () => postsPlanCallCapMicro() * 2 + postsJudgeCallCapMicro() * 2;
/** Coût habituel du plan entier : une écriture et une lecture, cahiers et modèles compris. */
export const postsPlanTypicalMicro = () => POSTS_PLAN_TYPICAL_MICRO + postsKnowledgeTypicalMicro("stratege", "strategy") + postsKnowledgeTypicalMicro("juge", "quality_control");

/**
 * La relecture seule d'un plan montré « non relu » (29 novembre 2026) : une lecture du juge. Probable : la lecture du plan
 * de Havane sans écriture en mémoire (0,0573 €, calculée sur ses jetons réels) ; plafond : deux lectures au plafond fixe.
 */
export const POSTS_RELECTURE_TYPICAL_MICRO = 60_000;
export const postsRelectureTypicalMicro = () => POSTS_RELECTURE_TYPICAL_MICRO;
export const postsRelectureMaxMicro = () => postsJudgeCallCapMicro() * 2;

/** Sujets de la charte § 7 : produit, conseil, coulisses, usage, erreurs à éviter, question à la communauté. */
export const POST_SUBJECTS = ["produit", "conseil", "coulisses", "usage", "erreurs", "question"] as const;
export const POST_SUBJECT_LABEL: Record<(typeof POST_SUBJECTS)[number], string> = { produit: "Le produit", conseil: "Un conseil", coulisses: "Les coulisses", usage: "L'usage", erreurs: "Les erreurs à éviter", question: "Une question à la communauté" };

/** Concept de l'image d'un groupe : mêmes champs que celui du rédacteur des publications (social-v2/ai-post.ts). */
export const PostConceptSchema = z.object({
  idea: z.string().min(12).max(400),
  composition: z.string().min(12).max(400),
  framing: z.string().min(8).max(200),
  setting: z.string().min(8).max(300),
  light: z.string().min(8).max(200),
  materials: z.string().min(8).max(200),
  typography: z.string().min(8).max(200),
  effects: z.string().max(200).default(""),
  rationale: z.string().min(20).max(300),
  diversity: z.string().min(20).max(300),
  ctaStyle: z.enum(["none", "link", "button"]),
});

export const PostGroupSchema = z.object({
  angleId: z.string().min(1).max(40),
  subject: z.enum(POST_SUBJECTS),
  /** Titre de l'image, en deux temps : « Sujet : promesse ». */
  title: z.string().min(6).max(70),
  /** Trois points au plus, courts et concrets (écrits dans l'image). */
  points: z.array(z.string().min(3).max(80)).max(3).default([]),
  /** Appel en pastille, sans ordre au lecteur (« À garder pour samedi », « Et toi, sucré ou nature ? »). */
  cta: z.string().min(3).max(40),
  /** Texte de la publication (sous l'image). */
  caption: z.string().min(60).max(900),
  /** De 0 à 3 mots-dièse (décision du 22 novembre 2026) : une liste vide est permise. */
  hashtags: z.array(z.string().min(2).max(40)).max(20).default([]),
  /** La photo d'ambiance à créer : UNE scène décrite, sans texte dedans. */
  visual: z.string().min(60).max(700),
  /** Ce qui rend ce groupe différent des deux autres : cadrage, palette dominante, type de visuel. */
  look: z.string().min(10).max(200),
  /**
   * Le produit du client que la photo montre, désigné par son nom exact dans la liste de ses produits (ou l'identifiant du
   * catalogue), sinon null. Obligatoire dès que la photo le montre (29 novembre 2026) : c'est par lui que la création de
   * l'image reçoit la vraie photo du client ; sans photo, sa place est tenue (« Ta photo ici »), jamais dessinée.
   */
  product: z.string().max(120).nullable().default(null),
  /**
   * Le concept de l'image, écrit par la stratège avec le reste et relu par le juge (audit du 22 novembre 2026) : il sert
   * tel quel à la création de l'image, sans nouvel appel de rédaction, et le titre accepté par le client est celui de
   * l'image. Absent (plan d'avant) : le rédacteur des publications l'écrit comme avant.
   */
  concept: PostConceptSchema.optional(),
});
export type PostGroup = z.infer<typeof PostGroupSchema>;
export const PostsPlanSchema = z.object({ groups: z.array(PostGroupSchema).length(3) });
export const PostsFixSchema = z.object({ groups: z.array(z.object({ index: z.number().int().min(0).max(2), group: PostGroupSchema })).min(1).max(3) });
export const PostsJudgeSchema = z.object({
  groups: z.array(z.object({ index: z.number().int().min(0).max(2), verdict: z.enum(["garde", "reprendre"]), why: z.string().min(4).max(320), fixes: z.array(z.string().min(8).max(320)).max(4).default([]) })).min(1).max(6),
  overall: z.string().max(500).default(""),
});

/** Ce que le parcours garde du plan : les trois groupes, le doute éventuel sur chacun, l'avis d'ensemble. */
export type SinaPosts = {
  round: number;
  /** doubt : le doute de la DERNIÈRE lecture de ce groupe, jamais celui d'une lecture faite avant sa réécriture. */
  groups: (PostGroup & { doubt?: string })[];
  judged: "juges" | "non_juges";
  /**
   * Les groupes (index) que personne n'a lus dans leur état actuel (29 novembre 2026 : la reprise de Havane, jamais relue,
   * montrée comme prête). Non vide : le plan n'est pas montré comme fini, il est dit « non relu ».
   */
  nonRelu?: number[];
  overall: string;
  notes: string[];
  at: number;
  /** Publications créées à partir du plan (posts.create) : lignes du moteur de publications et tâche de production. */
  created?: { postIds: string[]; jobId: string; networks: string[]; at: number };
};

const RULES = `Règles des publications (charte de qualité du Studio) :
- TROIS groupes sans aucune ressemblance : sujet, composition, cadrage, couleur dominante et type de visuel différents ; le client doit y voir trois publications possibles très différentes, jamais trois variantes d'une même scène ni trois images de la même couleur.
- Un sujet UTILE par publication, jamais une simple publicité : un conseil, des erreurs à éviter, comment choisir, les coulisses, un usage, une question à la communauté. Trois sujets différents parmi : ${POST_SUBJECTS.join(", ")}.
- Titre accrocheur en deux temps, « Sujet : promesse » (« Bougie : 5 erreurs à éviter »), court.
- Trois points au plus, phrases courtes et concrètes. Un chiffre affiché est vrai et vient du client, jamais inventé.
- UN appel en pastille qui donne envie, JAMAIS un ordre au lecteur : une vraie question ou une invitation (« À garder pour samedi », « Et toi, plutôt sucré ou nature ? », « Le coffret t'attend à l'atelier »). Jamais « Enregistre », « Partage », « Commande », « Clique », « Découvre », ni un appât que les réseaux pénalisent (« like si », « tague un ami », « commente OUI », vote par réaction).
- Le texte fait RESSENTIR l'émotion de l'angle (une scène, un moment, une sensation), au tutoiement, sans aucun ordre donné au lecteur. La première phrase tient seule (125 caractères au plus : c'est tout ce qu'on voit avant de déplier).
- ${CONSIGNE_FIN_DE_LEGENDE}
- Mots-dièse : 0 à ${MOTS_DIESE_MAX}, précis pour CE sujet, CE métier et, pour un commerce local, sa ville ; aucun générique vide (#love, #instagood, #photooftheday…).
- La photo : une vraie scène de vie avec une lumière soignée et une partie calme où le titre se pose ; jamais un produit seul sur fond uni ; aucun texte, aucun logo dans la description ; aucune personne sauf si la fiche l'autorise. Elle est créée par le modèle d'images d'OpenAI : décris-la comme une photo (cadrage, surface, chaque objet à sa place, lumière), le vrai produit du client entier et inchangé.
- LE PRODUIT : une photo qui montre un produit du client (entier, en partie ou de loin) le désigne dans product, par son nom exact dans la liste de ses produits ; c'est sa VRAIE photo qui sert à créer l'image, jamais un produit dessiné ni inventé. Un produit marqué « sans photo » n'est jamais dessiné : sa place reste tenue par « Ta photo ici » jusqu'à ce que le client importe la sienne. Une photo sans produit du client (une matière, un outil, un geste, un lieu) : product = null.
- Une image créée ne prouve jamais rien : elle montre une ambiance, un geste, un outil, une matière ou le vrai produit mis en scène, jamais « notre chantier », « notre plat », « une cliente », un bien ou le lieu du client (pratique trompeuse, même avec une mention « IA »). Ce qui exige une vraie photo du client n'entre pas dans le plan.
- Aucun avis, chiffre, délai, garantie ni certification absent de la fiche du client.`;

export const POSTS_PLAN_SYSTEM = `Tu es la stratège des contenus d'un studio qui crée la marque et le site de petits commerçants. Tu écris le plan des TROIS premiers groupes de publications d'un client pour ses réseaux sociaux, en français. Chaque groupe est UNE publication (une image et son texte) qui sera déclinée dans le format de chaque réseau.

${RULES}

Pour chaque groupe : angleId = l'identifiant exact d'un des angles choisis par le client (l'angle principal au moins une fois ; un angle secondaire quand il en a) ; subject ; title ; points ; cta ; caption = le texte sous l'image (un vrai texte, 2 à 5 phrases, qui prolonge l'image sans la répéter) ; hashtags ; visual = UNE photo décrite en phrases complètes (type de photo et cadrage, lieu et surface, chaque objet à sa place, la partie calme pour le titre, la lumière) ; look = ce qui rend ce groupe différent des deux autres (cadrage, palette dominante, type de visuel) ; product = le nom exact d'un produit du catalogue si la photo le montre, sinon null ; concept = l'image finie pensée d'un bloc avec son titre, telle qu'elle sera créée (personne ne la réécrit ensuite) : idea (l'idée de l'image en une phrase), composition (où sont le sujet, le titre, les points et l'appel), framing (cadrage), setting (lieu et surface), light (lumière), materials (matières visibles), typography (allure des lettres, dans la typographie de la marque), effects (aucun effet si rien ne le justifie), rationale (pourquoi cette image sert ce sujet et cet angle), diversity (ce qui la distingue des deux autres), ctaStyle (none, link ou button ; une publication sans vente n'a pas de bouton).

Réponse : uniquement le JSON demandé.`;

export const POSTS_JUDGE_SYSTEM = `Tu es le juge des publications d'un studio qui crée la marque et le site de petits commerçants. Une stratège vient d'écrire le plan de trois groupes de publications. Aucune image n'est encore créée : c'est le moment de refuser ce qui ne vaut pas d'être payé. Tu ne réécris rien : pour CHAQUE groupe (index 0, 1, 2), tu dis « garde » ou « reprendre », et pour un groupe à reprendre tu dis précisément quoi changer.

${RULES}

Les épreuves :
1. LA RESSEMBLANCE. Deux groupes qui se ressemblent (même sujet, même scène, même cadrage, même palette, même tournure de titre) : le plus faible est à reprendre, dis vers quoi.
2. L'UTILITÉ. Le lecteur apprend-il ou ressent-il quelque chose, ou est-ce une publicité déguisée ?
3. L'ÉMOTION DE L'ANGLE. Le texte fait-il ressentir l'émotion de l'angle indiqué, avec des mots qu'un client dirait ?
4. LE TITRE ET LES POINTS. Titre en deux temps, court ; trois points au plus, concrets ; aucun chiffre qui ne vienne pas de la fiche.
5. LA PHOTO ET L'IMAGE. Une vraie scène, à sa place avec ce texte, qu'un bon photographe saurait faire ; pas un produit seul sur fond uni ; rien d'interdit. Le concept de l'image (« image ») sera créé tel quel, sans relecture d'un autre rédacteur : il tient avec le titre, la composition laisse une place calme au titre, et rien n'y est inventé.
6. LES FAITS. Rien d'inventé : ni avis, ni chiffre, ni délai, ni garantie, ni certification absents de la fiche.
7. LE PRODUIT. Une photo (« photo », « image ») qui montre un produit du client sans le désigner dans « produit » par son nom exact : à reprendre ; dis de le désigner, ou de faire une photo sans lui. La création de l'image ne reçoit sa vraie photo que par là ; sinon le produit serait dessiné, ce qui est interdit.

Sévère mais juste : un groupe qui passe les épreuves, tu le gardes. Aucune remarque de goût personnel.

Réponse : uniquement le JSON demandé : groups (un avis par groupe : index, verdict, why en une ou deux phrases, fixes = 1 à 4 corrections précises si « reprendre ») et overall (ton avis sur la série en deux phrases).`;

/**
 * La reprise des groupes refusés (audit du 22 novembre 2026) : elle garde la consigne de la stratège (POSTS_PLAN_SYSTEM)
 * et ses cahiers ; ce qui change (réécrire seulement les groupes refusés) passe dans la demande. Aucun appel du plan
 * n'écrit plus en mémoire (29 novembre 2026, `teteUnique`) : cette mémoire n'était jamais relue.
 */
export const POSTS_FIX_ASK = `REPRISE : des groupes de ton plan ont été refusés. Tu réécris SEULEMENT ceux-là, en suivant les corrections, et tu rends chacun en entier avec son index, concept compris. Tu ne touches pas aux groupes gardés : ils te sont donnés pour que tu ne leur ressembles pas. Réponse : uniquement le JSON demandé : groups = [{ index, group }] pour chaque groupe réécrit.`;

/** Hashtags génériques vides (charte § 7) : refusés sans IA. */
const EMPTY_TAGS = new Set(["love", "instagood", "photooftheday", "picoftheday", "follow", "followme", "like4like", "likeforlike", "instadaily", "happy", "beautiful", "cute", "fashion", "style", "amazing", "bestoftheday", "instalike", "life", "smile", "fun", "tbt", "nofilter", "viral", "fyp", "pourtoi", "foryou"]);
const tagKey = (t: string) => t.replace(/^#+/, "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Hashtags remis en forme (un « # », sans espace, sans doublon) : un nettoyage, jamais une réécriture. */
export function cleanHashtags(tags: string[]): string[] {
  const seen = new Set<string>();
  return tags.map((t) => `#${t.replace(/^#+/, "").replace(/\s+/g, "")}`).filter((t) => { const k = tagKey(t); if (!k || seen.has(k)) return false; seen.add(k); return true; });
}

/**
 * Ce qui reste fautif après la reprise, corrigé par le code (à la charge du Studio, sans nouvel appel) : un ordre en fin
 * de texte est retiré, les mots-dièse ramenés à 3, et une pastille qui reste un ordre n'est pas posée sur l'image.
 */
export function finDeLegende(g: PostGroup, notes: string[] = [], index = 0): PostGroup {
  const fin = sansOrdreEnFin(g.caption);
  if (fin.retire.length) notes.push(`groupe ${index + 1} : ordre retiré de la fin du texte (« ${fin.retire.join(" ")} »)`);
  const tags = cleanHashtags(g.hashtags), kept = bornerMotsDiese(tags);
  if (kept.length < tags.length) notes.push(`groupe ${index + 1} : mots-dièse ramenés à ${MOTS_DIESE_MAX}`);
  const ordre = estUnOrdre(g.cta);
  if (ordre) notes.push(`groupe ${index + 1} : l'appel « ${g.cta} » est un ordre, il n'est pas posé sur l'image`);
  return { ...g, caption: fin.retire.length && fin.caption.trim() ? fin.caption : g.caption, hashtags: kept, ...(ordre && g.concept ? { concept: { ...g.concept, ctaStyle: "none" as const } } : {}) };
}

/**
 * LES PRODUITS QUE LE PLAN PEUT DÉSIGNER (29 novembre 2026) : ceux du catalogue, avec leur photo quand il en a une, puis
 * ceux que le client a nommés (faits à montrer, « noms ») sans être encore au catalogue, donc sans photo. Règle du
 * propriétaire : une publication montre son VRAI produit, à partir de sa photo ; sans photo, « Ta photo ici » tient sa place.
 */
export type ProduitDuPlan = { id: string | null; nom: string; photo: string | null };
const photoUtilisable = (assetId: string | undefined): boolean => {
  if (!assetId) return false;
  const a = getAsset(assetId);
  return !!a && !a.deleted_at && a.status !== "rejected" && a.kind === "image";
};
export function produitsDuPlan(projectId: string, conversationId?: string | null): ProduitDuPlan[] {
  const cat = (() => { try { return listProducts(projectId); } catch { return []; } })().filter((x) => x.data.title.trim())
    .map((x) => ({ id: x.id, nom: x.data.title.trim(), photo: x.data.images.map((im) => im.assetId).find(photoUtilisable) ?? null }));
  const noms = conversationId ? (() => { try { return nomsDonnes(faitsDuFil(conversationId)); } catch { return []; } })() : [];
  return [...cat, ...noms.filter((n) => !cat.some((c) => plat(c.nom) === plat(n))).map((nom) => ({ id: null, nom, photo: null }))];
}
/** Le produit désigné par un groupe : son identifiant du catalogue, ou son nom exact (sans tenir compte des accents ni des majuscules). */
export function produitDesigne(produits: readonly ProduitDuPlan[], product: string | null | undefined): ProduitDuPlan | null {
  const v = product?.trim();
  return v ? produits.find((x) => x.id === v || plat(x.nom) === plat(v)) ?? null : null;
}

/** Le mot qui reconnaît un produit dans une description : le premier mot de 4 lettres au moins de son nom (« Sac cabas » : « cabas »). */
const MOTS_VIDES = new Set(["avec", "pour", "dans", "sans", "petit", "petite", "grand", "grande", "notre", "votre"]);
const motDuProduit = (nom: string): string | null => plat(nom).split(/[^\p{L}\p{N}]+/u).find((m) => m.length >= 4 && !MOTS_VIDES.has(m)) ?? null;
const echappe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/**
 * Les produits du client que la PHOTO d'un groupe montre (sa description et son concept), reconnus sans IA : le nom
 * entier, ou son premier mot fort, au singulier ou au pluriel.
 */
export function produitsMontres(g: Pick<PostGroup, "visual" | "concept">, noms: readonly string[]): string[] {
  const texte = plat([g.visual, g.concept?.idea, g.concept?.composition, g.concept?.setting, g.concept?.materials].filter(Boolean).join(" "));
  const dit = (m: string) => new RegExp(`(?<![\\p{L}\\p{N}])${echappe(m)}[sx]?(?![\\p{L}\\p{N}])`, "u").test(texte);
  return noms.filter((n) => { const m = motDuProduit(n); return dit(plat(n.trim())) || (!!m && dit(m)); });
}

/** Contrôles sans IA d'un plan : chaque défaut est rendu avec l'index du groupe (ou -1 pour la série). */
export function planIssues(p: Project, groups: PostGroup[], o: { angleIds: string[]; products: string[]; people: boolean }): { index: number; issue: string }[] {
  const out: { index: number; issue: string }[] = [];
  groups.forEach((g, i) => {
    if (!o.angleIds.includes(g.angleId)) out.push({ index: i, issue: `angle « ${g.angleId} » inconnu : prends un des angles choisis par le client (${o.angleIds.join(", ")})` });
    const tags = cleanHashtags(g.hashtags);
    if (tags.length > MOTS_DIESE_MAX) out.push({ index: i, issue: `${tags.length} mots-dièse : ${MOTS_DIESE_MAX} au plus (0 est permis)` });
    const ordre = ordreEnFin(g.caption);
    if (ordre) out.push({ index: i, issue: `le texte finit sur un ordre au lecteur (« ${ordre} ») : finis sur une vraie question, une invitation qui donne envie ou un fait utile` });
    if (estUnOrdre(g.cta)) out.push({ index: i, issue: `l'appel « ${g.cta} » est un ordre au lecteur : écris une invitation ou une vraie question` });
    const empty = tags.filter((t) => EMPTY_TAGS.has(tagKey(t)));
    if (empty.length) out.push({ index: i, issue: `hashtags génériques vides à remplacer : ${empty.join(" ")}` });
    if (g.product && !o.products.some((x) => x.trim().toLowerCase() === g.product!.trim().toLowerCase())) out.push({ index: i, issue: `produit « ${g.product} » absent du catalogue : le nom exact d'un produit du client, ou null` });
    // La photo montre un produit du client sans le désigner : la création ne recevrait pas sa vraie photo (29 novembre 2026).
    const montres = g.product?.trim() ? [] : produitsMontres(g, o.products);
    if (montres.length) out.push({ index: i, issue: `la photo montre ${montres.map((n) => `« ${n} »`).join(" et ")} sans le désigner : product = son nom exact (sa vraie photo servira à créer l'image ; sans photo, « Ta photo ici » tient sa place), ou une photo sans ce produit` });
    // Ses mentions vraies (faits à montrer, 27 novembre 2026) sont des faits confirmés ; ce qu'il ne veut pas montrer, jamais.
    const claims = lintClaims({ title: g.title, points: g.points, caption: g.caption, cta: g.cta }, p, { ...extraDesFaits(p.id), ...limitesDuProjet(p.id) });
    if (claims.length) out.push({ index: i, issue: `promesse non confirmée par la fiche du client : ${claims.slice(0, 3).map((c) => `« ${c.term} » (${c.label})`).join(" ; ")}` });
    if (!o.people && /(?<![\p{L}])(personne|femme|homme|mannequin|visage|enfant|client(?:e)?s? (?:qui|souriant))(?![\p{L}])/iu.test(g.visual) && !/(aucune|sans) personne/i.test(g.visual)) out.push({ index: i, issue: "la photo décrit une personne : le client ne l'a pas autorisé, décris la scène sans personne (la trace d'un geste suffit)" });
  });
  for (let i = 0; i < groups.length; i++) for (let k = i + 1; k < groups.length; k++) {
    if (groups[i].subject === groups[k].subject) out.push({ index: k, issue: `même sujet que le groupe ${i + 1} (« ${groups[i].subject} ») : trois sujets différents` });
    if (groups[i].title.trim().toLowerCase() === groups[k].title.trim().toLowerCase()) out.push({ index: k, issue: `même titre que le groupe ${i + 1}` });
  }
  return out;
}

/** Les angles choisis par le client (le premier est le principal), tels que la stratège les lit. */
/** L'identifiant des publications d'un client qui n'a pas voulu d'angle marketing (méthode retenue, 28 novembre 2026). */
export const SANS_ANGLE_ID = "marque";
export function chosenAngles(j: Journey): { id: string; title: string; emotion: string; message: string; audience: string; story: string; main: boolean; sansAngle?: boolean }[] {
  const ids = j.angleChoice?.ids ?? (j.angleChoice ? [j.angleChoice.id] : []);
  // Pas d'angle (son choix) : ses publications parlent de sa marque et de sa fiche, sans clientèle visée ni accroche d'angle.
  if (!ids.length && j.sansAngle) return [{ id: SANS_ANGLE_ID, title: "Sa marque, sans angle marketing", emotion: "", message: "", audience: "", story: "", main: true, sansAngle: true }];
  return ids.map((id, i) => { const a = j.angles?.list.find((x) => x.id === id); return a ? { id, title: a.title, emotion: a.emotion, message: a.strategie ? accrocheSansOrdre(a.strategie) : a.message, audience: a.audience, story: a.story, main: i === 0 } : null; }).filter((x): x is NonNullable<typeof x> => !!x);
}

export function postsPlanPrompt(brief: string, angles: ReturnType<typeof chosenAngles>, products: string[], o: { look?: string | null; people: boolean; guidance?: string | null; previous?: PostGroup[]; models?: string | null; sansPhoto?: string[] }): string {
  return [brief, "",
    o.models ?? "",
    angles.some((a) => a.sansAngle) ? `PAS D'ANGLE MARKETING (choix du client) : angleId = « ${SANS_ANGLE_ID} » pour chaque groupe. Les publications parlent de sa marque et de son offre, d'après sa fiche, sans viser une clientèle particulière ni reprendre une accroche d'angle.` : `ANGLES CHOISIS PAR LE CLIENT (angleId exact) :\n${angles.map((a) => `- ${a.id}${a.main ? " (angle principal)" : ""} · « ${a.title} » · émotion : ${a.emotion}${a.message ? ` · accroche : ${a.message}` : ""} · pour : ${a.audience}${a.story ? ` · ce qu'on raconte : ${a.story}` : ""}`).join("\n")}`,
    products.length ? `PRODUITS DU CLIENT (nom exact pour « product », obligatoire dès que la photo en montre un) : ${products.map((n) => `« ${n} »${o.sansPhoto?.includes(n) ? " (sans photo pour l'instant : jamais dessiné, « Ta photo ici » tient sa place)" : ""}`).join(" ; ")}` : "AUCUN PRODUIT DU CLIENT CONNU : aucune photo ne montre un produit du client ; product = null partout.",
    o.look ? `DIRECTION ARTISTIQUE DE SA PLANCHE DE MARQUE (les photos en sont la suite) : ${o.look}` : "",
    o.people ? "PERSONNES : autorisées, inventées, jamais une personne réelle." : "PERSONNES : aucune dans les photos (le client ne l'a pas autorisé).",
    o.previous?.length ? `PLAN PRÉCÉDENT (le client n'en veut plus : ne reprends ni ses sujets ni ses titres) :\n${o.previous.map((g) => `- ${g.title}`).join("\n")}` : "",
    o.guidance ? `DEMANDE DU CLIENT (ses mots, prioritaire) : « ${o.guidance} »` : "",
  ].filter(Boolean).join("\n\n");
}

const showGroup = (g: PostGroup, i: number) => ({ index: i, angle: g.angleId, sujet: g.subject, titre: g.title, points: g.points, appel: g.cta, texte: g.caption, hashtags: cleanHashtags(g.hashtags), photo: g.visual, difference: g.look, produit: g.product, ...(g.concept ? { image: g.concept } : {}) });

/** Remplaçables par les tests (aucun appel réel). */
export const postsPlanDeps: {
  plan?: (prompt: string, usageKey: string) => Promise<unknown>;
  judge?: (prompt: string, usageKey: string) => Promise<unknown>;
  fix?: (prompt: string, usageKey: string) => Promise<unknown>;
} = {};

export type PostsPlanPayload = {
  projectId: string; conversationId: string; capMicro: number; guidance?: string | null;
  /** Relire seulement les groupes d'un plan montré « non relu », sans rien réécrire (29 novembre 2026). */
  relire?: boolean;
};

/**
 * Trois groupes au plus long que le schéma permet (chaque champ à sa longueur maximale, en lettres accentuées) : la mesure
 * de la RÉSERVE de la seconde lecture, comptée dès le départ, avant que les groupes ne soient écrits.
 */
export function groupesAuPlusLong(angleId: string): PostGroup[] {
  const t = (n: number) => "é".repeat(n);
  return [0, 1, 2].map((i) => ({
    angleId, subject: POST_SUBJECTS[i], title: t(70), points: [t(80), t(80), t(80)], cta: t(40), caption: t(900), hashtags: Array.from({ length: MOTS_DIESE_MAX }, (_, k) => `#${t(39)}${k}`.slice(0, 40)),
    visual: t(700), look: t(200), product: t(120),
    concept: { idea: t(400), composition: t(400), framing: t(200), setting: t(300), light: t(200), materials: t(200), typography: t(200), effects: t(200), rationale: t(300), diversity: t(300), ctaStyle: "button" as const },
  }));
}

/** Les arrêts qui ne se taisent jamais : la dépense annoncée (la tâche attend son accord) ou le plafond d'un essai. */
const arretDeLaTache = (e: unknown, jobId: string): boolean => e instanceof DepassementDeLAnnonce || !!arreteeParLAnnonce(jobId) || !!arreteeParLEssai(jobId);

export async function runPostsPlanJob(ctx: JobContext) {
  const a = ctx.payload as PostsPlanPayload;
  const p = loadProject(a.projectId);
  const j = journeyOf(a.conversationId);
  const angles = chosenAngles(j);
  if (!angles.length) throw new UserFacingError(L("Aucun angle choisi : l'étape 4 doit être validée avant les publications.", "No chosen angle yet."));
  // Le savoir de métier d'abord : un cahier absent arrête tout avant le moindre appel payant.
  const ready = postsKnowledgeReady();
  if (!ready.ok) throw new UserFacingError(L(`Le plan des publications ne peut pas commencer : ${ready.reason}`, "The posts plan cannot start: a knowledge book is missing."));
  // Ses produits, catalogue et noms donnés, avec leur photo ou non : la publication montre son VRAI produit (29 novembre 2026).
  const produits = produitsDuPlan(p.id, a.conversationId);
  const products = produits.map((x) => x.nom), sansPhoto = produits.filter((x) => !x.photo).map((x) => x.nom);
  const people = peopleAllowed(p.id), brief = brandBrief(p, j);
  const facts = { angleIds: angles.map((x) => x.id), products, people };
  // Les modèles de publication du secteur du client, reconnus sans IA dans ce qu'il vend.
  const offer = [String(j.start?.offer?.value ?? ""), p.product?.name, p.product?.category, p.product?.summary, ...products, ...(p.business === "services" ? (p.services?.services ?? []).map((x) => x.name) : [])].filter(Boolean).join(" ");
  const core = [p.product?.name, p.product?.category, ...products, ...(p.business === "services" ? (p.services?.services ?? []).map((x) => x.name) : [])].filter(Boolean).join(" ");
  const models = publicationModelsFor(offer, p.business === "services" ? "services" : "products", core);
  const judgeSystem = postsEducated(POSTS_JUDGE_SYSTEM, "juge"), planSystem = postsEducated(POSTS_PLAN_SYSTEM, "stratege");
  const judgePrompt = (shown: PostGroup[], only?: number[]) => `${brief}${models.forJudge ? `\n\n${models.forJudge}` : ""}\n\nANGLES CHOISIS : ${angles.map((x) => `${x.id} = « ${x.title} » (émotion : ${x.emotion})`).join(" ; ")}\n\n${products.length ? `PRODUITS DU CLIENT (nom exact attendu dans « produit » dès que la photo en montre un) : ${products.map((n) => `« ${n} »${sansPhoto.includes(n) ? " (sans photo : jamais dessiné)" : ""}`).join(" ; ")}` : "AUCUN PRODUIT DU CLIENT CONNU : aucune photo ne doit en montrer un."}\n\nPLAN À JUGER${only ? ` (les groupes ${only.map((i) => i + 1).join(" et ")} viennent d'être réécrits : juge-les, les autres sont déjà gardés)` : ""} :\n${JSON.stringify(shown.map(showGroup))}`;
  const appel = (step: string, system: string, prompt: string, o: { task: "strategy" | "quality_control"; out: number }): LlmCall => ({
    task: o.task, userId: p.userId, projectId: p.id, jobId: ctx.job.id, system, promptKey: `syna-posts-${step.replace(/:\d+$/, "")}-1`, prompt, maxTokens: o.out, maxOutputTokens: o.out * 2, usageKey: `${ctx.job.id}:${step}`, routing: { difficulty: "complex" },
    /**
     * Aucune écriture en mémoire (29 novembre 2026, mesure de Havane) : la stratège, le juge et la reprise écrivaient
     * chacun 23 000 à 30 000 jetons en mémoire d'une heure, au double du prix d'entrée, jamais relus (consignes et schémas
     * différents d'un appel à l'autre ; en différé, l'attente dépasse souvent 5 minutes). Même relue une fois, une mémoire
     * d'une heure coûte plus qu'une lecture simple (2 + 0,05 contre 2).
     */
    teteUnique: true,
  });
  /**
   * LA RÉSERVE DE LA SECONDE LECTURE (29 novembre 2026, essai de Havane : la reprise, jamais relue, montrée comme prête).
   * Le coût maximal d'une lecture d'un plan au plus long, par la formule de la réservation, compté dès le départ : la
   * stratège et la reprise partent sous le plafond de la tâche MOINS cette réserve, les lectures sous le plafond entier.
   * Ainsi, après la stratège, la première lecture peut toujours partir ; après la reprise, la seconde aussi.
   */
  const lectureMax = postsPlanDeps.judge ? 0 : (await plafondDuPremierAppel(appel("judge:2", judgeSystem, judgePrompt(groupesAuPlusLong(angles[0].id), [0, 1, 2]), { task: "quality_control", out: 3000 }), PostsJudgeSchema, { strict: true })).totalMicro;
  /**
   * Le plafond de chaque appel : ce que la tâche a déjà engagé plus le coût maximal de SA vraie demande
   * (`plafondDuPremierAppel`), sous le plafond de la tâche moins la réserve de lecture qu'il doit laisser. Avant
   * (b2617bd), le coût maximal d'UN appel servait de plafond à TOUTE la tâche : la seconde lecture de Havane était refusée
   * dès que le déjà dépensé plus son coût dépassait son seul coût maximal.
   */
  const ask = <T,>(step: string, system: string, prompt: string, schema: z.ZodType<T>, dep: ((prompt: string, usageKey: string) => Promise<unknown>) | undefined, o: { task: "strategy" | "quality_control"; out: number; reserve: number }): Promise<T> => ctx.step(step, async () => {
    const call = appel(step, system, prompt, o);
    if (dep) return schema.parse(await dep(prompt, call.usageKey!));
    const plafond = (await plafondDuPremierAppel(call, schema, { strict: true })).totalMicro;
    const deja = depensesDeLaTache(ctx.job.id).client;
    return schema.parse(await withTrace({ jobId: ctx.job.id, projectId: p.id, step: `syna-posts-${step}`, costCapMicro: Math.max(0, Math.min(a.capMicro - o.reserve, deja + plafond)) }, () => llmJson(call, schema, { strict: true })));
  });

  const notes: string[] = [];
  let groups: PostGroup[], base = "";
  const relecture = !!(a.relire && j.posts?.nonRelu?.length);
  if (relecture) groups = j.posts!.groups.map(({ doubt: _d, ...g }) => g);
  else {
    // 1) La stratège écrit les trois groupes.
    ctx.progress(0.1, L("J'écris le plan de tes publications", "Writing your posts plan"));
    base = postsPlanPrompt(brief, angles, products, { look: boardLook(j), people, guidance: a.guidance, previous: j.posts?.groups, models: models.forPlanner, sansPhoto });
    groups = (await ask("plan", planSystem, base, PostsPlanSchema, postsPlanDeps.plan, { task: "strategy", out: 7000, reserve: lectureMax })).groups;
  }

  // 2) et 3) Contrôles du Studio, puis le juge lit le plan entier.
  const judge = (round: number, only?: number[]) => ask(`judge:${round}`, judgeSystem, judgePrompt(groups, only), PostsJudgeSchema, postsPlanDeps.judge, { task: "quality_control", out: 3000, reserve: 0 });
  type Refusal = { index: number; why: string; fixes: string[] };
  const refusalsOf = (v: z.infer<typeof PostsJudgeSchema> | null, only?: number[]): Refusal[] => {
    const byCode = planIssues(p, groups, facts);
    return [0, 1, 2].filter((i) => !only || only.includes(i)).map((i) => {
      const opinion = v?.groups.find((x) => x.index === i && x.verdict === "reprendre" && x.fixes.length);
      const code = byCode.filter((x) => x.index === i).map((x) => x.issue);
      return opinion || code.length ? { index: i, why: opinion?.why ?? code[0], fixes: [...(opinion?.fixes ?? []), ...code] } : null;
    }).filter((x): x is Refusal => !!x);
  };
  ctx.progress(0.45, L("Je relis le plan avant de te le montrer", "Reviewing the plan"));
  let judged: SinaPosts["judged"] = "juges", overall = relecture ? j.posts!.overall : "";
  let verdict: z.infer<typeof PostsJudgeSchema> | null = null;
  // Les groupes que la dernière lecture n'a pas lus dans leur état actuel : au départ, ceux qui restent à lire.
  const aLire = relecture ? j.posts!.nonRelu! : [0, 1, 2];
  let nonRelu: number[] = [];
  try { verdict = await judge(1, relecture ? aLire : undefined); overall = verdict.overall || overall; }
  catch (e) { if (arretDeLaTache(e, ctx.job.id)) throw e; judged = "non_juges"; nonRelu = [...aLire]; notes.push(`plan non jugé (${(e as Error).message.slice(0, 120)})`); }
  // Les doutes de la DERNIÈRE lecture seulement : un groupe relu ici porte le doute de cette lecture ; un groupe qu'elle
  // ne relit pas garde le doute de sa dernière lecture (relecture d'un plan déjà montré).
  const anciens: Refusal[] = relecture ? j.posts!.groups.map((g, i) => (g.doubt && !aLire.includes(i) ? { index: i, why: g.doubt, fixes: [] as string[] } : null)).filter((x): x is Refusal => !!x) : [];
  let refused = [...anciens, ...refusalsOf(verdict, relecture ? aLire : undefined)];

  // 4) Une seule reprise des groupes refusés, puis le juge relit ce qui a été réécrit (jamais pour une simple relecture).
  if (!relecture && refused.length) {
    ctx.progress(0.65, L("Je reprends ce qui ne va pas", "Reworking what is off"));
    let fixed: z.infer<typeof PostsFixSchema> | null = null;
    try {
      const prompt = `${base}\n\n${POSTS_FIX_ASK}\n\nGROUPES GARDÉS (ne leur ressemble pas) :\n${JSON.stringify(groups.map(showGroup).filter((g) => !refused.some((r) => r.index === g.index)))}\n\nGROUPES À RÉÉCRIRE :\n${JSON.stringify(refused.map((r) => ({ ...showGroup(groups[r.index], r.index), corrections: r.fixes })))}`;
      // La consigne de la stratège, inchangée ; ce qui change (réécrire seulement les groupes refusés) passe dans la demande.
      // Sa réserve laisse toujours partir la seconde lecture ; sans place pour elle, la reprise ne part pas.
      fixed = await ask("fix", postsEducated(POSTS_PLAN_SYSTEM, "stratege"), prompt, PostsFixSchema, postsPlanDeps.fix, { task: "strategy", out: 7000, reserve: lectureMax });
    } catch (e) { if (arretDeLaTache(e, ctx.job.id)) throw e; notes.push(`reprise non faite (${(e as Error).message.slice(0, 120)})`); }
    const redone = fixed ? refused.map((r) => r.index).filter((i) => fixed!.groups.some((x) => x.index === i)) : [];
    if (redone.length) {
      groups = groups.map((g, i) => fixed!.groups.find((x) => x.index === i && redone.includes(i))?.group ?? g);
      let second: z.infer<typeof PostsJudgeSchema> | null = null;
      if (judged === "juges") {
        try { second = await judge(2, redone); overall = second.overall || overall; }
        catch (e) { if (arretDeLaTache(e, ctx.job.id)) throw e; notes.push(`reprise non relue (${(e as Error).message.slice(0, 120)})`); }
      }
      // Un groupe réécrit garde seulement les doutes de SA dernière lecture : celle de la reprise, ou, sans elle, aucun avis
      // du juge (il portait sur l'ancien texte) ; seuls les contrôles du Studio, refaits sur le nouveau texte, restent.
      if (!second) nonRelu = [...new Set([...nonRelu, ...redone])].sort();
      refused = [...refused.filter((r) => !redone.includes(r.index)), ...refusalsOf(second, redone)];
    }
  }

  const plan: SinaPosts = {
    round: relecture ? j.posts!.round : (j.posts?.round ?? 0) + 1,
    groups: groups.map((g, i) => { const r = refused.find((x) => x.index === i); return { ...finDeLegende(g, notes, i), ...(r ? { doubt: r.why.slice(0, 320) } : {}) }; }),
    judged, overall, notes, ...(nonRelu.length ? { nonRelu } : {}), at: Date.now(),
  };
  // Un plan que personne n'a relu en entier n'est pas montré comme fini : l'étape reste en cours, et SINA le dit.
  updateJourney(a.conversationId, (x) => { x.posts = plan; setStep(x, 9, nonRelu.length ? "doing" : "review", nonRelu.length ? L("plan des publications non relu", "posts plan not reviewed") : L("plan des publications prêt", "posts plan ready")); });
  ctx.progress(1, nonRelu.length ? L("Plan des publications écrit, pas encore relu", "Posts plan written, not reviewed yet") : L("Plan des publications prêt", "Posts plan ready"));
  return { groupes: plan.groups.map((g, i) => ({ titre: g.title, sujet: g.subject, angle: g.angleId, ...(g.product ? { produit: g.product } : {}), ...(g.doubt ? { doute: g.doubt } : {}), ...(nonRelu.includes(i) ? { nonRelu: true } : {}) })), relus: !nonRelu.length, avis: overall, secteur: models.sector?.label ?? null, notes };
}
