/**
 * Étape 9 du parcours SINA : publications. Le plan d'abord (posts.plan : stratège, contrôles, juge), les images
 * ensuite (posts.create : le moteur de publications du Studio, avec son rédacteur, son modèle d'images et son contrôle
 * en image), puis la validation du client (posts.validate). Voir ../posts-plan.ts.
 * Ces outils n'existent pour SINA que si l'étape 9 est ouverte (réglage « sina.etapes_ouvertes »).
 */
import { checkedOrganic, checkedPosts } from "../parcours-preuves";
import { profilesTool } from "../profiles";
import { z } from "zod";
import { all, json, run, tx } from "../../db";
import { L } from "../../i18n-server";
import { enqueue, pendingJob } from "../../jobs";
import { aiActiveFor } from "../../ai/access";
import { assertPerDayRequest } from "../../plan-gates";
import { PLATFORMS, platformSpec, type Platform } from "../../social-v2/platforms";
import { createOnePost, produceParams, quoteOne } from "../../social-v2/single";
import { approve } from "../../social-v2/engine";
import { probableOf, productionInputVersions } from "../../social-v2/production";
import { realSocialDeps } from "../../social-v2/deps";
import { getProduct } from "../../products/catalog";
import { getAsset } from "../../library";
import { pinImageAsset, type ImageBinding } from "../../image-v2/request-binding";
import { reviewServiceCommunication, type AngleId } from "../../marketing-strategy";
import type { AgentTool } from "../types";
import { acquis, journeyOf, setStep, stepAvailable, updateJourney } from "../journey";
import { RefusInterne } from "../custom-theme/site-job";
import { POST_SUBJECT_LABEL, POSTS_PLAN_JOB, LONGUEURS_DU_GROUPE, groupesCrees, planIssues, chosenAngles, SANS_ANGLE_ID, angleDAvant, lAngleDuPlan, planDAvant, planTermine, postsPlanMaxMicro, postsPlanTypicalMicro, postsRelectureMaxMicro, postsRelectureTypicalMicro, produitDesigne, produitsDuPlan, produitsMontres, type PostGroup, type ProduitDuPlan } from "../posts-plan";
import { project } from "./common";
import { peopleAllowed } from "../../people-policy";
import { bornerMotsDiese, estUnOrdre } from "../../social-v2/fin-de-legende";

const closed = () => ({ ok: false as const, summary: L("L'étape des publications n'est pas encore ouverte dans le parcours.", "The posts step is not open yet.") });

/** Structure éditoriale du moteur de publications pour chaque sujet de la charte. */
const STRUCTURE: Record<PostGroup["subject"], "editorial_photo" | "advice" | "behind_scenes" | "tutorial" | "checklist" | "community"> = { produit: "editorial_photo", conseil: "advice", coulisses: "behind_scenes", usage: "tutorial", erreurs: "checklist", question: "community" };

