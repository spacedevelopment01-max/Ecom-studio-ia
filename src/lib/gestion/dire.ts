/** Deux façons de parler d'un devis ou d'une facture comme le ferait un artisan. Aucune IA, aucun calcul : la même règle pour l'écran, le PDF et SINA. */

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
const ENVIE = /^(?:(?:je|nous|on)\s+(?:voudr\p{L}+|souhait\p{L}*|aimer\p{L}+|cherch\p{L}+|recherch\p{L}+|ve(?:ux|ut)|voulons)|j['’]\s*(?:aimer\p{L}+|ai\s+besoin)|(?:nous\s+avons|on\s+a)\s+besoin|(?:vous\s+)?(?:pou(?:vez|rriez|vons|rrions)|serait-il\s+possible)(?:[\s-]+(?:vous|nous))?|est-ce\s+que\s+(?:vous|je|nous)\s+\p{L}+|c['’]est\s+pour)\b\s*(?:(?:de|d['’]|me|m['’]|nous)\s*)*/iu;
const ARTICLE = /^(?:l['’]|(?:un|une|le|la|les|des|du|de|mon|ma|mes|notre|nos)\s+|d['’])/i;

/** « Bonjour, je voudrais un devis pour refaire le tableau électrique… » donne « Refaire le tableau électrique… » : ce qu'il demande, sans sa politesse. */
export function objetDeLaDemande(message: string): string {
  const phrases = message.replace(/\s+/g, " ").trim().replace(POLITESSE, "").split(/(?<=[.!?])\s+/).map((p) => p.replace(/[.!?\s]+$/, "").trim()).filter(Boolean);
  if (!phrases.length) return "";
  const avec = phrases.slice(0, 3).map((p) => p.match(/\b(?:devis|tarif|prix|estimation|chiffrage)\b\s+(?:pour|concernant|de|d['’]|sur)\s*(.{3,})$/i)?.[1]).find(Boolean);
  let t = (avec ?? phrases[0]).trim();
  for (let i = 0; i < 2; i++) t = t.replace(ENVIE, "").trim();
  t = t.replace(ARTICLE, "").trim();
  if (t.length < 3) return "";
  return (t.charAt(0).toUpperCase() + t.slice(1)).slice(0, 120).trim();
}
