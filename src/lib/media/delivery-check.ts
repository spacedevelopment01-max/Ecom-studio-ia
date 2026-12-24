/** Contrôle de livraison après les moteurs existants : présence, propriétaire, fichier décodable et destination.
 * La qualité métier/visuelle reste du ressort des barrières existantes, jamais remplacée par ce contrôle technique. */
import sharp from "sharp";
import { getAsset, assetData } from "../library";
import { json } from "../db";
import { UserFacingError } from "../jobs";
import { L } from "../i18n-server";
import { isAutoUsable } from "../quality/usable";
import { redact } from "../redact";
import fs from "node:fs";
import { storagePath } from "../storage";
import { execTool } from "../exec-tool";

export type ImageDelivery = { state: "delivered" | "partial" | "review"; message: string; assetIds: string[]; expected: number; delivered: number; review: number };
export async function imageDelivery(projectId: string, references: (string | null | undefined)[], opts: { expected?: number; adGallery?: boolean; reasons?: string[] } = {}): Promise<ImageDelivery> {
  const ids=[...new Set(references.filter((id):id is string=>!!id))];
  const expected=Math.max(1,Math.floor(opts.expected??ids.length));
  function refuse(fr:string,en:string):never {throw new UserFacingError(L(fr,en)+L(" Ce qui a été créé est gardé dans vos images écartées et compté dans votre budget ; rien d'autre n'est lancé sans votre accord."," What was created is kept in your set-aside images and counted in your budget; nothing else starts without your agreement."));}
  // Une raison se lit comme une suite de la phrase, jamais comme un code collé après un point.
  const dites=[...new Set((opts.reasons??[]).map(x=>(x??"").trim().replace(/[.\s]+$/,"")).filter(Boolean))],reason=dites.length?redact(dites.join(" ; ")).slice(0,400):"";
  if(!ids.length)refuse(expected>1?`Aucune image n'a passé le contrôle${reason?" : "+reason:""}.`:`L'image n'a pas passé le contrôle${reason?" : "+reason:""}.`,expected>1?`No image passed the check${reason?": "+reason:""}.`:`The image didn't pass the check${reason?": "+reason:""}.`);
  let review=0;
  for(const id of ids){
    const a=getAsset(id);
    if(!a||a.project_id!==projectId||a.deleted_at)refuse("Une image manque à ce projet.","An image is missing from this project.");
    const meta=json<any>(a.meta,{});
    if(a.status==="rejected"||meta.gate?.fatal||meta.gate?.verdict==="REJECTED")refuse("Une image n'a pas passé le contrôle.","An image didn't pass the check.");
    if(a.kind!=="image"||!/^image\/(png|jpeg|webp|avif|gif)$/.test(a.mime))refuse("Le fichier reçu n'est pas une image utilisable.","The file received isn't a usable image.");
    try {const data=assetData(a);if(!data.length)throw Error("empty");const info=await sharp(data).metadata();if(!info.width||!info.height)throw Error("dimensions");await sharp(data).stats();}
    catch{refuse("Le fichier de l'image est absent ou illisible.","The image file is missing or unreadable.");}
    if(opts.adGallery && (a.role!=="ad"||!meta.aiAd||!["ready","approved"].includes(a.status)))refuse("La publicité ne se retrouve pas dans votre galerie.","The ad can't be found in your gallery.");
    if(a.status==="review"||!isAutoUsable(a))review++;
  }
  const state=ids.length<expected?"partial":review?"review":"delivered";
  const n=ids.length,message=state==="partial"?L(`${n} image${n>1?"s":""} sur ${expected} ${n>1?"sont prêtes":"est prête"} ; il en manque ${expected-n}.`,`${n} of ${expected} images ${n===1?"is":"are"} ready; ${expected-n} missing.`):review?L(n>1?`Vos ${n} images sont prêtes : regardez-les avant de vous en servir.`:"Votre image est prête : regardez-la avant de vous en servir.",n>1?`Your ${n} images are ready: look at them before using them.`:"Your image is ready: look at it before using it."):L(n>1?`Vos ${n} images sont prêtes.`:"Votre image est prête.",n>1?`Your ${n} images are ready.`:"Your image is ready.");
  return {state,message,assetIds:ids,expected,delivered:ids.length,review};
}

/** Un fichier vidéo est attendu, pas seulement un scénario ou un document de montage. Aucun appel réseau. */
export async function videoDelivery(projectId:string,assetId:string|null|undefined) {
  function refuse(raison=""):never {
    if(raison)throw new UserFacingError(L(`La vidéo n'a pas passé son contrôle : ${raison}. Ce qui est fait est gardé ; rien ne se relance tout seul.`,`The video didn't pass its check: ${raison}. What's done is kept; nothing restarts on its own.`));
    throw new UserFacingError(L("La vidéo ne peut pas être livrée : il manque sa photo de départ, son fichier ou sa vérification. Ce qui est fait est gardé ; rien ne se relance tout seul.","The video can't be delivered: its starting photo, its file or its check is missing. What's done is kept; nothing restarts on its own."));
  }
  const a=assetId?getAsset(assetId):null;
  if(!a||a.project_id!==projectId||a.deleted_at||a.kind!=="video"||!/^video\//.test(a.mime))refuse();
  const meta=json<any>(a.meta,{});
  // Refusée par son contrôle : la raison trouvée se dit ; « il manque sa photo de départ » envoyait le client chercher une photo qui était là.
  if(a.status==="rejected"||meta.gate?.fatal||meta.gate?.verdict==="REJECTED")refuse(redact(String(meta.gate?.reason??"").replace(/^(?:à corriger|à ne pas garder|to fix|not to be kept)\s*:\s*/i,"").replace(/[.\s]+$/,"")).slice(0,300));
  try{
    const file=storagePath(a.storage_key);if(!fs.statSync(file).isFile()||fs.statSync(file).size===0)refuse();
    const {stdout}=await execTool("ffprobe",["-v","error","-protocol_whitelist","file,pipe","-show_entries","format=duration:stream=codec_type,width,height","-of","json",file],{timeout:15000});
    const probe=JSON.parse(stdout),duration=Number(probe.format?.duration);
    if(!Number.isFinite(duration)||duration<=0||!probe.streams?.some((s:any)=>s.codec_type==="video"&&s.width>0&&s.height>0))refuse();
    await execTool("ffmpeg",["-v","error","-protocol_whitelist","file,pipe","-i",file,"-frames:v","1","-an","-f","null","-"],{timeout:15000});
  }catch{refuse();}
  const review=a.status==="review"||!isAutoUsable(a);
  return {state:review?"review":"delivered",message:review?L("Votre vidéo est prête : regardez-la avant de vous en servir.","Your video is ready: watch it before using it."):L("Votre vidéo est prête.","Your video is ready."),assetIds:[a.id],expected:1,delivered:1,review:review?1:0};
}
