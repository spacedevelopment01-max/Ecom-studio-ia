/**
 * Contenus métier injectés au rendu (#239) : biens immobiliers, carte du restaurant, réalisations des artisans. Un seul point d'entrée pour
 * l'aperçu, l'export et la publication du site hébergé ; le thème enregistré n'est jamais modifié, et un projet sans
 * contenu métier est rendu exactement comme avant.
 */
import { avecTextesDuProjet } from "../sites/fiche-legale";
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
  // Seulement ce que le client tient dans ses onglets : une coordonnée ou une mention posée au rendu ne réserve pas la section.
  const rendered = withRealisations(withCarte(withBiens(spec, projectId, { preview: null }), projectId, { preview: null }), projectId, { preview: null });
  if (rendered === spec) return out;
  for (const [key, tpl] of Object.entries(spec.templates)) for (const [sid, sec] of Object.entries(tpl.sections)) {
    const after = rendered.templates[key]?.sections[sid];
    if (after && JSON.stringify(after) !== JSON.stringify(sec)) out.set(`${key}:${sid}`, /^ts-/.test(sec.type) ? "carte" : "realisations");
  }
  return out;
}

export function withContenus(spec: ThemeSpec, projectId: string, opts: { bien?: string | null; plat?: string | null; realisation?: string | null } = {}): ThemeSpec {
  // Textes et liens obligatoires (sites/fiche-legale.ts) : la fiche de l'entreprise du moment, jamais une copie ancienne.
  return avecTextesDuProjet(projectId, withIllustrations(withRealisations(withCarte(withBiens(spec, projectId, { preview: opts.bien ?? null }), projectId, { preview: opts.plat ?? null }), projectId, { preview: opts.realisation ?? null })));
}
