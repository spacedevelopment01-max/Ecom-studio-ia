/** Accord natif Images V2 : devis existant borné, signature et même moteur ; aucun fournisseur appelé au devis. */
import { L } from "@/lib/i18n-server";
import crypto from 'node:crypto';
import {z} from 'zod';
import {HttpError,type User} from '../auth';
import {derivedKey} from '../secrets';
import {getAsset} from '../library';
import {loadProject,type Project} from '../projects';
import {now,one} from '../db';
import {strategyStamp} from '../strategy-consumption';
import {requireCreationPlan} from '../plan-gates';
import {assertJobEntitlements} from '../job-entitlements';
import {assertAiAllowed} from '../ai/access';
import {assertCanSpend} from '../billing';
import {budgetPctOf} from '../ai/budget-pct';
import {withTrace} from '../ai/trace';
import type {JobContext} from '../jobs';
import {checkedPlacementRequest} from '../theme/placement-request';
import {visualIntent} from './intent';
import {PRODUCT_KINDS} from './intent';
import {VISUAL_KINDS} from './types';
import {defaultAspect} from './formats';
import {boundedImageRequestsQuote} from './creation-quote';
import {imageBindingHash,pinImageAsset} from './request-binding';
import {loadWordingRules} from '../client-wording';
import {productReferences,runImageEngineV2,type ImageRunResult,type ImageRequestV2} from './engine';
import type {ImageV2Deps} from './deps';
import {briefHash,buildBrief} from './brief';
import {peopleAllowedFor} from '../people-policy';
import {parleDUnePersonne} from '../atelier/garde-fous';
import {produitDeLaDemande,produitsMontrables,projetDuProduit} from '../atelier/produits';
import {MAIN_PRODUCT} from '../creative-subject';
import {brainSnapshot} from '../brain/snapshot';
import {rejectedDirections} from './direction';
export const NativeImageRequestSchema=z.object({
 themePlacement:z.object({versionId:z.string().max(80),slotKey:z.string().max(300),contextHash:z.string().max(100)}).optional(),
 kind:z.enum(VISUAL_KINDS).optional(),text:z.string().max(400).optional(),
 support:z.enum(['site','product_page','service_page','social','ad','blog','video','banner','gallery','brand']).optional(),
 aspect:z.enum(['1:1','4:5','2:3','3:2','9:16','16:9','3:1','4:1']).optional(),count:z.number().int().min(1).max(4).optional(),
 /** Ses mots et ce que SINA y ajoute : à 200 signes, la fin (le produit entier, une place calme pour un texte) se perdait sans un mot. */
 topic:z.string().max(600).optional(),allowGenerate:z.boolean().optional(),noStock:z.boolean().optional(),broad:z.boolean().optional(),silhouettes:z.boolean().optional(),
 /** « Mets mon produit dans une scène » lancé depuis l'atelier (rapport 10, point 3) : inscrit dans « Mes créations ». */
 atelier:z.object({mode:z.enum(['sina','ensemble','moi']),/** Sa demande nomme une personne, et il a choisi « Faire sans personne » : personne n'est montré. */sansPersonne:z.literal(true).optional(),/** Le produit à montrer, parmi ceux qui ont leur photo (`produitsMontrables`) : sa clé, ou son nom. */produit:z.string().max(200).optional()}).optional(),
 /** La même demande, encore : une autre image, différente de celles déjà faites (jamais la même rendue une seconde fois). */
 autre:z.number().int().min(1).max(40).optional(),
});
export type NativeImageRequest=z.infer<typeof NativeImageRequestSchema>;
type Cost=ReturnType<typeof boundedImageRequestsQuote>;
type Approval={schema:1;userId:string;projectId:string;operationId:string;requestHash:string;scope:string;cost:Cost;pricingStamps:(string|null)[];expiresAt:number};
const signature=(payload:string)=>crypto.createHmac('sha256',derivedKey('native-image-generation')).update(payload).digest('base64url');
export function nativeImageJobKey(userId:string,projectId:string,operationId:string,request:NativeImageRequest){return 'native-image:'+imageBindingHash({userId,projectId,operationId,request});}
async function inputFor(userId:string,pid:string,request:NativeImageRequest){
 const racine=loadProject(pid),placement=request.themePlacement?await checkedPlacementRequest(pid,request.themePlacement):null;
 if(request.allowGenerate===false)throw new HttpError(400,L("Chercher une photo est gratuit : il n'y a pas de prix à accepter.", "Searching for a photo is free: there is no price to accept."));
 if(placement&&placement.request.kind!=='image')throw new HttpError(400,L("Cet emplacement attend une vidéo : elle se crée dans l'onglet Vidéos.", "This spot expects a video: create it in the Videos tab."));
 const intent=request.kind?{kind:request.kind,support:request.support}:visualIntent(request.text??'',racine.business);
 const kind=placement?(placement.request.role==='packshot'?'packshot':placement.request.role==='detail'?'product_image':racine.business==='services'?'trade_photo':'usage_scene'):intent.kind;
 const mots=request.topic??request.text??'',duProduit=!placement&&PRODUCT_KINDS.includes(kind)&&racine.business==='products';
 // Le produit montré et sa photo, avant tout prix : sans elle, le moteur refusait après l'accord (« le Studio ne l'invente jamais »).
 // L'atelier dit lequel ; l'onglet Images garde d'abord la photo propre du produit que ses mots nomment.
 const propres=duProduit&&!request.atelier?productReferences(pid,mots):[],choisi=duProduit&&!propres.length?produitDeLaDemande(racine,{produit:request.atelier?.produit,mots}):null;
 const p=await projetDuProduit(racine,choisi?.key),support=request.support??intent.support??'site',refs=placement?placement.request.referenceAssetIds:choisi?[choisi.photoId]:propres;
 // Une personne nommée dans sa demande, et son accord donné (le bouton « Autoriser des personnes ») : l'image et sa relecture la
 // permettent. Sans ce mot, une photo de produit reste sans personne ; « Faire sans personne » l'interdit quoi qu'en disent ses mots.
 const personne=request.atelier?.sansPersonne?{peopleAllowed:false}:parleDUnePersonne(mots)&&peopleAllowedFor(p)?{peopleAllowed:true}:{};
 const pins=refs.map(aid=>{const a=getAsset(aid);if(!a)throw new HttpError(409,L("La photo de départ n'est plus là. Il en faut une autre.", "The starting photo is gone. Another one is needed."));return pinImageAsset(userId,pid,aid,a.version);}),count=request.count??1;
 const requests:ImageRequestV2[]=Array.from({length:count},(_,index)=>({kind,support,...(choisi&&choisi.key!==MAIN_PRODUCT?{productKey:choisi.key}:{}),aspect:request.aspect??defaultAspect(support,kind),topic:request.topic??(request.kind?null:request.text??null),count:1,variant:request.autre?request.autre*5+index:count>1?index:null,references:refs,noStock:true,allowGenerate:true,attemptLimit:1,allowDirectionChange:false,singleReviewCall:true,...personne,...(placement?{instructions:placement.request.request,peopleAllowed:false,slot:`theme:${placement.request.role}:${placement.plan.contextHash}:${placement.request.key}`,themePlacement:request.themePlacement}:{})}));
 assertJobEntitlements('image.v2',pid,{request:requests[0]});
 const scope=imageBindingHash({projectId:pid,userId,request,pins,strategy:strategyStamp(pid),product:p.product,services:p.services,brand:p.brand,settings:p.settings,wording:loadWordingRules(pid)});
 return{p,requests,scope};
}
/**
 * Le prix d'une scène de l'atelier sur son bouton, avant que le client ait écrit son décor : le même calcul que le devis
 * (même consigne, même format, même relecture). null : aucun prix à donner pour l'instant (la vraie raison vient au devis).
 */
