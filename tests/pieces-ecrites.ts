/** Une pièce de la bibliothèque telle qu'un rédacteur la rend : plus aucune consigne (« un atout vrai, en quelques mots »), un texte à la place. */
import { CONSIGNES } from "@/lib/syna-agent/custom-theme/tenue-base";
import "@/lib/syna-agent/custom-theme/tenue";

export const pieceEcrite = (html: string, texte = "Un texte écrit pour lui"): string => [...CONSIGNES].sort((a, b) => b.length - a.length).reduce((h, c) => h.split(c).join(texte), html);
