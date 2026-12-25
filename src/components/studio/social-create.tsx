"use client";
import {CommunicationAngleSelector,useAngleAbsent} from "./communication-angle";
import type {AngleId} from "@/lib/marketing-strategy/types";
/**
 * Publications › Créer : une publication IMAGE ou une publication VIDÉO, avec ou sans IA, et les visuels des
 * publications déjà planifiées. Le prix s'affiche avant tout lancement payant ; rien ne part sans validation.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { prochainJourLibre } from "@/lib/social-v2/jour-libre";
import { Clapperboard, ImageIcon, Sparkles, Wand2 } from "lucide-react";
import { api, Badge, Button, Card, cx, Field, Input, Ligne, Select, Textarea, useApi, useToast } from "../ui";
import { useLang, useT } from "../i18n";
import { useNombreLibre } from "./nombre-libre";
import { useProject } from "./project-context";
import { JobProgress, useActive } from "./common";
import { AiWait } from "../wait-time";
import { IaEnPause } from "./ia-en-pause";
import { Dot, useEnCours } from "./publications-commun";
import { VisualChoice } from "./visual-choice";
import { useBudgetPct } from "../billing-client";
import { visualParams, type VisualMode } from "@/lib/social-v2/visual-mode";
import type { Data } from "./social-studio";
import { SubjectPicker, subjectChoice } from "./subject-picker";

type Kind = "image" | "video";
type VideoMode = "free" | "ai_video";
const VIDEO_FORMATS = new Set(["video", "reel", "short"]);

/** Choix de la vidéo : montage gratuit du studio, ou plans filmés par l'IA (payant, prix affiché avant). */
export function VideoChoice({ value, onChange, ai, price }: { value: VideoMode; onChange: (m: VideoMode) => void; ai: boolean; price?: string }) {
  const t = useT();
  const options: [VideoMode, string, string, string][] = [
    ["free", t("Montage gratuit du Studio", "Free Studio edit"), t("Vos photos et celles de votre site, avec votre texte, une musique et votre logo à la fin.", "Your photos and those of your site, with your text, music and your logo at the end."), t("Gratuit", "Free")],
    ["ai_video", t("Plans filmés par l'IA", "AI-filmed shots"), t("L'IA filme des plans de l'activité ou du produit (sans personne inventée), puis le Studio monte la vidéo.", "AI films shots of your business or product (no made-up people), then the studio edits the video."), price ?? t("Payant · prix affiché avant", "Paid · price shown first")],
  ];
  return (
    <fieldset className="grid gap-2" data-video-mode>
      <legend className="mb-1.5 text-sm font-medium">{t("Comment faire la vidéo ?", "How should the video be made?")}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map(([v, label, help, badge]) => {
          const off = v !== "free" && !ai;
          return (
            <label key={v} className={cx("flex gap-3 rounded-2xl border p-3 text-sm", off ? "cursor-not-allowed opacity-55" : "cursor-pointer", value === v ? "border-ink bg-paper-2" : "border-line")}>
              <input type="radio" name="video-mode" value={v} checked={value === v} disabled={off} onChange={() => onChange(v)} className="mt-1" data-video-option={v} />
              <span>
                <span className="block font-medium">{label}</span>
                <span className="block text-xs text-muted">{help}</span>
                <span className={cx("mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold", v === "free" ? "bg-ok-soft text-ok" : "bg-signal-soft text-signal")}>{badge}</span>
              </span>
            </label>
          );
        })}
      </div>
      {!ai && <IaEnPause className="text-xs" />}
    </fieldset>
  );
}

