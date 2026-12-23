/**
 * LA FICHE GOOGLE TENUE À LA MAIN, GUIDÉE PAR SINA (22 novembre 2026, recherche 08, point 7 ; engagements 4 et 12).
 * Le branchement de la fiche par programme demande l'accord de Google : il est mis de côté (règle du propriétaire du
 * 15 novembre 2026). Tout se fait par le client, guidé geste par geste, sans aucun branchement :
 *  - le guide, chemin exact par geste, d'après les pages d'aide officielles de Google (lues le 22 novembre 2026) ;
 *  - ses publications de la fiche, une par semaine, reprises de celles qu'il a déjà acceptées, à leur date à venir, sans numéro de
 *    téléphone dans le texte (Google peut refuser la publication) et sans mot-dièse (`ma-fiche-google.ts`, avec ce qu'il a à coller) ;
 *  - une réponse propre à CHAQUE avis collé ou transféré : prénom de l'auteur, un détail de son avis, signature du
 *    client, aucune offre ni promotion (Google le déconseille), jamais trop proche d'une réponse déjà donnée (les
 *    réponses toutes faites rebutent la moitié des clients, BrightLocal 2026). Relue par le code avant d'être montrée.
 * ALLUMÉ depuis le 22 décembre 2026 (« 0 » dans le réglage `suivi.ficheGoogle`, Administration › Fonctions, le ferme), dans la
 * conversation de SINA : outils `google.fiche` (gratuit) et `google.avis` (`syna-agent/tools/suivi.ts`). Une réponse à un
 * avis coûte un appel (estimé à moins d'un centime avec le modèle le plus fort, effort faible ; non mesuré).
 */
import { z } from "zod";
import { HttpError } from "../auth";
import { all, id, now, one, run } from "../db";
import { L } from "../i18n-server";
import { TEXT_MODEL_BY_TIER } from "../orchestrator/policy";
import { avisInterdits } from "./avis-interdits";


export type Geste = { cle: string; titre: string; chemin: string[]; prepare: string; source: string };

/** Le guide, geste par geste, avec les mots exacts de l'écran du client (pages d'aide de Google, relevées en français le 22 décembre 2026). `ecran` : lu à l'écran, qui vouvoie ; sinon c'est SINA qui parle. `sansAvis` : un métier de santé, qui ne demande jamais d'avis (`avis-interdits.ts`). */
export const guideFicheGoogle = (ecran = false, sansAvis = false): Geste[] => {
  const t = (tu: string, vous: string, en: string) => L(ecran ? vous : tu, en);
  const aide = (n: number) => `https://support.google.com/business/answer/${n}?hl=${L("fr", "en")}`, ouvre = t("Ouvre ta fiche", "Ouvrez votre fiche", "Open your profile");
  return [
    { cle: "avis", titre: L("Répondre à un avis", "Reply to a review"), chemin: [ouvre, L("« Voir les avis »", "“Read reviews”"), L("« Répondre », à côté de l'avis", "“Reply” next to the review"), t("colle la réponse", "collez la réponse", "paste the reply"), L("« Répondre »", "“Reply”")], prepare: L("La réponse, propre à cet avis.", "The reply, specific to this review."), source: aide(3474050) },
    { cle: "publier", titre: t("Publier sur ta fiche", "Publier sur votre fiche", "Post on your profile"), chemin: [ouvre, "« Posts »", L("« Ajouter un post »", "“Add post”"), t("choisis « Actualité », « Offre » ou « Événement »", "choisissez « Actualité », « Offre » ou « Événement »", "choose Update, Offer or Event"), t("colle le texte et l'image", "collez le texte et l'image", "paste the text and image"), L("« Publier »", "“Post”")], prepare: L("Le texte, l'image et le bouton.", "The text, image and button."), source: aide(7342169) },
    { cle: "programmer", titre: L("Programmer le mois en une fois", "Schedule the month at once"), chemin: [t("même chemin que « Publier sur ta fiche »", "même chemin que « Publier sur votre fiche »", "same path as Post"), t("active « Programmer ce post » : date et heure", "activez « Programmer ce post » : date et heure", "“Schedule this post”: date and time"), L("« Publier »", "“Post”")], prepare: t("Tes publications à venir, chacune avec sa date.", "Vos publications à venir, chacune avec sa date.", "Your upcoming posts, each with its date."), source: aide(7342169) },
    { cle: "alertes", titre: L("Être prévenu des nouveaux avis", "Get notified of new reviews"), chemin: [ouvre, L("« Plus »", "“More”"), "« Notifications »", t("allume celle sur l'activité des clients", "allumez celle sur l'activité des clients", "turn on Customer activity")], prepare: t("Transfère-moi l'e-mail de Google : je prépare la réponse.", "Transférez l'e-mail de Google à SINA : elle prépare la réponse.", "Forward me Google's e-mail: I'll prepare the reply."), source: aide(7198436) },
    { cle: "lien-avis", titre: L("Le lien pour demander un avis", "The link to ask for a review"), chemin: [t("Ouvre ta fiche, sur un ordinateur pour avoir aussi le code à scanner", "Ouvrez votre fiche, sur un ordinateur pour avoir aussi le code à scanner", "Open your profile, on a computer to also get the QR code"), L("« Voir les avis »", "“Read reviews”"), L("« Partager », à côté de « Recevoir plus d'avis »", "“Share” next to “Get more reviews”"), t("« Copier », puis colle-le-moi", "« Copier », puis collez-le dans la conversation avec SINA", "“Copy”, then paste it to me")], prepare: L("Le message de demande d'avis, et le code à scanner.", "The review request message, and the QR code."), source: aide(16816815) },
  ].filter((g) => !sansAvis || g.cle !== "lien-avis");
};

