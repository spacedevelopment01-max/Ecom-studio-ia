"use client";
import { enregistrementEnCours, finDesEnregistrements, nombreDEcritures, nombreDeRefus, studioFetch } from "@/lib/studio-fetch";
/** Composants d'interface du studio (accessibles, clair/sombre). */
import { startPolling } from "@/lib/poll";
import Link from "next/link";
import { createPortal } from "react-dom";
import { Fragment, cloneElement, createContext, isValidElement, useCallback, useContext, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Moon, Sun, X, Loader2, Check, AlertTriangle, Info } from "lucide-react";
import { currentLang, useLang, useT } from "./i18n";
import { insecables } from "@/lib/typographie";
import { celleDuDessus, hauteurDuRang, prendreRang } from "./fenetres";
import { CONTENT_LANG_HEADER, intlLocale, premierDuMois, type Lang } from "@/lib/i18n";
import { choisirIci, useSombre } from "./apparence";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

// ---------------------------------------------------------------- données

/** Appel d'API du studio. `lang` : langue des contenus créés par cette action (sinon celle du projet). */
export async function api<T = any>(url: string, opts: { method?: string; body?: unknown; form?: FormData; lang?: Lang } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (!opts.form && opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.lang) headers[CONTENT_LANG_HEADER] = opts.lang;
  const r = await studioFetch(url, {
    method: opts.method ?? (opts.body || opts.form ? "POST" : "GET"),
    headers,
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
  }).catch((e) => {
    // Connexion coupée : le navigateur répond en anglais (« Failed to fetch »).
    if (e instanceof TypeError) throw new Error(currentLang() === "en" ? "The connection dropped. Check your network, then try again." : "La connexion a coupé. Il faut réessayer dans un instant.");
    throw e;
  });
  const text = await r.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text };
  }
  // Le code du refus accompagne la phrase : un écran peut proposer la suite sans lire le texte.
  if (!r.ok) throw Object.assign(new Error(data?.error ?? `${currentLang() === "en" ? "Error" : "Erreur"} ${r.status}`), { code: data?.code as string | undefined, status: r.status });
  // Une photo envoyée gardée de côté (pas encore vérifiée, ou refusée) : la phrase du Studio est montrée au client.
  if (Array.isArray(data?.avertissements) && typeof window !== "undefined") for (const t of data.avertissements) if (typeof t === "string" && t) window.dispatchEvent(new CustomEvent("studio:avertissement", { detail: t }));
  // Un enregistrement réussi : ce qui en dépend ailleurs à l'écran peut se relire (corriger-partout.tsx).
  if (typeof window !== "undefined" && (opts.method ?? (opts.body || opts.form ? "POST" : "GET")) !== "GET") window.dispatchEvent(new CustomEvent("studio:ecrit", { detail: url }));
  return data as T;
}

/**
 * Lectures identiques partagées : plusieurs composants qui demandent la même adresse au même moment (ex. le budget,
 * lu par l'en-tête, l'onglet et le panneau) n'envoient qu'UNE requête ; la réponse sert pendant 1,5 s, et plus du tout
 * dès qu'un enregistrement est parti : une fenêtre refermée puis rouverte montrait encore le réglage d'avant.
 */
const shared = new Map<string, { at: number; ecritures: number; p: Promise<unknown> }>();
function sharedGet<T>(url: string): Promise<T> {
  const hit = shared.get(url);
  if (hit && Date.now() - hit.at < 1500 && hit.ecritures === nombreDEcritures()) return hit.p as Promise<T>;
  const p = api<T>(url), e = { at: Date.now(), ecritures: nombreDEcritures(), p };
  shared.set(url, e);
  p.catch(() => { if (shared.get(url) === e) shared.delete(url); });
  return p;
}

/**
 * Lit une adresse sans jamais rapporter l'état d'avant un geste du client : une réponse qui a croisé un enregistrement est jetée, et la lecture refaite une
 * fois l'enregistrement répondu. Au troisième essai, on garde ce qui vient (un écran qui enregistre sans arrêt reste à jour).
 */