/** Une publication : comment faire le visuel, où et quand, le message, l'image de la banque ; prix avant lancement. */
export function CreateOnePanel({ data, kind, reload, onCreated }: { data: Data; kind: Kind; reload: () => void; onCreated: () => void }) {
  const { id } = useProject();
  const t = useT();
  const { lang } = useLang();
  const toast = useToast();
  // L'angle choisi se garde avec le reste : revenu ici, ce qu'il avait écrit ne repart pas avec un autre.
  const [{ angleId }, choisirAngle] = useEnCours<{ angleId: AngleId | undefined }>(`${id}:creer:${kind}:angle`), sansAngle = useAngleAbsent();
  const subjects = data.subjects ?? [];
  // Aller voir le calendrier puis revenir ne vide pas ce qui était commencé.
  const [depart] = useState(() => ({ imageMode: "free" as VisualMode, videoMode: "free" as VideoMode, nets: kind === "video" ? ["instagram", "tiktok"] : ["instagram", "facebook"], date: prochainJourLibre(data.posts, new Date(), Math.min(60, data.limits?.calendarDays ?? 60), data.timezone || "Europe/Paris"), time: "11:30", pillar: "", headline: "", content: "", contentKind: "", carousel: false, reviewAuthor: "", reviewSource: "", reviewAllowed: false, subjectKey: subjects[0]?.key ?? "", request: "" }));
  const [ecrit, changer, oublier] = useEnCours<typeof depart>(`${id}:creer:${kind}`);
  const { imageMode, videoMode, nets, date, time, pillar, headline, content, contentKind, carousel, reviewAuthor, reviewSource, reviewAllowed, subjectKey, request } = { ...depart, ...ecrit };
  const mode = kind === "image" ? imageMode : videoMode;
  const paragraphs=content.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
  const pages=carousel?paragraphs.length:1;
  const requestKind=kind==="image"&&carousel?"carousel":kind;
  const [busy, setBusy] = useState(false);
  const [quote, setQuote] = useState<number | null>(null);
  // Le prix n'est pas venu : c'est dit, et il se redemande.
  const [sansPrix, setSansPrix] = useState<string | null>(null), [essai, setEssai] = useState(0);
  // Prix en % du budget IA du mois (même base que la jauge « Reste … % ») ; jamais en euros.
  const budget = useBudgetPct();
  const jobs = useActive(["social.v2"]);
  const usable = data.platforms.filter((pl) => (kind === "video" ? pl.formats.some((f) => VIDEO_FORMATS.has(f)) : pl.formats.some((f) => carousel ? f === "carousel" : f === "image" || f === "carousel" || f === "pin")));
  // Prix demandé au studio dès qu'un choix payant est fait (une production par réseau choisi).
  useEffect(() => {
    if (mode === "free" || !nets.length) return setQuote(mode === "free" ? 0 : null);
    let off = false;
    setQuote(null); setSansPrix(null);
    api<{ estimateMicro: number }>(`/api/projects/${id}/social/v2`, { body: { action: "quote_one", kind:requestKind, mode, networks: nets, pages:Math.max(1,Math.min(10,pages)) } })
      .then((r) => !off && setQuote(r.estimateMicro))
      .catch((e) => !off && setSansPrix((e as Error).message));
    return () => {
      off = true;
    };
  }, [id, kind, mode, nets.join(), pages, requestKind, essai]);
  const create = async () => {
    if(carousel&&(pages<2||pages>10))return toast("bad",t("Un carrousel demande 2 à 10 blocs utiles, séparés par une ligne vide.","A carousel needs 2 to 10 useful blocks separated by a blank line."));
    if(contentKind==="quote"&&(!reviewAllowed||!content.trim()||!reviewSource.trim()))return toast("bad",t("Il faut la citation exacte, sa source et l'autorisation.","Supply the exact quote, its source and your authorization."));
    if (!nets.length) return toast("bad", t("Choisissez au moins un réseau.", "Choose at least one network."));
    setBusy(true);
    try {
      const r = await api<{ ids: string[]; jobId?: string; produced?: number; notes?: string[]; warnings: string[] }>(`/api/projects/${id}/social/v2`, {
        body: { action: "create_one", angleId, kind:requestKind, mode,caption:content||undefined,editorial:kind==="image"?{structure:contentKind||undefined,blocks:contentKind==="quote"?[]:paragraphs.map(text=>({kind:contentKind==="checklist"?"check":contentKind==="tutorial"?"step":"paragraph",text})),...(contentKind==="quote"?{testimonial:{quote:content,author:reviewAuthor||undefined,source:reviewSource,verified:reviewAllowed,authorized:reviewAllowed}}:{})}:undefined, date, time, timezone: data.timezone || "Europe/Paris", platforms: nets.map((platform) => ({ platform, connectionId: data.accounts.find((a) => a.provider === platform && a.status === "active")?.id ?? null })), pillar: pillar || undefined, headline: headline.trim() || undefined, subject:subjectChoice(subjects.find((x) => x.key === subjectKey) ?? subjects[0]),request:request.trim()||undefined, approvedEstimateMicro: mode === "free" ? undefined : quote },
      });
      toast("ok", r.jobId ? kind === "video" ? t("Publication créée : sa vidéo se prépare, puis elle attend votre validation.", "Post created: its video is being made, then it waits for your approval.") : t("Publication créée : son visuel se prépare avec l'IA, puis elle attend la validation.", "Post created: its visual is being made with AI, then it waits for your approval.") : t(`Publication créée (${r.ids.length} réseau${r.ids.length > 1 ? "x" : ""}) : relisez-la puis validez-la.`, `Post created (${r.ids.length} network${r.ids.length > 1 ? "s" : ""}): review it, then approve it.`));
      for (const w of [...(r.warnings ?? []), ...(r.notes ?? [])].slice(0, 3)) toast("info", w);
      oublier();
      reload();
      onCreated();
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const paid = mode !== "free";
  return (
    <Card className="grid min-w-0 gap-6 p-5 sm:p-7" data-create-one={kind}>
      <CommunicationAngleSelector value={angleId} onChange={(x) => choisirAngle({ angleId: x })}/>
      {jobs.map((j) => <JobProgress key={j.id} job={j} />)}
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-paper-2">{kind === "image" ? <ImageIcon className="size-5" /> : <Clapperboard className="size-5" />}</span>
        <div>
          <h3 className="font-display text-xl font-semibold">{kind === "image" ? t("Créer une publication image", "Create an image post") : t("Créer une publication vidéo", "Create a video post")}</h3>
          <p className="mt-1 text-sm text-muted">{kind === "image" ? t("Une publication prête à relire : texte adapté à chaque réseau et visuel aux couleurs de la marque.", "A post ready to review: copy adapted to each network and a branded visual.") : t("Une vidéo courte (reel, TikTok, short) avec son texte, prête à relire.", "A short video (reel, TikTok, short) with its copy, ready to review.")}</p>
        </div>
      </div>
      <section className="grid min-w-0 gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("1 · Avec ou sans IA", "1 · With or without AI")}</p>
        {kind === "image" ? (
          <VisualChoice value={imageMode} onChange={(x) => changer({ imageMode: x })} ai={!!data.ai} name={`one-${kind}`} prices={quote && imageMode !== "free" ? { [imageMode]: t(`Payant · ${budget.label(quote)}`, `Paid · ${budget.label(quote)}`) } : undefined} />
        ) : (
          <VideoChoice value={videoMode} onChange={(x) => changer({ videoMode: x })} ai={!!data.ai} price={quote && videoMode !== "free" ? t(`Payant · ${budget.label(quote)}`, `Paid · ${budget.label(quote)}`) : undefined} />
        )}
      </section>
      {paid && (
        <section className="grid gap-2" data-guided>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("Une idée à donner à l'IA", "Your idea for the AI")}</p>
          <SubjectPicker subjects={subjects} value={subjectKey} onChange={(x) => changer({ subjectKey: x })} request={request} onRequest={(x) => changer({ request: x })} idPrefix={`one-${kind}`} video={kind === "video"} />
        </section>
      )}
      <section className="grid min-w-0 gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("2 · Où et quand", "2 · Where and when")}</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("Réseaux", "Networks")}>
          {usable.map((pl) => {
            const on = nets.includes(pl.id);
            return (
              <button key={pl.id} type="button" aria-pressed={on} data-net={pl.id} onClick={() => changer({ nets: on ? nets.filter((n) => n !== pl.id) : [...nets, pl.id] })} className={cx("inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm", on ? "border-ink bg-ink text-paper" : "border-line")}>
                <Dot n={pl.id} /> {pl.label}
              </button>
            );
          })}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={t("Jour", "Day")} htmlFor={`one-date-${kind}`}><Input id={`one-date-${kind}`} type="date" value={date} onChange={(e) => changer({ date: e.target.value })} /></Field>
          <Field label={t("Heure", "Time")} htmlFor={`one-time-${kind}`}><Input id={`one-time-${kind}`} type="time" value={time} onChange={(e) => changer({ time: e.target.value })} /></Field>
          <Field label={t("Thème", "Theme")} htmlFor={`one-pillar-${kind}`}>
            <Select id={`one-pillar-${kind}`} value={pillar} onChange={(e) => changer({ pillar: e.target.value })}>
              <option value="">{t("Automatique", "Automatic")}</option>
              {data.strategy.pillars.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </Select>
          </Field>
        </div>
      </section>
      <section className="grid min-w-0 gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("3 · Le message (facultatif)", "3 · The message (optional)")}</p>
        <Field label={t("Titre de la publication", "Post headline")} htmlFor={`one-head-${kind}`} hint={t("Laissé vide, le Studio le propose d'après l'activité.", "Left empty, the studio suggests it from your business.")}><Ligne id={`one-head-${kind}`} value={headline} maxLength={70} onChange={(e) => changer({ headline: e.target.value })} /></Field>
      </section>
      {kind === "image" && <section className="grid gap-3" data-editorial-content>
        <Field label={t("Rôle du contenu", "Content role")} htmlFor="editorial-role"><Select id="editorial-role" value={contentKind} onChange={e=>changer({contentKind:e.target.value})}>
          <option value="">{t("Selon la stratégie et la demande", "According to strategy and your request")}</option>
          {[["advice","Conseil / erreur à éviter","Advice / mistake to avoid"],["faq","FAQ","FAQ"],["checklist","Checklist","Checklist"],["tutorial","Tutoriel / étapes","Tutorial / steps"],["infographic","Schéma / décryptage","Diagram / explanation"],["quote","Avis réel autorisé","Authorized real review"],["editorial_photo","Photo éditoriale","Editorial photo"],["community","Communauté","Community"],["offer","Présentation d'une offre","Offer presentation"]].map(([v,fr,en])=><option key={v} value={v}>{t(fr,en)}</option>)}
        </Select></Field>
        <Field label={contentKind==="quote"?t("Citation exacte du client", "Exact customer quote"):t("Contenu utile et légende", "Useful content and caption")} htmlFor="editorial-content" hint={t("Gardez les conseils, questions, réponses et étapes. Un bloc par paragraphe ; pour un carrousel, un paragraphe par page.","Keep advice, questions/answers and steps. One block per paragraph; for a carousel, one paragraph per page.")}><Textarea id="editorial-content" rows={6} maxLength={12000} value={content} onChange={e=>changer({content:e.target.value})} /></Field>
        {contentKind==="quote"&&<>
          <Field label={t("Auteur (facultatif)", "Author (optional)")} htmlFor="review-author"><Input id="review-author" value={reviewAuthor} onChange={e=>changer({reviewAuthor:e.target.value})} /></Field>
          <Field label={t("Source vérifiable de l'avis", "Verifiable review source")} htmlFor="review-source"><Ligne id="review-source" value={reviewSource} onChange={e=>changer({reviewSource:e.target.value})} /></Field>
          <label className="flex gap-2 text-sm"><input type="checkbox" checked={reviewAllowed} onChange={e=>changer({reviewAllowed:e.target.checked})} />{t("Je confirme cet avis et dispose de l'autorisation de l'utiliser.","I confirm this review and have permission to use it.")}</label>
        </>}
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={carousel} onChange={e=>changer({carousel:e.target.checked,...(e.target.checked?{nets:nets.filter(n=>data.platforms.find(p=>p.id===n)?.formats.includes("carousel"))}:{})})} />{t("Carrousel : plusieurs visuels IA ordonnés", "Carousel: several ordered AI visuals")}</label>
        {carousel&&<p className="text-xs text-muted">{t(`${pages} pages prévues. Le devis inclut chaque page et son contrôle.`,`${pages} planned pages. The quote includes each page and its review.`)}</p>}
      </section>}
      <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between" data-one-price>
        <p className="text-sm">
          {sansAngle ? <span className="text-warn">{t("Choisissez d'abord votre angle, en haut de cette page.", "Choose your angle first, at the top of this page.")}</span>
            : !nets.length ? <span className="text-warn">{t("Choisissez au moins un réseau.", "Choose at least one network.")}</span>
            : !paid ? <span className="font-medium text-ok">{t("Gratuit : aucun budget IA utilisé.", "Free: no AI budget used.")}</span> 
            : sansPrix ? <span className="text-warn" role="alert">{t("Le prix n'a pas pu être calculé.", "The price couldn't be calculated.")} {sansPrix} <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => setEssai((n) => n + 1)} data-reprix>{t("Réessayer", "Try again")}</button></span>
            : quote == null ? t("Calcul du prix…", "Calculating the price…") : t(<>Coût probable&nbsp;: <strong>{budget.label(quote)}</strong> pour {nets.length} réseau{nets.length > 1 ? "x" : ""}. Si le contrôle demande une seconde image, elle est décomptée et signalée. Rien n'est lancé sans un clic.</>, <>Likely cost: <strong>{budget.label(quote)}</strong> for {nets.length} network{nets.length > 1 ? "s" : ""}. If the check needs a 2nd image, it is counted and you are told. Nothing starts without your click.</>)}
        </p>
        <Button className="min-h-11 w-full shrink-0 sm:w-auto" onClick={create} loading={busy} disabled={busy || sansAngle || !nets.length || (paid && quote == null)} icon={<Wand2 className="size-4" />} data-create-one-submit>
          {kind === "image" ? t("Créer la publication", "Create the post") : t("Créer la vidéo", "Create the video")}
          {paid && quote != null ? ` · ${budget.short(quote)}` : ""}
        </Button>
      </div>
    </Card>
  );
}

/** Visuels (ou vidéos) des publications déjà planifiées qui n'en ont pas encore : en une fois, avec ou sans IA. */
export function BatchVisuals({ data, kind, reload }: { data: Data; kind: Kind; reload: () => void }) {
  const { id } = useProject();
  const t = useT();
  const toast = useToast();
  const [imageMode, setImageMode] = useState<VisualMode>("free");
  const [videoMode, setVideoMode] = useState<VideoMode>("free");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [est, setEst] = useState<{ posts: number; free: number; paid: number; estimateMicro: number; pct?: number | null; capPct?: number | null; notes: string[] } | null>(null);
  // Plafond en % du budget IA du mois (proposé : le coût probable avec la place des reprises).
  const [cap, setCap] = useState(5), plafond = useNombreLibre(cap, (n) => setCap(Math.round(n)), 0, 100);
  const budget = useBudgetPct();
  const todo = useMemo(
    () => data.posts.filter((p) => p.media.length === 0 && ["planned", "draft", "failed"].includes(p.status) && (p.scheduledAt ?? 0) >= Date.now() - 3_600_000 && VIDEO_FORMATS.has(p.format) === (kind === "video")).sort((a, b) => (a.scheduledAt ?? 0) - (b.scheduledAt ?? 0)).slice(0, 30).map((p) => p.id),
    [data.posts, kind],
  );
  const paid = kind === "image" ? imageMode !== "free" : videoMode !== "free";
  const params = kind === "image" ? visualParams(imageMode) : { allowPaid: videoMode !== "free" };
  /** Posé tout de suite : un second clic ne lance pas deux fois la même création, payante ou non. */
  const verrou = useRef(false);
  const une = async (fn: () => Promise<void>) => {
    if (verrou.current) return;
    verrou.current = true; setBusy(true);
    try { await fn(); } catch (e) { toast("bad", (e as Error).message); } finally { verrou.current = false; setBusy(false); setProgress(null); }
  };
  const produceFree = () => une(async () => {
    let produced = 0, note = "";
    // Monter des vidéos prend du temps : tout part d'un coup en tâche de fond, l'avancement se suit en haut de l'écran.
    if (kind === "video") {
      await api(`/api/projects/${id}/social/v2`, { body: { action: "produce", ids: todo, allowPaid: false } });
      toast("ok", t("C'est parti : les vidéos se montent, gratuitement. Elles arrivent dans « À valider et suivre ».", "Started: the videos are being edited, for free. They arrive in \"Review and track\"."));
      return;
    }
    setProgress({ done: 0, total: todo.length });
    for (let i = 0; i < todo.length; i += 3) {
      const r = await api<{ produced: number; notes?: string[] }>(`/api/projects/${id}/social/v2`, { body: { action: "produce", ids: todo.slice(i, i + 3), allowPaid: false } });
      produced += r.produced; note ||= r.notes?.[0] ?? "";
      setProgress({ done: Math.min(todo.length, i + 3), total: todo.length });
      reload();
    }
    if (produced) toast("ok", t(`${produced} visuel${produced > 1 ? "s préparés" : " préparé"} gratuitement.`, `${produced} visual${produced > 1 ? "s" : ""} prepared for free.`));
    else toast("bad", t(`Aucun visuel préparé. ${note}`, `No visual prepared. ${note}`).trim());
  });
  const estimate = () => une(async () => {
    const e = await api<NonNullable<typeof est>>(`/api/projects/${id}/social/v2`, { body: { action: "estimate", ids: todo, ...params } });
    setEst(e);
    if (e.capPct != null) setCap(Math.min(100, Math.max(1, Math.ceil(e.capPct))));
  });
  const producePaid = () => une(async () => {
    if (!est) return;
    await api(`/api/projects/${id}/social/v2`, { body: { action: "produce", ids: todo, ...params, maxCostPct: cap, approvedEstimateMicro: est.estimateMicro } });
    toast("ok", t("Production lancée dans le plafond accepté.", "Production started within the accepted cap."));
    setEst(null);
  });
  // Rien n'attend de visuel : pas de carte pour dire qu'il n'y a rien à faire.
  if (!todo.length && !busy) return null;
  return (
    <Card className="grid gap-4 p-5 sm:p-7" data-batch-visuals={kind}>
      <AiWait busy={busy && !!progress} label={t("Production en cours…", "Producing…")} waitKey="social-produce" expectedMs={60000} progress={progress ? progress.done / Math.max(1, progress.total) : undefined} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-semibold">{kind === "image" ? t("Publications planifiées sans visuel", "Planned posts without a visual") : t("Publications vidéo planifiées sans vidéo", "Planned video posts without a video")}</h3>
        <Badge tone={todo.length ? "warn" : "ok"}>{todo.length}</Badge>
      </div>
      {!todo.length ? (
        <p className="text-sm text-muted">{kind === "image" ? t("Toutes les publications planifiées ont leur visuel.", "All your planned posts have their visual.") : t("Toutes les publications vidéo planifiées ont leur vidéo.", "All your planned video posts have their video.")}</p>
      ) : (
        <>
          {kind === "image" ? <VisualChoice value={imageMode} onChange={(m) => (setImageMode(m), setEst(null))} ai={!!data.ai} name="batch-image" /> : <VideoChoice value={videoMode} onChange={(m) => (setVideoMode(m), setEst(null))} ai={!!data.ai} />}
          <div className="flex flex-wrap gap-2">
            {paid ? (
              <Button variant="signal" loading={busy} disabled={!data.ai} onClick={estimate} data-action="estimate">{t("Voir le prix avant de lancer", "See the price before starting")}</Button>
            ) : (
              <Button variant="signal" icon={<Sparkles className="size-4" />} loading={busy} onClick={produceFree} data-action="produce-free">{t(`Préparer gratuitement (${todo.length})`, `Prepare for free (${todo.length})`)}</Button>
            )}
          </div>
          {progress && <p className="text-sm text-muted" data-produce-progress>{t(`Production gratuite : ${progress.done} / ${progress.total}`, `Free production: ${progress.done} / ${progress.total}`)}</p>}
          {est && (
            <div className="rounded-2xl border border-line p-3 text-sm">
              <p>{t(`${est.posts} publication${est.posts > 1 ? "s" : ""} : ${est.free} gratuite${est.free > 1 ? "s" : ""}, ${est.paid} payante${est.paid > 1 ? "s" : ""} — coût probable ${budget.label(est.estimateMicro)}.`, `${est.posts} post${est.posts === 1 ? "" : "s"}: ${est.free} free, ${est.paid} paid — likely cost ${budget.label(est.estimateMicro)}.`)}</p>
              {est.notes.map((n) => <p key={n} className="text-warn">{n}</p>)}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span>{t("Plafond", "Cap")}</span><Input type="number" min={0} max={100} {...plafond} className="h-9 w-24" aria-label={t("Plafond en % du budget IA du mois", "Cap as % of the monthly AI budget")} /><span>{t("% du budget IA", "% of AI budget")}</span>
                <Button size="sm" variant="signal" loading={busy} disabled={cap < Math.ceil(est.capPct ?? 0)} onClick={producePaid}>{t("J'accepte et je lance", "I accept, start")}</Button>
              </div>
              {cap < Math.ceil(est.capPct ?? 0) && <p className="mt-2 text-warn" data-plafond-trop-bas>{est.capPct! > 100 ? t("Ces visuels coûtent plus que votre budget d'IA du mois : créez-les en plusieurs fois, une publication à la fois.", "These visuals cost more than your monthly AI budget: create them in several goes, one post at a time.") : t(`Il faut au moins ${Math.ceil(est.capPct!)} % : le coût probable, avec la place d'une reprise.`, `At least ${Math.ceil(est.capPct!)}% is needed: the likely cost, with room for a redo.`)}</p>}
            </div>
          )}
        </>
      )}
    </Card>
  );
}
