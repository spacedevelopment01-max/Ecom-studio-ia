/**
 * Retouche par l'IA d'une photo déjà livrée (publicité, publication) : le client écrit ce qu'il veut changer
 * (« ajoute des pétales sur la table », « lumière plus chaude »), la photo est envoyée telle quelle au modèle d'images
 * de l'usage « Publicités », et seule la demande est appliquée. Payant (forfait IA, accord demandé dans le studio) ;
 * l'image d'origine est gardée (nouvelle image liée à la première) : le client peut toujours revenir en arrière.
 */
import sharp from "sharp";
import { assetData, assetMeta, getAsset, saveAsset } from "../library";
import { editPhoto } from "../ai/media-providers";
import { UserFacingError, type JobContext } from "../jobs";
import { L } from "../i18n-server";
import { pngSansPerte } from "../media/signature-ia";
import { dimensionsDroites, rapportLePlusProche, tailleLibre } from "./formats";
import type { PhotoEditInput } from "./edit-request";

/**
 * CE QUI PART À L'OUTIL POUR RETOUCHER CETTE PHOTO : la même demande au devis (`native-edit-approval.ts`) et à l'envoi. La
 * taille demandée suit la vraie proportion de la photo, telle qu'on la voit (orientation du téléphone appliquée).
 */
export async function demandeDeRetouche(image: Buffer, instruction: string): Promise<PhotoEditInput> {
  const { w, h } = await dimensionsDroites(image);
  return { image, instruction, aspect: rapportLePlusProche(w, h), taille: tailleLibre(w, h), usage: "ad_visual" };
}

export async function editProjectPhoto(ctx: JobContext, projectId: string, assetId: string, instruction: string): Promise<{ assetId: string; sourceAssetId: string }> {
  const src = getAsset(assetId);
  if (!src || src.project_id !== projectId || src.deleted_at || !/^image\//.test(src.mime)) throw new UserFacingError(L("Photo introuvable dans ce projet.", "Photo not found in this project."));
  const ask = instruction.trim();
  if (ask.length < 3) throw new UserFacingError(L("Décrivez la modification souhaitée.", "Describe the change you want."));
  const recipe=assetMeta<Record<string,any>>(src);
  if (recipe.aiPost) {
    const { generateAiPostImage }=await import("../engine/ai-post-image");
    const { redoRequest }=await import("../media/ai-image-variants");
    const { nearestAspect }=await import("./formats");
    const dimensions=await sharp(assetData(src)).metadata();
    const req=redoRequest(recipe,{aspect:nearestAspect(dimensions.width??1080,dimensions.height??1350),instruction:ask});
    const out=await generateAiPostImage(ctx,projectId,{...req,sourceAssetId:src.id});
    return {assetId:out.assetId,sourceAssetId:src.id};
  }
  const demande = await demandeDeRetouche(assetData(src), ask);
  ctx.progress(.2, L("Retouche de la photo par l'IA…", "AI is editing the photo…"));
  const img = await editPhoto({ userId: ctx.job.user_id, projectId, jobId: ctx.job.id, usageKey: `photo-edit:${ctx.job.id}` }, demande);
  // L'image rendue est gardée TELLE QUELLE : elle a la proportion de la photo (le cadrage gardé dans une création, en parts
  // de l'image, reste juste) et sa signature « fait par l'IA ». Avant, elle était recadrée aux dimensions de la photo, et
  // le produit perdait ses bords ; un autre outil qui rend un autre format n'est pas recadré non plus.
  const a = await saveAsset({
    projectId,
    userId: ctx.job.user_id,
    data: await pngSansPerte(img),
    name: `${(src.name || "photo").replace(/\.[a-z0-9]+$/i, "")}-retouche.png`,
    mime: "image/png",
    role: src.role ?? "ad",
    folderKey: "images.ads",
    origin: "generated",
    sourceAssetId: src.id,
    versionOf:src.version_of??src.id,
    meta: { photoEdit: { from: src.id, instruction: ask }, recipe: L(`Retouche demandée à l'IA : « ${ask} »`, `Edit asked to the AI: "${ask}"`) },
  });
  ctx.progress(1, L("Photo retouchée.", "Photo edited."));
  return { assetId: a.id, sourceAssetId: src.id };
}
