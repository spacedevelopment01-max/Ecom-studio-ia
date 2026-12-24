"use client";
import { useALEcran } from "./a-l-ecran";
import {CommunicationAngleSelector,useAngleAbsent} from "./communication-angle";
import type {AngleId} from "@/lib/marketing-strategy/types";
import { CopyFailureHistory } from "./copy-correction";
/**
 * Studio social V2 : Piloter (vue d'ensemble, communication automatique, stratégie) → Créer (image, vidéo, plusieurs) → Gérer (calendrier, validation, statistiques).
 * Le client voit ce qui est prêt, à valider, programmé, publié, en échec ou à vérifier ; il modifie, déplace
 * (glisser-déposer sur ordinateur, date et heure sur téléphone), approuve et programme. Rien ne part sans son accord.
 */
import { visualParams, type VisualMode } from "@/lib/social-v2/visual-mode";
import type { LongTermStrategy } from "@/lib/social-v2/strategy-long";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { enUS, fr } from "date-fns/locale";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { ArrowDown, ArrowUp, BarChart3, Bot, Gauge, CalendarDays, CalendarPlus, Clapperboard, ImageIcon, Check, ChevronLeft, ChevronRight, Copy, ListChecks, MapPin, MessageSquare, Pause, Pencil, Play, Plus, Send, Sparkles, Target, Trash2, Type, Wand2, X } from "lucide-react";
import { api, Badge, Button, Card, cx, Empty, Field, Input, Modal, Select, Spinner, Textarea, useApi, useToast } from "../ui";
import { useLang, useT } from "../i18n";
import { useBudgetPct } from "../billing-client";
import { useGarde } from "./garde";
import { useProject } from "./project-context";
import { AssetThumb, JobProgress, MediaPicker, useActive, type AssetView } from "./common";
import { AiWait } from "../wait-time";
import { AutopilotPanel } from "./social-autopilot";
import { FicheGoogle } from "./fiche-google";
import { CalendarPanel } from "./social-calendrier";
import { PostsPanel, SocialOverview, StatsPanel } from "./social-suivi";
import { SoiMemePanel } from "./social-soi-meme";
import { PublierSoiMeme } from "./publier-soi-meme";
import { AngleAConfirmer, ConvientToujours } from "./publications-angle";
import { ajouterMedias, Dot, estRelie, etatDe, FORMATS, NET, useAvantDeFermer, useEnCours, useRelecture } from "./publications-commun";
import { aEnregistrer, apresEnvoi, champsChanges, heureSansJour, saisieDe, type Ecrit } from "./saisie-publication";
import { VisualChoice } from "./visual-choice";
import { useAdresse } from "./adresse";
import { VideoChoice, BatchVisuals, CreateOnePanel } from "./social-create";
import { EditedVideos } from "./video-gallery";
import { GuidedVideo } from "./guided-video";

import type { Editorial } from "@/lib/social-v2/creative-contract";

export type PostV = {
  marketingStrategy?:import("@/lib/strategy-consumption").StrategyStamp|null;
  editorial?:Editorial|null;
  id: string; network: string; format: string; status: string; scheduledAt: number | null; timezone: string; title: string; caption: string; hashtags: string; link: string | null;
  media: AssetView[]; connectionId: string | null; connectionName: string | null; planId: string | null; error: string | null; remoteUrl: string | null; publishedAt: number | null;
  engine: string; pillar: string | null; objective: string | null; approvedValid: boolean; approvedHash: string | null; userEdited: boolean; blocking: string[]; issues: string[]; level: string; codes?: string[]; aRegarder?: number; produits?: { key: string; name: string }[]; parLeClient?: boolean; chiffres?: { vues: number | null; reactions: number | null; clics: number | null } | null; horsAngle?: { depuis: string | null; angleARevoir: boolean } | null;
};
type Pillar = { id: string; title: string; objective: string; share: number; idea: string; formats: string[] };
import type { SubjectView } from "./subject-picker";
export type Data = {
  longTerm?: LongTermStrategy;
  strategy: { archetype: string; objectives: string[]; audience: string; positioning: string; tone: string[]; messages: string[]; pillars: Pillar[]; formats: { format: string; share: number }[]; ctas: string[]; seasonality: { label: string; date: string }[]; gaps: string[] };
  plans: { id: string; engine: string; paused: boolean; createdAt: number; params: any }[];
  posts: PostV[];
  variety: { posts: number; pillars: Record<string, number>; promoShare: number; uniqueHooks: number; warnings: string[] } | null;
  accounts: { id: string; provider: string; name: string; status: string }[];
  platforms: { id: string; label: string; level: string; limits: string[]; formats: string[]; captionMax: number; hashtags: [number, number] }[];
  stats: { counts: Record<string, number>; byPlatform: { platform: string; label: string; scheduled: number; published: number; failed: number; uncertain: number; connected: boolean; metrics: Record<string, { state: string; value: number | null }> }[]; note: string };
  automations: { id: string; kind: string; status: string; last_run_at: number | null; last_result: string }[];
  enPause?: boolean;
  ai: boolean;
  /** Produits ou services du projet (création guidée). */
  subjects?: SubjectView[];
  canPublish: boolean;
  timezone: string;
  limits: { perDay: number; calendarDays: number } | null;
};

const SECTIONS = [
  ["vue", "Vue d'ensemble", "Overview", Gauge, "piloter"],
  ["pilote", "Ma communication automatique", "My automatic communication", Bot, "piloter"],
  ["strategie", "Stratégie", "Strategy", Target, "piloter"],
  ["soi", "Écrire ma publication", "Write my post", Pencil, "creer"],
  ["image", "Publication image", "Image post", ImageIcon, "creer"],
  ["video", "Publication vidéo", "Video post", Clapperboard, "creer"],
  ["planifier", "Planifier plusieurs publications", "Plan several posts", CalendarPlus, "creer"],
  ["calendrier", "Calendrier", "Calendar", CalendarDays, "gerer"],
  ["publications", "À valider et suivre", "Review and track", ListChecks, "gerer"],
  ["google", "Fiche Google", "Google profile", MapPin, "gerer"],
  ["stats", "Statistiques", "Statistics", BarChart3, "gerer"],
] as const;
const SECTION_GROUPS = [
  ["piloter", "Piloter", "Steer"],
  ["creer", "Créer", "Create"],
  ["gerer", "Gérer", "Manage"],
] as const;
type Section = (typeof SECTIONS)[number][0];

/** SINA ouverte à côté, la place manque même sur un ordinateur : on mesure la page elle-même, pas l'écran. */
function useSerre(largeur: number): [(e: HTMLElement | null) => void, boolean] {
  const [cadre, setCadre] = useState<HTMLElement | null>(null);
  const [serre, setSerre] = useState(false);
  useEffect(() => {
    if (!cadre) return;
    const o = new ResizeObserver(([x]) => setSerre(x.contentRect.width < largeur));
    o.observe(cadre);
    return () => o.disconnect();
  }, [cadre, largeur]);
  return [setCadre, serre];
}

