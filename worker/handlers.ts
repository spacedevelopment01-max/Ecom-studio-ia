import { jobStrategy, withStrategyScope, strategyStamp } from "../src/lib/strategy-consumption";
import { avecTextesDuProjet } from "../src/lib/sites/fiche-legale";
import { withContenus } from "../src/lib/contenus";
import { HttpError } from "../src/lib/auth";
import { assertRepairableConversation } from "../src/lib/theme/plan-access";
import { assertJobEntitlements } from "../src/lib/job-entitlements";
import { assertJobScope } from "../src/lib/project-security";
import { withAccessScope } from "../src/lib/access-scope";
/** Gestionnaires des tâches d'arrière-plan. */
import { isAutoUsable } from "../src/lib/quality/usable";
import { projectKind } from "@/lib/theme/project-kind";
import { all, json, now, one, run } from "../src/lib/db";
import { sectionGenerationAllowed,assertSectionGeneration } from "../src/lib/theme/custom-access";
import { getJob, JobCancelled, JobContext, JobPaused, PermanentError, UserFacingError } from "../src/lib/jobs";
import { produceVideo } from "../src/lib/engine/videos";
import { produceUgc, writeUgcScript } from "../src/lib/engine/ugc";
import { writeBlogArticle } from "../src/lib/engine/blog";
import { withQuotaScope,withAiDisabled,assertAiAllowed } from "../src/lib/ai/access";
import { consumeQuota } from "../src/lib/quotas";
import { buildShop, switchDirection, themeFileName } from "../src/lib/engine/shop";
import { buildCustomTheme } from "../src/lib/engine/custom-theme";
import { createContentPlan, attachVideoToPlan, NETWORK_FORMATS, quotedHeadline, rewritePostChecked } from "../src/lib/engine/calendar";
import { honestChatNote } from "../src/lib/engine/shop-chat";
import { localFirst } from "../src/lib/engine/local-first";
import { REPLACE_INTENT, isMediaSelection, localMediaReplace, mediaTargetOf } from "../src/lib/theme/image-target";
import { buildBrand } from "../src/lib/engine/brand";
import { runLogoJob } from "../src/lib/engine/logo-job";
import { loadProject, currentTheme, saveThemeVersion, themeVersion, listThemeVersions, remember, notify } from "../src/lib/projects";
import { aiThemeChat, aiRewritePost, aiShopCopyChecked, aiRepairOps } from "../src/lib/ai/tasks";
import { llmConfigured } from "../src/lib/ai/llm";
import { applyOps, validateSpec, type ThemeOp } from "../src/lib/theme/ops";
import { localThemeCommand } from "../src/lib/engine/local";
import { localCopy } from "../src/lib/engine/local-copy";
import { assetData, getAsset, saveAsset, sortProjectFiles, addUsage, type Asset } from "../src/lib/library";
import { publishPost, alreadyPublished, connectionFor, markConnection, type PostRow } from "../src/lib/social/publish";
import { sendToCanva, importFromCanva } from "../src/lib/integrations/canva";
import { lireForfait, publierSurLaBoutique, pushCatalog, pushMenus, pushPages, pushPolicies, pushTheme, seoSummary, type SeoPushResult } from "../src/lib/integrations/shopify";
import { boutiqueDuProjet } from "../src/lib/integrations/boutique-du-projet";
import { forfaitRefuse, jetonFrais } from "../src/lib/integrations/shopify-app";
import { hasStudioProducts, withStudioProducts } from "../src/lib/products/catalog";
import { syncProducts } from "../src/lib/products/sync";
import { decrypt } from "../src/lib/secrets";
import { getSetting } from "../src/lib/settings";
import { shopifyConnector } from "../src/lib/products/connectors/shopify";
import { renderCreative, FORMATS } from "../src/lib/media/compose";
import { brandTypo, palette, ensureCutouts, latestAsset } from "../src/lib/engine/images";
import { cutoutSummary, redoCutout } from "../src/lib/engine/cutouts";
import { loadImage } from "@napi-rs/canvas";
import { L, contentLang } from "../src/lib/i18n-server";
import { imageDelivery, videoDelivery } from "../src/lib/media/delivery-check";
import { planOfUserId } from "../src/lib/plan-gates";
import { ACTION_STEPS, findStockPhotos, orchestrated } from "../src/lib/orchestrator/execute";

type Handler = (ctx: JobContext) => Promise<unknown>;

/**
 * Le différé à moitié prix là où le client attend de toute façon (22 novembre 2026) : les angles, le site et les
 * publications, comme la marque (qui le règle appel par appel). Coupé avec le réglage « sina.differe » à false.
 * Chaque appel attend au plus 10 minutes, une tâche au plus 30 minutes en tout ; au-delà, tout part en direct.
 */
const differe = async <T>(fn: () => Promise<T>): Promise<T> => {
  const [{ enDiffere }, { deferredOn }] = await Promise.all([import("../src/lib/ai/llm"), import("../src/lib/syna-agent/brand-chain")]);
  return deferredOn() ? enDiffere(fn) : fn();
};
/** Les tâches de fond servies en différé (lu par les essais). */
export const TACHES_EN_DIFFERE = ["syna.brand", "syna.angles", "syna.site", "syna.dessin (site)", "syna.posts.plan"] as const;
/**
 * Les visuels du pilote des publications (« Ma communication automatique ») : personne ne les attend devant l'écran,
 * ils servent dans un à trois jours. Leur concept et leurs relectures partent en différé, à moitié prix (audit du
 * 22 novembre 2026), avec une patience d'une heure pour la tâche entière (un lot de 15 visuels fait une trentaine
 * d'appels) ; au-delà, le reste part en direct. Les visuels que le client lance lui-même restent en direct.
 */
export const PATIENCE_PILOTE_MS = 60 * 60_000;
const differePilote = async <T>(fn: () => Promise<T>): Promise<T> => {
  const [{ enDiffere }, { deferredOn }] = await Promise.all([import("../src/lib/ai/llm"), import("../src/lib/syna-agent/brand-chain")]);
  return deferredOn() ? enDiffere(fn, { patienceMs: PATIENCE_PILOTE_MS }) : fn();
};

