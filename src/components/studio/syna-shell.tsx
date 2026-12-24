"use client";
/**
 * Coquille SINA du Studio (mission #282, lot 1) — présentation « Encre ».
 *
 * Ce qui change : l'habillage (menu des espaces, en-tête, accès à SINA, barre du téléphone).
 * Ce qui ne change pas : les écrans de chaque espace (rendus tels quels, hors du conteneur `.syna-ui`), leurs adresses,
 * la règle `spaceVisible`, les pastilles, la recherche rapide, les tutoriels, les tâches, les notifications, le budget,
 * le forfait, le compte, et la conversation SINA elle-même (le même `SynaThread`, mêmes routes, même fil).
 *
 * Pendant la création d'un projet, sur son tableau de bord, SINA prend la grande place au centre et le tableau de bord
 * se remplit à côté (`building`, disposition « data-focus ») : la conversation est alors le travail du moment. Ailleurs,
 * l'espace de travail reste au centre et SINA en colonne. La disposition ne change que des classes : le fil n'est
 * jamais recréé.
 *
 * L'ancienne pastille noire flottante n'est pas affichée ici : SINA est une colonne repliable à droite, avec un onglet
 * signature quand elle est repliée, et l'onglet « Sina » de la barre basse au téléphone. Si SINA est fermée sur
 * l'installation (`STUDIO_SYNA_AGENT=0`), aucun accès à SINA n'apparaît.
 *
 * Lot 1 bis : deux présentations du MÊME Studio, au choix et à tout moment —
 * - Encre : menu complet, conversation en colonne à côté de l'espace de travail ;
 * - Plein cadre : menu compact, l'espace de travail d'abord, SINA en barre de commande (zone réservée) et en feuille.
 * Le mode ne change que des classes et des positions : l'arbre des écrans, la conversation (`SynaThread`) et la
 * barre de commande ne sont jamais recréés (brouillon, sélection, page, défilement et tâches conservés). Réglages lus
 * et enregistrés par `SynaPrefsProvider` (compte, projet), personnalisation dans `SynaCustomize`, commandes d'affichage
 * locales dans `SynaCommandBar`.
 */
import "@/components/syna/syna.css";
import "./syna-shell.css";
import "./syna-focus.css";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { ChevronDown, LayoutGrid, ListChecks, LogOut, Maximize2, Moon, PanelLeftClose, PanelLeftOpen, PanelRight, Settings, Shield, SlidersHorizontal, Store, Sun, X } from "lucide-react";
import { Badge, cx, Logo, useApi } from "../ui";
import { useAppareilSombre, useClavierMac } from "../appareil";
import { LangSwitch, useLang, useT } from "../i18n";
import { useProject } from "./project-context";
import { TutorialButton, TutorialsMenuLink } from "./tutorial";
import { AiUsageBar, PlanLink, QuotaBanner, useBilling } from "../billing-client";
import { SynaThread } from "./syna-thread";
import { CorrigerPartout } from "./corriger-partout";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";
import { returnToSky } from "./constellation-navigation";
import { SuiviTaches } from "./suivi-taches";
import { ActiveJobs, MobileMenu, Notifications, ProjectSwitcher, QuickSearch, SpaceGuide, STATUS, TABS, navCtx, spaceBadge, tabCourt, tabIcon, tabLabel, tabsOf, useDeconnexion, type TabId } from "./shell";
import { useBrouillon, useGarde } from "./garde";
import { advancedOpen, navSpace, space, spacePurpose, SPACE_GROUPS } from "@/lib/studio-nav";
import { SynaScope, SynaTrigger } from "@/components/syna";
import { convoMax, resolveSynaPrefs, SYNA_CONVO_WIDTH, type ResolvedSynaPrefs } from "@/lib/syna-ui/preferences";
import { ORDINATEUR, SynaPrefsProvider, useAfficher, useOptionalSynaPrefs, useSynaPrefs, type StoredSynaPrefs } from "./syna-prefs";
import { SynaCustomize } from "./syna-customize";
import { SynaCommandBar, type SynaCommandFeedback } from "./syna-command";

/** Réglages de présentation effectifs (compte, projet, défaut). Hors fournisseur (rendu isolé) : valeurs par défaut. */
export function useSynaShellPrefs(): ResolvedSynaPrefs {
  return useOptionalSynaPrefs()?.resolved ?? resolveSynaPrefs();
}

/**
 * « [ » replie le menu ; Alt + 1 à 9 ouvre un espace. Sur un clavier français, « [ » se fait avec AltGr (que Windows annonce comme Ctrl + Alt) ou Alt + Maj
 * (Mac), et la rangée du haut écrit « & é " » : c'est la touche qui compte, pas son signe.
 */
export function toucheDuMenu(e: Pick<KeyboardEvent, "key" | "code" | "altKey" | "ctrlKey" | "metaKey">): "replier" | number | null {
  if (e.metaKey) return null;
  if (e.key === "[") return e.altKey || !e.ctrlKey ? "replier" : null;
  const n = e.altKey && !e.ctrlKey ? /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1] : undefined;
  return n ? Number(n) : null;
}

/** Les panneaux du cadre ouverts en ce moment, le dernier ouvert en dernier. */
const ouverts: RefObject<HTMLElement | null>[] = [];