export function SocialStudio({ initial = "calendrier" }: { initial?: Section }) {
  const [cadre, serre] = useSerre(900);
  const { id } = useProject();
  const t = useT();
  const [section, setSection] = useState<Section>(initial);
  // Lien direct vers une rubrique (#image, #video, #strategie…) ; anciens liens (#creer, #comptes) redirigés.
  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1);
      const alias: Record<string, Section> = { creer: "planifier", comptes: "vue" };
      const target = (alias[h] ?? h) as Section;
      if (SECTIONS.some((x) => x[0] === target)) setSection(target);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  // La période ne fait que s'élargir : regarder un autre mois ne change pas les comptes ni la liste.
  const [range, setRange] = useState(() => ({ from: Date.now() - 40 * 86_400_000, to: Date.now() + 120 * 86_400_000 }));
  const elargir = useCallback((r: { from: number; to: number }) => setRange((x) => (r.from >= x.from && r.to <= x.to ? x : { from: Math.min(x.from, r.from), to: Math.max(x.to, r.to) })), []);
  // Les publiées de plus de quarante jours : lues quand il ouvre leur liste.
  const [enLigne, setEnLigne] = useState(false);
  const { data, reload, error } = useApi<Data>(`/api/projects/${id}/social/v2?from=${range.from}&to=${range.to}${enLigne ? "&publiees=1" : ""}`);
  const [open, setOpen] = useState<string | null>(null);
  const [publier, setPublier] = useState<string | null>(null);
  const [jour, setJour] = useState<string | undefined>();
  const [retour, setRetour] = useState<{ n: number; texte: string; annuler: () => Promise<void> } | null>(null);
  const toast = useToast();
  useRelecture(() => void reload(), /social|\/posts|partout|\/products|calendrier|content|tache-finie/);
  // Liens venus d'ailleurs : une publication à ouvrir, une photo choisie dans les fichiers.
  const [photo, setPhoto] = useState<string | null>(null);
  useAdresse((u, h) => {
    const o = u.get("ouvrir") ?? u.get("post"), m = u.get("photo");
    if (o) setOpen(o);
    if (m) { setPhoto(m); setSection("soi"); } else if (o && SECTIONS.some((x) => x[0] === h)) setSection(h as Section);
    return ["ouvrir", "post", "photo"].filter((k) => u.has(k));
  });
  const { data: photoVue } = useApi<{ asset: AssetView }>(photo ? `/api/files/${photo}?info=1` : null);
  // Le jour touché dans le calendrier, la photo venue d'ailleurs : une seule fois. Revenir plus tard à ce qu'on écrivait garde ce qui a été choisi depuis.
  useEffect(() => { if (section === "soi") return () => { setJour(undefined); setPhoto(null); }; }, [section]);
  useEffect(() => { if (!retour) return; const h = setTimeout(() => setRetour((x) => (x?.n === retour.n ? null : x)), 9000); return () => clearTimeout(h); }, [retour?.n]);
  if (error && !data) return <Empty title={t("Vos publications ne se sont pas chargées", "Your posts didn't load")} action={<Button onClick={() => void reload()}>{t("Réessayer", "Try again")}</Button>}>{error}</Empty>;
  if (!data) return <div className="grid place-items-center py-24 text-muted"><Spinner className="size-6" /></div>;
  const relie = estRelie(data.accounts);
  const etats = data.posts.map((p) => etatDe(p, relie).cle);
  const aFaire = etats.filter((x) => ["relire", "corriger", "confirmer", "completer", "brouillon", "idee", "echec", "verifier", "publier"].includes(x)).length;
  const proposerRetour = (texte: string, annuler: () => Promise<void>) => setRetour({ n: Date.now(), texte, annuler });
  const nouvelle = (j?: string) => { setJour(j); go("soi"); };
  const go = (x: Section) => {
    setSection(x);
    try {
      history.replaceState(null, "", `#${x}`);
    } catch {}
  };
  return (
    <div ref={cadre} className={cx("mx-auto grid w-full min-w-0 max-w-7xl grid-cols-1 gap-5", !serre && "lg:grid-cols-[240px_minmax(0,1fr)]")} data-social-studio data-serre={serre || undefined}>
      <aside className={cx("min-w-0", !serre && "lg:sticky lg:top-24 lg:h-max")} data-social-subnav>
        <Card className={cx("border-0 bg-transparent p-0", !serre && "lg:border lg:bg-card lg:p-3")}>
          {/* Téléphone : liste déroulante ; ordinateur : sous-menu vertical par groupe. */}
          <Select aria-label={t("Rubrique", "Section")} value={section} onChange={(e) => go(e.target.value as Section)} className={cx(!serre && "lg:hidden")}>
            {SECTION_GROUPS.map(([g, gfr, gen]) => (
              <optgroup key={g} label={t(gfr, gen)}>
                {SECTIONS.filter((x) => x[4] === g).map(([key, frl, enl]) => <option key={key} value={key}>{t(frl, enl)}</option>)}
              </optgroup>
            ))}
          </Select>
          <nav className={cx("hidden", !serre && "lg:block")} aria-label={t("Rubriques des publications", "Post sections")}>
            {SECTION_GROUPS.map(([g, gfr, gen]) => (
              <div key={g} className="mb-2 last:mb-0">
                <p className="mb-1 px-2 text-xs font-medium text-muted">{t(gfr, gen)}</p>
                {SECTIONS.filter((x) => x[4] === g).map(([key, frl, enl, Icon]) => (
                  <button key={key} type="button" data-section={key} aria-current={section === key ? "page" : undefined} onClick={() => go(key)} className={cx("mb-0.5 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition", section === key ? "bg-ink text-paper" : "text-ink-2 hover:bg-paper-2 hover:text-ink")}>
                    <Icon className="size-4 shrink-0" aria-hidden />
                    <span className="flex-1">{t(frl, enl)}</span>
                    {key === "publications" && aFaire > 0 && <span className={cx("grid min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-semibold", section === key ? "bg-paper text-ink" : "bg-signal text-signal-ink")}>{aFaire}</span>}
                  </button>
                ))}
              </div>
            ))}
          </nav>
        </Card>
      </aside>
      <div className="grid min-w-0 grid-cols-1 content-start gap-5">
        <CopyFailureHistory/>
        {["vue", "calendrier", "publications"].includes(section) && <AngleAConfirmer data={data} reload={reload} onOpen={setOpen} />}
        {section === "vue" && <SocialOverview data={data} onOpen={setOpen} onPublier={setPublier} onGo={(x) => go(x as Section)} />}
        {section === "soi" && <SoiMemePanel key={jour ?? "soi"} data={data} jour={jour} preparer={(photo && photoVue?.asset) || null} reload={reload} onCree={(ids, tout) => { setPhoto(null); if (tout) setPublier(ids[0]); go(tout ? "publications" : "calendrier"); }} />}
        {section === "pilote" && <AutopilotPanel onChanged={reload} />}
        {section === "strategie" && <StrategyPanel data={data} />}
        {section === "image" && (
          <>
            <CreateOnePanel data={data} kind="image" reload={reload} onCreated={() => go("publications")} />
            <BatchVisuals data={data} kind="image" reload={reload} />
          </>
        )}
        {section === "video" && (
          <>
            <CreateOnePanel data={data} kind="video" reload={reload} onCreated={() => go("publications")} />
            <BatchVisuals data={data} kind="video" reload={reload} />
            <SceneParScene />
            <EditedVideos />
          </>
        )}
        {section === "planifier" && <CreatePanel data={data} onDone={() => (reload(), go("calendrier"))} onGo={go} reload={reload} />}
        {section === "calendrier" && <CalendarPanel data={data} reload={reload} onOpen={setOpen} onPublier={setPublier} onRange={elargir} onNouvelle={nouvelle} onPlanifier={() => go("planifier")} onRetour={proposerRetour}><ModifierEnUnePhrase reload={reload} /></CalendarPanel>}
        {section === "publications" && <PostsPanel data={data} toutesLues={enLigne} lireToutes={() => setEnLigne(true)} reload={reload} onOpen={setOpen} onPublier={setPublier} onGo={(x) => go(x as Section)} />}
        {section === "google" && <FicheGoogle />}
        {section === "stats" && <StatsPanel data={data} onGo={(x) => go(x as Section)} />}
      </div>
      {open && <PostEditorV2 key={open} postId={open} data={data} onClose={() => setOpen(null)} onChanged={reload} onOuvrir={setOpen} onPublier={(x) => { setOpen(null); setPublier(x); }} onRetire={(x) => proposerRetour(t("Publication supprimée.", "Post deleted."), async () => { await api(`/api/projects/${id}/social/v2/posts/${x}`, { body: { action: "remettre" } }); })} />}
      {publier && <PublierSoiMeme key={publier} postId={publier} onClose={() => setPublier(null)} onChanged={reload} onModifier={() => { setOpen(publier); setPublier(null); }} />}
      {retour && <div role="status" className="fixed inset-x-4 bottom-24 z-[85] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink py-2 pl-4 pr-2 text-sm text-paper shadow-soft lg:bottom-8" data-retour><span className="min-w-0 flex-1">{retour.texte}</span><button type="button" className="min-h-11 rounded-xl px-3 font-semibold underline underline-offset-4" onClick={async () => { const r = retour; setRetour(null); try { await r.annuler(); await reload(); } catch (e) { toast("bad", (e as Error).message); } }}>{t("Annuler", "Undo")}</button><button type="button" onClick={() => setRetour(null)} className="grid size-11 place-items-center" aria-label={t("Fermer", "Close")}><X className="size-4" /></button></div>}
    </div>
  );
}

/**
 * La vidéo réglée scène par scène, rangée sous la création simple : deux grands formulaires l'un sur l'autre ne disaient pas lequel prendre.
 * Elle s'ouvre d'elle-même quand un modèle de l'atelier y mène, ou quand une vidéo y est en cours.
 */
function SceneParScene() {
  const t = useT(), enCours = useActive(["video.scenario", "video.scenes"]).length > 0;
  // Ouverte par lui, elle l'est encore à la visite d'après : ses réglages y sont gardés, et il les cherchait.
  const [garde, garder] = useGarde("publications:scene-par-scene", "non", ["non", "oui"]), [demandee, setDemandee] = useState(false), ouvert = demandee || garde === "oui";
  const setOuvert = (v: boolean) => { setDemandee(v); garder(v ? "oui" : "non"); };
  useEffect(() => { if (enCours || new URLSearchParams(window.location.search).has("atelierModele")) setDemandee(true); }, [enCours]);
  return (
    <details open={ouvert} onToggle={(e) => { if (e.target === e.currentTarget && e.currentTarget.open !== ouvert) setOuvert(e.currentTarget.open); }} className="rounded-3xl border border-line bg-card p-5" data-scene-par-scene>
      <summary className="cursor-pointer select-none font-display text-lg font-semibold">{t("Régler la vidéo scène par scène (scénario, photos, voix)", "Set the video scene by scene (scenario, photos, voice)")}</summary>
      <div className="mt-4">{ouvert && <GuidedVideo as="post" />}</div>
    </details>
  );
}

// ------------------------------------------------------------------ stratégie