export async function lireAJour<T>(url: string, voulue: () => boolean = () => true): Promise<T> {
  for (let essai = 1; ; essai++) {
    const avant = nombreDEcritures(), d = await sharedGet<T>(url);
    if (essai === 3 || !voulue() || (avant === nombreDEcritures() && !enregistrementEnCours())) return d;
    await finDesEnregistrements();
  }
}
/** Deux lectures qui disent la même chose : l'écran garde celle qu'il a, et ce que le client est en train d'écrire n'est pas remis à zéro. */
const memeContenu = (a: unknown, b: unknown) => a === b || (!!a && !!b && JSON.stringify(a) === JSON.stringify(b));

/** Lecture avec rafraîchissement périodique facultatif. */
export function useApi<T = any>(url: string | null, opts: { poll?: number } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!url);
  const alive = useRef(true);
  // Adresse en cours : une réponse arrivée après un changement d'adresse (onglet, filtre) est ignorée,
  // sinon elle écraserait les données de la nouvelle adresse.
  const current = useRef(url);
  current.current = url;
  const load = useCallback(async (force?: unknown) => {
    if (!url) return;
    const fresh = () => alive.current && current.current === url;
    try {
      // Rechargement demandé (après une action) : toujours une nouvelle lecture ; sinon lecture partagée.
      if (force === true) shared.delete(url);
      const d = await lireAJour<T>(url, fresh);
      if (fresh()) {
        setData((vu) => (memeContenu(vu, d) ? vu : d));
        setError(null);
      }
    } catch (e) {
      if (fresh()) setError((e as Error).message);
    } finally {
      if (fresh()) setLoading(false);
    }
  }, [url]);
  useEffect(() => {
    alive.current = true;
    setLoading(!!url);
    load();
    if (!opts.poll || !url) return () => void (alive.current = false);
    // Une requête à la fois : un tour est sauté tant que la précédente n'a pas répondu (jamais d'empilement).
    const poller = startPolling(load, opts.poll, () => document.visibilityState === "visible");
    return () => {
      alive.current = false;
      poller.stop();
    };
  }, [url, opts.poll, load]);
  // SINA, ou une tâche de fond, vient de finir quelque chose pour ce projet : l'écran ouvert se relit, quel qu'il soit. Le client à qui elle dit « ton devis est
  // prêt » le voit apparaître sans recharger la page (une dizaine d'onglets ne le faisaient pas). Rien n'a changé : l'écran garde ce qu'il a.
  useEffect(() => {
    if (!url?.startsWith("/api/projects/")) return;
    const fini = (e: Event) => { if (String((e as CustomEvent).detail ?? "").endsWith("/tache-finie")) void load(true); };
    window.addEventListener("studio:ecrit", fini);
    return () => window.removeEventListener("studio:ecrit", fini);
  }, [url, load]);
  const reload = useCallback(() => load(true), [load]);
  // Les mots écrits par le serveur (états, aides, noms des modèles) restaient dans l'autre langue après un changement de langue.
  const { lang } = useLang(), langueLue = useRef(lang);
  useEffect(() => {
    if (langueLue.current === lang) return;
    langueLue.current = lang;
    void reload();
  }, [lang, reload]);
  return { data, error, loading, reload, setData };
}

/**
 * Un choix enregistré dès qu'il est fait (liste, case, bascule) : montré tout de suite, il tient pendant l'enregistrement et la relecture, et ne revient
 * en arrière que si l'enregistrement a échoué. De deux choix faits de suite, le dernier reste. `enregistrer` finit après la relecture.
 */
export function tenirLeChoix<T>(montrer: (c: { v: T } | null) => void) {
  let dernier: { v: T } | null = null;
  return async (v: T, enregistrer: (v: T) => Promise<unknown>) => {
    const c = { v };
    montrer((dernier = c));
    try { await enregistrer(v); } finally { if (dernier === c) montrer((dernier = null)); }
  };
}
export function useChoix<T>(garde: T, enregistrer: (v: T) => Promise<unknown>): [T, (v: T) => void] {
  const [choisi, setChoisi] = useState<{ v: T } | null>(null);
  const [tenir] = useState(() => tenirLeChoix<T>(setChoisi));
  return [choisi ? choisi.v : garde, (v) => void tenir(v, enregistrer)];
}

// ---------------------------------------------------------------- une question avant un geste