const planTool: AgentTool<{ redo?: string; orientation?: string }> = {
  name: "posts.plan", module: "publications", kind: "generate", needsProject: true,
  description: "Étape 9 (PAYANT, peu : le Studio montre le devis sur la carte d'accord) : écrit le PLAN des 3 groupes de publications du client, d'après ses angles choisis : pour chacun un sujet utile, un titre, trois points au plus, un appel à l'action, le texte, les hashtags et la photo prévue. Le plan est contrôlé et relu avant d'être montré ; il s'affiche dans le fil. Aucune image n'est créée ici (posts.create, ensuite). redo = les mots du client quand il veut un autre plan.",
  args: z.object({ redo: z.string().min(8).max(1500).optional(), orientation: z.string().min(8).max(900).optional() }).strict(),
  estimate: (ctx, a) => (aRelire(journeyOf(ctx.conversationId), a)
    ? { maxMicro: postsRelectureMaxMicro(), probableMicro: postsRelectureTypicalMicro(), label: L("la relecture de ton plan de publications, avant qu'il te soit présenté comme prêt", "the review of your posts plan") }
    : { maxMicro: postsPlanMaxMicro(), probableMicro: postsPlanTypicalMicro(), label: L("le plan de tes trois prochaines publications (sujets, titres, textes et photos prévues), relu avant de t'être montré", "the plan of your next three posts") }),
  run: (ctx, a) => {
    const p = project(ctx), j = journeyOf(ctx.conversationId);
    if (!stepAvailable(j, 9)) return closed();
    // Le nouveau cerveau suit le client qui veut ses publications avant son site (22 décembre 2026 : « Je voudrais d'abord voir
    // mes publications pour les réseaux. ») : sa marque finie et son choix d'angle suffisent, ce sont elles qui les nourrissent.
    if (ctx.natif) {
      if (!acquis(j, 3)) return { ok: false, summary: L("Ses publications portent sa marque : elle doit être finie et validée d'abord.", "The brand must be finished and approved first."), hint: "Dis-lui ce qu'il reste à faire sur sa marque et mène-le jusque-là ; tu enchaînes avec ses publications dès qu'elle est validée." };
      if (!chosenAngles(j).length) return { ok: false, summary: L("Son choix d'angle n'est pas encore fait.", "No angle decision yet."), hint: "Il peut choisir un angle (angles.propose) ou s'en passer (angles.passer) : explique-lui en deux phrases ce que ça change pour ses publications, et dis ce que tu ferais." };
    } else {
      if (j.steps[8]?.status !== "done" && j.steps[8]?.status !== "skipped" && j.steps[7]?.status !== "done") return { ok: false, summary: L("Le site doit être validé avant les publications.", "Validate the site first.") };
      if (!chosenAngles(j).length) return { ok: false, summary: L("Aucun angle choisi : l'étape 4 doit être validée avant les publications.", "No chosen angle yet.") };
    }
    // Un plan montré « non relu » (29 novembre 2026) : il se relit, sans être réécrit, avant d'être présenté comme prêt.
    if (aRelire(j, a)) {
      if (pendingJob(p.id, POSTS_PLAN_JOB)) return { ok: true, summary: L("La relecture du plan est déjà en cours ; je reprends dès qu'elle est finie.", "The plan is being reviewed.") };
      const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: POSTS_PLAN_JOB, label: L("Relecture du plan des publications (SINA)", "Posts plan review (SINA)"), payload: { projectId: p.id, conversationId: ctx.conversationId, capMicro: postsRelectureMaxMicro(), guidance: null, relire: true }, maxAttempts: 2, idempotencyKey: `syna:${ctx.runId}:posts-plan-relire:${j.posts!.round}` });
      updateJourney(ctx.conversationId, (x) => setStep(x, 9, "doing"));
      return { ok: true, jobs: [job.id], summary: L("Relecture du plan des publications en cours (quelques minutes).", "Reviewing the posts plan.") };
    }
    if (j.posts && !a.redo && !planTermine(j) && !planDAvant(j)) return { ok: true, summary: L(`Le plan est déjà prêt et affiché dans le fil : ${j.posts.groups.map((g) => `« ${g.title} »`).join(" ; ")}.`, "The plan is ready."), hint: "Un autre plan ne se refait que si le client le demande (redo = ses mots, payant, annoncé avant)." };
    if (pendingJob(p.id, POSTS_PLAN_JOB)) return { ok: true, summary: L("Le plan est déjà en cours d'écriture ; je reprends dès qu'il est prêt.", "The plan is being written.") };
    const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: POSTS_PLAN_JOB, label: L("Plan des publications (SINA)", "Posts plan (SINA)"), payload: { projectId: p.id, conversationId: ctx.conversationId, capMicro: postsPlanMaxMicro(), guidance: a.redo?.trim() || null, ...(a.orientation?.trim() ? { orientation: a.orientation.trim() } : {}) }, maxAttempts: 2, idempotencyKey: `syna:${ctx.runId}:posts-plan:${j.posts?.round ?? 0}` });
    updateJourney(ctx.conversationId, (x) => setStep(x, 9, "doing"));
    return { ok: true, jobs: [job.id], summary: L("Plan des 3 groupes de publications en cours d'écriture (quelques minutes).", "Writing the posts plan.") };
  },
};

/** Un plan dont des groupes n'ont pas été relus se relit d'abord (sans redo : le client ne demande pas un autre plan). */
const aRelire = (j: ReturnType<typeof journeyOf>, a: { redo?: string }) => !a.redo && !!j.posts?.nonRelu?.length && !j.posts.created && !planDAvant(j);
/** Un plan écrit pour des clients qu'il ne vise plus (23 décembre 2026) : ce que SINA lui dit, et ses deux façons d'avancer. */
const PLAN_DAVANT = (x: NonNullable<ReturnType<typeof planDAvant>>) => `${x.numeros.length > 1 ? `Les publications ${x.numeros.join(", ")} de ce plan sont écrites` : `La publication ${x.numeros[0]} de ce plan est écrite`} pour « ${x.avant} » ; depuis, c'est « ${x.maintenant} ». Dis-le-lui en une phrase. Tu peux lui écrire un nouveau plan (posts.plan : une carte donne le prix), ou les reprendre toi-même, gratuitement (posts.corriger ; garder:true pour celle qui convient telle quelle), puis créer leurs images.`;

