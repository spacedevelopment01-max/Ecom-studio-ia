"use client";
import { FX_SOURCE, PRICE_CATALOG_DATE, PRICE_SOURCES, priceLabel, type Price } from "@/lib/ai/price-catalogue";
import type { ServiceStats } from "@/lib/syna-agent/performance";
import { EntrepriseAdmin, EntrepriseRappel } from "./admin-entreprise";
import { ThemeRightsAdmin } from "./admin-theme-rights";
import { MusicLibraryAdmin } from "./admin-music";
import { PACKS, PACKS_FOR_SALE, PLAN_IDS, PLANS } from "@/lib/plans";
import { etatDeTache } from "@/lib/suivi-taches";
import { useId, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Activity, ArrowLeft, CheckCircle2, Copy, KeyRound, Link2, Mail, RefreshCw, XCircle } from "lucide-react";
import { api, Attente, Badge, Button, Card, cx, formatDate, Input, ListeGardee, Logo, Modal, Select, ThemeToggle, useApi, useQuestion, useToast } from "./ui";
import { copier } from "./studio/publications-commun";
import { formatEur } from "./billing-client";
import { LangSwitch, useLang, useT } from "./i18n";
import { intlLocale, type Lang } from "@/lib/i18n";
import dynamic from "next/dynamic";
// Onglets lourds de l'administration : chargés à leur ouverture.
const SubscriptionsAdmin = dynamic(() => import("./admin-plans").then((m) => m.SubscriptionsAdmin), { ssr: false });
const CallsAdmin = dynamic(() => import("./admin-plans").then((m) => m.CallsAdmin), { ssr: false });
const AccountingView = dynamic(() => import("./admin-accounting").then((m) => m.AccountingView), { ssr: false });
const JugesAdmin = dynamic(() => import("./admin-juges").then((m) => m.JugesAdmin), { ssr: false });
const ContratsAdmin = dynamic(() => import("./admin-contrats").then((m) => m.ContratsAdmin), { ssr: false });
const ReglagesSinaAdmin = dynamic(() => import("./admin-reglages-sina").then((m) => m.ReglagesSinaAdmin), { ssr: false });
const FonctionsAdmin = dynamic(() => import("./admin-fonctions").then((m) => m.FonctionsAdmin), { ssr: false });
const WaitlistAdmin = dynamic(() => import("./admin-waitlist").then((m) => m.WaitlistAdmin), { ssr: false });
import { TextRoutingPanel, type TextRoutingData } from "./admin-text-routing";
import type { MediaRoutingData } from "./admin-media-routing";
const MediaRoutingPanel = dynamic(() => import("./admin-media-routing").then((m) => m.MediaRoutingPanel), { ssr: false });
import type { MediaUsageData } from "./admin-media-usages";
import { AlibabaSettings, type AlibabaData } from "./admin-alibaba";
const MediaUsagesPanel = dynamic(() => import("./admin-media-usages").then((m) => m.MediaUsagesPanel), { ssr: false });

type LigneMemoire = { travail: string; appels: number; entree: number; reprise: number; ecrite: number; partReprise: number | null; partEcrite: number | null; gagneMicro: number; differes: number; differesRates?: number; strictes?: number; reprisesForme?: number };
type LigneTravail = { tool: string; travail: string; travaux: number; payeMicro: number; gardeMicro: number; jeteMicro: number; attenteMicro: number; capMicro: number; studioMicro?: number; borneStudioMicro?: number; alerte?: boolean };
type Overview = {
  siteBudget?: { cap: number | null; alerte: number; projects: { id: string; name: string | null; spent: number }[] };
  sinaConversation: ReturnType<typeof import("@/lib/syna-agent/diagnostic").sinaConversationStatus>;
  appUrl: string;
  providers: { id: string; name: string; role: string; keyHelp: string; docs: string; keyMasked: string; configured: boolean; disabled: boolean }[];
  tasks: { id: string; label: string; kind: string; route: { provider: string; model: string; effort?: string }; defaultRoute: { provider: string; model: string }; price: unknown }[];
  prices: Record<string, Price | null>;
  usdToEur: number;
  pricing: { custom?: string[]; checkedAt: number | null; reviewDays: number; missing: { task: string; label: string; key: string }[] };
  markup: number;
  textRouting: TextRoutingData;
  mediaRouting: MediaRoutingData;
  mediaUsages: MediaUsageData;
  alibaba: AlibabaData;
  vertexProject?: string;
  oauth: { key: string; label: string; configured: boolean; secretConfigured: boolean; clientIdMasked: string; redirectUri: string; needs: string; docs: string }[];
  stripe: { secretMasked: string; webhookConfigured: boolean; verifiedAt: string | null; live: boolean; webhookUrl: string };
  smtp: { configured: boolean; hostMasked: string; port: string; userMasked: string; passwordConfigured: boolean; fromMasked: string };
  users: { id: string; email: string; name: string; role: string; created_at: number; subscription: string; stores: number; projects: number; availableEur: number; usedPct: number }[];
  usage: { provider: string; model: string; unit: string; calls: number; inp: number; out: number; q: number; costEur: number; billedEur: number; est: number }[];
  /** Mise en mémoire chez le fournisseur (30 j) : part reprise par travail, d'après les reçus. */
  memoire?: { lignes: LigneMemoire[]; total: LigneMemoire; differe: boolean; etapes?: { etape: string; reflexions: number; plein: number; lu: number; ecrit: number; sortie: number; parReflexionMicro: number }[] };
  /** Coût par travail accepté (30 j) : payé, gardé par le client, jeté (refait), en attente de sa validation. */
  travaux?: { lignes: LigneTravail[] };
  services?: ServiceStats[];
  revenue: { kind: string; cents: number; n: number }[];
  errors: { id: string; scope: string; message: string; user_id: string | null; project_id: string | null; created_at: number }[];
  failedJobs: { id: string; type: string; label: string | null; error: string; attempts: number; updated_at: number }[];
  queue: { status: string; n: number }[];
  worker: { lastBeat: number; info: Record<string, unknown>; alive: boolean } | null;
};

const SECTIONS = [
  ["bord", "Tableau de bord", "Dashboard"],
  ["clients", "Clients", "Customers"],
  ["attente", "Liste d'attente", "Waitlist"],
  ["abonnements", "Abonnements", "Subscriptions"],
  ["themes", "Thèmes et forfaits", "Themes and plans"],
  ["rdv", "Rendez-vous", "Appointments"],
  ["compta", "Comptabilité", "Accounting"],
  ["fonctions", "Fonctions", "Features"],
  ["sina", "Réglages de SINA", "SINA's settings"],
  ["entreprise", "Votre entreprise", "Your business"],
  ["ia", "Fournisseurs IA", "AI providers"],
  ["routes", "Modèles et tarifs", "Models and pricing"],
  ["medias", "Images & Vidéos", "Images & videos"],
  ["musiques", "Musiques", "Music"],
  ["connexions", "Connexions", "Connections"],
  ["paiements", "Paiements", "Payments"],
  ["emails", "E-mails", "Emails"],
  ["conso", "Consommation", "Usage"],
  ["juges", "Juges des images", "Image judges"],
  ["sante", "Erreurs et tâches", "Errors and tasks"],
] as const;

const euro = (lang: Lang, n: number) => n.toLocaleString(intlLocale(lang), { style: "currency", currency: "EUR", maximumFractionDigits: 4 });
const num = (lang: Lang, n: number | null | undefined) => n?.toLocaleString(intlLocale(lang));
const pctTxt = (lang: Lang, n: number) => (lang === "en" ? `${n}%` : `${n} %`);

export function AdminConsole() {
  const t = useT();
  const toast = useToast();
  const { data, error, reload } = useApi<Overview>("/api/admin/overview");
  const requested = useSearchParams()?.get("onglet");
  const tab = SECTIONS.find(([id]) => id === requested)?.[0] ?? "bord";
  // Un lien direct ou un rechargement retrouve le même écran, sans relancer la page à chaque clic.
  function setTab(id: (typeof SECTIONS)[number][0]) {
    if (tab === id) return;
    const url = new URL(window.location.href);
    if (id === "bord") url.searchParams.delete("onglet");
    else url.searchParams.set("onglet", id);
    window.history.replaceState(null, "", url);
  }
  const { data: dash, error: dashErreur, reload: reloadDash } = useApi<Dashboard>("/api/admin/dashboard");
  // Vrai si c'est gardé, une fois l'écran relu : un choix ne se remontre pas à l'ancienne valeur, et une saisie refusée n'est pas effacée.
  const post: PostFn = async (b, msg = t("Enregistré.", "Saved.")) => {
    try {
      await api("/api/admin/settings", { body: b });
      toast("ok", msg);
      await reload();
      return true;
    } catch (e) {
      toast("bad", (e as Error).message);
      return false;
    }
  };
  const set: SetFn = (pairs, msg) => post({ set: pairs }, msg);
  const toutRelire = () => Promise.all([reload(), reloadDash()]);
  // « Voir les tarifs » : ouvre l'onglet ET amène la carte des tarifs à l'écran (elle est sous le tableau de routage,
  // hors de vue : l'onglet seul donnait l'impression que le bouton ne faisait rien).
  const openPrices = () => {
    setTab("routes");
    const go = (n = 0) => {
      const el = document.getElementById("tarifs-fournisseurs");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        (el.querySelector("input, button") as HTMLElement | null)?.focus({ preventScroll: true });
      } else if (n < 20) requestAnimationFrame(() => go(n + 1));
    };
    requestAnimationFrame(() => go());
  };
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/studio" aria-label={t("Retour au Studio", "Back to Studio")} className="inline-flex items-center gap-2 text-sm">
            <ArrowLeft className="size-4" /> <Logo compact />
            <span className="hidden font-medium sm:inline">{t("Administration", "Admin")}</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" icon={<RefreshCw className="size-4" />} onClick={() => void toutRelire()} aria-label={t("Actualiser", "Refresh")}><span className="hidden sm:inline">{t("Actualiser", "Refresh")}</span></Button>
            <LangSwitch />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <nav aria-label={t("Administration", "Admin")} className="pb-5">
          <label className="grid gap-1.5 md:hidden">
            <span className="text-sm font-medium">{t("Menu d’administration", "Admin menu")}</span>
            <Select className="cursor-pointer text-base" value={tab} onChange={(e) => {
              const section = SECTIONS.find(([id]) => id === e.currentTarget.value);
              if (section) setTab(section[0]);
            }}>
              {SECTIONS.map(([id, fr, en]) => <option key={id} value={id}>{t(fr, en)}</option>)}
            </Select>
          </label>
          <div className="hidden flex-wrap gap-x-1.5 gap-y-2 md:flex">
            {SECTIONS.map(([id, fr, en]) => (
              <button
                key={id}
                type="button"
                aria-current={tab === id ? "page" : undefined}
                onClick={() => setTab(id)}
                className={cx("min-h-10 rounded-full border px-2.5 py-2 text-sm transition-colors",
                  tab === id ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")}
              >
                {t(fr, en)}
              </button>
            ))}
          </div>
        </nav>
        {!data ? <Attente error={error} reload={toutRelire} /> : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
            {(tab === "bord" || tab === "ia") && data.sinaConversation && (
              <SinaDiagnostic data={data} onSwitch={sinaOpenAIAgents => post({ sinaOpenAIAgents })} onPlafond={plafondDeCreation => post({ plafondDeCreation })} dashboard={tab === "bord"} onProviders={() => setTab("ia")} onPrices={openPrices} />
            )}
            <PricingAlert data={data} post={post} onOpen={openPrices} />
            {tab === "ia" && <AiProviders data={data} set={set} refreshOverview={reload} />}
            {tab === "routes" && <Routes data={data} post={post} />}
            {tab === "medias" && <MediaUsagesPanel data={data.mediaUsages} post={post} />}
            {tab === "medias" && <MediaRoutingPanel data={data.mediaRouting} post={post} />}
            {tab === "musiques" && <MusicLibraryAdmin />}
            {tab === "connexions" && <OAuthApps data={data} set={set} />}
            {tab === "paiements" && <Payments data={data} set={set} />}
            {tab === "emails" && <SmtpSettings data={data} set={set} />}
            {tab === "bord" && <EntrepriseRappel ouvrir={() => setTab("entreprise")} />}
            {tab === "bord" && (dash ? <DashboardView d={dash} onClients={() => setTab("clients")} /> : <Attente error={dashErreur} reload={toutRelire} />)}
            {tab === "clients" && (dash ? <Clients d={dash} reload={toutRelire} /> : <Attente error={dashErreur} reload={toutRelire} />)}
            {tab === "attente" && <WaitlistAdmin />}
            {tab === "fonctions" && <FonctionsAdmin />}
            {tab === "sina" && <ReglagesSinaAdmin />}
            {tab === "entreprise" && <EntrepriseAdmin />}
            {tab === "juges" && <JugesAdmin />}
            {tab === "compta" && <AccountingView />}
            {tab === "abonnements" && <ContratsAdmin />}
            {tab === "abonnements" && <SubscriptionsAdmin />}
            {tab === "themes" && <ThemeRightsAdmin />}
            {tab === "rdv" && <CallsAdmin />}
            {tab === "conso" && <Usage data={data} post={post} />}
            {tab === "sante" && <Health data={data} reload={reload} />}
          </div>
        )}
      </div>
    </div>
  );
}

