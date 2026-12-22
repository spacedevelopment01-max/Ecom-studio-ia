/**
 * Thèmes du Studio : les coordonnées écrites dans les pages suivent la fiche de l'entreprise.
 *  - ce qui manquait à la composition (« [À compléter : adresse d'accueil] ») se remplit au rendu dès que la fiche le dit ;
 *  - ce qui change (nouveau téléphone, nouvel e-mail, nouvelle adresse) est remplacé dans le thème, par une nouvelle version.
 * L'aperçu, l'export et le site publié lisent la même chose ; aucune IA.
 */
import { currentTheme, saveThemeVersion } from "../projects";
import { L } from "../i18n-server";
import type { ThemeSpec } from "../theme/spec";

/** Ancienne valeur, nouvelle valeur ; « entier » : seulement un texte qui ne dit que cela (une ville ou des horaires se lisent aussi dans d'autres phrases). */
export type Paire = [string, string] | [string, string, "entier"];
export type Coordonnees = { phone?: string | null; email?: string | null; address?: string | null; hours?: string | null; area?: string | null; addressDiscreet?: boolean };

/** Remplace dans tous les textes du thème, en gardant tel quel l'objet quand rien ne change. */
function dansLesTextes(spec: ThemeSpec, f: (s: string) => string): ThemeSpec {
  let change = false;
  const va = (x: unknown): unknown => {
    if (typeof x === "string") { const y = f(x); if (y !== x) change = true; return y; }
    if (Array.isArray(x)) return x.map(va);
    if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, va(v)]));
    return x;
  };
  const s = spec as ThemeSpec & { groups?: unknown };
  const out = { ...spec, templates: va(spec.templates), ...(s.groups ? { groups: va(s.groups) } : {}), store: { ...spec.store, pages: va(spec.store?.pages ?? []), policies: va(spec.store?.policies ?? []) } } as ThemeSpec;
  return change ? out : spec;
}

const echappe = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const TROU = /\[(?:À|A) (?:compléter|renseigner|préciser|confirmer)\s*:\s*([^\]]+)\]|\[To complete\s*:\s*([^\]]+)\]/gi;

const VIDE = String.raw`\[(?:(?:À|A) (?:renseigner|compléter|préciser|confirmer)|To complete)\]`;
const DEVANT = new RegExp(String.raw`(^|[\s>(])(Adresse|Téléphone|Tél\.|E-?mail|Horaires|Address|Phone|Opening hours)(\s*:\s*(?:<[^>]+>\s*)?)${VIDE}`, "gi");
const JOINDRE = new RegExp(String.raw`(contactez-nous |écrivez-nous )(à )${VIDE}`, "gi");
/** Écrit sans crochets par certains thèmes : « Téléphone à renseigner », « E-mail : à renseigner ». */
const NU = /(^|[>\n])(\s*)(Téléphone|E-?mail|Adresse|Coordonnées|Horaires|Zone d'intervention)(\s*:)?\s+à (?:renseigner|préciser|compléter|confirmer)(?=\s*(?:$|[<\n.]))/gi;
/** « [Adresse à renseigner] », et la ligne « [Ville] » qui la suit : l'adresse de la fiche dit déjà la ville. */
const DEDANS = /\[Adresse à renseigner\](?:\s*<br\s*\/?>\s*\[Ville\])?|\[Address to complete\](?:\s*<br\s*\/?>\s*\[City\])?/gi;
/** Sections qui affichent « [À renseigner] » quand leur champ est vide : un champ vide y est toujours un trou. */
const CHAMPS: Record<string, (keyof Coordonnees)[]> = {
  "ts-contact": ["address", "phone", "email", "hours"], "an-contact": ["address", "phone", "email", "hours"], "pa-contact": ["address", "phone", "hours"], "pa-footer": ["address", "email", "phone"],
  "an-map": ["address"], "pa-place": ["address", "hours"], "an-salon": ["address"], "ts-restaurant": ["address"], "pa-cabinet": ["address"],
  "re-form": ["address", "phone", "email", "hours"],
};
function champsVides(spec: ThemeSpec, c: Coordonnees): ThemeSpec {
  // Adresse gardée discrète : la zone d'activité la remplace.
  const v: Coordonnees = { ...c, address: c.addressDiscreet ? c.area : c.address };
  let change = false;
  const va = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(va);
    if (!x || typeof x !== "object") return x;
    const o = Object.fromEntries(Object.entries(x).map(([k, y]) => [k, va(y)])) as { type?: unknown; settings?: Record<string, unknown> };
    const ks = typeof o.type === "string" && o.settings ? (CHAMPS[o.type] ?? []).filter((k) => !String(o.settings![k] ?? "").trim() && String(v[k] ?? "").trim()) : [];
    if (!ks.length) return o;
    change = true;
    return { ...o, settings: { ...o.settings, ...Object.fromEntries(ks.map((k) => [k, String(v[k]).trim()])) } };
  };
  const g = spec as ThemeSpec & { groups?: unknown };
  const out = { ...spec, templates: va(spec.templates), ...(g.groups ? { groups: va(g.groups) } : {}) } as ThemeSpec;
  return change ? out : spec;
}