const texteCourt = (min: number, max: number) => z.string().trim().min(min).max(max);
const Scene = z.object({ scene: texteCourt(60, LONGUEURS_DU_GROUPE.visual), idee: texteCourt(12, LONGUEURS_DU_GROUPE.concept.idea), composition: texteCourt(12, LONGUEURS_DU_GROUPE.concept.composition), decor: texteCourt(8, LONGUEURS_DU_GROUPE.concept.setting), lumiere: texteCourt(8, LONGUEURS_DU_GROUPE.concept.light), matieres: texteCourt(8, LONGUEURS_DU_GROUPE.concept.materials), produit: z.string().max(LONGUEURS_DU_GROUPE.product).nullable().optional() }).strict();
type CorrigerArgs = { groupe: number; titre?: string; points?: string[]; appel?: string; texte?: string; motsDiese?: string[]; photo?: z.infer<typeof Scene>; garder?: true };
/**
 * CORRIGER UNE PUBLICATION AVANT DE LA MONTRER (22 décembre 2026). Essai réel de Havane : le plan arrivait avec les doutes du
 * relecteur, SINA les rendait au client et proposait un nouveau plan payant pour une phrase. Elle réécrit maintenant la
 * phrase elle-même, sans dépense : les mêmes contrôles que pour la stratège s'appliquent, et un texte qui ne les passe pas
 * n'est jamais enregistré. `garder` : elle a lu la publication, la trouve bonne, et le doute tombe.
 */
const corrigerTool: AgentTool<CorrigerArgs> = {
  name: "posts.corriger", module: "publications", kind: "write", needsProject: true, natif: true,
  description: "Réécris toi-même une publication du plan, avant ses images : gratuit. groupe = son numéro (1 à 3). Donne seulement ce que tu changes : titre, points (trois au plus), appel (la pastille : une invitation ou une vraie question, jamais un ordre), texte (sous l'image), motsDiese (trois au plus), photo (la scène à créer, décrite en entier et sans texte dedans ; produit = le nom exact du produit montré, ou null). garder:true quand tu l'as lue et qu'elle est bonne telle quelle, ou une fois corrigée : le doute du relecteur tombe. Le Studio vérifie ses promesses, ses longueurs et ses répétitions, et te dit ce qui ne va pas.",
  args: z.object({ groupe: z.number().int().min(1).max(3), titre: texteCourt(6, LONGUEURS_DU_GROUPE.title).optional(), points: z.array(texteCourt(3, LONGUEURS_DU_GROUPE.point)).max(3).optional(), appel: texteCourt(3, LONGUEURS_DU_GROUPE.cta).optional(), texte: texteCourt(60, LONGUEURS_DU_GROUPE.caption).optional(), motsDiese: z.array(texteCourt(2, LONGUEURS_DU_GROUPE.hashtag)).max(3).optional(), photo: Scene.optional(), garder: z.literal(true).optional() }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), j = journeyOf(ctx.conversationId), i = a.groupe - 1, avant = j.posts?.groups[i];
    if (!stepAvailable(j, 9)) return closed();
    if (!j.posts || !avant) return { ok: false, summary: L("Il n'y a pas encore de plan de publications à corriger (posts.plan d'abord).", "No posts plan yet.") };
    if (groupesCrees(j.posts).includes(a.groupe)) return { ok: false, summary: L(`La publication ${a.groupe} a déjà son image : elle se retouche avec posts.edit.`, "This post already has its image: use posts.edit.") };
    const { groupe: _g, garder, ...change } = a;
    if (!garder && !Object.values(change).some((v) => v !== undefined)) return { ok: false, internal: true, summary: "Dis ce que tu changes (titre, points, appel, texte, motsDiese, photo), ou garder:true." };
    const { doubt: _doute, ...nu } = avant;
    // Reprise ou gardée, elle est lue pour les clients qu'il vise maintenant : elle porte leur angle.
    const angles = chosenAngles(j), angle = angles.find((x) => x.id === lAngleDuPlan(avant.angleId, angles)), dAujourdhui = angle && angleDAvant(avant, j) ? angles.find((x) => x.main) ?? angle : angle;
    const apres: PostGroup & { pour?: string } = {
      ...nu, ...(dAujourdhui ? { angleId: dAujourdhui.id, pour: dAujourdhui.title } : {}), ...(a.titre ? { title: a.titre } : {}), ...(a.points ? { points: a.points } : {}), ...(a.appel ? { cta: a.appel } : {}), ...(a.texte ? { caption: a.texte } : {}), ...(a.motsDiese ? { hashtags: a.motsDiese } : {}),
      ...(a.photo ? { visual: a.photo.scene, ...(a.photo.produit !== undefined ? { product: a.photo.produit } : {}), ...(nu.concept ? { concept: { ...nu.concept, idea: a.photo.idee, composition: a.photo.composition, setting: a.photo.decor, light: a.photo.lumiere, materials: a.photo.matieres } } : {}) } : {}),
    };
    const groupes = j.posts.groups.map((g, k) => { if (k === i) return apres; const { doubt: _d, ...x } = g; return x; });
    const defauts = planIssues(p, groupes, { angleIds: chosenAngles(j).map((x) => x.id), products: produitsDuPlan(p.id, ctx.conversationId).map((x) => x.nom), people: peopleAllowed(p.id) }).filter((x) => x.index === i);
    if (defauts.length) return { ok: false, internal: true, summary: `Rien n'est enregistré, la publication ${a.groupe} ne passe pas : ${defauts.map((x) => x.issue).join(" ; ")}.` };
    // Sans « garder », une publication dont un doute reste ouvert le garde : une phrase changée ne répond pas à tout.
    const doute = garder ? undefined : avant.doubt;
    updateJourney(ctx.conversationId, (x) => {
      if (!x.posts) return;
      x.posts.groups = x.posts.groups.map((g, k) => (k === i ? { ...apres, ...(doute ? { doubt: doute } : {}) } : g));
      if (garder) { const reste = (x.posts.nonRelu ?? []).filter((k) => k !== i); if (reste.length) x.posts.nonRelu = reste; else delete x.posts.nonRelu; }
      x.posts.at = Date.now();
      if (!x.posts.nonRelu?.length && x.steps[9]?.status !== "done") setStep(x, 9, "review", L("plan des publications prêt", "posts plan ready"));
    });
    const relu = journeyOf(ctx.conversationId).posts?.groups[i], fait = relu?.title === apres.title && relu?.caption === apres.caption && relu?.visual === apres.visual;
    const quoi = Object.keys(change).length ? L(`Publication ${a.groupe} corrigée : ${Object.keys(change).join(", ")}.`, `Post ${a.groupe} corrected.`) : L(`Publication ${a.groupe} gardée telle quelle.`, `Post ${a.groupe} kept as is.`);
    return { ok: true, summary: quoi, data: { groupe: a.groupe, titre: apres.title, points: apres.points, appel: apres.cta, texte: apres.caption, motsDiese: apres.hashtags, photo: apres.visual }, changes: [{ module: "publications", object: L(`publication ${a.groupe}`, `post ${a.groupe}`), summary: quoi, before: { titre: avant.title, texte: avant.caption }, after: { titre: relu?.title, texte: relu?.caption }, verified: fait }], ...(doute ? { hint: `Un doute du relecteur reste ouvert sur cette publication : « ${doute} ». Règle-le, ou garder:true si tu l'as relue et que ce n'est plus vrai.` } : {}) };
  },
};

