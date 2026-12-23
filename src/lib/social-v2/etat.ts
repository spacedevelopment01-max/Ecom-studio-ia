/**
 * OÙ EN EST UNE PUBLICATION, DIT AU CLIENT (partagé par l'onglet, le calendrier et le menu : un seul compte, une seule règle).
 */
export type Ton = "neutral" | "info" | "warn" | "ok" | "bad" | "ink" | "signal";
export type Etat = { cle: string; fr: string; en: string; ton: Ton; barre: string };
const E = (cle: string, fr: string, en: string, ton: Ton, barre: string): Etat => ({ cle, fr, en, ton, barre });
export const ETATS = {
  idee: E("idee", "Idée", "Idea", "neutral", "bg-line"),
  brouillon: E("brouillon", "Brouillon", "Draft", "neutral", "bg-line"),
  visuel: E("visuel", "Visuel en préparation", "Visual being made", "info", "bg-info"),
  relire: E("relire", "À relire", "To review", "warn", "bg-warn"),
  corriger: E("corriger", "À corriger", "To fix", "bad", "bg-bad"),
  confirmer: E("confirmer", "À confirmer", "To confirm", "warn", "bg-warn"),
  completer: E("completer", "À compléter", "To complete", "warn", "bg-warn"),
  prete: E("prete", "Prête", "Ready", "ok", "bg-ok"),
  publier: E("publier", "À publier", "To post", "signal", "bg-signal"),
  programmee: E("programmee", "Programmée", "Scheduled", "ok", "bg-ok"),
  pause: E("pause", "En pause", "Paused", "neutral", "bg-line"),
  envoi: E("envoi", "En train de partir", "Being sent", "info", "bg-info"),
  publiee: E("publiee", "Publiée", "Posted", "ink", "bg-ink"),
  echec: E("echec", "À reprendre", "To redo", "bad", "bg-bad"),
  verifier: E("verifier", "À vérifier", "To verify", "bad", "bg-bad"),
  annulee: E("annulee", "Annulée", "Cancelled", "neutral", "bg-line"),
} as const;

/** Ce qu'il faut savoir d'une publication pour dire où elle en est. */
export type PublicationVue = { status: string; blocking: string[]; scheduledAt: number | null; horsAngle?: unknown; aRegarder?: number };

/**
 * Le statut montré. Sans compte relié (`relie` faux), rien ne part tout seul : une publication validée est « prête », puis
 * « à publier » quand son heure est passée. Une publication retenue dit toujours pourquoi, jamais « prête ».
 */
export function etatDe(p: PublicationVue, relie: boolean, maintenant = Date.now()): Etat {
  if (p.status === "published") return ETATS.publiee;
  if (p.status === "cancelled") return ETATS.annulee;
  if (p.status === "generating") return ETATS.visuel;
  if (p.status === "publishing") return ETATS.envoi;
  if (p.status === "uncertain") return ETATS.verifier;
  if (p.blocking.some((b) => /compl[ée]ter|to complete/i.test(b))) return ETATS.completer;
  // Validée avant l'angle ou les informations d'aujourd'hui : jamais « prête » tant qu'il n'a pas dit qu'elle convient toujours.
  if (p.horsAngle && !p.blocking.length) return ETATS.confirmer;
  // Une vidéo ou une image qui n'attend que son regard : à relire, pas à corriger.
  const regards = p.aRegarder ?? 0;
  if (regards && p.blocking.length === regards && p.status !== "failed" && p.status !== "planned" && p.status !== "draft") return ETATS.relire;
  if (["approved", "scheduled", "paused"].includes(p.status)) {
    if (p.blocking.length) return ETATS.corriger;
    if (relie && p.status === "scheduled") return ETATS.programmee;
    if (relie && p.status === "paused") return ETATS.pause;
    return p.scheduledAt && p.scheduledAt <= maintenant ? ETATS.publier : ETATS.prete;
  }
  if (p.status === "failed") return ETATS.echec;
  if (p.blocking.length && p.status === "review") return ETATS.corriger;
  return p.status === "planned" ? ETATS.idee : p.status === "draft" ? ETATS.brouillon : ETATS.relire;
}

const A_FAIRE = new Set<string>([ETATS.relire, ETATS.corriger, ETATS.confirmer, ETATS.completer, ETATS.brouillon, ETATS.idee, ETATS.echec, ETATS.verifier, ETATS.visuel].map((e) => e.cle));
/** Elle attend le client : à relire, à corriger, à compléter… Le menu et la page comptent ainsi la même chose. */
export const aFaire = (e: Etat) => A_FAIRE.has(e.cle);
