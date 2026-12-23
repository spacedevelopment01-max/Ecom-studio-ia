/**
 * SINA EN DIRECT DANS L'ATELIER (rapport 10, point 7 et partie 7) : les trois façons de faire, le conseil d'outil en une
 * phrase, « Améliorer ma demande avec SINA » avec ses ajouts montrés à part, et l'avertissement avant un risque.
 *
 *  - « SINA s'en occupe » : elle choisit le modèle prêt et l'outil (OpenAI pour toutes ses images), le client valide ;
 *  - « On le fait ensemble » : elle remplit la demande, le client la voit et la change ;
 *  - « Je fais moi-même » : le client choisit l'outil et écrit sa demande ; le contrôle du produit s'applique quand même
 *    (une création qui change le produit est marquée « produit modifié » et ne part pas vers la boutique).
 *
 * Tout est fait par le code, sans appel payant : l'amélioration de la demande ajoute ce que le Studio sait déjà de la
 * marque (couleurs, ton, format), jamais un fait inventé ; les mots du client restent tels quels, en tête. Module pur.
 */
import { gestePour } from "./gestes";
import { colorName } from "../color";
import type { GesteId, OutilMontre, T2 } from "./outils";

export type Mode = "sina" | "ensemble" | "moi";

const minuscule = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);

export const MODES: { id: Mode; nom: T2; aide: T2 }[] = [
  { id: "sina", nom: ["SINA s'en occupe", "SINA handles it"], aide: ["SINA choisit le modèle et l'outil, vous validez.", "I choose the template and the tool, you approve."] },
  { id: "ensemble", nom: ["On le fait ensemble", "Let's do it together"], aide: ["SINA remplit la demande, vous la voyez et vous la changez.", "I fill in the request, you see it and change it."] },
  { id: "moi", nom: ["Je fais moi-même", "I'll do it myself"], aide: ["Vous choisissez l'outil et vous écrivez votre demande ; la création est vérifiée quand même.", "You choose the tool and write your request; the creation is still checked."] },
];

const t = (x: T2, lang: "fr" | "en") => (lang === "fr" ? x[0] : x[1]);

/** Le conseil d'outil, en une phrase : pourquoi celui-là, et qu'il est le moins cher qui suffit quand c'est le cas. */
export function conseilOutil(geste: GesteId, outils: OutilMontre[], lang: "fr" | "en", services = false): string | null {
  const c = outils.find((o) => o.conseille);
  if (!c) return lang === "fr" ? "Aucun outil n'est encore ouvert pour ce geste." : "No tool is open yet for this action.";
  const nom = minuscule(t(c.nom, lang));
  const pourquoi = t(c.mieux, lang).replace(/\s*[.;].*$/, "").toLowerCase();
  return lang === "fr" ? `Outil conseillé pour « ${t(gestePour(geste, services).nom, "fr").toLowerCase()} » : ${nom}. En bref : ${pourquoi}.` : `I'm using ${nom} for "${t(gestePour(geste, services).nom, "en").toLowerCase()}": ${pourquoi}.`;
}

/** L'avertissement avant un risque : un outil qui redessine un produit qui porte du texte. */
export function avertissement(o: { outil: OutilMontre | null; produitATexte: boolean; vraisPixels: boolean }, lang: "fr" | "en"): string | null {
  if (!o.outil?.redessine || !o.produitATexte) return null;
  return lang === "fr"
    ? `Avec ${minuscule(t(o.outil.nom, "fr"))}, l'étiquette risque de changer. L'image est comparée à la vraie photo avant d'être montrée${o.vraisPixels ? ", et la vraie photo est reposée par-dessus" : ""} ; si l'étiquette a changé, c'est dit.`
    : `With ${minuscule(t(o.outil.nom, "en"))}, your label may change. I compare the image with your real photo before showing it${o.vraisPixels ? " and put your real photo back on top" : ""}; if it changed, I'll tell you.`;
}

export type Amelioration = { texte: string; ajouts: string[] };

/**
 * « Améliorer ma demande avec SINA » : les mots du client d'abord, puis ce que SINA ajoute (montré à part, que le client
 * peut enlever). Rien d'inventé : seulement la marque connue (couleurs, ton) et ce qui fait une belle image.
 */
export function ameliorerDemande(mots: string, o: { couleurs: string[]; ton?: string | null; aspect?: string | null; geste: GesteId; /** Un métier de services : pas de produit à poser dans la scène. */ services?: boolean }, lang: "fr" | "en"): Amelioration {
  const base = mots.replace(/\s+/g, " ").trim();
  const ajouts: string[] = [];
  if (o.geste === "scene" || o.geste === "fond" || o.geste === "lot") {
    // Une couleur se dit avec un mot, jamais avec son code.
    const teintes = [...new Set(o.couleurs.slice(0, 3).map((c) => colorName(c, lang)))].join(", ");
    if (teintes) ajouts.push(lang === "fr" ? `les couleurs de la marque dans la lumière (${teintes})` : `your brand colours in the light (${teintes})`);
    if (o.ton) ajouts.push(lang === "fr" ? `une ambiance ${o.ton}` : `a ${o.ton} mood`);
    ajouts.push(o.services ? (lang === "fr" ? "une seule lumière douce venue du côté, de vraies ombres" : "one soft side light, real shadows") : lang === "fr" ? "une seule lumière douce venue du côté, une vraie ombre sous le produit" : "one soft side light, a real shadow under your product");
    ajouts.push(o.services ? (lang === "fr" ? "un lieu net et rangé, rien de coupé, une place calme pour un texte" : "a clean, tidy place, nothing cut off, a calm area for text") : lang === "fr" ? "le produit entier, rien de coupé, une place calme pour un texte" : "your whole product, nothing cut off, a calm area for text");
  }
  if (o.geste === "retirer") ajouts.push(lang === "fr" ? "le reste de la photo exactement pareil" : "the rest of the photo exactly the same");
  if (o.aspect) ajouts.push(lang === "fr" ? `au format ${o.aspect}` : `in ${o.aspect} format`);
  const texte = [base, ...ajouts].filter(Boolean).join(lang === "fr" ? " ; " : "; ");
  return { texte, ajouts };
}

/** Ce que SINA propose après une création (la suite, en une phrase). */
export function suiteProposee(kind: "image" | "video", lang: "fr" | "en"): string {
  return kind === "video"
    ? lang === "fr" ? "À mettre dans le calendrier, ou à garder pour une publicité ?" : "Shall I put it in your calendar, or keep it for an ad?"
    : lang === "fr" ? "À mettre dans la prochaine publication, sur le site, ou à garder pour une publicité ?" : "Shall I put it in your next post, on your site, or keep it for an ad?";
}