type CreateArgs = { networks: Platform[]; groups?: number[] };
/** Les publications du plan qui peuvent encore être créées, parmi celles demandées. */
function groupsOf(j: ReturnType<typeof journeyOf>, a: CreateArgs) {
  const faits = new Set(groupesCrees(j.posts));
  return (j.posts?.groups ?? []).map((g, i) => ({ g, i })).filter(({ i }) => !faits.has(i + 1) && (!a.groups?.length || a.groups.includes(i + 1)));
}
/**
 * Le nombre d'images à créer pour un groupe : une par format, pas par réseau (22 novembre 2026). Instagram et Facebook,
 * tous deux en 4:5, reçoivent la même image, chacun avec son texte.
 */
export function imagesParGroupe(networks: Platform[]): number {
  return new Set(networks.map((n) => { const d = platformSpec(n).dims.image; return d ? `image:${d.aspect}` : `reseau:${n}`; })).size;
}

/**
 * LE VRAI PRODUIT DU CLIENT (29 novembre 2026) : un groupe qui désigne un produit du catalogue avec sa photo est créé à
 * partir de CETTE photo (liaison au produit, photo épinglée) ; un groupe dont le produit n'a pas encore de photo, ou dont
 * la photo montre un produit sans le désigner, n'est pas créé : « Ta photo ici » tient sa place, jamais un produit
 * dessiné. Rend la liaison, ou la raison de l'attente.
 */
