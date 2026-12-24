"use client";
/**
 * UN NOMBRE QUI SE RETAPE (24 décembre 2026). Le champ reprenait l'ancienne valeur à chaque touche : vider « 36 » pour écrire « 48 » donnait « 648 ». La saisie
 * vit ici le temps qu'on l'écrit : seul un nombre permis s'applique, et quitter le champ le ramène entre ses bornes, ou remontre la vraie valeur.
 */
import { useState } from "react";

const lu = (texte: string) => (texte.trim() === "" ? NaN : Number(texte.replace(",", ".")));
/** Le nombre écrit s'il est permis ; null tant qu'il ne l'est pas (vide, illisible, hors bornes). */
export const nombrePermis = (texte: string, min = -Infinity, max = Infinity): number | null => (lu(texte) >= min && lu(texte) <= max ? lu(texte) : null);
/** En quittant le champ : le nombre écrit, ramené entre ses bornes ; null quand il n'y a rien à en garder. */
export const nombreRamene = (texte: string, min = -Infinity, max = Infinity): number | null => (Number.isNaN(lu(texte)) ? null : Math.min(max, Math.max(min, lu(texte))));

/** À poser sur un `<input type="number">` : `valeur` telle qu'elle s'affiche, `poser` reçoit chaque nombre permis. */
export function useNombreLibre(valeur: number, poser: (n: number) => void, min?: number, max?: number) {
  const [ecrit, setEcrit] = useState<string | null>(null);
  return {
    value: ecrit ?? String(valeur),
    onChange: (e: { target: { value: string } }) => {
      setEcrit(e.target.value);
      const n = nombrePermis(e.target.value, min, max);
      if (n !== null) poser(n);
    },
    onBlur: () => {
      if (ecrit === null) return;
      setEcrit(null);
      const n = nombreRamene(ecrit, min, max);
      if (n !== null && nombrePermis(ecrit, min, max) === null) poser(n);
    },
  };
}
