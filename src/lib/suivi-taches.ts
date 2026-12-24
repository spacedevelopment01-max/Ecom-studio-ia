/**
 * Le suivi des tâches, dit simplement (22 décembre 2026) : l'état de chaque tâche en mots du client, l'endroit où voir
 * son résultat, et ce qu'il peut faire. Aucun mot technique, aucun type interne montré.
 */
export type EtatDeTache = "queued" | "running" | "paused" | "blocked" | "done" | "failed" | "cancelled";
export const ETATS_FINIS = ["done", "failed", "cancelled", "blocked"] as const;

/** Les tâches de fond d'une conversation (« SINA travaille ») ne sont pas des créations : elles ne vont pas à l'historique. */
export const HORS_HISTORIQUE = ["syna.agent"] as const;

export const ETAT_DE_TACHE: Record<EtatDeTache, { mots: [string, string]; ton: "neutral" | "info" | "ok" | "warn" | "bad" }> = {
  queued: { mots: ["En attente", "Waiting"], ton: "neutral" },
  running: { mots: ["En cours", "In progress"], ton: "info" },
  paused: { mots: ["En pause", "Paused"], ton: "warn" },
  blocked: { mots: ["Arrêtée", "Stopped"], ton: "warn" },
  done: { mots: ["Terminée", "Done"], ton: "ok" },
  failed: { mots: ["Non terminée", "Not completed"], ton: "bad" },
  cancelled: { mots: ["Annulée", "Cancelled"], ton: "neutral" },
};
export const etatDeTache = (status: string) => ETAT_DE_TACHE[status as EtatDeTache] ?? ETAT_DE_TACHE.queued;

const OU: [RegExp, string][] = [
  [/^syna\.(brand|logo|studio\.brand|image)|^brand\./, "marque"], [/^syna\.angles|^strategy\./, "strategie"],
  [/^syna\.product/, "catalogue"], [/^syna\.(site|dessin|mockup|custom)|^(shop|theme|copy|shopify)\./, "boutique"],
  [/^syna\.posts|^(social|post|content|calendar)\./, "publications"], [/^video\./, "videos"], [/^ads\./, "publicites"],
  [/^blog\./, "blog"], [/^(image|images|stock|cutout|canva)\./, "images"], [/^files\./, "fichiers"],
];
/** L'onglet où se trouve le résultat de cette tâche, ou null si elle n'en a pas d'évident. */
export const ouVoirLaTache = (type: string): string | null => OU.find(([re]) => re.test(type))?.[1] ?? null;

/**
 * L'historique relu : une tâche qui finit s'ajoute en haut, et les plus anciennes déjà ouvertes par le client le restent (elles se repliaient à chaque fin de
 * tâche), sauf celle qu'il vient de relancer. `page` : 0 pour une relecture, sinon la page de plus qu'il a demandée.
 */
export function fondreLHistorique<T extends { id: string }>(avant: readonly T[] | null, recues: readonly T[], page: number, enCours: readonly { id: string }[]): T[] {
  if (!avant) return [...recues];
  if (page) return [...avant, ...recues.filter((j) => !avant.some((a) => a.id === j.id))];
  return [...recues, ...avant.filter((a) => ![...recues, ...enCours].some((j) => j.id === a.id))];
}

/** Peut-on l'annuler ? Tant qu'elle n'est pas finie. */
export const annulable = (status: string) => ["queued", "running", "paused"].includes(status);
/**
 * Que faire d'une tâche qui n'est pas allée au bout ? Celles que SINA mène se reprennent avec elle (elle sait ce qui est
 * déjà payé et ne le repaie pas) ; les autres se relancent d'ici, après confirmation (la suite peut compter sur le budget).
 */
export const repriseDe = (type: string, status: string): "sina" | "relancer" | null =>
  !["failed", "cancelled", "blocked"].includes(status) ? null : type.startsWith("syna.") ? "sina" : "relancer";

/** La raison d'un arrêt, sans texte technique (code, trace, anglais de machine) : sinon une phrase simple. */
export function raisonDeLArret(j: { status: string; error?: string | null; message?: string | null }, lang: "fr" | "en"): string | null {
  if (!["failed", "blocked", "cancelled"].includes(j.status)) return null;
  // Le plafond de sécurité d'une création s'écrit pour le Studio dans `error`, et pour le client dans `message`.
  const plafond = /^(?:plafond de d[ée]pense|borne des reprises)/i.test(j.error ?? "");
  const brut = ((plafond ? j.message : j.error) || (j.status === "cancelled" ? "" : j.message) || "").trim();
  if (brut && brut.length <= 400 && !/\b(Error|Exception|undefined|null|SQL\w*|ECONN\w*|ENOENT|fetch failed|status code)\b|\bat .*:\d+|\.[jt]sx?:\d+|[{}<>]/.test(brut)) return brut;
  if (j.status === "cancelled") return lang === "en" ? "You stopped it. What was already finished is kept." : "Vous l'avez arrêtée. Ce qui était déjà fini est gardé.";
  return lang === "en" ? "The Studio could not finish it. What was already finished is kept." : "Le Studio n'a pas pu la terminer. Ce qui était déjà fini est gardé.";
}

/** Durée réelle d'une tâche finie, en mots (« 14 min »). */
export function dureeDeTache(debut: number, fin: number | null | undefined, lang: "fr" | "en"): string | null {
  if (!fin || fin < debut) return null;
  const s = Math.round((fin - debut) / 1000);
  if (s < 60) return lang === "en" ? "under a minute" : "moins d'une minute";
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}
