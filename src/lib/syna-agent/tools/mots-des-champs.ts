/**
 * Ce qu'une demande a changé, dit au client : « nom, prix ». Jamais le nom technique d'un champ (« hours, bookingUrl ») sous une réponse de SINA.
 */
import { L } from "../../i18n-server";

const MOTS: Record<string, [fr: string, en: string]> = {
  name: ["nom", "name"], category: ["métier", "trade"], sector: ["secteur", "sector"], summary: ["présentation", "description"], colors: ["couleurs", "colours"], materials: ["matières", "materials"],
  visualDescription: ["apparence", "look"], price: ["prix", "price"], variants: ["tailles et couleurs", "variants"], sourceAttachmentIds: ["photos", "photos"], facts: ["informations", "details"],
  services: ["prestations", "services"], servicePatch: ["une prestation", "one service"], staff: ["qui reçoit", "staff"], hours: ["horaires", "hours"], address: ["adresse", "address"], closures: ["fermetures", "closures"],
  restaurant: ["services et couverts", "sittings and covers"], area: ["zone", "area"], phone: ["téléphone", "phone"], email: ["e-mail", "email"], bookingUrl: ["lien de réservation", "booking link"], contactModes: ["moyens de contact", "ways to get in touch"],
  quantity: ["prix par quantité", "quantity prices"], subscription: ["abonnement", "subscription"], bundle: ["lot", "bundle"], gifts: ["cadeaux", "gifts"], promo: ["promotion", "promotion"], packs: ["packs", "packs"],
  seuilStock: ["alerte de stock", "stock alert"], stockDepart: ["stock de départ", "starting stock"], delaiLivraison: ["délai de livraison", "delivery time"], loyalty: ["fidélité", "loyalty"], remisesConfirmees: ["remises confirmées", "confirmed discounts"], fenetreOffre: ["fenêtre d'offre", "offer pop-up"], delivery: ["livraison", "delivery"],
};
export const motsDesChamps = (a: object): string => [...new Set(Object.keys(a).flatMap((k) => (MOTS[k] ? [L(...MOTS[k])] : [])))].join(", ") || L("réglages", "settings");
/** Les gestes d'un outil, au participe passé. */
const GESTES: Record<string, [fr: string, en: string]> = { create: ["ajouté", "added"], move: ["déplacé", "moved"], cancel: ["annulé", "cancelled"], update: ["modifiée", "updated"], duplicate: ["copiée", "copied"], navigation: ["changée de place au menu", "menu updated"], remove: ["retirée", "removed"] };
export const gesteFait = (action: string): string => L(...(GESTES[action] ?? ["fait", "done"]));
