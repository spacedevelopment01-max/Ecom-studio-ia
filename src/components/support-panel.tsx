"use client";
import {useEffect,useRef,useState} from 'react';
import {api,Button,Card,formatDate,useApi,useToast} from './ui';
import {useT} from './i18n';
import {useRelecture} from './studio/publications-commun';
import {useBrouillon} from './studio/garde';
type Ticket={id:string;subject:string;category:string;status:string;client?:{name:string;email:string};messages:{id:string;staff:boolean;text:string;createdAt:number}[];diagnostic:null|{status:string;progress:number;resultPresent:boolean;usageEntries:number;budgetPct:number|null}};
const field='w-full rounded-xl border border-line bg-card p-3 text-sm';
const SUJETS:Record<string,[string,string]>={account:['Compte et accès','Account and access'],billing:['Paiement et abonnement','Payment and subscription'],generation:['Création et résultat IA','Creation and AI result'],other:['Autre demande','Other request']};
export function SupportPanel({queue=false}:{queue?:boolean}){
 const t=useT(),toast=useToast(),{data,error,reload}=useApi<{tickets:Ticket[];creations?:{id:string;nom:string;projet:string|null;le:number;ratee:boolean}[]}>(queue?'/api/support?queue=1':'/api/support');
 // La demande d'effacement (« Mes données personnelles ») ouvre un suivi ici : la liste se relit.
 useRelecture(reload,/^\/api\/me\/privacy$/);
 // La cloche mène ici : le panneau est sous les abonnements, qui arrivent après lui et le poussent plus bas.
 const repere=queue?'assistance-equipe':'assistance',lu=!!data;
 useEffect(()=>{if(lu&&window.location.hash===`#${repere}`)document.getElementById(repere)?.scrollIntoView();},[lu,repere]);
 const [subject,setSubject]=useState(''),[category,setCategory]=useState('account'),[text,setText]=useState(''),[jobId,setJobId]=useState(''),[busy,setBusy]=useState(false);
 const key=useRef<string|null>(null);
 // Une création gardée dans son brouillon et sortie de la liste depuis ne part pas avec sa demande sans qu'il la voie.
 const creations=data?.creations??[],concernee=creations.some(c=>c.id===jobId)?jobId:'';
 // Un message commencé, ou refusé, l'attend : une page rechargée l'effaçait.
 useBrouillon(queue?'assistance:equipe':'assistance:nouvelle',{depart:'',valeur:{subject,category,text,jobId},modifie:!!(subject+text+jobId).trim(),remettre:(v:{subject:string;category:string;text:string;jobId:string})=>{setSubject(v.subject);setCategory(v.category);setText(v.text);setJobId(v.jobId);}});
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);try{key.current??=crypto.randomUUID();await api('/api/support',{body:{action:'create',subject,category,text,requestKey:key.current,...(concernee?{jobId:concernee}:{})}});key.current=null;setSubject('');setText('');setJobId('');await reload();toast('ok',t('Votre demande est enregistrée. Retrouvez son suivi ci-dessous.','Your request is saved. Track it below.'));}catch(e){toast('bad',(e as Error).message);}finally{setBusy(false);}}
 return <Card className="p-6 sm:p-7" data-support-panel>
  <h2 className="font-display text-2xl font-semibold">{queue?t('Demandes à traiter','Requests to review'):t('Assistance et suivi','Support and tracking')}</h2>
  <p className="mt-2 text-sm text-ink-2">{t("Dites ce qui vous bloque : votre demande et nos réponses restent ici. À elle seule, une demande ne relance aucune création et ne rembourse rien. N'écrivez jamais de clé ni de mot de passe.",'Tell us what is blocking you: your request and our replies stay here. On its own, a request does not restart a creation or refund anything. Never write a key or a password.')}</p>
  {!queue&&<form onSubmit={submit} className="mt-4 grid gap-3">
   <label className="grid gap-1 text-sm">{t('Objet','Subject')}<input className={field} required minLength={3} maxLength={160} value={subject} onChange={e=>setSubject(e.target.value)} /></label>
   <label className="grid gap-1 text-sm">{t('Sujet de la demande','Request category')}<select className={field} value={category} onChange={e=>setCategory(e.target.value)}>{Object.entries(SUJETS).map(([k,[fr,en]])=><option key={k} value={k}>{t(fr,en)}</option>)}</select></label>
   <label className="grid gap-1 text-sm">{t('Votre message','Your message')}<textarea className={field} required rows={4} maxLength={4000} value={text} onChange={e=>setText(e.target.value)} /></label>
   {!!creations.length&&<label className="grid gap-1 text-sm">{t('La création concernée (facultatif)','The creation concerned (optional)')}<select className={field} value={concernee} onChange={e=>setJobId(e.target.value)}><option value="">{t('Aucune en particulier','None in particular')}</option>{creations.map(c=><option key={c.id} value={c.id}>{[c.nom,c.projet,formatDate(c.le),c.ratee?t("n'a pas abouti",'did not finish'):''].filter(Boolean).join(' · ')}</option>)}</select></label>}
   <Button type="submit" disabled={busy}>{busy?t('Enregistrement…','Saving…'):t('Enregistrer ma demande','Save my request')}</Button>
  </form>}
  <div className="mt-6 grid gap-4">{data?.tickets.map(ticket=><SupportThread key={ticket.id} ticket={ticket} reload={reload} staffView={queue} />)}{data?.tickets.length===0&&<p className="text-sm text-muted">{t('Aucune demande enregistrée.','No saved request.')}</p>}{!data&&error&&<p role="alert" className="text-sm text-bad">{error}</p>}</div>
 </Card>;
}
function SupportThread({ticket,reload,staffView}:{ticket:Ticket;reload:()=>unknown;staffView:boolean}){
 const t=useT(),toast=useToast(),[text,setText]=useState(''),[busy,setBusy]=useState(false),key=useRef<string|null>(null);
 useBrouillon(`assistance:${ticket.id}`,{depart:'',valeur:text,modifie:!!text.trim(),remettre:setText});
 const state=ticket.status==='closed'?t('Clôturée','Closed'):ticket.status==='in_progress'?t('En cours de traitement','In progress'):t('En attente de traitement','Awaiting review');
 const taskState=ticket.diagnostic?.status==='failed'?t('Échec','Failed'):ticket.diagnostic?.status==='done'?t('Terminée','Completed'):ticket.diagnostic?.status==='cancelled'?t('Annulée','Canceled'):t('À vérifier','To check');
 async function send(status?:'open'|'in_progress'|'closed'){setBusy(true);try{key.current??=crypto.randomUUID();await api('/api/support',{body:{action:'reply',id:ticket.id,...(text.trim()?{text}:{}),...(status?{status}:{}),requestKey:key.current}});key.current=null;setText('');await reload();}catch(e){toast('bad',(e as Error).message);}finally{setBusy(false);}}
 return <details className="rounded-2xl border border-line p-4" data-support-ticket><summary className="cursor-pointer break-words font-medium">{ticket.subject} · {state}{ticket.client&&<span className="mt-0.5 block text-sm font-normal text-ink-2">{[ticket.client.name,ticket.client.email].filter(Boolean).join(' · ')}</span>}</summary>
  <p className="mt-2 text-xs text-muted">{SUJETS[ticket.category]?`${t(...SUJETS[ticket.category])} · `:''}{t('Référence','Reference')} : {ticket.id}</p>
  {ticket.diagnostic&&<p className="mt-3 rounded-xl bg-paper-2 p-3 text-sm">{t('Tâche','Task')} : {taskState} · {Math.round(ticket.diagnostic.progress*100)} % · {ticket.diagnostic.resultPresent?t('résultat enregistré','saved result'):t('aucun résultat enregistré','no saved result')} · {ticket.diagnostic.usageEntries} {t('écriture(s) de consommation','usage entries')}{ticket.diagnostic.budgetPct!=null?` · ${ticket.diagnostic.budgetPct} % ${t('du budget actuel (repère, pas le solde historique)','of current budget (reference, not historical balance)')}`:''}</p>}
  <ul className="mt-3 space-y-3">{ticket.messages.map(m=><li key={m.id} className="rounded-xl bg-paper-2 p-3 text-sm"><strong>{m.staff?t('Équipe','Team'):ticket.client?ticket.client.name||ticket.client.email:t('Vous','You')}</strong> <span className="text-xs text-muted">{formatDate(m.createdAt)}</span><p className="mt-1 whitespace-pre-wrap break-words">{m.text}</p></li>)}</ul>
  <label className="mt-4 grid gap-1 text-sm">{t('Ajouter un message','Add a message')}<textarea className={field} rows={2} maxLength={4000} value={text} onChange={e=>setText(e.target.value)} /></label>
  <div className="mt-3 flex flex-wrap gap-2">{staffView&&<Button disabled={busy} onClick={()=>send('in_progress')}>{t('Prendre en charge','Start review')}</Button>}<Button disabled={busy||!text.trim()} onClick={()=>send()}>{t('Envoyer dans le suivi','Send to thread')}</Button><Button disabled={busy} onClick={()=>send(ticket.status==='closed'?'open':'closed')}>{ticket.status==='closed'?t('Rouvrir','Reopen'):t('Clôturer','Close')}</Button></div>
 </details>;
}