/** Les trous qui attendent une coordonnée que la fiche connaît maintenant. */
export function avecCoordonnees(spec: ThemeSpec, c: Coordonnees): ThemeSpec {
  // « Visuels de démonstration à remplacer… » s'adressait au client : le visiteur lit « Images d'illustration ».
  const dit = (quoi: string): string | null => {
    const q = quoi.toLowerCase();
    if (/m[ée]diateur|h[ée]bergeur|assurance|forme|si[èe]ge|d[ée]lai|tarif/.test(q)) return null;
    if (/^(num[ée]ro de )?t[ée]l[ée]phone|^phone/.test(q)) return c.phone || (/e-?mail/.test(q) ? c.email : null) || null;
    if (/^(adresse )?e-?mail/.test(q)) return c.email || null;
    if (/^adresse|^address/.test(q)) return c.addressDiscreet ? null : c.address || null;
    if (/^zone|^service area/.test(q)) return c.area || null;
    if (/^horaires|^opening hours/.test(q)) return c.hours || null;
    return null;
  };
  // Le mot est parfois devant le trou (« Téléphone : [À renseigner] »), parfois dedans (« [Adresse à renseigner] »).
  const devant = (s: string) => s
    .replace(DEVANT, (m, avant: string, quoi: string, lien: string) => { const v = dit(quoi === "Tél." || quoi === "tél." ? "téléphone" : quoi); return v?.trim() ? `${avant}${quoi}${lien}${/<[a-z]/i.test(s) ? echappe(v.trim()) : v.trim()}` : m; })
    .replace(DEDANS, (m) => { const v = dit("adresse"); return v?.trim() ? (/<[a-z]/i.test(s) ? echappe(v.trim()) : v.trim()) : m; });
  // « contactez-nous à [À renseigner] » attend l'adresse e-mail, sinon le téléphone.
  const joindre = (s: string) => s.replace(JOINDRE, (m, avant: string, a: string) => (c.email ? `${avant}${a}${c.email}` : c.phone ? `${avant}au ${c.phone}` : m));
  const nu = (s: string) => s.replace(NU, (m, a: string, b: string, quoi: string, deux?: string) => {
    const v = /^coord/i.test(quoi) ? [c.phone, c.email].filter(Boolean).join(" · ") : dit(/^zone/i.test(quoi) ? "zone" : quoi);
    return v?.trim() ? `${a}${b}${deux ? `${quoi}${deux} ` : ""}${/<[a-z]/i.test(s) ? echappe(v.trim()) : v.trim()}` : m;
  });
  return champsVides(dansLesTextes(spec, (lu) => { const brut = lu.replace(/\b(V|v)isuel(s?) de démonstration\b(?:\s+à remplacer(?:\s|<br\s*\/?>)+par vos (?:propres )?(?:réalisations|photos|images))?/g, (_m, v: string, x: string) => `${v === "V" ? "I" : "i"}mage${x} d'illustration`), s = / à (?:renseigner|préciser|compléter|confirmer)/i.test(brut) ? nu(brut) : brut; return s.includes("[") ? joindre(devant(s)).replace(TROU, (m, fr?: string, en?: string) => { const v = dit((fr ?? en ?? "").trim()); return v?.trim() ? (/<[a-z]/i.test(s) ? echappe(v.trim()) : v.trim()) : m; }) : s; }), c);
}

