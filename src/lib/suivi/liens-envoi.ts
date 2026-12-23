/**
 * Les liens pour envoyer une réponse d'un geste, sans dépendance au serveur (servent aussi dans l'écran des demandes).
 * Rien ne part sans l'appui du client : un lien ouvre son application d'e-mail, de SMS ou WhatsApp, texte prérempli.
 * Le SMS est écrit selon le téléphone (`&body=` sur iPhone, `?body=` sur Android) ; sur ordinateur, pas de SMS.
 */
export type Appareil = "iphone" | "android" | "ordinateur";

/** L'appareil du client, lu dans l'en-tête de son navigateur (seulement pour écrire le bon lien SMS). */
export function appareilDe(userAgent: string | null | undefined): Appareil {
  const ua = String(userAgent ?? "");
  if (/iPhone|iPad|iPod/i.test(ua)) return "iphone";
  if (/Android/i.test(ua)) return "android";
  return "ordinateur";
}

/** Un numéro français ou international, écrit pour WhatsApp : chiffres seulement, indicatif sans « + » ni 0 de tête. */
export function numeroInternational(tel: string): string | null {
  let d = tel.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (/^0[1-9]\d{8}$/.test(d)) d = `33${d.slice(1)}`;
  return /^[1-9]\d{7,14}$/.test(d) ? d : null;
}

/** Un numéro tel qu'on le lit : « 06 12 34 56 78 », « +33 6 12 34 56 78 ». Un numéro d'ailleurs reste comme il a été donné. */
export function numeroDit(tel: string): string {
  const d = tel.replace(/[^\d+]/g, ""), n = /^(0|\+33)([1-9])(\d{8})$/.exec(d);
  return n ? `${n[1] === "0" ? `0${n[2]}` : `+33 ${n[2]}`} ${n[3].replace(/(\d{2})(?=\d)/g, "$1 ")}` : tel.trim();
}

/** Une réponse prête tient en quelques lignes, pour passer dans un lien (un texte trop long peut être coupé). */
export const LONGUEUR_MAX_REPONSE = 600;

export type Liens = { copier: string; sms: string | null; whatsapp: string | null; email: string | null; trop_long: boolean };

/** Un trou dans un texte prêt à partir : « [date] », « XXX », « À compléter ». SINA n'en laisse aucun ; dans une réponse du Studio, il se remplit avant d'envoyer. */
export const TROU = /\[[^\]\n]{1,160}\]|\{\{?[^}\n]{1,60}\}?\}|\bX{2,}\b|_{3,}|à compléter|to be completed/i;
/** Ce qu'il reste à écrire dans un texte, dit sans ses crochets. */
export const trousDe = (texte: string): string[] => [...texte.matchAll(new RegExp(TROU.source, "gi"))].map((m) => m[0].replace(/^\[\s*(?:à compléter|to complete)\s*:?\s*/i, "").replace(/[[\]{}]/g, "").trim()).filter(Boolean);

/** Une adresse e-mail plausible (pour ne pas ouvrir un lien vers une adresse vide ou mal écrite). */
export const emailValide = (e: string | null | undefined): e is string => !!e && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

/** Le lien e-mail seul : l'adresse du visiteur, un sujet et le texte prérempli. */
export const lienEmail = (email: string | null | undefined, sujet: string, texte: string): string | null =>
  emailValide(email) ? `mailto:${email}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(texte.trim())}` : null;

/** Tous les liens d'un geste pour une réponse prête. */
export function liensEnvoiBruts(texte: string, a: { telephone?: string | null; email?: string | null; sujet: string; appareil: Appareil }): Liens {
  const t = texte.trim(), enc = encodeURIComponent(t);
  const num = a.telephone ? numeroInternational(a.telephone) : null;
  const sms = a.appareil === "ordinateur" || !a.telephone ? null
    : a.appareil === "iphone" ? `sms:${a.telephone.replace(/[^\d+]/g, "")}&body=${enc}` : `sms:${a.telephone.replace(/[^\d+]/g, "")}?body=${enc}`;
  return { copier: t, sms, whatsapp: num ? `https://wa.me/${num}?text=${enc}` : null, email: lienEmail(a.email, a.sujet, t), trop_long: t.length > LONGUEUR_MAX_REPONSE };
}