function StrategyPanel({ data }: { data: Data }) {
  const t = useT();
  const s = data.strategy;
  const lt = data.longTerm;
  const H = ({ n, title, sub }: { n: string; title: string; sub?: string }) => (
    <div className="mb-3 flex items-baseline gap-3">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-paper">{n}</span>
      <div>
        <h4 className="font-display text-lg font-semibold">{title}</h4>
        {sub && <p className="text-xs text-muted">{sub}</p>}
      </div>
    </div>
  );
  const STAGE_TONE: Record<string, string> = { awareness: "bg-info", trust: "bg-signal", action: "bg-ok", loyalty: "bg-warn" };
  return (
    <div className="grid gap-5" data-social-strategy>
      <Card className="grid gap-3 p-5 sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("Stratégie sur 12 mois", "12-month strategy")}{lt ? ` · ${lt.horizon}` : ""}</p>
        <h3 className="font-display text-2xl font-semibold leading-tight">{lt?.vision ?? s.objectives[0]}</h3>
        <p className="text-sm text-muted">{t("Construite uniquement à partir de vos informations : aucun chiffre, résultat ni client n'est inventé. Ce qui manque est indiqué « À compléter ».", "Built only from your information: no figure, result or customer is made up. Anything missing is marked \"To complete\".")}</p>
        <div className="grid gap-2 sm:grid-cols-3">{s.objectives.map((o, i) => <div key={o} className="rounded-2xl bg-paper-2 p-3 text-sm"><span className="text-xs text-muted">{t("Objectif", "Goal")} {i + 1}</span><p className="font-medium">{o}</p></div>)}</div>
      </Card>

      {lt && (
        <Card className="p-5 sm:p-7" data-strategy-roadmap>
          <H n="1" title={t("Le plan", "The plan")} sub={t("Quatre étapes de trois mois : chacune prépare la suivante.", "Four three-month stages: each prepares the next.")} />
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {lt.roadmap.map((q, i) => (
              <div key={q.id} className="flex flex-col rounded-2xl border border-line p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{t(`Étape ${i + 1}`, `Stage ${i + 1}`)} · {q.months}</p>
                <p className="mt-1 font-display text-lg font-semibold">{q.title}</p>
                <p className="mt-1 text-sm">{q.focus}</p>
                {q.pillars.length > 0 && <p className="mt-2 text-xs text-muted">{t("Piliers : ", "Pillars: ")}{q.pillars.join(" · ")}</p>}
                <p className="mt-1 text-xs text-muted">{t("Rythme : ", "Pace: ")}{q.rhythm}</p>
                <ul className="mt-3 grid gap-1 text-sm">{q.milestones.map((m) => <li key={m} className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0 text-ok" aria-hidden />{m}</li>)}</ul>
                <p className="mt-auto pt-3 text-xs"><span className="font-medium">{t("À suivre : ", "Track: ")}</span>{q.kpis.join(" · ")}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {lt && (
        <Card className="p-5 sm:p-7" data-strategy-funnel>
          <H n="2" title={t("Le parcours de vos clients", "Your customers' journey")} sub={t("Chaque publication a un rôle : faire connaître, faire confiance, faire agir ou fidéliser.", "Every post has a role: get known, build trust, drive action or build loyalty.")} />
          <div className="grid gap-2">
            {lt.funnel.map((f) => (
              <div key={f.id} className="grid gap-2 rounded-2xl border border-line p-3 sm:grid-cols-[180px_minmax(0,1fr)_200px] sm:items-center">
                <div>
                  <p className="font-medium">{f.title}</p>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-paper-2"><div className={cx("h-full rounded-full", STAGE_TONE[f.id])} style={{ width: `${Math.max(4, f.share)}%` }} /></div>
                  <p className="mt-0.5 text-[11px] text-muted">{f.share} % {t("du calendrier", "of the calendar")}</p>
                </div>
                <div className="text-sm"><p>{f.goal}</p><p className="text-xs text-muted">{[...f.pillars, ...f.content].join(" · ")}</p></div>
                <p className="text-xs"><span className="font-medium">{t("Mesure : ", "Measure: ")}</span>{f.kpis.join(", ")}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="grid gap-5 p-5 sm:p-7">
        <H n="3" title={t("Publics et positionnement", "Audiences and positioning")} />
        {lt && (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {lt.personas.map((x) => (
              <div key={x.name} className="rounded-2xl border border-line p-3 text-sm">
                <p className="font-medium">{x.name}</p>
                <p className="mt-1 text-xs text-muted">{t("Besoin : ", "Need: ")}{x.need}</p>
                <p className="text-xs text-muted">{t("Où les toucher : ", "Where to reach them: ")}{x.channel}</p>
                <Badge className="mt-2" tone={x.confirmed ? "ok" : "neutral"}>{x.confirmed ? t("Déclaré par vous", "Declared by you") : t("Hypothèse à confirmer", "Assumption to confirm")}</Badge>
              </div>
            ))}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div><p className="text-sm font-semibold">{t("Positionnement", "Positioning")}</p><p className="mt-1 text-sm">{s.positioning}</p><p className="mt-2 text-sm font-semibold">{t("Le ton", "Tone")}</p><p className="mt-1 text-sm">{s.tone.join(" · ") || t("[À compléter : ton de la marque]", "[To complete: brand tone]")}</p></div>
          <div><p className="text-sm font-semibold">{t("Messages à répéter (faits vérifiés)", "Messages to repeat (verified facts)")}</p>{s.messages.length ? <ul className="mt-1 list-disc pl-5 text-sm">{s.messages.slice(0, 6).map((m) => <li key={m}>{m}</li>)}</ul> : <p className="mt-1 text-sm text-warn">{t("[À compléter : vos points forts confirmés]", "[To complete: your confirmed strengths]")}</p>}</div>
        </div>
      </Card>

      <Card className="p-5 sm:p-7">
        <H n="4" title={t("Piliers de contenu", "Content pillars")} sub={t("Les grands thèmes qui reviennent, et leur part du calendrier.", "The recurring themes and their share of the calendar.")} />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {s.pillars.map((p) => (
            <div key={p.id} className="rounded-2xl border border-line p-3">
              <div className="flex items-baseline justify-between gap-2"><p className="font-medium">{p.title}</p><span className="text-xs text-muted">{Math.round(p.share * 100)} %</span></div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper-2"><div className="h-full rounded-full bg-ink" style={{ width: `${Math.round(p.share * 100)}%` }} /></div>
              <p className="mt-2 text-xs text-muted">{p.idea}</p>
              <p className="mt-1 text-[11px] text-muted">{t("Formats : ", "Formats: ")}{p.formats.join(", ")}</p>
            </div>
          ))}
        </div>
      </Card>

      {lt && (
        <Card className="grid gap-4 p-5 sm:p-7" data-strategy-year>
          <H n="5" title={t("Temps forts de l'année", "Key dates of the year")} sub={t("Dates réelles des 12 prochains mois, et périodes propices à votre activité.", "Real dates for the next 12 months, and good periods for your business.")} />
          {lt.moments.length ? (
            <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{lt.moments.map((m) => <li key={m.date + m.label} className="rounded-2xl bg-paper-2 p-3 text-sm"><p className="text-xs text-muted">{m.month}</p><p className="font-medium">{m.label} · {m.date}</p><p className="text-xs text-muted">{m.prepare}</p></li>)}</ol>
          ) : <p className="text-sm text-muted">{t("Aucune fête commerciale ne concerne directement votre activité : le plan suit vos saisons.", "No commercial holiday directly concerns your business: the plan follows your seasons.")}</p>}
          {lt.seasons.length > 0 && <div className="grid gap-2 sm:grid-cols-3">{lt.seasons.map((x) => <div key={x.period} className="rounded-2xl border border-line p-3 text-sm"><p className="font-medium">{x.period}</p><p className="text-xs text-muted">{x.idea}</p></div>)}</div>}
        </Card>
      )}

      {lt && (
        <Card className="grid gap-5 p-5 sm:p-7">
          <H n="6" title={t("Rythme, indicateurs et suivi", "Pace, indicators and follow-up")} />
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="text-sm"><p className="font-semibold">{t("Rythme", "Pace")}</p><p className="mt-1">{lt.rhythm.perWeek}</p><p className="mt-1 text-xs text-muted">{t("Formats : ", "Formats: ")}{lt.rhythm.mix}</p><p className="mt-2 font-semibold">{t("Réseaux", "Networks")}</p><ul className="mt-1 text-xs text-muted">{lt.rhythm.channels.map((c) => <li key={c}>{c}</li>)}</ul><p className="mt-2 font-semibold">{t("Appels à l'action", "Calls to action")}</p><p className="mt-1 text-xs text-muted">{s.ctas.join(" · ")}</p></div>
            <div className="text-sm"><p className="font-semibold">{t("Indicateurs", "Indicators")}</p><ul className="mt-1 grid gap-2">{lt.kpis.map((k) => <li key={k.name}><p className="font-medium">{k.name}</p><p className="text-xs text-muted">{k.why}</p><p className={cx("text-xs", /compléter|complete/i.test(k.target) ? "text-warn" : "text-ok")}>{k.target}</p></li>)}</ul></div>
            <div className="text-sm"><p className="font-semibold">{t("Rituels de suivi", "Follow-up rituals")}</p><ul className="mt-1 grid gap-2">{lt.rituals.map((r) => <li key={r.when}><p className="font-medium">{r.when}</p><p className="text-xs text-muted">{r.what}</p></li>)}</ul></div>
          </div>
        </Card>
      )}

      {lt && lt.nextActions.length > 0 && (
        <Card className="p-5 sm:p-7" data-strategy-next>
          <H n="7" title={t("Vos prochaines actions", "Your next actions")} />
          <ul className="grid gap-2 text-sm">{lt.nextActions.map((a) => <li key={a} className={cx("rounded-2xl p-3", /compléter|complete/i.test(a) ? "bg-warn-soft text-warn" : "bg-paper-2")}>{a}</li>)}</ul>
        </Card>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ créer

function CreatePanel({ data, onDone, onGo, reload }: { data: Data; onDone: () => void; onGo: (s: Section) => void; reload: () => void }) {
  const { id } = useProject();
  const [{ angleId }, choisirAngle] = useEnCours<{ angleId: AngleId | undefined }>(`${id}:planifier:angle`), sansAngle = useAngleAbsent();
  const t = useT();
  const toast = useToast();
  const tomorrow = format(addDays(new Date(), 1), "yyyy-MM-dd");
  // Aller voir le calendrier puis revenir garde les réglages commencés.
  const [depart] = useState(() => ({ startDate: tomorrow, endDate: format(addDays(new Date(), Math.min(30, data.limits?.calendarDays ?? 7)), "yyyy-MM-dd"), perDay: Math.min(1, data.limits?.perDay ?? 1), weekdays: [0, 1, 2, 3, 4, 5, 6], slots: ["11:30", "18:30", "08:30", "13:00", "21:00"], timezone: data.timezone || "Europe/Paris", exclude: [] as string[], distribution: "rotate" as "rotate" | "all", priority: [] as string[], mix: { image: 40, carousel: 20, video: 30, text: 10 }, ask: "",
    nets: Object.fromEntries(["instagram", "facebook", "tiktok", "youtube", "pinterest", "linkedin"].map((n) => [n, { on: n === "instagram" || n === "facebook", account: data.accounts.find((a) => a.provider === n && a.status === "active")?.id ?? "" }])) as Record<string, { on: boolean; account: string }> }));
  const [ecrit, setF] = useEnCours<typeof depart>(`${id}:planifier`), f = { ...depart, ...ecrit }, { nets, ask } = f;
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ created: number; warnings: string[]; notes?: string[] } | null>(null);
  const { lang } = useLang();
  // Le nombre annoncé suit les jours vraiment gardés : ni les jours décochés, ni les congés.
  const days = useMemo(() => { let n = 0; const fin = Date.parse(`${f.endDate}T12:00:00Z`); for (let d = Date.parse(`${f.startDate}T12:00:00Z`), k = 0; d <= fin && k < 400; d += 86_400_000, k++) { const x = new Date(d); if (f.weekdays.includes(x.getUTCDay()) && !f.exclude.includes(x.toISOString().slice(0, 10))) n++; } return n; }, [f.startDate, f.endDate, f.weekdays, f.exclude]);
  // Attente en cours (libellé et clé de mesure du temps) ; production payante : tâche de fond suivie ci-dessous.
  const [what, setWhat] = useState<{ key: string; label: string; ms: number } | null>(null);
  const jobs = useActive(["social.v2"]);
  // Le verrou est posé tout de suite : un double clic ne lance pas deux fois.
  const verrou = useRef(false);
  const run = async (fn: () => Promise<void>, w?: { key: string; label: string; ms: number }) => {
    if (verrou.current) return;
    verrou.current = true;
    setBusy(true);
    setWhat(w ?? null);
    try {
      await fn();
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      verrou.current = false;
      setBusy(false);
      setWhat(null);
    }
  };
  const plan = () => run(async () => {
    const platforms = Object.entries(nets).filter(([, v]) => v.on).map(([platform, v]) => ({ platform, connectionId: v.account || null }));
    if (!platforms.length) throw new Error(t("Choisissez au moins un réseau.", "Choose at least one network."));
    if (memeHeure) throw new Error(t("Deux publications ont la même heure : changez l'une des deux.", "Two posts have the same time: change one of them."));
    const r = await api<{ created: number; warnings: string[] }>(`/api/projects/${id}/social/v2`, { body: { action: "plan", angleId, request: { angleId, startDate: f.startDate, endDate: f.endDate, perDay: f.perDay, weekdays: f.weekdays, slots: f.slots.slice(0, f.perDay), timezone: f.timezone, platforms, distribution: f.distribution, priority: f.priority, formatMix: f.mix, structure: f.priority.length ? "pillars" : "weekly", exclude: f.exclude } } });
    setResult(r);
    if (r.created) toast("ok", t(`${r.created} publication${r.created > 1 ? "s" : ""} au calendrier, à relire.`, `${r.created} post${r.created > 1 ? "s" : ""} in the calendar, to review.`));
    reload();
  }, { key: "social-plan", label: t("Préparation du calendrier de publications…", "Preparing the posting calendar…"), ms: 20000 });
  const fromAsk = () => run(async () => {
    const r = await api<{ created: number; warnings: string[]; notes: string[] }>(`/api/projects/${id}/social/v2`, { body: { action: "ask", angleId, text: ask } });
    setResult(r);
    if (r.created) toast("ok", t(`${r.created} publication${r.created > 1 ? "s" : ""} au calendrier, à relire.`, `${r.created} post${r.created > 1 ? "s" : ""} in the calendar, to review.`));
    reload();
  }, { key: "social-ask", label: t("Préparation de vos publications…", "Preparing your posts…"), ms: 25000 });
  const toggleDay = (d: number) => setF({ weekdays: f.weekdays.includes(d) ? f.weekdays.filter((y) => y !== d) : [...f.weekdays, d].sort() });
  const memeHeure = new Set(f.slots.slice(0, f.perDay)).size < f.perDay;
  return (
    <div className="grid min-w-0 grid-cols-1 gap-5" data-social-create>
      <CommunicationAngleSelector value={angleId} onChange={(x) => choisirAngle({ angleId: x })}/>
      {jobs.map((j) => <JobProgress key={j.id} job={j} />)}
      <AiWait busy={busy && !!what} label={what?.label ?? ""} waitKey={what?.key ?? "social"} expectedMs={what?.ms ?? 20000} />
      <Card className="grid gap-2 p-5 sm:p-7" data-create-guide>
        <h3 className="font-display text-xl font-semibold">{t("Planifier plusieurs publications", "Plan several posts")}</h3>
        <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-1.5 text-sm">
          <li className="rounded-2xl bg-paper-2 p-3"><span className="font-semibold">{t("1. Planifier", "1. Plan")}</span><br />{t("Ici : les dates, les sujets et les textes. Gratuit.", "Here: dates, topics and copy. Free.")}</li>
          <li className="rounded-2xl bg-paper-2 p-3"><span className="font-semibold">{t("2. Créer les visuels", "2. Create the visuals")}</span><br />{t("Dans", "In")} <button type="button" className="inline underline" onClick={() => onGo("image")}>{t("Publication image", "Image post")}</button> {t("et", "and")} <span className="whitespace-nowrap"><button type="button" className="underline" onClick={() => onGo("video")}>{t("Publication vidéo", "Video post")}</button>,</span> {t("avec ou sans IA.", "with or without AI.")}</li>
          <li className="rounded-2xl bg-paper-2 p-3"><span className="font-semibold">{t("3. Relire et valider", "3. Review and approve")}</span><br />{t("Dans", "In")} <span className="whitespace-nowrap"><button type="button" className="inline underline" onClick={() => onGo("publications")}>{t("À valider et suivre", "Review and track")}</button>.</span></li>
        </ol>
        <p className="text-xs text-muted">{t("Vous préférez que tout se fasse seul, semaine après semaine ? Utilisez « Ma communication automatique ».", "Prefer everything to happen on its own, week after week? Use \"My automatic communication\".")}</p>
      </Card>
      <Card className="grid gap-4 p-5 sm:p-7">
        <h3 className="font-display text-xl font-semibold">{t("Demander en une phrase", "Ask in one sentence")}</h3>
        <Textarea rows={2} value={ask} onChange={(e) => setF({ ask: e.target.value })} placeholder={t("Ex. Prépare mes publications pour les 30 prochains jours, avec 3 publications par jour, des images, des vidéos et des textes.", "E.g. Prepare my posts for the next 30 days, 3 posts a day, with images, videos and text.")} />
        <div><Button variant="secondary" icon={<Wand2 className="size-4" />} loading={busy} disabled={ask.trim().length < 5 || sansAngle} onClick={fromAsk}>{t("Préparer (gratuit)", "Prepare (free)")}</Button></div>
      </Card>
      <Card className="grid gap-4 p-5 sm:p-7">
        <h3 className="font-display text-xl font-semibold">{t("1. Planifier", "1. Plan")} <span className="text-sm font-normal text-muted">{t("— calendrier, thèmes, formats et textes proposés : gratuit", "— calendar, themes, formats and proposed copy: free")}</span></h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("Début", "Start")} htmlFor="s-start"><Input id="s-start" type="date" value={f.startDate} onChange={(e) => setF({ startDate: e.target.value })} /></Field>
          <Field label={t("Fin", "End")} htmlFor="s-end"><Input id="s-end" type="date" value={f.endDate} onChange={(e) => setF({ endDate: e.target.value })} /></Field>
        </div>
        <Field label={t("Publications par jour", "Posts per day")} htmlFor="s-per" hint={data.limits && data.limits.perDay < 3 ? t(`Votre forfait : jusqu'à ${data.limits.perDay} publication${data.limits.perDay > 1 ? "s" : ""} par jour.`, `Your plan: up to ${data.limits.perDay} post${data.limits.perDay > 1 ? "s" : ""} per day.`) : undefined}>
          <div className="flex gap-1.5" id="s-per">
            {Array.from({ length: Math.max(3, data.limits?.perDay ?? 1) }, (_, i) => i + 1).map((n) => { const over = !!data.limits && n > data.limits.perDay; return <button key={n} type="button" aria-pressed={f.perDay === n} data-per-day={n} disabled={over} title={over ? t("Forfait supérieur nécessaire", "Higher plan needed") : undefined} onClick={() => setF({ perDay: n })} className={cx("h-10 flex-1 rounded-xl border text-sm", f.perDay === n ? "border-ink bg-ink text-paper" : "border-line", over && "cursor-not-allowed opacity-40")}>{n}</button>; })}
          </div>
        </Field>
        <Field label={t("Horaires", "Times")} htmlFor="s-slot0" error={memeHeure ? t("Deux publications ont la même heure : changez l'une des deux.", "Two posts have the same time: change one of them.") : null}>
          <div className="flex flex-wrap gap-2">{Array.from({ length: f.perDay }, (_, i) => <Input key={i} id={`s-slot${i}`} type="time" value={f.slots[i]} onChange={(e) => { const s = [...f.slots]; s[i] = e.target.value || s[i]; setF({ slots: s }); }} className="h-10 w-32" />)}</div>
        </Field>
        <Field label={t("Jours de publication", "Publishing days")} htmlFor="s-days">
          <div className="flex flex-wrap gap-1.5" id="s-days">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} type="button" aria-pressed={f.weekdays.includes(d)} onClick={() => toggleDay(d)} className={cx("h-11 rounded-xl border px-3 text-sm", f.weekdays.includes(d) ? "border-ink bg-ink text-paper" : "border-line text-muted")}>{t(["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"][d], ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d])}</button>)}
          </div>
        </Field>
        <Field label={t("Jours sans publication (congés, fermeture)", "Days without posts (holidays, closure)")} htmlFor="s-ex">
          <div className="flex flex-wrap items-center gap-2">{f.exclude.map((d) => <button key={d} type="button" onClick={() => setF({ exclude: f.exclude.filter((x) => x !== d) })} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-paper-2 px-4 text-sm" aria-label={t(`Remettre le ${d}`, `Put ${d} back`)}>{format(new Date(`${d}T12:00:00`), "d MMM", { locale: lang === "en" ? enUS : fr })}<X className="size-3.5" aria-hidden /></button>)}<Input id="s-ex" type="date" min={f.startDate} max={f.endDate} value="" onChange={(e) => { const d = e.target.value; if (d && !f.exclude.includes(d)) setF({ exclude: [...f.exclude, d].sort() }); }} className="w-auto" /></div>
        </Field>
        <div>
          <p className="mb-1.5 text-sm font-medium">{t("Réseaux", "Networks")}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {data.platforms.map((pl) => {
              const v = nets[pl.id];
              const accts = data.accounts.filter((a) => a.provider === pl.id);
              return (
                <label key={pl.id} className={cx("flex flex-wrap items-center gap-2 rounded-2xl border p-3", v.on ? "border-ink" : "border-line")}>
                  <input type="checkbox" checked={v.on} onChange={(e) => setF({ nets: { ...nets, [pl.id]: { ...v, on: e.target.checked } } })} data-platform={pl.id} />
                  <Dot n={pl.id} /> <span className="font-medium">{pl.label}</span>
                  {accts.length > 0 && <Select value={v.account} onChange={(e) => setF({ nets: { ...nets, [pl.id]: { ...v, account: e.target.value } } })} className="h-8 w-full text-xs"><option value="">{t("Aucun compte", "No account")}</option>{accts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>}
                </label>
              );
            })}
          </div>
          <label className="mt-2 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={f.distribution === "all"} onChange={(e) => setF({ distribution: e.target.checked ? "all" : "rotate" })} /> {t("Chaque créneau sur tous les réseaux choisis (texte adapté à chacun)", "Each slot on every chosen network (copy adapted to each)")}</label>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium">{t("Répartition des formats", "Format mix")}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(["image", "carousel", "video", "text"] as const).map((k) => (
              <label key={k} className="grid gap-1 text-xs">
                <span>{t({ image: "Images", carousel: "Carrousels", video: "Vidéos", text: "Textes" }[k], { image: "Images", carousel: "Carousels", video: "Videos", text: "Text" }[k])} : {f.mix[k]} %</span>
                <input type="range" min={0} max={100} step={5} value={f.mix[k]} onChange={(e) => setF({ mix: { ...f.mix, [k]: Number(e.target.value) } })} />
              </label>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium">{t("Thèmes prioritaires", "Priority themes")}</p>
          <div className="flex flex-wrap gap-1.5">{data.strategy.pillars.map((p) => <button key={p.id} type="button" aria-pressed={f.priority.includes(p.id)} onClick={() => setF({ priority: f.priority.includes(p.id) ? f.priority.filter((x) => x !== p.id) : [...f.priority, p.id] })} className={cx("min-h-11 rounded-full border px-4 py-1.5 text-sm", f.priority.includes(p.id) ? "border-signal bg-signal-soft text-signal" : "border-line")}>{p.title}</button>)}</div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="signal" icon={<CalendarDays className="size-4" />} loading={busy} disabled={!days || sansAngle} onClick={plan} data-action="plan">{sansAngle ? t("Choisissez d'abord votre angle", "Choose your angle first") : !days ? t("Aucun jour choisi", "No day chosen") : t(`Planifier ${days * f.perDay} publication${days * f.perDay > 1 ? "s" : ""} (gratuit)`, `Plan ${days * f.perDay} post${days * f.perDay > 1 ? "s" : ""} (free)`)}</Button>
        </div>
        {result && (
          <div className="rounded-2xl bg-paper-2 p-3 text-sm">
            {result.created > 0 && <p className="font-medium">{t(`${result.created} publication${result.created > 1 ? "s" : ""} au calendrier.`, `${result.created} post${result.created > 1 ? "s" : ""} in the calendar.`)}</p>}
            {[...(result.warnings ?? []), ...(result.notes ?? [])].map((w) => <p key={w} className="text-ink-2">{w}</p>)}
            {/* Visuels (créés par l'IA, devis en % du budget IA puis accord) : étape 2, sans doublon de parcours. */}
            <p className={cx("mt-1", !result.created && "hidden")} data-plan-visuals-next>{t("Visuels de ces publications, créés par l'IA (coût montré avant, en % de votre budget IA) :", "Visuals for these posts, created by AI (cost shown first, as a % of your AI budget):")} <button type="button" className="underline" onClick={() => onGo("image")}>{t("Publication image", "Image post")}</button> · <button type="button" className="underline" onClick={() => onGo("video")}>{t("Publication vidéo", "Video post")}</button></p>
            <button type="button" className="mt-1 underline" onClick={onDone}>{t("Voir le calendrier", "See the calendar")}</button>
          </div>
        )}
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------ calendrier : la demande en une phrase

function ModifierEnUnePhrase({ reload }: { reload: () => void }) {
  const { id } = useProject();
  const t = useT();
  const toast = useToast();
  const [{ chat = "" }, changer, oublier] = useEnCours<{ chat: string }>(`${id}:phrase`);
  // Aperçu à confirmer (suppression, autre modification, ou coût IA en % du budget) et dernière réponse affichée.
  const [pending, setPending] = useState<{ text: string; kind: "delete" | "change" | "ai"; summary: string; pct: number | null } | null>(null);
  const [answer, setAnswer] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const send = async (confirm = false) => {
    const text = confirm && pending ? pending.text : chat;
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      // Retouche IA : le % du budget IA accepté est renvoyé avec la confirmation (le serveur revérifie le coût).
      const r = await api<{ applied: boolean; summary: string; needsConfirm?: boolean; confirmKind?: "delete" | "change" | "ai"; pct?: number | null; unclear?: boolean }>(`/api/projects/${id}/social/v2`, { body: { action: "edit", text, confirm, ...(confirm && pending?.kind === "ai" && pending.pct != null ? { approvedPct: pending.pct } : {}) } });
      // Toujours une réponse visible sous la demande (jamais de silence) : aperçu à confirmer, résultat ou exemples.
      if (r.needsConfirm) {
        setAnswer(null);
        setPending({ text, kind: r.confirmKind ?? "ai", summary: r.summary, pct: r.pct ?? null });
      } else {
        setPending(null);
        if (r.applied) oublier({ chat: text });
        setAnswer({ ok: r.applied, text: r.summary });
        if (r.applied) toast("ok", r.summary);
        reload();
      }
    } catch (e) {
      setAnswer({ ok: false, text: (e as Error).message });
    } finally {
      setSending(false);
    }
  };
  return (
      <Card className="grid gap-2 p-4" data-social-chat>
        <p className="flex items-center gap-2 font-semibold"><MessageSquare className="size-4" /> {t("Modifier le calendrier en une phrase", "Edit the calendar in one sentence")}</p>
        <p className="text-sm text-muted">{t("Par exemple : « Pas le week-end », « Décale tout d'une semaine », « Mets les vidéos le vendredi à 18 h ». Vous voyez le résultat avant de l'accepter ; si l'IA doit s'en mêler, son prix s'affiche d'abord.", "For example: “No weekends”, “Push everything back a week”, “Move videos to Friday at 6pm”. You see the result before accepting it; if AI is needed, its price shows first.")}</p>
        <div className="flex gap-2">
          <Input value={chat} onChange={(e) => changer({ chat: e.target.value })} onKeyDown={(e) => e.key === "Enter" && send()} placeholder={t("Votre demande", "Your request")} />
          <Button onClick={() => send()} loading={sending}>{t("Envoyer", "Send")}</Button>
        </div>
        <AiWait busy={sending} label={t("Modification du calendrier…", "Editing the calendar…")} waitKey="social-edit" expectedMs={15000} />
        {pending && (
          <div className="grid gap-2 rounded-xl bg-warn-soft p-3 text-sm text-warn" data-edit-confirm={pending.kind}>
            {/* Le résumé du serveur porte l'aperçu, et pour l'IA le coût en % du budget IA (jamais en euros). */}
            <p>{pending.kind === "ai" ? t(`Cette retouche utilise l'IA : ${pending.summary}`, `This edit uses AI: ${pending.summary}`) : pending.summary}</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant={pending.kind === "delete" ? "danger" : "signal"} loading={sending} onClick={() => send(true)} data-action="confirm-edit">{pending.kind === "delete" ? t("Confirmer la suppression", "Confirm deletion") : t("Confirmer", "Confirm")}</Button>
              <Button size="sm" variant="secondary" onClick={() => setPending(null)}>{t("Annuler", "Cancel")}</Button>
            </div>
          </div>
        )}
        {answer && !pending && <p className={cx("rounded-xl p-2 text-sm", answer.ok ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn")} role="status" data-edit-answer={answer.ok ? "ok" : "no"}>{answer.text}</p>}
      </Card>
  );
}

// ------------------------------------------------------------------ éditeur de publication

/**
 * Aperçu de la publication telle qu'elle apparaîtra : compte, visuel complet (à sa taille, sans recadrage), légende et
 * hashtags. Plusieurs médias : flèches pour les parcourir. « Agrandir » ouvre le visuel en grand.
 */
function PostPreview({ media, caption, hashtags, network }: { media: AssetView[]; caption: string; hashtags: string; network: string }) {
  const t = useT();
  const { data } = useProject();
  const [i, setI] = useState(0);
  const m = media[Math.min(i, media.length - 1)];
  const name = data?.brand?.name ?? data?.project.name ?? "";
  const tags = hashtags.split(/[\s,]+/).filter(Boolean).map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ");
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-card" data-post-preview>
      <div className="flex items-center gap-2.5 border-b border-line px-3 py-2.5">
        <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-paper-2 p-1">{data?.logoUrl ? <img src={data.logoUrl} alt="" className="max-h-full max-w-full object-contain" /> : null}</span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{name}</span>
        <span className="flex items-center gap-1.5 text-xs text-muted"><Dot n={network} /> {NET[network]?.label}</span>
      </div>
      <div className="relative bg-paper-2">
        {!m ? (
          <div className="grid aspect-square place-items-center text-sm text-muted">{t("Aucun média", "No media")}</div>
        ) : m.kind === "video" ? (
          <video key={m.id} src={m.url} controls playsInline className="mx-auto block max-h-[62vh] w-full bg-black object-contain" />
        ) : (
          <img key={m.id} src={m.url} alt={t("Visuel de la publication", "Post visual")} className="mx-auto block max-h-[62vh] w-full object-contain" />
        )}
        {media.length > 1 && (
          <>
            <button type="button" onClick={() => setI((x) => (x - 1 + media.length) % media.length)} className="absolute left-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-card/90 shadow" aria-label={t("Média précédent", "Previous media")}><ChevronLeft className="size-4" /></button>
            <button type="button" onClick={() => setI((x) => (x + 1) % media.length)} className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-card/90 shadow" aria-label={t("Média suivant", "Next media")}><ChevronRight className="size-4" /></button>
            <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">{Math.min(i, media.length - 1) + 1} / {media.length}</span>
          </>
        )}
      </div>
      <div className="grid gap-1.5 px-3 py-3 text-sm">
        <p className="whitespace-pre-line break-words"><span className="font-semibold">{name}</span> {caption}</p>
        {tags && <p className="break-words text-signal">{tags}</p>}
        {m && <a href={m.url} target="_blank" rel="noreferrer" className="justify-self-start text-xs text-muted underline-offset-2 hover:underline">{t("Agrandir le visuel", "Enlarge the visual")}</a>}
      </div>
    </div>
  );
}

/** Même éditeur natif pour la liste Publications et le panneau SINA. */
export function SocialPostEditor({postId,onClose,onChanged}:{postId:string;onClose:()=>void;onChanged:()=>void}){
  const{id}=useProject(),t=useT(),{data,error,reload}=useApi<Data>(`/api/projects/${id}/social/v2`);
  if(!data)return <div role={error?'alert':'status'} className="rounded-xl border border-line p-4 text-sm"><p>{error||t('Ouverture de l’éditeur Publications…','Opening the Posts editor…')}</p><Button variant="ghost" className="min-h-11" onClick={onClose}>{t('Fermer','Close')}</Button></div>;
  return <PostEditorV2 postId={postId} data={data} onClose={onClose} onChanged={()=>{void reload();onChanged();}}/>;
}
/** Ce qu'a donné un envoi vers un réseau, en mots simples. */
const ENVOI: Record<string, [string, string]> = { sending: ["en cours", "sending"], published: ["publiée", "posted"], failed: ["non publiée", "not posted"], retry: ["nouvel essai prévu", "will be tried again"], uncertain: ["à vérifier", "to check"], skipped: ["non envoyée", "not sent"] };
type VuePost = { post: PostV; attempts: { attempt: number; started_at: number; outcome: string; detail: string }[]; platform: { label: string; captionMax: number; hashtags: [number, number]; level: string; formats: string[] }; variants?: { id: string; network: string; label: string; format: string; status: string; blocking: string[] }[] };
function PostEditorV2({ postId, data, onClose, onChanged, onOuvrir, onPublier, onRetire }: { postId: string; data: Data; onClose: () => void; onChanged: () => void; /** Aller à une autre publication (la copie qu'on vient de faire). */ onOuvrir?: (id: string) => void; onPublier?: (id: string) => void; /** Retirée : l'écran propose de la remettre. */ onRetire?: (id: string) => void }) {
  const { id } = useProject();
  const t = useT();
  const toast = useToast();
  const relie = estRelie(data.accounts);
  const base = `/api/projects/${id}/social/v2/posts/${postId}`;
  const { data: v, reload, error, setData } = useApi<VuePost>(base);
  useALEcran("publication", postId);
  const tz = v?.post.timezone || data.timezone || "Europe/Paris";
  const [ecrit, setEcrit] = useState<Ecrit>({});
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [quitter, setQuitter] = useState(false);
  const [local, setLocal] = useState(false);
  const [faute, setFaute] = useState<string | null>(null);
  const [remplacant, setRemplacant] = useState<Record<string, string>>({});
  // Ce qu'il écrit est posé par-dessus la publication connue du serveur : une relecture n'efface jamais sa saisie, et ne la remonte jamais en arrière.
  const depart = useMemo(() => (v ? saisieDe(v.post, tz) : null), [v, tz]);
  const f = depart && { ...depart, ...ecrit };
  const changer = (x: Ecrit) => setEcrit((e) => ({ ...e, ...x }));
  const refresh = useCallback(async () => {
    await reload();
    onChanged();
  }, [reload, onChanged]);
  const modifie = !!depart && champsChanges(depart, ecrit).length > 0;
  useAvantDeFermer(modifie);
  // Le visuel créé en arrière-plan, ou une correction faite partout.
  useRelecture(() => void reload(), /partout|\/products|social\/v2$|tache-finie/);
  if (!v || !depart || !f) return <Modal open onClose={onClose} title={t("Publication", "Post")}>{error && !v ? <p role="alert" className="text-sm text-bad">{error}</p> : <div className="grid place-items-center py-10"><Spinner /></div>}</Modal>;
  const p = v.post, etat = etatDe(p, relie);
  const locked = ["publishing", "published", "uncertain"].includes(p.status);
  const enVideo = ["video", "reel", "short"].includes(p.format);
  const reseau = data.platforms.find((x) => x.id === f.network) ?? v.platform;
  const run = async (quoi: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(quoi);
    setFaute(null);
    try {
      await fn();
    } catch (e) {
      setFaute((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const enregistre = async () => {
    const parti = ecrit;
    if (heureSansJour(depart, parti)) throw new Error(t("Choisissez aussi le jour : l'heure seule ne suffit pas.", "Choose the day too: the time alone isn't enough."));
    // La réponse est la publication enregistrée : l'écran la prend tout de suite, l'ancienne version ne revient pas.
    setData(await api<VuePost>(base, { method: "PATCH", body: aEnregistrer(depart, parti, tz) }));
    setEcrit((e) => apresEnvoi(e, parti));
  };
  const save = () => run("save", async () => {
    await enregistre();
    toast("ok", t("Enregistré.", "Saved."));
    await refresh();
  });
  /** Toute action garde d'abord ce qui vient d'être écrit : valider ne valide jamais une ancienne version. */
  const action = (a: string, extra: Record<string, unknown> = {}, fait?: string) => run(a, async () => {
    // Supprimer reste possible même quand ce qui est écrit ne peut pas être gardé (une date passée, par exemple).
    if (modifie && !locked) await enregistre().catch((e) => { if (a !== "retirer") throw e; });
    const r = await api<{ id?: string; aFaire?: string | null }>(base, { body: { action: a, ...extra } });
    if (fait) toast("ok", fait);
    if (a === "retirer") {
      onChanged();
      onRetire?.(postId);
      onClose();
      return;
    }
    if (r?.aFaire) toast("info", r.aFaire);
    await refresh();
    if (r?.id && r.id !== postId) onOuvrir?.(r.id);
  });
  const publier = () => run("publier", async () => {
    if (modifie) await enregistre();
    await refresh();
    onPublier?.(postId);
  });
  const fermer = () => { if (picker || busy) return; if (modifie && !locked) setQuitter(true); else onClose(); };
  const moveMedia = (i: number, dir: -1 | 1) => { const m = [...f.media], j = i + dir; if (j < 0 || j >= m.length) return; [m[i], m[j]] = [m[j], m[i]]; changer({ media: m }); };
  const valide = ["approved", "scheduled", "paused"].includes(p.status) && !p.blocking.length && !p.horsAngle && !modifie;
  const codes = p.codes ?? [], retires = (p.produits ?? []).filter((x) => p.blocking.some((b) => b.includes(`« ${x.name} »`) || b.includes(`“${x.name}”`)));
  const autres = Object.entries(NET).filter(([k]) => k !== p.network && data.platforms.some((x) => x.id === k));
  return (
    <Modal open onClose={fermer} title={locked ? t("Publication", "Post") : t("Ma publication", "My post")} xl>
      <div className="grid min-w-0 grid-cols-1 gap-5" data-post-editor={p.id}>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge tone={etat.ton}>{t(etat.fr, etat.en)}</Badge>
          <Dot n={p.network} /> {NET[p.network]?.label} · {t(...(FORMATS[p.format] ?? [p.format, p.format]))}{p.pillar && " ·"}
          {p.pillar && <span className="text-muted">{p.pillar}</span>}
        </div>
        {p.blocking.length > 0 && p.blocking.length === (p.aRegarder ?? 0) && !locked && <p className="rounded-2xl bg-paper-2 p-4 text-sm" data-a-regarder>{f.media[0]?.kind === "video" ? t("Regardez la vidéo. Elle vous va ? Validez. Sinon, refaites-la ou choisissez-en une autre.", "Watch the video. Happy with it? Approve it. Otherwise, remake it or choose another one.") : t("Regardez l'image. Elle vous va ? Validez. Sinon, refaites-la ou choisissez-en une autre.", "Look at the image. Happy with it? Approve it. Otherwise, remake it or choose another one.")}</p>}
        {p.blocking.length > (p.aRegarder ?? 0) && !locked && (
          <div className="grid gap-3 rounded-2xl bg-warn-soft p-4 text-sm text-warn" data-a-corriger>
            <div><p className="font-semibold">{t("À corriger avant de publier", "To fix before posting")}</p><ul className="mt-1 list-disc space-y-0.5 pl-5">{p.blocking.map((b) => <li key={b} className="first-letter:uppercase">{b}</li>)}</ul></div>
            {codes.includes("price_changed") && <div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="secondary" loading={busy === "prix_relu"} onClick={() => action("prix_relu", {}, t("C'est noté.", "Noted."))} data-action="prix-relu">{t("J'ai relu, le prix écrit est bon", "I checked, the written price is right")}</Button><span className="text-xs">{t("Sinon, corrigez le prix dans le texte, puis enregistrez.", "Otherwise, fix the price in the text, then save.")}</span></div>}
            {codes.includes("product_removed") && (retires.length ? retires : p.produits ?? []).map((x) => (
              <div key={x.key} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center" data-produit-retire={x.name}>
                <Select aria-label={t(`Remplacer « ${x.name} » par`, `Replace “${x.name}” with`)} value={remplacant[x.key] ?? ""} onChange={(e) => setRemplacant({ ...remplacant, [x.key]: e.target.value })}><option value="">{t(`Remplacer « ${x.name} » par…`, `Replace “${x.name}” with…`)}</option>{(data.subjects ?? []).filter((q) => q.kind === "product").map((q) => <option key={q.key} value={q.key}>{q.name}</option>)}</Select>
                <Button size="sm" variant="secondary" disabled={!remplacant[x.key]} loading={busy === "remplacer_produit"} onClick={() => action("remplacer_produit", { ancien: x.key, par: remplacant[x.key] }, t("Remplacé. Relisez le texte.", "Replaced. Check the text."))}>{t("Remplacer", "Replace")}</Button>
                <Button size="sm" variant="ghost" onClick={() => action("remplacer_produit", { ancien: x.key, par: null }, t("Le produit n'est plus attaché à cette publication.", "The product is no longer attached to this post."))}>{t("Je n'en parle plus", "I no longer mention it")}</Button>
              </div>
            ))}
            {codes.includes("mention_personne") && <div><Button size="sm" variant="secondary" loading={busy === "mention"} onClick={() => action("mention", {}, t("Mention ajoutée au texte.", "Mention added to the text."))} data-action="poser-mention">{t("Ajouter la mention au texte", "Add the mention to the text")}</Button></div>}
          </div>
        )}
        {!locked && <ConvientToujours p={p} bloque={modifie} fini={refresh} />}
        {p.status === "uncertain" && (
          <div className="rounded-2xl bg-bad-soft p-4 text-sm text-bad">
            <p>{p.error}</p>
            <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => action("confirm_uncertain", { published: true })}>{t("Elle est publiée", "It is published")}</Button><Button size="sm" variant="secondary" onClick={() => action("confirm_uncertain", { published: false })}>{t("Elle n'est pas publiée", "It is not published")}</Button></div>
          </div>
        )}
        {p.error && p.status !== "uncertain" && !p.horsAngle && <p className="text-sm text-warn">{p.error}</p>}
        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-start">
        <div className="min-w-0 lg:sticky lg:top-0">
          <PostPreview media={f.media} caption={f.caption} hashtags={f.hashtags} network={f.network} />
        </div>
        <fieldset disabled={locked || !!busy} className="grid min-w-0 content-start gap-5">
        <div>
          <p className="mb-2 text-sm font-medium">{t("Photos ou vidéo", "Photos or video")}</p>
          <div className="flex flex-wrap gap-3">
            {f.media.map((m, i) => (
              <div key={m.id} className="w-24">
                <div className="relative"><AssetThumb a={m} className="size-24 rounded-2xl" />
                {!locked && <button type="button" className="absolute right-1 top-1 grid size-8 place-items-center rounded-full bg-card shadow" onClick={() => changer({ media: f.media.filter((x) => x.id !== m.id) })} aria-label={t(`Retirer ${m.name}`, `Remove ${m.name}`)}><X className="size-4" /></button>}</div>
                {!locked && f.media.length > 1 && <div className="flex justify-between"><button type="button" disabled={!i} className="grid size-9 place-items-center disabled:opacity-25" onClick={() => moveMedia(i, -1)} aria-label={t("Mettre avant", "Move earlier")}><ArrowUp className="size-4 -rotate-90" /></button><button type="button" disabled={i === f.media.length - 1} className="grid size-9 place-items-center disabled:opacity-25" onClick={() => moveMedia(i, 1)} aria-label={t("Mettre après", "Move later")}><ArrowDown className="size-4 -rotate-90" /></button></div>}
              </div>
            ))}
            {!locked && <button type="button" onClick={() => setPicker(true)} className="grid size-24 place-content-center justify-items-center gap-1 rounded-2xl border border-dashed border-line text-sm text-muted hover:border-ink hover:text-ink"><Plus className="size-5" aria-hidden />{t("Ajouter", "Add")}</button>}
          </div>
          <MediaPicker open={picker} onClose={() => setPicker(false)} multiple kinds={["image", "video"]} onPick={(as) => { const x = ajouterMedias(f.media, as, t); changer({ media: x.medias }); if (x.mot) toast("info", x.mot); setPicker(false); }} />
        </div>
        <Field label={t("Texte", "Text")} htmlFor="pe-cap" error={f.caption.length > reseau.captionMax ? t(`Trop long pour ${reseau.label} : ${f.caption.length} signes, ${reseau.captionMax} au plus.`, `Too long for ${reseau.label}: ${f.caption.length} characters, ${reseau.captionMax} at most.`) : null}>
          <Textarea id="pe-cap" rows={6} autoGrow className="min-h-36" value={f.caption} onChange={(e) => changer({ caption: e.target.value })} />
        </Field>
        {!!f.editorial?.blocks?.length&&<section className="grid gap-2" data-edit-editorial-blocks>
          <p className="text-sm font-medium">{t("Texte écrit sur l'image", "Text written on the image")}</p>
          <p className="text-xs text-muted">{t("Si vous le changez, il faudra refaire l'image. L'actuelle reste dans vos fichiers.","If you change it, the image must be remade. The current one stays in your files.")}</p>
          {f.editorial.blocks.map((block,i)=><Field key={i} label={t(`Partie ${i+1}`,`Part ${i+1}`)} htmlFor={`editorial-block-${i}`}><Textarea id={`editorial-block-${i}`} value={block.text} disabled={locked||!!f.editorial?.testimonial} onChange={e=>changer({editorial:{...f.editorial,blocks:f.editorial!.blocks!.map((b,n)=>n===i?{...b,text:e.target.value}:b)}})} /></Field>)}
        </section>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("Jour", "Day")} htmlFor="pe-date"><Input id="pe-date" type="date" value={f.date} onChange={(e) => changer({ date: e.target.value })} /></Field>
          <Field label={t("Heure", "Time")} htmlFor="pe-time" hint={tz !== Intl.DateTimeFormat().resolvedOptions().timeZone ? t(`Heure de ${tz.split("/").pop()?.replace(/_/g, " ")}`, `${tz.split("/").pop()?.replace(/_/g, " ")} time`) : undefined}><Input id="pe-time" type="time" value={f.time} onChange={(e) => changer({ time: e.target.value })} /></Field>
          <Field label={t("Réseau", "Network")} htmlFor="pe-net"><Select id="pe-net" value={f.network} onChange={(e) => { const network = e.target.value; changer({ network, connectionId: data.accounts.find((a) => a.provider === network && a.status === "active")?.id ?? "" }); }}>{Object.entries(NET).map(([k, n]) => <option key={k} value={k}>{n.label}</option>)}</Select></Field>
          <Field label={t("Titre", "Title")} htmlFor="pe-title"><Input id="pe-title" value={f.title} onChange={(e) => changer({ title: e.target.value })} /></Field>
          <Field label={t("Mots-clés", "Keywords")} htmlFor="pe-tags" hint={reseau.hashtags[1] ? t(`${reseau.hashtags[1]} au plus sur ${reseau.label}`, `${reseau.hashtags[1]} at most on ${reseau.label}`) : undefined}><Input id="pe-tags" value={f.hashtags} onChange={(e) => changer({ hashtags: e.target.value })} /></Field>
          <Field label={t("Lien", "Link")} htmlFor="pe-link"><Input id="pe-link" type="url" inputMode="url" value={f.link} onChange={(e) => changer({ link: e.target.value })} placeholder="https://" /></Field>
          {relie && <Field label={t("Compte", "Account")} htmlFor="pe-acct"><Select id="pe-acct" value={f.connectionId} onChange={(e) => changer({ connectionId: e.target.value })}><option value="">{t("Aucun", "None")}</option>{data.accounts.filter((a) => a.provider === f.network).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>}
        </div>
        </fieldset>
        </div>
        {!locked && <details className="rounded-2xl border border-line" data-visuel-ia><summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-medium">{enVideo ? (f.media.length > 0 ? t("Refaire la vidéo", "Remake the video") : t("Créer la vidéo", "Create the video")) : f.media.length > 0 ? t("Refaire l'image avec l'IA", "Remake the image with AI") : t("Créer l'image avec l'IA", "Create the image with AI")}</summary><div className="px-4 pb-4"><PostVisualMaker postId={p.id} video={enVideo} ai={!!data.ai} hasMedia={f.media.length > 0} avant={modifie ? enregistre : undefined} onDone={refresh} /></div></details>}
        <div className="grid gap-3 rounded-2xl bg-paper-2 p-4 text-sm" data-reprendre>
          <p className="font-medium">{t("S'en resservir", "Use it again")}</p>
          <div className="flex flex-wrap items-center gap-2">
            {autres.map(([k, n]) => <button key={k} type="button" disabled={!!busy} onClick={() => action("copier_reseau", { network: k }, t(`Copiée pour ${n.label} : voici la copie.`, `Copied for ${n.label}: here is the copy.`))} data-copier-pour={k} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-card px-4 hover:border-ink disabled:opacity-50"><Dot n={k} />{t(`Copier pour ${n.label}`, `Copy for ${n.label}`)}</button>)}
            <Button size="sm" variant="ghost" className="min-h-11" loading={busy === "duplicate"} icon={<Copy className="size-4" />} onClick={() => action("duplicate", {}, t("Voici la copie.", "Here is the copy."))} data-action="dupliquer">{t("Dupliquer", "Duplicate")}</Button>
            {f.media[0]?.kind === "image" && (
              <Select value="" disabled={!!busy} aria-label={t("Copier dans une autre taille", "Copy in another size")} className="h-11 w-auto" data-action="duplicate-format" onChange={(e) => { const aspect = e.target.value; if (aspect) void action("duplicate_format", { aspect }, t("Voici la copie, dans sa nouvelle taille.", "Here is the copy, in its new size.")); }}>
                <option value="">{t("Autre taille…", "Another size…")}</option>
                <option value="4:5">{t("Portrait", "Portrait")}</option>
                <option value="1:1">{t("Carré", "Square")}</option>
                <option value="9:16">{t("Plein écran, pour une story", "Full screen, for a story")}</option>
                <option value="16:9">{t("Paysage", "Landscape")}</option>
              </Select>
            )}
          </div>
          {(v.variants?.length ?? 0) > 0 && <div className="flex flex-wrap items-center gap-2" data-variants><span className="text-muted">{t("Existe aussi pour", "Also exists for")}</span>{v.variants!.map((x) => <button key={x.id} type="button" disabled={modifie || !onOuvrir} onClick={() => onOuvrir?.(x.id)} className="inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:underline"><Dot n={x.network} />{x.label}</button>)}</div>}
        </div>
        {p.remoteUrl && <a className="text-sm underline" href={p.remoteUrl} target="_blank" rel="noreferrer">{t("Voir sur le réseau", "View on the network")}</a>}
        {v.attempts.length > 0 && (
          <details className="text-sm text-muted">
            <summary className="cursor-pointer">{t("Historique des envois", "Sending history")}</summary>
            {v.attempts.map((a, i) => <p key={i} className="mt-1">{formatInTimeZone(a.started_at, tz, "dd/MM HH:mm")} · {t(...(ENVOI[a.outcome] ?? ENVOI.uncertain))}{a.detail ? ` : ${a.detail}` : ""}</p>)}
          </details>
        )}
        <div className="sticky -bottom-5 z-10 -mx-5 grid gap-3 border-t border-line bg-card px-5 py-3 sm:-bottom-7 sm:-mx-7 sm:px-7">
          {faute && <p role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-sm text-bad">{faute}</p>}
          {quitter ? (
            <div className="flex flex-wrap items-center justify-between gap-2" role="alertdialog" aria-label={t("Modifications non enregistrées", "Unsaved changes")} data-quitter><p className="text-sm font-medium">{t("Vos modifications ne sont pas enregistrées.", "Your changes are not saved.")}</p><div className="flex flex-wrap gap-2"><Button size="sm" variant="ghost" onClick={onClose}>{t("Fermer sans garder", "Close without saving")}</Button><Button size="sm" onClick={() => run("save", async () => { await enregistre(); onChanged(); onClose(); })} loading={busy === "save"}>{t("Enregistrer et fermer", "Save and close")}</Button></div></div>
          ) : locked ? (
            <div className="flex flex-wrap justify-between gap-2">{p.status === "published" && p.parLeClient ? <Button variant="ghost" loading={busy === "annuler_publiee"} onClick={() => action("annuler_publiee", {}, t("Elle revient dans vos publications à publier.", "It is back in your posts to publish."))} data-action="annuler-publiee">{t("Je ne l'ai pas publiée", "I haven't posted it")}</Button> : <span />}<Button onClick={onClose}>{t("Fermer", "Close")}</Button></div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" size="sm" className="min-h-11" icon={<Trash2 className="size-4" />} loading={busy === "retirer"} onClick={() => action("retirer")} data-action="retirer">{t("Supprimer", "Delete")}</Button>
              <span className="flex-1" />
              <Button variant="secondary" disabled={!modifie} loading={busy === "save"} onClick={save} data-action="save-post">{t("Enregistrer", "Save")}</Button>
              {!valide && <Button variant={onPublier && etat.cle === "publier" ? "secondary" : "signal"} loading={busy === "approve"} onClick={() => action("approve", {}, t("Validée : elle est prête.", "Approved: it's ready."))} data-action="approve-post">{t("Valider", "Approve")}</Button>}
              {relie && valide && p.connectionId && (p.status === "scheduled" || p.status === "paused" ? <Button variant="secondary" loading={busy === "unschedule"} onClick={() => action("unschedule")}>{t("Déprogrammer", "Unschedule")}</Button> : <Button variant="secondary" disabled={!data.canPublish} loading={busy === "schedule"} onClick={() => action("schedule")} data-action="schedule-post">{t("Programmer", "Schedule")}</Button>)}
              {valide && <Button variant="signal" icon={<Send className="size-4" />} loading={busy === "publier"} onClick={() => (onPublier ? publier() : setLocal(true))} data-action="publier">{t("Publier", "Post")}</Button>}
            </div>
          )}
        </div>
      </div>
      {local && <PublierSoiMeme postId={postId} onClose={() => setLocal(false)} onChanged={() => void refresh()} onModifier={() => setLocal(false)} />}
    </Modal>
  );
}

// ------------------------------------------------------------------ choix du visuel

/** Visuel d'UNE publication : le client choisit (gratuit / image IA / publication entièrement IA), voit le prix, accepte. */
function PostVisualMaker({ postId, ai, video = false, hasMedia, avant, onDone }: { postId: string; ai: boolean; /** Une publication en vidéo : montage gratuit, ou plans filmés par l'IA. */ video?: boolean; hasMedia: boolean; /** Ce qui vient d'être écrit est gardé avant de créer l'image. */ avant?: () => Promise<void>; onDone: () => Promise<void> }) {
  const { id } = useProject();
  const t = useT();
  const toast = useToast();
  // « Refaire l'image avec l'IA » : c'est ce qui est proposé d'abord, prix dit avant ; une vidéo, elle, se remonte gratuitement.
  const [mode, setMode] = useState<VisualMode>(ai && !video ? "ai_post" : "free");
  const [busy, setBusy] = useState(false);
  const [est, setEst] = useState<{ estimateMicro: number; capMicro?: number; paid: number; notes: string[] } | null>(null);
  const budget = useBudgetPct();
  const url = `/api/projects/${id}/social/v2`;
  // Posé tout de suite : un second clic sur « J'accepte et je lance » ne paie pas une seconde image.
  const verrou = useRef(false);
  const go = async (fn: () => Promise<void>) => {
    if (verrou.current) return;
    verrou.current = true; setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast("bad", (e as Error).message);
    } finally {
      verrou.current = false; setBusy(false);
    }
  };
  const make = () => go(async () => {
    await avant?.();
    if (mode === "free") {
      const r = await api<{ produced: number; notes: string[]; jobId?: string }>(url, { body: { action: "produce", ids: [postId], allowPaid: false, replace: true } });
      if (r.jobId) { toast("ok", t("La vidéo se monte, gratuitement : elle arrive ici dans quelques minutes.", "The video is being edited, for free: it arrives here in a few minutes.")); await onDone(); return; }
      toast(r.produced ? "ok" : "bad", r.produced ? t("Visuel créé gratuitement.", "Visual created for free.") : (r.notes[0] ?? t("Aucun visuel créé.", "No visual created.")));
      await onDone();
      return;
    }
    setEst(await api(url, { body: { action: "estimate", ids: [postId], replace: true, ...visualParams(mode) } }));
  });
  const accept = () => go(async () => {
    if (!est) return;
    // Plafond de la tâche : reprises comprises (seul le coût réel est décompté).
    const cap = Math.ceil((est.capMicro ?? est.estimateMicro) / 10_000) / 100;
    await api(url, { body: { action: "produce", ids: [postId], replace: true, ...visualParams(mode), maxCostEur: cap, approvedEstimateMicro: est.estimateMicro } });
    toast("ok", t("C'est lancé : le visuel arrive dans quelques minutes (suivi en haut de l'onglet).", "Started: the visual arrives in a few minutes (progress at the top of the tab)."));
    setEst(null);
    await onDone();
  });
  return (
    <div className="grid gap-3" data-post-visual>
      {video ? <VideoChoice value={mode === "free" ? "free" : "ai_video"} onChange={(m) => (setMode(m === "free" ? "free" : "ai_post"), setEst(null))} ai={ai} />
        : <VisualChoice value={mode} onChange={(m) => (setMode(m), setEst(null))} ai={ai} name={`visual-mode-${postId}`} />}
      {hasMedia && <p className="text-xs text-muted">{video ? t("La vidéo actuelle est remplacée ; elle reste dans vos fichiers.", "The current video is replaced; it stays in your files.") : t("Le visuel actuel est remplacé ; il reste dans vos fichiers.", "The current visual is replaced; it stays in your files.")}</p>}
      {!est ? (
        <div><Button size="sm" variant="signal" loading={busy} disabled={mode !== "free" && !ai} onClick={make} data-action="post-visual">{mode === "free" ? video ? t("Monter la vidéo (gratuit)", "Edit the video (free)") : t("Créer le visuel (gratuit)", "Create the visual (free)") : t("Voir le prix", "See the price")}</Button></div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>{t(`Coût probable : ${budget.label(est.estimateMicro)} (une reprise éventuelle est décomptée et annoncée).`, `Likely cost: ${budget.label(est.estimateMicro)} (any redo is counted and announced).`)}</span>
          {est.notes.map((n) => <span key={n} className="text-warn">{n}</span>)}
          <Button size="sm" variant="signal" loading={busy} disabled={!est.paid} onClick={accept} data-action="post-visual-accept">{t("J'accepte et je lance", "I accept, start")}</Button>
          <Button size="sm" variant="ghost" onClick={() => setEst(null)}>{t("Annuler", "Cancel")}</Button>
        </div>
      )}
    </div>
  );
}
