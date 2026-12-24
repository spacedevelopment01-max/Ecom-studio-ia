/** Accord borné pour la retouche photo native à UN appel ; aiPost n'est pas ce moteur. */
import { L } from "@/lib/i18n-server";
import crypto from 'node:crypto';
import {HttpError,type User} from '../auth';
import {derivedKey} from '../secrets';
import {assetData,assetMeta,getAsset} from '../library';
import {now,one} from '../db';
import {requireCreationPlan} from '../plan-gates';
import {assertAiAllowed} from '../ai/access';
import {assertCanSpend} from '../billing';
import {budgetPctOf} from '../ai/budget-pct';
import {withTrace} from '../ai/trace';
import type {JobContext} from '../jobs';
import {imageBindingHash,pinImageAsset} from './request-binding';
import {photoEditRequest} from './edit-request';
import {editProjectPhoto} from './edit-photo';
import {dimensionsDroites,rapportLePlusProche,tailleLibre} from './formats';
import {mediaRouteFor,photoRequestMaxMicro,photoRequestProbableMicro,imageReferencePrompt,withQuotedImageRoute} from '../ai/media-providers';
import {mediaModel} from '../ai/media-models';
import {mediaStatus} from '../ai/media-routing';
import {consigneGeste} from '../atelier/gestes';
import {parleDUnePersonne} from '../atelier/garde-fous';
import {OUTIL_DE_SINA,outil as outilAtelier,outilPermis} from '../atelier/outils';
import {avecLOutilDuClient} from '../ai/social-image-policy';
import {agrandirCadre,apresRetouche,dejaCeFormat,demandeDuCadre,estCadre,type GesteRetouche} from '../atelier/retouche';
/** `geste`, `outil`, `mode` : un geste de l'atelier (rapport 10, point 5), l'outil choisi par le client parmi ceux
 * accordés, et la façon de faire ; absents : la retouche libre d'avant, inchangée. */
type Request={assetId:string;instruction:string;geste?:GesteRetouche;outil?:string;mode?:'sina'|'ensemble'|'moi';/** Il a choisi « Faire sans personne ». */sansPersonne?:true};
/** `capMicro` : la borne signée (en coulisses) ; `estimateMicro` : ce que la retouche coûte d'habitude, le seul prix montré. */
type Approval={schema:1;userId:string;projectId:string;operationId:string;requestHash:string;scope:string;pricing:string;route:{provider:string;model:string};capMicro:number;estimateMicro:number;expiresAt:number};
type Photo={w:number;h:number};
type Route={provider:string;model:string};
const sig=(payload:string)=>crypto.createHmac('sha256',derivedKey('native-photo-edit')).update(payload).digest('base64url');
export const nativeEditRequestHash=(r:Request)=>imageBindingHash(r);
export const nativeEditJobKey=(userId:string,projectId:string,operationId:string,r:Request)=>'native-edit:'+imageBindingHash({userId,projectId,operationId,r});
async function inputFor(userId:string,pid:string,r:Request){
 const a=getAsset(r.assetId);if(!a||a.user_id!==userId||a.project_id!==pid||a.deleted_at||!a.mime.startsWith('image/'))throw new HttpError(404,L("Cette photo n'est plus là.", "This photo is gone."));
 const recipe=assetMeta<Record<string,any>>(a);if(recipe.aiPost)throw new HttpError(409,L("L'image d'une publication se retouche depuis la publication elle-même. Rien n'est lancé.", "A post's image is edited from the post itself. Nothing was started."),'image_edit_complex_consent_unavailable');
 const pin=pinImageAsset(userId,pid,a.id,a.version),photo=await dimensionsDroites(assetData(a));
 if(estCadre(r.geste)&&dejaCeFormat(r.geste,photo))throw new HttpError(409,r.geste==='story'?L("Cette photo est déjà au format vertical : il n'y a rien à agrandir. Rien n'est lancé.", "This photo is already vertical: there is nothing to extend. Nothing was started."):L("Cette photo est déjà carrée : il n'y a rien à agrandir. Rien n'est lancé.", "This photo is already square: there is nothing to extend. Nothing was started."),'atelier_cadre_deja');
 return{photo,scope:imageBindingHash({pin,meta:a.meta,photo,r,userId,pid})};
}
/** Les mots envoyés à l'outil : la consigne du geste de l'atelier, ou la demande libre telle quelle. */
const consigneDe=(r:Pick<Request,'geste'|'instruction'|'sansPersonne'>)=>r.geste?consigneGeste(r.geste,r.instruction,!!r.sansPersonne):r.instruction;
/**
 * CE QUI PART À L'OUTIL POUR CETTE RETOUCHE, CHIFFRÉ : la même demande au bouton de l'atelier, au devis et à l'envoi (même
 * texte, même taille, même qualité, mêmes images jointes). Avant, le devis comptait une qualité moyenne et l'envoi demandait
 * la haute : « Agrandir le cadre » dépassait son propre plafond et ne partait jamais (23 décembre 2026).
 */