export function produitDuGroupe(p: { id: string; userId: string }, g: PostGroup, produits: readonly ProduitDuPlan[]): { binding: ImageBinding | null; attente: string | null; produit: ProduitDuPlan | null } {
  const produit = produitDesigne(produits, g.product);
  if (!produit) {
    if (g.product?.trim()) return { binding: null, attente: L(`« ${g.product} » n'est pas un de tes produits : je ne l'invente pas`, `"${g.product}" is not one of your products`), produit: null };
    const montres = produitsMontres(g, produits.map((x) => x.nom));
    return montres.length ? { binding: null, attente: L(`la photo montre ${montres.map((n) => `« ${n} »`).join(" et ")} sans le désigner : je ne dessine jamais ton produit`, "the photo shows a product without naming it"), produit: null } : { binding: null, attente: null, produit: null };
  }
  if (!produit.photo || !produit.id) return { binding: null, attente: L(`« ${produit.nom} » attend ta photo : « Ta photo ici » tient sa place, je ne dessine jamais ton produit`, `"${produit.nom}" is waiting for your photo`), produit };
  const fiche = getProduct(p.id, produit.id), photo = getAsset(produit.photo)!;
  return { binding: { schema: 1, people: "none", product: { productId: fiche.id, version: fiche.version }, references: [pinImageAsset(p.userId, p.id, photo.id, photo.version)] }, attente: null, produit };
}

/** Devis de la création : une image par groupe et par format, au prix du moteur de publications (probable et plafond). */
function createQuote(ctx: Parameters<NonNullable<AgentTool["estimate"]>>[0], a: CreateArgs) {
  const p = project(ctx), j = journeyOf(ctx.conversationId);
  const deps = realSocialDeps(null, p, aiActiveFor(p.userId, p.id));
  const produits = produitsDuPlan(p.id, ctx.conversationId);
  // Les groupes qui attendent la photo de leur produit ne sont ni créés ni comptés.
  const choisis = groupsOf(j, a).map((x) => {
    try { return { ...x, ...produitDuGroupe(p, x.g, produits) }; } catch (e) { return { ...x, binding: null, attente: (e as Error).message, produit: null }; }
  });
  const aCreer = choisis.filter((x) => !x.attente), enAttente = choisis.filter((x) => x.attente);
  const ancien = planDAvant(j), numeros = ancien?.numeros.filter((k) => choisis.some((x) => x.i + 1 === k)) ?? [];
  const n = aCreer.length, networks = [...new Set(a.networks)], images = imagesParGroupe(networks);
  return { p, j, n, aCreer, enAttente, dAvant: ancien && numeros.length ? { ...ancien, numeros } : null, networks, images: n * images, probable: n * quoteOne("image", "ai_post", images, (k) => probableOf(deps, k)), cap: n * quoteOne("image", "ai_post", images, deps.estimate) };
}

