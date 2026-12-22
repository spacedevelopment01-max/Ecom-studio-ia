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

/** Les trous qui attendent une coordonnée que la fiche connaît maintenant. */
export function avecCoordonnees(spec: ThemeSpec, c: Coordonnees): ThemeSpec {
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
  return dansLesTextes(spec, (s) => (s.includes("[") ? s.replace(TROU, (m, fr?: string, en?: string) => { const v = dit((fr ?? en ?? "").trim()); return v?.trim() ? (/<[a-z]/i.test(s) ? echappe(v.trim()) : v.trim()) : m; }) : s));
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

/** Une nouvelle version du thème en cours porte les nouvelles coordonnées ; sans changement, rien n'est créé. */
export function coordonneesDansLeTheme(projectId: string, paires: Paire[]): boolean {
  const cur = currentTheme(projectId);
  if (!cur) return false;
  const spec = remplaceCoordonnees(cur.spec as ThemeSpec, paires);
  if (spec === cur.spec) return false;
  saveThemeVersion(projectId, spec, L("Coordonnées mises à jour partout sur le site", "Contact details updated across the website"), "system", undefined, cur.version.id);
  return true;
}