export type Question = { titre: string; texte?: ReactNode; /** Le geste lui-même (« Supprimer »), jamais « OK ». */ bouton: string; danger?: boolean; /** Une réponse à écrire avant de confirmer : le nom de la case. */ raison?: string; exemple?: string; max?: number };
const QuestionCtx = createContext<(q: Question) => Promise<string | null>>(async () => null);
/**
 * UNE QUESTION DU STUDIO, AVANT CE QUI NE SE RATTRAPE PAS (24 décembre 2026). Celles du navigateur (`window.confirm`) ne s'ouvrent ni dans une page contenue dans une
 * autre, ni dans l'application de certains téléphones, ni après « ne plus afficher » : elles répondent « non » toutes seules, et le bouton ne faisait rien, sans un mot.
 * Rend « ok » (ou la réponse écrite) s'il confirme, null s'il renonce.
 */
export const useQuestion = () => useContext(QuestionCtx);
function LaQuestion({ children }: { children: ReactNode }) {
  const t = useT(), [q, setQ] = useState<Question | null>(null), [ecrit, setEcrit] = useState(""), suite = useRef<(r: string | null) => void>(() => {}), id = useId();
  const poser = useCallback((x: Question) => new Promise<string | null>((r) => { suite.current(null); suite.current = r; setEcrit(""); setQ(x); }), []);
  const finir = (r: string | null) => { setQ(null); suite.current(r); suite.current = () => {}; };
  return (
    <QuestionCtx.Provider value={poser}>
      {children}
      <Modal open={!!q} onClose={() => finir(null)} title={q?.titre ?? ""}>
        {q && <form className="grid gap-4" data-question onSubmit={(e) => { e.preventDefault(); if (!q.raison || ecrit.trim()) finir(q.raison ? ecrit.trim() : "ok"); }}>
          {q.texte && <div className="grid gap-2 text-sm leading-relaxed text-ink-2">{q.texte}</div>}
          {q.raison && <Field label={q.raison} htmlFor={`${id}-r`}><Ligne id={`${id}-r`} value={ecrit} maxLength={q.max ?? 180} placeholder={q.exemple} required onChange={(e) => setEcrit(e.target.value)} /></Field>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => finir(null)}>{t("Annuler", "Cancel")}</Button>
            <Button type="submit" variant={q.danger ? "danger" : "primary"} disabled={!!q.raison && !ecrit.trim()}>{q.bouton}</Button>
          </div>
        </form>}
      </Modal>
    </QuestionCtx.Provider>
  );
}

// ---------------------------------------------------------------- notifications

