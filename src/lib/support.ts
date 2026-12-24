/** Assistance interne persistante. Aucun e-mail, paiement, essai IA ou geste commercial automatique : chacun l'apprend dans la cloche du Studio. */
import {all,id,now,one,run,tx} from './db';
import {HttpError,type User} from './auth';
import {L,runWithLang,userLang} from './i18n-server';
import {notify} from './projects';
import {redact} from './redact';
import {subscriptionOfProject} from './project-billing';
type Ticket={id:string;user_id:string;project_id:string|null;subject:string;category:string;job_id:string|null;status:string;created_at:number;updated_at:number};
function owned(user:User,key:string){const t=one<Ticket>('SELECT * FROM support_tickets WHERE id=?',key);if(!t||(t.user_id!==user.id&&user.role!=='admin'))throw new HttpError(404,L('Demande introuvable.','Request not found.'));return t;}
function diagnostic(t:Ticket){
 if(!t.job_id)return null;
 const job=one<{id:string;type:string;status:string;progress:number;result:string|null}>('SELECT id,type,status,progress,result FROM jobs WHERE id=? AND user_id=?',t.job_id,t.user_id);if(!job)return null;
 const usage=one<{amount:number;n:number}>('SELECT COALESCE(SUM(billed),0) amount,COUNT(*) n FROM usage_events WHERE job_id=?',job.id)!;
 const key=t.project_id?subscriptionOfProject(t.project_id)?.user_id:null;
 const wallet=key?one<{monthly_allowance:number}>('SELECT monthly_allowance FROM wallets WHERE user_id=?',key):null;
 return {id:job.id,type:job.type,status:job.status,progress:job.progress,resultPresent:!!job.result,usageEntries:usage.n,budgetPct:wallet?.monthly_allowance?Math.round(usage.amount/wallet.monthly_allowance*10000)/100:null,basis:'current_allowance_not_historical'};
}
function view(t:Ticket){return {id:t.id,subject:t.subject,category:t.category,status:t.status,projectId:t.project_id,createdAt:t.created_at,updatedAt:t.updated_at,diagnostic:diagnostic(t),messages:all<{id:string;staff:number;body:string;created_at:number}>('SELECT id,staff,body,created_at FROM support_messages WHERE ticket_id=? ORDER BY created_at DESC,rowid DESC LIMIT 100',t.id).reverse().map(m=>({id:m.id,staff:!!m.staff,text:redact(m.body),createdAt:m.created_at}))};}
/** Qui demande : l'équipe lisait une demande sans savoir de qui elle venait. */
const client=(userId:string)=>one<{name:string;email:string}>('SELECT name,email FROM users WHERE id=?',userId)??{name:'',email:''};
export function supportRequests(user:User,queue=false){if(queue&&user.role!=='admin')throw new HttpError(403,L('Accès réservé à l’administration.','Administrator access only.'));
 // L'équipe voit d'abord ce qui attend : une demande clôturée hier ne passe pas devant une demande ouverte depuis trois jours.
 return all<Ticket>(`SELECT * FROM support_tickets ${queue?"ORDER BY status='closed',updated_at DESC":'WHERE user_id=? ORDER BY updated_at DESC'} LIMIT 50`,...(queue?[]:[user.id])).map(t=>({...view(t),...(queue?{client:client(t.user_id)}:{})}));}
