"use client";
import {CommunicationAngleSelector,useAngleAbsent,useCommunicationAngle} from "./communication-angle";
/**
 * Vidéo guidée (Publications › Publication vidéo, Publicités › Publicité vidéo) : le client choisit le produit ou le
 * service, décrit son idée (avec les idées de prompts), puis le format, la durée totale et le nombre de scènes.
 * Produit et service : clips IA directs ou référence facultative, étapes supplémentaires explicites. Montage du studio (titres, logo, musique). Prix affiché avant, rien ne part sans le clic du client.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Clapperboard, Download, Pencil, Send, Wand2 } from "lucide-react";
import { api, Button, Card, cx, Field, Ligne, useApi, useToast } from "../ui";
import { useLang, useT } from "../i18n";
import { useAdresse } from "./adresse";
import { useProject } from "./project-context";
import { JobProgress, SectionTitle, useActive,MediaPicker } from "./common";
import { useBudgetPct } from "../billing-client";
import { prixTexte } from "@/lib/atelier/prix";
import { SubjectPicker, subjectChoice, type SubjectView } from "./subject-picker";
import { MusicChoice } from "./music-choice";
import { ScenarioVideo } from "./scenario-video";
import type { ThreeScenesRequest } from "@/lib/video-v2/three-scenes";
import { modeleVideo, offreQuiManque, OFFRE_MAX } from "@/lib/atelier/modeles-videos";
import { VideoDocModal } from "./video-v2-panel";

type Quote = { safePlan?:boolean; planSur?:string|null; suggestedScenario?:NonNullable<Quote["scenario"]>; capMicro?:number;initialImagesRequired?:boolean;generation?:"direct"|"reference"|"staged"; request?:ThreeScenesRequest; steps?:{id:string;count:number}[]; scriptMicro?:number;scenarioJobId?:string; approvalToken?:string;scenario?:{scenes:{title:string;voice?:string;intent?:string;still:string;motion:string}[];line?:string;voiceEnd?:string;cta:string}; mode: "ai" | "stock"; allowed: boolean; reason: string | null; estimateMicro: number; scenes: number; totalS: number; clipS: number };
type Facon = "direct" | "reference" | "staged";
const FACONS: [Facon, string, string][] = [["direct", "L’IA filme directement chaque plan", "The AI films each shot directly"], ["reference", "Animer une de vos photos", "Animate one of your photos"], ["staged", "D’abord une image fixe, relue, puis filmée", "A still first, checked, then filmed"]];
type VideoItem = { id: string; docKey: string | null; url: string; affiche?: string | null; aspect: string | null; durationS: number | null; as: "post" | "ad"; mode: string | null; subject: string | null; request: string | null; reviewRequired: boolean; warnings: string[]; at: number };
type Data = { ecritureRatee?:{id:string;raison:string}|null; scenarios:Quote[]; drafts:{purpose?:string;initialSlot?:string;generation?:string;id:string;docKey?:string|null;error:string;scenes:number;as:"ad"|"post";used:boolean;repairBlocked?:boolean;retakeMicro:number}[]; voiceAvailable:boolean; voice:{voice?:"on"|"off";voiceId?:string;voiceConsent?:string}; videos: VideoItem[]; ai: boolean; facons?: Record<Facon, boolean>; subjects: SubjectView[]; limits: { scenes: [number, number]; totalS: [number, number] } };
const ASPECTS = [
  { v: "9:16", fr: "Vertical 9:16 (Reels, TikTok, Stories)", en: "Vertical 9:16 (Reels, TikTok, Stories)" },
  { v: "4:5", fr: "Portrait 4:5 (fil d'actualité)", en: "Portrait 4:5 (feed)" },
  { v: "1:1", fr: "Carré 1:1", en: "Square 1:1" },
  { v: "16:9", fr: "Paysage 16:9 (YouTube, site)", en: "Landscape 16:9 (YouTube, website)" },
] as const;
const DURATIONS = [10, 15, 20, 30, 45, 60];
const SANS_OFFRE = { texte: "", fin: "" };
const majuscule = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;
/** Ce que le prix comprend, en mots simples : « 1 image fixe et 1 plan filmé par l'IA ». */
function detailPlans(q: { steps?: { id: string; count: number }[]; scenes?: number; safePlan?: boolean }, lang: "fr" | "en"): string {
  if (q.safePlan) return lang === "fr" ? "écriture du scénario ; plans montés par le Studio avec vos vraies photos" : "scenario writing; shots edited by the Studio from your real photos";
  const images = q.steps?.find((s) => s.id === "reference_images")?.count ?? 0, plans = q.scenes ?? 0;
  const p = lang === "fr" ? pluriel(plans, "plan filmé par l’IA", "plans filmés par l’IA") : pluriel(plans, "shot filmed by the AI", "shots filmed by the AI");
  if (!images) return p;
  return lang === "fr" ? `${pluriel(images, "image fixe", "images fixes")} et ${p}` : `${pluriel(images, "still", "stills")} and ${p}`;
}

