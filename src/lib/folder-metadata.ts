/** Native folder metadata, shared by the manual API and conversational proposals. */
import {HttpError} from './auth';
import {all,one,run,tx} from './db';
import {isDescendant,type Folder} from './library';
import {stableHash} from './brain/hash';
import {L} from './i18n-server';

export const folderTreeFingerprint=(projectId:string)=>stableHash('native-folder-tree-1',all<Folder>('SELECT * FROM folders WHERE project_id=? ORDER BY id',projectId));
export function changeFolderMetadata(projectId:string,folderId:string,change:{name?:string;parentId?:string|null},expectedTree?:string):Folder{
 return tx(()=>{
  const f=one<Folder>('SELECT * FROM folders WHERE id=? AND project_id=?',folderId,projectId);
  if(!f)throw new HttpError(404,L('Dossier introuvable.','Folder not found.'));
  if(expectedTree&&folderTreeFingerprint(projectId)!==expectedTree)throw new HttpError(409,L("Les dossiers ont changé entre-temps : la demande est à refaire (c'est gratuit).", "The folders changed in the meantime: the request must be redone (it's free)."));
  if(change.name!==undefined&&(!change.name.trim()||change.name.trim().length>120))throw new HttpError(400,L("Ce nom de dossier n'est pas possible.", "This folder name isn't possible."));
  if(change.parentId!==undefined){
   if(change.parentId&&(change.parentId===f.id||isDescendant(projectId,f.id,change.parentId)))throw new HttpError(400,L('Impossible de déplacer un dossier dans lui-même.','A folder cannot be moved into itself.'));
   if(change.parentId&&!one('SELECT 1 FROM folders WHERE id=? AND project_id=?',change.parentId,projectId))throw new HttpError(404,L('Dossier de destination introuvable.','Destination folder not found.'));
  }
  const fields:string[]=[],values:(string|null)[]=[];
  if(change.name!==undefined){fields.push('name=?');values.push(change.name.trim());}
  if(change.parentId!==undefined){fields.push('parent_id=?');values.push(change.parentId);}
  if(fields.length)run(`UPDATE folders SET ${fields.join(',')} WHERE id=? AND project_id=?`,...values,folderId,projectId);
  const saved=one<Folder>('SELECT * FROM folders WHERE id=? AND project_id=?',folderId,projectId)!;
  if(saved.name!==(change.name===undefined?f.name:change.name.trim())||saved.parent_id!==(change.parentId===undefined?f.parent_id:change.parentId))throw new HttpError(409,L("Le dossier n'a pas pu être enregistré. Recommencez.", "The folder couldn't be saved. Try again."));
  return saved;
 });
}
