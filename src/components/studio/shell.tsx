"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, X, KeyRound, Search, Bell, BookOpen, Briefcase, CalendarDays, ChevronDown, Compass, Calculator, FolderTree, Film, Image as ImageIcon, LayoutGrid, ListChecks, LogOut, Megaphone, MoreHorizontal, Newspaper, Package, Palette, Pause, Play, Plug, Send, Settings, SlidersHorizontal, Store, Shield, Loader2, PanelLeftClose, PanelLeftOpen , CalendarCheck, Boxes, UtensilsCrossed, Hammer, Printer, Sparkles, Target } from "lucide-react";
import { api, Badge, cx, formatDate, Logo, Progress, ThemeToggle, useApi, useToast } from "../ui";
import { LangSwitch, useLang, useT } from "../i18n";
import { useProject } from "./project-context";
import { missingActivity } from "./services-editor";
import { TutorialButton, TutorialsMenuLink } from "./tutorial";
import { AiUsageBar, PlanLink, QuotaBanner, useBilling } from "../billing-client";
import { PLANS, type BillingView, type PlanId } from "@/lib/plans";
import { DeleteProjectButton } from "./delete-project";
import type { ContenusDuMetier } from "@/lib/metier-contenus";
import { advancedOpen, navSpace, nomDeLOnglet, space, spacePurpose, spaceVisible, SPACE_GROUPS, type SpaceGroup, type SpaceId } from "@/lib/studio-nav";
import { etapeDeLEspace, projectProgress } from "@/lib/project-progress";
import { SuiviTaches } from "./suivi-taches";
import { oublierLesBrouillons, useGarde } from "./garde";
import { useDansLEcran } from "./dans-l-ecran";
import { insecables } from "@/lib/typographie";

export const TABS = [
  { id: "pilote", label: "Tableau de bord", labelEn: "Dashboard", icon: Compass },
  { id: "gestion", label: "Gestion", labelEn: "Business", icon: Calculator },
  { id: "produit", label: "Produit", labelEn: "Product", icon: Package },
  { id: "strategie", label: "Angles", labelEn: "Angles", icon: Target },
  { id: "marque", label: "Marque", labelEn: "Brand", icon: Palette },
  { id: "imprimes", label: "Imprimés", labelEn: "Print", icon: Printer },
  { id: "boutique", label: "Boutique", labelEn: "Store", icon: Store },
  { id: "catalogue", label: "Catalogue", labelEn: "Catalog", icon: Boxes },
  { id: "biens", label: "Biens", labelEn: "Properties", icon: KeyRound },
  { id: "carte", label: "Carte", labelEn: "Menu", icon: UtensilsCrossed },
  { id: "realisations", label: "Réalisations", labelEn: "Projects", icon: Hammer },
  { id: "rendez-vous", label: "Rendez-vous", labelEn: "Bookings", icon: CalendarCheck },
  { id: "atelier", label: "Atelier", labelEn: "Workshop", icon: Sparkles },
  { id: "images", label: "Images", labelEn: "Images", icon: ImageIcon },
  { id: "videos", label: "Vidéos", labelEn: "Videos", icon: Film },
  { id: "publications", label: "Publications", labelEn: "Posts", icon: Send },
  { id: "calendrier", label: "Calendrier", labelEn: "Calendar", icon: CalendarDays },
  { id: "publicites", label: "Publicités", labelEn: "Ads", icon: Megaphone },
  { id: "blog", label: "Blog", labelEn: "Blog", icon: Newspaper },
  { id: "prompts", label: "Demandes prêtes", labelEn: "Ready requests", icon: BookOpen },
  { id: "fichiers", label: "Fichiers", labelEn: "Files", icon: FolderTree },
  { id: "connexions", label: "Connexions", labelEn: "Connections", icon: Plug },
] as const satisfies readonly { id: SpaceId; label: string; labelEn: string; icon: unknown }[];
export type TabId = (typeof TABS)[number]["id"];
/** Espaces d'un groupe du plan du studio, selon le métier du projet (voir `spaceVisible`). */
export type NavCtx = { business?: "products" | "services"; direction?: string | null; contactModes?: readonly string[]; contenus?: ContenusDuMetier | null };
export const tabsOf = (g: SpaceGroup, ctx: NavCtx) => TABS.filter((x) => space(x.id)?.group === g && !space(x.id)?.within && spaceVisible(x.id, ctx));
export const navCtx = (d: { business?: "products" | "services"; theme?: { direction?: string | null } | null; services?: { contactMode?: string; contactModes?: string[] } | null; contenus?: ContenusDuMetier | null } | null | undefined): NavCtx =>
  ({ business: d?.business, direction: d?.theme?.direction, contactModes: [d?.services?.contactMode ?? "", ...(d?.services?.contactModes ?? [])].filter(Boolean), contenus: d?.contenus });
