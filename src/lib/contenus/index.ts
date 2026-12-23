/**
 * Contenus métier injectés au rendu (#239) : biens immobiliers, carte du restaurant, réalisations des artisans. Un seul point d'entrée pour
 * l'aperçu, l'export et la publication du site hébergé ; le thème enregistré n'est jamais modifié, et un projet sans
 * contenu métier est rendu exactement comme avant.
 */
import { avecTextesDuProjet } from "../sites/fiche-legale";
import { avecLeBadgeDuTheme } from "../sites/badge";
import { withBiens } from "../biens";
import type { ThemeSpec } from "../theme/spec";
import { withCarte } from "./carte";
import { withRealisations } from "./realisations";
import { withIllustrations } from "./illustrations";

/**
 * Sections du thème enregistré dont le contenu vient d'un onglet métier et est remplacé au rendu (carte, réalisations) :
 * clé « gabarit:section » → onglet. SINA ne les retouche ni ne les retire (#276) ; sans contenu métier, aucune.
 */
export function managedSections(spec: ThemeSpec, projectId: string): Map<string, "carte" | "realisations"> {
  const out = new Map<string, "carte" | "realisations">();
  // Seulement ce que remplissent les onglets métier : ses coordonnées et ses textes obligatoires, posés partout, ne rendent
  // pas une section intouchable.
  const rendered = avecLesOnglets(spec, projectId);
  if (rendered === spec) return out;
  for (const [key, tpl] of Object.entries(spec.templates)) for (const [sid, sec] of Object.entries(tpl.sections)) {
    const after = rendered.templates[key]?.sections[sid];
    if (after && JSON.stringify(after) !== JSON.stringify(sec)) out.set(`${key}:${sid}`, /^ts-/.test(sec.type) ? "carte" : "realisations");
  }
  return out;
}

type Regards = { bien?: string | null; plat?: string | null; realisation?: string | null };
/** Les contenus tenus dans leurs onglets (Biens, Carte, Réalisations), posés sur le site. */
const avecLesOnglets = (spec: ThemeSpec, projectId: string, opts: Regards = {}): ThemeSpec =>
  withIllustrations(withRealisations(withCarte(withBiens(spec, projectId, { preview: opts.bien ?? null }), projectId, { preview: opts.plat ?? null }), projectId, { preview: opts.realisation ?? null }));

export function withContenus(spec: ThemeSpec, projectId: string, opts: Regards = {}): ThemeSpec {
  // Textes et liens obligatoires (sites/fiche-legale.ts) : la fiche de l'entreprise du moment, jamais une copie ancienne.
  return avecLeBadgeDuTheme(avecTextesDuProjet(projectId, avecLesOnglets(spec, projectId, opts)), projectId);
}
