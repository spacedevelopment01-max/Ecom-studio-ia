import { modeleVideo, offreQuiManque, OFFRE_MAX } from "@/lib/atelier/modeles-videos";
import {strategyStamp} from "@/lib/strategy-consumption";
import { withCommunicationRequest } from "@/lib/marketing-strategy/communication-route";
import { strategyVisibilitySql } from "@/lib/marketing-strategy/visibility";
import { assertAdvertising } from "@/lib/job-entitlements";
import {assertCanSpend} from "@/lib/billing";
import crypto from "node:crypto";
import {latestVideo} from "@/lib/video-v2/store";
import { z } from "zod";
import { getAsset,assetMeta } from "@/lib/library";
import { hasUncertainVideoReceipt } from "@/lib/video-v2/receipts";
import { devisVideoGuidee } from "@/lib/video-v2/guided-quote";
import { saveGuidedScenario,savedGuidedScenarios,approveVideoScenario,readVideoApproval,sceneApprovalRequest,guidedRunKey,videoScope } from "@/lib/video-v2/approval";
import { localScenePlan,ApprovedScenePlanSchema,approvedScenePlan,phraseTropLongue,type ScenePlan } from "@/lib/video-v2/three-scenes";
import { VideoEditorialSchema } from "@/lib/video-v2/editorial";
import { HttpError } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { all, json, one } from "@/lib/db";
import { enqueue } from "@/lib/jobs";
import { L } from "@/lib/i18n-server";
import { pourLeClient } from "@/lib/ai/phrase-pour-le-client";
import { aiActiveFor } from "@/lib/ai/access";
import { projectRights, requirePlan } from "@/lib/plan-gates";
import { aiPostProbableMicro, estimateMicro } from "@/lib/ai/estimate";
import { aiPostMaxMicro, wanClipMaxMicro } from "@/lib/ai/media-providers";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { resolveSubject, subjectOptions } from "@/lib/creative-subject";
import { quoteScenes, SCENE_LIMITS, type ThreeScenesRequest } from "@/lib/video-v2/three-scenes";
import { loadCreativeMemory } from "@/lib/video-v2/creative-memory";
import { faconsDeFilmer } from "@/lib/video-v2/scene-generation";
import { voiceAvailable } from "@/lib/video-v2/voice";
import type { Project } from "@/lib/projects";

import { confirmPhotoRights } from "@/lib/video-v2/journal";
export const runtime = "nodejs";

const Subject = z.discriminatedUnion("kind", [z.object({ kind: z.literal("product"), key: z.string().min(1).max(80) }), z.object({ kind: z.literal("service"), name: z.string().min(1).max(160) })]);
const Req = z.object({
  mode:z.enum(["ai","stock"]).optional(),
  generation:z.enum(["direct","reference","staged"]).default("direct"),
  purpose:z.literal("site").optional(),initialSlot:z.string().max(100).optional(),
  sceneImages:z.array(z.object({assetId:z.string().max(80),use:z.enum(["reuse","reference"])}).nullable()).max(6).optional(),
  as: z.enum(["post", "ad"]),
  subject: Subject.optional(),
  editorial:VideoEditorialSchema.optional(),
  request: z.string().max(12000).optional(),
  aspect: z.enum(["9:16", "16:9", "1:1", "4:5"]).default("9:16"),
  scenes: z.number().int().min(SCENE_LIMITS.scenes[0]).max(SCENE_LIMITS.scenes[1]).default(3),
  totalS: z.number().int().min(SCENE_LIMITS.totalS[0]).max(SCENE_LIMITS.totalS[1]).default(15),
  music: z.boolean().default(true),
  /** Modèle prêt de l'atelier (« Le déballage »…) : il fixe le geste de caméra, jamais de main ni de personne. */
  modele: z.enum(["tourne", "cadeau", "deballage", "vraie-vie", "details", "offre", "pub-15"]).optional(),
  /** « L'offre du moment » : l'offre et sa date de fin, écrites par le client ; le Studio les pose mot pour mot. */
  offre: z.string().trim().max(OFFRE_MAX).optional(),
  offreFin: z.string().trim().max(70).optional(),
});

/**
 * Devis au COÛT PROBABLE (une image et un plan par scène, un essai), montré en % du budget IA du mois ; `capMicro` :
 * plafond de la tâche (coûts maximaux, reprises comprises), jamais montré comme prix.
 */
