"use client";
/**
 * Une petite fenêtre accrochée à son bouton se voit en entier (24 décembre 2026). Alignée sur le bord droit d'un bouton posé à gauche, la liste des plateformes
 * sortait de l'écran sur un téléphone de 360 points : les noms et les explications se lisaient coupés. Trop haute, elle défile au lieu de passer sous la barre du bas.
 */
import { useLayoutEffect, useRef, type RefObject } from "react";

/** De combien la déplacer pour qu'elle tienne entre les deux bords ; plus large que la place, son début d'abord. */
export const decalageDansLEcran = (gauche: number, droite: number, min: number, max: number): number =>
  gauche < min || droite - gauche > max - min ? min - gauche : droite > max ? max - droite : 0;

/** La hauteur à lui laisser quand elle descend sous la barre du bas ; null si elle tient. Jamais moins de 200 points : la page, elle, défile. */
export const hauteurDansLEcran = (haut: number, hauteur: number, bas: number): number | null => (haut + hauteur > bas - 8 ? Math.max(200, Math.floor(bas - 8 - haut)) : null);

/** À poser sur la petite fenêtre. Ce qui la rogne (l'écran, ou un cadre qui coupe ce qui dépasse) lui sert de limite. */
export function useDansLEcran<T extends HTMLElement>(ouverte: boolean): RefObject<T | null> {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const x = ref.current;
    if (!ouverte || !x) return;
    const poser = () => {
      x.style.translate = x.style.maxHeight = x.style.overflowY = "";
      const r = x.getBoundingClientRect();
      if (!r.width) return;
      let min = 8, max = document.documentElement.clientWidth - 8;
      for (let p = x.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== "visible") { const q = p.getBoundingClientRect(); min = Math.max(min, q.left + 4); max = Math.min(max, q.right - 4); }
      const d = decalageDansLEcran(r.left, r.right, min, max);
      if (d) x.style.translate = `${Math.round(d)}px`;
      const barre = document.querySelector(".ss-cmd-zone")?.getBoundingClientRect(), h = hauteurDansLEcran(r.top, r.height, barre?.height ? barre.top : window.innerHeight);
      if (h && h < r.height) { x.style.maxHeight = `${h}px`; x.style.overflowY = "auto"; }
    };
    poser();
    window.addEventListener("resize", poser);
    return () => window.removeEventListener("resize", poser);
  }, [ouverte]);
  return ref;
}