export const handlers: Record<string, Handler> = {
  /** SYNA agent (#492) : une exécution reprenable du fil (raisonnement, outils, vérification). */
  "syna.agent": async (ctx) => (await import("../src/lib/syna-agent/loop")).runAgentJob(ctx),
  // SINA (#492), étape 2 : 3 logos de 3 styles pour l'identité choisie (moteur de logos V2, plafonné au devis).
  "syna.brand": async (ctx) => (await import("../src/lib/syna-agent/brand-chain")).runSinaBrandJob(ctx),
  /** Le logo, méthode des graphistes (24 novembre 2026) : une recherche d'esquisses, ou les logos finis des esquisses choisies. */
  "syna.logo.graphistes": async (ctx) => (await import("../src/lib/syna-agent/logo-graphistes-tache")).runLogoGraphistesJob(ctx),
  /** Une demande d'image du client, portée telle quelle à l'outil d'images avec les images dont il parle (22 décembre 2026). */
  "syna.image": async (ctx) => (await import("../src/lib/syna-agent/cerveau/images-demandees")).runSinaImageJob(ctx),
  /** Les trois angles de SINA : trois stratèges séparées, un juge à part, un lecteur qui ne sait rien. */
  "syna.angles": async (ctx) => differe(async () => (await import("../src/lib/syna-agent/angles-chain")).runSinaAnglesJob(ctx)),
  /** Les angles, méthode retenue le 28 novembre 2026 (réglage sina.angles.v2) : recherche, vérification, création, vérification. */
  "syna.angles.v2": async (ctx) => (await import("../src/lib/syna-agent/angles-v2/chaine")).runSinaAnglesV2Job(ctx),
  // SINA (#492), étape 7 : site codé d'après la maquette choisie (payant, plafonné au devis).
  "syna.mockup.code": async (ctx) => (await import("../src/lib/syna-agent/mockup-code/job")).runMockupCodeJob(ctx),
  // SINA (#492), étape 6 : thème sur mesure monté à la marque du client (textes et photos, payant, plafonné au devis).
  "syna.site": async (ctx) => differe(async () => (await import("../src/lib/syna-agent/custom-theme/site-job")).runSinaSiteJob(ctx)),
  // Ses dessins : il les attend, tout part en direct. Le vrai site (vingt à trente minutes) : les relectures partent en différé, à moitié prix.
  "syna.dessin": async (ctx) => { const lancer = async () => (await import("../src/lib/syna-agent/dessin/job")).runDessinJob(ctx); return (ctx.payload as { phase?: string }).phase === "site" ? differe(lancer) : lancer(); },
  "syna.custom.brand": async (ctx) => (await import("../src/lib/syna-agent/custom-theme/brand")).runCustomBrandJob(ctx),
  // SINA (#492), étape 6 : galerie de la fiche produit, créée d'après la vraie photo du produit (payant, plafonné au devis).
  "syna.product.gallery": async (ctx) => (await import("../src/lib/syna-agent/custom-theme/gallery")).runGalleryJob(ctx),
  // SINA (#492), étape 6 : thème du Studio monté à la marque du client (textes dans l'angle choisi et images, payant).
  "syna.studio.brand": async (ctx) => (await import("../src/lib/syna-agent/studio-brand")).runStudioBrandJob(ctx),
  // Le point du mois (engagement 1) : un seul appel au modèle le plus fort, en différé par l'appel lui-même.
  "syna.point-du-mois": async (ctx) => (await import("../src/lib/syna-agent/rendez-vous")).runPointDuMoisJob(ctx),
  // La relecture du site (engagement 5) : par le code seul, gratuite.
  "site.relecture": async (ctx) => (await import("../src/lib/sites/relecture")).runRelectureJob(ctx),
  "syna.posts.plan": async (ctx) => differe(async () => (await import("../src/lib/syna-agent/posts-plan")).runPostsPlanJob(ctx)),
  "strategy.prepare":async ctx=>(await import("../src/lib/marketing-strategy/bundle")).runStrategyBundle(ctx),
  "project.prepare": async (ctx) => (await import("../src/lib/preparation/engine")).runPreparation(ctx),

  /** Photos libres de droits (gratuites, contrôlées) avant toute image IA. */
  "stock.search": async (ctx) => findStockPhotos(ctx, ctx.payload.projectId, ctx.payload.n ?? 2),

  /** Tri des photos du produit, détourage et contrôle (ajout d'une photo, « Refaire le détourage »). */
  "cutout.run": async (ctx) => withAiDisabled("détourage interactif local gratuit, aucun devis IA accepté", async () => {
    // Ce job dédié provient de l’écran Produit ; les pipelines inclus appellent ensureCutouts directement.
    // Ne pas laisser un ancien payload, ou aiOff:false, réactiver le tri/contrôle visuel payant.
    const project = loadProject(ctx.payload.projectId);
    const list = ctx.payload.redo ? await redoCutout(ctx, project, ctx.payload.redo) : await ensureCutouts(ctx, project);
    return { valid: list.length, summary: cutoutSummary(project.id) };
  }),

  /** Jeu d'images : Image Engine V2 (composants locaux, photos libres, génération contrôlée). */
  "images.generate": async (ctx) => {
    const { runImageSetV2 } = await import("../src/lib/image-v2/set");
    return runImageSetV2(ctx,ctx.payload.projectId);
  },
  /** Ancienne image « studio » : désormais créée par l'IA (Image Engine V2, génération seule) ; sans IA, refus expliqué. */
  "image.single": async (ctx) => {
    const p = loadProject(ctx.payload.projectId);
    const { aiActiveFor } = await import("../src/lib/ai/access");
    const { TEXT_IMAGE_KINDS, imageV2Kind, NO_AI_IMAGES } = await import("../src/lib/image-v2/ai-only");
    if (!aiActiveFor(p.userId, p.id)) throw new UserFacingError(L(NO_AI_IMAGES.fr, NO_AI_IMAGES.en));
    if (TEXT_IMAGE_KINDS.has(ctx.payload.request?.kind)) return (await import("../src/lib/engine/ai-post-image")).generateAiPostImage(ctx,p.id,ctx.payload.request);
    const { runImageEngineV2 } = await import("../src/lib/image-v2/engine");
    const r = await runImageEngineV2(ctx, p.id, { kind: imageV2Kind(p.business === "services", ctx.payload.request?.kind ?? "scene"), count: 1, allowGenerate: true, noStock: true, maxCostEur: 1 });
    const delivery=await imageDelivery(p.id,r.outcomes.map(o=>o.assetId),{expected:1,reasons:r.outcomes.map(o=>o.reason)});
    return { outcomes: r.outcomes.map((o) => ({ verdict: o.verdict, assetId: o.assetId, origin: o.origin })), stoppedByCostCap: r.stoppedByCostCap,delivery };
  },
  /** Banque de vidéos : plans libres de droits (gratuit) ou plan filmé par l'IA (payant, prix accepté). */
  // This native royalty-free bank job never authorizes paid vision, even for old/forged payloads.
  "video.bank.stock": async (ctx) => withAiDisabled("Native free stock-video search without paid consent", async () => (await import("../src/lib/media/bank-video")).findBankClips(ctx, ctx.payload.projectId, ctx.payload.request)),
  "video.bank.ai": async (ctx) => {
    const r=await(await import("../src/lib/media/bank-video")).createBankClip(ctx,ctx.payload.projectId,ctx.payload.request);
    return {...r,delivery:await videoDelivery(ctx.payload.projectId,r.assetId)};
  },
  /** Onglet Images, « Tout par l'IA, de A à Z » : publication entière conçue par l'IA (moteur des Publications). */
  "image.ai_post": async (ctx) => (await import("../src/lib/engine/ai-post-image")).generateAiPostImage(ctx, ctx.payload.projectId, ctx.payload.request ?? {}),
  /** Publicités V2 : angles, textes contrôlés, créations composées (Image V2), barrière publicitaire. */
  "ads.v2": async (ctx) => {
    const { runAdEngineV2 } = await import("../src/lib/ads-v2/engine");
    const r = await runAdEngineV2(ctx, ctx.payload.projectId, ctx.payload.request ?? {});
    if(!ctx.payload.request?.copyOnly && !r.outcomes.some(o=>o.assetId))throw new UserFacingError(L("Aucune publicité n’a passé le contrôle : ","No ad passed the check: ")+r.outcomes.map(o=>o.reason).filter(Boolean).join(" ; ")+L(" Les essais et leur coût sont gardés, et aucune autre image n'est mise à la place."," Attempts and their cost are kept, and no other image is put in their place."));
    const delivery=ctx.payload.request?.copyOnly?undefined:await imageDelivery(ctx.payload.projectId,r.outcomes.map(o=>o.assetId),{expected:r.outcomes.length,reasons:r.outcomes.map(o=>o.reason)});
    // Images, textes à copier et plan d'essai réunis dans une campagne prête à lancer. Gratuit : un raté ici ne perd jamais ce qui est payé.
    let campagne: import("../src/lib/campaigns/reunir").CampagneReunie | null = null;
    if (!ctx.payload.request?.copyOnly) try { campagne = (await import("../src/lib/campaigns/reunir")).reunirEnCampagne(loadProject(ctx.payload.projectId), r, `campagne-${ctx.job.id}`); } catch (e) { console.warn("[publicités] campagne non réunie :", (e as Error).message); }
    return { ...(campagne ? { campagne } : {}), costMicro:r.costMicro, partial:r.outcomes.some(o=>!o.assetId), concepts: r.concepts.length, outcomes: r.outcomes.map((o) => ({ verdict: o.verdict, assetId: o.assetId, platform: o.platform, aspect: o.aspect, reason:o.reason })), stoppedByCostCap: r.stoppedByCostCap, stats: r.stats,delivery };
  },
  /** Image V2 : brief local, recherche multisource ou génération routée, barrière V2, bibliothèque, réutilisation. */
  "image.v2": async (ctx) => {
    const { runImageEngineV2 } = await import("../src/lib/image-v2/engine");
    const stockOnly=ctx.payload.request?.allowGenerate===false;
    const execute=()=>ctx.payload.nativeImageQuote?import('../src/lib/image-v2/native-approval').then(m=>m.runNativeImageGeneration(ctx)):runImageEngineV2(ctx,ctx.payload.projectId,ctx.payload.request);
    const r = stockOnly?await withAiDisabled('recherche gratuite de photos libres, sans devis IA accepté',execute):await execute();
    const p = loadProject(ctx.payload.projectId);
    // « Mets mon produit dans une scène » depuis l'atelier : chaque image inscrite dans « Mes créations ». AVANT le contrôle
    // de livraison, qui arrête la tâche quand aucune image n'est passée : une image refusée y est dite ratée, avec ce qu'elle a pris.
    if (ctx.payload.request?.atelier && !stockOnly) {
      const { inscrireCreation } = await import("../src/lib/atelier/journal");
      const { getAsset, assetMeta } = await import("../src/lib/library");
      const { mentionsDe } = await import("../src/lib/atelier/mentions");
      const n = Math.max(1, r.outcomes.length);
      for (const o of r.outcomes) {
        const a = o.assetId ? getAsset(o.assetId) : null;
        const [provider, ...model] = String(a ? assetMeta<{ imageV2?: { provider?: string } }>(a).imageV2?.provider ?? "openai" : "openai").split(":");
        inscrireCreation({ projectId: p.id, userId: p.userId, assetId: o.assetId ?? null, geste: "scene", mode: ctx.payload.request.atelier.mode ?? "ensemble", kind: "image", provider, model: model.join(":") || "image", costMicro: Math.round((r.costMicro ?? 0) / n), status: o.assetId ? "ok" : "rate", mentions: a ? mentionsDe(assetMeta(a)) : [] });
      }
    }
    // Reprise payée (1re image refusée par le contrôle) : annoncée au client, en % du budget IA.
    const { retryNotice } = await import("../src/lib/ai/budget-pct");
    const delivery=await imageDelivery(p.id,r.outcomes.map(o=>o.assetId),{expected:ctx.payload.request?.count??1,reasons:r.outcomes.map(o=>o.reason)});
    if(stockOnly)delivery.message+=' '+L('Recherche gratuite : vérifications locales et de licence, sans contrôle visuel IA.','Free search: local and licence checks, without AI visual review.');
    const tries = Math.max(1, ...r.outcomes.filter((o) => o.assetId).map((o) => o.attempts ?? 1));
    const notice = retryNotice(p.userId, p.id, tries, r.costMicro);
    return { outcomes: r.outcomes.map((o) => ({ verdict: o.verdict, assetId: o.assetId, origin: o.origin, score: o.score })), stoppedByCostCap: r.stoppedByCostCap, stats: r.stats, delivery, ...(notice ? { notice } : {}) };
  },

  /** Retouche par l'IA d'une photo livrée (publicité, publication) : seule la demande du client change, original gardé. */
  "image.edit": async (ctx) => {
    const { runNativePhotoEdit } = await import("../src/lib/image-v2/native-edit-approval");
    const r=await runNativePhotoEdit(ctx);
    return {...r,delivery:await imageDelivery(ctx.payload.projectId,[r.assetId])};
  },

  /** SEO & Copywriting V2 : stratégie, brief, rédaction (locale puis IA contrôlée), barrière SEO, document versionné. */
  "content.v2": async (ctx) => {
    const { runContentEngineV2 } = await import("../src/lib/seo-v2/engine");
    const r = ctx.payload.request?.type==='blog_article'
      ? await (await import('../src/lib/seo-v2/native-blog-consent')).runNativeBlog(ctx)
      : await runContentEngineV2(ctx, ctx.payload.projectId, ctx.payload.request);
    const articleId=ctx.payload.request?.type==='blog_article'&&r.docKey?(await import('../src/lib/seo-v2/blog')).blogIdFor(r.docKey):null;
    return { ...(articleId?{articleId}:{}),docKey: r.docKey, verdict: r.verdict, codes: r.codes, by: r.by, costMicro: r.costMicro, skipped: r.skipped, stoppedByCostCap: r.stoppedByCostCap, stats: r.stats, notes: r.notes.slice(0, 20), delivery: r.delivery };
  },
  /** Vidéo V2 : intention, stratégie, script, storyboard, plans, document éditable, rendu, barrière vidéo. */
  "video.v2": async (ctx) => {
    const { runVideoEngineV2 } = await import("../src/lib/video-v2/engine");
    const r = await runVideoEngineV2(ctx, ctx.payload.projectId, ctx.payload.request);
    let delivery;
    if(ctx.payload.request?.render===false){
      const {latestVideo}=await import("../src/lib/video-v2/store");
      if(!r.docKey||!latestVideo(ctx.payload.projectId,r.docKey))throw new UserFacingError(L("Aucune vidéo n'a été enregistrée. Ce qui est fait est gardé.","No video was saved. What's done is kept."));
      delivery={state:"document",message:L("La vidéo est enregistrée ; son fichier n'a pas été demandé.","The video is saved; its file wasn't requested.")};
    }else delivery=await videoDelivery(ctx.payload.projectId,r.videoAssetId);
    return { docKey: r.docKey, videoAssetId: r.videoAssetId, verdict: r.verdict, codes: r.codes, estimateMicro: r.estimateMicro, stoppedByCostCap: r.stoppedByCostCap, stats: r.stats, notes: r.notes.slice(0, 20),delivery };
  },
  /** Vidéo en scènes (création guidée) : image de départ puis plan filmé par le modèle vidéo de l'administration, vraies photos animées sans lui, ou plans libres ; montage du studio. */
  "video.scenario": async(ctx)=>{
    const {runSceneScenario}=await import("../src/lib/video-v2/three-scenes");
    return runSceneScenario(ctx,ctx.payload.projectId,ctx.payload.request);
  },
  "video.scenes": async (ctx) => {
    const { runThreeScenes, realThreeScenesDeps } = await import("../src/lib/video-v2/three-scenes");
    const { llmConfigured } = await import("../src/lib/ai/llm");
    const p = loadProject(ctx.payload.projectId);
    const { aiActiveFor } = await import("../src/lib/ai/access");
    // Plan des scènes écrit par l'IA seulement si l'IA est active pour ce projet (compte sans abonnement ou budget IA épuisé : aucun appel).
    const r = await runThreeScenes(ctx, p.id, ctx.payload.request, realThreeScenesDeps(ctx, { userId: p.userId, projectId: p.id }, { aiText: aiActiveFor(p.userId, p.id) && llmConfigured(),request:ctx.payload.request }));
    if (r.videoAssetId) (await import("../src/lib/atelier/journal")).inscrireVideoGuidee(p, { modele: ctx.payload.request?.modele, assetId: r.videoAssetId, docKey: r.docKey, filmes: r.filmes, taches: [ctx.job.id, ctx.payload.request?.approval?.scenarioJobId, ctx.payload.request?.repair?.rootJobId] });
    return { docKey: r.docKey, videoAssetId: r.videoAssetId, costMicro: r.costMicro, mode: r.mode, notes: r.notes,delivery:await videoDelivery(p.id,r.videoAssetId) };
  },
  /** Atelier : l'avant et l'après, deux vraies photos montées par le Studio (gratuit, aucune IA). */
  "atelier.avant-apres": async (ctx) => withAiDisabled("montage gratuit de deux vraies photos, aucun appel d'IA", async () => (await import("../src/lib/atelier/avant-apres")).runAvantApres(ctx)),
  /** Onglet Images : le fond retiré sur place (gratuit, aucune IA payante). */
  "image.detourer": async (ctx) => withAiDisabled("retrait du fond fait sur place, gratuit", async () => (await import("../src/lib/media/retouche-gratuite")).runDetourerImage(ctx)),
  /** Onglet Vidéos : les images du client montées avec une musique du Studio (gratuit, aucune IA). */
  "video.montage": async (ctx) => withAiDisabled("montage gratuit des images du client, aucun appel d'IA", async () => (await import("../src/lib/video-v2/montage-photos")).runMontagePhotos(ctx)),
  /** Vidéo V2 : nouveau rendu du document enregistré (local, gratuit), rangé dans la bibliothèque. */
  "video.v2.render": async (ctx) => {
    const { renderLatest } = await import("../src/lib/video-v2/engine");
    const r=await renderLatest(ctx, ctx.payload.projectId, ctx.payload.docKey, { expectedVersionId: ctx.payload.expectedVersionId });
    return {...r,delivery:await videoDelivery(ctx.payload.projectId,r.videoAssetId)};
  },
  /** Vidéo V2 : un seul plan remplacé (génération acceptée par le client), les autres plans intacts. */
  "video.v2.clip": async (ctx) => {
    const { regenerateClip } = await import("../src/lib/video-v2/engine");
    const r = await regenerateClip(ctx, ctx.payload.projectId, ctx.payload.docKey, ctx.payload.clipId, { approve: !!ctx.payload.approve, maxCostEur: ctx.payload.maxCostEur, instruction: ctx.payload.instruction });
    return { outcome: r.outcome, notes: r.notes };
  },

  "video.render": async (ctx) => {
    const projectId = ctx.job.project_id!;
    const r = await produceVideo(ctx, projectId, { format: ctx.payload.format, goal: ctx.payload.goal, useAiClip: !!ctx.payload.useAiClip, music: ctx.payload.music, url: ctx.payload.url, target: ctx.payload.target });
    const delivery=await videoDelivery(projectId,r.assetId);
    if (ctx.payload.attachPlan) attachVideoToPlan(ctx.payload.attachPlan, r.assetId);
    return {...r,delivery};
  },

  /** Script UGC à relire et modifier avant la génération. */
  "ugc.script": async (ctx) => writeUgcScript(ctx, ctx.job.project_id!, ctx.payload.options),
  // La vidéo UGC compte pour une vidéo UGC du forfait, une fois terminée (ses images et plans ne sont pas décomptés à part).
  "video.ugc": async (ctx) => {
    const r = await withQuotaScope("ugc", () => produceUgc(ctx, ctx.job.project_id!, { options: ctx.payload.options, script: ctx.payload.script }));
    return {...r,delivery:await videoDelivery(ctx.job.project_id!,r.assetId)};
  },

  /** Article de blog écrit (ou réécrit) par l'IA : 1 article du forfait, décompté une fois l'article enregistré. */
  "blog.write": async (ctx) => writeBlogArticle(ctx, ctx.job.project_id!, { topic: ctx.payload.topic, brief: ctx.payload.brief, articleId: ctx.payload.articleId, instruction: ctx.payload.instruction, keyword: ctx.payload.keyword, intent: ctx.payload.intent }),

  /** Logo : nouvelles pistes (IA, plusieurs minutes) ou application de la piste choisie. */
  "brand.fulllogo": async (ctx) => {
    // Ancienne action conservée, nouvelles créations routées vers les séries et droits communs.
    return handlers["brand.logo.v2"](ctx);
  },

  /** Logo V2 : territoires créatifs, construction hybride, barrière V2 (aucun mockup avant le choix). */
  "brand.logo.v2": async (ctx) => {
    const {runNativeLogo}=await import("../src/lib/logo-v2/native-consent");
    return runNativeLogo(ctx);
  },
  /** Logo V2 : nouvelle version d'un logo complet, demandée par le client (une image, coût accepté). */
  "brand.logo.v2.redraw": async (ctx) => {
    const {runNativeLogo}=await import("../src/lib/logo-v2/native-consent");
    return runNativeLogo(ctx);
  },
  /** Logo V2 choisi : décision du client, déclinaisons, système de marque. */
  "brand.logo.v2.choose": async (ctx) => {
    const { chooseLogoV2 } = await import("../src/lib/logo-v2/choose");
    return chooseLogoV2(ctx, ctx.payload.projectId, ctx.payload.assetId);
  },
  "brand.logo": async (ctx) => runLogoJob(ctx, ctx.payload.projectId, { proposalId: ctx.payload.proposalId ?? null, regenerate: !!ctx.payload.regenerate }),

  "brand.build": async (ctx) => {
    const b = await buildBrand(ctx, ctx.payload.projectId, { guidance: ctx.payload.guidance });
    return { name: b.name };
  },

  "copy.build": async (ctx) => withAiDisabled("rédaction native locale gratuite, aucun devis IA accepté", async () => {
    // Job autonome /copy ; le pipeline initial et les outils SYNA devisés restent distincts.
    const p = loadProject(ctx.payload.projectId);
    if (llmConfigured()) {
      const r = await aiShopCopyChecked({ userId: p.userId, projectId: p.id, jobId: ctx.job.id, usageKey: `${ctx.job.id}:copy` }, p, (m) => ctx.progress(0.5, m), (k, fn) => ctx.step(k, fn));
      remember(p.id, { kind: "artifact", key: "shop_copy", value: JSON.stringify(r.copy), source: "ai" });
      return r.qc;
    }
    remember(p.id, { kind: "artifact", key: "shop_copy", value: JSON.stringify(localCopy(p.product, p.brand!, p)), source: "local" });
    return { local: true };
  }),

  "shop.build": async (ctx) => buildShop(ctx, ctx.payload.projectId, { useAi: ctx.payload.useAi, engine: ctx.payload.engine, language: ctx.payload.language }),
  "shop.direction": async (ctx) => switchDirection(ctx, ctx.payload.projectId, ctx.payload.direction),
  /** Thème entièrement sur mesure (forfait Dominer) : plan, puis chaque section écrite par l'IA, Theme Check, nouvelle version. */
  "theme.custom": async (ctx) => buildCustomTheme(ctx, ctx.payload.projectId),

  /** Retouche du thème par conversation : opérations ciblées, nouvelle version. */
  "shop.chat": async (ctx) => {
    const { projectId, messageId, message, selection, attachments, page } = ctx.payload;
    const p = loadProject(projectId);
    // The explicit native Generate action is included in Dominer, not an unguarded paid chat retry.
    // Existing queued jobs predate the marker: their persisted native user message carries the same intent.
    const sectionGeneration=ctx.payload.sectionGeneration===true||!!one("SELECT 1 FROM chat_messages WHERE id=? AND project_id=? AND job_id=? AND role='user' AND (content LIKE '✨ Générer : %' OR content LIKE '✨ Generate : %')",messageId,projectId,ctx.job.id);
    if(sectionGeneration){
      const owner=one<{id:string;role:'client'|'admin'}>('SELECT id,role FROM users WHERE id=?',p.userId);
      if(!owner)throw new UserFacingError('Compte du projet introuvable.');
      assertSectionGeneration(owner,projectId);
      assertAiAllowed(owner.id,projectId);
    }
    const cur = currentTheme(projectId);
    if (!cur) throw new UserFacingError(L("Créez d'abord la boutique.", "Create the store first."));
    const history = all<{ role: string; content: string }>("SELECT role, content FROM chat_messages WHERE project_id = ? AND thread = 'shop' AND id != ? ORDER BY created_at DESC LIMIT 10", projectId, messageId).reverse();
    const atts = (attachments as string[]).map((aid) => getAsset(aid)).filter((a): a is Asset => !!a && a.project_id === projectId);
    ctx.progress(0.1, L("Lecture de la demande", "Reading the request"));
    let reply: string;
    let ops: ThemeOp[] = [];
    let revert = false;
    let switchTo: string | undefined;
    let mode: "ai" | "local" = "local";
    const owner = one<{ id: string; role: "client" | "admin" }>("SELECT id, role FROM users WHERE id = ?", p.userId);
    const customSectionsAllowed = !!owner && sectionGenerationAllowed(owner, p.id);
    // Image désignée + image jointe : l'emplacement exact (réglage *_asset) est retrouvé sans IA.
    const firstMedia = atts.find((a) => a.kind === "image" || a.kind === "video" || a.kind === "logo");
    const mediaTarget = firstMedia && isMediaSelection(selection) ? mediaTargetOf(cur.spec, selection, firstMedia.kind === "video" ? "video" : "image") : null;
    const mediaFileOf = (assetId: string) => {
      const a = getAsset(assetId);
      return a && a.project_id === projectId ? { filename: themeFileName(a, a.role ?? "media") } : null;
    };
    // Le moteur local d'abord : une retouche simple qu'il sait faire à coup sûr ne consomme aucun crédit IA.
    const quick = llmConfigured() ? localFirst(cur.spec, message, selection, atts.map((a) => ({ assetId: a.id, name: a.name, kind: a.kind })), p.business, mediaFileOf, projectKind(p)) : null;
    if (quick) {
      reply = `${quick.reply}\n\n${L("⚡ Fait par le Studio, sans IA : rien n'a été dépensé.", "⚡ Done by the Studio, without AI: nothing was spent.")}`;
      ops = quick.ops;
      revert = quick.revert;
      switchTo = quick.direction;
    } else if (llmConfigured()) {
      mode = "ai";
      const r = await ctx.step("ai", () =>
        aiThemeChat({ userId: p.userId, projectId, jobId: ctx.job.id, usageKey: `${ctx.job.id}:chat` }, p, cur.spec, {
          message,
          selection: selection && mediaTarget ? { ...selection, mediaKey: mediaTarget.key, mediaBlock: mediaTarget.block } : selection,
          attachments: atts.map((a) => ({ assetId: a.id, name: a.name, image: a.kind === "image" ? assetData(a) : undefined })),
          page: page || "index",
          history,
        }),
      );
      reply = r.reply;
      ops = r.ops;
      revert = r.revert;
      // Filet de sécurité : remplacement demandé sur une image désignée mais oublié par l'IA.
      if (mediaTarget && firstMedia && !revert && REPLACE_INTENT.test(message) && !ops.some((o) => o.op === "use_media")) {
        ops.push({ op: "use_media", template: mediaTarget.template, section: mediaTarget.section, ...(mediaTarget.block ? { block: mediaTarget.block } : {}), key: mediaTarget.key, assetId: firstMedia.id });
      }
      // Sections sur mesure écrites par l'IA : forfait Dominer seulement (sinon : sections de la bibliothèque).
      if (ops.some((o) => o.op === "custom_section") && !customSectionsAllowed) {
        ops = ops.filter((o) => o.op !== "custom_section");
        reply += L(
          "\n\nUne partie de la demande demandait une section sur mesure écrite par l'IA : elle est incluse dans le forfait Dominer. J'ai fait le reste avec les sections de la bibliothèque.",
          "\n\nPart of the request needed a custom section written by AI: it's included in the Dominate plan. I did the rest with the library sections.",
        );
      }
      // Préférences DÉDUITES par l'IA de la demande du client : provenance honnête (déduction, priorité inférieure).
      for (const m of r.remember) remember(projectId, { kind: "preference", key: m.key, value: m.value, scope: m.scope, source: "ai", status: "inferred", origin: "inference" });
    } else {
      const media = localMediaReplace(cur.spec, message, selection, atts.map((a) => ({ assetId: a.id, name: a.name, kind: a.kind })));
      if (media) {
        reply = media.reply;
        ops = media.ops;
      } else {
        const r = localThemeCommand(cur.spec, message, selection, p.business, projectKind(p));
        reply = r.reply;
        ops = r.ops;
        revert = r.revert;
        switchTo = r.direction;
      }
    }
    ctx.progress(0.7, L("Application des modifications", "Applying the changes"));
    let versionId: string | null = null;
    let applied: string[] = [];
    let rejected: { reason: string }[] = [];
    if (revert) {
      const versions = listThemeVersions(projectId);
      const prev = versions.find((v) => v.id === cur.version.parent_id) ?? versions[1];
      if (!prev) reply = L("Il n'y a pas de version précédente.", "There is no previous version.");
      else {
        const old = themeVersion(projectId, prev.id)!;
        versionId = saveThemeVersion(projectId, old.spec, L(`Retour à la version ${prev.number}`, `Back to version ${prev.number}`), "user").id;
        applied = [L(`Version ${prev.number} restaurée`, `Version ${prev.number} restored`)];
      }
    } else if (switchTo) {
      const r = await switchDirection(ctx, projectId, switchTo as any);
      versionId = r.versionId;
      applied = [`Direction ${switchTo}`];
    } else if (ops.length) {
      const targeted = new Set<string>();
      if (selection) targeted.add(`${selection.template}:${selection.section}`);
      assertRepairableConversation(projectId,cur.spec,ops);
      const res = applyOps(cur.spec, ops, { targeted, mediaFile: mediaFileOf, storeKind: projectKind(p) });
      let next = res.spec;
      applied = res.applied;
      let refused = res.rejected;
      // Auto-correction : l'IA reçoit les motifs exacts des refus et propose des opérations corrigées (une passe).
      if (mode === "ai" && refused.length) {
        try {
          ctx.progress(0.8, L("Correction des opérations refusées", "Fixing the rejected operations"));
          const fix = await ctx.step("repair", () => aiRepairOps({ userId: p.userId, projectId, jobId: ctx.job.id, usageKey: `${ctx.job.id}:repair` }, p, next, { request: message, page: page || "index", rejected: refused }));
          // Même règle de forfait pour la passe de correction que pour la première réponse.
          if (!customSectionsAllowed) fix.ops = fix.ops.filter((o) => o.op !== "custom_section");
          if (fix.ops.length) {
            assertRepairableConversation(projectId,next,fix.ops);
            const again = applyOps(next, fix.ops, { targeted, mediaFile: mediaFileOf, storeKind: projectKind(p) });
            if (again.applied.length && !validateSpec(again.spec).length) {
              next = again.spec;
              applied = [...applied, ...again.applied];
              refused = again.rejected;
              ops = [...ops, ...fix.ops];
            }
          }
        } catch (e) {
          if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
          console.warn("[chat] auto-correction indisponible :", (e as Error).message);
        }
      }
      rejected = refused.map((x) => ({ reason: x.reason }));
      const problems = validateSpec(next);
      if (problems.length) throw new PermanentError(L(`Cette modification casserait le thème, elle n'est donc pas appliquée : ${problems.join(" ; ")}`, `This change would break the theme, so it isn't applied: ${problems.join("; ")}`));
      if (applied.length) {
        versionId = saveThemeVersion(projectId, next, `${message.slice(0, 120)}`, mode === "ai" ? "ai" : "user", { applied, rejected: refused.map((x) => x.reason) }).id;
        for (const op of ops) if (op.op === "use_media") addUsage(op.assetId, "theme_section", `${op.template}:${op.section}`, L("Section de boutique", "Store section"));
      }
    }
    // Jamais de fausse affirmation : l'IA décrit ce qu'elle compte faire ; seul ce qui a été appliqué et validé est
    // annoncé comme fait (rien d'appliqué → on le dit ; en partie → on le dit, avec ce qui ne l'a pas été).
    const note = honestChatNote({ reply, mode, revert, opsCount: ops.length + (switchTo ? 1 : 0), applied, rejected: rejected.map((r) => r.reason) });
    run("INSERT INTO chat_messages (id, project_id, thread, role, content, theme_version_id, job_id, created_at) VALUES (?,?,?,?,?,?,?,?)", `${messageId}-r`, projectId, "shop", "assistant", note.trim(), versionId, ctx.job.id, now());
    return { versionId, applied, rejected, mode };
  },

  "calendar.plan": async (ctx) => createContentPlan(ctx, ctx.payload.projectId, ctx.payload.params),

  /** Régénère le texte et/ou le visuel d'une publication. */
  "post.regenerate": async (ctx) => {
    const { postId, instruction, part } = ctx.payload;
    const post = one<any>("SELECT * FROM posts WHERE id = ?", postId);
    if (!post) throw new PermanentError(L("Publication introuvable.", "Post not found."));
    if (["published", "publishing"].includes(post.status)) throw new UserFacingError(L("Une publication déjà envoyée ne peut pas être régénérée.", "A post that has already been sent cannot be regenerated."));
    const p = loadProject(post.project_id);
    if (part !== "media") {
      if (!llmConfigured()) throw new UserFacingError(L("La réécriture des légendes nécessite l'IA : elle est disponible avec l'abonnement et l'IA connectée.", "Rewriting captions requires AI: it is available with a subscription and a connected AI provider."));
      let n = 0;
      const r = await rewritePostChecked(post, p, (fix) => aiRewritePost({ userId: p.userId, projectId: p.id, jobId: ctx.job.id, usageKey: `${ctx.job.id}:rewrite${n++ ? `:${n}` : ""}` }, p, post, fix ?? instruction ?? ""));
      const brief = { ...json<any>(post.brief, {}), claims: r.claims?.length ? r.claims : undefined };
      run("UPDATE posts SET title = ?, caption = ?, hashtags = ?, brief = ?, error = ?, status = CASE WHEN status = 'scheduled' THEN 'review' ELSE status END, updated_at = ? WHERE id = ?", r.title, r.caption, r.hashtags.join(" "), JSON.stringify(brief), r.claims?.length ? L(`À vérifier avant publication : ${r.claims.join(", ")}`, `Check before publishing: ${r.claims.join(", ")}`) : null, now(), postId);
    }
    if (part !== "text") {
      // Images finales 100 % IA : le nouveau visuel est créé par l'IA (direction artistique du client, vrai produit en
      // référence, textes contrôlés). Sans IA active : refus expliqué, jamais une mise en page du studio à la place.
      const { aiActiveFor } = await import("../src/lib/ai/access");
      if (!aiActiveFor(p.userId, p.id)) throw new UserFacingError(L("Cette image se crée avec l'IA, et l'IA n'est pas active pour ce projet (forfait, budget ou service d'IA). Rien n'est mis à la place.", "This image is created with AI, and AI isn't active for this project (plan, budget or AI service). Nothing is put in its place."));
      const { realSocialDeps, aiPostEstimate } = await import("../src/lib/social-v2/deps");
      const visual = json<any>(post.brief, {});
      const brief = { id: post.id, network: post.network, format: post.format ?? "feed", title: post.title ?? "", caption: post.caption ?? "", pillar: visual.pillar ?? null, objective: visual.objective ?? null, headline: quotedHeadline(instruction) || visual.headline || post.title || p.product.name, scheduled_at: post.scheduled_at ?? null, subject: visual.subject ?? null, request: instruction || undefined };
      const r = await realSocialDeps(ctx, p, true).aiPost!(p, brief as never, { allowPaid: true, maxCostEur: aiPostEstimate() / 1e6 } as never);
      if (!r.assetId) throw new UserFacingError(r.note ?? L("L'image n'a pas passé la vérification : rien n'est remplacé.", "The image didn't pass the check: nothing is replaced."));
      run("UPDATE posts SET media = ?, status = CASE WHEN status = 'scheduled' THEN 'review' ELSE status END, updated_at = ? WHERE id = ?", JSON.stringify([r.assetId]), now(), postId);
      addUsage(r.assetId, "post", postId, L("Publication", "Post"));
    }
    return { ok: true };
  },

  /**
   * Publication programmée : transition atomique scheduled → publishing,
   * vérification anti-doublon côté plateforme, puis publication.
   */
  /** Social V2 — niveau 2 : production d'un lot (payante seulement avec l'estimation acceptée, dans le plafond). */
  "social.v2.produce": async (ctx) => (ctx.payload.pilote ? differePilote : <T,>(f: () => Promise<T>) => f())(async () => {
    const { produceBatch } = await import("../src/lib/social-v2/production");
    const { realSocialDeps } = await import("../src/lib/social-v2/deps");
    const { aiActiveFor } = await import("../src/lib/ai/access");
    const p = loadProject(ctx.payload.projectId);
    const deps = realSocialDeps(ctx, p, aiActiveFor(p.userId, p.id));
    const result=await ctx.step("produce", () => produceBatch(p, ctx.payload.ids ?? [], deps, { expectedInputs:ctx.payload.expectedInputs,allowPaid: !!ctx.payload.allowPaid, maxCostEur: Number(ctx.payload.maxCostEur ?? 0), approvedEstimateMicro: ctx.payload.approvedEstimateMicro ?? null, distinctImages: ctx.payload.distinctImages ?? null, aiImages: ctx.payload.aiImages ?? null, aiBackground: !!ctx.payload.aiBackground, replace: !!ctx.payload.replace, neuf: !!ctx.payload.neuf, replaceFrom: ctx.payload.replaceFrom ?? null, batchSize: ctx.payload.batchSize ?? undefined, progress: (done, total) => ctx.progress(total ? Math.min(.95,.95*done/total) : 0, L(`Visuel ${Math.min(done + 1, total)} sur ${total}`, `Visual ${Math.min(done + 1, total)} of ${total}`)) }));
    if(!result.produced&&!result.failed&&!ctx.payload.replace){const{preservedApprovedDelivery}=await import('../src/lib/social-v2/preserved-delivery');const preserved=await preservedApprovedDelivery(p,ctx.payload.ids??[]);if(preserved)return{...result,alreadySatisfied:preserved.length,preserved,unchanged:true,partial:false,notice:L('Publications déjà approuvées : versions conservées sans nouvelle production.','Already approved posts: versions kept without new production.')};}
    if(!result.produced)throw new UserFacingError([...new Set(result.notes)].join(" ")||L("Aucune publication n'attendait d'image ; ce qui est fait est gardé.","No post was waiting for an image; what's done is kept."));
    return {...result,partial:!!(result.failed||result.skipped)};
  }),
  "post.publish": async (ctx) => {
    // Social Engine V2 : prise en charge atomique, version approuvée, journal des tentatives, état incertain en cas
    // de réponse perdue (jamais de nouvel envoi à l'aveugle). Le résultat est enregistré sur la publication.
    const { publishOne } = await import("../src/lib/social-v2/scheduler");
    const { realPublisher } = await import("../src/lib/social-v2/deps");
    ctx.progress(0.3, L("Envoi de la publication", "Sending the post"));
    const r = await publishOne(ctx.payload.postId, realPublisher);
    return r.outcome === "skipped" ? { skipped: r.detail } : r;
  },

  "files.classify": async (ctx) => {
    const projectId = ctx.payload.projectId;
    const p = loadProject(projectId);
    const job=getJob(ctx.job.id);
    if(!job||job.type!=='files.classify'||job.user_id!==p.userId||job.project_id!==projectId||ctx.job.user_id!==job.user_id||ctx.job.project_id!==job.project_id)throw new HttpError(404,"Projet introuvable.");
    // Rangement gratuit, par règles locales : les noms sont conservés et aucun appel à l'IA n'est possible ici.
    return withAiDisabled("classement natif gratuit par règles locales, noms conservés", async () => {
      return sortProjectFiles(projectId, p.userId);
    });
  },

  "canva.send": async (ctx) => {
    const a = getAsset(ctx.payload.assetId);
    if (!a) throw new PermanentError(L("Média introuvable.", "Media not found."));
    return sendToCanva(ctx.job.user_id, a);
  },
  "canva.import": async (ctx) => {
    const a = getAsset(ctx.payload.assetId);
    if (!a) throw new PermanentError(L("Média introuvable.", "Media not found."));
    return { assets: await importFromCanva(ctx.job.user_id, a, ctx.payload.format ?? "png") };
  },


  "shopify.push": async (ctx) => {
    const { projectId, parts } = ctx.payload as { projectId: string; parts: ("theme" | "product" | "pages")[] };
    const c0 = boutiqueDuProjet(ctx.job.user_id, projectId);
    if (!c0) throw new PermanentError(L("Connectez votre boutique Shopify dans l'onglet Connexions.", "Connect your Shopify store in the Connections tab."));
    // Boutique reliée par l'application du client : un jeton frais avant l'envoi (recherche 04, 22 novembre 2026).
    const c = await jetonFrais(c0 as typeof c0 & { expires_at?: number | null; meta?: string | null });
    // Le forfait d'abord : sur Starter, ni thème, ni collections, ni pages ; c'est dit avant tout envoi.
    if (parts.includes("theme")) { const refus = forfaitRefuse(await lireForfait(c).catch(() => null)); if (refus) throw new PermanentError(refus); }
    const cur = currentTheme(projectId);
    if (!cur) throw new PermanentError(L("Aucune boutique à installer.", "No store to install."));
    // Contrôles du CMS Engine V2 AVANT tout envoi (même export que le bouton « Exporter ») : un export refusé
    // n'est jamais envoyé vers la boutique réelle.
    const checked = await ctx.step("cms-v2-check", async () => {
      const { exportAndRecord } = await import("../src/lib/cms-v2/record");
      const r = await exportAndRecord({ id: projectId, userId: ctx.job.user_id }, { spec: withStudioProducts(withContenus(cur.spec, projectId), projectId), number: cur.version.number, id: cur.version.id }, "shopify", contentLang() === "en" ? "en" : "fr", { jobId: ctx.job.id });
      return { verdict: r.verdict, message: r.message, issues: r.issues };
    });
    if (checked.verdict === "REJECTED") throw new PermanentError(`${L("Envoi bloqué par le contrôle de l'export Shopify : ", "Sending blocked by the Shopify export check: ")}${checked.message}`);
    const out: Record<string, unknown> = { cmsCheck: checked.verdict };
    // Produits du Studio (onglet « Catalogue ») : envoi avec toutes les variantes, références et stocks, correspondances
    // conservées (mise à jour sans doublon, stock vendu dans la boutique jamais écrasé). Sinon, le produit de la boutique.
    if (parts.includes("product") && hasStudioProducts(projectId)) out.catalog = await ctx.step("catalog", async () => {
      ctx.progress(0.1, L("Envoi des produits du Studio vers Shopify", "Sending the Studio products to Shopify"));
      const r = await syncProducts(projectId, shopifyConnector({ shop: c.external_id, token: decrypt(c.access_token) ?? "", apiVersion: getSetting("shopify.apiVersion") || undefined }));
      // Publiés sur la boutique en ligne : sans cela, ils restent invisibles pour les acheteurs.
      const ids = r.lines.filter((l) => l.remoteId && ["created", "updated", "linked", "unchanged"].includes(l.action)).map((l) => l.remoteId!);
      const publication = await publierSurLaBoutique(c, ids).catch((e) => ({ publies: 0, erreurs: [String((e as Error)?.message ?? e).slice(0, 200)] }));
      return { ...r.counts, publies: publication.publies, ...(publication.erreurs.length ? { erreursPublication: publication.erreurs } : {}) };
    });
    else if (parts.includes("product")) out.product = await ctx.step("product", async () => (ctx.progress(0.1, L("Création des produits dans Shopify", "Creating the products in Shopify")), pushCatalog(c, cur.spec, (d, t) => ctx.progress(0.1 + (d / t) * 0.35, L(`Produit ${d}/${t} envoyé`, `Product ${d}/${t} sent`)))));
    if (parts.includes("pages")) out.pages = await ctx.step("pages", async () => (ctx.progress(0.5, L("Création des pages", "Creating the pages")), pushPages(c, cur.spec)));
    // Les menus du site et les pages légales de Shopify (une page légale avec un trou attend, elle n'est jamais envoyée).
    if (parts.includes("pages")) out.menus = await ctx.step("menus", async () => pushMenus(c, cur.spec));
    if (parts.includes("pages")) out.policies = await ctx.step("policies", async () => pushPolicies(c, avecTextesDuProjet(projectId, cur.spec)));
    if (parts.includes("theme")) out.theme = await ctx.step("theme", async () => (ctx.progress(0.8, L("Installation du thème (non publié)", "Installing the theme (unpublished)")), pushTheme(c, projectId, cur.version.id, cur.spec.name)));
    // SEO des fiches : envoyé / accepté / refusé / inconnu, jamais présenté comme vérifié.
    const seo = out.product ? seoSummary((out.product as { seo: Record<string, SeoPushResult> }).seo) : null;
    if (seo) (out as Record<string, unknown>).seoStatus = seo.counts;
    notify(ctx.job.user_id, projectId, L("Envoi vers Shopify terminé", "Sending to Shopify complete"), [Object.keys(out).filter((k) => k !== "seoStatus").join(", "), seo?.text].filter(Boolean).join(" · "), "success", "boutique");
    return out;
  },
};

