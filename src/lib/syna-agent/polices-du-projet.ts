/**
 * LES POLICES DE LA MARQUE, TELLES QUE LES LISENT LE SITE, LES PUBLICATIONS ET LES PUBLICITÉS (29 novembre 2026, accord
 * écrit du propriétaire : « la police des titres de la marque est celle qui écrit les grandes phrases de la planche, et non
 * la première nommée dans le spécimen »). Une marque enregistrée avant cette correction garde ses polices à l'envers tant
 * qu'aucune nouvelle planche en vrai n'est faite : elles sont relues ici, sans aucun appel, sur l'inventaire gardé de sa
 * planche en vrai (`policesDeLaMarqueEnregistree`). Sans planche en vrai, la marque est lue telle qu'elle est enregistrée.
 */
import { json, one } from "../db";
import type { Project } from "../projects";
import type { EtatPlancheEnVrai } from "./planche-en-vrai";
import { policesDeLaMarqueEnregistree } from "./planche-en-vrai-code";

/** La planche en vrai gardée dans le parcours du projet (une conversation par projet). */
function plancheEnVraiDuProjet(projectId: string): EtatPlancheEnVrai | null {
  try {
    const r = one<{ state_json: string | null }>("SELECT state_json FROM agent_conversations WHERE project_id=?", projectId);
    return (r ? json<any>(r.state_json ?? "{}", {})?.parcours?.plancheEnVrai : null) ?? null;
  } catch { return null; }
}

/** Les polices de la marque du projet, titres et textes dans leur rôle de la planche. */
export function policesDuProjet<F extends { heading: string; body: string }>(projectId: string | null | undefined, fonts: F | null | undefined): F | null | undefined {
  if (!projectId || !fonts) return fonts;
  return policesDeLaMarqueEnregistree(fonts, plancheEnVraiDuProjet(projectId));
}

/** Le projet, sa marque aux polices relues (le même objet quand rien ne change). */
export function avecLesPolicesDeLaMarque<P extends Pick<Project, "id" | "brand">>(p: P): P {
  const f = p.brand?.fonts;
  if (!f) return p;
  const g = policesDuProjet(p.id, f);
  return g === f || !g ? p : { ...p, brand: { ...p.brand!, fonts: g } };
}
