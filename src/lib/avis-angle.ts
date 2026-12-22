import { angleDeSina, type StrategyState } from "./marketing-strategy/types";

/**
 * L'encadré des angles en haut d'un onglet : seulement quand il y a un vrai geste à faire, et là où il se fait. Des
 * publications programmées qui ne partiront pas (l'envoi les refuse, `assertContentAlignment`), ou des informations
 * changées depuis le choix de l'angle. Sans angle, ou quand rien n'attend, rien ne s'affiche ; la protection, elle, reste.
 */
export type AvisAngle = { genre: "programmees"; nombre: number } | { genre: "informations" };
const PUBLICATIONS = ["publications", "calendrier"], CREATION = [...PUBLICATIONS, "publicites", "blog"];

export function avisAngle(s: Pick<StrategyState, "scope" | "active" | "alignment" | "analysis"> | null | undefined, onglet: string): AvisAngle | null {
  if (!s?.active || s.scope === "service_communication") return null;
  const nombre = s.alignment.filter((c) => c.module === "post" && c.scheduled && !c.published && !c.aligned).length;
  if (nombre && PUBLICATIONS.includes(onglet)) return { genre: "programmees", nombre };
  // Un angle choisi avec SINA tient quand il complète ou corrige sa fiche : rien à revoir.
  if (CREATION.includes(onglet) && !angleDeSina(s.active.angleId) && s.active.inputDigest !== (s.analysis.currentInputDigest ?? s.analysis.inputDigest)) return { genre: "informations" };
  return null;
}
