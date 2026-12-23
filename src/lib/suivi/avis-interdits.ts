/**
 * LES MÉTIERS QUI NE DEMANDENT PAS D'AVIS (23 décembre 2026). La communication d'un médecin ne fait pas appel à des témoignages de tiers (code de
 * la santé publique, article R. 4127-19-1, lu chez l'Ordre des médecins) ; les autres professions de santé qui ont un ordre suivent la même
 * règle dans leur propre code. Le Studio ne leur propose donc jamais de demander un avis, ne l'écrit pas, et dit pourquoi. Répondre à un avis
 * reçu reste possible. Un ostéopathe, une naturopathe ou une orthophoniste n'ont pas d'ordre : rien ne change pour eux.
 */
import { L } from "../i18n-server";
import { loadProject } from "../projects";
import { contient } from "../saison/moments";
import { plat } from "../syna-agent/faits-a-montrer";
import { journeyDuProjet } from "../syna-agent/fiche";
import { activiteDe } from "../syna-agent/metiers";

const A_ORDRE = ["medecin*", "cabinet medical", "generaliste*", "chirurgien*", "dentiste*", "cabinet dentaire", "orthodont*", "kinesitherap*", "kine", "infirmier*", "infirmiere*", "sage-femme*", "podolog*", "pharmacien*", "pharmacie", "psychiatre*", "dermatolog*", "ophtalmolog*", "gynecolog*", "pediatre*", "cardiolog*", "radiolog*"];
/** La raison, à dire telle quelle ; `null` : son métier peut demander un avis. */
export function avisInterdits(projectId: string): string | null {
  const texte = (() => { try { const p = loadProject(projectId); return plat([activiteDe(p, journeyDuProjet(projectId)?.j ?? null), ...p.services.services.map((s) => s.name)].join(" . ")); } catch { return ""; } })();
  return A_ORDRE.some((mot) => contient(texte, mot)) ? L("dans les métiers de la santé, le code de déontologie interdit de faire appel aux témoignages de ses patients", "in health professions, the code of ethics forbids relying on patients' testimonials") : null;
}
