"use client";
import { studioFetch } from "@/lib/studio-fetch";
/**
 * Réglages d'affichage de la coquille SINA (mission #282, lot 1 bis) : une seule source pour les deux modes.
 *
 * - Lus sur le serveur au chargement de la page (aucun clignotement), puis gardés ici.
 * - Chaque changement s'applique tout de suite (sans recharger, sans toucher à l'arbre des écrans) puis s'enregistre sur
 *   le serveur, pour le compte ou pour ce projet : seulement ce qui vient de changer, jamais l'ensemble (24 décembre 2026).
 *   Il est noté sur l'appareil jusqu'à la réponse : une page rechargée aussitôt, ou le réseau coupé, ne le perdent pas.
 * - Synchronisation entre appareils et onglets : relecture au retour sur la page (focus, onglet visible, retour en arrière),
 *   à la reconnexion, et quand un autre onglet du même appareil enregistre. Une lecture partie avant un geste ne le défait pas.
 * - Apparence : appliquée à tout le Studio (`apparence.ts`), seulement si la personne l'a choisie ; sinon le choix déjà fait
 *   sur l'appareil est respecté.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apparenceQuiReste, changerReglages, remettreParDefaut, resolveSynaPrefs, revenirSur, sanitizeSynaPrefs, type ResolvedSynaPrefs, type SynaAppearance, type SynaPortee, type SynaPortees, type SynaUiPrefs } from "@/lib/syna-ui/preferences";
import { serialQueue } from "@/lib/syna-ui/serial-queue";
import type { SynaMode } from "@/lib/syna-ui/tokens";
import { apparenceIci, choixFaitIci, poserApparence, poserLeBleu, poserLeTexte, remettreIci, vus } from "../apparence";
import { useT } from "../i18n";
import { useToast } from "../ui";
import { garder, lireGarde } from "./garde";
import { useAgentPanel, useAgentUi } from "./agent-ui-context";

export type StoredSynaPrefs = SynaPortees & { updatedAt: number };
export type SynaPrefsScope = SynaPortee;
export type SynaPrefsStatus = "saved" | "saving" | "offline" | "error";
/** Tout ce qu'un geste peut changer, pour pouvoir l'annuler. */
export type SynaInstantane = { portees: SynaPortees; ici: SynaAppearance | null; cadre: Record<string, string | null> };

/**
 * Ce que l'appareil retient du cadre (`garde.ts`) : le menu replié, les outils avancés, les explications et les idées masquées. « Réglages par défaut » l'oublie
 * aussi : une explication masquée ne pouvait plus jamais revenir. À droite, l'ancien nom sur l'appareil, repris une fois : un menu replié la veille le reste.
 */
const DU_CADRE = { "cadre:menu": "ecs-sidebar", "cadre:avances": "ecs-nav-advanced", "cadre:explications": "ecs-space-guide", "cadre:idees": "sina.idees" };
const duCadre = () => Object.fromEntries(Object.keys(DU_CADRE).map((c) => [c, lireGarde(c)]));
const remettreLeCadre = (r: Record<string, string | null> = {}) => { for (const c of Object.keys(DU_CADRE)) garder(c, r[c] ?? null); };
if (typeof window !== "undefined") try {
  for (const [c, ancien] of Object.entries(DU_CADRE)) { const v = localStorage.getItem(ancien); if (v !== null) { if (lireGarde(c) === null) garder(c, v); localStorage.removeItem(ancien); } }
} catch { /* mémoire indisponible */ }

type Ctx = {
  resolved: ResolvedSynaPrefs;
  stored: StoredSynaPrefs;
  scope: SynaPrefsScope;
  setScope: (s: SynaPrefsScope) => void;
  /** Applique tout de suite puis enregistre, dans la portée choisie (`changerReglages`). */
  update: (patch: Partial<SynaUiPrefs>, target?: SynaPrefsScope) => void;
  /** « Réglages par défaut », dans la portée choisie (`remettreParDefaut`) ; l'appareil oublie aussi le menu replié et ce qui était masqué. */
  reset: () => void;
  /** Ce projet suit de nouveau les réglages du compte. */
  clearProject: () => void;
  instantane: () => SynaInstantane;
  /** « Annuler » : ces réglages redeviennent ce qu'ils étaient ; sans liste, tous. */
  revenir: (avant: SynaInstantane, cles?: readonly (keyof SynaUiPrefs)[]) => void;
  status: SynaPrefsStatus;
  /** Apparence affichée : choisie, sinon celle déjà retenue sur cet appareil, sinon celle de l'appareil. */
  appearance: "auto" | "light" | "dark";
};

const SynaPrefsCtx = createContext<Ctx | null>(null);
const cacheKey = (projectId: string) => `ecs-syna-prefs:${projectId}`;
const PENDING = "ecs-syna-prefs-pending";
const BUS = "ecs-syna-prefs-bus";