type ToastItem = { id: number; kind: "ok" | "bad" | "info"; text: string };
const ToastCtx = createContext<(kind: ToastItem["kind"], text: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((kind: ToastItem["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.filter((t) => t.text !== text), { id, kind, text }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), kind === "bad" ? 8000 : 4000);
  }, []);
  // Avertissement venu du serveur (photo gardée de côté) : montré longtemps, il faut le temps de le lire.
  useEffect(() => {
    const on = (e: Event) => { const text = String((e as CustomEvent).detail ?? ""); if (!text) return; const id = Date.now() + Math.random(); setItems((x) => [...x.filter((t) => t.text !== text), { id, kind: "info", text }]); setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 14000); };
    addEventListener("studio:avertissement", on);
    return () => removeEventListener("studio:avertissement", on);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      <LaQuestion>{children}</LaQuestion>
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[100] lg:bottom-4 flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx("pointer-events-auto flex w-full max-w-lg items-start gap-2 break-words rounded-2xl px-4 py-3 text-sm shadow-soft", t.kind === "bad" ? "bg-bad text-white" : t.kind === "ok" ? "bg-ink text-paper" : "bg-card text-ink border border-line")}>
            {t.kind === "bad" ? <AlertTriangle className="mt-0.5 size-4 shrink-0" /> : t.kind === "ok" ? <Check className="mt-0.5 size-4 shrink-0" /> : <Info className="mt-0.5 size-4 shrink-0" />}
            <span className="min-w-0 flex-1">{insecables(t.text)}</span>
            <button type="button" onClick={() => setItems((x) => x.filter((i) => i.id !== t.id))} className="-my-2 -mr-3 grid size-9 shrink-0 place-items-center rounded-full opacity-70 hover:opacity-100" aria-label={currentLang() === "en" ? "Close this message" : "Fermer ce message"}><X className="size-4" /></button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ---------------------------------------------------------------- éléments

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" | "signal"; size?: "sm" | "md" | "lg"; loading?: boolean; icon?: ReactNode };

/** « bouton », et ses trois tailles (globals.css) : le texte tient sur une ligne tant que la place le permet, puis passe à la ligne au lieu d'élargir la fenêtre. */
const btnBase = "bouton inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 select-none [&>svg]:shrink-0";
const btnVariants = {
  primary: "bg-ink text-paper hover:-translate-y-0.5 hover:shadow-soft",
  signal: "bg-signal text-signal-ink hover:-translate-y-0.5 hover:shadow-soft",
  secondary: "border border-line bg-card text-ink hover:border-ink",
  ghost: "text-ink hover:bg-paper-2",
  danger: "border border-bad/40 text-bad hover:bg-bad-soft",
};
const btnSizes = { sm: "bouton-sm px-3 text-[13px]", md: "bouton-md px-4 text-sm", lg: "bouton-lg px-6 text-[15px]" };

/**
 * Éteint pour une raison (son `title`) : le bouton reste pâle, et la dit quand on appuie dessus. Un `title` ne se lit pas au doigt, ni sur un bouton éteint que
 * la souris traverse : le client appuyait et rien ne se passait (24 décembre 2026). Pendant qu'il travaille (`loading`), un second appui ne refait pas le geste.
 */
export function Button({ variant = "primary", size = "md", loading, icon, className, children, ...rest }: BtnProps) {
  const dire = useToast(), raison = rest.disabled && !loading && rest.title && rest.title !== rest["aria-label"] ? rest.title : null;
  return (
    <button {...rest} {...(raison ? { disabled: undefined, "aria-disabled": true, type: "button" as const, onClick: () => dire("info", raison) } : loading ? { "aria-disabled": true, type: "button" as const, onClick: undefined } : {})} className={cx(btnBase, btnVariants[variant], btnSizes[size], raison && "cursor-help opacity-50 hover:!translate-y-0 hover:!shadow-none", className)} aria-busy={loading || undefined}>
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export function LinkButton({ href, variant = "primary", size = "md", className, children, icon, ...rest }: { href: string; variant?: BtnProps["variant"]; size?: BtnProps["size"]; className?: string; children: ReactNode; icon?: ReactNode; target?: string; rel?: string; download?: boolean | string }) {
  return (
    <Link href={href} className={cx(btnBase, btnVariants[variant], btnSizes[size], className)} {...(rest as any)}>
      {icon}
      {children}
    </Link>
  );
}

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={cx("rounded-3xl border border-line bg-card", className)}>
      {children}
    </div>
  );
}

const badgeTone: Record<string, string> = {
  neutral: "bg-paper-2 text-ink-2",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  info: "bg-info-soft text-info",
  signal: "bg-signal-soft text-signal",
  ink: "bg-ink text-paper",
};
export function Badge({ tone = "neutral", children, className, dot }: { tone?: keyof typeof badgeTone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", badgeTone[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; htmlFor?: string }) {
  // Sans identifiant donné, le libellé se relie tout seul à sa case (clic sur le libellé, lecteurs d'écran).
  const auto = useId();
  const seul = !htmlFor && isValidElement<{ id?: string }>(children) && [Input, Textarea, Select, Ligne].includes(children.type as never) ? children : null;
  const cible = htmlFor ?? (seul ? seul.props.id ?? auto : undefined);
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <label htmlFor={cible} className="text-sm font-medium text-ink">
        {label}
      </label>
      {seul ? cloneElement(seul, { id: cible }) : children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && <p className="text-xs text-bad">{error}</p>}
    </div>
  );
}

export const inputCls = "h-11 w-full min-w-0 rounded-2xl border border-line bg-card px-4 text-[15px] text-ink placeholder:text-muted/70 outline-none transition focus:border-ink";
export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputCls, props.className)} />;
}
/**
 * La hauteur d'une zone suit son texte : tout se lit en entier, sans barre de défilement à l'intérieur. Elle suit ce qui s'écrit (même quand personne d'autre ne le
 * suit), sa largeur, « Taille du texte » changée pendant que l'écran est ouvert, et la police qui arrive après lui : la dernière ligne se lisait coupée.
 */
