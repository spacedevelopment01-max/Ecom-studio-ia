/** Routes explicites : aucun appel fournisseur lors du devis, aucune image intermédiaire implicite. */
import { mediaRouteFor } from '../ai/media-providers';
import { mediaModel } from '../ai/media-models';
import { requirePrice,usdToEur } from '../ai/config';
import { L } from '../i18n-server';
export type SceneGeneration='direct'|'reference'|'staged';
/**
 * Aucun modèle vidéo utilisable (pas de route, pas d'adaptateur, pas de tarif) : la vidéo « image fixe puis mouvement »
 * prend alors le plan sûr. Une durée trop longue pour le modèle n'en est pas un : sa raison reste dite au client.
 */
export const noAnimatedModel=(r:ReturnType<typeof sceneGenerationRoute>)=>!r.allowed&&r.code!=='duration';
/**
 * Les façons de créer les plans que ce Studio sait vraiment faire aujourd'hui (23 décembre 2026) : l'écran ne propose que celles-là. Avant,
 * « L'IA filme directement chaque plan » s'ouvrait par défaut et répondait « pas disponible », alors que les deux autres marchaient.
 * « D'abord une image fixe » marche toujours : sans modèle, le Studio monte les vraies photos.
 */
export const faconsDeFilmer=():Record<SceneGeneration,boolean>=>({direct:!noAnimatedModel(sceneGenerationRoute('direct',5)),reference:!noAnimatedModel(sceneGenerationRoute('reference',5)),staged:true});
export function sceneGenerationRoute(kind:SceneGeneration,seconds:number,aspect:"16:9"|"9:16"="16:9"){
 const usage=kind==='direct'?'text_video':'product_video';
 const route=mediaRouteFor(usage,{imageToVideo:kind!=='direct',people:false});
 if(!route)return {allowed:false as const,code:'no_route' as const,reason:L('La création de vidéos filmées par l’IA n’est pas disponible en ce moment. Vous pouvez monter une vidéo gratuite avec vos images.','AI-filmed video is not available right now. You can edit a free video from your images.')};
 const model=mediaModel(route.provider,route.model);
 // Le moteur existant fournit actuellement le texte-vers-vidéo avec cet adaptateur uniquement.
 if(!model || (kind==='direct'&&model.adapter!=='alibaba_video'))return {allowed:false as const,code:'no_adapter' as const,reason:L('Une vidéo créée sans image de départ n’est pas disponible en ce moment : partez d’une de vos images.','A video created without a starting image is not available right now: start from one of your images.')};
 const duration=model.durations?.find(d=>d>=Math.ceil(seconds))??(model.durations?.length?null:Math.ceil(seconds));
 if(duration==null)return {allowed:false as const,code:'duration' as const,reason:L('Une scène est trop longue : ajoutez une scène, ou raccourcissez la vidéo.','One scene is too long: add a scene, or shorten the video.')};
 try{const price=requirePrice(route.provider,route.model);if(price.unit!=='video_second')throw Error();return {allowed:true as const,...route,usage,seconds:duration,unitMicro:Math.round(duration*price.perSecond*usdToEur()*1e6),generation:kind};}catch{return {allowed:false as const,code:'no_price' as const,reason:L('Le prix de cette vidéo ne peut pas être annoncé pour l’instant : rien n’est lancé.','The price of this video can’t be shown right now: nothing was started.')};}
}