/** Libellé d'un onglet dans la langue de l'interface ; pour un site de services, « Produit » devient « Activité » et « Boutique » « Site ». */
export const tabLabel = (t: (typeof TABS)[number], lang: "fr" | "en", business?: "products" | "services") =>
  t.id === "produit" || t.id === "boutique" ? nomDeLOnglet(t.id, business, lang) : lang === "en" ? t.labelEn : t.label;
/** Le même, en un mot, pour le titre et la barre du téléphone : un nom coupé ne se lit pas. */
export const tabCourt = (t: (typeof TABS)[number], lang: "fr" | "en", business?: "products" | "services") =>
  t.id === "pilote" ? (lang === "en" ? "Project" : "Projet") : t.id === "prompts" ? (lang === "en" ? "Requests" : "Demandes") : tabLabel(t, lang, business);
/** Icône d'un onglet (l'onglet Activité d'un projet de services a la sienne). */
export const tabIcon = (t: (typeof TABS)[number], business?: "products" | "services") => (t.id === "produit" && business === "services" ? Briefcase : t.icon);

export const STATUS: Record<string, { label: string; labelEn: string; tone: any }> = {
  queued: { label: "En file", labelEn: "Queued", tone: "neutral" },
  creating: { label: "Création en cours", labelEn: "Creating", tone: "info" },
  awaiting_validation: { label: "À valider", labelEn: "To review", tone: "warn" },
  ready: { label: "Prêt", labelEn: "Ready", tone: "ok" },
  error: { label: "À reprendre", labelEn: "Needs attention", tone: "bad" },
  paused: { label: "En pause", labelEn: "Paused", tone: "warn" },
  draft: { label: "À démarrer", labelEn: "Not started", tone: "neutral" },
  building: { label: "En création avec SINA", labelEn: "Being created with SINA", tone: "info" },
};

/** Une fenêtre accrochée à un bouton se ferme au clic dehors et avec Échap (sauf si une boîte de dialogue est ouverte par-dessus). Elle garde la touche pour elle : SINA, ouverte à côté, se refermait avec elle. */
function useFermeture(ouvert: boolean, fermer: () => void) {
  const box = useRef<HTMLDivElement>(null), f = useRef(fermer);
  f.current = fermer;
  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: MouseEvent) => { const el = e.target as HTMLElement; if (box.current && !box.current.contains(el) && !el.closest?.("[role=dialog]")) f.current(); };
    const touche = (e: KeyboardEvent) => { if (e.key !== "Escape" || e.defaultPrevented || document.querySelector('[role="dialog"][aria-modal="true"]')) return; e.preventDefault(); f.current(); box.current?.querySelector<HTMLElement>("button")?.focus(); };
    document.addEventListener("mousedown", dehors);
    document.addEventListener("keydown", touche);
    return () => { document.removeEventListener("mousedown", dehors); document.removeEventListener("keydown", touche); };
  }, [ouvert]);
  return box;
}

/** Déconnexion, sur ordinateur comme au téléphone. La page se recharge entière : revenir en arrière ne remontre pas le projet. Sans réponse, la session est encore ouverte, et il le sait. */
export function useDeconnexion(): () => Promise<void> {
  const t = useT(), dire = useToast();
  return async () => {
    try { await api("/api/auth/logout", { method: "POST" }); oublierLesBrouillons(); window.location.href = "/"; }
    catch { dire("bad", t("La déconnexion n'a pas abouti : votre session est encore ouverte. Réessayez dans un instant.", "Signing out didn't go through: your session is still open. Try again in a moment.")); }
  };
}