export const HANDLER_TYPES = Object.keys(handlers);

// Orchestration (phase 3B) : chaque action du studio devient un petit plan (ses seules étapes), routé, tracé et
// repris sans rien repayer ; le moteur existant reste l'exécuteur (aucune logique dupliquée).
for (const action of Object.keys(ACTION_STEPS)) if (handlers[action]) handlers[action] = orchestrated(action, handlers[action]);

// Recheck current rights even for jobs queued before a downgrade.
for (const action of Object.keys(handlers)) {
  const execute = handlers[action];
  handlers[action] = async ctx => withAccessScope({ userId: ctx.job.user_id, projectId: ctx.job.project_id ?? undefined, kind:"worker" }, async () => {
    assertJobScope({ userId: ctx.job.user_id, projectId: ctx.job.project_id, payload: ctx.payload, parentId: ctx.job.parent_id, dependsOn: json<string[]>(ctx.job.depends_on, []) });
    assertJobEntitlements(action, ctx.job.project_id, ctx.payload);
    const pid = ctx.job.project_id;
    // La conversation de SYNA n'est pas une création : elle doit pouvoir réfléchir et re-préparer un angle périmé.
    // Chaque création qu'elle lance (tâche ou appel payant) garde son propre contrôle de fraîcheur de la stratégie.
    if (action === "syna.agent") return execute(ctx);
    const selected = pid ? jobStrategy(pid, action, ctx.payload, true) : null;
    if (pid && Object.hasOwn(ctx.payload, "strategyVersion") && ctx.payload.strategyVersion !== (selected?.id ?? null) && !ctx.payload.strategyAwaitingChoice) {
      throw new HttpError(409, L("Votre angle a changé. Relisez cette tâche et confirmez-la avant de la relancer.", "Your angle changed. Review this task and confirm it before running it again."), "strategy_changed");
    }
    return pid ? withStrategyScope(pid, () => execute(ctx), selected) : execute(ctx);
  });
}