const quote = devisVideoGuidee;

/** Vidéos en scènes déjà faites (création guidée et création du projet), avec leur sujet et leur demande. */
function list(projectId: string) {
  const seen = new Set<string>();
  return all<{ id: string; meta: string; created_at: number }>(`SELECT id, meta, created_at FROM assets WHERE project_id = ? AND ${strategyVisibilitySql(projectId,"asset","assets.id")} AND role = 'video' AND deleted_at IS NULL AND json_extract(meta, '$.scenes') IS NOT NULL ORDER BY created_at DESC LIMIT 40`, projectId).map((r) => {
    const m = json<any>(r.meta, {});
    // Un MP4 rendu n'est pas une création validée : conserver les limites du worker jusque dans la carte client.
    const notes = Array.isArray(m.creative?.notes) ? m.creative.notes.filter((s: unknown) => typeof s === "string") : [];
    const unchecked = Array.isArray(m.finalCheck?.summary?.unchecked) ? m.finalCheck.summary.unchecked.filter((s: unknown) => typeof s === "string") : [];
    const issues = Array.isArray(m.finalCheck?.summary?.issues) ? m.finalCheck.summary.issues.map((i: any) => String(i.detail || i.label || "")) : [];
    const warnings = [...notes, ...issues, ...unchecked.map((s: string) => L(`Non vérifié : ${s}`, `Not checked: ${s}`))];
    if (!m.finalCheck?.summary) warnings.push(L("Contrôle du fichier final indisponible : résultat à vérifier.", "Final file check unavailable: review this result."));
    return { id: r.id, url: `/api/files/${r.id}`, affiche: getAsset(r.id)?.thumb_key ? `/api/files/${r.id}?thumb=1` : null, docKey: m.videoV2?.docKey ?? null, aspect: m.format ?? null, durationS: m.videoV2?.durationS ?? null, purpose:m.scenes?.purpose,initialSlot:m.scenes?.initialSlot,as: m.scenes?.as ?? "post", mode: m.scenes?.mode ?? null, subject: m.scenes?.subject?.name ?? null, request: m.scenes?.request ?? null, music: m.scenes?.music !== false, reviewRequired: true, warnings: [...new Set(warnings)], at: r.created_at };
  }).filter((v) => !v.docKey || (!seen.has(v.docKey) && !!seen.add(v.docKey))); // dernier rendu de chaque vidéo seulement
}

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  const scenarios=all<{id:string;result:string;payload:string}>("SELECT id,result,payload FROM jobs WHERE project_id=? AND type='video.scenario' AND status='done' ORDER BY created_at DESC LIMIT 4",p.id).flatMap(j=>{
    const payload=json<{request:ThreeScenesRequest}>(j.payload,{} as never),result=json<{scope:string;scenario:ScenePlan}>(j.result,{} as never);
    if(!result.scenario || result.scope!==videoScope(p,sceneApprovalRequest(payload.request))) return [];
    const q=quote(p,payload.request),spent=one<{cost:number}>("SELECT COALESCE(SUM(cost),0) cost FROM ai_calls WHERE job_id=?",j.id)?.cost??0;
    const signed=approveVideoScenario(p,sceneApprovalRequest(payload.request),result.scenario,Math.max(0,q.capMicro-spent),{quoteTotalMicro:q.capMicro,retakeMicro:q.oneSceneRetakeMicro,scenarioJobId:j.id});
    return [{...q,request:payload.request,scenarioJobId:j.id as string|undefined,scenario:result.scenario,approvalToken:signed.token}];
  });
  for(const saved of savedGuidedScenarios(p)){const q=quote(p,saved.request);const signed=approveVideoScenario(p,sceneApprovalRequest(saved.request),saved.scenario,q.capMicro,{quoteTotalMicro:q.capMicro,retakeMicro:q.oneSceneRetakeMicro,scenarioJobId:saved.scenarioJobId});scenarios.unshift({...q,request:saved.request,scenarioJobId:saved.scenarioJobId,scenario:saved.scenario,approvalToken:signed.token});}
  // Un scénario dont la vidéo est faite, ou se fait, n'est plus à reprendre : la carte restait affichée au-dessus de la vidéo.
  const filmes=all<{payload:string}>("SELECT payload FROM jobs WHERE project_id=? AND type='video.scenes' AND status IN ('done','queued','running','paused') ORDER BY created_at DESC LIMIT 60",p.id).map(j=>json<{request?:ThreeScenesRequest}>(j.payload,{}).request?.approval);
  const aReprendre=scenarios.filter(x=>!filmes.some(f=>!!f&&((!!x.scenarioJobId&&f.scenarioJobId===x.scenarioJobId)||JSON.stringify(f.scenario)===JSON.stringify(x.scenario))));
  const derniereEcriture=one<{id:string;status:string;error:string|null}>("SELECT id,status,error FROM jobs WHERE project_id=? AND type='video.scenario' ORDER BY created_at DESC,rowid DESC LIMIT 1",p.id);
  return ok({ ecritureRatee:derniereEcriture?.status==="failed"?{id:derniereEcriture.id,raison:pourLeClient(derniereEcriture.error)}:null,scenarios:aReprendre,drafts:all<{id:string;error:string;payload:string;created_at:number}>("SELECT id,error,payload,created_at FROM jobs WHERE project_id=? AND type='video.scenes' AND status='failed' ORDER BY created_at DESC LIMIT 4",p.id).map(j=>{const payload=json<{request:ThreeScenesRequest;agentVideoGenerationQuote?:unknown}>(j.payload,{} as never),r=payload.request,repairBlocked=!!(payload.agentVideoGenerationQuote||r?.quotedGeneration);const key=r?guidedRunKey(p,r):null;const docKey=key?`vid:${crypto.createHash("sha256").update(key).digest("hex").slice(0,20)}`:null;const saved=docKey?latestVideo(p.id,docKey):null;if(saved?.version.renderedAssetId && saved.version.createdAt>=j.created_at)return null;return {docKey:saved?docKey:null,id:j.id,error:pourLeClient(j.error),purpose:r?.purpose,initialSlot:r?.initialSlot,generation:r?.generation,scenes:r?.scenes??3,as:r?.as??"ad",repairBlocked,used:!!r?.repair || !!one("SELECT 1 FROM jobs WHERE project_id=? AND json_extract(payload,'$.request.repair.rootJobId')=?",p.id,j.id),retakeMicro:r&&!repairBlocked?quote(p,r).oneSceneRetakeMicro:0};}).filter(d=>d!==null).filter((d,i,a)=>!d.docKey||a.findIndex(other=>other.docKey===d.docKey)===i), voiceAvailable:voiceAvailable(),voice:loadCreativeMemory(p.id,p).preferences, videos: list(p.id), ai: aiActiveFor(p.userId, p.id), facons: faconsDeFilmer(), limits: SCENE_LIMITS, subjects: subjectOptions(p).map((x) => ({ kind: x.kind, key: x.key, name: x.name, hasPhoto: !!x.referenceAssetId, photoId: x.referenceAssetId })) });
});

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  return withCommunicationRequest(p.id,req,async()=>{
  const b = await body(req, z.discriminatedUnion("action", [z.object({action:z.literal("refine"),draftPlan:ApprovedScenePlanSchema,instruction:z.string().min(1).max(1000),...Req.shape}),z.object({action:z.literal("repair"),jobId:z.string().max(80),index:z.number().int().min(0).max(5),kind:z.enum(["image","clip"]),instruction:z.string().max(1000).optional()}),z.object({action:z.literal("plan"),scenarioJobId:z.string().max(80).optional(),approvedScriptMicro:z.number().int().min(0).optional(),draftPlan:ApprovedScenePlanSchema.optional(),...Req.shape}),z.object({ action: z.literal("quote"), ...Req.shape }), z.object({ action: z.literal("create"), ...Req.shape, approvalToken:z.string().max(100000).optional(), approvedEstimateMicro: z.number().int().min(0).nullable().optional(), rightsConfirmed: z.boolean().optional() })]));
  if(b.action!=="repair"&&b.as==="ad")assertAdvertising(p.id);
  if(b.action === "repair") {
    requirePlan(user,p.id);
    const source=one<{id:string;payload:string;status:string}>("SELECT id,payload,status FROM jobs WHERE id=? AND project_id=? AND type='video.scenes'",b.jobId,p.id);
    if(!source || source.status!=="failed") throw new HttpError(409,L("Choisissez une vidéo qui n'est pas terminée.", "Choose a video that isn't finished."));
    const payload=json<{request:ThreeScenesRequest;agentVideoGenerationQuote?:unknown}>(source.payload,{} as never),original=payload.request;
    if(payload.agentVideoGenerationQuote||original?.quotedGeneration)throw new HttpError(409,L("Refaire seulement ces plans n'est pas possible ici. Vos fichiers sont gardés ; rien de nouveau n'est lancé.","Targeted repair of these clips is unavailable in this workflow. Your files are kept; no new request sent."),"video_repair_quote_required");
    if(original?.as==="ad")assertAdvertising(p.id);
    if(!original?.approval || original.repair || original.approval.scope!==videoScope(p,sceneApprovalRequest(original))) throw new HttpError(409,L("Le projet a changé, ou cette scène a déjà été refaite : il faut un nouveau scénario.", "The project changed, or this scene was already redone: a new scenario is needed."));
    if(b.index>=(original.scenes??3)) throw new HttpError(400,L("Cette scène n'existe pas dans cette vidéo.", "This scene doesn't exist in this video."));
    if(one("SELECT 1 FROM jobs WHERE project_id=? AND json_extract(payload,'$.request.repair.rootJobId')=?",p.id,source.id)) throw new HttpError(409,L("Une scène de cette vidéo a déjà été refaite : pour aller plus loin, il faut un nouveau scénario.", "A scene of this video was already redone: to go further, a new scenario is needed."));
    const key=guidedRunKey(p,original);
    if(hasUncertainVideoReceipt(p.id,key)) throw new HttpError(409,L("Impossible de savoir si cette vidéo a été créée (résultat incertain) : il faut le vérifier avant de la reprendre.", "We can't tell whether this video was created (uncertain result): it must be checked before resuming."));
    const quoteNow=quote(p,original);
    if(!quoteNow.allowed) throw new HttpError(402,quoteNow.reason??"Vidéo indisponible.");
    const spent=one<{cost:number}>("SELECT COALESCE(SUM(cost),0) cost FROM ai_calls WHERE job_id=?",source.id)?.cost??0;
    const cap=Math.max(0,original.approval.capMicro-spent);
    const scenario=structuredClone(original.approval.scenario);
    if(b.instruction) scenario.scenes[b.index].still+=` Correction ciblée : ${b.instruction}`;
    const request:ThreeScenesRequest={...original,key,approval:{...original.approval,scenario},repair:{rootJobId:source.id,index:b.index,kind:b.kind,instruction:b.instruction}};
    const job=enqueue({userId:user.id,projectId:p.id,type:"video.scenes",label:L("Reprise d’une seule scène","Single-scene repair"),payload:{projectId:p.id,costCapMicro:cap,request}});
    return ok({jobId:job.id,capMicro:cap,retakeMicro:quoteNow.oneSceneRetakeMicro});
  }
  if(b.action==="refine"){const {refineScenePlan}=await import("@/lib/video-v2/scenario-refinement");return ok({scenario:refineScenePlan(p,b.draftPlan,b.instruction)});}
  const subject = b.subject ? resolveSubject(p, b.subject) : null;
  if (b.subject && (!subject || subject.kind !== b.subject.kind || subject.key !== (b.subject.kind === "service" ? b.subject.name.trim() : b.subject.key))) throw new HttpError(400, L("Produit ou service introuvable dans ce projet.", "Product or service not found in this project."));

  if(b.generation==="direct"&&b.sceneImages?.some(Boolean))throw new HttpError(400,L("Choisissez « Animer une de vos photos » pour donner une photo, ou retirez-la.", "Choose \"Animate one of your photos\" to give a photo, or remove it."));
  for(const image of b.sceneImages??[]) {if(!image)continue;const a=getAsset(image.assetId);if(!a||a.project_id!==p.id||a.deleted_at||a.kind!=="image"||assetMeta<any>(a).gate?.fatal)throw new HttpError(400,L("Une photo choisie n'est plus disponible, ou elle a été refusée au contrôle. Il en faut une autre.", "A chosen photo is no longer available, or it failed its check. Another one is needed."));}
  const r: ThreeScenesRequest = { angleId:strategyStamp(p.id)?.angleId,mode:b.mode,generation:b.generation,purpose:b.purpose,initialSlot:b.initialSlot, sceneImages:b.sceneImages,editorial:b.editorial, as: b.as, subject: b.subject ?? null, request: b.request?.trim() || null, aspect: b.aspect, scenes: b.scenes, totalS: b.totalS, music: b.music, ...(b.modele ? { modele: b.modele } : {}), ...(b.offre ? { offre: b.offre, ...(b.offreFin ? { offreFin: b.offreFin } : {}) } : {}) };
  if(r.purpose==="site"){
    const {stateOf}=await import("@/lib/preparation/store");const state=stateOf(p.id);
    if(state?.stages.brand?.status!=="approved")throw new HttpError(409,L("Validez d'abord la marque de votre projet.", "Approve your project's brand first."));
    r.initialExistingAssetId=state.stages.media?.data.slots.find(s=>s.key===r.initialSlot)?.assetId??null;
    if(!r.initialSlot||!state.stages.media?.data.slots.some(s=>s.key===r.initialSlot&&s.kind==="video"))throw new HttpError(400,L("Cet endroit du site n'attend pas de vidéo.", "This spot on the site doesn't expect a video."));
  }
  const q = quote(p, r);
  const phraseQuiTient=(r:ThreeScenesRequest,plan:ScenePlan)=>{const dit=phraseTropLongue(r,plan,loadCreativeMemory(p.id,p).preferences);if(dit)throw new HttpError(400,dit,"phrase_trop_longue");};
  // Aucune offre inventée : sans elle, ce modèle montre son prix mais ne part pas, ni pour le scénario ni pour la vidéo.
  const sansOffre = b.action === "quote" ? null : offreQuiManque(b.modele ? modeleVideo(b.modele) : null, b.offre, L("fr", "en") as "fr" | "en");
  if (sansOffre) throw new HttpError(400, sansOffre, "atelier_offre");
  if (b.action === "quote") return ok({...q,suggestedScenario:r.purpose==="site"?localScenePlan(p,resolveSubject(p,r.subject??null),r):undefined});
  if(b.action === "plan") {
    if(q.scriptMicro>0 && !b.draftPlan) {
      requirePlan(user,p.id);
      // Une vidéo qui ne peut pas se faire (vidéos du mois faites, photo manquante…) ne fait pas payer son scénario.
      if(!q.allowed) throw new HttpError(402,q.reason??L("Vidéo impossible pour ce projet.", "Video not possible for this project."));
      if((b.approvedScriptMicro??-1)<q.scriptMicro) throw new HttpError(409,L("Le prix de l'écriture du scénario est à accepter d'abord (il a pu changer).", "The price of writing the scenario must be accepted first (it may have changed)."));
      if(one("SELECT 1 FROM jobs WHERE project_id=? AND type='video.scenario' AND status IN ('queued','running','paused')",p.id)) throw new HttpError(409,L("Un scénario est déjà en train de s'écrire.", "A scenario is already being written."));
      const plafond=Math.max(q.scriptMicro,q.scriptCapMicro??0);assertCanSpend(user.id,plafond,p.id);
      const job=enqueue({userId:user.id,projectId:p.id,type:"video.scenario",label:L("Scénario vidéo à vérifier","Video scenario to review"),payload:{projectId:p.id,request:r,costCapMicro:plafond}});
      return ok({...q,scenarioJobId:job.id});
    }
    const scenario=b.draftPlan??localScenePlan(p,resolveSubject(p,r.subject??null),r);if(scenario.scenes.length!==r.scenes) throw new HttpError(400,L("Le scénario n'a pas le nombre de scènes demandé.", "The scenario doesn't have the requested number of scenes."));let spent=0;
    if(b.scenarioJobId){const prior=one<{result:string;payload:string}>("SELECT result,payload FROM jobs WHERE id=? AND project_id=? AND type='video.scenario' AND status='done'",b.scenarioJobId,p.id);const previousRequest=prior?json<{request:ThreeScenesRequest}>(prior.payload,{} as never).request:null;const writingIdentity=(request:ThreeScenesRequest)=>{const {generation,requestedSource,sceneImages,initialExistingAssetId,...writing}=sceneApprovalRequest(request);return writing;};if(!prior || !previousRequest || json<{scope:string}>(prior.result,{} as never).scope!==videoScope(p,sceneApprovalRequest(previousRequest)) || JSON.stringify(writingIdentity(previousRequest))!==JSON.stringify(writingIdentity(r))) throw new HttpError(409,L("Ce scénario a été écrit pour d'autres réglages : il faut en préparer un nouveau.", "This scenario was written for other settings: a new one must be prepared."));spent=one<{cost:number}>("SELECT COALESCE(SUM(cost),0) cost FROM ai_calls WHERE job_id=?",b.scenarioJobId)?.cost??0;}
    approvedScenePlan(p,r,scenario);
    // Ce qu'il a écrit lui-même : une phrase qui ne tient pas dans sa scène se dit maintenant, avant l'accord.
    if(b.draftPlan)phraseQuiTient(r,scenario);
    saveGuidedScenario(p,r,scenario,b.scenarioJobId);
    const approved=approveVideoScenario(p,sceneApprovalRequest(r),scenario,Math.max(0,q.capMicro-spent),{quoteTotalMicro:q.capMicro,retakeMicro:q.oneSceneRetakeMicro,scenarioJobId:b.scenarioJobId});return ok({...q,scenario,scenarioJobId:b.scenarioJobId,approvalToken:approved.token});}
  // Le montage gratuit ne dispense pas du forfait actif nécessaire à toute création.
  requirePlan(user, p.id);
  if (!p.brand) throw new HttpError(409, L("La marque n'est pas encore créée.", "The brand has not been created yet."));
  // Le devis dit aussi quand les vidéos filmées du forfait (0, 3 ou 6 par mois) sont faites, avec ou sans modèle de l'atelier.
  if (!q.allowed) throw new HttpError(402, q.reason ?? L("Vidéo impossible pour ce projet.", "Video not possible for this project."));
  if (q.estimateMicro > 0 && (b.approvedEstimateMicro == null || b.approvedEstimateMicro < q.estimateMicro)) throw new HttpError(409, L("Prix à accepter avant de lancer (il a pu changer) : vérifiez-le puis relancez.", "Price to accept before starting (it may have changed): check it and start again."));
  // Rapport 09, point 11 : une photo n'est animée qu'après « j'ai les droits sur cette photo », coché pour cette création.
  if (r.generation === "reference") {
    if (b.rightsConfirmed !== true) throw new HttpError(409, L("Cochez « j'ai les droits sur cette photo » avant de l'animer.", "Tick “I own the rights to this photo” before animating it."));
    confirmPhotoRights(p.id, user.id);
  }
  const approval=readVideoApproval<ScenePlan>(p,sceneApprovalRequest(r),b.approvalToken);
  approvedScenePlan(p,r,approval.scenario);
  phraseQuiTient(r,approval.scenario);
  if((approval.quoteTotalMicro??approval.capMicro)!==q.capMicro) throw new HttpError(409,L("Le prix a changé depuis l'accord : il faut préparer de nouveau le scénario.", "The price changed since the approval: the scenario must be prepared again."));
  if (one("SELECT 1 FROM jobs WHERE project_id = ? AND type = 'video.scenes' AND status IN ('queued','running','paused')", p.id)) throw new HttpError(409, L("Une vidéo est déjà en préparation.", "A video is already being prepared."));
  const docKey=`vid:${crypto.createHash("sha256").update(guidedRunKey(p,{...r,approval})).digest("hex").slice(0,20)}`;
  // La même vidéo, déjà faite et toujours là, est rendue telle quelle. Supprimée par le client, elle se remonte avec ce qui est déjà payé : avant, le
  // bouton disait « en préparation » et rien n'arrivait jamais.
  const existing=latestVideo(p.id,docKey),faite=existing?.version.renderedAssetId?getAsset(existing.version.renderedAssetId):null;
  if(faite&&!faite.deleted_at)return ok({...q,reused:true,docKey,videoAssetId:faite.id});
  assertCanSpend(user.id,approval.capMicro,p.id);
  const job = enqueue({ userId: user.id, projectId: p.id, type: "video.scenes", label: b.as === "ad" ? L("Publicité vidéo", "Video ad") : L("Publication vidéo", "Video post"), payload: { projectId: p.id, costCapMicro: approval.capMicro, request: { ...r, mode: q.mode,approval } } });
  return ok({ jobId: job.id, ...q });
  },["plan", "create", "refine", "repair"]);
});