/** Dialogue accessible : focus à l'ouverture, Échap pour fermer, Tab qui reste dedans (si modal), focus rendu à la fermeture. */
function useDialogFocus(open: boolean, box: RefObject<HTMLElement | null>, close: () => void, modal: boolean, initial?: () => HTMLElement | null | undefined, restore?: () => HTMLElement | null) {
  const returnTo = useRef<HTMLElement | null>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    returnTo.current = document.activeElement as HTMLElement | null;
    // À côté du travail (rien n'est recouvert), le focus n'est donné qu'à l'endroit demandé : jamais un bouton au hasard,
    // qui s'affichait entouré à chaque arrivée sur une page.
    // Une fenêtre qui recouvre tout le prend elle-même : « Constellation » s'affichait entouré à chaque arrivée au téléphone.
    const target = initial?.() ?? null;
    if (target) target.focus();
    else if (modal && box.current) { box.current.tabIndex = -1; box.current.focus({ preventScroll: true }); }
    const previous = document.body.style.overflow;
    if (modal) document.body.style.overflow = "hidden";
    ouverts.push(box);
    const onKey = (e: KeyboardEvent) => {
      // Une fenêtre ouverte par-dessus prend la touche pour elle : le panneau posé à côté ne se ferme pas avec elle.
      if (e.key === "Escape") {
        if (e.defaultPrevented || (!modal && document.querySelector('[role="dialog"][aria-modal="true"]'))) return;
        // Une touche ne ferme qu'un panneau : celui où il écrit, sinon le dernier ouvert (« Personnaliser » restait, et SINA se fermait derrière). Un accord de
        // dépense ouvert par-dessus passe avant tous ; un champ de la page garde sa touche.
        const ou = e.target as HTMLElement | null, dedans = ouverts.find((x) => x.current?.contains(ou));
        if ((dedans ?? ouverts.at(-1)) !== box || document.querySelector('[role="dialog"][data-rang]') || (!dedans && ou?.matches?.("input,textarea,select,[contenteditable]"))) return;
        e.preventDefault(); e.stopPropagation(); closeRef.current(); return;
      }
      if (e.key !== "Tab" || !modal) return;
      const items = Array.from(box.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),textarea:not(:disabled),select:not(:disabled),summary,[tabindex="0"]') ?? []).filter((el) => el.getClientRects().length);
      const first = items[0], last = items.at(-1);
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      ouverts.splice(ouverts.indexOf(box), 1);
      window.removeEventListener("keydown", onKey);
      const back = returnTo.current;
      if (back && document.contains(back) && back !== document.body) back.focus();
      // Le bouton d'origine a pu être remplacé (onglet signature remis à la fermeture) : on le retrouve après le rendu.
      else if (restore) requestAnimationFrame(() => restore()?.focus());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, modal]);
}

function useMedia(query: string): boolean {
  const [match, setMatch] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(query), update = () => setMatch(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, [query]);
  return match;
}

/** Feuille du bas (téléphone, tablette) : tous les espaces, ou le suivi des tâches. */
function Sheet({ label, onClose, children, id }: { label: string; onClose: () => void; children: ReactNode; id: string }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  useDialogFocus(true, box, onClose, true);
  return (
    <div className="ss-sheet-layer" role="dialog" aria-modal="true" aria-label={label} id={id}>
      <button type="button" className="ss-scrim" aria-label={t("Fermer", "Close")} tabIndex={-1} onClick={onClose} />
      <div className="ss-sheet" ref={box}>
        <div className="ss-sheet-h">
          <span className="ss-grip" aria-hidden="true" />
          <p className="sy-title ss-sheet-t">{label}</p>
          <button type="button" className="ss-icon-btn" onClick={onClose} aria-label={t("Fermer", "Close")}><X className="size-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Hauteur cachée par le clavier virtuel (téléphone) : la barre de commande et la feuille SINA restent au-dessus. */
function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => { vv.removeEventListener("resize", update); vv.removeEventListener("scroll", update); };
  }, []);
  return inset;
}

