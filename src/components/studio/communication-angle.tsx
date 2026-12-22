"use client";
import {useEffect,useState} from 'react';
import {useApi} from '../ui';
import {useT} from '../i18n';
import {useProject} from './project-context';
import type {StrategyState,AngleId} from '@/lib/marketing-strategy/types';
export function useCommunicationAngle(){return useState<AngleId|undefined>();}
/** Un client de services qui n'a pas encore d'angle : ce qui se prépare tout seul attend son choix. */
export function useAngleAbsent(){const {id}=useProject();const {data}=useApi<StrategyState>(`/api/projects/${id}/marketing-strategy`);return data?.scope==='service_communication'&&!data.usedAngleIds.length&&!data.sansAngle;}
export function CommunicationAngleSelector({value,onChange}:{value:AngleId|undefined;onChange:(value:AngleId|undefined)=>void}){
 const {id}=useProject(),t=useT();const {data}=useApi<StrategyState>(`/api/projects/${id}/marketing-strategy`);
 useEffect(()=>{if(data?.scope==='service_communication'&&!value&&data.active)onChange(data.active.angleId);},[data?.active?.id]);
 if(data?.scope!=='service_communication')return null;
 // Il a choisi de se passer d'angle, et n'en a jamais eu : rien à choisir ici, sa communication se fait sur sa marque.
 if(!data.usedAngleIds.length&&data.sansAngle)return null;
 // Aucun angle choisi : le dire et mener au bon endroit, au lieu d'une liste vide et d'un refus après coup.
 if(!data.usedAngleIds.length)return <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-warn-soft p-4 text-sm text-warn" data-angle-absent>
 <p className="min-w-0 flex-1 basis-64">{t("Il manque votre angle marketing : à qui vous parlez, et comment. Choisissez-le avec SINA, puis revenez ici. En attendant, vous pouvez écrire vos publications vous-même.","Your marketing angle is missing: who you talk to, and how. Choose it with SINA, then come back here. In the meantime, you can write your posts yourself.")}</p>
 <a className="inline-flex min-h-11 items-center rounded-full bg-ink px-4 font-medium text-paper" href={`/studio/${id}/strategie`}>{t("Choisir mon angle","Choose my angle")}</a></div>;
 return <div className="grid gap-2 rounded-xl border border-line p-3" data-communication-angle>
 <label>{t('Angle de cette communication','Angle for this communication')}<select className="mt-1 block w-full rounded border border-line bg-paper p-2" value={value??''} onChange={e=>onChange((e.target.value||undefined) as AngleId|undefined)}>
 <option value="">{data.sansAngle?t('Sans angle : votre marque et votre offre','No angle: your brand and your offer'):t('Choisir un angle','Choose an angle')}</option>{(data.authorizedAngles??data.angles).filter(a=>data.usedAngleIds.includes(a.id)).map(a=><option key={a.id} value={a.id}>{a.id==='generalist'?t("Présenter l’ensemble de votre offre","Present your entire offer"):a.title}</option>)}</select></label>
 <p className="text-xs">{t('Cet angle suit le texte et les médias de ce contenu. Votre site général et vos autres campagnes restent inchangés.','This angle follows this content’s copy and media. Your general website and other campaigns stay unchanged.')}</p>
 <a className="text-sm underline" href={`/studio/${id}/strategie`}>{t('Voir mes angles','See my angles')}</a></div>;
}
