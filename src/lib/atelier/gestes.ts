/**
 * LES GESTES DE L'ATELIER (rapport 10, points 3 et 5) : ce que le client peut faire sur une image, en un bouton.
 *
 *  - « Mets mon produit dans une scène » : la scène est créée par OpenAI avec la vraie photo en référence, puis
 *    contrôlée (forme, proportions, couleur comparées au détourage ; le juge lit l'étiquette mot à mot) ;
 *  - « Change le fond », « Retire un objet » : une seule chose change, le reste ne bouge pas ;
 *  - « Format vertical » (la story des réseaux ; jamais un mot anglais pour le client), « Version carrée » : le décor est prolongé autour de la photo, gardée entière ;
 *  - « Tout mon catalogue » : le même geste sur toutes les photos de produit, d'un coup.
 *
 * Les consignes envoyées à l'outil sont écrites ici, une seule fois (la même pour le devis et pour la création). Les
 * mots du client y sont repris mot pour mot entre deux bornes, jamais réécrits. Module pur.
 */
import type { GesteId, T2 } from "./outils";

export type Geste = {
  id: GesteId;
  nom: T2;
  /** Ce que le client lit sous le bouton. */
  aide: T2;
  kind: "image" | "video";
  /** Le geste demande un mot du client (le décor, l'objet à retirer). */
  demande?: { label: T2; exemple: T2; min: number };
  /** Format visé (story, carré). */
  cible?: "9:16" | "1:1";
};

export const GESTES: Record<GesteId, Geste> = {
  scene: {
    id: "scene", kind: "image", nom: ["Mettre mon produit dans une scène", "Put my product in a scene"],
    aide: ["Le vrai produit, étiquette nette, dans un décor à l'image de la marque. Une image ratée est dite ratée.", "Your real product, sharp label, in a setting that fits your brand. A failed image is reported as failed."],
    demande: { label: ["Le décor voulu", "The setting you want"], exemple: ["sur une table en bois, lumière du matin", "on a wooden table, morning light"], min: 0 },
  },
  fond: {
    id: "fond", kind: "image", nom: ["Changer le fond", "Change the background"],
    aide: ["Seul le fond change ; le produit reste le même.", "Only the background changes; your product stays the same."],
    demande: { label: ["Le nouveau fond", "The new background"], exemple: ["un mur de pierre clair", "a light stone wall"], min: 3 },
  },
  story: {
    id: "story", kind: "image", cible: "9:16", nom: ["Format vertical", "Story version"],
    aide: ["Le décor se prolonge autour de la photo, gardée entière, pour remplir un écran de téléphone.", "The setting extends around your photo, kept whole, to fill a phone screen."],
  },
  carre: {
    id: "carre", kind: "image", cible: "1:1", nom: ["Version carrée", "Square version"],
    aide: ["Le décor se prolonge autour de la photo, gardée entière, pour faire un carré.", "The setting extends around your photo, kept whole, to make a square."],
  },
  retirer: {
    id: "retirer", kind: "image", nom: ["Retirer un objet", "Remove an object"],
    aide: ["Ce qui gêne disparaît, le reste ne bouge pas.", "Say what's in the way: it disappears, the rest stays put."],
    demande: { label: ["Ce qu'il faut retirer", "What to remove"], exemple: ["le câble à gauche", "the cable on the left"], min: 3 },
  },
  lot: {
    id: "lot", kind: "image", nom: ["Tout mon catalogue", "My whole catalogue"],
    aide: ["Le même fond pour toutes les photos de produit, d'un coup.", "The same background for all your product photos, in one go."],
    demande: { label: ["Le fond pour toutes les photos", "The background for all your photos"], exemple: ["un fond blanc doux", "a soft white background"], min: 3 },
  },
  video: {
    id: "video", kind: "video", nom: ["Une vidéo pour vendre", "A video that sells"],
    aide: ["Une image fixe d'abord, puis le mouvement ; chaque plan filmé est relu avant d'être montré.", "A still first, then the motion; every filmed shot is reviewed before it is shown."],
  },
};

