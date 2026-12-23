/** Parler d'un devis, d'une facture ou d'une demande comme le ferait un artisan. Aucune IA, aucun calcul : la même règle pour l'écran, le PDF et SINA. */

/** « 2 heures », « 1 forfait », « 12,5 m² » : l'unité prend son s, sauf un sigle, une abréviation ou un mot qui finit déjà par s, x ou z. */
export function quantiteDite(quantite: number, unite: string, langue: "fr" | "en" = "fr"): string {
  const n = quantite.toLocaleString(langue === "en" ? "en-GB" : "fr-FR", { maximumFractionDigits: 3 }), u = unite.trim();
  if (Math.abs(quantite) < 2) return `${n} ${u}`.trim();
  return `${n} ${u.split(" ").map((mot) => (/^\p{L}{4,}$/u.test(mot) && !/[sxz]$/i.test(mot) && !/^(par|pour|avec|sans|dans)$/i.test(mot) ? `${mot}s` : mot)).join(" ")}`.trim();
}

/** Il n'a pas dit l'unité : son mot la donne souvent (« Heure de travail », « Main d'œuvre »). Deux forfaits, personne ne facture ça. */
export function uniteDevinee(libelle: string, quantite: number, services: boolean): string {
  if (/\bheures?\b/i.test(libelle) || (quantite !== 1 && /main[\s-]+d['’]\s*(?:œ|oe)uvre/i.test(libelle))) return "heure";
  if (/\b(?:jours?|journées?)\b/i.test(libelle) && !/\bà la journée\b/i.test(libelle)) return "jour";
  return services && quantite === 1 ? "forfait" : "unité";
}

const POLITESSE = /^\s*(?:(?:bonjour|bonsoir|salut|coucou|hello|hi|madame|monsieur|mesdames|messieurs)\b[\s,.!]*|merci\b[^,.!?\n]*[,.!]\s*)+/i;
/** « je voudrais », « pourriez-vous me faire », « j'ai besoin d' » : l'envie, avant ce qu'il demande vraiment. */
const ENVIE = /^(?:(?:je|nous|on)\s+(?:voudr\p{L}+|souhait\p{L}*|aimer\p{L}+|cherch\p{L}+|recherch\p{L}+|ve(?:ux|ut)|voulons)|j['’]\s*(?:aimer\p{L}+|ai\s+besoin|ai(?=\s+(?:une?|des)\s))|(?:nous\s+avons|on\s+a)\s+besoin|(?:vous\s+)?(?:pou(?:vez|rriez|vons|rrions)|serait-il\s+possible)(?:[\s-]+(?:vous|nous))?|est-ce\s+que\s+(?:vous|je|nous)\s+\p{L}+|c['’]est\s+pour)\b\s*(?:(?:de|d['’]|me|m['’]|nous)\s*)*/iu;
const ARTICLE = /^(?:l['’]|(?:un|une|le|la|les|des|du|de|mon|ma|mes|notre|nos)\s+|d['’])/i;

/** Un « Urgent : » devant, un « svp » à la fin : ce n'est pas la demande. */
const DEVANT = /^(?:tr[eè]s\s+)?(?:urgente?|urgence|sos)\s*[:!,.–-]+\s*/i, FIN = /[\s,]+(?:svp|s['’]il (?:vous|te) pla[iî]t|merci(?: d['’]avance| beaucoup)?)$/i;
const AVEC = /\b(?:devis|tarif|prix|estimation|chiffrage)\b\s+(?:pour|concernant|de|d['’]|sur)\s*(.{3,})$/i;
const nues = (message: string) => message.replace(/\s+/g, " ").trim().replace(POLITESSE, "").replace(DEVANT, "").split(/(?<=[.!?])\s+/).filter((p) => /\p{L}/u.test(p));
const sansPoint = (p: string) => p.replace(/[.!?\s]+$/, "").trim();

/** « Bonjour, je voudrais un devis pour refaire le tableau électrique… » donne « Refaire le tableau électrique… » : ce qu'il demande, sans sa politesse. */
export function objetDeLaDemande(message: string): string {
  const phrases = nues(message).map(sansPoint).filter(Boolean);
  if (!phrases.length) return "";
  const avec = phrases.slice(0, 3).map((p) => p.match(AVEC)?.[1]).find(Boolean);
  let t = (avec ?? phrases[0]).trim();
  for (let i = 0; i < 2; i++) t = t.replace(ENVIE, "").trim();
  t = t.replace(ARTICLE, "").replace(FIN, "").trim();
  if (t.length < 3) return "";
  return (t.charAt(0).toUpperCase() + t.slice(1)).slice(0, 120).trim();
}

/** « un devis pour… », « refaire », « prendre rendez-vous » : l'objet est nommé ; « savoir si… », « avoir… » n'en disent rien. */
const DEVIS_POUR = /\b(?:devis|estimation|chiffrage)\b\s+(?:pour|concernant|de|d['’]|sur)\s*.{3,}/i;
const ACTION = /^(?!(?:savoir|avoir|[eê]tre|dire|conna[iî]tre|demander|comprendre|obtenir|votre|notre|autre|quatre)\b)\p{L}+(?:er|ir|re)\b/iu;
/**
 * Sa demande, redite dans la réponse qu'on lui fait : l'objet quand elle le nomme (« refaire le tableau électrique »), sinon sa première phrase, mot
 * pour mot. Privée de son article, une phrase entière devenait « Tapis rose est-il encore disponible ».
 */
export function demandeRedite(message: string, langue: "fr" | "en" = "fr"): { objet: string } | { phrase: string } | null {
  const phrases = nues(message), une = phrases[0]?.trim();
  if (!une) return null;
  const nomme = phrases.slice(0, 3).some((p) => DEVIS_POUR.test(sansPoint(p))) || (!une.endsWith("?") && ENVIE.test(une) && ACTION.test(une.replace(ENVIE, "")));
  const objet = langue === "fr" && nomme ? objetDeLaDemande(message) : "";
  if (objet) return { objet };
  const t = sansPoint(une).replace(FIN, ""), court = t.length > 140 ? `${t.slice(0, 137).replace(/\s+\S*$/, "")}…` : une.endsWith("?") ? `${t}${langue === "fr" ? " ?" : "?"}` : t;
  return { phrase: court.charAt(0).toUpperCase() + court.slice(1) };
}
