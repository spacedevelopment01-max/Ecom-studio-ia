"use client";
/**
 * « Ma communication automatique » (Autopilot V2). Réglages en 5 étapes
 * (objectif, réseaux, fréquence, préférences, validation), état RÉEL de chaque réseau, semaine éditoriale, accord
 * explicite pour le pilote, pause, historique. Aucun chiffre inventé : sans données réelles, « Données
 * indisponibles ».
 */
import { useEffect, useRef, useState } from "react";
import { Bot, CalendarDays, Check, History, Pause, Play, Power, Save, ShieldCheck, Sparkles } from "lucide-react";
import { api, Badge, Button, Card, cx, Input, Select, Spinner, useApi, useToast } from "../ui";
import { useLang, useT } from "../i18n";
import { useBudgetPct } from "../billing-client";
import { useProject } from "./project-context";
import { CommunicationAngleSelector, useAngleAbsent } from "./communication-angle";
import { Rate } from "./contenus-commun";
import { useEnCours } from "./publications-commun";
import { VisualChoice } from "./visual-choice";
import { heuresDuRythme } from "@/lib/social-v2/heures";
import type { VisualMode } from "@/lib/social-v2/visual-mode";

type Goal = "awareness" | "sales" | "community" | "balanced";
type Net = "instagram" | "facebook" | "tiktok" | "youtube" | "pinterest" | "linkedin";
type Kind = "main" | "info" | "demo" | "more" | "engage" | "convert";
type Config = {
  active: boolean; goal: Goal; platforms: Net[]; perDay: number; weekdays: number[]; slots: string[]; timezone: string; tone: string; language: "fr" | "en";
  commercial: 0 | 1 | 2; focus: string[]; formats: Partial<Record<"image" | "carousel" | "video" | "text", number>>; approval: "manual" | "auto"; autoKinds: Kind[]; exclude: string[];
  suspended: Net[]; horizonDays: number; produceDays: number; paidCapEurWeek: number; visual: VisualMode;
};
type NetworkStatus = { platform: Net; label: string; state: string; text: { fr: string; en: string }; account: string | null; missing: string[]; verified: boolean; note: { fr: string; en: string } | null };
type View = {
  settings: { config: Config; autopilot: boolean; consent: { at: number; by: string; text: string } | null; paused: boolean; lastRunAt: number | null; nextRunAt: number | null; lastResult: string | null; saved: boolean };
  networks: NetworkStatus[];
  limits: { plan: string; perDay: number; calendarDays: number; autopublish: boolean } | null;
  consentText: { fr: string; en: string };
  memory: { items: { key: string; uses: number }[]; roles: number; materials: number; hooks: number; refused: number };
  log: { at: number; action: string; detail: string }[];
  week: { day: number; title: string; goal: string; roles: { title: string; kind: Kind }[] }[];
  ai: boolean;
  run?: { skipped?: string; created: number; produced: number; approved: number; scheduled: number; waiting: number; notes: string[] };
};

const GOALS: [Goal, string, string, string, string][] = [
  ["awareness", "Notoriété", "Awareness", "Se faire connaître : présentation, coulisses, conseils.", "Get known: introductions, behind the scenes, tips."],
  ["sales", "Ventes ou devis", "Sales or quotes", "Plus de publications qui mènent à l'achat ou à la demande de devis.", "More posts that lead to a purchase or a quote request."],
  ["community", "Communauté", "Community", "Questions, échanges, réponses : faire parler de vous.", "Questions, conversations, answers: get people talking."],
  ["balanced", "Équilibrée", "Balanced", "Un peu de tout, selon la semaine type.", "A bit of everything, following the standard week."],
];
const NETS: Net[] = ["instagram", "facebook", "tiktok", "youtube", "pinterest", "linkedin"];
const DAYS: [number, string, string][] = [[1, "Lun", "Mon"], [2, "Mar", "Tue"], [3, "Mer", "Wed"], [4, "Jeu", "Thu"], [5, "Ven", "Fri"], [6, "Sam", "Sat"], [0, "Dim", "Sun"]];
const KINDS: [Kind, string, string][] = [["main", "Publication principale", "Main post"], ["info", "Conseil / information", "Tip / information"], ["demo", "Démonstration", "Demonstration"], ["more", "Autre produit ou service", "Other product or service"], ["engage", "Échange avec la communauté", "Community engagement"], ["convert", "Vente / devis", "Sale / quote"]];
const ACTIONS: Record<string, [string, string]> = {
  settings: ["Réglages enregistrés", "Settings saved"], consent: ["Validation automatique allumée (accord donné)", "Autopilot enabled (consent given)"], autopilot_off: ["Validation automatique éteinte", "Autopilot disabled"],
  pause_all: ["Tout mis en pause", "Everything paused"], resume_all: ["Reprise", "Resumed"], produce: ["Visuels préparés (gratuits)", "Visuals prepared (free)"], paid_job: ["Visuels par l'IA lancés (dans le plafond)", "AI visuals started (within the cap)"],
  budget_low: ["Budget IA du mois utilisé : images en attente", "Monthly AI budget used up: images waiting"], to_review: ["Publications à valider signalées", "Posts to approve flagged"], auto_approve: ["Approbation par le pilote", "Autopilot approval"], run: ["Passage du Studio", "Studio run"],
};

