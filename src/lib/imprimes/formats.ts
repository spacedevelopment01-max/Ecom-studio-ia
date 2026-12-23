/**
 * LES FORMATS DU PAPIER, partagés par l'écran, le recadrage gratuit et les supports (23 décembre 2026, engagements 8 et 14). Une photo se
 * voit floue sur le papier quand elle a trop peu de points pour la distance où on la regarde : une affiche se lit à un mètre et plus, une
 * affichette posée sur l'étal à cinquante centimètres. Sous ce compte, le Studio refuse et dit ce qu'il faut.
 */
type T2 = readonly [fr: string, en: string];
/** En millimètres ; `fin` : les points par pouce qu'il faut à une photo. */
export type Format = { l: number; h: number; fin: number; nom: T2 };
export const FORMATS = {
  affiche: { l: 210, h: 297, fin: 110, nom: ["affiche A4", "A4 poster"] },
  grande: { l: 297, h: 420, fin: 78, nom: ["affiche A3", "A3 poster"] },
  // 130 : une photo de 1 080 points de large, la taille que donnent les réseaux et beaucoup de téléphones, suffit à cette distance.
  etal: { l: 210, h: 148, fin: 130, nom: ["affichette d'étal A5", "A5 stall sign"] },
} as const satisfies Record<string, Format>;
export type FormatId = keyof typeof FORMATS;

/** Les points qu'il faut à une photo pour remplir cette place, en largeur et en hauteur. */
export const pointsQuIlFaut = (b: { l: number; h: number }, fin: number) => ({ l: Math.ceil((b.l / 25.4) * fin), h: Math.ceil((b.h / 25.4) * fin) });
export const assezFine = (photo: { l: number; h: number }, f: Format): boolean => { const q = pointsQuIlFaut(f, f.fin); return photo.l >= q.l && photo.h >= q.h; };