const TEL = /(?:\+|00)?\d[\d .\-]{7,}\d/;
const FORMULES = /\b(n'h[ée]sitez pas|au plaisir de vous revoir|nous sommes ravis que|votre satisfaction est notre priorit[ée]|merci pour votre confiance)\b/i;

/** Une publication de fiche : sans téléphone, sans mot-dièse, 1 500 caractères au plus. Rend les défauts. */
export function defautsPublicationFiche(texte: string): string[] {
  const d: string[] = [];
  if (TEL.test(texte)) d.push(L("un numéro de téléphone dans le texte (Google peut refuser la publication)", "a phone number in the text"));
  if (/#\w/.test(texte)) d.push(L("des mots-dièse (inutiles sur une fiche Google)", "hashtags"));
  if (texte.length > 1500) d.push(L("plus de 1 500 caractères", "over 1,500 characters"));
  if (!texte.trim()) d.push(L("texte vide", "empty text"));
  return d;
}

/** Nettoie un texte de publication pour la fiche : mots-dièse et numéros retirés, longueur tenue. */
export const pourLaFiche = (texte: string) => texte.replace(/(^|\s)#[\p{L}\d_]+/gu, "").replace(new RegExp(TEL.source, "g"), "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim().slice(0, 1500);

/* ---------- Les réponses aux avis ---------- */

const mots = (s: string) => new Set(s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z]{4,}/g) ?? []);
/** Ressemblance de deux réponses (part des mots en commun) ; 0,6 ou plus : trop proche, réponse refusée. */
export function ressemblance(a: string, b: string): number {
  const A = mots(a), B = mots(b);
  if (!A.size || !B.size) return 0;
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / Math.min(A.size, B.size);
}
export const OFFRE = /\b(remise|r[ée]duction|promo\w*|code promo|offert\w*|cadeau\w*|gratuit\w*)\b|-\s?\d+\s?%|\d+\s?%\s?(?:de\s)?(?:remise|r[ée]duction)/i;

export type Avis = { auteur: string; texte: string; note?: number | null };

/** Ce qui dirait que l'auteur est venu se faire soigner : un professionnel de santé ne le confirme jamais en public. */
const SECRET = /(?<!\p{L})(?:consult|soign(?:er|ée?s?|ant|ons|ez)(?!\p{L})|soins?(?!\p{L})|traitement|op[ée]ration|rendez-vous|patiente?s?(?!\p{L})|diagnos|gu[ée]ri|douleur|sympt[ôo]me|ordonnance)/iu;
export const REGLE_DU_SECRET = "Ce professionnel est tenu au secret médical : ne confirme jamais que l'auteur l'a consulté, ne reprends aucun détail de santé, de soin ni de rendez-vous. Remercie en termes généraux ; si l'avis est négatif, propose d'en parler directement, en privé.";

/** Les défauts d'une réponse à un avis, relevés par le code. `secret` : un métier de santé (rien qui dise que l'auteur a consulté, donc aucun détail repris). */
export function defautsReponse(rep: string, avis: Avis, signature: string, precedentes: string[], secret = false): string[] {
  const d: string[] = [];
  const prenom = avis.auteur.trim().split(/\s+/)[0];
  if (prenom && !rep.toLowerCase().includes(prenom.toLowerCase())) d.push(L("le prénom de l'auteur manque", "the reviewer's first name is missing"));
  if (signature && !rep.trim().toLowerCase().endsWith(signature.trim().toLowerCase())) d.push(L("la signature manque à la fin", "the sign-off is missing"));
  if (OFFRE.test(rep)) d.push(L("une offre ou une promotion (Google le déconseille, et jamais rien en échange d'un avis)", "an offer or promotion"));
  if (FORMULES.test(rep)) d.push(L("une formule toute faite", "a stock phrase"));
  if (TEL.test(rep) || /@/.test(rep)) d.push(L("une coordonnée privée dans la réponse publique", "private contact details in a public reply"));
  const detail = [...mots(avis.texte)].filter((w) => w.length >= 5);
  if (secret && SECRET.test(rep)) d.push(L("un mot qui dit que l'auteur a consulté (secret médical)", "a word that reveals the author was a patient (medical secrecy)"));
  if (!secret && detail.length && !detail.some((w) => mots(rep).has(w))) d.push(L("aucun détail repris de l'avis", "no detail taken from the review"));
  if (precedentes.some((p) => ressemblance(p, rep) >= 0.6)) d.push(L("trop proche d'une réponse déjà donnée", "too close to a previous reply"));
  return d;
}

export const ReponseAvisSchema = z.object({ reponse: z.string().min(20).max(1200) });
export const REPONSE_AVIS_SYSTEM = `Tu écris, pour un professionnel, la réponse publique à UN avis Google, dans sa voix, en français simple. Tu t'adresses à l'auteur par son prénom et tu reprends un détail précis de son avis. Avis positif : un merci sincère et précis, sans formule toute faite. Avis négatif : tu reconnais ce qui est vrai, tu ne promets rien, tu proposes d'en parler directement (sans donner de numéro ni d'adresse e-mail), jamais de détail privé. Jamais d'offre, de remise, de cadeau ni de promotion. Quand le TON DE SA MARQUE est donné, il se sent dans tes phrases sans jamais être nommé, et une réponse à un avis négatif reste toujours posée. Tu termines par la signature donnée, telle quelle. Réponse : uniquement le JSON demandé.`;

/** Remplaçable par les essais (aucun appel réel). */
export const ficheGoogleDeps: { ecrire?: (system: string, prompt: string, usageKey: string) => Promise<unknown> } = {};

export const reponsesDonnees = (projectId: string) => all<{ reponse: string }>("SELECT reponse FROM fiche_google_reponses WHERE project_id=? AND reponse<>'' ORDER BY created_at DESC LIMIT 50", projectId).map((r) => r.reponse);
/** Un avis qu'il a collé, avec sa réponse quand il en a une, et le jour où il l'a publiée. */
export type AvisGarde = { id: string; auteur: string; note: number | null; avis: string; reponse: string; colle: number; reponduLe: number | null };
export const avisGardes = (projectId: string): AvisGarde[] =>
  all<{ id: string; auteur: string; note: number | null; avis: string; reponse: string; created_at: number; repondu_at: number | null }>("SELECT * FROM fiche_google_reponses WHERE project_id=? ORDER BY (repondu_at IS NOT NULL), (COALESCE(note,5)>3), created_at DESC LIMIT 100", projectId)
    .map((r) => ({ id: r.id, auteur: r.auteur, note: r.note, avis: r.avis, reponse: r.reponse, colle: r.created_at, reponduLe: r.repondu_at }));
const meme = (projectId: string, a: Avis) => one<{ id: string }>("SELECT id FROM fiche_google_reponses WHERE project_id=? AND auteur=? AND avis=?", projectId, a.auteur.trim(), a.texte.trim())?.id;
/** Garde un avis collé (le même, collé deux fois, n'en fait qu'un), ou la réponse d'un avis déjà gardé. */
export function garderAvis(projectId: string, a: Avis, reponse?: string, at = now()): string {
  const deja = meme(projectId, a), cle = deja ?? id();
  if (!deja) run("INSERT INTO fiche_google_reponses(id,project_id,auteur,avis,reponse,note,created_at) VALUES(?,?,?,?,?,?,?)", cle, projectId, a.auteur.trim(), a.texte.trim(), reponse ?? "", a.note ?? null, at);
  else run("UPDATE fiche_google_reponses SET note=COALESCE(?,note)" + (reponse === undefined ? "" : ", reponse=?, repondu_at=NULL") + " WHERE id=?", a.note ?? null, ...(reponse === undefined ? [] : [reponse]), cle);
  return cle;
}
/** Sa réponse à lui, écrite à la main ; ou « je l'ai publiée ». */
export function changerAvis(projectId: string, cle: string, o: { reponse?: string; repondu?: boolean; supprimer?: boolean }, at = now()): void {
  if (!one("SELECT 1 FROM fiche_google_reponses WHERE id=? AND project_id=?", cle, projectId)) throw new HttpError(404, L("Cet avis n'est plus là.", "This review is gone."));
  if (o.supprimer) { run("DELETE FROM fiche_google_reponses WHERE id=?", cle); return; }
  if (o.reponse !== undefined) run("UPDATE fiche_google_reponses SET reponse=?, repondu_at=NULL WHERE id=?", o.reponse.trim(), cle);
  if (o.repondu !== undefined) run("UPDATE fiche_google_reponses SET repondu_at=? WHERE id=?", o.repondu ? at : null, cle);
}

/** Le ton de sa marque, avec ses mots et ceux qu'elle n'emploie jamais ; rien tant qu'elle n'est pas choisie. */
async function tonDeSaMarque(projectId: string): Promise<string> {
  try {
    const s = (await import("../syna-agent/brand-sheet")).brandSheetOf(projectId);
    return s.tone.length ? `TON DE SA MARQUE : ${s.tone.join(", ")}${s.houseWords.length ? ` ; ses mots : ${s.houseWords.join(", ")}` : ""}${s.bannedWords.length ? ` ; jamais : ${s.bannedWords.join(", ")}` : ""}\n` : "";
  } catch { return ""; }
}

/** La réponse à un avis : un appel, puis la relecture par le code ; une seule reprise avec les défauts, sinon refusée. */
export async function reponseAvis(p: { id: string; userId: string; name: string }, avis: Avis, signature: string): Promise<{ reponse: string; negatif: boolean }> {
  const precedentes = reponsesDonnees(p.id), secret = !!avisInterdits(p.id), system = secret ? `${REPONSE_AVIS_SYSTEM.replace(" et tu reprends un détail précis de son avis", "").replace("un merci sincère et précis", "un merci sincère")}\n${REGLE_DU_SECRET}` : REPONSE_AVIS_SYSTEM;
  const negatif = (avis.note ?? 5) <= 3, voix = await tonDeSaMarque(p.id);
  let defauts: string[] = [];
  for (let essai = 0; essai < 2; essai++) {
    const prompt = `PROFESSIONNEL : ${p.name}\n${voix}SIGNATURE : ${signature}\nAVIS DE ${avis.auteur}${avis.note ? ` (${avis.note} sur 5)` : ""} :\n${avis.texte}\n${precedentes.length ? `\nRÉPONSES DÉJÀ DONNÉES (ne pas les reprendre) :\n${precedentes.slice(0, 5).map((r) => `- ${r}`).join("\n")}\n` : ""}${defauts.length ? `\nÀ CORRIGER : ${defauts.join(" ; ")}\n` : ""}\nRéponds { "reponse": "…" }.`;
    const usageKey = `fiche-google:avis:${p.id}:${id()}`;
    // Une réponse réécrite après la relecture du code est comptée au client, comme la première, dans le prix annoncé
    // (30 novembre 2026, `reprises-comptees.ts`).
    const ecrire = async () => ficheGoogleDeps.ecrire
      ? ficheGoogleDeps.ecrire(system, prompt, usageKey)
      : (await import("../ai/llm")).llmJson({ task: "copywriting", userId: p.userId, projectId: p.id, jobId: null, system, promptKey: "suivi-reponse-avis-1", prompt, maxTokens: 800, usageKey, routing: { difficulty: "standard", prefer: { provider: "anthropic", model: TEXT_MODEL_BY_TIER.strong, effort: "low" } } }, ReponseAvisSchema);
    const raw = await ecrire();
    const rep = ReponseAvisSchema.parse(raw).reponse.trim();
    defauts = defautsReponse(rep, avis, signature, precedentes, secret);
    if (!defauts.length) {
      garderAvis(p.id, avis, rep);
      return { reponse: rep, negatif };
    }
  }
  throw new Error(L(`Réponse refusée par la relecture : ${defauts.join(" ; ")}.`, `Reply refused: ${defauts.join("; ")}.`));
}