type SetFn = (pairs: { key: string; value: string | null }[], msg?: string) => Promise<boolean>;
type PostFn = (b: Record<string, unknown>, msg?: string) => Promise<boolean>;

function SecretRow({ label, masked, onSave, onRemove, removeNote, placeholder, type = "password", disabled, onEditing }: { /** Une valeur enregistrée par erreur se retire seule, sans toucher aux autres. */ onRemove?: () => Promise<boolean>; /** Ce qui s'arrête sans elle, dit avant. */ removeNote?: string; onEditing?: (dirty: boolean) => void; disabled?: boolean; label: string; masked: string; onSave: (v: string) => Promise<boolean>; placeholder?: string; type?: "password" | "text" }) {
  const demander = useQuestion();
  const t = useT();
  const [v, setV] = useState(""), [busy, setBusy] = useState(false);
  const fid = useId();
  // Une valeur refusée (adresse mal écrite, connexion coupée) reste dans la case.
  const envoyer = async () => { setBusy(true); if (await onSave(v.trim())) { setV(""); onEditing?.(false); } setBusy(false); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!disabled && !busy && v.trim()) void envoyer(); }} className="grid min-w-0 gap-1.5">
      <div className="flex items-start justify-between gap-3">
        <label htmlFor={fid} className="min-w-0 break-words text-xs font-medium text-ink-2">{label} {masked && <span className="font-mono text-muted">{t("· actuelle : ", "· current: ")}{masked}</span>}</label>
        {masked && onRemove && <button type="button" data-reglage-retirer disabled={disabled || busy} aria-label={t(`Retirer : ${label}`, `Remove: ${label}`)} className="-my-2 shrink-0 px-1 py-2 text-xs underline underline-offset-4 disabled:opacity-50"
          onClick={async () => { if (!(await demander({ titre: t("Retirer cette valeur ?", "Remove this value?"), texte: <><p>{label}</p>{removeNote && <p>{removeNote}</p>}</>, bouton: t("Retirer", "Remove"), danger: true }))) return; setBusy(true); await onRemove(); setBusy(false); }}>{t("Retirer", "Remove")}</button>}
      </div>
      <div className="flex flex-wrap gap-2 sm:flex-nowrap">
        <Input id={fid} className="basis-full sm:basis-auto" disabled={disabled} type={type} autoComplete="off" value={v} onChange={(e) => { setV(e.target.value); onEditing?.(!!e.target.value.trim()); }} placeholder={placeholder ?? (masked ? t("Remplacer…", "Replace…") : t("Coller la valeur", "Paste the value"))} />
        <Button type="submit" variant="secondary" loading={busy} disabled={disabled || busy || !v.trim()}>{t("Enregistrer", "Save")}</Button>
      </div>
    </form>
  );
}

/** Le plafond fixe d'une création, en euros : vide, la limite est le budget du forfait. */
function PlafondDeCreation({ actuel, enregistrer }: { actuel: number | null; enregistrer: (euros: number | null) => Promise<unknown> }) {
  const t = useT(), [v, setV] = useState(actuel === null ? "" : String(actuel / 1e6)), [busy, setBusy] = useState(false);
  const euros = Number(v.replace(",", ".")), juste = !!v.trim() && Number.isFinite(euros) && euros >= 1 && euros <= 500;
  const envoyer = async (x: number | null) => { setBusy(true); try { if (await enregistrer(x) && x === null) setV(""); } finally { setBusy(false); } };
  return <div className="flex flex-wrap items-end gap-2">
    <label className="grid gap-1 text-xs">{t("Plafond fixe, en euros (facultatif)", "Fixed cap, in euros (optional)")}<Input className="w-40" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} placeholder={t("aucun", "none")} /></label>
    <Button size="sm" variant="secondary" loading={busy} disabled={!juste} onClick={() => void envoyer(euros)}>{t("Enregistrer", "Save")}</Button>
    {actuel !== null && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void envoyer(null)}>{t("Retirer le plafond", "Remove the cap")}</Button>}
    {!!v.trim() && !juste && <p role="status" className="w-full text-xs text-warn">{t("Un nombre entre 1 et 500 euros.", "A number between 1 and 500 euros.")}</p>}
  </div>;
}

export function SinaDiagnostic({ data, dashboard, onProviders, onPrices, onSwitch, onPlafond }: {
  onPlafond: (euros: number | null) => Promise<unknown>;
  onSwitch: (agents: boolean) => Promise<unknown>;
  data: Overview; dashboard: boolean; onProviders: () => void; onPrices: () => void;
}) {
  const t = useT();
  const s = data.sinaConversation;
  const budget = data.siteBudget;
  const { lang } = useLang();
  const money = (micro: number) => new Intl.NumberFormat(intlLocale(lang), { style: "currency", currency: "EUR" }).format(micro / 1e6);
  const [changing, setChanging] = useState(false);
  const providerName = s.agents ? "OpenAI" : "Anthropic";
  const issues: string[] = [];
  if (!s.enabled) issues.push(t("SINA est éteinte sur ce Studio.", "SINA is off on this Studio."));
  if (s.access === "missing") issues.push(t(`Réglez l’accès à ${providerName}.`, `${providerName} access has not been configured.`));
  if (s.access === "disabled") issues.push(t(`${providerName} est désactivé.`, `${providerName} is disabled.`));
  if (s.access === "unsupported" || !s.knownLimits) issues.push(t("Vérifiez que le modèle de conversation est pris en charge et activé.", "Check whether the conversation model is supported and enabled."));
  if (!s.validPrice) issues.push(t("Le tarif de ce modèle manque ou n'est pas correct.", "This model's price is missing or isn't correct."));
  if (!s.pricesFresh) issues.push(t("Les tarifs doivent être vérifiés.", "Pricing must be verified."));
  // Sans OpenAI, SINA parle mais ne crée presque rien : le dire ici, pas seulement au client devant un bouton qui échoue.
  const openai = data.providers.find((p) => p.id === "openai"), sansOpenAI = !s.agents && !!openai && (!openai.configured || openai.disabled);
  if (sansOpenAI) issues.push(openai!.configured ? t("OpenAI est désactivé : SINA ne peut créer ni logo, ni planche, ni angles, ni site, ni image de publication.", "OpenAI is disabled: SINA can't create any logo, board, angle, website or post image.") : t("La clé OpenAI manque : sans elle, SINA ne peut créer ni logo, ni planche, ni angles, ni site, ni image de publication.", "The OpenAI key is missing: without it, SINA can't create any logo, board, angle, website or post image."));
  if (!data.worker?.alive) issues.push(t("Aucun signe d’activité du service de traitement depuis une minute.", "No worker heartbeat in the last minute."));
  if (dashboard && !issues.length) return null;
  return (
    <section data-sina-diagnostic className="min-w-0 rounded-2xl border border-line bg-paper p-4 text-sm">
      <h2 className="font-semibold">{t("Conversation SINA", "SINA conversation")} · <span className="break-all font-mono text-xs">{s.provider} / {s.model}</span></h2>
      {!dashboard && budget && <div className="my-3 space-y-2 rounded-xl border border-line p-3" data-site-budget>
        <h3 className="font-medium">{t("Ce que coûte une création, de la fiche au site", "What a creation costs, from the details to the website")}</h3>
        <p>{budget.cap === null
          ? t("Chaque création est limitée par le budget d'IA du forfait du client. Vous pouvez poser en plus un plafond fixe : SINA s'arrêterait avant de le dépasser, même au milieu d'un site.", "Each creation is limited by the AI budget of the client's plan. You can add a fixed cap: SINA would stop before exceeding it, even in the middle of a website.")
          : t(`Plafond fixe de ${money(budget.cap)} par création, réservations comprises. Au-delà, SINA s'arrête et le client doit écrire à l'assistance.`, `Fixed cap of ${money(budget.cap)} per creation, including reservations. Beyond it, SINA stops and the client has to contact support.`)}</p>
        <PlafondDeCreation actuel={budget.cap} enregistrer={onPlafond} />
        <p className="text-xs text-ink-2">{t("Les dix dernières créations en cours. Les publications, les vidéos et le blog se demandent séparément.", "Ten most recent works in progress. Posts, videos and blog articles are separate requests.")}</p>
        {budget.projects.map((p) => { const haut = budget.cap !== null && p.spent >= budget.cap * budget.alerte; return <div key={p.id} className="flex flex-wrap justify-between gap-2">
          <span className="break-all">{p.name || t("Fiche en cours", "Details in progress")}</span>
          <strong className={haut ? "text-warn" : ""}>{money(p.spent)}{budget.cap !== null && ` / ${money(budget.cap)}`}{haut && t(" · Proche du plafond", " · Close to the cap")}</strong>
        </div>; })}
        {["openai","anthropic","kling","byteplus"].map((id) => {
          const provider = data.providers.find((p) => p.id === id);
          if (!provider) return null;
          return <div key={id} className="flex flex-wrap justify-between gap-2 text-xs"><span>{provider.name}</span>
            <span>{provider.disabled ? t("Désactivé", "Disabled") : provider.configured ? t("Accès renseigné", "Access configured") : t("Accès manquant", "Missing access")}</span></div>;
        })}
      </div>}
      {!dashboard && <div className="my-3 space-y-2">
        <p>{s.agents ? t("OpenAI mène la conversation. Le Studio vérifie et fait les actions.", "OpenAI runs the conversation. The Studio checks and performs the actions.") : s.cerveau === "natif" ? t("Conversation libre : SINA a de vrais outils et garde sa réflexion d'un message à l'autre. Anthropic conserve les échanges de ce modèle 30 jours.", "Free conversation: SINA has real tools and keeps her reasoning from one message to the next. Anthropic keeps this model's exchanges for 30 days.") : t("Le Studio pilote la conversation avec Claude.", "The Studio manages the conversation with Claude.")}</p>
        <p className="text-xs text-ink-2">{t("OpenAI traite la conversation et les images aux États-Unis. Après chaque décision, le Studio demande qu'elles soient effacées, et garde lui-même la mémoire du projet. Vous payez selon l'utilisation. Droits à donner à la clé OpenAI", "OpenAI processes the conversation and images in the United States. After each decision, the Studio asks for them to be deleted, and keeps the project's memory itself. You pay by use. Permissions to give the OpenAI key")} · api.agents.read, api.agents.write, api.responses.write.</p>
        <Button size="sm" variant="secondary" disabled={changing} onClick={async () => {
          setChanging(true);
          try { await onSwitch(!s.agents); } finally { setChanging(false); }
        }}>{s.agents ? t("Utiliser Claude", "Use Claude") : t("Utiliser OpenAI Agents avec Astra 6.3", "Use OpenAI Agents with Astra 6.3")}</Button>
      </div>}
      {issues.length ? <ul className="mt-2 list-disc pl-5 text-warn">{issues.map(issue => <li key={issue}>{issue}</li>)}</ul>
        : <p className="mt-2">{t("Les réglages locaux sont en place.", "Local settings are in place.")}</p>}
      <p className="mt-2 text-xs text-ink-2">{t("Ce contrôle gratuit vérifie les réglages. Seul un essai réel confirme que SINA répond.", "This free check covers settings. A live test is still needed to confirm that SINA replies.")}</p>
      <div className="flex flex-wrap gap-2">
        {dashboard && (s.access === "missing" || s.access === "disabled" || sansOpenAI) && <Button size="sm" variant="secondary" className="mt-3" onClick={onProviders}>{t("Fournisseurs IA", "AI providers")}</Button>}
        {(!s.validPrice || !s.pricesFresh) && <Button size="sm" variant="secondary" className="mt-3" onClick={onPrices}>{t("Modèles et tarifs", "Models and pricing")}</Button>}
      </div>
    </section>
  );
}