export function GuidedVideo({ as,initialSlot }: { as: "post" | "ad";initialSlot?:string }) {
  const { id,data:project } = useProject();
  const t = useT();
  const { lang } = useLang();
  const budget = useBudgetPct();
  const toast = useToast();
  const { data, reload } = useApi<Data>(`/api/projects/${id}/creative/video`,{poll:4000});
  const jobs = useActive(["video.scenario","video.scenes", "video.v2.render"]);
  const [editing, setEditing] = useState<string | null>(null);
  const reformat = async (docKey: string, to: string) => {
    try {
      await api(`/api/projects/${id}/videos/v2/${encodeURIComponent(docKey)}`, { body: { action: "reformat", aspect: to } });
      toast("ok", t(`Copie au format ${to} en préparation (gratuit) : elle apparaît ici dès qu'elle est prête.`, `${to} copy being prepared (free): it appears here as soon as it's ready.`));
    } catch (e) {
      toast("bad", (e as Error).message);
    }
  };
  const subjects = data?.subjects ?? [];
  const [subjectKey, setSubjectKey] = useState("");
  const [request, setRequest] = useState(initialSlot?"Préparer une vidéo d’ambiance pour ce projet, à partir de son activité et de son identité validées. Illustration, sans voix ni texte commercial.":"");
  // Sans angle choisi, le serveur refuse : le bouton le dit avant le clic, comme sur les autres formulaires (le bandeau du haut y mène).
  const [angleId,setAngleId]=useCommunicationAngle(),angleAbsent=useAngleAbsent(),sansAngle=!initialSlot&&!!angleAbsent;
  const [generation,setGeneration]=useState<Facon>("direct");
  const [aspect, setAspect] = useState<(typeof ASPECTS)[number]["v"]>(initialSlot?"16:9":"9:16");
  const [totalS, setTotalS] = useState(15);
  const [scenes, setScenes] = useState(3);
  const [music, setMusic] = useState(true);
  const [quote, setQuote] = useState<Quote | null>(null);
  // Le prix refusé dit pourquoi : « Calcul du prix… » tournait sans fin.
  const [prixRefuse,setPrixRefuse]=useState<string|null>(null);
  const [sceneImages,setSceneImages]=useState<({assetId:string;use:"reuse"|"reference"}|null)[]>([]);
  const [imageScene,setImageScene]=useState<number|null>(null);
  const [repairScene,setRepairScene]=useState<Record<string,number>>({});
  const [scenario,setScenario]=useState<Quote|null>(null);
  // Le scénario écrit (et corrigé) pour chaque jeu de réglages : changer la musique puis la remettre le rend, au lieu de l'avoir perdu.
  const scenarioDuMoment=useRef<Quote|null>(null),parReglages=useRef(new Map<string,Quote>());
  scenarioDuMoment.current=scenario;
  // La voix choisie se voit tout de suite, le temps que le projet la relise.
  const [voixEnCours,setVoixEnCours]=useState<string|null>(null);
  const [busy, setBusy] = useState(false);
  // Rapport 09, point 11 : la photo n'est animée qu'après « j'ai les droits sur cette photo ».
  const [rights,setRights]=useState(false);
  useEffect(() => {
    // Un produit qui a sa photo d'abord : la vidéo part d'elle.
    if (!subjectKey && subjects[0]) setSubjectKey((subjects.find((s) => s.hasPhoto) ?? subjects[0]).key);
  }, [subjects, subjectKey]);
  const subject = subjectChoice(subjects.find((s) => s.key === subjectKey) ?? subjects[0]);
  const quoteContext=useRef("");
  const [modele,setModele]=useState<{id:string;nom:string}|null>(null);
  // « L'offre du moment » : l'offre et sa date de fin, avec les mots du client (jamais inventées).
  const [offre,setOffre]=useState(SANS_OFFRE);
  const draftKey=`ecs-video-draft:${id}:${initialSlot??as}`;
  const hydrated=useRef(false);
  useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(draftKey)??"null");if(saved){setGeneration(saved.generation);setSubjectKey(saved.subjectKey);setAspect(saved.aspect);setTotalS(saved.totalS);setScenes(saved.scenes);setRequest(saved.request);setMusic(saved.music);setSceneImages(saved.sceneImages??[]);setModele(saved.modele??null);setOffre(saved.offre??SANS_OFFRE);quoteContext.current=saved.context;setScenario(saved.scenario);}}catch{}hydrated.current=true;},[draftKey]);
  useEffect(()=>{if(!hydrated.current)return;try{localStorage.setItem(draftKey,JSON.stringify({generation,subjectKey,aspect,totalS,scenes,request,music,sceneImages,modele,offre,context:quoteContext.current,scenario}));}catch{/* mémoire indisponible : le brouillon tient le temps de la visite */}},[draftKey,generation,subjectKey,aspect,totalS,scenes,request,music,sceneImages,modele,offre,scenario]);
  // Modèle prêt de l'atelier (rapport 10, point 10) : un clic dans l'atelier remplit la demande ; le client la voit et
  // peut la changer. Le modèle fixe le geste de caméra côté serveur (jamais de main ni de personne). Comme l'atelier
  // l'annonce (« une image fixe d'abord, puis le mouvement »), la vidéo part en « créer d'abord des images ».
  // Le lien est lu une fois puis retiré de l'adresse : resté là, chaque rechargement remettait ses réglages par-dessus ceux du client.
  useAdresse((q)=>{if(initialSlot)return;const m=q.get("atelierModele");if(!m||(q.get("atelierAs")??"post")!==as)return;setModele({id:m,nom:q.get("atelierNom")??m});setGeneration("staged");setRequest(q.get("atelierDemande")??"");setScenes(Math.max(1,Math.min(6,Number(q.get("atelierPlans"))||1)));setTotalS(Math.max(6,Math.min(60,Number(q.get("atelierDuree"))||8)));const produit=q.get("atelierProduit");if(produit)setSubjectKey(produit);return ["atelierModele","atelierAs","atelierNom","atelierPlans","atelierDuree","atelierDemande","atelierProduit"];});
  const avecOffre=!!modele&&!!modeleVideo(modele.id)?.offre;
  const sansOffre=modele?offreQuiManque(modeleVideo(modele.id),offre.texte,lang==="en"?"en":"fr"):null;
  const modeleBody=modele?{modele:modele.id,...(avecOffre&&offre.texte.trim()?{offre:offre.texte.trim(),offreFin:offre.fin.trim()||undefined}:{})}:{};
  // Une façon que le Studio ne sait pas faire en ce moment n'est ni proposée ni gardée : on passe à celle qui marche.
  const facons=FACONS.filter(([x])=>data?.facons?.[x]!==false);
  useEffect(()=>{if(data?.facons&&!data.facons[generation])setGeneration("staged");},[data?.facons,generation]);
  // Tous les réglages dont dépend un scénario, écrits d'une seule façon : reprendre un scénario gardé l'effaçait, sa liste n'était pas la même.
  const reglages=(r:{generation:Facon;subjectKey:string;aspect:string;totalS:number;scenes:number;request:string;music:boolean;sceneImages:unknown;modele?:string;offre:typeof SANS_OFFRE})=>JSON.stringify([angleId,id,as,r.generation,initialSlot,r.subjectKey,r.aspect,r.totalS,r.scenes,r.request,r.music,data?.voice.voiceId,data?.voice.voice,r.modele??null,r.offre,r.sceneImages]);
  // Prix recalculé à chaque réglage (format, durée, scènes, produit ou service).
  useEffect(() => {
    if (!subjects.length) return;
    let off = false;
    setQuote(null);
    setPrixRefuse(null);
    const context=reglages({generation,subjectKey,aspect,totalS,scenes,request,music,sceneImages,modele:modele?.id,offre});
    if(quoteContext.current!==context) {
      const previous=(()=>{try{return JSON.parse(quoteContext.current)}catch{return []}})();
      if(scenarioDuMoment.current)parReglages.current.set(quoteContext.current,scenarioDuMoment.current);
      if(JSON.stringify(previous.slice(0,-1))===JSON.stringify(JSON.parse(context).slice(0,-1)))setScenario(old=>old?{...old,approvalToken:undefined}:old);else setScenario(parReglages.current.get(context)??null);
    }

    quoteContext.current=context;
    api<Quote>(`/api/projects/${id}/creative/video`, { body: { action: "quote",angleId,generation,purpose:initialSlot?"site":undefined,initialSlot, as, subject, aspect, totalS, scenes,request,music,sceneImages,...modeleBody } })
      .then((q) => {if(off)return;setQuote(q);if(initialSlot&&q.suggestedScenario)setScenario(old=>old??{...q,scenario:q.suggestedScenario});})
      .catch((e) => {if(off)return;setQuote(null);setPrixRefuse((e as Error).message);});
    return () => {
      off = true;
    };
  }, [angleId,id, as,generation,initialSlot, subjectKey, aspect, totalS, scenes, subjects.length,request,music,data?.voice.voiceId,data?.voice.voice,JSON.stringify(sceneImages),JSON.stringify(modeleBody)]); // eslint-disable-line react-hooks/exhaustive-deps
  const running = jobs.length > 0;
  const was = useRef(running);
  useEffect(() => {
    if (was.current && !running) reload();
    was.current = running;
  }, [running, reload]);
  useEffect(()=>{if(!scenario?.scenarioJobId || scenario.scenario)return;const ready=data?.scenarios?.find(s=>s.scenarioJobId===scenario.scenarioJobId);if(ready)setScenario(ready);},[data?.scenarios,scenario?.scenarioJobId,scenario?.scenario]);
  // Le scénario s'écrit en tâche de fond : le clic se voit tout de suite, jusqu'au scénario ou à la raison de l'échec.
  const ecrit = !!scenario?.scenarioJobId && !scenario.scenario && data?.ecritureRatee?.id !== scenario.scenarioJobId;
  const create = async () => {
    if (!quote?.allowed || ecrit || sansOffre || sansAngle) return;
    setBusy(true);
    try {
      if(!scenario?.approvalToken) {setScenario(await api<Quote>(`/api/projects/${id}/creative/video`,{body:{scenarioJobId:scenario?.scenarioJobId,approvedScriptMicro:quote.scriptMicro??0,draftPlan:scenario?.scenario,action:"plan",angleId,generation,purpose:initialSlot?"site":undefined,initialSlot,as,subject,request:request.trim()||undefined,aspect,totalS,scenes,music,sceneImages,...modeleBody}}));return;}
      const { reused } = await api<{ reused?: boolean }>(`/api/projects/${id}/creative/video`, { body: { approvalToken:scenario.approvalToken, action: "create",angleId,generation,purpose:initialSlot?"site":undefined,initialSlot, as, subject, request: request.trim() || undefined, aspect, totalS, scenes, music,sceneImages,...modeleBody, approvedEstimateMicro: quote.estimateMicro, rightsConfirmed: generation==="reference" ? rights : undefined } });
      toast("ok", reused ? t("Cette vidéo est déjà faite : elle est juste en dessous, rien n'est relancé. Pour une autre, changez un mot du scénario.", "This video is already made: it's just below, nothing is started again. For another one, change a word of the scenario.") : t("Vidéo en préparation : elle apparaît ici dès qu'elle est prête.", "Video being prepared: it appears here as soon as it's ready."));
    } catch (e) {
      setScenario(old=>old?{...old,approvalToken:undefined}:old);
      toast("bad", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const videos = (data?.videos ?? []).filter((v) => v.as === as && (initialSlot ? (v as VideoItem & {initialSlot?:string}).initialSlot===initialSlot : !(v as VideoItem & {purpose?:string}).purpose));
  const perScene = Math.round((totalS / scenes) * 10) / 10;
  const avecPhoto = sceneImages.slice(0, scenes).filter(Boolean).length;
  return (
    <section className="mb-8" data-guided-video={initialSlot?"site":as}>
      {!initialSlot&&<CommunicationAngleSelector value={angleId} onChange={setAngleId}/>}
      <MediaPicker open={imageScene!==null} onClose={()=>setImageScene(null)} kinds={["image"]} onPick={assets=>{if(imageScene===null||!assets[0])return;const index=imageScene;setSceneImages(old=>Array.from({length:scenes},(_,k)=>index===-1||k===index?{assetId:assets[0].id,use:"reuse"}:old[k]??null));setImageScene(null);}} />
      <SectionTitle title={initialSlot?t("Vidéo d’ambiance du projet","Project mood video"):as === "ad" ? t("Publicité vidéo guidée", "Guided video ad") : t("Publication vidéo guidée", "Guided video post")}>
        {data?.facons?.reference===false
          ? t("Choisissez le produit ou le service, décrivez votre idée, puis le format, la durée et le nombre de scènes. Pour l'instant, le Studio anime vos vraies photos : la caméra bouge, rien n'est inventé.", "Pick the product or service, describe your idea, then the format, length and number of scenes. For now, the Studio animates your real photos: the camera moves, nothing is invented.")
          : t("Choisissez le produit ou le service, décrivez votre idée, puis le format, la durée et le nombre de scènes. L'IA filme chaque plan ; vous pouvez lui donner une de vos photos pour partir. Les scènes imaginées restent des illustrations.", "Pick the product or service, describe your idea, then the format, length and number of scenes. The AI films each shot; you can give it one of your photos to start from. Imagined scenes remain illustrations.")}
      </SectionTitle>
      {(data?.drafts??[]).filter(d=>d.as===as&&(initialSlot?d.initialSlot===initialSlot:!d.purpose)).map(d=><Card key={d.id} className="mb-4 grid min-w-0 grid-cols-1 gap-3 p-4" data-video-incomplete><p className="font-medium">{t("Vidéo pas terminée — ce qui est fait est gardé","Unfinished video — what's done is kept")}</p><p className="min-w-0 break-words text-sm">{d.error}</p>{d.docKey?<Button variant="secondary" className="!h-auto min-h-11 max-w-full !whitespace-normal py-2 text-left" disabled={running} data-video-resume-render={d.docKey} onClick={()=>setEditing(d.docKey!)}>{t("Reprendre le montage gardé (gratuit)","Resume the saved edit (free)")}</Button>:d.repairBlocked?<p className="text-sm">{t("Vos fichiers sont gardés. Refaire seulement ces plans n’est pas encore possible ici.","Your files are kept. Targeted repair of these clips is not available here yet.")}</p>:!d.used&&<div className="flex min-w-0 flex-wrap gap-3"><select aria-label={t("Scène à reprendre","Scene to repair")} value={repairScene[d.id]??0} onChange={e=>setRepairScene(old=>({...old,[d.id]:Number(e.target.value)}))}>{Array.from({length:d.scenes},(_,k)=><option value={k} key={k}>{t("Scène","Scene")} {k+1}</option>)}</select><Button variant="secondary" className="!h-auto min-h-11 max-w-full !whitespace-normal py-2 text-left" onClick={async()=>{try {await api(`/api/projects/${id}/creative/video`,{body:{action:"repair",jobId:d.id,index:repairScene[d.id]??0,kind:d.generation&&d.generation!=="staged"?"clip":"image"}});reload();}catch(e){toast("bad",(e as Error).message);}}}>{t("Refaire seulement cette scène","Redo only this scene")}&nbsp;: {prixTexte(d.retakeMicro, budget.base, lang==="en"?"en":"fr")}</Button></div>}</Card>)}
      {!scenario && (data?.scenarios??[]).filter(s=>s.request?.as===as&&(initialSlot?s.request?.initialSlot===initialSlot:!s.request?.purpose)).map(saved=><Card key={saved.approvalToken} className="mb-3 flex flex-wrap items-center justify-between gap-3 p-4" data-video-saved-scenario>
        <p className="text-sm">{saved.request?.request || saved.scenario?.scenes[0]?.title || t("Scénario préparé", "Prepared scenario")}</p>
        <Button variant="secondary" className="h-auto max-w-full whitespace-normal text-left" onClick={()=>{
          const r=saved.request!;const key=r.subject?.kind==="service"?r.subject.name:r.subject?.key??subjectKey;
          const m=r.modele?{id:r.modele,nom:modeleVideo(r.modele)?.nom[lang==="en"?1:0]??r.modele}:null,o={texte:r.offre??"",fin:r.offreFin??""};
          quoteContext.current=reglages({generation:r.generation??"staged",subjectKey:key,aspect:r.aspect??"9:16",totalS:r.totalS??15,scenes:r.scenes??3,request:r.request??"",music:r.music!==false,sceneImages:r.sceneImages??[],modele:m?.id,offre:o});
          setModele(m);setOffre(o);setGeneration(r.generation??"staged");setSubjectKey(key);setRequest(r.request??"");setAspect(r.aspect??"9:16");setTotalS(r.totalS??15);setScenes(r.scenes??3);setMusic(r.music!==false);setSceneImages(r.sceneImages??[]);setScenario(saved);
        }}>{t("Reprendre ce scénario sans nouvelle rédaction", "Resume scenario without rewriting")}</Button>
      </Card>)}
      <Card className="grid min-w-0 gap-5 p-5">
        {facons.length>1&&<label className="grid min-w-0 gap-2 text-sm">{t("Comment créer les plans ?","How should the shots be made?")}<select data-video-generation className="w-full min-w-0 max-w-full rounded-xl border border-line p-2" value={generation} onChange={e=>{setGeneration(e.target.value as Facon);if(e.target.value==="direct")setSceneImages([]);}}>{facons.map(([x,frl,enl])=><option key={x} value={x}>{t(frl,enl)}</option>)}</select></label>}
        {generation==="reference"&&<Button variant="secondary" className="min-w-0 max-w-full py-2 text-left" style={{height:"auto",whiteSpace:"normal"}} data-video-reference onClick={()=>setImageScene(-1)}>{t("Choisir une photo pour les scènes (modifiable par scène)","Choose a photo for the scenes (editable per scene)")}</Button>}
        {generation==="reference"&&avecPhoto>0&&<p className="flex flex-wrap items-center gap-2 text-sm" role="status" data-video-photos-choisies>{t(`${avecPhoto} ${avecPhoto>1?"scènes partent":"scène part"} d'une de vos photos, sur ${scenes}.`,`${avecPhoto} of ${scenes} ${scenes>1?"scenes start":"scene starts"} from one of your photos.`)}<button type="button" className="underline underline-offset-4" onClick={()=>setSceneImages([])}>{t("Retirer","Remove")}</button></p>}
        {jobs[0] && <JobProgress job={jobs[0]} />}
        {modele&&<div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-signal bg-signal-soft px-3 py-2 text-sm" data-video-atelier-modele={modele.id}><span>{t(`Modèle de l'atelier : ${modele.nom}. Aucune main, aucune personne${quote?.safePlan?"":" ; une image fixe est faite et relue, puis filmée"}.`,`Workshop template: ${modele.nom}. No hands, no people${quote?.safePlan?"":"; a still is made and checked, then filmed"}.`)}</span><button type="button" className="underline" onClick={()=>setModele(null)}>{t("Retirer le modèle","Remove the template")}</button></div>}
        {avecOffre&&<div className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-2" data-video-offre>
          <Field label={t("Votre offre, écrite en grand","Your offer, written large")} hint={t("Avec vos mots : elle n'est jamais inventée.","In your own words: it is never made up.")}><Ligne value={offre.texte} maxLength={OFFRE_MAX} placeholder={t("−20 % sur tout","20% off everything")} onChange={e=>setOffre({...offre,texte:e.target.value})} data-video-offre-texte /></Field>
          <Field label={t("Jusqu'à quand ?","Until when?")} hint={t("Facultatif : écrite à la fin de la vidéo.","Optional: written at the end of the video.")}><Ligne value={offre.fin} maxLength={70} placeholder={t("Jusqu'au 31 décembre","Until 31 December")} onChange={e=>setOffre({...offre,fin:e.target.value})} data-video-offre-fin /></Field>
        </div>}
        <SubjectPicker subjects={subjects} value={subjectKey} onChange={setSubjectKey} request={request} onRequest={setRequest} idPrefix={`video-${as}`} video photoOptional surface={as === "ad" ? "ad_video" : "post_video"} />
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="mb-1.5 text-sm font-medium">{t("Format", "Format")}</p>
            <div className="grid gap-1.5" role="radiogroup" aria-label={t("Format", "Format")}>
              {ASPECTS.map((a) => (
                <button key={a.v} type="button" role="radio" aria-checked={aspect === a.v} onClick={() => setAspect(a.v)} className={cx("rounded-xl border px-3 py-1.5 text-left text-sm", aspect === a.v ? "border-ink bg-paper-2" : "border-line")} data-video-aspect={a.v}>
                  {t(a.fr, a.en)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium">{t("Durée totale", "Total length")}</p>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("Durée totale", "Total length")}>
              {/* La durée d'un modèle de l'atelier (5 ou 8 s) est montrée et choisie, même hors de la liste habituelle. */}
              {(DURATIONS.includes(totalS) ? DURATIONS : [...DURATIONS, totalS].sort((a, b) => a - b)).map((d) => (
                <button key={d} type="button" role="radio" aria-checked={totalS === d} onClick={() => setTotalS(d)} className={cx("rounded-full border px-3 py-1.5 text-sm", totalS === d ? "border-ink bg-ink text-paper" : "border-line")} data-video-duration={d}>
                  {d} s
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium">{t("Nombre de scènes", "Number of scenes")}</p>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("Nombre de scènes", "Number of scenes")}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={scenes === n} onClick={() => setScenes(n)} className={cx("size-9 rounded-full border text-sm", scenes === n ? "border-ink bg-ink text-paper" : "border-line")} data-video-scenes={n}>
                  {n}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-muted">{t(`≈ ${perScene} s par scène ; logo et conclusion sur le dernier plan.`, `≈ ${perScene} s per scene; logo and closing message on the last clip.`)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm font-medium">{t("Musique", "Music")}</p>
          <MusicChoice value={music} onChange={setMusic} />
          <p className="text-xs text-muted">{music ? t("Morceau composé par le Studio dans le style de votre marque (droits compris).", "Track composed by the studio in your brand's style (rights included).") : t("Vidéo sans musique.", "Video without music.")}</p>
        </div>
        {!initialSlot&&<label className="flex flex-wrap items-center gap-3 text-sm">
          {t("Voix du projet", "Project voice")}
          <select data-video-voice value={voixEnCours ?? (data?.voice.voice === "on" ? data?.voice.voiceId??"off" : "off")} disabled={voixEnCours!==null} onChange={async e=>{const value=e.target.value;setVoixEnCours(value);try {await api(`/api/projects/${id}/videos/creative-memory`,{method:"PATCH",body:value==="off"?{voice:"off"}:{voice:"on",voiceId:value,voiceConsent:"synthetic"}});await reload();}catch(error){toast("bad",(error as Error).message);}finally{setVoixEnCours(null);}}} className="rounded-lg border border-line bg-paper px-3 py-2">
            <option value="off">{t("Sans voix", "No voice")}</option>
            {["nova","shimmer","onyx"].map(voice=><option key={voice} value={`openai:${voice}`} disabled={!data?.voiceAvailable}>{({nova:t("Voix claire","Clear voice"),shimmer:t("Voix douce","Soft voice"),onyx:t("Voix grave","Deep voice")} as Record<string,string>)[voice]}</option>)}
            {data?.voice.voiceId&&!data.voice.voiceId.startsWith("openai:")&&<option value={data.voice.voiceId}>{t("Ancien choix gardé", "Previous choice kept")}</option>}
          </select>
          <span className="text-xs text-muted">{data?.voiceAvailable?t("Voix créée par l’IA, payante et comptée dans le prix. Vous l’écoutez et vous la validez ; les sous-titres suivent les phrases, pas chaque mot.","Paid synthetic voice included in quote. Listen and validate the choice; phrase-level captions, not word alignment."):t("Les voix sont en pause au Studio ; celles déjà faites restent gardées.","Voices are paused at the Studio; your existing voices are kept.")}</span>
        </label>}
        {!initialSlot&&as==="ad"&&project?.business==="services"&&<p className="text-sm" data-video-contact>{t("Coordonnées ajoutées au montage : ","Contact details added in the edit: ")}{[project.services.phone,project.services.email].filter(Boolean).join(" · ")||t("Aucune fournie : aucun contact inventé.","None supplied: no invented contact.")}</p>}
        {initialSlot&&<p className="text-sm">{t("Proposition gratuite faite à partir de votre projet. Changez-la si vous voulez, puis validez le scénario et son prix avant que les plans soient filmés. Ambiance du site : sans voix ni texte par-dessus.","Free local proposal based on the project. Edit and approve the exact scenario and budget before clips. Website mood video: no voice or text overlays.")}</p>}
        {!running&&!!scenario?.scenarioJobId&&!scenario.scenario&&data?.ecritureRatee?.id===scenario.scenarioJobId&&<p role="alert" className="rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn" data-video-ecriture-ratee>{t("Le scénario n'a pas pu être écrit : ","The scenario couldn't be written: ")}{data.ecritureRatee.raison}{" "}{t("Vos réglages sont gardés : vous pouvez le redemander.","Your settings are kept: you can ask for it again.")}</p>}
        {scenario?.scenario && <ScenarioVideo scenario={scenario.scenario} ambiance={!!initialSlot} onChange={(s) => setScenario((old) => (old?.scenario ? { ...old, approvalToken: undefined, scenario: s } : old))}
          corriger={async (demande) => {
            try { const r = await api<Quote>(`/api/projects/${id}/creative/video`, { body: { action: "refine", angleId, as, generation, purpose: initialSlot ? "site" : undefined, initialSlot, draftPlan: scenario.scenario, instruction: demande } }); setScenario((old) => (old ? { ...old, scenario: r.scenario, approvalToken: undefined } : old)); }
            catch (e) { toast("bad", (e as Error).message); throw e; }
          }}
          photo={quote?.mode === "ai" && generation !== "direct" ? (k) => <span className="flex flex-wrap items-center gap-2"><Button size="sm" variant="secondary" onClick={() => setImageScene(k)}>{sceneImages[k] ? t("Changer la photo", "Change the photo") : t("Partir d'une de mes photos", "Start from one of my photos")}</Button>{sceneImages[k] && <button type="button" className="text-sm underline underline-offset-4" onClick={() => setSceneImages((old) => old.map((x, i) => (i === k ? null : x)))}>{t("Retirer cette photo", "Remove this photo")}</button>}</span> : undefined} />}
        <div className="flex min-w-0 flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between" data-video-price>
          <p className="text-sm">
            {!quote ? prixRefuse ? <span className="text-warn" role="alert" data-video-prix-refuse>{prixRefuse}</span> : t("Calcul du prix…", "Calculating the price…") : !quote.allowed ? <span className="text-warn">{quote.reason}</span> : quote.estimateMicro === 0 ? <span className="font-medium text-ok">{quote.safePlan ? t("Gratuit : plans montés par le Studio avec vos vraies photos.", "Free: shots edited by the Studio from your real photos.") : t("Gratuit : des plans libres de droits de votre métier, montés par le Studio.", "Free: royalty-free footage of your trade, edited by the Studio.")}</span> : t(<>Prix probable&nbsp;: <strong>{prixTexte(quote.estimateMicro, budget.base, "fr")}</strong> ({quote.mode === "ai" ? detailPlans(quote, "fr") : "vérification des plans"}). Un plan refusé par le contrôle ne vous est jamais compté.</>, <>Likely price: <strong>{prixTexte(quote.estimateMicro, budget.base, "en")}</strong> ({quote.mode === "ai" ? detailPlans(quote, "en") : "shot checks"}). A shot rejected by the check is never charged to you.</>)}
          </p>
          {quote?.allowed&&quote.planSur&&<p className="text-sm" data-video-plan-sur>{quote.planSur}</p>}
          {/* Le coût probable seul (26 novembre 2026) : la borne haute d'une reprise de plan reste en coulisses. */}
          {quote?.allowed&&quote.capMicro!=null&&quote.capMicro>quote.estimateMicro&&<p className="text-sm" data-video-cap>{t("Rien n’est refait sans votre demande.","Nothing is redone without your request.")}</p>}
          {sansOffre&&quote?.allowed&&<p className="text-sm text-warn" data-video-offre-manque>{sansOffre}</p>}
          {ecrit&&<p role="status" className="text-sm text-muted" data-scenario-en-cours>{t("Il s’affichera ici dans un instant. Rien n’est filmé avant votre accord.","It will show here in a moment. Nothing is filmed before you approve.")}</p>}
          {generation==="reference"&&scenario?.approvalToken&&<label className="flex items-start gap-2 text-sm" data-video-rights><input type="checkbox" className="mt-1" checked={rights} onChange={e=>setRights(e.target.checked)}/><span>{t("J'ai les droits sur cette photo (je l'ai prise, ou j'ai l'accord de son auteur et des personnes qu'elle montre).","I own the rights to this photo (I took it, or I have the consent of its author and of the people shown).")}</span></label>}
          <Button className="min-w-0 max-w-full py-2 text-center [&>svg]:shrink-0" style={{whiteSpace:"normal",height:"auto"}} onClick={create} loading={busy || ecrit} disabled={busy || ecrit || running || sansAngle || !!sansOffre || !quote?.allowed || !subjects.length || (generation==="reference"&&!!scenario?.approvalToken&&!rights)} icon={<Wand2 className="size-4" />} data-guided-video-submit>
            <span className="min-w-0">{sansAngle?t("Choisissez d'abord votre angle","Choose your angle first"):ecrit?t("Le scénario s’écrit…","Writing the scenario…"):scenario?.approvalToken?t("Valider et créer la vidéo","Approve and create video"):t("Préparer le scénario","Prepare scenario")}{!sansAngle && !ecrit && !scenario?.approvalToken && !scenario?.scenario && (quote?.scriptMicro??0)>0?` (${t("écriture","writing")} : ${prixTexte(quote!.scriptMicro!, budget.base, lang==="en"?"en":"fr").replace(/ de votre budget du mois$| of your monthly budget$/,"")})`:""}
            {!sansAngle && scenario?.approvalToken && quote?.allowed && quote.estimateMicro > 0 ? ` : ${prixTexte(quote.estimateMicro, budget.base, lang==="en"?"en":"fr")}` : ""}</span>
          </Button>
        </div>
      </Card>
      {videos.length > 0 && (
        <div className="@container mt-4"><div className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @4xl:grid-cols-3" data-guided-videos>
          {videos.map((v) => (
            <Card key={v.id} className="overflow-hidden p-0">
              <video src={v.url} poster={v.affiche ?? undefined} controls playsInline preload="metadata" className="w-full bg-ink" style={{ aspectRatio: (v.aspect ?? "9:16").replace(":", " / ") }} />
              <div className="flex items-center justify-between gap-2 p-3">
                <p className="line-clamp-3 min-w-0 break-words text-xs text-muted" title={v.request ?? ""}>
                  <Clapperboard className="mr-1 inline size-3.5" />
                  {v.subject ?? "—"} · {v.aspect} · {v.durationS ? `${Math.round(v.durationS)} s` : ""}
                </p>
                <a href={`${v.url}?download=1`} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-ink-2 hover:bg-paper-2" download>
                  <Download className="size-3.5" /> {t("Télécharger", "Download")}
                </a>
              </div>
              {v.reviewRequired && (
                <details className="border-t border-line px-3 py-2 text-xs text-muted" data-video-review>
                  <summary className="cursor-pointer font-medium text-warn">{t("À regarder avant de vous en servir", "Watch it before you use it")}</summary>
                  <p className="mt-2">{t("Votre vidéo est prête. Regardez-la : elle peut ne pas suivre toutes vos demandes.", "Your video is ready. Watch it: it may not follow every request.")}</p>
                  {v.warnings.length > 0 && <ul className="mt-2 grid list-disc gap-1 pl-4">{v.warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul>}
                </details>
              )}
              {as === "post" && !initialSlot && (
                <div className="border-t border-line p-3">
                  <Link href={`/studio/${id}/publications?photo=${v.id}#soi`} className="flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-paper" data-video-en-publication><Send className="size-4" aria-hidden />{t("En faire une publication", "Make it a post")}</Link>
                </div>
              )}
              {v.docKey && (
                <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-3 py-2" data-guided-video-actions>
                  <button type="button" onClick={() => setEditing(v.docKey)} className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-ink-2 hover:bg-paper-2" data-guided-video-edit>
                    <Pencil className="size-3.5" /> {t("Modifier", "Edit")}
                  </button>
                  <select aria-label={t("Dupliquer dans un autre format", "Duplicate in another format")} value="" disabled={running} onChange={(e) => e.target.value && reformat(v.docKey!, e.target.value)} className="h-8 w-32 min-w-0 max-w-full rounded-full border border-line bg-paper px-2 text-xs" data-guided-video-reformat>
                    <option value="">{t("Autre format…", "Other format…")}</option>
                    {ASPECTS.filter((a) => a.v !== v.aspect).map((a) => (
                      <option key={a.v} value={a.v}>{t(a.fr, a.en)}</option>
                    ))}
                  </select>
                </div>
              )}
            </Card>
          ))}
        </div></div>
      )}
      {editing && (
        <VideoDocModal
          docKey={editing}
          onClose={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </section>
  );
}