const createTool: AgentTool<CreateArgs> = {
  name: "posts.create", module: "publications", kind: "generate", needsProject: true,
  description: "Étape 9 (PAYANT : le Studio montre le devis sur la carte d'accord), seulement quand le plan convient au client : crée les publications du plan, chacune dans le format de chacun de SES réseaux (networks = les réseaux qu'il t'a donnés, jamais devinés). Chaque image est créée puis contrôlée par le Studio avant d'être montrée. groups = les numéros des groupes à créer (1 à 3) s'il n'en veut qu'une partie. Si des groupes attendent des photos, une nouvelle demande crée seulement ceux qui manquent, après accord sur leur coût.",
  args: z.object({ networks: z.array(z.enum(PLATFORMS)).min(1).max(6), groups: z.array(z.number().int().min(1).max(3)).min(1).max(3).optional() }).strict(),
  estimate: (ctx, a) => {
    const q = createQuote(ctx, a), qui = q.aCreer.map((x) => x.i + 1);
    if (!q.j.posts) throw new RefusInterne("Aucun plan de publications encore : il se fait d'abord (posts.plan).");
    if (q.dAvant) throw new RefusInterne(PLAN_DAVANT(q.dAvant));
    const reseaux = q.networks.map((x) => platformSpec(x).label).join(", ").replace(/, (?=[^,]*$)/, L(" et ", " and "));
    // Rien à créer n'est jamais « gratuit » ni « déjà fait » (22 décembre 2026) : la raison, publication par publication.
    if (!q.n && q.j.posts) throw new RefusInterne(q.enAttente.length ? `Rien à créer pour l'instant : ${q.enAttente.map((x) => `publication ${x.i + 1}, ${x.attente}`).join(" ; ")}.` : `${(a.groups ?? [1, 2, 3]).length > 1 ? "Ces publications ont" : "Cette publication a"} déjà leur image demandée : posts.list les montre, posts.edit les retouche.`);
    return { maxMicro: q.cap, probableMicro: q.probable, label: L(`${q.n === 3 ? "les 3 publications créées" : q.n > 1 ? `les publications ${qui.join(" et ")} créées` : `la publication ${qui[0]} créée`} pour ${reseaux} (${q.images} image${q.images > 1 ? "s" : ""}${q.images < q.n * q.networks.length ? ", la même pour les réseaux au même format" : ""}), ${q.n > 1 ? "chacune contrôlée" : "contrôlée"} avant de t'être montrée${q.enAttente.length ? ` ; ${q.enAttente.map((x) => x.i + 1).join(" et ")} attend${q.enAttente.length > 1 ? "ent" : ""} la photo de ton produit` : ""}`, "posts created for your networks") };
  },
  run: (ctx, a) => tx(() => {
    const q = createQuote(ctx, a), { p, j } = q;
    if (!stepAvailable(j, 9)) return closed();
    if (!j.posts) return { ok: false, summary: L("Aucun plan de publications encore : il se fait d'abord (posts.plan).", "No posts plan yet.") };
    if (q.dAvant) return { ok: false, internal: true, summary: PLAN_DAVANT(q.dAvant) };
    if (j.posts.nonRelu?.length) return { ok: false, summary: L("Le plan n'a pas encore été relu en entier : il se relit d'abord (posts.plan) ; rien ne se crée d'un plan non relu.", "The plan has not been fully reviewed yet.") };
    const prior = j.posts.created, faits = groupesCrees(j.posts), complet = faits.length >= j.posts.groups.length;
    if (prior && complet) return { ok: false, summary: L("Les publications de ce plan ont déjà été créées : regarde le rapport de la tâche, ou demande un autre plan.", "Posts already created for this plan.") };
    if (!aiActiveFor(p.userId, p.id)) return { ok: false, summary: L("L'IA n'est pas active pour ce projet (budget IA épuisé ou service d'IA arrêté) : aucune image ne peut être créée.", "AI isn't active for this project (AI budget used up or AI service off): no image can be created.") };
    try { assertPerDayRequest(p.id, 1); } catch (e) { return { ok: false, summary: (e as Error).message }; }
    const lang = p.settings.language === "en" ? "en" as const : "fr" as const, timezone = p.settings.timezone || "Europe/Paris";
    const ids: string[] = [];
    if (prior && !q.n && !q.enAttente.length) return { ok: false, summary: L("Ces groupes ne sont pas en attente.", "These groups are not pending.") };
    if (!q.aCreer.length) return { ok: false, summary: L(`Aucune publication à créer pour l'instant : ${q.enAttente.map((x) => `groupe ${x.i + 1}, ${x.attente}`).join(" ; ")}.`, "Nothing to create yet: the products are waiting for their photos.") };
    const angles = chosenAngles(j);
    for (const { g, i, binding } of q.aCreer) {
      const sonAngle = lAngleDuPlan(g.angleId, angles);
      // Une date par groupe (le calendrier de l'étape 11 les replacera) : jamais deux publications le même jour.
      const date = new Date(Date.now() + (i + 1) * 86_400_000).toISOString().slice(0, 10);
      const one = createOnePost(p, {
        // Sans angle (son choix) : aucune stratégie d'angle n'est posée sur la publication.
        angleId: sonAngle === SANS_ANGLE_ID ? undefined : sonAngle as AngleId, kind: "image", date, time: "11:30", timezone, lang,
        platforms: q.networks.map((platform) => ({ platform })),
        headline: g.title, caption: g.caption, request: g.visual,
        // Le produit passe par sa liaison (photo épinglée, plus bas), jamais par une clé que le moteur ne connaît pas.
        subject: null,
        // Une pastille qui reste un ordre au lecteur n'est jamais posée (règle « aucun ordre donné au lecteur »).
        editorial: { role: POST_SUBJECT_LABEL[g.subject], structure: STRUCTURE[g.subject], blocks: [...g.points.map((text) => ({ kind: "tip" as const, text })), ...(estUnOrdre(g.cta) ? [] : [{ kind: "paragraph" as const, text: g.cta }])] },
      });
      // Convention attendue par le calendrier : un groupe = une publication déclinée par réseau, avec son sujet.
      run("UPDATE posts SET group_id=?, hashtags=?, brief=json_set(COALESCE(brief,'{}'),'$.serie',?,'$.synaPlan',?) WHERE plan_id=?", one.planId, bornerMotsDiese(g.hashtags).join(" "), POST_SUBJECT_LABEL[g.subject], j.posts.round, one.planId);
      // Le concept de l'image écrit par la stratège et relu par le juge : il sert tel quel, sans nouvel appel de rédaction,
      // et le titre accepté par le client est celui de l'image (audit du 22 novembre 2026).
      const planConcept = planConceptFor(g);
      if (planConcept) run("UPDATE posts SET brief=json_set(COALESCE(brief,'{}'),'$.planConcept',json(?)) WHERE plan_id=?", JSON.stringify(planConcept), one.planId);
      // Son produit désigné, sa vraie photo épinglée : la création de l'image la reçoit (moteur de publications).
      if (binding) run("UPDATE posts SET brief=json_set(COALESCE(brief,'{}'),'$.nativeBinding',json(?)) WHERE plan_id=?", JSON.stringify(binding), one.planId);
      // Le client a accepté ce plan : ses publications, complétées ici, sont relues pour son angle. Sans cela, le Studio les croyait
      // modifiées depuis leur création et refusait leur image (22 décembre 2026).
      for (const postId of one.ids) reviewServiceCommunication(p.id, "post", postId, sonAngle === SANS_ANGLE_ID ? undefined : sonAngle);
      ids.push(...one.ids);
    }
    if (!ids.length) return { ok: false, summary: L("Aucune publication à créer.", "Nothing to create.") };
    const params = produceParams("image", "ai_post");
    const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: "social.v2.produce", label: L("Publications du plan (SINA)", "Plan posts (SINA)"), payload: { projectId: p.id, ids, expectedInputs: productionInputVersions(p.id, ids), allowPaid: true, maxCostEur: q.cap / 1e6, approvedEstimateMicro: q.probable, aiImages: params.aiImages ?? null, aiBackground: !!params.aiBackground } });
    // Celles qui attendent une photo (demandées ici ou avant), et celles dont l'image est maintenant demandée. Une publication
    // qu'il n'a pas demandée reste à créer quand il voudra : elle n'est ni en attente, ni « déjà faite ».
    const nouveaux = q.aCreer.map(({ i }) => i + 1), groupes = [...new Set([...faits, ...nouveaux])].sort((x, y) => x - y);
    const waitingGroups = [...new Set([...(prior?.waitingGroups ?? []), ...q.enAttente.map(({ i }) => i + 1)])].filter((n) => !groupes.includes(n)).sort((x, y) => x - y);
    updateJourney(ctx.conversationId, (x) => {
      if (x.posts) x.posts.created = {
        postIds: [...(prior?.postIds ?? []), ...ids],
        jobId: job.id,
        // Chaque publication peut avoir ses réseaux : la première pour Instagram, les suivantes pour Instagram et Facebook.
        networks: [...new Set([...(prior?.networks ?? []), ...q.networks])],
        at: Date.now(),
        groupes,
        ...(waitingGroups.length ? { waitingGroups } : {}),
        ...(prior ? { previousJobs: [...(prior.previousJobs ?? []), prior.jobId] } : {}),
      };
      setStep(x, 9, "doing");
    });
    const attente = q.enAttente.length ? L(` En attente de sa photo, rien de créé : ${q.enAttente.map((x) => `groupe ${x.i + 1} (${x.attente})`).join(" ; ")}.`, " Waiting for photos.") : "";
    return { ok: true, jobs: [job.id], ...(waitingGroups.length ? { data: { missing: waitingGroups.length } } : {}), summary: L(`Création de ${q.n} publication${q.n > 1 ? "s" : ""} pour ${q.networks.join(", ")} lancée (${q.images} image${q.images > 1 ? "s" : ""}, quelques minutes).${attente}`, "Creating the posts."), hint: waitingGroups.length ? "Le plan est incomplet. Demande les photos des groupes " + waitingGroups.join(", ") + ". Pas de validation ni de nouvelle dépense sans accord." : "À la fin de la tâche : dis honnêtement combien d'images sont prêtes et lesquelles ont échoué (posts.list les montre) ; une image ratée n'est jamais présentée comme bonne. Puis le client valide (posts.validate)." };
  }),
};