/** Le lot traite au plus ce nombre de photos d'un coup (le prix est donné pour toutes, avant). */
export const LOT_MAX = 30;

const borne = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 300);

/**
 * La consigne de retouche d'un geste, en français (même consigne au devis et à la création). Les mots du client sont
 * gardés tels quels. Le produit reste le même : forme, proportions, couleurs, étiquette et inscriptions. `sansPersonne` : ses
 * mots nomment une personne (« une montre pour un homme pressé »), et il a choisi de n'en montrer aucune.
 */
export function consigneGeste(geste: GesteId, mots: string, sansPersonne = false): string {
  const m = borne(mots);
  switch (geste) {
    case "fond":
    case "lot":
      return `Remplacer seulement le fond de la photo par : ${m}. Le produit ne bouge pas et ne change pas : même place, même taille, même angle, mêmes couleurs, même étiquette et mêmes inscriptions, lettre pour lettre. La lumière et l'ombre de contact s'accordent au nouveau fond.${sansPersonne ? " Aucune personne, aucune main, aucun visage n'est ajouté à la photo." : ""}`;
    case "retirer":
      return `Retirer seulement ceci de la photo : ${m}. Rien d'autre ne change : le produit, son étiquette, le cadrage, la lumière et le reste du décor restent exactement les mêmes. La place libérée est remplie par la suite naturelle du décor.`;
    case "story":
    case "carre":
      return `Prolonger le décor de la photo au-delà de ses bords, dans la même lumière et la même matière, jusqu'aux bords de l'image, sans rien ajouter de nouveau : aucun objet, aucun texte, aucune personne. La photo d'origine reste intacte au centre : tout ce qu'elle montre garde sa place, sa taille, sa forme, ses couleurs et ses inscriptions, lettre pour lettre. Le raccord ne se voit pas : aucun cadre, aucune bordure, aucune bande unie.`;
    case "scene":
      return m ? `Le décor voulu par le client : ${m}.` : "";
    default:
      return m;
  }
}

/** La demande du client est-elle assez claire pour ce geste ? (null : oui ; sinon la phrase à lui dire). */
export function demandeIncomplete(geste: GesteId, mots: string, lang: "fr" | "en"): string | null {
  const g = GESTES[geste];
  if (!g.demande || borne(mots).length >= g.demande.min) return null;
  return lang === "fr" ? `Il manque ${g.demande.label[0].toLowerCase()} (par exemple : « ${g.demande.exemple[0]} »).` : `Tell me ${g.demande.label[1].toLowerCase()} (for example: "${g.demande.exemple[1]}").`;
}

/** Un métier de services n'a pas de « produit » : les mêmes gestes, avec ses mots à lui. */
const POUR_UN_METIER: Partial<Record<GesteId, Pick<Geste, "nom" | "aide"> & { demande?: Geste["demande"] }>> = {
  scene: {
    nom: ["Montrer mon métier en situation", "Show my trade in action"],
    aide: ["Le métier ou le lieu dans une belle lumière, à l'image de la marque. Une image ratée est dite ratée.", "Your trade or your place in beautiful light, in keeping with your brand. A failed image is reported as failed."],
    demande: { label: ["La scène voulue", "The scene you want"], exemple: ["mon lieu de travail au petit matin, lumière douce", "my workplace early in the morning, soft light"], min: 0 },
  },
  fond: { nom: ["Changer le fond", "Change the background"], aide: ["Seul le fond change ; le reste de la photo ne bouge pas.", "Only the background changes; the rest of the photo stays the same."] },
  lot: {
    nom: ["Toutes mes photos", "All my photos"],
    aide: ["Le même fond pour toutes les photos, d'un coup.", "The same background for all your photos, in one go."],
  },
};
export const gestePour = (g: GesteId, services: boolean): Geste => (services && POUR_UN_METIER[g] ? { ...GESTES[g], ...POUR_UN_METIER[g] } : GESTES[g]);