/** Ce que le serveur accepte au plus pour une semaine (route « autopilot ») : la case s'arrête là, au lieu d'un refus. */
const PLAFOND_SEMAINE = 50;
/** Des noms séparés par des virgules : ce qui est tapé reste tel quel (espaces et virgules compris), la liste en est tirée. */
const enListe = (x: string) => x.split(/[,;\n]/).map((m) => m.trim()).filter(Boolean);
function ListeDeNoms({ valeur, onChange, ...reste }: { valeur: string[]; onChange: (l: string[]) => void; placeholder: string; "data-liste": string }) {
  const [texte, setTexte] = useState(valeur.join(", "));
  // La liste a changé ailleurs (relue, enregistrée) : le texte la suit ; tant qu'elle dit la même chose, on n'y touche pas.
  useEffect(() => { if (enListe(texte).join("\n") !== valeur.join("\n")) setTexte(valeur.join(", ")); }, [valeur.join("\n")]);
  return <Input {...reste} value={texte} onChange={(e) => { setTexte(e.target.value); onChange(enListe(e.target.value)); }} />;
}
/** Un nombre écrit à la main : la case peut rester vide le temps d'écrire ; ce qui sort des limites y revient en quittant la case. */
function Nombre({ valeur, min, max, onChange, ...reste }: { valeur: number; min: number; max: number; onChange: (n: number) => void; disabled?: boolean; "data-paid-cap"?: boolean }) {
  const [texte, setTexte] = useState(String(valeur)), borne = (x: string) => Math.max(min, Math.min(max, Math.round(Number(x)) || min));
  useEffect(() => { if (texte.trim() && borne(texte) !== valeur) setTexte(String(valeur)); }, [valeur]);
  return <Input {...reste} type="number" min={min} max={max} step={1} value={texte} onChange={(e) => { setTexte(e.target.value); if (e.target.value.trim()) onChange(borne(e.target.value)); }} onBlur={() => { const n = borne(texte); setTexte(String(n)); if (n !== valeur) onChange(n); }} />;
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <Card className="grid gap-3 p-4 sm:p-5" data-autopilot-step={n}>
      <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><span className="grid size-7 place-items-center rounded-full bg-ink text-sm text-paper">{n}</span>{title}</h3>
      {children}
    </Card>
  );
}