export function ProjectSwitcher({ current }: { current: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { data, error, reload } = useApi<{ projects: { id: string; name: string; status: string; cover: string | null }[] }>(open ? "/api/projects" : null);
  const { data: p } = useProject();
  const router = useRouter();
  const box = useFermeture(open, () => setOpen(false));
  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-card p-2 text-left hover:border-ink" aria-expanded={open}>
        <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper-2">
          {p?.coverUrl ? <img src={p.coverUrl} alt="" className="size-full object-cover" /> : <Store className="size-4" />}
        </span>
        <span className="min-w-0 flex-1">
          {p ? <span className="block truncate text-sm font-semibold">{p.brand?.name ?? p.project.name}</span> : <span className="skeleton block h-4 w-32 rounded" aria-hidden />}
          {p ? <span className="block truncate text-xs text-muted">{!/^(Non déterminé|Not determined)$/.test(p.project.sectorLabel) ? p.project.sectorLabel : p.project.business === "services" ? t("Entreprise de services", "Service business") : t("Boutique", "Shop")}</span> : <span className="skeleton mt-1 block h-3 w-20 rounded" aria-hidden />}
        </span>
        <ChevronDown className="size-4 text-muted" />
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-line bg-card p-1.5 shadow-soft">
          {!data && (error
            ? <p className="p-2 text-sm text-muted">{t("Vos projets ne s'affichent pas pour l'instant.", "Your projects can't be shown right now.")} <button type="button" className="underline hover:text-ink" onClick={reload}>{t("Réessayer", "Try again")}</button></p>
            : <div className="skeleton m-1 h-10 rounded-xl" aria-label={t("Lecture de vos projets", "Reading your projects")} />)}
          {(data?.projects ?? []).map((x) => (
            <Link key={x.id} href={`/studio/${x.id}/pilote`} aria-current={x.id === current ? "true" : undefined} onClick={() => setOpen(false)} className={cx("flex items-center gap-3 rounded-xl p-2 text-sm hover:bg-paper-2", x.id === current && "bg-paper-2")}>
              <span className="size-8 shrink-0 overflow-hidden rounded-lg bg-paper-2">{x.cover ? <img src={x.cover} alt="" className="size-full object-cover" /> : <Store className="m-2 size-4 text-muted" aria-hidden />}</span>
              <span className="truncate">{x.name}</span>
            </Link>
          ))}
          <Link href="/studio" className="mt-1 flex items-center gap-2 rounded-xl p-2 text-sm font-medium text-signal hover:bg-paper-2">
            <LayoutGrid className="size-4" /> {t("Tous mes projets", "All my projects")}
          </Link>
          {p && <div className="mt-1 border-t border-line pt-1"><DeleteProjectButton projectId={current} name={p.brand?.name ?? p.project.name} onDeleted={() => { setOpen(false); router.push("/studio"); }} /></div>}
        </div>
      )}
    </div>
  );
}