export function demandeChiffree(r:Pick<Request,'geste'|'instruction'|'sansPersonne'>,photo:Photo,route:Route){
 if(estCadre(r.geste)&&route.provider==='openai'){const c=demandeDuCadre(r.geste,photo);return{prompt:c.prompt,references:c.references,aspect:c.cible as string,taille:c.taille,quality:c.quality};}
 const aspect=rapportLePlusProche(photo.w,photo.h),q=photoEditRequest({image:Buffer.alloc(0),instruction:consigneDe(r),aspect,taille:tailleLibre(photo.w,photo.h),usage:'ad_visual'});
 return{prompt:imageReferencePrompt(q.text,q.references.map(x=>x.role)),references:q.references.length,aspect:q.aspect as string,taille:q.taille,quality:q.quality};
}
/** Le prix de cette demande : la borne signée et ce qu'elle coûte d'habitude (null : aucun prix connu). */
export function prixDeLaDemande(route:Route,d:ReturnType<typeof demandeChiffree>):{capMicro:number;estimateMicro:number}|null{
 return withQuotedImageRoute(route,()=>{const capMicro=photoRequestMaxMicro(route,d),estimateMicro=photoRequestProbableMicro(route,d);return Number.isSafeInteger(capMicro)&&capMicro>0&&estimateMicro>0?{capMicro,estimateMicro}:null;});
}
/** L'outil de l'atelier, s'il est accordé pour ce geste, a sa clé et l'accord de l'administration. */
const outilOuvert=(id:string)=>{const o=outilAtelier(id),m=o?mediaModel(o.provider,o.model):null;if(!m)return false;const st=mediaStatus(m);return st.usable&&st.enabled;};
export function atelierRoute(r:Pick<Request,'geste'|'outil'|'mode'>):{provider:string;model:string}|null{
 if(!r.geste)return null;
 // Sans outil choisi, celui que SINA conseille (OpenAI, l'outil de toutes ses images).
 const mode=r.mode??'moi',id=mode==='sina'||!r.outil?OUTIL_DE_SINA:r.outil;
 if(!outilPermis(id,r.geste,outilOuvert,mode))throw new HttpError(409,L("Cet outil ne sait pas faire cette retouche. Il faut en choisir un autre ; rien n'est lancé.", "This tool can't do this edit. Another one is needed; nothing was started."),'atelier_tool_unavailable');
 const o=outilAtelier(id)!;return{provider:o.provider,model:o.model};
}
function pricing(photo:Photo,r:Request){
 const route=atelierRoute(r)??mediaRouteFor('ad_visual',{references:1});if(!route)throw new HttpError(409,L("La retouche d'images n'est pas disponible pour l'instant. Rien n'a été lancé.", "Image editing isn't available right now. Nothing was started."));
 const demande=demandeChiffree(r,photo,route),prix=prixDeLaDemande(route,demande);
 if(!prix)throw new HttpError(409,L("Le prix de cette retouche ne peut pas être annoncé pour l'instant : rien n'est lancé.", "The price of this edit can't be shown right now: nothing was started."));
 const choisie={provider:route.provider,model:route.model};return{route:choisie,...prix,pricing:imageBindingHash({route:choisie,...prix,demande})};
}
export async function quoteNativePhotoEdit(user:User,pid:string,operationId:string,r:Request){
 requireCreationPlan(user,pid,'images');const input=await inputFor(user.id,pid,r),price=pricing(input.photo,r);assertAiAllowed(user.id,pid);assertCanSpend(user.id,price.capMicro,pid);
 const a:Approval={schema:1,userId:user.id,projectId:pid,operationId,requestHash:nativeEditRequestHash(r),scope:input.scope,...price,expiresAt:now()+15*60000};
 const payload=Buffer.from(JSON.stringify(a)).toString('base64url'),pct=budgetPctOf(user.id,price.estimateMicro,pid),maximumPct=budgetPctOf(user.id,price.capMicro,pid);if(pct==null||maximumPct==null||!Number.isFinite(pct)||!Number.isFinite(maximumPct))throw new HttpError(409,L("Le budget d'IA de ce projet ne se lit pas pour l'instant. Rien n'est lancé.", "This project's AI budget can't be read right now. Nothing was started."));
 return{approvalToken:`${payload}.${sig(payload)}`,estimateMicro:price.estimateMicro,maximumMicro:price.capMicro,estimatePct:pct,maximumPct,maximumCalls:1,expiresAt:a.expiresAt,confirmationRequired:true};
}
export function signedNativePhotoEdit(user:User,pid:string,operationId:string,r:Request,token:string|undefined):Approval{
 try{const[payload,signature,...rest]=token?.split('.')??[];if(!payload||!signature||rest.length)throw Error();const expected=Buffer.from(sig(payload)),given=Buffer.from(signature);if(expected.length!==given.length||!crypto.timingSafeEqual(expected,given))throw Error();const a=JSON.parse(Buffer.from(payload,'base64url').toString())as Approval;if(a.schema!==1||a.userId!==user.id||a.projectId!==pid||a.operationId!==operationId||a.requestHash!==nativeEditRequestHash(r))throw Error();return a;}catch{throw new HttpError(409,L("Regardez le coût de cette retouche et confirmez-le avant de la lancer.", "Look at the cost of this edit and confirm it before starting."),'image_consent_required');}
}
export async function checkedNativePhotoEdit(user:User,pid:string,operationId:string,r:Request,token:string|undefined,recoverOnly=false){
 const a=signedNativePhotoEdit(user,pid,operationId,r,token);requireCreationPlan(user,pid,'images');const input=await inputFor(user.id,pid,r);
 if(a.scope!==input.scope||!recoverOnly&&a.expiresAt<now())throw new HttpError(409,L("La photo ou le prix a changé depuis l'accord. Rien n'est lancé : il faut revoir le prix.", "The photo or the price changed since the approval. Nothing was started: the price must be reviewed."),'image_quote_stale');
 if(!recoverOnly){const price=pricing(input.photo,r);if(price.pricing!==a.pricing)throw new HttpError(409,L("Le coût ou les réglages de l'IA ont changé. Rien n'a été lancé : regardez la nouvelle estimation.", "The cost or the AI settings changed. Nothing was started: look at the new estimate."),'image_quote_stale');assertAiAllowed(user.id,pid);assertCanSpend(user.id,a.capMicro,pid);}return a;
}
export async function runNativePhotoEdit(ctx:JobContext){
 const data=ctx.payload.nativeEditQuote as{operationId:string;token:string}|undefined;
 if(!data||!ctx.job.user_id||!ctx.job.project_id||ctx.job.type!=='image.edit'||ctx.payload.projectId!==ctx.job.project_id)throw new HttpError(409,L("Le prix de cette retouche n'a pas été accepté. Rien n'est lancé.", "This edit's price wasn't accepted. Nothing was started."),'image_consent_required');
 const user={id:ctx.job.user_id}as User,r:Request={assetId:ctx.payload.assetId,instruction:ctx.payload.instruction,...(ctx.payload.geste?{geste:ctx.payload.geste,...(ctx.payload.outil?{outil:ctx.payload.outil}:{}),...(ctx.payload.mode?{mode:ctx.payload.mode}:{}),...(ctx.payload.sansPersonne?{sansPersonne:true as const}:{})}:{})},a=await checkedNativePhotoEdit(user,ctx.job.project_id,data.operationId,r,data.token,Object.hasOwn(ctx.checkpoint,'native-photo-edit'));
 if(ctx.job.created_at>a.expiresAt||ctx.payload.costCapMicro!==a.capMicro)throw new HttpError(409,L("Cette retouche ne correspond plus au prix accepté. Rien n'est lancé : il faut revoir le prix.", "This edit no longer matches the accepted price. Nothing was started: the price must be reviewed."),'image_quote_stale');
 const pid=ctx.job.project_id;
 // L'outil choisi par le client lui-même dans l'atelier (« On le fait ensemble », « Je fais moi-même ») : le seul cas où
 // une image n'est pas faite par OpenAI. En « SINA s'en occupe », toujours OpenAI (règle du propriétaire).
 const parLeClient=(r.mode??'moi')!=='sina'&&!!r.outil&&r.outil!==OUTIL_DE_SINA;
 if(parLeClient)return avecLOutilDuClient(()=>runEdit(ctx,pid,r,a));
 return runEdit(ctx,pid,r,a);
}
async function runEdit(ctx:JobContext,pid:string,r:Request,a:Approval){
 if(estCadre(r.geste))return withTrace({costCapMicro:a.capMicro},()=>ctx.step('native-photo-edit',()=>withQuotedImageRoute(a.route,()=>agrandirCadre(ctx,pid,r.assetId,r.geste as 'story'|'carre',a.route,r.mode))));
 const out=await withTrace({costCapMicro:a.capMicro},()=>ctx.step('native-photo-edit',()=>withQuotedImageRoute(a.route,()=>editProjectPhoto(ctx,pid,r.assetId,consigneDe(r)))));
 if(r.geste)await ctx.step('atelier-inscription',()=>apresRetouche(ctx,pid,out,{geste:r.geste!,route:a.route,mode:r.mode,personneAjoutee:r.geste!=='retirer'&&!r.sansPersonne&&parleDUnePersonne(r.instruction)}).then(()=>true));
 return out;
}