/** Clair / sombre en un clic (enregistré dans les réglages ; « Personnaliser » propose aussi « comme l'appareil »). */
function AppearanceToggle({ className }: { className?: string }) {
  const t = useT();
  const p = useSynaPrefs();
  const appareil = useAppareilSombre();
  const dark = p.appearance === "dark" || (p.appearance === "auto" && appareil);
  return (
    <button type="button" className={cx("ss-icon-btn ss-outline", className)} onClick={() => p.update({ appearance: dark ? "light" : "dark" })} aria-label={dark ? t("Passer en clair", "Switch to light") : t("Passer en sombre", "Switch to dark")} title={dark ? t("Passer en clair", "Switch to light") : t("Passer en sombre", "Switch to dark")}>
      {dark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
    </button>
  );
}

/**
 * Le choix d'affichage, dans l'en-tête, sur un ordinateur (ailleurs, rien ne tient « à côté » : le choix est dans « Personnaliser »). Un bouton n'est enfoncé que si
 * c'est vraiment ce qu'on voit : SINA refermée, « SINA à côté » se presse de nouveau et la rouvre.
 */
function ModeSwitch({ aCote }: { aCote: boolean }) {
  const t = useT();
  const p = useSynaPrefs(), afficher = useAfficher();
  const isMac = useClavierMac();
  const key = isMac ? "⌘ Maj M" : "Ctrl Maj M";
  return (
    <div className="ss-modeswitch" role="group" aria-label={t(`Mode d'affichage (${key})`, `Display mode (${key.replace("Maj", "Shift")})`)}>
      <button type="button" aria-pressed={aCote} onClick={() => afficher("encre")} title={t("SINA à côté : la conversation à côté de votre travail", "SINA alongside: the conversation next to your work")} aria-label={t("SINA à côté", "SINA alongside")}><PanelRight className="ss-mode-dessin size-4" aria-hidden /><span className="ss-mode-mots">{t("SINA à côté", "SINA alongside")}</span></button>
      <button type="button" aria-pressed={p.resolved.mode === "plein"} onClick={() => afficher("plein")} title={t("Grand écran : votre travail prend toute la place, SINA en barre en bas", "Full screen: your work takes all the room, SINA in a bar at the bottom")} aria-label={t("Grand écran", "Full screen")}><Maximize2 className="ss-mode-dessin size-4" aria-hidden /><span className="ss-mode-mots">{t("Grand écran", "Full screen")}</span></button>
    </div>
  );
}

/** La coquille SINA, avec ses réglages lus sur le serveur (`initialPrefs`) : aucun clignotement au chargement. */
export function SynaStudioShell({ projectId, children, initialPrefs = null, building = false }: { projectId: string; children: ReactNode; initialPrefs?: StoredSynaPrefs | null; /** SINA construit encore le projet avec le client. */ building?: boolean }) {
  return (
    <SynaPrefsProvider projectId={projectId} initial={initialPrefs}>
      <ShellInner projectId={projectId} building={building}>{children}</ShellInner>
    </SynaPrefsProvider>
  );
}

function ShellInner({ projectId, children, building }: { projectId: string; children: ReactNode; building: boolean }) {
  const t = useT();
  const { lang } = useLang();
  const pathname = usePathname();
  const router = useRouter(), deconnecter = useDeconnexion();
  const tab = (pathname.split("/")[3] ?? "pilote") as TabId;
  const { data } = useProject();
  const prefsCtx = useSynaPrefs();
  const prefs = prefsCtx.resolved;
  const agentUi = useAgentUi();
  // Création en cours, sur le tableau de bord : SINA au centre, en grand, le tableau de bord à côté (voir l'en-tête).
  const focus = agentUi && building && tab === "pilote";
  const mode = focus ? "encre" : prefs.mode;
  const plein = mode === "plein";
  // Les conteneurs suivent l'apparence du Studio (posée sur la page par les réglages) : jamais deux thèmes mélangés.
  const scopePrefs: ResolvedSynaPrefs = { ...prefs, mode, appearance: "auto" };
  const { open, setOpen, offer } = useAgentPanel();
  const status = data ? (STATUS[data.project.status] ?? STATUS.draft) : null;
  const { data: me } = useApi<{ user: { role: string; email: string } }>("/api/me");
  const { billing } = useBilling({ poll: 15000 });
  const gauge = billing && data && "aiBudget" in data ? { ...billing, ai: data.aiBudget?.usage ?? null, periodEnd: data.aiBudget?.renewsAt ?? billing.periodEnd } : billing;
  const business = data?.business;
  const ctx = navCtx(data);
  const current = TABS.find((x) => x.id === tab);
  const currentLabel = current ? tabLabel(current, lang, business) : "", court = current ? tabCourt(current, lang, business) : "";
  const group = SPACE_GROUPS.find((g) => g.id === space(navSpace(tab))?.group);
  const badge = (x: TabId) => spaceBadge(data, x);
  const active = data?.active ?? [];
  const running = active.filter((j) => j.status !== "paused");
  const runningText = running.length ? t(`${running.length} tâche${running.length > 1 ? "s" : ""} en cours`, `${running.length} task${running.length > 1 ? "s" : ""} running`) : undefined;

  // ——— Menu des espaces (ordinateur) : replié ou déplié en Encre (mêmes clés d'appareil qu'aujourd'hui), compact en Plein cadre.
  const [menu, plier] = useGarde("cadre:menu", "open", ["open", "folded"]), folded = menu === "folded";
  const [avances, ranger] = useGarde("cadre:avances", "auto", ["auto", "open", "closed"]);
  // Dans l'un de ces outils, le groupe est ouvert ; s'il le replie quand même, il n'y reste que l'endroit où il est (le bouton ne faisait rien).
  const showAdvanced = advancedOpen(tab, avances === "open") && avances !== "closed";
  // Petit ordinateur, tablette couchée, SINA à côté : le menu se fait en icônes le temps qu'elle est là, pour que le travail garde sa place.
  const wide = useMedia(ORDINATEUR), roomy = useMedia("(min-width: 1280px)"), afficher = useAfficher();
  const serre = agentUi && open && wide && !roomy && !plein && !focus;
  const compactNav = folded || plein || serre;
  const toggleFold = () => { if (!plein && !serre) plier(folded ? "open" : "folded"); };
  const toggleAdvanced = () => ranger(showAdvanced ? "closed" : "open");
  const wideRef = useRef(false);
  wideRef.current = wide;
  // Alt+1…9 : les espaces du menu, dans son ordre et tels que ce métier les voit.
  const espaces = SPACE_GROUPS.flatMap((g) => tabsOf(g.id, ctx));
  const keysRef = useRef({ toggleFold, afficher, mode, agentUi, focus, espaces, toggleSyna: () => {} });
  keysRef.current = { toggleFold, afficher, mode, agentUi, focus, espaces, toggleSyna: () => { if (!(focus && wideRef.current)) setOpen(!open); } };
  useEffect(() => {
    // Raccourcis : « [ » replie le menu (Encre), Alt+1…9 change d'espace, Ctrl / ⌘ + Maj + M change de mode,
    // Ctrl / ⌘ + J ouvre ou replie SINA.
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === "m") {
        e.preventDefault();
        if (keysRef.current.focus) return;
        keysRef.current.afficher(keysRef.current.mode === "plein" ? "encre" : "plein");
        return;
      }
      // Ctrl / ⌘ + J : ouvrir ou replier SINA (si elle est ouverte sur l'installation).
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "j" && keysRef.current.agentUi) {
        e.preventDefault();
        keysRef.current.toggleSyna();
        return;
      }
      const touche = typing ? null : toucheDuMenu(e);
      if (touche === "replier") { keysRef.current.toggleFold(); return; }
      const vers = touche && keysRef.current.espaces[touche - 1];
      if (vers) { e.preventDefault(); router.push(`/studio/${projectId}/${vers.id}`); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [projectId, router]);

  // Menu : l'espace actif reste visible, et un fondu signale les espaces plus bas (écrans peu hauts).
  const navRef = useRef<HTMLElement>(null);
  const [more, setMore] = useState({ up: false, down: false });
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const update = () => setMore({ up: nav.scrollTop > 2, down: nav.scrollTop + nav.clientHeight < nav.scrollHeight - 2 });
    nav.querySelector<HTMLElement>("[aria-current=page]")?.scrollIntoView({ block: "nearest" });
    update();
    nav.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { nav.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, [tab, compactNav, showAdvanced, data]);

  // ——— Bascule de mode sans perte de lecture : on retient l'élément en haut de l'écran et on le remet à sa place.
  const anchor = useRef<{ el: Element; top: number } | null>(null);
  useEffect(() => {
    let raf = 0;
    const remember = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const main = document.getElementById("studio-main");
        if (!main) return;
        const headBottom = document.querySelector(".ss-head")?.getBoundingClientRect().bottom ?? 0;
        const el = [...main.querySelectorAll("*")].find((x) => { const r = x.getBoundingClientRect(); return r.height > 0 && r.bottom > headBottom + 4; });
        anchor.current = el ? { el, top: el.getBoundingClientRect().top } : null;
      });
    };
    remember();
    window.addEventListener("scroll", remember, { passive: true });
    window.addEventListener("resize", remember);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", remember); window.removeEventListener("resize", remember); };
  }, []);
  // Dernier champ qui a eu le focus (le navigateur le perd quand un champ est masqué par le changement de mode).
  const lastFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const onIn = (e: FocusEvent) => { lastFocus.current = e.target as HTMLElement; };
    document.addEventListener("focusin", onIn);
    return () => document.removeEventListener("focusin", onIn);
  }, []);
  const [announce, setAnnounce] = useState("");
  const firstMode = useRef(true);
  useLayoutEffect(() => {
    if (firstMode.current) { firstMode.current = false; return; }
    const a = anchor.current;
    if (a && document.contains(a.el) && window.scrollY > 0) window.scrollBy(0, a.el.getBoundingClientRect().top - a.top);
    // Le champ qui avait le focus a pu changer de place (barre de commande) : le focus suit, texte et curseur compris.
    const f = document.activeElement as HTMLElement | null;
    if (lastFocus.current?.matches("[data-syna-command]") && (!f || f === document.body || !f.getClientRects().length || f === lastFocus.current)) {
      const cmd = [...document.querySelectorAll<HTMLInputElement>("[data-syna-command]")].find((x) => x.getClientRects().length);
      if (cmd && cmd !== f) { cmd.focus(); cmd.setSelectionRange(cmd.value.length, cmd.value.length); }
    }
    setAnnounce(mode === "plein" ? t("Grand écran", "Full screen") : t("SINA à côté", "SINA alongside"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // ——— SINA : en colonne à côté du travail sur tout ordinateur (Encre), en grand au centre pendant la création. En Plein cadre, une feuille : à côté dès 1280 px,
  // par-dessus avant. Au téléphone et sur une tablette debout, par-dessus.
  const focusWide = focus && wide;
  const docked = roomy || (wide && !plein);
  const [mounted, setMounted] = useState(false);
  // Avant d'avoir mesuré l'écran : ce que dit le réglage, sans clignoter.
  const [mesure, setMesure] = useState(false);
  useEffect(() => { if (wide || !window.matchMedia(ORDINATEUR).matches) setMesure(true); }, [wide]);
  const aCote = !plein && (!agentUi || (mesure ? open : prefs.panel === "pinned"));
  const pinnedRef = useRef(prefs.panel);
  pinnedRef.current = prefs.panel;
  useEffect(() => { setOpen(false); setMounted(false); }, [projectId, setOpen]);
  // « Ouverte à l'arrivée » : à l'ordinateur seulement (ailleurs, l'espace de travail d'abord).
  // En grand écran, l'espace de travail prend toute la place : SINA attend dans sa barre en bas, et s'ouvre quand il lui écrit.
  useEffect(() => { if (agentUi && wide && (plein || pinnedRef.current === "pinned")) setOpen(!plein); }, [agentUi, wide, plein, projectId, setOpen]);
  // Création en cours : la conversation s'ouvre d'elle-même sur le tableau de bord (téléphone compris). En quittant le
  // tableau de bord là où elle passerait par-dessus, elle se replie pour ne pas recouvrir l'espace ouvert.
  const wasFocus = useRef(false);
  useEffect(() => {
    if (focus) setOpen(true);
    else if (wasFocus.current && !(wideRef.current && pinnedRef.current === "pinned")) setOpen(false);
    wasFocus.current = focus;
  }, [focus, projectId, setOpen]);
  useEffect(() => { if (open) setMounted(true); }, [open]);
  // Pendant la création, sur un ordinateur, elle est le travail du moment : une commande (« Replie SINA ») ne la cache pas ici.
  useEffect(() => { if (focusWide && !open) setOpen(true); }, [focusWide, open, setOpen]);
  const panel = useRef<HTMLElement>(null);
  const close = () => { if (!focusWide) setOpen(false); };
  const kb = useKeyboardInset();
  useDialogFocus(agentUi && open, panel, close, !docked, // À la souris seulement : sur une tablette, le clavier de l'écran s'ouvrirait tout seul.
    () => (docked && !window.matchMedia("(pointer: coarse)").matches ? panel.current?.querySelector<HTMLElement>("textarea:not(:disabled)") : null),
    () => [...document.querySelectorAll<HTMLElement>('[aria-controls="syna-panel"], [data-syna-command]')].find((b) => b.getClientRects().length) ?? null);

  // Largeur de la conversation : réglage, ou en direct pendant qu'on glisse le bord.
  const [dragW, setDragW] = useState<number | null>(null);
  const convoW = dragW ?? prefs.convoWidth;
  const clampW = (w: number) => Math.min(convoMax(window.innerWidth), Math.max(SYNA_CONVO_WIDTH.min, Math.round(w / SYNA_CONVO_WIDTH.step) * SYNA_CONVO_WIDTH.step));
  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => setDragW(clampW(window.innerWidth - ev.clientX - (plein ? 16 : 0)));
    const finir = () => { handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", up); handle.removeEventListener("pointercancel", finir); setDragW(null); };
    const up = (ev: PointerEvent) => {
      finir();
      const w = clampW(window.innerWidth - ev.clientX - (plein ? 16 : 0));
      if (w !== prefs.convoWidth) prefsCtx.update({ convoWidth: w });
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    // Geste repris par l'appareil (écran tactile, notification) : le bord revient à sa place au lieu de rester accroché au doigt.
    handle.addEventListener("pointercancel", finir);
  };
  const keyResize = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowLeft" ? SYNA_CONVO_WIDTH.step : e.key === "ArrowRight" ? -SYNA_CONVO_WIDTH.step : e.key === "Home" ? -999 : e.key === "End" ? 999 : 0;
    if (!step) return;
    e.preventDefault();
    prefsCtx.update({ convoWidth: clampW(clampW(prefs.convoWidth) + step) });
  };

  // ——— Téléphone : feuilles « Espaces » et « Suivi », fermées à chaque changement de page. Panneau « Personnaliser ».
  const [sheet, setSheet] = useState<null | "spaces" | "suivi">(null);
  const [customize, setCustomize] = useState(false);
  useEffect(() => { setSheet(null); setCmdFeedback(null); }, [pathname]);
  const customBox = useRef<HTMLDivElement>(null);
  useDialogFocus(customize, customBox, () => setCustomize(false), !wide, undefined, () => [...document.querySelectorAll<HTMLElement>("[data-open-customize],[data-open-menu]")].find((x) => x.offsetParent) ?? null);
  const navLink = (x: (typeof TABS)[number], compact: boolean) => {
    const Icon = tabIcon(x, business);
    const b = badge(x.id);
    const label = tabLabel(x, lang, business);
    const here = navSpace(tab) === x.id;
    return (
      <Link key={x.id} href={`/studio/${projectId}/${x.id}`} aria-current={here ? "page" : undefined} aria-label={compact ? label : undefined} title={compact ? label : (spacePurpose(x.id, lang, business) ?? undefined)} className="ss-link" data-space={x.id}>
        <Icon className="ss-link-i" aria-hidden />
        {!compact && <span className="ss-link-l">{label}</span>}
        {b !== null && (compact ? <span className="ss-dot" aria-hidden /> : <span className="ss-badge">{b}<span className="sy-sr">{t(" à traiter", " to handle")}</span></span>)}
      </Link>
    );
  };

  const spacesList = (compact: boolean, onPick?: () => void) => SPACE_GROUPS.map((g) => {
    const shut = !compact && g.folded && !showAdvanced && !onPick;
    const tous = tabsOf(g.id, ctx), items = shut ? tous.filter((x) => x.id === navSpace(tab)) : tous;
    if (!tous.length) return null;
    const waiting = shut ? tous.filter((x) => !items.includes(x) && badge(x.id) !== null).length : 0;
    return (
      <div key={g.id} className="ss-group" data-nav-group={g.id} onClick={onPick ? (e) => { if ((e.target as HTMLElement).closest("a")) onPick(); } : undefined}>
        {compact ? <span className="ss-rule" aria-hidden /> : g.folded && !onPick ? (
          <button type="button" className="ss-group-l ss-group-btn" onClick={toggleAdvanced} aria-expanded={!shut} data-nav-advanced>
            <span>{t(...g.label)}</span>
            {waiting > 0 && <span className="ss-dot" aria-hidden />}
            <ChevronDown className={cx("size-3.5 transition-transform", !shut && "rotate-180")} aria-hidden />
          </button>
        ) : <p className="ss-group-l">{t(...g.label)}</p>}
        {items.length > 0 && <div className={onPick ? "ss-grid" : undefined}>{items.map((x) => navLink(x, compact))}</div>}
      </div>
    );
  });

  // Barre de commande : un seul texte partagé entre ses deux places (bas de l'écran en Plein cadre, haut de la colonne en Encre).
  const [cmdValue, setCmdValue] = useState("");
  useBrouillon(`barre:${projectId}`, { depart: "", valeur: cmdValue, modifie: !!cmdValue.trim(), remettre: setCmdValue });
  const [cmdFeedback, setCmdFeedback] = useState<SynaCommandFeedback>(null);
  const openSyna = () => { setSheet(null); setOpen(true); };
  const synaColumnOpen = agentUi && open && docked;
  // Un seul endroit où lui écrire : la barre du bas s'efface quand la conversation est ouverte à côté.
  const barreEnBas = plein && !synaColumnOpen;
  // Ce qu'il y écrivait la suit : il le retrouve dans la conversation, jamais caché avec la barre.
  const barreAvant = useRef(barreEnBas);
  useEffect(() => {
    if (barreAvant.current && !barreEnBas && agentUi && cmdValue.trim()) { offer({ projectId, text: cmdValue.trim() }); setCmdValue(""); }
    barreAvant.current = barreEnBas;
  }, [barreEnBas]); // eslint-disable-line react-hooks/exhaustive-deps
  const sideW = compactNav ? 72 : 252;
  // Espace de travail jamais recouvert : place réservée pour la barre de commande (Plein cadre) et pour SINA ouverte à côté.
  const mainStyle: CSSProperties = {
    // Où se pose une barre de boutons qui suit la page : au-dessus du menu du téléphone ou de la barre de commande, jamais dessous.
    ["--ss-bas" as string]: barreEnBas ? `calc(${wide ? 100 : 84}px + env(safe-area-inset-bottom, 0px))` : wide ? "12px" : "calc(80px + env(safe-area-inset-bottom, 0px))",
    ...(barreEnBas ? { paddingBottom: `calc(${wide ? 112 : 96}px + env(safe-area-inset-bottom, 0px))` } : {}),
    ...(plein && synaColumnOpen ? { paddingRight: convoW + 40 } : {}),
  };
  const openCustomize = (
    <button type="button" className="ss-icon-btn ss-outline" data-open-customize onClick={() => setCustomize(true)} aria-haspopup="dialog" aria-expanded={customize} aria-controls="ss-customize" aria-label={t("Personnaliser l'interface", "Customise the interface")} title={t("Personnaliser l'interface", "Customise the interface")}>
      <SlidersHorizontal className="size-4" aria-hidden />
    </button>
  );

  return (
    <div
      data-studio-workspace
      data-syna-shell={mode}
      data-focus={focus ? "" : undefined}
      className={cx("ss-root min-h-dvh lg:grid", compactNav ? "lg:grid-cols-[72px_minmax(0,1fr)_auto]" : "lg:grid-cols-[252px_minmax(0,1fr)_auto]")}
      style={{ ["--ss-side-w" as string]: `${sideW}px` } as CSSProperties}
    >
      {/* Menu des espaces (ordinateur) */}
      <SynaScope prefs={scopePrefs} lang={lang} className="ss-side-scope hidden lg:block">
        <aside className="ss-side" data-folded={compactNav ? "" : undefined} aria-label={t("Studio", "Studio")}>
          <div className="ss-side-top">
            <Link href="/" className="ss-brand" aria-label={t("Accueil E-COM STUDIO IA", "E-COM STUDIO IA home")}><Logo compact={compactNav} /></Link>
            {!plein && !serre && (
              <button type="button" onClick={toggleFold} className="ss-icon-btn" aria-label={folded ? t("Déplier le menu", "Expand menu") : t("Replier le menu", "Collapse menu")} aria-expanded={!folded} title={folded ? t("Déplier le menu ([)", "Expand menu ([)") : t("Replier le menu ([)", "Collapse menu ([)")}>
                {folded ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
              </button>
            )}
          </div>
          {compactNav ? (
            <Link href="/studio" title={`${data?.brand?.name ?? data?.project.name ?? ""} · ${t("tous mes projets", "all my projects")}`} className="ss-cover">
              {data?.coverUrl ? <img src={data.coverUrl} alt="" /> : <Store className="size-4" />}
            </Link>
          ) : <div className="ss-switcher"><ProjectSwitcher current={projectId} /></div>}
          <div className="ss-nav-wrap" data-more-up={more.up ? "" : undefined} data-more-down={more.down ? "" : undefined}>
            <nav ref={navRef} className="ss-nav" aria-label={t("Espaces du projet", "Project spaces")}>{spacesList(compactNav)}</nav>
            {more.down && <ChevronDown className="ss-more" aria-hidden />}
          </div>
          <div className="ss-side-foot">
            {!compactNav && <div className="ss-prefs"><LangSwitch /><AppearanceToggle className="shrink-0" /></div>}
            <TutorialsMenuLink tab={tab} business={business} folded={compactNav} />
            <Link href="/studio/compte" className="ss-foot-link" title={compactNav ? t("Mon compte", "My account") : undefined} aria-label={compactNav ? t("Mon compte", "My account") : undefined}><Settings className="size-4 shrink-0" />{!compactNav && <span>{t("Mon compte", "My account")}</span>}</Link>
            {me?.user.role === "admin" && <Link href="/admin" className="ss-foot-link" title={compactNav ? t("Administration", "Admin") : undefined} aria-label={compactNav ? t("Administration", "Admin") : undefined}><Shield className="size-4 shrink-0" />{!compactNav && <span>{t("Administration", "Admin")}</span>}</Link>}
            <button type="button" onClick={deconnecter} className="ss-foot-link" title={compactNav ? t("Déconnexion", "Log out") : undefined} aria-label={compactNav ? t("Déconnexion", "Log out") : undefined}><LogOut className="size-4 shrink-0" />{!compactNav && <span>{t("Déconnexion", "Log out")}</span>}</button>
          </div>
        </aside>
      </SynaScope>

      {/* Espace de travail : les écrans actuels, tels quels */}
      <div className="ss-work min-w-0">
        <SynaScope prefs={scopePrefs} lang={lang} className="ss-head-scope" style={plein && synaColumnOpen ? { paddingRight: convoW + 32 } : undefined}>
          <header className="ss-head">
            <Link href="/studio" className="ss-head-logo lg:hidden" aria-label={t("Mes projets", "My projects")}><Logo compact /></Link>
            <div className="ss-head-t">
              <p className="sy-eyebrow ss-crumb">
                {data ? <span className="ss-crumb-p">{data.brand?.name ?? data.project.name}</span> : <span className="skeleton inline-block h-3 w-24 rounded" aria-hidden />}
                {group && <span className="ss-crumb-g">{t(...group.label)}</span>}
              </p>
              <div className="ss-title-row">
                <h1 className="ss-h1">{court !== currentLabel ? <><span className="sm:hidden">{court}</span><span className="hidden sm:inline">{currentLabel}</span></> : currentLabel}</h1>
                {building ? null : status ? <span className="ss-title-status hidden sm:inline-flex"><Badge tone={status.tone} dot>{lang === "en" ? status.labelEn : status.label}</Badge></span> : <span className="ss-title-status skeleton hidden h-6 w-24 rounded-full sm:inline-flex" aria-hidden />}
                {!focus && <span className="ss-title-mode hidden lg:inline-flex"><ModeSwitch aCote={aCote} /></span>}
              </div>
            </div>
            <div className="ss-tools">
              <QuickSearch projectId={projectId} business={business} />
              <TutorialButton tab={tab} business={business} />
              <ActiveJobs />
              <AiUsageBar billing={gauge} />
              <PlanLink billing={billing} className="ss-tool-plan" />
              <Notifications />
              <div className="hidden shrink-0 sm:flex lg:hidden"><LangSwitch /></div>
              <span className="hidden shrink-0 sm:flex">{openCustomize}</span>
              <MobileMenu tab={tab} business={business} isAdmin={me?.user.role === "admin"} billing={gauge} onCustomize={() => setCustomize(true)} />
            </div>
          </header>
        </SynaScope>
        <div className="ss-banner"><QuotaBanner billing={billing} /></div>
        <main className="px-4 pb-32 pt-6 sm:px-6 lg:px-8 lg:pb-8" id="studio-main" style={mainStyle}>
          {/* Pendant la construction, c'est SINA qui dit la prochaine étape : pas de second guide à côté. */}
          {!building && <SpaceGuide projectId={projectId} tab={tab} />}
          {!building && <CorrigerPartout projectId={projectId} />}
          {children}
        </main>
      </div>

      {/* SINA : onglet signature, colonne (Encre) ou feuille (Plein cadre) — le même panneau, jamais recréé */}
      {agentUi && (
        <SynaScope prefs={scopePrefs} lang={lang} className={cx("ss-syna-scope", synaColumnOpen && "is-docked")} style={{ ["--sy-convo-w" as string]: `${convoW}px`, ["--ss-kb" as string]: `${kb}px` } as CSSProperties}>
          <div className="ss-syna-col">
            {!synaColumnOpen && !plein && (
              <div className="ss-rail hidden lg:block">
                <SynaTrigger variant="rail" expanded={open} controls="syna-panel" status={running.length ? "working" : "idle"} statusText={runningText} onActivate={() => setOpen(!open)} lang={lang} />
              </div>
            )}
            {open && !docked && <button type="button" className="ss-scrim ss-syna-scrim" aria-label={t("Fermer SINA", "Close SINA")} tabIndex={-1} onClick={close} />}
            {(mounted || open) && (
              <aside
                ref={panel}
                id="syna-panel"
                hidden={!open}
                className={cx("ss-panel", docked ? "is-docked" : "is-overlay", tab === "pilote" && "has-sky")}
                role={docked ? "complementary" : "dialog"}
                aria-modal={docked ? undefined : true}
                aria-label={t("SINA — conversation du projet", "SINA — project conversation")}
              >
                {docked && (
                  <div className="ss-resize" role="separator" aria-orientation="vertical" tabIndex={0} aria-valuemin={SYNA_CONVO_WIDTH.min} aria-valuemax={convoMax(window.innerWidth)} aria-valuenow={clampW(convoW)}
                    aria-label={t("Largeur de la conversation (flèches gauche / droite)", "Conversation width (left / right arrows)")} onPointerDown={startDrag} onKeyDown={keyResize} />
                )}
                <div className="ss-panel-h">
                  <span className="ss-panel-mark"><span className="sy-wordmark">Sina</span><span className="sy-small">{focus ? t("on construit ton projet ensemble", "we build your project together") : t("une mémoire pour tout le Studio", "one memory across the Studio")}</span></span>
                  {tab === "pilote" && (
                    <button type="button" className="ss-sky-return" aria-label={t("Retour à la constellation", "Back to constellation")}
                      onClick={() => {
                        close();
                        requestAnimationFrame(() => returnToSky(document.querySelector("section[data-constellation]")));
                      }}>
                      <PanelLeftOpen size={16} aria-hidden />
                      Constellation
                    </button>
                  )}
                  {!focusWide && <button type="button" className="ss-icon-btn" onClick={close} aria-label={t("Replier SINA", "Collapse SINA")} title={t("Replier (Échap)", "Collapse (Esc)")}><X className="size-4" /></button>}
                </div>
                <div className="ss-panel-b"><SynaThread key={projectId} projectId={projectId} compact={!focusWide} confirmation={{ mot: cmdFeedback, dire: setCmdFeedback }} /></div>
              </aside>
            )}
          </div>
        </SynaScope>
      )}

      {/* Plein cadre : barre de commande dans une zone réservée (au-dessus du clavier au téléphone) */}
      <SynaScope prefs={scopePrefs} lang={lang} className="ss-cmd-scope" style={{ ["--ss-side" as string]: `${wide ? sideW : 0}px`, ["--ss-kb" as string]: `${kb}px` } as CSSProperties}>
        {barreEnBas && (
          <div className="ss-cmd-zone" data-mobile-nav={wide ? undefined : ""} data-sina-ouverte={agentUi && open ? "" : undefined}>
            {!wide && (
              <button type="button" className="ss-zone-btn" aria-expanded={sheet === "spaces"} aria-haspopup="dialog" aria-controls="ss-spaces" onClick={() => { setOpen(false); setSheet(sheet === "spaces" ? null : "spaces"); }} aria-label={t("Espaces", "Spaces")}>
                <LayoutGrid className="size-5" aria-hidden />
                {TABS.some((x) => x.id !== navSpace(tab) && badge(x.id) !== null) && <span className="ss-dot ss-zone-dot" aria-hidden />}
              </button>
            )}
            <SynaCommandBar projectId={projectId} agentUi={agentUi} onOpenSyna={openSyna} value={cmdValue} onValue={setCmdValue} feedback={cmdFeedback} onFeedback={setCmdFeedback} working={running.length > 0} workingText={runningText} expanded={agentUi ? open : undefined} />
            {!wide && (
              <button type="button" className="ss-zone-btn" aria-expanded={sheet === "suivi"} aria-haspopup="dialog" aria-controls="ss-suivi" onClick={() => { setOpen(false); setSheet(sheet === "suivi" ? null : "suivi"); }} aria-label={t("Suivi des tâches", "Task tracking")}>
                <ListChecks className="size-5" aria-hidden />
                {active.length > 0 && <span className="ss-count">{active.length}<span className="sy-sr">{t(" tâches", " tasks")}</span></span>}
              </button>
            )}
          </div>
        )}
      </SynaScope>

      {/* Téléphone et tablette (Encre) : Sina · espace actuel · Espaces · Suivi ; feuilles communes aux deux modes */}
      <SynaScope prefs={scopePrefs} lang={lang} className="ss-tab-scope lg:hidden">
        {!plein && (
          <nav className="ss-tabbar" data-mobile-nav aria-label={t("Navigation du Studio", "Studio navigation")}>
            {agentUi && (
              <SynaTrigger variant="tab" expanded={open} controls="syna-panel" current={open} status={running.length ? "working" : "idle"} onActivate={() => { setSheet(null); setOpen(!open); }} lang={lang} />
            )}
            <button type="button" className="ss-tab" aria-current={!open && !sheet ? "page" : undefined} onClick={() => { setSheet(null); setOpen(false); }}>
              {current ? (() => { const Icon = tabIcon(current, business); return <Icon className="size-5" aria-hidden />; })() : <LayoutGrid className="size-5" aria-hidden />}
              <span className="ss-tab-l">{court || t("Aperçu", "Preview")}</span>
            </button>
            <button type="button" className="ss-tab" aria-expanded={sheet === "spaces"} aria-haspopup="dialog" aria-controls="ss-spaces" onClick={() => { setOpen(false); setSheet(sheet === "spaces" ? null : "spaces"); }}>
              <LayoutGrid className="size-5" aria-hidden />
              <span className="ss-tab-l">{t("Espaces", "Spaces")}</span>
              {TABS.some((x) => x.id !== navSpace(tab) && badge(x.id) !== null) && <span className="ss-dot ss-tab-dot" aria-hidden />}
            </button>
            <button type="button" className="ss-tab" aria-expanded={sheet === "suivi"} aria-haspopup="dialog" aria-controls="ss-suivi" onClick={() => { setOpen(false); setSheet(sheet === "suivi" ? null : "suivi"); }}>
              <ListChecks className="size-5" aria-hidden />
              <span className="ss-tab-l">{t("Suivi", "Tasks")}</span>
              {active.length > 0 && <span className="ss-count">{active.length}<span className="sy-sr">{t(" tâches", " tasks")}</span></span>}
            </button>
          </nav>
        )}
        {sheet === "spaces" && (
          <Sheet id="ss-spaces" label={t("Tous les espaces du projet", "All project spaces")} onClose={() => setSheet(null)}>
            <nav className="ss-sheet-nav" aria-label={t("Espaces du projet", "Project spaces")}>{spacesList(false, () => setSheet(null))}</nav>
          </Sheet>
        )}
        {sheet === "suivi" && (
          <Sheet id="ss-suivi" label={t("Suivi des tâches", "Task tracking")} onClose={() => setSheet(null)}>
            <SuiviTaches onFermer={() => setSheet(null)} />
          </Sheet>
        )}
      </SynaScope>

      {/* Personnaliser l'interface */}
      <SynaScope prefs={scopePrefs} lang={lang} className="ss-custom-scope">
        {customize && (
          <>
            {!wide && <button type="button" className="ss-scrim" aria-label={t("Fermer", "Close")} tabIndex={-1} onClick={() => setCustomize(false)} />}
            <div ref={customBox}><SynaCustomize onClose={() => setCustomize(false)} ordinateur={wide} creation={focus} aCote={synaColumnOpen && !focus} /></div>
          </>
        )}
        <p className="sy-sr" role="status" aria-live="polite">{announce}</p>
      </SynaScope>
    </div>
  );
}