export function prixDUneScene(p:Project):{estimateMicro:number;capMicro:number}|null{
 try{
  const request:ImageRequestV2={kind:'usage_scene',support:'site',aspect:'4:5',topic:null,count:1,variant:null,references:produitsMontrables(p).slice(0,1).map(x=>x.photoId),noStock:true,allowGenerate:true,attemptLimit:1,allowDirectionChange:false,singleReviewCall:true};
  const q=boundedImageRequestsQuote(p,[request],'atelier-bouton',true,true);return{estimateMicro:q.estimateMicro,capMicro:q.capMicro};
 }catch{return null;}
}
/**
 * Le prix d'une image de ce type et de ce format, tel que la carte d'accord le dira : le bouton en annonçait un autre (0,3 % ici, 0,2 % là). `autre` : une image
 * jamais faite, une demande déjà rendue ne coûtant rien. null : aucun prix à donner pour l'instant.
 */
export async function prixDUneImage(userId:string,pid:string,request:Pick<NativeImageRequest,'kind'|'aspect'>):Promise<number|null>{
 try{const demande={...request,count:1,allowGenerate:true,noStock:true,autre:40},{p,requests,scope}=await inputFor(userId,pid,demande);return boundedImageRequestsQuote(p,requests,{request:demande,scope},true).estimateMicro||null;}catch{return null;}
}
export async function quoteNativeImageGeneration(user:User,pid:string,operationId:string,request:NativeImageRequest){
 requireCreationPlan(user,pid,'images');const{p,requests,scope}=await inputFor(user.id,pid,request),cost=boundedImageRequestsQuote(p,requests,{request,scope},true);
 if(cost.capMicro>0){assertAiAllowed(user.id,pid);assertCanSpend(user.id,cost.capMicro,pid);}
 const pricingStamps=cost.requests.map(r=>r.reuseOnly?null:requestPricing(p,r).fingerprint);
 const a:Approval={schema:1,userId:user.id,projectId:pid,operationId,requestHash:imageBindingHash(request),scope,cost,pricingStamps,expiresAt:now()+15*60000};
 const payload=Buffer.from(JSON.stringify(a)).toString('base64url'),estimatePct=budgetPctOf(user.id,cost.estimateMicro,pid),maximumPct=budgetPctOf(user.id,cost.capMicro,pid);
 if(estimatePct==null||maximumPct==null||!Number.isFinite(estimatePct)||!Number.isFinite(maximumPct))throw new HttpError(409,L("Le budget d'IA de ce projet ne se lit pas pour l'instant. Rien n'est lancé.", "This project's AI budget can't be read right now. Nothing was started."));
 return{approvalToken:`${payload}.${signature(payload)}`,estimateMicro:cost.estimateMicro,maximumMicro:cost.capMicro,estimatePct,maximumPct,maximumCalls:cost.maximumCalls,reused:cost.reused,expiresAt:a.expiresAt,confirmationRequired:cost.capMicro>0};
}
export function signedNativeImageApproval(user:User,pid:string,operationId:string,request:NativeImageRequest,token:string|undefined):Approval{
 try{const[payload,sig,...extra]=token?.split('.')??[];if(!payload||!sig||extra.length)throw Error();const expected=Buffer.from(signature(payload)),given=Buffer.from(sig);if(expected.length!==given.length||!crypto.timingSafeEqual(expected,given))throw Error();const a=JSON.parse(Buffer.from(payload,'base64url').toString())as Approval;if(a.schema!==1||a.userId!==user.id||a.projectId!==pid||a.operationId!==operationId||a.requestHash!==imageBindingHash(request))throw Error();return a;}catch{throw new HttpError(409,L("Regardez le coût de cette demande et confirmez-le avant de lancer.", "Look at the cost of this request and confirm it before starting."),'image_consent_required');}
}
function requestPricing(p:ReturnType<typeof loadProject>,request:ImageRequestV2){return boundedImageRequestsQuote(p,[{...request}],'native-image-pricing',true,true);}
export async function checkedNativeImageApproval(user:User,pid:string,operationId:string,request:NativeImageRequest,token:string|undefined,reprice:boolean,recoverOnly=false){
 const a=signedNativeImageApproval(user,pid,operationId,request,token);requireCreationPlan(user,pid,'images');
 const{p,requests,scope}=await inputFor(user.id,pid,request);if(!recoverOnly&&a.expiresAt<now()||a.scope!==scope)throw new HttpError(409,L("Le prix ou les photos ont changé depuis l'accord. Rien n'est lancé : il faut revoir le prix.", "The price or the photos changed since the approval. Nothing was started: the price must be reviewed."),'image_quote_stale');
 if(requests.some((r,i)=>briefHash(buildBrief(p,r,{rejectedDirections:rejectedDirections(brainSnapshot(p).memory),peopleAllowed:r.peopleAllowed}))!==a.cost.briefHashes[i]))throw new HttpError(409,L("La description a changé. Regardez le nouveau coût avant de lancer.", "The description changed. Look at the new cost before starting."),'image_quote_stale');
 if(reprice&&boundedImageRequestsQuote(p,requests,{request,scope},true).fingerprint!==a.cost.fingerprint)throw new HttpError(409,L("Le coût a changé depuis l'estimation. Regardez le nouveau avant de lancer.", "The cost changed since the estimate. Look at the new one before starting."),'image_quote_stale');
 if(reprice&&a.cost.capMicro>0){assertAiAllowed(user.id,pid);assertCanSpend(user.id,a.cost.capMicro,pid);}return a;
}
export async function runNativeImageGeneration(ctx:JobContext,injected?:ImageV2Deps){
 const data=ctx.payload.nativeImageQuote as{operationId:string;token:string}|undefined;
 if(!data||!ctx.job.user_id||!ctx.job.project_id||ctx.job.type!=='image.v2'||ctx.payload.projectId!==ctx.job.project_id)throw new HttpError(409,L("Le prix de cette image n'a pas été accepté. Rien n'est lancé.", "This image's price wasn't accepted. Nothing was started."));
 const user={id:ctx.job.user_id}as User,signed=signedNativeImageApproval(user,ctx.job.project_id,data.operationId,ctx.payload.request,data.token),pending=signed.cost.requests.map((r,i)=>({r,i})).filter(({r,i})=>!r.reuseOnly&&!Object.hasOwn(ctx.checkpoint,`native-image-${i}`));
 if(ctx.job.created_at>signed.expiresAt)throw new HttpError(409,L("Cette image ne correspond plus au prix accepté. Rien n'est lancé : il faut revoir le prix.", "This image no longer matches the accepted price. Nothing was started: the price must be reviewed."),'image_quote_stale');
 const approval=await checkedNativeImageApproval(user,ctx.job.project_id,data.operationId,ctx.payload.request,data.token,false,pending.length===0);
 const results:ImageRunResult[]=[];
 await withTrace({costCapMicro:approval.cost.capMicro},async()=>{for(let i=0;i<approval.cost.requests.length;i++){
  const request=approval.cost.requests[i];
  const result=await ctx.step(`native-image-${i}`,async()=>{
   await checkedNativeImageApproval(user,ctx.job.project_id!,data.operationId,ctx.payload.request,data.token,false,request.reuseOnly===true);
   if(!request.reuseOnly){const pricing=requestPricing(await projetDuProduit(loadProject(ctx.job.project_id!),request.productKey),request);if(pricing.fingerprint!==approval.pricingStamps?.[i])throw new HttpError(409,L("Le coût ou les réglages de l'IA ont changé depuis votre accord. Rien n'a été lancé : regardez la nouvelle estimation.", "The cost or the AI settings changed since you agreed. Nothing was started: look at the new estimate."),'image_quote_stale');assertAiAllowed(user.id,ctx.job.project_id!);assertCanSpend(user.id,pricing.capMicro,ctx.job.project_id!);}
   return runImageEngineV2(ctx,ctx.job.project_id!,{...request,maxCostEur:approval.cost.capMicro/1e6},injected);
  });results.push(result);if(result.stoppedByCostCap)break;
 }});
 return{runId:ctx.job.id,outcomes:results.flatMap(r=>r.outcomes),search:results.flatMap(r=>r.search),stats:Object.fromEntries(Object.keys(results[0]?.stats??{}).map(k=>[k,results.reduce((n,r)=>n+(r.stats[k as keyof typeof r.stats]??0),0)]))as ImageRunResult['stats'],costMicro:one<{cost:number}>('SELECT COALESCE(SUM(cost),0) cost FROM ai_calls WHERE job_id=?',ctx.job.id)!.cost,stoppedByCostCap:results.some(r=>r.stoppedByCostCap),notes:results.flatMap(r=>r.notes)};
}
