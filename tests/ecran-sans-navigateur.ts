/**
 * UN ÉCRAN DU STUDIO QUI VIT, SANS NAVIGATEUR (24 décembre 2026, chasse aux réglages qui se défont). « Je règle, l'écran se relit, mon réglage est
 * toujours là » ne se voit ni sur une page dessinée une fois, ni dans le code relu : il faut cliquer, écrire, attendre, regarder. Juste assez de
 * page pour que React fasse vivre le vrai composant : ni mise en forme, ni mesures, ni images. À importer AVANT l'écran éprouvé.
 */
import { act, createElement, type ReactNode } from "react";

type Ecouteurs = Map<string, Set<(e: unknown) => void>>;
class Noeud {
  parentNode: Noeud | null = null; childNodes: Noeud[] = []; nodeValue: string | null = null; ecouteurs: Ecouteurs = new Map(); namespaceURI = "http://www.w3.org/1999/xhtml";
  constructor(public nodeType: number, public nodeName: string) {}
  get ownerDocument() { return page as unknown as Document; }
  get parentElement() { return this.parentNode; }
  get children() { return this.childNodes.filter((x) => x.nodeType === 1); }
  get firstChild(): Noeud | null { return this.childNodes[0] ?? null; }
  get lastChild(): Noeud | null { return this.childNodes.at(-1) ?? null; }
  get nextSibling(): Noeud | null { const l = this.parentNode?.childNodes ?? []; return l[l.indexOf(this) + 1] ?? null; }
  get previousSibling(): Noeud | null { const l = this.parentNode?.childNodes ?? []; return l[l.indexOf(this) - 1] ?? null; }
  get isConnected() { return page.documentElement.contains(this); }
  get textContent(): string { return this.nodeType === 3 ? this.nodeValue ?? "" : this.childNodes.map((x) => x.textContent).join(""); }
  set textContent(t: string) { if (this.nodeType === 3) { this.nodeValue = t; return; } for (const x of this.childNodes) x.parentNode = null; this.childNodes = []; if (t) this.appendChild(page.createTextNode(t)); }
  insertBefore(x: Noeud, avant: Noeud | null) { x.parentNode?.removeChild(x); const i = avant ? this.childNodes.indexOf(avant) : -1; if (i < 0) this.childNodes.push(x); else this.childNodes.splice(i, 0, x); x.parentNode = this; return x; }
  appendChild(x: Noeud) { return this.insertBefore(x, null); }
  removeChild(x: Noeud) { this.childNodes = this.childNodes.filter((y) => y !== x); x.parentNode = null; return x; }
  remove() { this.parentNode?.removeChild(this); }
  contains(x: Noeud | null): boolean { for (let y = x; y; y = y.parentNode) if (y === this) return true; return false; }
  addEventListener(k: string, f: (e: unknown) => void) { (this.ecouteurs.get(k) ?? this.ecouteurs.set(k, new Set()).get(k)!).add(f); }
  removeEventListener(k: string, f: (e: unknown) => void) { this.ecouteurs.get(k)?.delete(f); }
  dispatchEvent(e: { type: string }) { for (const f of [...(this.ecouteurs.get(e.type) ?? [])]) f(e); return true; }
}
/** Un sélecteur simple : « button », « [data-x] li », « input[type="file"] », séparés par des virgules. */
const seul = (x: Element_, s: string) => {
  const m = /^([a-z0-9*-]*)((?:\[[^\]]+\])*)$/i.exec(s);
  return !!m && (!m[1] || m[1] === "*" || x.nodeName === m[1].toUpperCase()) && [...m[2].matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([, k, v]) => (v === undefined ? x.attributs.has(k) : x.attributs.get(k) === v));
};
const correspond = (x: Element_, selecteur: string): boolean => selecteur.split(",").some((s) => {
  // « textarea:not(:disabled) » : un champ où écrire vraiment.
  if (s.includes(":not(:disabled)")) return !x.hasAttribute("disabled") && correspond(x, s.replaceAll(":not(:disabled)", ""));
  const mots = s.trim().split(/\s+(?![^[]*\])/), dernier = mots.pop()!;
  if (!seul(x, dernier)) return false;
  let y: Noeud | null = x.parentNode;
  for (const m of mots.reverse()) { while (y && !(y instanceof Element_ && seul(y, m))) y = y.parentNode; if (!y) return false; y = y.parentNode; }
  return true;
});
class Element_ extends Noeud {
  attributs = new Map<string, string>(); style: Record<string, unknown> = { setProperty(k: string, v: string) { (this as Record<string, unknown>)[k] = v; } };
  value = ""; defaultValue = ""; checked = false; defaultChecked = false; selected = false; defaultSelected = false; files: File[] | null = null; innerHTML = ""; scrollHeight = 0; tabIndex = 0;
  constructor(nom: string) { super(1, nom.toUpperCase()); }
  get tagName() { return this.nodeName; }
  get id() { return this.attributs.get("id") ?? ""; }
  get dataset(): Record<string, string> { return Object.fromEntries([...this.attributs].filter(([k]) => k.startsWith("data-")).map(([k, v]) => [k.slice(5).replace(/-(\w)/g, (_, c: string) => c.toUpperCase()), v])); }
  get options() { return this.querySelectorAll("option"); }
  get type() { return this.attributs.get("type") ?? ""; }
  set type(t: string) { this.attributs.set("type", t); }
  setAttribute(k: string, v: string) { this.attributs.set(k, String(v)); }
  setAttributeNS(_: string, k: string, v: string) { this.setAttribute(k, v); }
  getAttribute(k: string) { return this.attributs.get(k) ?? null; }
  hasAttribute(k: string) { return this.attributs.has(k); }
  getAttributeNames() { return [...this.attributs.keys()]; }
  removeAttribute(k: string) { this.attributs.delete(k); }
  matches(s: string) { return correspond(this, s); }
  closest(s: string): Element_ | null { for (let y: Noeud | null = this; y; y = y.parentNode) if (y instanceof Element_ && correspond(y, s)) return y; return null; }
  querySelectorAll(s: string): Element_[] { return this.childNodes.flatMap((x) => (x instanceof Element_ ? [...(correspond(x, s) ? [x] : []), ...x.querySelectorAll(s)] : [])); }
  querySelector(s: string): Element_ | null { return this.querySelectorAll(s)[0] ?? null; }
  focus() { page.activeElement = this; }
  blur() { page.activeElement = page.body; }
  click() { /* la fenêtre du téléphone, un fichier qui part : hors de l'écran */ }
  select() { /* rien à surligner */ } setSelectionRange() { /* idem */ } setPointerCapture() { /* idem */ } scrollIntoView() { /* idem */ }
  getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0 }; }
  getClientRects() { return this.closest("[hidden]") ? [] : [this.getBoundingClientRect()]; }
  get offsetParent(): Element_ | null { return this.closest("[hidden]") ? null : page.body; }
}
class Page extends Noeud {
  documentElement = new Element_("html"); head = new Element_("head"); body = new Element_("body"); activeElement: Element_ = this.body; visibilityState = "visible"; readyState = "complete"; cookie = "";
  constructor() { super(9, "#document"); }
  get defaultView() { return globalThis.window; }
  createElement(n: string) { return new Element_(n); }
  createElementNS(ns: string, n: string) { const x = new Element_(n); x.namespaceURI = ns; return x; }
  createTextNode(t: string) { const x = new Noeud(3, "#text"); x.nodeValue = t; return x; }
  createComment(t: string) { const x = new Noeud(8, "#comment"); x.nodeValue = t; return x; }
  querySelectorAll(s: string) { return this.documentElement.querySelectorAll(s); }
  querySelector(s: string) { return this.documentElement.querySelector(s); }
  getElementById(id: string) { return this.documentElement.querySelector(`[id="${id}"]`); }
  execCommand() { return false; }
}
const page = new Page(), memoire = new Map<string, string>(), visite = new Map<string, string>(), fenetre = new Noeud(0, "#window");
page.childNodes = [page.documentElement]; page.documentElement.parentNode = page; page.documentElement.appendChild(page.head); page.documentElement.appendChild(page.body);
class Observateur { observe() { /* rien ne se mesure ici */ } unobserve() { /* idem */ } disconnect() { /* idem */ } }
const g = globalThis as unknown as Record<string, unknown>;
Object.assign(g, {
  IS_REACT_ACT_ENVIRONMENT: true, window: globalThis, document: page, location: new URL("https://studio.test/studio/p1/marque"), history: { replaceState() { /* l'adresse ne bouge pas */ }, pushState() { /* idem */ } },
  localStorage: { getItem: (k: string) => memoire.get(k) ?? null, setItem: (k: string, v: string) => void memoire.set(k, v), removeItem: (k: string) => void memoire.delete(k) },
  sessionStorage: { getItem: (k: string) => visite.get(k) ?? null, setItem: (k: string, v: string) => void visite.set(k, v), removeItem: (k: string) => void visite.delete(k), key: (i: number) => [...visite.keys()][i] ?? null, get length() { return visite.size; } },
  CSS: { escape: (x: string) => x.replace(/["\\\]]/g, "\\$&") },
  requestAnimationFrame: (f: () => void) => setTimeout(f, 0), cancelAnimationFrame: clearTimeout, ResizeObserver: Observateur, IntersectionObserver: Observateur, HTMLElement: Element_, HTMLIFrameElement: class {},
  getComputedStyle: () => ({ zIndex: "0" }), matchMedia: () => ({ matches: false, addEventListener() { /* jamais */ }, removeEventListener() { /* jamais */ } }),
  addEventListener: fenetre.addEventListener.bind(fenetre), removeEventListener: fenetre.removeEventListener.bind(fenetre), dispatchEvent: fenetre.dispatchEvent.bind(fenetre),
});
/** La mémoire de l'appareil, vidée entre deux essais. */
export const oublierLAppareil = () => { memoire.clear(); visite.clear(); };
export const pause = (ms = 0) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });

export const proprietes = (x: Noeud): Record<string, (e: unknown) => unknown> & { disabled?: boolean; type?: string } => (x as unknown as Record<string, never>)[Object.keys(x).find((k) => k.startsWith("__reactProps$")) ?? ""] ?? {};
/** Déclenche un geste comme la page le ferait : sur l'élément, puis sur ceux qui le contiennent ; sans attendre ce qu'il a lancé. */
export async function geste(x: Element_, nom: string, plus: Record<string, unknown> = {}) {
  let monte = true;
  const e = { type: nom, target: x, preventDefault() { /* pas de geste par défaut ici */ }, stopPropagation() { monte = false; }, nativeEvent: {}, ...plus };
  await act(async () => { for (let y: Noeud | null = x; y && monte; y = y.parentNode) proprietes(y)[nom]?.({ ...e, currentTarget: y }); });
  await pause(5);
}
export async function cliquer(x: Element_) {
  const p = proprietes(x);
  if (p.disabled) return;
  await geste(x, "onClick");
  const f = x.nodeName === "BUTTON" && (p.type ?? "submit") === "submit" ? x.closest("form") : null;
  if (f) await geste(f, "onSubmit");
}
export async function ecrire(x: Element_, texte: string) { x.value = texte; await geste(x, "onChange"); }

const ouverts = new Set<() => Promise<void>>();
/** Referme les écrans laissés ouverts par un essai qui a échoué. */
export const toutFermer = async () => { for (const f of [...ouverts]) await f(); };
/** Affiche un écran et rend de quoi s'en servir comme lui. */
export async function afficher(ecran: ReactNode) {
  const { createRoot } = await import("react-dom/client"), { ToastProvider } = await import("@/components/ui"), { LangProvider } = await import("@/components/i18n");
  const boite = page.body.appendChild(page.createElement("div")) as Element_, racine = createRoot(boite as unknown as HTMLElement);
  const dessiner = (e: ReactNode) => act(async () => { racine.render(createElement(LangProvider, { initial: "fr", children: createElement(ToastProvider, { children: e }) })); });
  const fermer = async () => { if (!ouverts.delete(fermer)) return; await act(async () => { racine.unmount(); boite.remove(); }); };
  ouverts.add(fermer);
  await dessiner(ecran);
  const tous = (s: string) => page.querySelectorAll(s), nom = (x: Element_) => (x.getAttribute("aria-label") ?? x.textContent).replace(/\s+/g, " ").trim();
  const trouver = (s: string, dit: string | RegExp) => tous(s).find((x) => (typeof dit === "string" ? nom(x) === dit : dit.test(nom(x))));
  return {
    texte: () => page.body.textContent.replace(/\s+/g, " "), tous, un: (s: string) => tous(s)[0], redessiner: dessiner,
    bouton: (dit: string | RegExp) => { const x = trouver("button", dit); if (!x) throw new Error(`Pas de bouton « ${dit} » dans : ${tous("button").map(nom).join(" | ")}`); return x; },
    aLeBouton: (dit: string | RegExp) => !!trouver("button", dit),
    // Éteint pour une raison, un bouton du Studio reste pressable et la dit (`Button`, ui.tsx) : il porte « aria-disabled » au lieu de « disabled ».
    eteint: (x: Element_) => { const p = proprietes(x) as { disabled?: boolean; "aria-disabled"?: boolean }; return !!(p.disabled || p["aria-disabled"]); },
    champ: (dit: string | RegExp) => { const x = trouver("input,textarea,select", dit); if (!x) throw new Error(`Pas de champ « ${dit} »`); return x; },
    fermer,
  };
}