function AiProviders({ data, set, refreshOverview }: { data: Overview; set: SetFn; refreshOverview: () => void }) {
  const demander = useQuestion();
  const t = useT();
  const [pending, setPending] = useState<Record<string, "save" | "test" | undefined>>({});
  const [result, setResult] = useState<Record<string, { ok: boolean; message: string } | undefined>>({});
  const [batch, setBatch] = useState(false);
  const [editing, setEditing] = useState<Record<string, boolean>>({});
  const active = data.providers.filter(p => p.configured && !p.disabled);
  const checked = active.filter(p => result[p.id]);
  const accepted = checked.filter(p => result[p.id]?.ok).length;
  const unsaved = Object.values(editing).some(Boolean);
  const clear = (id: string) => setResult(x => ({ ...x, [id]: undefined }));
  // Un verdict ne vaut que pour la clé testée. Sérialiser les actions sur une même carte.
  const saveSettings = async (id: string, ...args: Parameters<SetFn>) => {
    setPending(x => ({ ...x, [id]: "save" }));
    clear(id);
    try {
      return await set(...args);
    } finally {
      setPending(x => ({ ...x, [id]: undefined }));
    }
  };
  const save = (id: string, field: "apiKey" | "disabled", value: string | null, msg?: string) =>
    saveSettings(id, [{ key: `provider.${id}.${field}`, value }], msg);
  const test = async (p: string) => {
    setPending(x => ({ ...x, [p]: "test" }));
    clear(p);
    try {
      const r = await api<{ ok: boolean; message: string }>("/api/admin/test", { body: { provider: p } });
      setResult((x) => ({ ...x, [p]: r }));
      if (p === "alibaba") refreshOverview();
    } catch {
      const message = t("Le Studio n’a pas pu terminer le test. Vérifiez votre connexion et votre session.", "The check could not finish. Check your connection and session.");
      setResult(x => ({ ...x, [p]: { ok: false, message } }));
    } finally {
      setPending(x => ({ ...x, [p]: undefined }));
    }
  };
  const testAll = async () => {
    setBatch(true);
    setResult({});
    try {
      for (const p of active) await test(p.id);
    } finally {
      setBatch(false);
    }
  };
  return (
    <>
      <Card className="grid gap-3 p-5 text-sm">
        <p className="text-ink-2">{t("Les clés sont chiffrées sur le serveur. Seules les clés enregistrées et actives sont testées. Aucune image, vidéo ou réponse IA n’est générée.", "Keys are encrypted on the server. Only saved, enabled keys are checked. No images, videos or AI replies are generated.")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" icon={<Activity className="size-4" />} loading={batch} disabled={batch || !active.length || unsaved || Object.values(pending).some(Boolean)} onClick={testAll}>
            {batch ? t("Vérification en cours", "Checking keys") : t("Vérifier toutes les clés", "Check all keys")}
          </Button>
          <span aria-live="polite" className="text-xs text-ink-2">{unsaved
            ? t("Enregistrez ou effacez la saisie en cours avant de tester.", "Save or clear unsaved input before testing.")
            : t(`Clés actives · ${active.length} sur ${data.providers.length} fournisseurs`, `${active.length} active keys across ${data.providers.length} providers`)}
            {checked.length > 0 && t(` · Accès confirmés · ${accepted} · À vérifier · ${checked.length - accepted}`, ` · ${accepted} confirmed · ${checked.length - accepted} to review`)}
          </span>
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        {data.providers.map((p) => {
          const verdict = result[p.id];
          const busy = batch || !!pending[p.id];
          return (
            <Card key={p.id} className="grid min-w-0 content-start gap-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 basis-44">
                  <p className="font-display text-lg font-semibold">{p.name}</p>
                  <p className="text-xs text-muted">{p.role}</p>
                </div>
                {p.configured ? (p.disabled ? <Badge tone="warn" className="shrink-0 whitespace-nowrap">{t("Désactivé", "Disabled")}</Badge> : <Badge tone="ok" dot className="shrink-0 whitespace-nowrap">{t("Clé enregistrée", "Key saved")}</Badge>) : <Badge className="shrink-0 whitespace-nowrap">{t("Aucune clé", "No key")}</Badge>}
              </div>
              <SecretRow label={p.keyHelp} masked={p.keyMasked} disabled={busy} onEditing={dirty => {
                setEditing(x => ({ ...x, [p.id]: dirty }));
                if (dirty) clear(p.id);
              }} onSave={(v) => save(p.id, "apiKey", v, t("Clé enregistrée (chiffrée).", "Key saved (encrypted)."))} />
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" icon={<Activity className="size-4" />} disabled={!p.configured || p.disabled || busy || editing[p.id] || (p.id === "vertex" && editing.project)} loading={pending[p.id] === "test"} onClick={() => test(p.id)}>
                  {p.id === "byteplus" ? t("Vérifier l’accès Seedance", "Check Seedance access")
                    : p.id === "openai" && data.sinaConversation?.agents ? t("Vérifier Astra et Agents", "Check Astra and Agents")
                    : p.id === "kling" ? t("Vérifier l’accès Kling", "Check Kling access")
                    : t("Tester réellement", "Run a live test")}
                </Button>
                {p.configured && <Button size="sm" variant="ghost" disabled={busy} onClick={() => save(p.id, "disabled", p.disabled ? null : "1")}>{p.disabled ? t("Réactiver", "Re-enable") : t("Désactiver", "Disable")}</Button>}
                {p.configured && <Button size="sm" variant="ghost" disabled={busy} onClick={async () => (await demander({ titre: t("Supprimer cette clé ?", "Delete this key?"), bouton: t("Supprimer", "Delete"), danger: true })) && save(p.id, "apiKey", null, t("Clé supprimée.", "Key deleted."))}>{t("Supprimer", "Delete")}</Button>}
                <a href={p.docs} target="_blank" rel="noreferrer" className="text-xs underline">{t("Documentation", "Documentation")}</a>
              </div>
              {p.id === "alibaba" && data.alibaba && (
                <fieldset disabled={busy} className="min-w-0">
                  <AlibabaSettings data={data.alibaba} set={(...args) => saveSettings(p.id, ...args)} />
                </fieldset>
              )}
              {p.id === "vertex" && (
                <>
                  <SecretRow label={t("Projet Google Cloud pour un jeton d’accès", "Google Cloud project for access tokens")}
                    type="text" disabled={busy} masked={data.vertexProject || ""}
                    placeholder={t("Vide en mode Express", "Leave blank in Express mode")}
                    onEditing={dirty => { setEditing(x => ({ ...x, project: dirty })); if (dirty) clear(p.id); }}
                    onSave={value => saveSettings(p.id, [{ key: "provider.vertex.project", value }])} />
                  {data.vertexProject && <Button size="sm" variant="ghost" disabled={busy} onClick={() => saveSettings(p.id, [{ key: "provider.vertex.project", value: null }])}>{t("Revenir au mode Express", "Switch to Express mode")}</Button>}
                </>
              )}
              {p.id === "kling" && !verdict && <p className="text-xs text-muted">{t("Il faut une clé Kling 4.0. Le test regarde le compte sans créer de vidéo.", "A Kling 4.0 key is needed. The test looks at the account without creating a video.")}</p>}
              {p.id === "byteplus" && !verdict && <p className="text-xs text-muted">{t("Enregistrez la clé, puis vérifiez la connexion. Le test ne crée aucune vidéo.", "Save the key, then check access. The test does not create a video.")}</p>}
              {p.configured && !p.disabled && verdict && (
                <p role="status" className={cx("flex gap-2 rounded-xl p-2.5 text-xs", verdict.ok ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad")}>
                  {verdict.ok ? <CheckCircle2 className="size-4 shrink-0" /> : <XCircle className="size-4 shrink-0" />} {verdict.message}
                </p>
              )}
            </Card>
          );
        })}
      </div>
      <Card className="grid gap-3 p-5">
        <p className="font-display text-lg font-semibold">{t("Adresse publique du studio", "Studio public URL")}</p>
        <p className="text-sm text-ink-2">{t("Utilisée pour les retours de connexion, les médias publiés (Instagram, TikTok, Pinterest récupèrent les fichiers par URL) et l'installation du thème Shopify. Doit être en HTTPS et accessible depuis Internet. Actuelle : ", "Used for OAuth callbacks, published media (Instagram, TikTok and Pinterest fetch files by URL) and Shopify theme installation. Must use HTTPS and be reachable from the internet. Current: ")}<span className="font-mono">{data.appUrl}</span></p>
        <UrlRow key={data.appUrl} initial={data.appUrl} onSave={(v) => set([{ key: "app.url", value: v }], t("Adresse enregistrée.", "URL saved."))} />
      </Card>
    </>
  );
}

function UrlRow({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const t = useT();
  const [v, setV] = useState(initial);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(v.trim().replace(/\/$/, "")); }} className="flex gap-2">
      <Input value={v} onChange={(e) => setV(e.target.value)} placeholder={t("https://studio.exemple.fr", "https://studio.example.com")} aria-label={t("Adresse publique", "Public URL")} />
      <Button type="submit" variant="secondary">{t("Enregistrer", "Save")}</Button>
    </form>
  );
}

/** Rentabilité : tarif manquant, parmi tous les modèles dont le Studio se sert (génération refusée), et tarifs à revérifier. */
function PricingAlert({ data, post, onOpen }: { data: Overview; post: PostFn; onOpen: () => void }) {
  const t = useT();
  const { checkedAt, reviewDays, missing } = data.pricing;
  const age = checkedAt ? Math.floor((Date.now() - checkedAt) / 86400_000) : null;
  const stale = data.sinaConversation ? !data.sinaConversation.pricesFresh : !checkedAt || Date.now() - checkedAt > reviewDays * 86400_000;
  if (!missing.length && !stale) return null;
  return (
    <div className="grid gap-3">
      {missing.length > 0 && (
        <div className="rounded-2xl border border-bad/30 bg-bad-soft p-4 text-sm text-bad">
          <p className="font-semibold">{t("Tarif manquant : ces générations sont refusées pour protéger votre marge.", "Missing price: these generations are blocked to protect your margin.")}</p>
          <ul className="mt-1.5 list-disc pl-5">{missing.map((m) => <li key={m.task}>{m.label} · <span className="font-mono text-xs">{m.key}</span></li>)}</ul>
          <Button size="sm" variant="secondary" className="mt-3" onClick={onOpen}>{t("Renseigner les tarifs", "Enter prices")}</Button>
        </div>
      )}
      {stale && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warn/30 bg-warn-soft p-4 text-sm text-warn">
          <p>
            <span className="font-semibold">{age === null ? t("Les tarifs des services d'IA n'ont jamais été confirmés.", "The prices of the AI services were never confirmed.") : t(`Tarifs vérifiés il y a ${age} jour${age > 1 ? "s" : ""}.`, `Prices checked ${age} day${age === 1 ? "" : "s"} ago.`)}</span>{" "}
            {t(`Les générations payantes sont suspendues tant que les tarifs ne sont pas confirmés : un tarif périmé sous-estimerait la dépense réelle. Comparez avec les pages officielles (OpenAI, Google, Anthropic, fal.ai) et le taux USD → EUR, tous les ${reviewDays} jours.`, `Paid generations are paused until prices are confirmed: an outdated price would underestimate the actual spend. Compare with the official pricing pages (OpenAI, Google, Anthropic, fal.ai) and the USD → EUR rate every ${reviewDays} days.`)}
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={onOpen}>{t("Voir les tarifs", "View prices")}</Button>
            <Button size="sm" onClick={() => post({ pricesChecked: true }, t("Tarifs marqués comme vérifiés.", "Prices marked as checked."))}>{t("J'ai vérifié les tarifs", "I've checked the prices")}</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Routes({ data, post }: { data: Overview; post: PostFn }) {
  const demander = useQuestion(), toast = useToast();
  const t = useT();
  const [edit, setEdit] = useState<Record<string, { provider: string; model: string; effort?: string }>>({});
  const { lang } = useLang();
  const [priceFilter, setPriceFilter] = useState("");
  const priceRows = Object.entries(data.prices).filter(([key]) => key.toLowerCase().includes(priceFilter.trim().toLowerCase()));
  const [priceKey, setPriceKey] = useState("");
  const [priceJson, setPriceJson] = useState("");
  const [fx, setFx] = useState(String(data.usdToEur));
  const [markup, setMarkup] = useState(String(data.markup));
  const effortsOf = (provider: string, model: string) => data.textRouting.models.find((m) => m.provider === provider && m.model === model)?.effort.values ?? [];
  return (
    <>
      <TextRoutingPanel data={data.textRouting} post={post} />
      <Card className="overflow-x-auto p-5">
        <p className="font-display text-lg font-semibold">{t("Quel modèle pour quelle tâche", "Which model for which task")}</p>
        <p className="mb-4 text-sm text-ink-2">{t("Chaque tâche utilise le service et le modèle indiqués. Le nom du modèle doit être écrit exactement comme chez le service.", "Each task uses the service and model shown. The model name must be written exactly as the service writes it.")}</p>
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs text-muted"><tr><th className="py-2">{t("Tâche", "Task")}</th><th>{t("Fournisseur", "Provider")}</th><th>{t("Modèle", "Model")}</th><th>{t("Effort", "Effort")}</th><th>{t("Tarif", "Price")}</th><th /></tr></thead>
          <tbody className="divide-y divide-line">
            {data.tasks.map((k) => {
              const r = edit[k.id] ?? k.route;
              return (
                <tr key={k.id}>
                  <td className="py-2 pr-2">{k.label}<span className="block text-[11px] text-muted">{k.kind}</span></td>
                  <td className="pr-2"><Select value={r.provider} onChange={(e) => setEdit((x) => ({ ...x, [k.id]: { ...r, provider: e.target.value, effort: undefined } }))} aria-label={t("Fournisseur", "Provider")}>{data.providers.filter((p) => k.kind !== "llm" || ["anthropic", "openai", "google"].includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.id}</option>)}</Select></td>
                  <td className="pr-2"><Input value={r.model} onChange={(e) => setEdit((x) => ({ ...x, [k.id]: { ...r, model: e.target.value } }))} aria-label={t("Modèle", "Model")} className="font-mono text-xs" /></td>
                  <td className="pr-2">{k.kind === "llm" && effortsOf(r.provider, r.model).length ? <Select value={effortsOf(r.provider, r.model).includes(r.effort ?? "") ? r.effort : ""} onChange={(e) => setEdit((x) => ({ ...x, [k.id]: { ...r, effort: e.target.value || undefined } }))} aria-label={t("Effort", "Effort")}><option value="">{t("défaut", "default")}</option>{effortsOf(r.provider, r.model).map((x) => <option key={x}>{x}</option>)}</Select> : <span className="text-muted">—</span>}</td>
                  <td className="pr-2 text-xs">{k.price ? <Badge tone="ok">{t("défini", "set")}</Badge> : <Badge tone="warn">{t("manquant", "missing")}</Badge>}</td>
                  <td>{edit[k.id] && <Button size="sm" onClick={async () => { if (await post({ route: { task: k.id, ...edit[k.id] } }, t("Choix enregistré.", "Choice saved."))) setEdit(({ [k.id]: _, ...n }) => n); }}>OK</Button>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <Card id="tarifs-fournisseurs" className="grid scroll-mt-24 gap-4 p-5">
        <p className="font-display text-lg font-semibold">{t("Tarifs des fournisseurs (USD)", "Provider prices (USD)")}</p>
        <div className="grid gap-1 text-sm text-ink-2">
          <p>{t("Coûts internes en dollars, hors remises et contrats particuliers. Sélectionnez une ligne pour modifier son tarif.", "Internal USD costs before discounts and custom agreements. Select a row to edit its price.")}</p>
          <p>{t("Catalogue du ", "Catalogue dated ")}{new Date(PRICE_CATALOG_DATE).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { timeZone: "UTC" })} · 1 $ = {data.usdToEur.toLocaleString(lang, { maximumFractionDigits: 8 })}&nbsp;€ · <a href={FX_SOURCE} target="_blank" rel="noopener noreferrer" className="underline">{t("Référence BCE", "ECB reference")}</a></p>
          <p>{t("Seedance se compte à la longueur de la vidéo reçue. Les prix à la seconde sont des estimations pour les réglages du Studio. Pour Kling, vérifiez le prix de l'unité dans votre forfait.", "Seedance is counted by the length of the video received. Per-second prices are estimates for the Studio's settings. For Kling, check the unit price in your plan.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input type="search" value={priceFilter} onChange={(e) => setPriceFilter(e.target.value)} placeholder={t("Fournisseur ou modèle", "Provider or model")} aria-label={t("Rechercher un tarif", "Search pricing")} className="min-w-0 flex-1" />
          <span className="text-xs text-muted" role="status">{priceRows.length} / {Object.keys(data.prices).length}</span>
        </div>
        <div className="grid max-h-96 min-w-0 gap-1 overflow-y-auto text-xs">
          {priceRows.map(([k, v]) => {
            const provider = k.split(":")[0];
            const url = Object.hasOwn(PRICE_SOURCES, provider) ? PRICE_SOURCES[provider as keyof typeof PRICE_SOURCES] : null;
            return (
              <div key={k} className={cx("flex min-w-0 items-center gap-2 rounded-lg px-2 py-1 hover:bg-paper-2", priceKey === k && "bg-paper-2")}>
                <button type="button" className="grid min-w-0 flex-1 gap-1 py-1 text-left" aria-pressed={priceKey === k} onClick={() => { setPriceKey(k); setPriceJson(v ? JSON.stringify(v) : ""); }}>
                  <span className="break-all font-mono">{k}{data.pricing.custom?.includes(k) && t(" · personnalisé", " · custom")}</span>
                  <span className="text-ink-2">{v ? priceLabel(v, lang) : t("Tarif à confirmer, modèle verrouillé", "Price unconfirmed, model locked")}</span>
                </button>
                {url && <a className="shrink-0 underline" href={url} target="_blank" rel="noopener noreferrer" aria-label={t("Tarifs de ", "Pricing for ") + provider}>Source ↗</a>}
              </div>
            );
          })}
          {!priceRows.length && <p className="py-2 text-muted">{t("Aucun tarif trouvé.", "No matching prices.")}</p>}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); try { post({ price: { key: priceKey, value: JSON.parse(priceJson) } }, t("Tarif enregistré.", "Price saved.")); } catch { toast("bad", t("Ce texte n'est pas bien écrit (format JSON)", "This text isn't written correctly (JSON format)")); } }} className="grid gap-2 sm:grid-cols-[1fr_1.5fr_auto]">
          <Input value={priceKey} onChange={(e) => setPriceKey(e.target.value)} placeholder={t("service:modèle", "service:model")} aria-label={t("Clé du tarif", "Price key")} className="font-mono text-xs" />
          <Input value={priceJson} onChange={(e) => setPriceJson(e.target.value)} placeholder='{"unit":"tokens","inputPerM":3,"outputPerM":15}' aria-label={t("Tarif JSON", "Price JSON")} className="font-mono text-xs" />
          <Button type="submit" variant="secondary">{t("Enregistrer", "Save")}</Button>
        </form>
        {data.pricing.custom?.includes(priceKey) && <Button variant="ghost" size="sm" onClick={async () => {
          if (!(await demander({ titre: t("Rétablir le tarif du catalogue ?", "Restore the catalogue price?"), texte: t(`Le tarif personnalisé de ${priceKey} est supprimé.`, `The custom price for ${priceKey} is removed.`), bouton: t("Rétablir", "Restore"), danger: true }))) return;
          if (await post({ price: { key: priceKey, value: null } }, t("Tarif personnalisé supprimé.", "Custom price removed."))) { setPriceKey(""); setPriceJson(""); }
        }}>{t("Rétablir le tarif du catalogue", "Restore catalogue price")}</Button>}
        <div className="grid gap-3 sm:grid-cols-2">
          <form onSubmit={(e) => { e.preventDefault(); post({ usdToEur: Number(fx.replace(",", ".")) }, t("Taux enregistré.", "Rate saved.")); }} className="flex items-end gap-2">
            <label className="grid flex-1 gap-1 text-xs font-medium text-ink-2">{t("Taux USD → EUR", "USD → EUR rate")}<Input value={fx} onChange={(e) => setFx(e.target.value)} inputMode="decimal" /></label>
            <Button type="submit" variant="secondary">OK</Button>
          </form>
          <form onSubmit={(e) => { e.preventDefault(); post({ markup: Number(markup.replace(",", ".")) }, t("Coefficient enregistré.", "Multiplier saved.")); }} className="flex items-end gap-2">
            <label className="grid flex-1 gap-1 text-xs font-medium text-ink-2">{t("Coefficient appliqué au coût (débit de l'enveloppe, 1 au minimum)", "Multiplier applied to cost (charged to the allowance, minimum 1)")}<Input value={markup} onChange={(e) => setMarkup(e.target.value)} inputMode="decimal" /></label>
            <Button type="submit" variant="secondary">OK</Button>
          </form>
        </div>
      </Card>
    </>
  );
}

function CopyLine({ value }: { value: string }) {
  const t = useT();
  const toast = useToast();
  return (
    <button onClick={async () => { if (await copier(value)) toast("ok", t("Copié.", "Copied.")); else toast("bad", t("La copie n'a pas marché : sélectionnez le texte et copiez-le.", "Copying didn't work: select the text and copy it.")); }} className="flex w-full items-center justify-between gap-2 rounded-xl bg-paper-2 px-3 py-2 text-left font-mono text-[11px]">
      <span className="truncate">{value}</span><Copy className="size-3.5 shrink-0" />
    </button>
  );
}

function OAuthApps({ data, set }: { data: Overview; set: SetFn }) {
  const t = useT();
  const coupe = (nom: string) => t(`Plus personne ne pourra relier ${nom} tant qu'une autre n'est pas enregistrée.`, `Nobody will be able to connect ${nom} until another one is saved.`);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {data.oauth.map((o) => (
        <Card key={o.key} className="grid gap-3 p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="font-display text-lg font-semibold">{o.label}</p>
            {o.configured ? <Badge tone="ok" dot>{t("Configuré", "Configured")}</Badge> : <Badge tone="warn" dot>{t("À configurer", "To configure")}</Badge>}
          </div>
          <p className="text-xs text-muted">{o.needs}</p>
          <div className="grid gap-1"><span className="text-xs font-medium text-ink-2">{t("Adresse de retour à coller chez la plateforme", "Redirect URI to register with the provider")}</span><CopyLine value={o.redirectUri} /></div>
          <SecretRow label={t("Identifiant de l'application (Client ID, App ID ou Client key)", "Application ID (Client ID, App ID or Client key)")} masked={o.clientIdMasked} onSave={(v) => set([{ key: `oauth.${o.key}.clientId`, value: v }])} onRemove={() => set([{ key: `oauth.${o.key}.clientId`, value: null }], t("Identifiant retiré.", "Application ID removed."))} removeNote={coupe(o.label)} />
          <SecretRow label={t("Code secret de l'application (Client secret)", "Application secret (Client secret)")} masked={o.secretConfigured ? "••••" : ""} onSave={(v) => set([{ key: `oauth.${o.key}.clientSecret`, value: v }], t("Secret enregistré (chiffré).", "Secret saved (encrypted)."))} onRemove={() => set([{ key: `oauth.${o.key}.clientSecret`, value: null }], t("Code secret retiré.", "Secret removed."))} removeNote={coupe(o.label)} />
          <a href={o.docs} target="_blank" rel="noreferrer" className="text-xs underline">{t("Documentation officielle", "Official documentation")}</a>
        </Card>
      ))}
    </div>
  );
}

/** Offre en vigueur, générée depuis src/lib/plans.ts (forfaits et packs) : ne peut plus diverger des prix affichés aux clients. */
function OfferSummary() {
  const t = useT();
  const { lang } = useLang();
  const eur = (n: number) => formatEur(n, lang);
  return (
    <div className="grid gap-2 rounded-2xl bg-paper-2 p-4 text-sm text-ink-2">
      <p>
        <strong className="text-ink">{t("Forfaits (TTC, une boutique ou un site par abonnement) : ", "Plans (incl. tax, one store or website per subscription): ")}</strong>
        {PLAN_IDS.map((id) => t(`${PLANS[id].name.fr} ${eur(PLANS[id].price.month)}/mois ou ${eur(PLANS[id].price.year)}/an`, `${PLANS[id].name.en} ${eur(PLANS[id].price.month)}/month or ${eur(PLANS[id].price.year)}/year`)).join(" · ")}
      </p>
      {PACKS_FOR_SALE.length > 0 && <p>
        <strong className="text-ink">{t("Packs (TTC, achat ponctuel, n'expirent pas) : ", "Packs (incl. tax, one-off purchase, never expire): ")}</strong>
        {PACKS_FOR_SALE.map((id) => `${PACKS[id].name[lang]} ${eur(PACKS[id].price)}`).join(" · ")}
        {PLAN_IDS.some((id) => PLANS[id].packDiscount > 0) && <>{" — "}{PLAN_IDS.filter((id) => PLANS[id].packDiscount > 0).map((id) => t(`-${Math.round(PLANS[id].packDiscount * 100)} % avec ${PLANS[id].name.fr}`, `${Math.round(PLANS[id].packDiscount * 100)}% off with ${PLANS[id].name.en}`)).join(", ")}</>}
      </p>}
    </div>
  );
}

function Payments({ data, set }: { data: Overview; set: SetFn }) {
  const t = useT();
  const arret = t("Vos clients ne pourront plus payer tant qu'une autre n'est pas enregistrée.", "Your customers won't be able to pay until another one is saved.");
  const s = data.stripe;
  return (
    <Card className="grid grid-cols-1 gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-display text-lg font-semibold">Stripe</p>
        {s.live ? <Badge tone="ok" dot>{t("Actif et vérifié", "Active and verified")}</Badge> : <Badge tone="warn" dot>{t("Non actif", "Inactive")}</Badge>}
      </div>
      <p className="text-sm text-ink-2">{t(<>Les paiements ne sont annoncés comme actifs aux clients qu'une fois la clé secrète et le code de signature enregistrés <strong>et</strong> un premier message signé reçu de Stripe (preuve que la chaîne fonctionne).</>, <>Payments are shown to customers as active only once the secret key and the webhook secret are saved <strong>and</strong> a first signed event has been received from Stripe (proof that the whole chain works).</>)}</p>
      <OfferSummary />
      <div className="grid grid-cols-1 gap-1"><span className="text-xs font-medium text-ink-2 [overflow-wrap:anywhere]">{t("Adresse à coller dans Stripe, rubrique « Webhooks » (événements : checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.expired, customer.subscription.updated, customer.subscription.deleted, invoice.paid, invoice.payment_failed, charge.refunded)", "Webhook URL (events: checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.expired, customer.subscription.updated, customer.subscription.deleted, invoice.paid, invoice.payment_failed, charge.refunded)")}</span><CopyLine value={s.webhookUrl} /></div>
      <SecretRow label={t("Clé secrète (sk_live_… ou sk_test_…)", "Secret key (sk_live_… or sk_test_…)")} masked={s.secretMasked} onSave={(v) => set([{ key: "stripe.secretKey", value: v }], t("Clé Stripe enregistrée (chiffrée).", "Stripe key saved (encrypted)."))} onRemove={() => set([{ key: "stripe.secretKey", value: null }], t("Clé Stripe retirée.", "Stripe key removed."))} removeNote={arret} />
      <SecretRow label={t("Code de signature de Stripe (whsec_…)", "Webhook signing secret (whsec_…)")} masked={s.webhookConfigured ? "••••" : ""} onSave={(v) => set([{ key: "stripe.webhookSecret", value: v }], t("Secret enregistré.", "Secret saved."))} onRemove={() => set([{ key: "stripe.webhookSecret", value: null }], t("Code de signature retiré.", "Webhook secret removed."))} removeNote={arret} />
      <p className="text-xs text-muted">{s.verifiedAt ? t(`Dernier message signé reçu de Stripe : ${formatDate(Number(s.verifiedAt))}`, `Last verified signed event: ${formatDate(Number(s.verifiedAt))}`) : t("Aucun message de Stripe vérifié pour l'instant. Envoyez-en un de test depuis le tableau de bord Stripe.", "No Stripe event verified yet. Send a test event from the Stripe dashboard.")}</p>
    </Card>
  );
}

/** Envoi des e-mails : mot de passe oublié. Valeurs chiffrées, affichées masquées uniquement. */
function SmtpSettings({ data, set }: { data: Overview; set: SetFn }) {
  const demander = useQuestion();
  const t = useT();
  const toast = useToast();
  const m = data.smtp;
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const test = async () => {
    setTesting(true);
    try {
      setResult(await api<{ ok: boolean; message: string }>("/api/admin/mail-test", { body: {} }));
    } catch (e) {
      toast("bad", (e as Error).message);
    }
    setTesting(false);
  };
  const save = (key: string, msg?: string) => (v: string) => set([{ key, value: v }], msg ?? t("Enregistré (chiffré).", "Saved (encrypted)."));
  const retirer = (key: string) => () => set([{ key, value: null }], t("Réglage retiré.", "Setting removed."));
  return (
    <Card className="grid gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-display text-lg font-semibold">{t("Envoi d'e-mails (SMTP)", "Sending emails (SMTP)")}</p>
        {m.configured ? <Badge tone="ok" dot>{t("Configuré", "Configured")}</Badge> : <Badge tone="warn" dot>{t("À configurer", "To configure")}</Badge>}
      </div>
      <p className="text-sm text-ink-2">{t("Sert à confirmer chaque inscription, à envoyer les liens « Mot de passe oublié », les demandes reçues par les sites et les avis de la liste d'attente. Tant que ce n'est pas configuré, personne ne peut créer de compte par e-mail, et la page « Mot de passe oublié » invite à vous écrire (page Contact) ; vous pouvez alors donner un lien depuis l'onglet Clients. Utilisez les réglages d'envoi (SMTP) de votre fournisseur d'e-mails (OVH, Brevo, Gmail avec mot de passe d'application…). Les valeurs sont chiffrées et ne sont jamais réaffichées en clair.", "Used to confirm each sign-up, to send “Forgot password” links, requests received by sites and waitlist notices. Until it's configured, nobody can create an account by email, and the “Forgot password” page asks people to write to you (Contact page); you can then give a link from the Customers tab. Use your email provider's SMTP settings (OVH, Brevo, Gmail with an app password…). Values are encrypted and never shown again in clear text.")}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <SecretRow type="text" label={t("Serveur d'envoi (ex. smtp.exemple.fr)", "SMTP server (e.g. smtp.example.com)")} masked={m.hostMasked} onRemove={retirer("smtp.host")} onSave={save("smtp.host")} />
        <SecretRow type="text" label={t("Port (587 ou 465)", "Port (587 or 465)")} masked={m.port} onRemove={retirer("smtp.port")} onSave={save("smtp.port", t("Port enregistré.", "Port saved."))} placeholder="587" />
        <SecretRow type="text" label={t("Identifiant", "Username")} masked={m.userMasked} onRemove={retirer("smtp.user")} onSave={save("smtp.user")} />
        <SecretRow label={t("Mot de passe d'envoi", "SMTP password")} masked={m.passwordConfigured ? "••••" : ""} onRemove={retirer("smtp.password")} onSave={save("smtp.password")} />
        <SecretRow type="text" label={t("Adresse d'expédition (ex. Studio <studio@exemple.fr>)", "Sender address (e.g. Studio <studio@example.com>)")} masked={m.fromMasked} onRemove={retirer("smtp.from")} onSave={save("smtp.from")} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" icon={<Mail className="size-4" />} disabled={!m.configured} loading={testing} onClick={test}>{t("Envoyer un e-mail de test (à votre adresse)", "Send a test email (to your address)")}</Button>
        {/* Dès qu'une case est remplie : des réglages commencés puis abandonnés s'effacent aussi. */}
        {(m.hostMasked || m.port || m.userMasked || m.passwordConfigured || m.fromMasked) && <Button size="sm" variant="ghost" onClick={async () => (await demander({ titre: t("Effacer tous les réglages d'envoi ?", "Clear all SMTP settings?"), texte: t("Plus aucun e-mail ne partira du Studio.", "No email will leave the Studio."), bouton: t("Tout effacer", "Clear all"), danger: true })) && set(["smtp.host", "smtp.port", "smtp.user", "smtp.password", "smtp.from"].map((key) => ({ key, value: null })), t("Réglages d'envoi effacés.", "SMTP settings cleared."))}>{t("Tout effacer", "Clear all")}</Button>}
      </div>
      {result && (
        <p className={cx("flex gap-2 rounded-xl p-2.5 text-xs", result.ok ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad")}>
          {result.ok ? <CheckCircle2 className="size-4 shrink-0" /> : <XCircle className="size-4 shrink-0" />} <span className="min-w-0 break-words">{result.message}</span>
        </p>
      )}
    </Card>
  );
}

type ClientRow = { id: string; email: string; name: string; role: string; createdAt: number; subscription: string; stores: number; plan: string | null; /** Abonnements par projet : ils se règlent dans l'onglet Abonnements. */ parProjet: boolean; monthlyEur: number; projects: number; lastActive: number | null; jobs30: number; aiCost30Eur: number; usedPct: number; availableEur: number; paidEur: number; segment: "abonne" | "offert" | "essai" | "sans" | "impaye" | "resilie" };
type Dashboard = {
  accounts: { total: number; new7: number; new30: number; active30: number };
  plans: Record<ClientRow["segment"], number>;
  conversionPct: number;
  mrrEur: number;
  storesBilled: number;
  usage: { subscribers: number; using: number; notUsing: number; avgUsedPct: number; nearLimit: number };
  money30: { paidEur: number; payments: number; subscriptionEur: number; subscriptionCount: number; topupEur: number; topupCount: number; revenueHtEur: number; aiCostEur: number; stripeFeesEur: number; marginEur: number };
  months: { label: string; subscriptionEur: number; topupEur: number; payments: number }[];
  lastPayments: { id: string; email: string; kind: string; amountEur: number; status: string; at: number }[];
  atRisk: { email: string; lastActive: number | null }[];
  nearLimit: { email: string; usedPct: number }[];
  clients: ClientRow[];
};

const SEGMENTS: { id: ClientRow["segment"]; label: string; labelEn: string; short: string; shortEn: string; tone: "ok" | "info" | "neutral" | "warn" | "bad" }[] = [
  { id: "abonne", label: "Abonnés payants", labelEn: "Paying subscribers", short: "Abonné", shortEn: "Subscriber", tone: "ok" },
  { id: "offert", label: "Abonnements offerts", labelEn: "Complimentary subscriptions", short: "Offert", shortEn: "Complimentary", tone: "info" },
  { id: "essai", label: "En essai", labelEn: "On trial", short: "Essai", shortEn: "Trial", tone: "neutral" },
  { id: "sans", label: "Sans abonnement", labelEn: "No subscription", short: "Sans abonnement", shortEn: "No subscription", tone: "neutral" },
  { id: "impaye", label: "Paiement en échec", labelEn: "Payment failed", short: "Impayé", shortEn: "Unpaid", tone: "warn" },
  { id: "resilie", label: "Résiliés", labelEn: "Canceled", short: "Résilié", shortEn: "Canceled", tone: "bad" },
];
const segLabel = (s: ClientRow["segment"]) => SEGMENTS.find((x) => x.id === s)!;
const money2 = (lang: Lang, n: number) => n.toLocaleString(intlLocale(lang), { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
const agoTxt = (lang: Lang, t: number | null) => {
  if (!t) return lang === "en" ? "never" : "jamais";
  const d = Math.floor((Date.now() - t) / 86400_000);
  if (lang === "en") return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} d ago`;
  return d <= 0 ? "aujourd'hui" : d === 1 ? "hier" : `il y a ${d} j`;
};

function Tile({ label, value, hint, accent }: { label: string; value: string; hint?: string; accent?: boolean }) {
  return (
    <Card className={cx("p-4 sm:p-5", accent && "border-signal/40")}>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold tabular-nums sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  );
}

function DashboardView({ d, onClients }: { d: Dashboard; onClients: () => void }) {
  const t = useT();
  const { lang } = useLang();
  const eur2 = (n: number) => money2(lang, n);
  const ago = (x: number | null) => agoTxt(lang, x);
  const m = d.money30;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Tile accent label={t("Abonnés payants", "Paying subscribers")} value={num(lang, d.plans.abonne) ?? "0"} hint={t(`${d.storesBilled} boutique${d.storesBilled > 1 ? "s" : ""} facturée${d.storesBilled > 1 ? "s" : ""}`, `${d.storesBilled} store${d.storesBilled > 1 ? "s" : ""} billed`)} />
        <Tile accent label={t("Revenu mensuel récurrent", "Monthly recurring revenue")} value={eur2(d.mrrEur)} hint={t("TTC, abonnements payants en cours", "Incl. tax, current paid subscriptions")} />
        <Tile label={t("Comptes inscrits", "Registered accounts")} value={num(lang, d.accounts.total) ?? "0"} hint={t(`+${d.accounts.new7} en 7 j · +${d.accounts.new30} en 30 j`, `+${d.accounts.new7} in 7 d · +${d.accounts.new30} in 30 d`)} />
        <Tile label={t("Conversion en abonnés", "Conversion to subscribers")} value={pctTxt(lang, Math.round(d.conversionPct))} hint={t("abonnés payants / comptes inscrits", "paying subscribers / registered accounts")} />
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-display text-lg font-semibold">{t("Répartition des comptes", "Account breakdown")}</p>
          <Button size="sm" variant="secondary" onClick={onClients}>{t("Voir les clients", "View customers")}</Button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {SEGMENTS.filter((s) => s.id !== "essai" || d.plans.essai > 0).map((s) => (
            <div key={s.id} className="min-w-0 rounded-2xl border border-line p-3">
              <Badge tone={s.tone}>{t(s.label, s.labelEn)}</Badge>
              <p className="mt-2 font-display text-2xl font-semibold tabular-nums">{d.plans[s.id]}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <p className="font-display text-lg font-semibold">{t("Utilisation du forfait", "Plan usage")}</p>
          <p className="text-xs text-muted">{t("Abonnés payants et offerts, sur les 30 derniers jours.", "Paying and complimentary subscribers, over the last 30 days.")}</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-paper-2 p-3"><p className="text-xs text-muted">{t("L'utilisent", "Using it")}</p><p className="font-display text-2xl font-semibold tabular-nums">{d.usage.using}<span className="text-base text-muted"> / {d.usage.subscribers}</span></p></div>
            <div className="rounded-2xl bg-paper-2 p-3"><p className="text-xs text-muted">{t("Ne l'utilisent pas", "Not using it")}</p><p className="font-display text-2xl font-semibold tabular-nums">{d.usage.notUsing}</p></div>
            <div className="rounded-2xl bg-paper-2 p-3"><p className="text-xs text-muted">{t("Budget IA utilisé en moyenne", "Average AI budget used")}</p><p className="font-display text-2xl font-semibold tabular-nums">{pctTxt(lang, Math.round(d.usage.avgUsedPct))}</p></div>
            <div className="rounded-2xl bg-paper-2 p-3"><p className="text-xs text-muted">{t("Proches de la limite (80 %+)", "Close to the limit (80%+)")}</p><p className="font-display text-2xl font-semibold tabular-nums">{d.usage.nearLimit}</p></div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink-2">{t("Risque de départ (aucune création en 30 j)", "Churn risk (no creation in 30 d)")}</p>
              <ul className="mt-1.5 grid gap-1 text-sm">{d.atRisk.length ? d.atRisk.map((r) => <li key={r.email} className="flex min-w-0 justify-between gap-2"><span className="min-w-0 [overflow-wrap:anywhere]">{r.email}</span><span className="shrink-0 text-xs text-muted">{ago(r.lastActive)}</span></li>) : <li className="text-muted">{t("Aucun", "None")}</li>}</ul>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink-2">{t("À relancer pour un pack (budget du mois presque utilisé)", "To follow up for a pack (monthly budget almost used)")}</p>
              <ul className="mt-1.5 grid gap-1 text-sm">{d.nearLimit.length ? d.nearLimit.map((r) => <li key={r.email} className="flex min-w-0 justify-between gap-2"><span className="min-w-0 [overflow-wrap:anywhere]">{r.email}</span><span className="shrink-0 text-xs text-muted">{pctTxt(lang, Math.round(r.usedPct))}</span></li>) : <li className="text-muted">{t("Aucun", "None")}</li>}</ul>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <p className="font-display text-lg font-semibold">{t("Argent des 30 derniers jours", "Money over the last 30 days")}</p>
          <p className="text-xs text-muted">{t("Paiements encaissés via Stripe. Marge estimée : HT moins coût IA et frais Stripe estimés (hors serveur, cotisations et impôts).", "Payments collected through Stripe. Estimated margin: revenue excl. tax minus AI cost and estimated Stripe fees (excluding hosting, social charges and taxes).")}</p>
          <dl className="mt-4 grid gap-2 text-sm">
            <div className="flex justify-between gap-3"><dt>{t("Paiements reçus", "Payments received")}</dt><dd className="tabular-nums">{m.payments} · <strong>{eur2(m.paidEur)}</strong> {t("TTC", "incl. tax")}</dd></div>
            <div className="flex justify-between gap-3 text-ink-2"><dt>{t("dont abonnements", "of which subscriptions")}</dt><dd className="tabular-nums">{m.subscriptionCount} · {eur2(m.subscriptionEur)}</dd></div>
            <div className="flex justify-between gap-3 text-ink-2"><dt>{t("dont packs", "of which packs")}</dt><dd className="tabular-nums">{m.topupCount} · {eur2(m.topupEur)}</dd></div>
            <div className="flex justify-between gap-3 border-t border-line pt-2"><dt>{t("Chiffre d'affaires HT", "Revenue excl. tax")}</dt><dd className="tabular-nums">{eur2(m.revenueHtEur)}</dd></div>
            <div className="flex justify-between gap-3 text-ink-2"><dt>{t("Coût IA réel", "Actual AI cost")}</dt><dd className="tabular-nums">− {eur2(m.aiCostEur)}</dd></div>
            <div className="flex justify-between gap-3 text-ink-2"><dt>{t("Frais Stripe estimés", "Estimated Stripe fees")}</dt><dd className="tabular-nums">− {eur2(m.stripeFeesEur)}</dd></div>
            <div className="flex justify-between gap-3 border-t border-line pt-2 text-base"><dt className="font-semibold">{t("Marge estimée", "Estimated margin")}</dt><dd className={cx("font-semibold tabular-nums", m.marginEur < 0 && "text-bad")}>{eur2(m.marginEur)}</dd></div>
          </dl>
        </Card>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Card className="overflow-x-auto p-5">
          <p className="font-display text-lg font-semibold">{t("Encaissements par mois", "Collections by month")}</p>
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-xs text-muted"><tr><th className="py-1.5">{t("Mois", "Month")}</th><th className="hidden pl-3 text-right sm:table-cell">{t("Paiements", "Payments")}</th><th className="pl-3 text-right">{t("Abonnements", "Subscriptions")}</th><th className="pl-3 text-right">{t("Packs", "Packs")}</th><th className="pl-3 text-right">{t("Total TTC", "Total incl. tax")}</th></tr></thead>
            <tbody className="divide-y divide-line">
              {d.months.map((x) => (
                <tr key={x.label}><td className="py-1.5 pr-2 capitalize">{x.label}</td><td className="hidden pl-3 text-right tabular-nums sm:table-cell">{x.payments}</td><td className="pl-3 text-right tabular-nums">{eur2(x.subscriptionEur)}</td><td className="pl-3 text-right tabular-nums">{eur2(x.topupEur)}</td><td className="text-right font-semibold tabular-nums">{eur2(x.subscriptionEur + x.topupEur)}</td></tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card className="overflow-x-auto p-5">
          <p className="font-display text-lg font-semibold">{t("Derniers paiements", "Latest payments")}</p>
          <table className="mt-3 w-full text-sm">
            <tbody className="divide-y divide-line">
              {d.lastPayments.length ? d.lastPayments.map((p) => (
                <tr key={p.id}><td className="py-1.5 pr-2"><span className="block min-w-[9rem] max-w-[16rem] sm:max-w-none [overflow-wrap:anywhere]">{p.email}</span><span className="text-xs text-muted">{p.kind === "subscription" ? t("Abonnement", "Subscription") : p.kind === "pack" ? t("Pack", "Pack") : t("Recharge (ancienne offre)", "Top-up (former offer)")} · {formatDate(p.at)}</span></td><td className="text-right tabular-nums">{eur2(p.amountEur)}</td><td className="pl-2 text-right"><Badge tone={p.status === "paid" ? "ok" : "warn"}>{p.status === "paid" ? t("payé", "paid") : p.status}</Badge></td></tr>
              )) : <tr><td className="py-2 text-muted">{t("Aucun paiement pour l'instant.", "No payments yet.")}</td></tr>}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  );
}

function Clients({ d, reload }: { d: Dashboard; reload: () => Promise<unknown> }) {
  const t = useT();
  const { lang } = useLang();
  const eur2 = (n: number) => money2(lang, n);
  const ago = (x: number | null) => agoTxt(lang, x);
  const toast = useToast();
  const [seg, setSeg] = useState<"tous" | "inactifs" | "limite" | ClientRow["segment"]>("tous");
  const [q, setQ] = useState("");
  const [credit, setCredit] = useState<{ user: ClientRow; value: string; budget?: string } | null>(null);
  // Un abonnement par projet, chacun avec son budget : avec plusieurs, il choisit lequel baisser.
  const { data: siens } = useApi<{ budgets: { cle: string; projet: string | null }[] }>(credit ? `/api/admin/users/${credit.user.id}` : null), plusieurs = (siens?.budgets.length ?? 0) > 1;
  const [reset, setReset] = useState<{ user: ClientRow; url: string | null; loading: boolean } | null>(null);
  const resetLink = async (u: ClientRow) => {
    setReset({ user: u, url: null, loading: true });
    try {
      const r = await api<{ url: string }>(`/api/admin/users/${u.id}/reset-link`, { body: {} });
      // Fenêtre fermée (ou ouverte pour un autre client) entre-temps : elle ne se rouvre pas toute seule.
      setReset((x) => (x?.user.id === u.id ? { user: u, url: r.url, loading: false } : x));
    } catch (e) {
      setReset(null);
      toast("bad", (e as Error).message);
    }
  };
  const act = async (uid: string, b: Record<string, unknown>) => {
    try {
      await api(`/api/admin/users/${uid}`, { body: b });
      toast("ok", t("Compte mis à jour.", "Account updated."));
      await reload();
      return true;
    } catch (e) {
      toast("bad", (e as Error).message);
      return false;
    }
  };
  const subscribed = (c: ClientRow) => c.segment === "abonne" || c.segment === "offert";
  const list = d.clients.filter((c) => {
    if (q && !`${c.email} ${c.name}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (seg === "tous") return true;
    if (seg === "inactifs") return subscribed(c) && c.jobs30 === 0;
    if (seg === "limite") return subscribed(c) && c.usedPct >= 0.8;
    return c.segment === seg;
  });
  const filters: [typeof seg, string, number][] = [
    ["tous", t("Tous", "All"), d.clients.length],
    // « En essai » : ancienne offre, affiché seulement s'il reste des comptes dans ce cas.
    ...SEGMENTS.filter((s) => s.id !== "essai" || d.clients.some((c) => c.segment === "essai")).map((s) => [s.id, t(s.label, s.labelEn), d.clients.filter((c) => c.segment === s.id).length] as [typeof seg, string, number]),
    ["inactifs", t("Abonnés inactifs (30 j)", "Inactive subscribers (30 d)"), d.clients.filter((c) => subscribed(c) && c.jobs30 === 0).length],
    ["limite", t("Proches de la limite", "Close to the limit"), d.clients.filter((c) => subscribed(c) && c.usedPct >= 0.8).length],
  ];
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Rechercher un e-mail ou un nom", "Search by email or name")} aria-label={t("Rechercher", "Search")} className="max-w-xs" />
        <a href="/api/admin/clients.csv" className="ml-auto inline-flex h-9 items-center rounded-full border border-line px-4 text-sm hover:border-ink">{t("Exporter en CSV (Excel)", "Export to CSV (Excel)")}</a>
      </div>
      <div className="scrollbar-none -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {filters.map(([k, l, n]) => (
          <button key={k} type="button" aria-pressed={seg === k} onClick={() => setSeg(k)} className={cx("shrink-0 rounded-full border px-3 py-1.5 text-xs", seg === k ? "border-ink bg-ink text-paper" : "border-line bg-card")}>{l} · {n}</button>
        ))}
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="text-left text-xs text-muted"><tr><th className="py-2">{t("Client", "Customer")}</th><th>{t("Statut", "Status")}</th><th>{t("Abonnement", "Subscription")}</th><th>{t("Forfait", "Plan")}</th><th>{t("Activité", "Activity")}</th><th>{t("Budget IA", "AI budget")}</th><th>{t("Payé", "Paid")}</th><th>{t("Actions", "Actions")}</th></tr></thead>
          <tbody className="divide-y divide-line">
            {list.map((u) => (
              <tr key={u.id}>
                <td className="py-2.5 pr-2">{u.name || "—"}<span className="block text-xs text-muted">{u.email} {u.role === "admin" && "· admin"}</span><span className="block text-[11px] text-muted">{t(`inscrit ${ago(u.createdAt)} · ${u.projects} projet${u.projects > 1 ? "s" : ""}`, `signed up ${ago(u.createdAt)} · ${u.projects} project${u.projects > 1 ? "s" : ""}`)}</span></td>
                <td className="pr-2"><Badge tone={segLabel(u.segment).tone}>{t(segLabel(u.segment).short, segLabel(u.segment).shortEn)}</Badge>{u.monthlyEur > 0 && <span className="mt-1 block text-xs text-muted">{eur2(u.monthlyEur)} {t("/ mois", "/ month")}</span>}</td>
                <td className="pr-2"><ListeGardee className="min-w-[12.5rem]" disabled={u.parProjet} value={u.subscription} onChoix={(v) => act(u.id, { subscription: v })} aria-label={t(`Abonnement de ${u.email}`, `Subscription of ${u.email}`)}>{[["none", t("Sans abonnement", "No subscription")], ["manual", t("Offert (manuel)", "Complimentary (manual)")], ["active", t("Payant (Stripe)", "Paid (Stripe)")], ["past_due", t("Impayé (Stripe)", "Unpaid (Stripe)")], ["canceled", t("Résilié", "Canceled")], ...(u.subscription === "trial" ? [["trial", t("Essai (ancienne offre)", "Trial (former offer)")]] : [])].map(([v, l]) => <option key={v} value={v} disabled={v === "active" || v === "past_due" || v === "trial"}>{l}</option>)}</ListeGardee>{u.parProjet && <span className="mt-1 block text-xs text-muted">{t("Un par projet : à régler dans l'onglet Abonnements", "One per project: set in the Subscriptions tab")}</span>}</td>
                <td className="pr-2">{u.subscription === "none" || u.subscription === "trial" ? <span className="text-muted" title={t("Aucun forfait : choisissez d'abord un abonnement", "No plan: choose a subscription first")}>—</span> : <ListeGardee className="min-w-[9.5rem]" disabled={u.parProjet} value={u.plan ?? "creer"} onChoix={(v) => act(u.id, { plan: v })} aria-label={t(`Forfait de ${u.email}`, `Plan of ${u.email}`)}>{PLAN_IDS.map((id) => <option key={id} value={id}>{t(PLANS[id].name.fr, PLANS[id].name.en)}</option>)}</ListeGardee>}</td>
                <td className="whitespace-nowrap pr-2 text-xs">{ago(u.lastActive)}<span className="block text-muted">{t(`${u.jobs30} création${u.jobs30 > 1 ? "s" : ""} en 30 j`, `${u.jobs30} creation${u.jobs30 > 1 ? "s" : ""} in 30 d`)}</span></td>
                <td className="pr-2 tabular-nums">{pctTxt(lang, Math.round(u.usedPct * 100))}<span className="block text-xs text-muted">{t(`reste ${eur2(u.availableEur)} · IA ${eur2(u.aiCost30Eur)}`, `${eur2(u.availableEur)} left · AI ${eur2(u.aiCost30Eur)}`)}</span></td>
                <td className="pr-2 tabular-nums">{eur2(u.paidEur)}</td>
                <td>
                  <div className="flex flex-col items-start gap-1">
                    <Button size="sm" variant="ghost" className="whitespace-nowrap" icon={<KeyRound className="size-3.5" />} onClick={() => setCredit({ user: u, value: "-10" })}>{t("Budget IA", "AI budget")}</Button>
                    <Button size="sm" variant="ghost" className="whitespace-nowrap" icon={<Link2 className="size-3.5" />} onClick={() => resetLink(u)}>{t("Lien mot de passe", "Password link")}</Button>
                  </div>
                </td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={8} className="py-6 text-center text-muted">{t("Aucun client dans cette catégorie.", "No customers in this category.")}</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">{t("« Offert (manuel) » active le forfait choisi sans paiement en ligne (quotas du forfait compris). « Payant » et « Impayé » sont pilotés par Stripe. « Payé » : total encaissé depuis l'inscription. « Budget IA » : garde-fou interne de dépense, jamais montré au client. « Lien mot de passe » : lien de réinitialisation valable 1 heure, à transmettre au client.", "\u201cComplimentary (manual)\u201d activates the chosen plan without online payment (plan quotas included). \u201cPaid\u201d and \u201cUnpaid\u201d are managed by Stripe. \u201cPaid\u201d column: total collected since sign-up. \u201cAI budget\u201d: internal spending safeguard, never shown to the customer. \u201cPassword link\u201d: reset link valid for 1 hour, to send to the customer.")}</p>
      <Modal open={!!credit} onClose={() => setCredit(null)} title={t("Ajuster le budget IA", "Adjust the AI budget")}>
        {credit && (
          <form className="grid gap-4" onSubmit={async (e) => {
            e.preventDefault();
            // Le budget ne peut que baisser : « 10 » veut dire la même chose que « -10 » (le clavier d'un téléphone n'a pas toujours le signe moins).
            const n = -Math.abs(Number(credit.value.replace(",", ".")));
            if (!credit.value.trim() || !n) return toast("bad", t("Écrivez le montant à retirer, par exemple -10.", "Enter the amount to remove, for example -10."));
            if (plusieurs && !credit.budget) return toast("bad", t("Choisissez d'abord le projet.", "Choose the project first."));
            if (await act(credit.user.id, { creditEur: n, ...(plusieurs ? { budget: credit.budget } : {}), note: t("Ajustement du budget IA par l'administration", "AI budget adjusted by the admin") })) setCredit(null);
          }}>
            <p className="text-sm text-ink-2">{t(`Compte : ${credit.user.email}. Ce budget interne protège la marge ; le client ne le voit jamais (il voit ses quotas).`, `Account: ${credit.user.email}. This internal budget protects the margin; the customer never sees it (they see their quotas).`)}</p>
            {plusieurs && <label className="grid gap-1.5 text-sm font-medium">{t("Le projet dont on baisse le budget", "The project whose budget is lowered")}<Select value={credit.budget ?? ""} onChange={(e) => setCredit({ ...credit, budget: e.target.value })}><option value="">{t("Choisir un projet…", "Choose a project…")}</option>{siens!.budgets.map((b, i) => <option key={b.cle} value={b.cle}>{b.projet ?? t(`Abonnement ${i + 1}, sans projet`, `Subscription ${i + 1}, no project`)}</option>)}</Select></label>}
            <label className="grid gap-1.5 text-sm font-medium">{t("Montant à retirer, en euros (nombre négatif). Le budget ne peut pas être augmenté à la main : il vaut 40 % du prix HT du forfait, plus 50 % du HT des packs payés.", "Amount to remove, in euros (negative number). The budget can't be raised by hand: it is 40% of the plan's net price, plus 50% of the net price of paid packs.")}<Input value={credit.value} onChange={(e) => setCredit({ ...credit, value: e.target.value })} inputMode="decimal" autoFocus /></label>
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setCredit(null)}>{t("Annuler", "Cancel")}</Button><Button type="submit">{t("Appliquer", "Apply")}</Button></div>
          </form>
        )}
      </Modal>
      <Modal open={!!reset} onClose={() => setReset(null)} title={t("Lien de réinitialisation", "Reset link")}>
        {reset && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 text-sm">
            <p className="break-words text-ink-2">{t(`Pour ${reset.user.email}. Valable 1 heure, utilisable une seule fois ; les liens précédents sont annulés. Après le changement, toutes les sessions du compte sont fermées.`, `For ${reset.user.email}. Valid for 1 hour, single use; previous links are canceled. After the change, all the account's sessions are closed.`)}</p>
            {reset.loading ? <div className="skeleton h-10 rounded-xl" /> : reset.url && <CopyLine value={reset.url} />}
            <p className="text-xs text-muted">{t("Transmettez-le au client par un canal sûr (e-mail à son adresse de compte, par exemple).", "Send it to the customer through a safe channel (e.g. email to their account address).")}</p>
          </div>
        )}
      </Modal>
    </Card>
  );
}

/** Ce que compte chaque ligne de la consommation, en mots. */
const UNITES: Record<string, [fr: string, en: string]> = { tokens: ["mots comptés (jetons)", "tokens"], image: ["images", "images"], video_second: ["secondes de vidéo", "seconds of video"], request: ["demandes", "requests"], call: ["appels", "calls"], cpu_second: ["secondes de calcul", "seconds of computing"] };
function Usage({ data, post }: { data: Overview; post: PostFn }) {
  const t = useT();
  const { lang } = useLang();
  const cost = data.usage.reduce((s, u) => s + u.costEur, 0);
  const billed = data.usage.reduce((s, u) => s + u.billedEur, 0);
  const rev = data.revenue.reduce((s, r) => s + r.cents, 0) / 100;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5"><p className="text-xs text-muted">{t("Coût fournisseurs (30 j)", "Provider cost (30 d)")}</p><p className="mt-1 font-display text-3xl font-semibold">{euro(lang, cost)}</p></Card>
        <Card className="p-5"><p className="text-xs text-muted">{t("Débité des enveloppes (30 j)", "Charged to allowances (30 d)")}</p><p className="mt-1 font-display text-3xl font-semibold">{euro(lang, billed)}</p></Card>
        <Card className="p-5"><p className="text-xs text-muted">{t("Encaissements Stripe (30 j)", "Stripe collections (30 d)")}</p><p className="mt-1 font-display text-3xl font-semibold">{euro(lang, rev)}</p></Card>
      </div>
      {data.services && <ServicesCard lines={data.services} />}
      {data.travaux && <TravauxCard lignes={data.travaux.lignes} />}
      {data.memoire && <MemoireCard m={data.memoire} post={post} />}
      <Card className="overflow-x-auto p-5">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs text-muted"><tr><th className="py-2">{t("Fournisseur / modèle", "Provider / model")}</th><th>{t("Unité", "Unit")}</th><th>{t("Appels", "Calls")}</th><th>{t("Entrée", "Input")}</th><th>{t("Sortie / quantité", "Output / quantity")}</th><th>{t("Coût", "Cost")}</th><th>{t("Débité", "Charged")}</th></tr></thead>
          <tbody className="divide-y divide-line">
            {data.usage.length === 0 && <tr><td colSpan={7} className="py-4 text-muted">{t("Aucune consommation sur 30 jours.", "No usage over the last 30 days.")}</td></tr>}
            {data.usage.map((u, i) => (
              <tr key={i}>
                <td className="py-2 font-mono text-xs">{u.provider}:{u.model}</td>
                <td>{UNITES[u.unit] ? t(...UNITES[u.unit]) : u.unit}{u.est ? <Badge tone="warn" className="ml-1">{t("estimé", "estimated")}</Badge> : null}</td>
                <td>{num(lang, u.calls)}</td>
                <td className="tabular-nums">{num(lang, u.inp) ?? "—"}</td>
                <td className="tabular-nums">{num(lang, u.unit === "tokens" ? u.out : u.q) ?? "—"}</td>
                <td className="tabular-nums">{euro(lang, u.costEur)}</td>
                <td className="tabular-nums">{euro(lang, u.billedEur)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}

function ServicesCard({ lines }: { lines: ServiceStats[] }) {
  const t = useT();
  const { lang } = useLang();
  const money = (micro: number) => new Intl.NumberFormat(intlLocale(lang), { style: "currency", currency: "EUR", maximumFractionDigits: 6 }).format(micro / 1e6);
  return (
    <Card className="overflow-x-auto p-5" data-sina-services>
      <h3 className="font-display text-lg font-semibold">{t("SINA par service · 30 derniers jours", "SINA by service · last 30 days")}</h3>
      <p className="mt-1 text-sm text-ink-2">{t(
        "Tâches démarrées sur la période. La contribution estimée déduit le coût IA, reprises comprises, de la part de chiffre d’affaires HT attribuée aux crédits consommés selon le forfait ou la recharge. Les autres charges restent à déduire.",
        "Jobs started in this period. Estimated contribution allocates pre-tax revenue based on plan or top-up credits used, less AI cost including retries. Other expenses are excluded."
      )}</p>
      <table className="mt-3 w-full min-w-[690px] text-left text-sm tabular-nums">
        <thead className="text-xs text-muted"><tr>
          <th className="py-2">Service</th><th>{t("Appels", "Calls")}</th>
          <th>{t("Durée moy.", "Avg. time")}</th><th>{t("Coût IA", "AI cost")}</th>
          <th>{t("Crédits débités", "Credits used")}</th><th>{t("En attente", "Pending")}</th>
          <th>{t("Contribution estimée", "Est. contribution")}</th>
        </tr></thead>
        <tbody className="divide-y divide-line">
          {!lines.length && <tr><td className="py-3" colSpan={7}>{t("Aucune consommation enregistrée.", "No usage recorded.")}</td></tr>}
          {lines.map(row => <tr key={row.tool}>
            <th scope="row" className="py-2 font-normal">{row.label}</th><td>{row.calls}</td>
            <td>{row.latencyMs == null ? "—" : num(lang, row.latencyMs) + " ms"}</td>
            <td>{money(row.costMicro)}</td><td>{money(row.debitMicro)}</td><td>{money(row.pendingMicro)}</td>
            <td>{row.contributionMicro == null ? t("À vérifier", "Needs review") : money(row.contributionMicro)}</td>
          </tr>)}
        </tbody>
      </table>
    </Card>
  );
}

/** Le coût par travail accepté : ce qui a été payé, ce que le client a gardé, ce qui a été jeté (refait). */
function TravauxCard({ lignes }: { lignes: LigneTravail[] }) {
  const t = useT();
  const { lang } = useLang();
  const e = (m: number) => euro(lang, m / 1e6);
  return (
    <Card className="overflow-x-auto p-5">
      <p className="font-display text-lg font-semibold">{t("Coût par travail accepté (30 j)", "Cost per accepted work (30 d)")}</p>
      <p className="mt-1 text-sm text-ink-2">{t("D'après les reçus du fournisseur. Gardé : le dernier travail avant que le client valide la partie ; jeté : ceux d'avant, refaits ; en attente : pas encore validé. Chaque tâche a deux plafonds : celui de la carte du client, et la borne des reprises à la charge du Studio (jamais comptées au client).", "From provider receipts. Kept: the last work before the client approved that part; thrown: earlier ones, redone; pending: not approved yet. Each task has two caps: the client's card, and the bound of the Studio-paid redos (never charged to the client).")}</p>
      <table className="mt-3 w-full min-w-[640px] text-sm">
        <thead className="text-left text-xs text-muted"><tr><th className="py-2">{t("Travail", "Work")}</th><th>{t("Lancés", "Started")}</th><th>{t("Payé", "Paid")}</th><th>{t("Gardé", "Kept")}</th><th>{t("Jeté", "Thrown")}</th><th>{t("En attente", "Pending")}</th><th>{t("Plafonds annoncés", "Announced caps")}</th><th>{t("Dont reprises du Studio", "Of which Studio redos")}</th><th>{t("Bornes du Studio", "Studio bounds")}</th></tr></thead>
        <tbody className="divide-y divide-line">
          {lignes.length === 0 && <tr><td colSpan={9} className="py-4 text-muted">{t("Aucun travail payant sur 30 jours.", "No paid work over the last 30 days.")}</td></tr>}
          {lignes.map((l) => (
            <tr key={l.tool}>
              <td className="py-2">{l.travail}{l.alerte ? <Badge tone="bad" className="ml-2">{t("coût doublé cette semaine", "cost doubled this week")}</Badge> : null}</td>
              <td className="tabular-nums">{num(lang, l.travaux)}</td>
              <td className="tabular-nums">{e(l.payeMicro)}</td>
              <td className="tabular-nums">{e(l.gardeMicro)}</td>
              <td className="tabular-nums">{e(l.jeteMicro)}</td>
              <td className="tabular-nums">{e(l.attenteMicro)}</td>
              <td className="tabular-nums">{e(l.capMicro)}</td>
              <td className="tabular-nums">{e(l.studioMicro ?? 0)}</td>
              <td className="tabular-nums">{e(l.borneStudioMicro ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

/** Ce que le fournisseur a repris de mémoire au lieu de le relire (consignes, notices, cahiers, fil déjà lu). */
function MemoireCard({ m, post }: { post: PostFn; m: { effortParMessage?: { allume: boolean; panne: { model: string; at: number; why: string } | null }; lignes: LigneMemoire[]; total: LigneMemoire; differe: boolean; etapes?: { etape: string; reflexions: number; plein: number; lu: number; ecrit: number; sortie: number; parReflexionMicro: number }[] } }) {
  const t = useT();
  const { lang } = useLang();
  const pct = (x: number | null) => x == null ? "—" : `${Math.round(x * 100)} %`;
  return (
    <Card className="overflow-x-auto p-5">
      <p className="font-display text-lg font-semibold">{t("Mise en mémoire chez le fournisseur (30 j)", "Provider-side memory (30 d)")}</p>
      <p className="mt-1 text-sm text-ink-2">{t(`Ce qui ne change pas d'un appel à l'autre est repris de mémoire, bien moins cher que relu. Part reprise sur tout le Studio : ${pct(m.total.partReprise)} ; gagné : ${euro(lang, m.total.gagneMicro / 1e6)}.`, `What doesn't change between calls is reused from memory, far cheaper than re-read. Reused across the Studio: ${pct(m.total.partReprise)}; saved: ${euro(lang, m.total.gagneMicro / 1e6)}.`)}</p>
      <p className="mt-1 text-sm text-ink-2">{m.differe ? t(`Différé à moitié prix (marque, angles, site, publications) : allumé ; ${num(lang, m.total.differes)} appels servis ainsi${m.total.differesRates ? `, ${num(lang, m.total.differesRates)} partis en direct faute de patience (plein tarif)` : ""}.`, `Half-price deferred work (brand, angles, site, posts): on; ${num(lang, m.total.differes)} calls served this way.`) : t("Différé à moitié prix : éteint (réglage « sina.differe »).", "Half-price deferred work: off (setting “sina.differe”).")}</p>
      <p className="mt-1 text-sm text-ink-2">{t(`Sortie stricte (le fournisseur répond dans la forme attendue) : ${num(lang, m.total.strictes ?? 0)} appels ; réponses mal formées repayées pour être réparées : ${num(lang, m.total.reprisesForme ?? 0)}.`, `Strict output (the provider answers in the expected shape): ${num(lang, m.total.strictes ?? 0)} calls; malformed answers paid again to be repaired: ${num(lang, m.total.reprisesForme ?? 0)}.`)}</p>
      {m.effortParMessage && <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-ink-2">
        <span>{m.effortParMessage.allume ? t("Effort de SINA aux moments forts par un message dans la conversation (fonction en essai d'Anthropic) : allumé ; la mémoire du fil n'est plus effacée.", "SINA's key-moment effort set by an in-conversation message (Anthropic beta): on.") : t("Effort de SINA aux moments forts par un message dans la conversation : éteint ; l'effort passe dans la demande, comme avant.", "SINA's key-moment effort by in-conversation message: off.")}{m.effortParMessage.panne ? t(` Dernier refus du fournisseur (${m.effortParMessage.panne.model}, ${new Date(m.effortParMessage.panne.at).toLocaleString(lang)}) : retour automatique à l'effort dans la demande pendant une heure.`, ` Last provider refusal (${m.effortParMessage.panne.model}): automatic fallback for one hour.`) : ""}</span>
        <Button size="sm" variant="ghost" onClick={() => post({ effortParMessage: !m.effortParMessage!.allume })}>{m.effortParMessage.allume ? t("Éteindre", "Turn off") : t("Allumer", "Turn on")}</Button>
      </div>}
      <table className="mt-3 w-full min-w-[640px] text-sm">
        <thead className="text-left text-xs text-muted"><tr><th className="py-2">{t("Travail", "Work")}</th><th>{t("Appels", "Calls")}</th><th>{t("Entrée", "Input")}</th><th>{t("Part reprise", "Reused")}</th><th>{t("Part écrite", "Written")}</th><th>{t("Gagné", "Saved")}</th><th>{t("En différé", "Deferred")}</th></tr></thead>
        <tbody className="divide-y divide-line">
          {m.lignes.length === 0 && <tr><td colSpan={7} className="py-4 text-muted">{t("Aucun appel sur 30 jours.", "No calls over the last 30 days.")}</td></tr>}
          {m.lignes.map((l) => (
            <tr key={l.travail}>
              <td className="py-2">{l.travail}</td>
              <td className="tabular-nums">{num(lang, l.appels)}</td>
              <td className="tabular-nums">{num(lang, l.entree)}</td>
              <td className="tabular-nums">{pct(l.partReprise)}</td>
              <td className="tabular-nums">{pct(l.partEcrite)}</td>
              <td className="tabular-nums">{euro(lang, l.gagneMicro / 1e6)}</td>
              <td className="tabular-nums">{num(lang, l.differes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!!m.etapes?.length && <p className="mt-3 text-sm text-ink-2">{t("La conversation de SINA, étape par étape : ", "SINA's conversation, step by step: ")}{m.etapes.map((e) => t(`étape ${e.etape} : ${num(lang, e.reflexions)} réflexions, ${euro(lang, e.parReflexionMicro / 1e6)} chacune, ${num(lang, e.lu)} jetons lus en mémoire, ${num(lang, e.plein)} payés plein tarif`, `step ${e.etape}: ${e.reflexions} replies`)).join(" ; ")}.</p>}
    </Card>
  );
}

function Health({ data, reload }: { data: Overview; reload: () => void }) {
  const t = useT();
  const toast = useToast();
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
        <Card className="min-w-0 p-5">
          <p className="text-xs text-muted">{t("Service qui fait les créations", "Service that makes the creations")}</p>
          {data.worker ? (
            <p className="mt-1 flex items-center gap-2 font-medium">{data.worker.alive ? <Badge tone="ok" dot>{t("En marche", "Running")}</Badge> : <Badge tone="bad" dot>{t("Arrêté", "Stopped")}</Badge>} {t("dernier signal", "last heartbeat")} {formatDate(data.worker.lastBeat, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</p>
          ) : <p className="mt-1"><Badge tone="bad" dot>{t("Jamais démarré", "Never started")}</Badge> <span className="text-sm">{t("sans lui, aucune création n'avance : il se lance avec « npm run worker »", "without it no creation moves forward: start it with \u201cnpm run worker\u201d")}</span></p>}
        </Card>
        <Card className="p-5">
          <p className="text-xs text-muted">{t("File de tâches", "Task queue")}</p>
          <div className="mt-2 flex flex-wrap gap-2">{data.queue.map((q) => <Badge key={q.status} tone={etatDeTache(q.status).ton}>{t(...etatDeTache(q.status).mots)}{t(" : ", ": ")}{q.n}</Badge>)}</div>
        </Card>
      </div>
      <Card className="p-5">
        <p className="font-display text-lg font-semibold">{t("Tâches en échec", "Failed tasks")}</p>
        <ul className="mt-2 divide-y divide-line text-sm">
          {data.failedJobs.length === 0 && <li className="py-2 text-muted">{t("Aucune.", "None.")}</li>}
          {data.failedJobs.map((j) => (
            <li key={j.id} className="flex items-start justify-between gap-3 py-2">
              <span className="min-w-0"><span className="font-medium" title={j.type}>{j.label || j.type}</span> · {formatDate(j.updated_at)} · {t(`${j.attempts} essai${j.attempts > 1 ? "s" : ""}`, `${j.attempts} attempt${j.attempts > 1 ? "s" : ""}`)}<span className="block break-words text-xs text-bad">{j.error}</span></span>
              <Button size="sm" variant="ghost" onClick={async () => { try { await api(`/api/jobs/${j.id}`, { body: { action: "retry" } }); toast("ok", t("Relancée.", "Retried.")); reload(); } catch (e) { toast("bad", (e as Error).message); } }}>{t("Relancer", "Retry")}</Button>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="p-5">
        <p className="font-display text-lg font-semibold">{t("Journal d'erreurs", "Error log")}</p>
        <ul className="mt-2 divide-y divide-line text-sm">
          {data.errors.length === 0 && <li className="py-2 text-muted">{t("Aucune erreur.", "No errors.")}</li>}
          {data.errors.map((e) => (
            <li key={e.id} className="py-2"><span className="font-mono text-xs">{e.scope}</span> <span className="text-xs text-muted">{formatDate(e.created_at)}</span><span className="block break-words text-xs">{e.message}</span></li>
          ))}
        </ul>
      </Card>
    </>
  );
}