/** Suivi des tâches dans l'en-tête (ordinateur) : toujours là, même quand rien ne tourne, pour retrouver l'historique. Au téléphone : l'onglet « Suivi ». */
export function ActiveJobs() {
  const t = useT();
  const { data } = useProject();
  const [open, setOpen] = useState(false);
  const box = useFermeture(open, () => setOpen(false)), fenetre = useDansLEcran<HTMLDivElement>(open, 120);
  const active = data?.active ?? [];
  const allPaused = active.length > 0 && active.every((j) => j.status === "paused");
  const mots = !active.length ? t("Suivi", "Tasks") : allPaused ? t("En pause", "Paused") : t(`${active.length} tâche${active.length > 1 ? "s" : ""}`, `${active.length} task${active.length > 1 ? "s" : ""}`);
  const titre = t("Suivi des tâches", "Task tracking");
  return (
    <div className="relative hidden shrink-0 lg:block" ref={box}>
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex h-10 items-center gap-2 rounded-full border border-line bg-card px-3 text-sm hover:border-ink" aria-expanded={open} aria-haspopup="dialog" aria-label={active.length ? `${titre} : ${mots}` : titre} title={titre} data-suivi-ouvrir>
        {!active.length ? <ListChecks className="size-4" aria-hidden /> : allPaused ? <Pause className="size-4 text-warn" aria-hidden /> : <Loader2 className="size-4 animate-spin text-signal" aria-hidden />}
        <span className="ss-tool-mots whitespace-nowrap">{mots}</span>
        {active.length > 0 && <span className="ss-tool-nombre tabular-nums" aria-hidden>{active.length}</span>}
      </button>
      {open && (
        <div ref={fenetre} className="absolute right-0 top-full z-50 mt-2 max-h-[min(70vh,40rem)] w-96 overflow-y-auto rounded-2xl border border-line bg-card p-4 shadow-soft" role="group" aria-label={titre}>
          <SuiviTaches onFermer={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

type Notification = { id: string; project_id: string | null; title: string; body: string; level: string; /** L'endroit du projet dont elle parle (« gestion?vue=demandes »). */ lien?: string | null; read_at: number | null; created_at: number };
const TON_DE_NOTIFICATION: Record<string, string> = { error: "bg-bad", warn: "bg-warn", warning: "bg-warn", success: "bg-ok" };

export function Notifications() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { data, error, reload } = useApi<{ items: Notification[] }>("/api/notifications", { poll: 30000 });
  // Ce qui est nouveau à l'ouverture, ou arrive pendant, reste marqué tant que la fenêtre est ouverte ; à l'ouverture d'après, c'est lu.
  const [nouvelles, setNouvelles] = useState<ReadonlySet<string>>(new Set());
  const box = useFermeture(open, () => setOpen(false)), fenetre = useDansLEcran<HTMLDivElement>(open, 120);
  const items = data?.items ?? [], nonLues = items.filter((n) => !n.read_at), unread = nonLues.length, lesquelles = nonLues.map((n) => n.id).join();
  const ouvrir = () => { if (!open) setNouvelles(new Set()); setOpen(!open); };
  useEffect(() => {
    if (!open || !unread) return;
    setNouvelles((x) => new Set([...x, ...nonLues.map((n) => n.id)]));
    // Seulement celles qui sont affichées : une notification arrivée entre-temps n'est pas marquée lue sans avoir été vue.
    api("/api/notifications", { body: { jusqua: Math.max(...nonLues.map((n) => n.created_at)) } }).then(() => reload()).catch(() => {});
  }, [open, lesquelles]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="relative shrink-0" ref={box}>
      <button type="button" onClick={ouvrir} aria-expanded={open} className="relative grid size-10 place-items-center rounded-full border border-line bg-card hover:border-ink" aria-label={`Notifications${unread ? t(` (${unread} non lue${unread > 1 ? "s" : ""})`, ` (${unread} unread)`) : ""}`} title="Notifications">
        <Bell className="size-4" aria-hidden />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-signal px-1 text-[10px] font-bold text-signal-ink">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div ref={fenetre} className="fixed inset-x-3 top-[calc(4.25rem+env(safe-area-inset-top))] z-50 max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-card p-2 shadow-soft sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:max-h-96 sm:w-80">
          {!data ? (error ? <p className="p-3 text-sm text-muted">{error}</p> : <div className="skeleton m-1 h-12 rounded-xl" />) : items.length === 0 && <p className="p-3 text-sm text-muted">{t("Aucune notification.", "No notifications.")}</p>}
          {items.map((n) => {
            const dedans = (
              <>
                <span className="flex items-start gap-2 text-sm font-medium">
                  <span className={cx("mt-1.5 size-2 shrink-0 rounded-full", nouvelles.has(n.id) ? TON_DE_NOTIFICATION[n.level] ?? "bg-signal" : "bg-line")} aria-hidden />
                  <span className="min-w-0 break-words">{insecables(n.title)}{nouvelles.has(n.id) && <span className="sr-only">{t(" (nouvelle)", " (new)")}</span>}</span>
                </span>
                {n.body && <span className="mt-0.5 block whitespace-pre-line break-words pl-4 text-xs text-muted">{insecables(n.body)}</span>}
                <span className="mt-1 block pl-4 text-[11px] text-muted">{formatDate(n.created_at)}</span>
              </>
            );
            // Sans projet (l'assistance, le compte), le lien est entier.
            const vers = n.project_id ? `/studio/${n.project_id}/${n.lien || "pilote"}` : n.lien?.startsWith("/") ? n.lien : null;
            return vers
              ? <Link key={n.id} href={vers} onClick={() => setOpen(false)} className="block rounded-xl p-3 hover:bg-paper-2">{dedans}</Link>
              : <div key={n.id} className="rounded-xl p-3">{dedans}</div>;
          })}
        </div>
      )}
    </div>
  );
}

/** Sélecteur de langue compact pour l'en-tête sur téléphone (un seul bouton : bascule FR ↔ EN). */
/** Menu de l'en-tête sur téléphone et tablette (le menu latéral n'y est pas affiché) : compte, tutoriels, déconnexion. */
export function MobileMenu({ tab, business, isAdmin, billing, onCustomize }: { tab: string; business?: "products" | "services"; isAdmin: boolean; billing: BillingView | null; /** Téléphone : ouvre « Personnaliser » depuis ce menu, l'en-tête garde la place du titre. */ onCustomize?: () => void }) {
  const t = useT(), deconnecter = useDeconnexion();
  const [open, setOpen] = useState(false);
  // Le lecteur de tutoriels s'ouvre dans un portail : un clic dedans ne ferme pas le menu (il le démonterait).
  const box = useFermeture(open, () => setOpen(false)), fenetre = useDansLEcran<HTMLDivElement>(open, 120);
  const item = "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink-2 hover:bg-paper-2 hover:text-ink";
  return (
    <div ref={box} className="relative lg:hidden">
      <button type="button" data-open-menu onClick={() => setOpen((v) => !v)} className="grid size-10 place-items-center rounded-full border border-line bg-card" aria-expanded={open} aria-haspopup="menu" aria-label={t("Menu : compte, tutoriels, déconnexion", "Menu: account, tutorials, sign out")}>
        <MoreHorizontal className="size-4" />
      </button>
      {open && (
        <div ref={fenetre} role="menu" className="absolute right-0 top-full z-50 mt-2 grid w-64 gap-0.5 rounded-2xl border border-line bg-card p-1.5 shadow-soft">
          {/* Téléphone : l'utilisation de l'IA du forfait, en tête du menu (l'en-tête n'a pas la place). */}
          {billing?.ai && <div onClick={() => setOpen(false)} className="mb-1 border-b border-line px-3 pb-3 pt-2"><AiUsageBar billing={billing} variant="full" /></div>}
          <Link role="menuitem" href="/studio" onClick={() => setOpen(false)} className={item}><LayoutGrid className="size-4 shrink-0" /> {t("Mes projets", "My projects")}</Link>
          <Link role="menuitem" href="/studio/compte" onClick={() => setOpen(false)} className={item}><Settings className="size-4 shrink-0" /> {t("Mon compte", "My account")}</Link>
          <TutorialsMenuLink tab={tab} business={business} />
          {isAdmin && <Link role="menuitem" href="/admin" onClick={() => setOpen(false)} className={item}><Shield className="size-4 shrink-0" /> {t("Administration", "Admin")}</Link>}
          {onCustomize && <button role="menuitem" type="button" onClick={() => { setOpen(false); onCustomize(); }} className={cx(item, "text-left sm:hidden")}><SlidersHorizontal className="size-4 shrink-0" /> {t("Personnaliser l'interface", "Customise the interface")}</button>}
          <div className="flex items-center justify-between px-3 py-1.5 text-sm text-ink-2 sm:hidden">{t("Langue", "Language")}<LangSwitch large /></div>
          {/* Un trait droit, à part : posé sur le bouton, il se recourbait avec ses coins. */}
          <span className="mx-3 my-1 h-px bg-line" aria-hidden />
          <button role="menuitem" type="button" onClick={deconnecter} className={cx(item, "text-left")}><LogOut className="size-4 shrink-0" /> {t("Déconnexion", "Log out")}</button>
        </div>
      )}
    </div>
  );
}

const plier = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** La ligne choisie d'avance : celle dont le nom porte le mot tapé, avant celles qui n'en parlent que dans leur explication (« vidéo » puis Entrée ouvrait l'Atelier). */
export const ligneDAvance = (noms: readonly string[], q: string): number => Math.max(0, q.trim() ? noms.findIndex((n) => plier(n).includes(plier(q.trim()))) : 0);

/**
 * Recherche rapide (Ctrl+K ou ⌘K) : taper quelques lettres pour aller à un espace du projet, à un autre projet, au
 * compte ou aux tutoriels. Flèches pour choisir, Entrée pour ouvrir, Échap pour fermer.
 */
export function QuickSearch({ projectId, business }: { projectId: string; business?: "products" | "services" }) {
  const t = useT();
  const { lang } = useLang();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [choisie, setSel] = useState<number | null>(null);
  const { data } = useApi<{ projects: { id: string; name: string }[] }>(open ? "/api/projects" : null);
  // Les mêmes espaces que le menu : jamais « Biens » ou « Carte » pour un métier qui ne s'en sert pas (sauf celui où l'on est).
  const ctx = navCtx(useProject().data), ici = usePathname().split("/")[3];
  // Lu après l'affichage : le serveur ne connaît pas l'ordinateur du client.
  const [touche, setTouche] = useState("Ctrl K");
  useEffect(() => { if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) setTouche("⌘ K"); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (open) (setQ(""), setSel(null));
  }, [open]);
  // Échap ferme la recherche où que soit le curseur (pas seulement dans le champ).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key !== "Escape") return; e.preventDefault(); setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const items = [
    ...TABS.filter((x) => x.id === ici || spaceVisible(x.id, ctx)).map((x) => ({ key: x.id, label: tabLabel(x, lang, business), group: t("Espaces du projet", "Project spaces"), href: `/studio/${projectId}/${x.id}`, Icon: tabIcon(x, business), hint: spacePurpose(x.id, lang, business) })),
    ...(data?.projects ?? []).filter((x) => x.id !== projectId).map((x) => ({ key: x.id, label: x.name, group: t("Autres projets", "Other projects"), href: `/studio/${x.id}/pilote`, Icon: Store, hint: null as string | null })),
    { key: "all", label: t("Tous mes projets", "All my projects"), group: t("Compte", "Account"), href: "/studio", Icon: LayoutGrid, hint: null },
    { key: "account", label: t("Mon compte et forfait", "My account and plan"), group: t("Compte", "Account"), href: "/studio/compte", Icon: Settings, hint: null },
  ].filter((x) => !q.trim() || plier(`${x.label} ${x.hint ?? ""}`).includes(plier(q.trim())));
  const sel = choisie ?? ligneDAvance(items.map((x) => x.label), q);
  // La ligne choisie avec les flèches reste sous les yeux : au-delà de la fenêtre, on ne voyait plus où l'on était.
  const liste = useRef<HTMLUListElement>(null);
  useEffect(() => { liste.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [sel, q]);
  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-card text-sm text-muted hover:border-ink hover:text-ink md:flex md:w-auto md:items-center md:gap-2 md:px-3" aria-label={t(`Recherche rapide (${touche})`, `Quick search (${touche})`)} title={t("Aller à un espace ou à un projet", "Go to a space or a project")} data-quick-search>
        <Search className="size-4" /> <span className="ss-tool-mots hidden whitespace-nowrap xl:inline">{t("Aller à…", "Go to…")}</span> <kbd className="ss-tool-mots hidden whitespace-nowrap rounded border border-line px-1.5 text-[10px] xl:inline">{touche}</kbd>
      </button>
      {/* Rendue hors de l'en-tête : son flou d'arrière-plan (backdrop-filter) confinerait sinon le fond sombre à la barre du haut. */}
      {open && createPortal(
        <div className="fixed inset-0 z-[90] grid place-items-start justify-center bg-black/40 px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label={t("Recherche rapide", "Quick search")} onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-card shadow-soft">
            <div className="flex items-center gap-2 border-b border-line px-4">
              <Search className="size-4 text-muted" />
              <input
                autoFocus
                value={q}
                onChange={(e) => (setQ(e.target.value), setSel(null))}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") (e.preventDefault(), setSel(Math.min(items.length - 1, sel + 1)));
                  else if (e.key === "ArrowUp") (e.preventDefault(), setSel(Math.max(0, sel - 1)));
                  else if (e.key === "Enter" && items[sel]) go(items[sel].href);
                }}
                placeholder={t("Chercher : logo, devis…", "Search: logo, quote…")}
                className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none focus-visible:!outline-none"
                aria-label={t("Rechercher", "Search")}
              />
              <button type="button" onClick={() => setOpen(false)} className="flex h-8 items-center gap-1.5 rounded-full px-2 text-xs text-muted hover:bg-paper-2 hover:text-ink" aria-label={t("Fermer la recherche", "Close search")} data-quick-search-close>
                <X className="size-3.5" /> <span className="hidden sm:inline">{t("Fermer", "Close")}</span> <kbd className="hidden rounded border border-line px-1 text-[10px] sm:inline">{t("Échap", "Esc")}</kbd>
              </button>
            </div>
            <ul ref={liste} className="max-h-[50vh] overflow-y-auto p-1.5" role="listbox">
              {items.length === 0 && <li className="p-3 text-sm text-muted">{t("Aucun résultat.", "No results.")}</li>}
              {items.map((x, i) => (
                <li key={`${x.group}-${x.key}`} role="option" aria-selected={i === sel}>
                  {(i === 0 || items[i - 1].group !== x.group) && <p className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-[.14em] text-muted">{x.group}</p>}
                  <button type="button" onMouseMove={() => i !== sel && setSel(i)} onClick={() => go(x.href)} className={cx("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm", i === sel ? "bg-paper-2 text-ink" : "text-ink-2")}>
                    <x.Icon className="size-4 shrink-0" />
                    <span className="min-w-0">
                      <span className="block break-words">{insecables(x.label)}</span>
                      {x.hint && <span className="block break-words text-xs text-muted">{insecables(x.hint)}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

/** La largeur de chaque onglet quand ce n'est pas 6xl : la phrase qui l'ouvre s'aligne sur ce qu'il montre, à gauche comme à droite. */
export const LARGEUR_DE_L_ONGLET: Partial<Record<TabId, string>> = { marque: "max-w-none", imprimes: "max-w-none", boutique: "max-w-none", atelier: "max-w-7xl", images: "max-w-7xl", videos: "max-w-7xl", publications: "max-w-7xl", calendrier: "max-w-7xl", publicites: "max-w-7xl", fichiers: "max-w-7xl", blog: "max-w-5xl", prompts: "max-w-5xl", carte: "max-w-5xl", realisations: "max-w-5xl", connexions: "max-w-4xl", "rendez-vous": "max-w-none" };

/**
 * Repère en haut de chaque espace : une ligne discrète qui dit à quoi il sert. S'il manque quelque chose ICI, elle le dit ;
 * jamais une étape d'un autre onglet (22 décembre 2026 : « Choisir le logo » s'affichait partout, même projet fini : la
 * suite du projet se lit sur le tableau de bord et avec SINA). Pas sur le tableau de bord. Masquable (sur cet appareil) ;
 * « Réglages par défaut », dans « Personnaliser l'interface », la fait revenir.
 */
export function SpaceGuide({ tab }: { projectId: string; tab: TabId }) {
  const t = useT();
  const { lang } = useLang();
  const { data } = useProject();
  const [explications, montrer] = useGarde("cadre:explications", "visibles", ["visibles", "hidden"]);
  if (!data || tab === "pilote" || explications === "hidden") return null;
  const purpose = spacePurpose(tab, lang, data.business);
  if (!purpose) return null;
  const ici = etapeDeLEspace(projectProgress({ business: data.business, product: data.product, enVente: data.enVente, videosDuForfait: data.plan ? PLANS[data.plan as PlanId]?.videosParMois : undefined, missingActivity: data.business === "services" ? missingActivity(data.services).length : 0, brand: data.brand, theme: data.theme, siteDeSina: data.siteDeSina, counts: data.counts, posts: data.posts }), tab);
  const hide = () => montrer("hidden");
  return (
    <div className={cx("mx-auto mb-4 flex items-start gap-2 text-sm text-muted", LARGEUR_DE_L_ONGLET[tab] ?? "max-w-6xl")} data-space-guide>
      <p className="min-w-0 flex-1 pt-1">{insecables(purpose)}{ici && <span className="text-ink-2"> {t("À faire ici :", "To do here:")} {(lang === "en" ? ici.action[1] : ici.action[0]).toLowerCase()}.</span>}</p>
      <button type="button" onClick={hide} className="grid size-7 shrink-0 place-items-center rounded-full hover:bg-paper-2 hover:text-ink" aria-label={t("Masquer ces explications", "Hide these explanations")} title={t("Masquer ces explications", "Hide these explanations")}>
        <X className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}

/** Pastille d'un espace dans le menu : questions sans réponse, publications à valider, projet à valider. */
export function spaceBadge(data: ReturnType<typeof useProject>["data"], id: TabId): string | number | null {
  if (!data) return null;
  if (id === "produit") return (data.business === "services" ? missingActivity(data.services).length : 0) + data.product.questions.filter((q) => !q.answer).length || null;
  if (id === "publications") return data.publicationsAFaire || null;
  if (id === "pilote" && data.project.status === "awaiting_validation") return "!";
  return null;
}