export function useHauteurDuTexte(ref: React.RefObject<HTMLTextAreaElement | null>, texte: unknown, active = true) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    const fit = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight + 2}px`;
    };
    fit();
    const ro = new ResizeObserver(fit), taille = typeof MutationObserver === "function" ? new MutationObserver(() => requestAnimationFrame(fit)) : null;
    ro.observe(el.parentElement ?? el);
    el.addEventListener("input", fit);
    taille?.observe(document.documentElement, { attributes: true, attributeFilter: ["data-texte"] });
    document.fonts?.addEventListener?.("loadingdone", fit);
    return () => { ro.disconnect(); taille?.disconnect(); document.fonts?.removeEventListener?.("loadingdone", fit); el.removeEventListener("input", fit); };
  }, [ref, active, texte]);
}
/** `autoGrow` : la zone s'agrandit avec son texte. */
export function Textarea({ autoGrow, ref: dehors, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { autoGrow?: boolean; ref?: React.Ref<HTMLTextAreaElement> }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(dehors, () => ref.current!, []);
  useHauteurDuTexte(ref, props.value, !!autoGrow);
  return <textarea ref={ref} {...props} className={cx(inputCls, "h-auto py-3 leading-relaxed", autoGrow ? "min-h-0 resize-none overflow-hidden" : "min-h-24", props.className)} />;
}
/**
 * Une seule phrase, lue en entier : la case s'agrandit au lieu de couper la fin (sur téléphone, un nom de prestation ne tenait pas). Comme dans une case ordinaire, Entrée
 * envoie le formulaire au lieu d'aller à la ligne (sauf si son bouton d'envoi est éteint), et une adresse collée sur trois lignes n'en fait qu'une. `petite` : dans une
 * liste de cases serrées. À prendre dès qu'on y écrit une phrase : sur un téléphone, une case ordinaire n'en montre qu'une trentaine de lettres.
 */
export function Ligne({ className, onKeyDown, onChange, petite, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { petite?: boolean; ref?: React.Ref<HTMLTextAreaElement> }) {
  return <Textarea autoGrow rows={1} {...props}
    onChange={(e) => { const une = e.target.value.replace(/\s*[\r\n]+\s*/g, " "); if (une !== e.target.value) e.target.value = une; onChange?.(e); }}
    onKeyDown={(e) => {
      if (e.key === "Enter" && !e.nativeEvent.isComposing) {
        e.preventDefault();
        const f = e.currentTarget.form, envoi = f?.querySelector<HTMLButtonElement>('button:not([type="button"], [type="reset"]), input[type="submit"]');
        if (!envoi?.disabled) f?.requestSubmit();
      }
      onKeyDown?.(e);
    }}
    className={cx(petite ? "!min-h-10 !py-2 !text-sm !leading-snug pointer-coarse:!text-base" : "!min-h-11 !py-2.5 !leading-snug", className)} />;
}
/**
 * Ce que le client vient de choisir se voit tout de suite, pendant que le Studio l'enregistre. Un interrupteur ne bougeait qu'une fois la réponse revenue : sur un
 * téléphone, une seconde sans rien voir, et il appuyait encore. Refusé, le choix d'avant revient aussitôt.
 */
export function useVoulu<T>(valeur: T): readonly [montre: T, vouloir: (v: T) => void] {
  const [voulu, setVoulu] = useState<{ v: T; refus: number } | null>(null);
  useEffect(() => setVoulu(null), [valeur]);
  useEffect(() => {
    if (!voulu) return;
    let ici = true;
    void finDesEnregistrements().then(async () => { if (nombreDeRefus() === voulu.refus) await new Promise((r) => setTimeout(r, 3000)); if (ici) setVoulu(null); });
    return () => { ici = false; };
  }, [voulu]);
  return [voulu ? voulu.v : valeur, useCallback((v: T) => { if (enregistrementEnCours()) setVoulu({ v, refus: nombreDeRefus() }); }, [])];
}
export function Select({ className, children, value, onChange, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const [montre, vouloir] = useVoulu(value);
  return (
    <select {...props} {...(value === undefined ? {} : { value: montre })} onChange={onChange && ((e) => { const v = e.target.value; onChange(e); vouloir(v); })} className={cx(inputCls, "appearance-none bg-[length:16px] bg-[right_14px_center] bg-no-repeat pr-10", className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}>
      {children}
    </select>
  );
}

/** Une lecture en attente : le squelette, ou la phrase du refus et « Réessayer ». Sans elle, un écran dont la lecture échouait attendait sans fin. */
export function Attente({ error, reload, className = "h-72 rounded-3xl" }: { error: string | null; reload: () => unknown; className?: string }) {
  const t = useT();
  if (!error) return <div className={cx("skeleton", className)} />;
  return (
    <Card className="flex flex-wrap items-center gap-3 p-5 text-sm">
      <p role="alert" className="min-w-0 text-bad">{error}</p>
      <Button size="sm" variant="secondary" onClick={() => void reload()}>{t("Réessayer", "Try again")}</Button>
    </Card>
  );
}

/** Une liste dont chaque choix s'enregistre aussitôt (voir `useChoix`). */
export function ListeGardee({ value, onChoix, ...props }: Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "value" | "onChange"> & { value: string; onChoix: (v: string) => Promise<unknown> }) {
  const [v, choisir] = useChoix(value, onChoix);
  return <Select {...props} value={v} onChange={(e) => choisir(e.target.value)} />;
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const [montre, vouloir] = useVoulu(checked);
  return (
    <label className={cx("inline-flex cursor-pointer items-center gap-3 text-sm", disabled && "opacity-50")}>
      <button type="button" role="switch" aria-checked={montre} disabled={disabled} onClick={() => { onChange(!montre); vouloir(!montre); }} className={cx("relative h-6 w-11 shrink-0 rounded-full transition", montre ? "bg-ink" : "bg-line")}>
        <span className={cx("absolute top-0.5 size-5 rounded-full bg-paper shadow transition-all", montre ? "left-[22px]" : "left-0.5")} />
      </button>
      <span className="min-w-0">{label}</span>
    </label>
  );
}

export function Progress({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cx("h-1.5 w-full overflow-hidden rounded-full bg-paper-2", className)} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-signal transition-[width] duration-700" style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }} />
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  const t = useT();
  return <Loader2 className={cx("size-4 animate-spin", className)} aria-label={t("Chargement", "Loading")} />;
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid place-items-center gap-3 rounded-3xl border border-dashed border-line px-6 py-14 text-center">
      {icon && <div className="grid size-12 place-items-center rounded-2xl bg-paper-2 text-ink-2">{icon}</div>}
      <h3 className="font-display text-xl">{title}</h3>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
      {action}
    </div>
  );
}

const rienASuivre = () => () => {};
/**
 * Pose son contenu directement dans la page, hors de l'onglet. Un onglet qui mesure sa propre place (`@container`) retenait ses fenêtres sur les iPhone
 * d'avant avril 2025 : elles s'ouvraient au milieu de l'onglet, hors de l'écran. Sur le serveur et au tout premier affichage, le contenu reste en place.
 */
export function Portail({ children }: { children: ReactNode }) {
  const dansLaPage = useSyncExternalStore(rienASuivre, () => true, () => false);
  return dansLaPage ? createPortal(children, document.body) : <>{children}</>;
}

/** Un vrai texte du client dans une fenêtre : ni une recherche, ni une case, ni un curseur. */
export const texteDuClient = (x: { matches(s: string): boolean; getAttribute(n: string): string | null }) => x.matches("textarea, input:not([type=search], [type=checkbox], [type=radio], [type=range], [type=color], [type=file])") && !/cherch|search/i.test(`${x.getAttribute("placeholder") ?? ""} ${x.getAttribute("aria-label") ?? ""}`);

/** Un nom de fichier ou une adresse est un seul mot, parfois long : il passe à la ligne après un trait ou un point, jamais au milieu d'un mot, et ne pousse rien hors de l'écran. */
export const coupable = (nom: string): ReactNode => (/\S{18,}/.test(nom) ? nom.split(/([_.@-])/).map((x, i) => (i % 2 ? <Fragment key={i}>{x}<wbr /></Fragment> : x)) : nom);

export function Modal({ open, onClose, title, children, wide, xl }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; xl?: boolean }) {
  const t = useT(), dire = useToast();
  const ref = useRef<HTMLDivElement>(null);
  // Un doigt à côté de la fenêtre, ou Échap, jetait sans un mot ce qu'il venait d'écrire. La première fois, elle le dit et reste ouverte ; la croix ferme toujours.
  const ecrit = useRef(false);
  const quitter = useRef(() => {});
  quitter.current = () => { if (ecrit.current) { ecrit.current = false; dire("info", t("Ce qui est écrit ici n'est pas enregistré. Refermer une seconde fois l'abandonne.", "What's written here isn't saved. Closing a second time discards it.")); } else closeRef.current(); };
  // onClose change à chaque rendu du parent (actualisation automatique du studio) : on garde la dernière
  // version dans une ref pour que l'ouverture (focus, défilement) ne soit faite qu'une fois.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // La dernière ouverte est devant (fenetres.ts) : une carte d'accord ne s'ouvre jamais derrière la fenêtre qui l'appelle.
  const [rang, setRang] = useState(1);
  useLayoutEffect(() => {
    if (!open) return;
    const place = prendreRang();
    setRang(place.rang);
    return place.fermer;
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("input,textarea,select,button")?.focus({ preventScroll: true });
    // La touche ne ferme que la fenêtre du dessus : le panneau ouvert à côté la voit déjà servie et reste en place.
    const auDessus = () => { const l = [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]')].map((el) => ({ el, rang: el.dataset.rang ? Number(el.dataset.rang) : null, z: Number(getComputedStyle(el).zIndex) || 0 })); return (celleDuDessus(l)?.el ?? ref.current) === ref.current; };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && auDessus()) { e.preventDefault(); quitter.current(); } };
    window.addEventListener("keydown", onKey);
    ecrit.current = false;
    const saisie = (e: Event) => { if (e.target instanceof Element && texteDuClient(e.target)) ecrit.current = true; }, garde = () => { ecrit.current = false; }, fenetre = ref.current;
    fenetre?.addEventListener("input", saisie);
    window.addEventListener("studio:ecrit", garde);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      fenetre?.removeEventListener("input", saisie);
      window.removeEventListener("studio:ecrit", garde);
      document.body.style.overflow = "";
      prev?.focus({ preventScroll: true });
    };
  }, [open]);
  if (!open) return null;
  return (
    <Portail>
    <div style={{ zIndex: hauteurDuRang(rang) }} className="fixed inset-0 flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && quitter.current()}>
      <div ref={ref} role="dialog" aria-modal="true" data-rang={rang} aria-label={title} className={cx("@container max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-line bg-card p-5 shadow-soft sm:rounded-3xl sm:p-7", xl ? "sm:max-w-6xl" : wide ? "sm:max-w-4xl" : "sm:max-w-lg")}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="min-w-0 font-display text-2xl [overflow-wrap:anywhere]">{coupable(title)}</h2>
          <button type="button" onClick={() => closeRef.current()} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-paper-2" aria-label={t("Fermer", "Close")}>
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
    </Portail>
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const t = useT(), sombre = useSombre();
  return (
    <button onClick={() => choisirIci(sombre ? "light" : "dark")} className={cx("grid size-10 place-items-center rounded-full border border-line bg-card text-ink transition hover:border-ink", className)} aria-label={sombre ? t("Passer en mode clair", "Switch to light mode") : t("Passer en mode sombre", "Switch to dark mode")}>
      {sombre ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cx("inline-flex items-center gap-2", className)}>
      <svg viewBox="0 0 64 64" className="size-8 shrink-0" aria-hidden>
        <rect width="64" height="64" rx="16" fill="currentColor" />
        <path d="M18 20h22v6H25v4h13v6H25v4h15v6H18z" fill="var(--paper)" />
        <circle cx="46" cy="44" r="5" fill="var(--marque, var(--signal))" />
      </svg>
      {!compact && (
        <span className="font-display text-[17px] font-semibold leading-none tracking-tight">
          E-COM STUDIO <span className="serif-i text-signal logo-ia">ia</span>
        </span>
      )}
    </span>
  );
}

export function formatDate(ms: number, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }, tz?: string) {
  return premierDuMois(new Intl.DateTimeFormat(intlLocale(currentLang()), { ...opts, timeZone: tz }).format(new Date(ms)));
}
export function formatBytes(n: number) {
  const [b, k, m] = currentLang() === "en" ? ["B", "KB", "MB"] : ["o", "Ko", "Mo"];
  if (n < 1024) return `${n} ${b}`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} ${k}`;
  return `${(n / 1024 / 1024).toFixed(1)} ${m}`;
}
