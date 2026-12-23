/** Devis du parcours natif borné : une génération et un contrôle strict par composition, sans reprise cachée. */
import {HttpError} from '../auth';
import {mediaRouteFor,productImagePath,photoRequestMaxMicro,photoRequestProbableMicro,productScenePrompt,ambiancePrompt,withQuotedImageRoute,imageReferencePrompt} from '../ai/media-providers';
import {callCostBoundMicro,estimateCallMicro,routeLlm,strictTextQuoteInput,withSelectedStrategy,type LlmCall} from '../ai/llm';
import {buildBrief,briefHash,generationRequestPrompt} from './brief';
import {PRODUCT_KINDS} from './intent';
import {imageReviewRequest} from './deps';
import {BoundedImageReviewSchema,BoundedEditImageReviewSchema} from './quality';
import {generationAspect} from './formats';
import {resolveImageBinding,imageBindingHash,pinImageAsset,boundReusableImage,type ImageBinding} from './request-binding';
import {reusableFor} from './assets';
import type {Project} from '../projects';
import type {ImageRequestV2} from './engine';
import {L} from '../i18n-server';
import {activeProviderKey} from '../ai/config';
import {SEUIL_DE_L_ANNONCE} from '../ai/trace';
import {IMAGE_REVIEW_OUTPUT_TOKENS,IMAGE_REVIEW_UNITS} from '../orchestrator/policy';
import {brainSnapshot} from '../brain/snapshot';
import {rejectedDirections} from './direction';
import {loadWordingRules} from '../client-wording';
export type ImageCreationInput={binding:ImageBinding;kind:ImageRequestV2['kind'];aspect:'1:1'|'4:5'|'9:16'|'16:9';instruction:string;frames:NonNullable<ImageRequestV2['shot']>[]};
export function imageCreationQuote(p:Project,input:ImageCreationInput){
 const resolved=resolveImageBinding(p,input.binding),project=resolved.project;
 const edit=!!resolved.nativeEdit;if(edit&&(input.kind!=='retouch'||input.frames.length!==1))throw new HttpError(409,L("Une retouche porte sur une seule image à la fois.","An edit works on one image at a time."));
 const fidelity=(!!input.binding.product||PRODUCT_KINDS.includes(input.kind))&&p.business==='products';
 const requests:ImageRequestV2[]=input.frames.map((shot,index)=>({kind:input.kind,aspect:input.aspect,support:'site',instructions:input.instruction,shot,variant:index,count:1,binding:input.binding,bindingDigest:resolved.digest,productFidelity:fidelity,references:resolved.references,...(resolved.service?{service:resolved.service}:{}),...(resolved.nativeEdit?{nativeEdit:resolved.nativeEdit}:{}),peopleAllowed:false,noStock:true,allowGenerate:true,attemptLimit:1,allowDirectionChange:false,singleReviewCall:true}));
 return boundedImageRequestsQuote(p,requests,input);
}
/** Même calcul pour les requêtes natives : leurs formats, références et compositions ne sont pas remodelés. */
export function boundedImageRequestsQuote(p:Project,requests:ImageRequestV2[],input:unknown,native=false,ignoreReuse=false){
 let capMicro=0,estimateMicro=0,auPlusReel=0,maximumCalls=0,reused=0,routeReason=L("Ces images sont déjà faites : elles sont reprises sans rien dépenser.","These images are already done: they're reused at no cost.");const briefHashes:string[]=[];
 for(const request of requests){
  // Le moteur natif non édité transmet seulement la première référence à la génération/au contrôle ; toutes restent dans le brief et le devis signé.
  const resolved=request.binding?resolveImageBinding(p,request.binding):{project:p,references:(request.references??[]).slice(0,1),referenceRoles:(request.references??[]).slice(0,1).map(()=>PRODUCT_KINDS.includes(request.kind)?'product' as const:'style' as const),nativeEdit:undefined};
  const project=resolved.project,brief=buildBrief(project,request,{rejectedDirections:rejectedDirections(brainSnapshot(project).memory),peopleAllowed:native?request.peopleAllowed:false}),prompt=generationRequestPrompt(brief,loadWordingRules(p.id)),aspect=generationAspect(brief.format.aspect),fidelity=brief.productFidelity,edit=!!resolved.nativeEdit;
  briefHashes.push(briefHash(brief));
  const existing=ignoreReuse?null:reusableFor(p.id,briefHash(brief));
  if(existing?.origin==='generated'){
   const pin=pinImageAsset(p.userId,p.id,existing.id,existing.version);boundReusableImage(project,briefHash(brief),pin);request.reuseAsset=pin;request.reuseOnly=true;reused++;continue;
  }
  const nativeUsage=brief.support==='ad'||brief.kind==='ad_image'?'ad_visual':fidelity?'product_image':'scene';
  const path=fidelity&&!edit?productImagePath(native?nativeUsage==='ad_visual'?'ad_visual':'product_image':'product_image'):null,usage=edit?'product_edit':path?.usage??(native?nativeUsage:'scene');
  if(fidelity&&!edit&&!path)throw new HttpError(409,L('Aucun parcours fidèle disponible pour cette photo.','No faithful workflow available for this photo.'));
  const imageRoute=mediaRouteFor(usage,{references:resolved.references.length});
  if(!imageRoute)throw new HttpError(409,L("La création d'images n'est pas disponible pour l'instant. Rien n'a été lancé.","Image creation isn't available right now. Nothing was started."));
  routeReason=imageRoute.reason;
  const textZone=brief.format.textZone&&brief.format.textZone!=='none'?`${{left:'à gauche',right:'à droite',top:'en haut',bottom:'en bas',center:'au centre'}[brief.format.textZone]} du cadre`:null;
  const actualPrompt=imageReferencePrompt(edit?prompt:fidelity?productScenePrompt({prompt,aspect,textZone}):ambiancePrompt({prompt,aspect,reference:resolved.references.length>0}),resolved.referenceRoles);
  // La même demande est chiffrée deux fois : sa borne (signée, en coulisses) et ce qu'elle coûte d'habitude (montré).
  const demande={prompt:actualPrompt,references:resolved.references.length,aspect},[imageMax,imageProbable]=withQuotedImageRoute(imageRoute,()=>[photoRequestMaxMicro(imageRoute,demande),photoRequestProbableMicro(imageRoute,demande)]);
  const images=[{data:Buffer.alloc(1),label:'image à juger'},...resolved.references.map((_,i)=>({data:Buffer.alloc(1),label:resolved.referenceRoles[i]}))];
  const baseCall=withSelectedStrategy(imageReviewRequest(project,brief,{userId:p.userId,projectId:p.id,jobId:null,usageKey:'quote'},images));
  // Le worker utilise cette enveloppe déjà devisée : les acquis d'une composition précédente ne la remplacent pas.
  const call=ignoreReuse&&request.quotedReviewEnvelope?{...baseCall,...request.quotedReviewEnvelope}:baseCall,review=routeLlm(call);
  if(review.mode!=='llm'||!activeProviderKey(review.provider as Parameters<typeof activeProviderKey>[0]))throw new HttpError(409,L('Le contrôle visuel requis est indisponible. Rien ne sera généré.','Required visual review is unavailable. Nothing will be generated.'));
  // Le contrôle réduit le candidat à1024px et la référence à768px avant envoi. Borne conservative par image.
  const tokens=strictTextQuoteInput({...call,images:undefined},edit?BoundedEditImageReviewSchema:BoundedImageReviewSchema),borne=(jetons:number)=>callCostBoundMicro(review.provider,review.model,jetons,call.maxTokens??IMAGE_REVIEW_OUTPUT_TOKENS,review.effort??null),reviewMax=borne(tokens.maximumTokens+images.length*3400),reviewEstimate=estimateCallMicro(review.provider,review.model,tokens.typicalTokens+images.length*1600,IMAGE_REVIEW_UNITS.output);
  if(!Number.isSafeInteger(imageMax)||imageMax<=0||reviewMax==null||reviewEstimate==null||reviewMax<=0)throw new HttpError(409,L('Tarif ou plafond inconnu. Aucun appel autorisé.','Unknown price or bound. No request authorized.'));
  capMicro+=imageMax+reviewMax;estimateMicro+=imageProbable+reviewEstimate;auPlusReel+=imageMax+(borne(Math.ceil(tokens.typicalTokens*1.5)+images.length*1600)??reviewMax);
  maximumCalls+=2;
  request.quotedRoutes={image:{provider:imageRoute.provider,model:imageRoute.model},review:{provider:review.provider,model:review.model,...(review.effort?{effort:review.effort}:{})} satisfies NonNullable<LlmCall['expectedRoute']>};
  request.quotedReviewEnvelope={context:call.context,volatile:call.volatile,reference:call.reference};
 }
 // Le coût montré est aussi la dépense annoncée : la tâche s'arrête avant d'en dépasser le double, et ce contrôle compte l'appel suivant à son
 // maximum (ses jetons, au compte le plus serré vu en réel, un pour un peu plus de deux signes, et toute la place de réflexion du niveau élevé).
 // L'image la plus chère puis sa relecture doivent y tenir : sinon la scène s'arrêterait entre les deux, déjà payée. L'écart avec le coût
 // probable est de quelques pour cent.
 estimateMicro=Math.max(estimateMicro,Math.ceil(auPlusReel/SEUIL_DE_L_ANNONCE));
 return{capMicro,estimateMicro,maximumCalls,reused,requests,briefHashes,routeReason,fingerprint:imageBindingHash({input,requests,briefHashes,capMicro,estimateMicro,routeReason})};
}