/** Ses dernières créations, pour dire de laquelle il parle : l'assistance lui demandait une « référence de tâche » qu'aucun écran ne montre. */
export function creationsRecentes(user:User){return all<{id:string;label:string;status:string;created_at:number;projet:string|null}>("SELECT j.id,j.label,j.status,j.created_at,p.name projet FROM jobs j LEFT JOIN projects p ON p.id=j.project_id WHERE j.user_id=? AND trim(j.label)<>'' ORDER BY j.created_at DESC LIMIT 15",user.id).map(j=>({id:j.id,nom:j.label,projet:j.projet,le:j.created_at,ratee:j.status==='failed'}));}
/** Une demande attendait que quelqu'un pense à ouvrir cette page, et sa réponse aussi (24 décembre 2026) : la cloche prévient l'autre côté, dans sa langue. */
function prevenir(t:Ticket,auteur:User,quoi:'nouvelle'|'message'|Ticket['status']){
 const dire=(a:string,titre:[string,string],texte:string,lien:string)=>runWithLang({ui:userLang(a)},()=>notify(a,null,L(...titre),texte,'info',lien));
 if(t.user_id!==auteur.id){dire(t.user_id,quoi==='closed'?['Votre demande est clôturée','Your request is closed']:quoi==='in_progress'?['Votre demande est prise en charge','Your request is being handled']:quoi==='open'?['Votre demande est rouverte','Your request is open again']:["L'équipe vous a répondu",'The team replied to you'],t.subject,'/studio/compte#assistance');return;}
 if(quoi!=='nouvelle'&&quoi!=='message')return;
 const c=client(t.user_id),qui=c.name||c.email;
 for(const a of all<{id:string}>("SELECT id FROM users WHERE role='admin' AND id<>?",auteur.id))dire(a.id,quoi==='nouvelle'?['Un client demande de l’aide','A customer needs help']:['Un client a répondu à sa demande','A customer replied to their request'],`${qui} : ${t.subject}`,'/studio/compte#assistance-equipe');
}
export function createSupportRequest(user:User,b:{subject:string;category:string;text:string;requestKey:string;projectId?:string;jobId?:string}){
 if(b.projectId&&!one('SELECT 1 FROM projects WHERE id=? AND user_id=?',b.projectId,user.id))throw new HttpError(404,L('Projet introuvable.','Project not found.'));
 const job=b.jobId?one<{project_id:string|null}>('SELECT project_id FROM jobs WHERE id=? AND user_id=?',b.jobId,user.id):null;
 if(b.jobId&&(!job||(b.projectId&&job.project_id!==b.projectId)))throw new HttpError(404,L('Tâche introuvable.','Task not found.'));
 const text=redact(b.text),subject=redact(b.subject);
 return tx(()=>{
  const prior=one<Ticket>('SELECT * FROM support_tickets WHERE user_id=? AND request_key=?',user.id,b.requestKey);
  if(prior){const first=one<{body:string}>('SELECT body FROM support_messages WHERE ticket_id=? ORDER BY created_at,rowid LIMIT 1',prior.id);if(prior.subject!==subject||first?.body!==text||prior.category!==b.category||prior.project_id!==(b.projectId??job?.project_id??null)||prior.job_id!==(b.jobId??null))throw new HttpError(409,L('Cette demande a changé : actualisez avant de la renvoyer.','This request changed: refresh before resending.'));return view(prior);}
  const key=id();run('INSERT INTO support_tickets(id,user_id,project_id,subject,category,job_id,request_key,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)',key,user.id,b.projectId??job?.project_id??null,subject,b.category,b.jobId??null,b.requestKey,now(),now());
  run('INSERT INTO support_messages(id,ticket_id,user_id,staff,body,request_key,created_at) VALUES(?,?,?,?,?,?,?)',id(),key,user.id,0,text,b.requestKey,now());
  prevenir(owned(user,key),user,'nouvelle');
  return view(owned(user,key));
 });
}
export function replySupport(user:User,b:{id:string;text?:string;requestKey:string;status?:'open'|'in_progress'|'closed'}){
 return tx(()=>{const t=owned(user,b.id);let ecrit=false;if(b.status==='in_progress'&&user.role!=='admin')throw new HttpError(403,L('Statut réservé à l’équipe.','Team status only.'));
  if(b.text){const text=redact(b.text);const prior=one<{body:string}>('SELECT body FROM support_messages WHERE ticket_id=? AND user_id=? AND request_key=?',t.id,user.id,b.requestKey);if(prior&&prior.body!==text)throw new HttpError(409,L('Ce message a changé : actualisez avant de le renvoyer.','This message changed: refresh before resending.'));ecrit=run('INSERT OR IGNORE INTO support_messages(id,ticket_id,user_id,staff,body,request_key,created_at) VALUES(?,?,?,?,?,?,?)',id(),t.id,user.id,user.role==='admin'?1:0,text,b.requestKey,now()).changes>0;}
  // Un message du client rouvre sa demande ; une réponse de l'équipe ne remet pas « En attente de traitement » une demande déjà prise en charge.
  run('UPDATE support_tickets SET status=?,updated_at=? WHERE id=?',b.status??(b.text&&user.role!=='admin'?'open':t.status),now(),t.id);
  // Le même envoi reçu deux fois ne prévient qu'une fois.
  if(ecrit)prevenir(t,user,'message');else if(!b.text&&b.status&&b.status!==t.status)prevenir(t,user,b.status);
  return view(owned(user,t.id));
 });
}
