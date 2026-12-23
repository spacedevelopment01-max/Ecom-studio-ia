/** Métadonnées locales uniquement : même moteur pour l’écran Fichiers et SINA. Aucun octet ni version de contenu recréé. */
import { L } from "@/lib/i18n-server";
import {HttpError} from './auth';
import {one,run,tx} from './db';
import {stableHash} from './brain/hash';
import type {Asset} from './library';
export const fileMetadataFingerprint=(a:Asset)=>stableHash('native-file-metadata-1',{id:a.id,projectId:a.project_id,userId:a.user_id,version:a.version,name:a.name,folderId:a.folder_id,status:a.status,deletedAt:a.deleted_at});
export function changeFileMetadata(scope:{assetId:string;projectId:string;userId:string},change:{name?:string;folderId?:string|null},expectedFingerprint?:string):Asset{
 return tx(()=>{
  const a=one<Asset>('SELECT * FROM assets WHERE id=? AND project_id=? AND user_id=?',scope.assetId,scope.projectId,scope.userId);
  if(!a)throw new HttpError(404,L("Ce fichier n'est plus là.", "This file is gone."));
  if(expectedFingerprint&&fileMetadataFingerprint(a)!==expectedFingerprint)throw new HttpError(409,L("Ce fichier a changé entre-temps : la proposition est à refaire.", "This file changed in the meantime: the suggestion must be redone."),'conversation_file_stale');
  if(change.name!==undefined&&(!change.name.trim()||change.name.length>200))throw new HttpError(400,L("Ce nom de fichier n'est pas possible.", "This file name isn't possible."));
  if(change.folderId&&!one('SELECT 1 FROM folders WHERE id=? AND project_id=?',change.folderId,scope.projectId))throw new HttpError(404,L("Ce dossier n'est plus là.", "This folder is gone."));
  // Un nom choisi par le client s'affiche tel quel, même s'il ressemble à un nom de machine (nom-de-fichier.ts).
  if(change.name!==undefined)run("UPDATE assets SET meta=json_set(CASE WHEN json_valid(meta) THEN meta ELSE '{}' END,'$.nomDuClient',json('true')) WHERE id=?",a.id);
  run('UPDATE assets SET name=?,folder_id=? WHERE id=? AND project_id=? AND user_id=?',change.name??a.name,change.folderId===undefined?a.folder_id:change.folderId,a.id,scope.projectId,scope.userId);
  const saved=one<Asset>('SELECT * FROM assets WHERE id=? AND project_id=? AND user_id=?',a.id,scope.projectId,scope.userId)!;
  if(saved.name!==(change.name??a.name)||saved.folder_id!==(change.folderId===undefined?a.folder_id:change.folderId))throw new HttpError(409,L("Le fichier n'a pas pu être enregistré. Il faut réessayer.", "The file couldn't be saved. Try again."));
  return saved;
 });
}

/** Same native trash restoration for Fichiers and SINA; content versions/bytes never change. */
export function restoreFileMetadata(scope:{assetId:string;projectId:string;userId:string},expectedFingerprint?:string):Asset{
 return tx(()=>{
  const a=one<Asset>('SELECT * FROM assets WHERE id=? AND project_id=? AND user_id=?',scope.assetId,scope.projectId,scope.userId);
  if(!a)throw new HttpError(404,L("Ce fichier n'est plus là.", "This file is gone."));
  if(expectedFingerprint&&fileMetadataFingerprint(a)!==expectedFingerprint)throw new HttpError(409,L("Ce fichier a changé entre-temps : la demande est à refaire (c'est gratuit).", "This file changed in the meantime: the request must be redone (it's free)."));
  run('UPDATE assets SET deleted_at=NULL WHERE id=? AND project_id=? AND user_id=?',a.id,scope.projectId,scope.userId);
  const saved=one<Asset>('SELECT * FROM assets WHERE id=? AND project_id=? AND user_id=?',a.id,scope.projectId,scope.userId)!;
  if(saved.deleted_at!==null)throw new HttpError(409,L("Le fichier n'a pas pu être remis à sa place. Recommencez.", "The file couldn't be restored. Try again."));
  return saved;
 });
}