const chiffres = (s: string) => s.replace(/\D/g, "").replace(/^33(?=\d{9}$)/, "0");
/** Ancienne coordonnée → nouvelle. Un téléphone est reconnu quelle que soit son écriture (« 06 12… », « tel:+336… »). */
export function remplaceCoordonnees(spec: ThemeSpec, paires: Paire[]): ThemeSpec {
  const utiles = paires.filter(([a, b]) => a.trim().length >= 4 && b.trim() && a.trim() !== b.trim());
  if (!utiles.length) return spec;
  return dansLesTextes(spec, (s) => utiles.reduce((x, [a, b, mode]) => {
    if (mode === "entier") return x.trim() === a.trim() ? b.trim() : x.split(`>${echappe(a.trim())}<`).join(`>${echappe(b.trim())}<`);
    if (!/@/.test(a) && /^[+\d][\d\s().-]{7,}$/.test(a.trim())) {
      const vieux = chiffres(a);
      return x.replace(/(tel:)?(\+?\d[\d\s().-]{7,}\d)/g, (m, tel: string | undefined, n: string) => (chiffres(n) === vieux ? (tel ? `tel:${b.replace(/[^\d+]/g, "")}` : b.trim()) : m));
    }
    return x.split(a.trim()).join(b.trim()).split(echappe(a.trim())).join(echappe(b.trim()));
  }, s));
}

export type Prestation = { key?: string; name: string; price?: string | null; duration?: string | null };
/**
 * Prestation renommée, prix ou durée changés : la carte (ou la ligne) qui porte exactement son nom suit. Un prix n'est
 * touché que dans l'élément qui nomme cette prestation : deux prestations au même prix ne se mélangent jamais.
 */
export function remplacePrestations(spec: ThemeSpec, avant: Prestation[], apres: Prestation[]): ThemeSpec {
  const suivies = avant.flatMap((a) => { const b = apres.find((x) => (a.key ? x.key === a.key : x.name === a.name)); return b && (b.name.trim() !== a.name.trim() || (b.price ?? "") !== (a.price ?? "") || (b.duration ?? "") !== (a.duration ?? "")) ? [{ a, b }] : []; });
  if (!suivies.length) return spec;
  let change = false;
  const va = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(va);
    if (!x || typeof x !== "object") return x;
    const o = Object.entries(x as Record<string, unknown>), mots = o.map(([, v]) => v).filter((v): v is string => typeof v === "string").map((v) => v.replace(/<[^>]+>/g, "").trim());
    const trouvees = suivies.filter(({ a }) => mots.includes(a.name.trim()));
    // Un élément qui nomme plusieurs prestations changées reste au client : on ne devine pas à laquelle va le prix.
    const s = trouvees.length === 1 ? trouvees[0] : null;
    return Object.fromEntries(o.map(([k, v]) => {
      if (typeof v !== "string" || !s) return [k, va(v)];
      let y = v.replace(/<[^>]+>/g, "").trim() === s.a.name.trim() ? v.replace(s.a.name.trim(), () => s.b.name.trim()) : v;
      for (const c of ["price", "duration"] as const) { const de = s.a[c]?.trim(), a = s.b[c]?.trim(); if (de && a && de !== a) y = y.split(de).join(a); }
      if (y !== v) change = true;
      return [k, y];
    }));
  };
  const g = spec as ThemeSpec & { groups?: unknown };
  const out = { ...spec, templates: va(spec.templates), ...(g.groups ? { groups: va(g.groups) } : {}) } as ThemeSpec;
  return change ? out : spec;
}

/** Une nouvelle version du thème en cours porte les nouvelles coordonnées ; sans changement, rien n'est créé. */
export function coordonneesDansLeTheme(projectId: string, paires: Paire[], prestations?: { avant: Prestation[]; apres: Prestation[] }): boolean {
  const cur = currentTheme(projectId);
  if (!cur) return false;
  const coord = remplaceCoordonnees(cur.spec as ThemeSpec, paires), spec = prestations ? remplacePrestations(coord, prestations.avant, prestations.apres) : coord;
  if (spec === cur.spec) return false;
  saveThemeVersion(projectId, spec, coord === cur.spec ? L("Prestations mises à jour partout sur le site", "Services updated across the website") : L("Coordonnées mises à jour partout sur le site", "Contact details updated across the website"), "system", undefined, cur.version.id);
  return true;
}
