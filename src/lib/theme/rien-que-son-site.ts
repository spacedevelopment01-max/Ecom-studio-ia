/**
 * LE FICHIER D'UN SITE CRÉÉ PAR SINA NE CONTIENT QUE CE SITE (23 décembre 2026). Il partait avec près de 350 parties des anciens thèmes tout
 * faits : dans l'éditeur de sa boutique, « Ajouter une section » les listait toutes, et les réglages proposaient « Fraise », « Onde » ou
 * « Sillon ». Restent ses parties, celles que la plateforme demande (recherche, blog, comptes, panier, applications) et ce qu'elles appellent.
 * Rien de ce qui s'affiche ne change : les réglages gardent leur valeur, seule la liste des autres choix s'en va.
 */
import type { ThemeSpec } from "./spec";

const SIENNE = /^es-custom-/, EN_TETE = /^\s*\/\*[\s\S]*?\*\/\s*/;
/** Les choix d'un thème tout fait, sans objet pour un site conçu pour lui. */
const D_UN_AUTRE_THEME = new Set(["style_preset", "theme_kit", "ds_language", "editorial_profile", "conversion_profile"]);
/** Les parties que la plateforme appelle d'elle-même, sans qu'aucun gabarit les nomme. */
const TOUJOURS = ["apps"];

/** Son accueil n'est fait que de ses propres parties : le site vient de SINA, pas d'un thème choisi. */
export function vientDeSina(spec: ThemeSpec): boolean {
  const accueil = Object.values(spec.templates.index?.sections ?? {});
  return !spec.imported && accueil.length > 0 && accueil.every((s) => SIENNE.test(s.type));
}

export function rienQueSonSite(spec: ThemeSpec, files: Map<string, string>, lang: "fr" | "en"): Map<string, string> {
  if (!vientDeSina(spec)) return files;
  const gardees = new Set(TOUJOURS), lues = new Set<string>();
  const appelle = (texte: string) => { for (const m of texte.matchAll(/\{%-?\s*section\s+['"]([\w-]+)['"]/g)) gardees.add(m[1]); };
  for (const [p, contenu] of files) {
    if (/^(?:templates\/.+|sections\/[^/]+-group)\.json$/.test(p)) for (const s of Object.values((JSON.parse(contenu.replace(EN_TETE, "")) as { sections?: Record<string, { type: string }> }).sections ?? {})) gardees.add(s.type);
    else if (p.endsWith(".liquid") && !p.startsWith("sections/")) appelle(contenu);
  }
  // Une partie gardée peut en appeler une autre.
  for (let avant = -1; avant !== gardees.size;) { avant = gardees.size; for (const s of [...gardees]) if (!lues.has(s)) { lues.add(s); appelle(files.get(`sections/${s}.liquid`) ?? ""); } }
  for (const p of [...files.keys()]) { const nom = /^sections\/([^/]+)\.liquid$/.exec(p)?.[1]; if (nom && !gardees.has(nom) && !SIENNE.test(nom)) files.delete(p); }

  const reglages = files.get("config/settings_schema.json");
  if (reglages) {
    const groupes = JSON.parse(reglages.replace(EN_TETE, "")) as { settings?: { id?: string; type?: string; default?: unknown; info?: string; options?: { value: string; label: string }[] }[] }[];
    for (const s of groupes.flatMap((g) => g.settings ?? [])) {
      if (s.type !== "select" || !s.id || !D_UN_AUTRE_THEME.has(s.id)) continue;
      const valeur = String((spec.settings as Record<string, unknown>)[s.id] ?? s.default ?? s.options?.[0]?.value ?? "");
      s.options = [{ value: valeur, label: lang === "en" ? "Your site's own" : "Celui de votre site" }]; s.default = valeur;
      delete s.info;
    }
    files.set("config/settings_schema.json", `${JSON.stringify(groupes, null, 2)}\n`);
  }
  return files;
}