/** `fusion` : seulement ce qui change. `seul` : le compte, sans toucher à l'exception de ce projet. `onglet`, `le` : qui l'a fait, et quand. */
type Envoi = { n: string; scope: SynaPrefsScope; projectId: string; prefs: Partial<SynaUiPrefs>; fusion: boolean; seul?: boolean; onglet: string; le: number };

function readLocal<T>(key: string): T | null {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : null; } catch { return null; }
}
function writeLocal(key: string, value: unknown) {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch { /* stockage indisponible */ }
}
/** Les gestes pas encore reçus par le serveur, dans l'ordre. */
const enAttente = (): Envoi[] => { const v = readLocal<unknown>(PENDING); return Array.isArray(v) ? (v as Envoi[]) : []; };
const noterLesAttentes = (l: Envoi[]) => writeLocal(PENDING, l.length ? l : null);
/** Cet onglet du navigateur, le même après un rechargement : il renvoie ses propres gestes, jamais ceux qu'un autre onglet est en train d'envoyer. */
const cetOnglet = (): string => { try { const v = sessionStorage.getItem("ecs-onglet") ?? `${Date.now()}-${Math.random()}`; sessionStorage.setItem("ecs-onglet", v); return v; } catch { return ""; } };

export function SynaPrefsProvider({ projectId, initial, children }: { projectId: string; initial: StoredSynaPrefs | null; children: ReactNode }) {
  const t = useT(), toast = useToast();
  const [stored, setStored] = useState<StoredSynaPrefs>(() => ({
    account: vus.account ?? initial?.account ?? {},
    project: vus.projets.has(projectId) ? vus.projets.get(projectId)! : initial?.project ?? null,
    updatedAt: initial?.updatedAt ?? 0,
  }));
  // Rien choisi dans cette visite : « ce projet » s'il a déjà ses propres réglages, sinon tout le compte.
  const [choisie, setScope] = useState<SynaPrefsScope | null>(null);
  const scope: SynaPrefsScope = choisie ?? (stored.project ? "project" : "account");
  const [status, setStatus] = useState<SynaPrefsStatus>("saved");
  const [deviceTheme, setDeviceTheme] = useState<"light" | "dark" | null>(null);
  const storedRef = useRef(stored), scopeRef = useRef(scope);
  scopeRef.current = scope;
  /** `writing` : enregistrements sans réponse. `gestes` : tous ceux partis, pour jeter une lecture qui en a croisé un. */
  const writing = useRef(0), gestes = useRef(0), bus = useRef<BroadcastChannel | null>(null);

  const url = `/api/studio/ui-prefs?projectId=${encodeURIComponent(projectId)}`;
  // Le nouvel état est lu tout de suite par le geste suivant, sans attendre le dessin.
  const poser = useCallback((v: StoredSynaPrefs) => {
    storedRef.current = v;
    setStored(v);
    vus.account = v.account; vus.projets.set(projectId, v.project);
    writeLocal(cacheKey(projectId), v);
  }, [projectId]);
  const accept = useCallback((v: StoredSynaPrefs) => {
    poser({ account: sanitizeSynaPrefs(v.account), project: v.project ? sanitizeSynaPrefs(v.project) : null, updatedAt: v.updatedAt ?? 0 });
  }, [poser]);

  const pull = useCallback(async () => {
    if (writing.current) return;
    const avant = gestes.current;
    try {
      const r = await fetch(url, { cache: "no-store", credentials: "same-origin" });
      if (!r.ok) return;
      const v = (await r.json()) as StoredSynaPrefs;
      if (!writing.current && avant === gestes.current) accept(v);
    } catch { /* hors ligne : on garde l'état courant */ }
  }, [url, accept]);

  // Les enregistrements partent l'un après l'autre, dans l'ordre des changements : deux bascules rapides ne peuvent
  // pas arriver au serveur dans le désordre (l'écran montrerait Encre, le serveur garderait Plein cadre). Seule la
  // réponse du dernier enregistrement est appliquée à l'écran.
  const queue = useRef(serialQueue());
  const push = useCallback((e: Envoi) => {
    writing.current++; gestes.current++;
    setStatus("saving");
    let relire = false;
    return queue.current.run(async (isLatest) => {
      try {
        const r = await studioFetch("/api/studio/ui-prefs", { method: "PUT", credentials: "same-origin", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scope: e.scope, prefs: e.prefs, ...(e.seul ? {} : { projectId: e.projectId }), ...(e.fusion ? { fusion: true } : {}) }) });
        noterLesAttentes(enAttente().filter((x) => x.n !== e.n));
        if (!r.ok) throw new Error(String(r.status));
        const v = (await r.json()) as StoredSynaPrefs;
        if (!isLatest()) return;
        if (e.projectId === projectId && !e.seul) accept(v); else relire = true;
        setStatus("saved");
        bus.current?.postMessage(Date.now());
      } catch (x) {
        // Réseau coupé : le geste reste noté et repart au retour. Refus du serveur (droits, valeur) : signalé, où que le geste ait été fait.
        const offline = x instanceof TypeError || (typeof navigator !== "undefined" && !navigator.onLine);
        setStatus(offline ? "offline" : "error");
        if (!offline) toast("bad", t("Ce réglage d'affichage n'a pas pu être enregistré. Il faut réessayer dans un instant.", "This display setting couldn't be saved. Please try again in a moment."));
      } finally {
        writing.current--;
        if (relire) void pull();
      }
    });
  }, [accept, pull, projectId, t, toast]);
  const enregistrer = useCallback((scope: SynaPrefsScope, prefs: Partial<SynaUiPrefs>, o: { fusion?: boolean; seul?: boolean } = {}) => {
    const e: Envoi = { n: `${Date.now()}-${Math.random()}`, scope, projectId, prefs, fusion: !!o.fusion, ...(o.seul ? { seul: true } : {}), onglet: cetOnglet(), le: Date.now() };
    noterLesAttentes([...enAttente(), e]);
    void push(e);
  }, [projectId, push]);
  /** Ce qui n'est pas arrivé la dernière fois repart d'abord ; sinon on relit. */
  const again = useCallback(() => {
    if (writing.current) return;
    const l = enAttente().filter((e) => e.onglet === cetOnglet() || Date.now() - e.le > 10_000);
    if (l.length) l.forEach((e) => void push(e)); else void pull();
  }, [push, pull]);

  // Premier affichage sans données serveur (cas rare) : copie locale. Puis relecture, à l'arrivée et chaque fois que le serveur redonne la page.
  useEffect(() => { if (!initial) { const local = readLocal<StoredSynaPrefs>(cacheKey(projectId)); if (local) accept(local); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { again(); }, [again, initial]);

  // Synchronisation : retour sur la page, onglet visible, reconnexion, autre onglet qui enregistre.
  useEffect(() => {
    const whenVisible = () => { if (document.visibilityState === "visible") again(); };
    window.addEventListener("focus", again);
    document.addEventListener("visibilitychange", whenVisible);
    window.addEventListener("online", again);
    try { bus.current = new BroadcastChannel(BUS); bus.current.onmessage = () => void pull(); } catch { /* ancien navigateur */ }
    return () => { window.removeEventListener("focus", again); document.removeEventListener("visibilitychange", whenVisible); window.removeEventListener("online", again); bus.current?.close(); bus.current = null; };
  }, [again, pull]);

  const update = useCallback((patch: Partial<SynaUiPrefs>, target?: SynaPrefsScope) => {
    const portee = target ?? scopeRef.current;
    poser({ ...storedRef.current, ...changerReglages(storedRef.current, portee, patch) });
    enregistrer(portee, patch, { fusion: true });
  }, [poser, enregistrer]);

  /** Remplace une portée entière, ou les deux : réglages par défaut, « Suivre de nouveau le compte », « Annuler ». */
  const remplacer = useCallback((apres: SynaPortees) => {
    const avant = storedRef.current, change = (x: unknown, y: unknown) => JSON.stringify(x) !== JSON.stringify(y);
    poser({ ...avant, ...apres });
    if (change(avant.account, apres.account)) enregistrer("account", apres.account);
    if (change(avant.project, apres.project)) enregistrer("project", apres.project ?? {});
  }, [poser, enregistrer]);

  /** Pose l'apparence de cet état, et retient ce qui s'affiche vraiment (le panneau « Personnaliser » le coche). */
  const montrer = useCallback((s: SynaPortees) => {
    poserApparence(s.account.appearance, { id: projectId, choix: s.project?.appearance });
    const pose = document.documentElement.dataset.theme;
    setDeviceTheme(pose === "light" || pose === "dark" ? pose : null);
  }, [projectId]);
  const reset = useCallback(() => {
    const apres = remettreParDefaut(storedRef.current, scopeRef.current);
    // Sans cela, le sombre choisi restait retenu sur l'appareil et le Studio ne revenait jamais au réglage par défaut (24 décembre 2026).
    if (scopeRef.current === "account") remettreIci(null);
    else if (apparenceIci() && !apres.account.appearance) apres.project = { ...apres.project, appearance: "auto" };
    remettreLeCadre();
    remplacer(apres);
    montrer(apres);
  }, [remplacer, montrer]);
  const clearProject = useCallback(() => { remplacer({ account: storedRef.current.account, project: null }); setScope("account"); }, [remplacer]);
  const instantane = useCallback((): SynaInstantane => ({ portees: { account: storedRef.current.account, project: storedRef.current.project }, ici: apparenceIci(), cadre: duCadre() }), []);
  const revenir = useCallback((avant: SynaInstantane, cles?: readonly (keyof SynaUiPrefs)[]) => {
    if (!cles) remettreLeCadre(avant.cadre);
    // Rien n'était choisi : c'est de nouveau ce que l'appareil avait retenu qui s'affiche.
    if ((!cles || cles.includes("appearance")) && !avant.portees.account.appearance) remettreIci(avant.ici);
    const apres = revenirSur(storedRef.current, avant.portees, cles);
    remplacer(apres);
    montrer(apres);
  }, [remplacer, montrer]);

  // Apparence : seulement si elle a été choisie (sinon on respecte le choix déjà fait avec le bouton clair / sombre).
  const duCompte = stored.account.appearance, duProjet = stored.project?.appearance, chosen = duProjet ?? duCompte;
  const arrivee = useRef(true);
  useEffect(() => {
    // Changée sur cet appareil hors d'un projet depuis la dernière fois : c'est son dernier mot, le compte le reprend.
    const ici = arrivee.current ? choixFaitIci() : null;
    arrivee.current = false;
    if (ici && ici !== duCompte) {
      poser({ ...storedRef.current, account: { ...storedRef.current.account, appearance: ici } });
      enregistrer("account", { appearance: ici }, { fusion: true, seul: true });
      return;
    }
    montrer({ account: { appearance: duCompte }, project: { appearance: duProjet } });
  }, [duCompte, duProjet, montrer, poser, enregistrer]);
  // Quitter le projet : son exception reste chez lui.
  useEffect(() => () => poserApparence(apparenceQuiReste(storedRef.current, "project")), [projectId]);
  // La taille du texte et le bleu d'accent se posent sur toute la page, fenêtres comprises.
  const texteDuCompte = stored.account.textSize, texteDuProjet = stored.project?.textSize;
  useEffect(() => { poserLeTexte(texteDuCompte, { id: projectId, choix: texteDuProjet }); }, [projectId, texteDuCompte, texteDuProjet]);
  useEffect(() => () => poserLeTexte(storedRef.current.account.textSize), [projectId]);
  const bleuDuCompte = stored.account.accent, bleuDuProjet = stored.project?.accent;
  useEffect(() => { poserLeBleu(bleuDuCompte, { id: projectId, choix: bleuDuProjet }); }, [projectId, bleuDuCompte, bleuDuProjet]);
  useEffect(() => () => poserLeBleu(storedRef.current.account.accent), [projectId]);

  const resolved = useMemo(() => resolveSynaPrefs(stored.account, stored.project), [stored]);
  const value = useMemo<Ctx>(() => ({
    resolved, stored, scope, setScope, update, reset, clearProject, instantane, revenir, status,
    appearance: chosen ?? deviceTheme ?? "auto",
  }), [resolved, stored, scope, update, reset, clearProject, instantane, revenir, status, chosen, deviceTheme]);
  return <SynaPrefsCtx.Provider value={value}>{children}</SynaPrefsCtx.Provider>;
}

export function useSynaPrefs(): Ctx {
  const v = useContext(SynaPrefsCtx);
  if (!v) throw new Error("useSynaPrefs hors de SynaPrefsProvider");
  return v;
}

/** Variante tolérante : réglages par défaut hors du fournisseur (rendu isolé, tests). */
export function useOptionalSynaPrefs(): Ctx | null {
  return useContext(SynaPrefsCtx);
}

/** Un ordinateur, une tablette couchée : elle peut se tenir à côté du travail. En dessous, seul le bas de l'écran change. */
export const ORDINATEUR = "(min-width: 1024px)";
/**
 * Un affichage choisi se voit tout de suite, d'où qu'il vienne (en-tête, « Personnaliser », clavier, phrase écrite) : « SINA à côté » l'ouvre, même si ce mode
 * était déjà le sien et qu'il l'avait refermée ; « Grand écran » la range dans sa barre. Le réglage seul ne suffisait pas : sur un petit ordinateur, « SINA à côté »
 * ne montrait rien. Pendant la création, elle garde la grande place.
 */
export function useAfficher(): (mode: SynaMode) => void {
  const { update } = useSynaPrefs(), { setOpen } = useAgentPanel(), avecSina = useAgentUi();
  return useCallback((mode: SynaMode) => {
    update({ mode });
    if (avecSina && window.matchMedia(ORDINATEUR).matches && !document.querySelector("[data-studio-workspace][data-focus]")) setOpen(mode === "encre");
  }, [update, setOpen, avecSina]);
}