/** Concept de l'image tiré du plan (titre, appel, scène et concept), ou null pour un plan d'avant (sans concept). */
export function planConceptFor(g: PostGroup): { headline: string; subline: string; cta: string; scene: string; concept: NonNullable<PostGroup["concept"]> } | null {
  if (!g.concept) return null;
  const ctaStyle = g.concept.ctaStyle;
  return { headline: g.title, subline: "", cta: ctaStyle === "none" || estUnOrdre(g.cta) ? "" : g.cta, scene: g.visual, concept: g.concept };
}

/** Publications du plan qui ont leur image (créées, contrôlées par le moteur). */
export function createdPosts(projectId: string, postIds: string[]): { id: string; network: string; title: string; status: string; media: string[] }[] {
  if (!postIds.length) return [];
  return all<{ id: string; network: string; title: string | null; status: string; media: string | null }>(`SELECT id,network,title,status,media FROM posts WHERE project_id=? AND id IN (${postIds.map(() => "?").join(",")}) ORDER BY created_at, id`, projectId, ...postIds)
    .map((r) => ({ id: r.id, network: r.network, title: r.title ?? "", status: r.status, media: json<string[]>(r.media, []) }));
}

const validateTool: AgentTool<Record<string, never>> = {
  name: "posts.validate", module: "publications", kind: "write", needsProject: true,
  description: "Étape 9 : enregistre la VALIDATION DU CLIENT de ses publications (jamais à sa place), quand toutes les publications demandées ont leurs médias vérifiés. L'étape suivante s'ouvre. Gratuit.",
  args: z.object({}).strict(),
  run: (ctx) => {
    const p = project(ctx), j = journeyOf(ctx.conversationId);
    if (!stepAvailable(j, 9)) return closed();
    const waiting = j.posts?.created?.waitingGroups;
    if (waiting?.length) return { ok: false, summary: L(`Il manque encore les photos des groupes ${waiting.join(", ")}. Les autres publications sont conservées.`, "Some product photos are still missing. Existing posts are saved.") };
    const ready = createdPosts(p.id, j.posts?.created?.postIds ?? []).filter((x) => x.media.length);
    const videos = checkedOrganic(p, ctx.conversationId, j);
    if (j.films?.organic?.length && !videos) return { ok:false, summary: L("Vérifie chaque vidéo demandée et joins-la à son brouillon avant de valider.", "Check every requested video and attach it to its draft before approving.") };
    if (!ready.length && !videos) return { ok: false, summary: L("Aucune publication n'a encore son image : rien à valider.", "No post has its image yet.") };
    if (j.posts && !checkedPosts(p,ctx.conversationId,j)) return {ok:false,summary:L("Il manque au moins un média validé dans les publications demandées.","At least one requested post is missing verified media.")};
    // Son accord vaut dans tout le Studio : chacune passe « validée » dans l'onglet Publications, par la même barrière. Celle qui a un
    // défaut reste « à corriger », avec sa raison : ni SINA, ni « Ta journée » ne la disent prête.
    const { approved, refused } = approve(p, ready.filter((x) => x.status !== "published").map((x) => x.id), ctx.user.id, { regarde: true });
    const aCorriger = refused.map((r) => ({ postId: r.id, titre: ready.find((x) => x.id === r.id)?.title ?? "", raison: r.reason }));
    const bonnes = approved.length + ready.filter((x) => x.status === "published").length, pretes = bonnes + videos, raisons = aCorriger.map((x) => `« ${x.titre} » (${x.raison})`).join(" ; ");
    // Aucune n'est prête : rien n'est validé, et l'étape reste ouverte (elle disait « validées, 0 avec image »).
    if (!pretes) return { ok: false, internal: true, summary: `Aucune n'est validée : ${aCorriger.length > 1 ? "elles sont" : "elle est"} à corriger d'abord. ${raisons}.`, data: { validees: [], aCorriger }, hint: "Propose-lui la correction de ce qui est dans aCorriger (texte ou image), applique-la avec son accord, puis valide de nouveau." };
    updateJourney(ctx.conversationId, (x) => { setStep(x, 9, "done"); });
    const summary = L(`${pretes > 1 ? `${pretes} publications validées` : "Ta publication est validée"}${videos ? `, dont ${videos} en vidéo` : ""}.`, `${pretes} post${pretes > 1 ? "s" : ""} approved${videos ? `, including ${videos} video${videos > 1 ? "s" : ""}` : ""}.`)
      + (aCorriger.length ? L(` ${aCorriger.length} (reste|restent) à corriger avant de partir : ${aCorriger.map((x) => `« ${x.titre} » (${x.raison})`).join(" ; ")}.`, ` ${aCorriger.length} still (needs|need) fixing before posting: ${aCorriger.map((x) => `“${x.titre}” (${x.raison})`).join("; ")}.`) : "");
    return { ok: true, summary, data: { validees: approved, aCorriger }, ...(aCorriger.length ? { hint: "Propose-lui la correction de ce qui est dans aCorriger (texte ou image), applique-la avec son accord, puis valide de nouveau." } : {}), changes: [{ module: "publications", object: L("publications du plan", "plan posts"), summary, verified: true }] };
  },
};

export const postsTools: AgentTool[] = [profilesTool, planTool, corrigerTool, createTool, validateTool];