export function AutopilotPanel({ onChanged }: { onChanged: () => void }) {
  const { id } = useProject();
  const t = useT();
  const { lang } = useLang();
  const budget = useBudgetPct();
  const toast = useToast();
  const { data, setData, error, reload } = useApi<View>(`/api/projects/${id}/social/v2/autopilot`), sansAngle = useAngleAbsent();
  // Ce qu'il change est posé par-dessus ce qui est enregistré : une relecture, une pause ou un passage ne l'effacent pas.
  const [ecrit, changer, oublier] = useEnCours<Config>(`${id}:rythme`);
  const cfg = data && { ...data.settings.config, ...ecrit };
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState<string | null>(null), verrou = useRef(false);
  const [last, setLast] = useState<View["run"] | null>(null);
  // Semaine type qui suit les choix en cours (fréquence, objectif, niveau commercial), même avant « Enregistrer ».
  const { data: preview } = useApi<{ week: View["week"] }>(cfg ? `/api/projects/${id}/social/v2/autopilot?preview=week&perDay=${cfg.perDay}&goal=${cfg.goal}&commercial=${cfg.commercial}&lang=${lang}` : null);
  if (!data || !cfg) return error ? <Rate message={error} reessayer={reload} /> : <div className="grid place-items-center py-16 text-muted"><Spinner className="size-6" /></div>;
  const set = <K extends keyof Config>(k: K, v: Config[K]) => changer({ [k]: v } as Partial<Config>);
  const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const lim = data.limits;
  // Sans compte relié, rien ne part tout seul : le Studio prépare, le client publie. Rien d'autre ne se promet ici.
  const relie = data.networks.some((n) => ["connected", "auto_available"].includes(n.state));
  const call = async (name: string, body: unknown, ok: string, parti?: Partial<Config>) => {
    if (verrou.current) return false;
    verrou.current = true; setBusy(name);
    try {
      const r = await api<View>(`/api/projects/${id}/social/v2/autopilot`, { body });
      setData(r);
      if (parti) oublier(parti);
      if (r.run) setLast(r.run);
      toast("ok", ok);
      onChanged();
      return true;
    } catch (e) {
      toast("bad", (e as Error).message);
      return false;
    } finally {
      verrou.current = false; setBusy(null);
    }
  };
  const modifie = Object.entries(ecrit).some(([k, v]) => JSON.stringify(v) !== JSON.stringify(data.settings.config[k as keyof Config]));
  // Les heures tapées restent celles qu'il voit ; à compléter, ce sont celles que la tâche de fond prendra (heures.ts).
  const heures = (ecrit.slots?.length ?? 0) >= cfg.perDay ? ecrit.slots!.slice(0, cfg.perDay) : heuresDuRythme(cfg.slots, cfg.perDay);
  const manque = !cfg.platforms.length ? t("Choisissez au moins un réseau.", "Choose at least one network.") : !cfg.weekdays.length ? t("Choisissez au moins un jour.", "Choose at least one day.") : new Set(heures).size < heures.length ? t("Deux publications ont la même heure : changez l'une des deux.", "Two posts have the same time: change one of them.") : null;
  const save = (active?: boolean) => { const parti = { ...ecrit, ...(active !== undefined ? { active } : {}) }; return call("save", { action: "save", config: parti }, t("Réglages enregistrés.", "Settings saved."), parti); };
  const s = data.settings;
  const statusLine = s.paused ? t("En pause : rien n'est préparé.", "Paused: nothing is prepared.") : s.config.active && sansAngle ? t("Allumée, mais rien ne se prépare : il manque votre angle marketing.", "On, but nothing is prepared: your marketing angle is missing.") : !cfg.active ? t("Éteinte. Allumez-la pour recevoir des publications prêtes à relire.", "Off. Turn it on to receive posts ready to review.") : s.autopilot ? t("Active. Le Studio valide pour vous, avec votre accord.", "On. The Studio approves for you, with your consent.") : t("Active. Le Studio prépare, vous relisez et vous publiez.", "On. The Studio prepares, you review and post.");

  return (
    <div className="grid min-w-0 gap-4" data-autopilot>
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-display text-lg font-semibold"><Bot className="size-5" aria-hidden />{t("Ma communication automatique", "My automatic communication")}</p>
          <p className="text-sm text-muted" data-autopilot-status>{statusLine}</p>
          {s.lastRunAt && <p className="text-xs text-muted" data-dernier-passage>{t("Dernier passage", "Last run")}{t(" : ", ": ")}{new Date(s.lastRunAt).toLocaleString(lang === "en" ? "en-GB" : "fr-FR", { dateStyle: "long", timeStyle: "short" })}.{s.lastResult && !sansAngle ? ` ${s.lastResult}` : ""}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {s.paused
            ? <Button size="sm" variant="secondary" icon={<Play className="size-4" />} loading={busy === "resume"} onClick={() => call("resume", { action: "resume_all" }, t("Reprise : chaque publication a été revérifiée.", "Resumed: every post was checked again."))}>{t("Tout reprendre", "Resume all")}</Button>
            : (cfg.active || relie) && <Button size="sm" variant="secondary" icon={<Pause className="size-4" />} loading={busy === "pause"} onClick={() => call("pause", { action: "pause_all" }, t("Tout est en pause.", "Everything is paused."))} data-pause-all>{t("Tout mettre en pause", "Pause everything")}</Button>}
          {cfg.active && <Button size="sm" variant="secondary" icon={<Sparkles className="size-4" />} loading={busy === "run"} disabled={sansAngle || (modifie && !!manque)} onClick={async () => { if (modifie && !(await save())) return; await call("run", { action: "run_now" }, t("Passage terminé.", "Run finished.")); }} data-run-now>{t("Préparer maintenant (gratuit)", "Prepare now (free)")}</Button>}
        </div>
        {last && <p className="basis-full rounded-xl bg-paper-2 p-3 text-sm" data-run-result>{last.skipped ?? [t(`${last.created} préparée${last.created > 1 ? "s" : ""}`, `${last.created} prepared`), t(`${last.waiting} à relire`, `${last.waiting} to review`), ...(last.approved ? [t(`${last.approved} validée${last.approved > 1 ? "s" : ""}`, `${last.approved} approved`)] : []), ...(relie && last.scheduled ? [t(`${last.scheduled} programmée${last.scheduled > 1 ? "s" : ""}`, `${last.scheduled} scheduled`)] : [])].join(", ") + "."}</p>}
      </Card>

      {!lim && <Card className="p-4 text-sm" data-autopilot-demo>{t("Vous pouvez regarder ces réglages. Pour que le Studio prépare vos publications, il faut un abonnement.", "You can look at these settings. For the Studio to prepare your posts, a subscription is needed.")}</Card>}

      {sansAngle && <CommunicationAngleSelector value={undefined} onChange={() => {}} />}

      <Step n={1} title={t("Votre objectif", "Your goal")}>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-2" role="radiogroup">
          {GOALS.map(([g, fr, en, dfr, den]) => (
            <button key={g} type="button" role="radio" aria-checked={cfg.goal === g} data-goal={g} onClick={() => set("goal", g)} className={cx("grid content-start gap-1 rounded-2xl border p-3 text-left", cfg.goal === g ? "border-ink bg-paper-2" : "border-line hover:border-ink")}>
              <span className="font-medium">{t(fr, en)}</span><span className="text-xs text-muted">{t(dfr, den)}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">{t("Changer d'objectif ne supprime rien : les publications déjà prévues restent, les suivantes suivent le nouvel objectif.", "Changing the goal deletes nothing: planned posts stay, the next ones follow the new goal.")}</p>
      </Step>

      <Step n={2} title={t("Vos réseaux", "Your networks")}>
        <div className="grid gap-2" data-networks>
          {data.networks.map((n) => {
            const oui = cfg.platforms.includes(n.platform), arret = cfg.suspended.includes(n.platform);
            return (
              <div key={n.platform} className={cx("flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border px-4 py-2", oui ? "border-ink" : "border-line")} data-network={n.platform} data-state={n.state}>
                <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3 font-medium"><input type="checkbox" className="size-5 accent-[var(--signal)]" checked={oui} onChange={() => set("platforms", toggle(cfg.platforms, n.platform))} />{n.label}{n.account && <span className="truncate text-sm font-normal text-muted">{n.account}</span>}</label>
                {oui && (relie || arret) && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-[var(--signal)]" checked={arret} onChange={() => set("suspended", toggle(cfg.suspended, n.platform))} />{t("En pause", "Paused")}</label>}
              </div>
            );
          })}
        </div>
        <p className="text-xs text-muted">{t("La même publication est adaptée à chaque réseau : elle compte pour une seule dans votre forfait.", "The same post is adapted to each network: it counts as one in your plan.")}</p>
      </Step>

      <Step n={3} title={t("Fréquence", "Frequency")}>
        <div className="flex flex-wrap gap-2" data-perday>
          {[1, 2, 3].map((n) => {
            const over = !!lim && n > lim.perDay;
            return <button key={n} type="button" aria-pressed={cfg.perDay === n} disabled={over || !lim} onClick={() => set("perDay", n)} className={cx("h-10 rounded-xl px-4 text-sm", cfg.perDay === n ? "bg-ink text-paper" : "border border-line", (over || !lim) && "cursor-not-allowed opacity-40")} title={over ? t("Forfait supérieur nécessaire", "Higher plan needed") : undefined}>{n} {t("par jour", "per day")}</button>;
          })}
        </div>
        {lim && <p className="text-xs text-muted">{t(`Votre forfait : jusqu'à ${lim.perDay} publication${lim.perDay > 1 ? "s" : ""} par jour, ${lim.calendarDays} jours à l'avance.`, `Your plan: up to ${lim.perDay} post${lim.perDay > 1 ? "s" : ""} per day, ${lim.calendarDays} days ahead.`)}</p>}
        <div className="flex flex-wrap gap-1.5" data-weekdays>
          {DAYS.map(([d, fr, en]) => <button key={d} type="button" aria-pressed={cfg.weekdays.includes(d)} onClick={() => set("weekdays", toggle(cfg.weekdays, d).sort())} className={cx("h-9 min-w-12 rounded-xl px-2 text-sm", cfg.weekdays.includes(d) ? "bg-ink text-paper" : "border border-line")}>{t(fr, en)}</button>)}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid content-start gap-1 text-sm"><span>{cfg.perDay > 1 ? t("Heures", "Times") : t("Heure", "Time")}</span>
            <div className="flex flex-wrap gap-2" data-heures>{heures.map((h, i) => <Input key={i} type="time" className="w-32" aria-label={t(`Heure ${i + 1}`, `Time ${i + 1}`)} value={h} onChange={(e) => set("slots", heures.map((x, k) => (k === i ? e.target.value || x : x)))} />)}</div>
          </div>
          <label className="grid content-start gap-1 text-sm">{t("Jours préparés à l'avance", "Days prepared ahead")}
            <Nombre min={1} max={lim?.calendarDays ?? 7} valeur={cfg.horizonDays} onChange={(n) => set("horizonDays", n)} />
          </label>
        </div>
      </Step>

      <Step n={4} title={t("Vos préférences", "Your preferences")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid content-start gap-1 text-sm">{t("Le ton", "Tone")}<Input value={cfg.tone} maxLength={200} onChange={(e) => set("tone", e.target.value)} placeholder={t("ex. chaleureux, direct", "e.g. warm, direct")} /><span className="text-xs text-muted">{t("Suivi par ce que l'IA écrit pour vos prochaines publications. Les textes gratuits restent simples.", "Followed by what AI writes for your next posts. Free texts stay plain.")}</span></label>
          <label className="grid content-start gap-1 text-sm">{t("Langue des publications", "Post language")}
            <Select value={cfg.language} onChange={(e) => set("language", e.target.value as "fr" | "en")}><option value="fr">Français</option><option value="en">English</option></Select>
          </label>
          <label className="grid gap-1 text-sm">{t("Niveau commercial", "Sales level")}
            <Select value={cfg.commercial} onChange={(e) => set("commercial", Number(e.target.value) as 0 | 1 | 2)}>
              <option value={0}>{t("Discret (pas de vente directe)", "Low-key (no direct selling)")}</option>
              <option value={1}>{t("Mesuré", "Moderate")}</option>
              <option value={2}>{t("Affirmé", "Assertive")}</option>
            </Select>
          </label>
          <label className="grid gap-1 text-sm">{t("Produits ou services prioritaires", "Priority products or services")}
            <ListeDeNoms valeur={cfg.focus} onChange={(l) => set("focus", l)} placeholder={t("noms séparés par des virgules", "names separated by commas")} data-liste="focus" />
          </label>

        </div>
        <VisualChoice value={cfg.visual} onChange={(v) => set("visual", v)} ai={data.ai} name="visual-mode-autopilot" />
        {cfg.visual !== "free" && (
          <label className="grid max-w-sm gap-1 text-sm">{t("Plafond par semaine pour ces visuels (% de ton budget IA du mois)", "Weekly cap for these visuals (% of your monthly AI budget)").replace("ton budget", "votre budget")}
            {/* Saisi en % du budget IA (jamais d'euros montrés) ; gardé en interne comme un montant. */}
            <Nombre min={0} max={budget.base ? Math.min(100, Math.floor((PLAFOND_SEMAINE * 1e8) / budget.base)) : 100} valeur={budget.base ? Math.round((cfg.paidCapEurWeek * 1e8) / budget.base) : 0} disabled={!budget.base} onChange={(n) => budget.base && set("paidCapEurWeek", Math.min(PLAFOND_SEMAINE, Math.round((n * budget.base) / 1e6) / 100))} data-paid-cap />
            <span className="text-xs text-muted">{cfg.paidCapEurWeek > 0 ? t("Le studio ne dépasse jamais ce plafond ; au-delà, les images attendent leur création par l'IA.", "The studio never goes over this cap; beyond it, images wait for their AI creation.") : t("À 0 %, aucune image n'est créée par l'IA : indiquez un pourcentage pour l'autoriser.", "At 0%, no image is created by AI: enter a percentage to allow it.")}</span>
          </label>
        )}
        <div className="flex flex-wrap gap-2" data-formats>
          {(["image", "carousel", "video", "text"] as const).map((f) => {
            const on = (cfg.formats[f] ?? 0) > 0;
            return <button key={f} type="button" aria-pressed={on} onClick={() => set("formats", { ...cfg.formats, [f]: on ? 0 : 25 })} className={cx("h-9 rounded-xl px-3 text-sm", on ? "bg-ink text-paper" : "border border-line")}>{t({ image: "Image", carousel: "Carrousel", video: "Vidéo", text: "Texte" }[f], { image: "Image", carousel: "Carousel", video: "Video", text: "Text" }[f])}</button>;
          })}
          <span className="self-center text-xs text-muted">{t("Aucun choisi : le Studio alterne. Une vidéo n'est proposée que si vous en avez une.", "None chosen: the Studio alternates. A video is only offered if you have one.")}</span>
        </div>
      </Step>

      {(relie || s.autopilot) && <Step n={5} title={t("Validation", "Approval")}>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
          <button type="button" role="radio" aria-checked={!s.autopilot} data-approval="manual" onClick={() => s.autopilot && call("disable", { action: "disable" }, t("Pilote désactivé : ses approbations reviennent « à valider ».", "Autopilot off: its approvals go back to review."))} className={cx("grid gap-1 rounded-2xl border p-3 text-left", !s.autopilot ? "border-ink bg-paper-2" : "border-line")}>
            <span className="flex items-center gap-1.5 font-medium"><Check className="size-4" />{t("Je valide chaque publication", "I approve each post")}</span>
            <span className="text-xs text-muted">{t("Le studio prépare ; rien ne part sans votre accord.", "The studio prepares; nothing is posted without your approval.")}</span>
          </button>
          <div className={cx("grid gap-2 rounded-2xl border p-3", s.autopilot ? "border-ink bg-paper-2" : "border-line")} data-approval="auto">
            <span className="flex items-center gap-1.5 font-medium"><ShieldCheck className="size-4" />{t("Pilote automatique", "Autopilot")}</span>
            {s.autopilot && s.consent ? (
              <>
                <span className="text-xs text-muted" data-consent>{t("Accord donné le", "Consent given on")} {new Date(s.consent.at).toLocaleString()}.</span>
                <Button size="sm" variant="secondary" icon={<Power className="size-4" />} loading={busy === "disable"} onClick={() => call("disable", { action: "disable" }, t("Pilote désactivé.", "Autopilot disabled."))} data-disable>{t("Désactiver tout de suite", "Turn off now")}</Button>
              </>
            ) : (
              <>
                <p className="text-xs">{t(data.consentText.fr, data.consentText.en)}</p>
                <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} data-consent-check />{t("J'ai lu et j'accepte ce texte.", "I have read and accept this text.")}</label>
                <Button size="sm" disabled={!agree || !lim?.autopublish} loading={busy === "enable"} onClick={async () => { if (!(await save(true))) return; await call("enable", { action: "enable", consent: t(data.consentText.fr, data.consentText.en) }, t("Pilote automatique activé.", "Autopilot enabled.")); }} data-enable>{t("Activer le pilote automatique", "Enable the autopilot")}</Button>
              </>
            )}
          </div>
        </div>
        <div className="grid gap-2">
          <p className="text-sm font-medium">{t("Ce que le pilote peut approuver seul", "What the autopilot may approve alone")}</p>
          <div className="flex flex-wrap gap-1.5">
            {KINDS.map(([k, fr, en]) => <button key={k} type="button" aria-pressed={cfg.autoKinds.includes(k)} onClick={() => set("autoKinds", toggle(cfg.autoKinds, k))} className={cx("h-8 rounded-xl px-2.5 text-xs", cfg.autoKinds.includes(k) ? "bg-ink text-paper" : "border border-line")}>{t(fr, en)}</button>)}
          </div>
          <label className="grid gap-1 text-sm">{t("Mots qui demandent toujours votre validation", "Words that always need your approval")}
            <ListeDeNoms valeur={cfg.exclude} onChange={(l) => set("exclude", l)} placeholder={t("ex. promotion, prix", "e.g. promotion, price")} data-liste="exclude" />
          </label>
        </div>
      </Step>}

      <div className="flex flex-wrap gap-2">
        <Button icon={<Save className="size-4" />} loading={busy === "save"} disabled={!lim || !!manque || (sansAngle && !cfg.active)} onClick={() => save(true)} data-save-activate>{cfg.active ? t("Enregistrer", "Save") : sansAngle ? t("Choisissez d'abord votre angle", "Choose your angle first") : t("Enregistrer et allumer", "Save and turn on")}</Button>
        {s.config.active && <Button variant="secondary" loading={busy === "off"} onClick={() => { const parti = { ...(manque ? {} : ecrit), active: false }; void call("off", { action: "save", config: parti }, t("Communication automatique arrêtée (rien n'est supprimé).", "Automatic communication stopped (nothing deleted)."), parti); }} data-eteindre>{t("Éteindre", "Turn off")}</Button>}
        {manque ? <p role="alert" className="self-center text-sm text-warn" data-manque>{manque}</p> : modifie && lim && <p className="self-center text-sm text-muted" data-pas-enregistre>{t("Vos changements ne sont pas encore enregistrés.", "Your changes are not saved yet.")}</p>}
      </div>

      <Card className="grid gap-3 p-4 sm:p-5" data-week>
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><CalendarDays className="size-5" aria-hidden />{t("Votre semaine type", "Your standard week")}</h3>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-2">
          {(preview?.week ?? data.week).map((d) => (
            <div key={d.day} className={cx("grid gap-1 rounded-2xl border border-line p-3", !cfg.weekdays.includes(d.day) && "opacity-40")}>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t(["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"][d.day], ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.day])}</p>
              <p className="font-medium">{d.title}</p>
              <ol className="list-decimal pl-4 text-xs text-muted">{d.roles.map((r, i) => <li key={i}>{r.title}</li>)}</ol>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted">{t("Rien d'inventé : quand une information manque, la publication le dit au lieu de l'inventer.", "Nothing invented: when information is missing, the post says so instead of making it up.")}</p>
      </Card>

      <Card className="grid gap-2 p-4 sm:p-5" data-history>
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><History className="size-5" aria-hidden />{t("Historique", "History")}</h3>
        {data.log.length === 0 ? <p className="text-sm text-muted">{t("Aucune action pour l'instant.", "No action yet.")}</p> : (
          <ul className="grid gap-1 text-sm">
            {data.log.slice(0, 15).map((l, i) => <li key={i} className="flex flex-wrap gap-2"><span className="tabular-nums text-muted">{new Date(l.at).toLocaleString(lang === "en" ? "en-GB" : "fr-FR", { dateStyle: "medium", timeStyle: "short" })}</span><span>{t(ACTIONS[l.action]?.[0] ?? l.action, ACTIONS[l.action]?.[1] ?? l.action)}{l.action === "run" && l.detail ? `${t(" : ", ": ")}${l.detail}` : ""}</span></li>)}
          </ul>
        )}
      </Card>
    </div>
  );
}
