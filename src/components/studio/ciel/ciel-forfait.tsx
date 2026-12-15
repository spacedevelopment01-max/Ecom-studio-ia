"use client";
/**
 * Le petit ciel d'un forfait (15 décembre 2026, demande du propriétaire : le style des forfaits de l'accueil avec la
 * galaxie) : une constellation dessinée par le moteur du ciel du Studio, petite pour le premier forfait, moyenne pour le
 * deuxième, grande pour le troisième. Aucun geste : la caméra est posée pour que la constellation remplisse sa part.
 */
import "./ciel.css";
import { useEffect, useMemo, useRef } from "react";
import { formeDe, silhouette } from "@/lib/ciel/forme";
import type { EtatEtoile } from "@/lib/ciel/vue";
import { monterCiel, type DonneesCiel } from "./moteur";

/**
 * Une seule constellation pour les trois forfaits, dont on montre 4, 6 puis 9 étoiles, à la même échelle réduite de plus
 * en plus : la petite, la moyenne, la grande. La grande remplit 72 % du cadre, sans jamais toucher le bord.
 */
export const TAILLES_DU_CIEL_DE_FORFAIT = { 1: { etoiles: 4, echelle: 0.55 }, 2: { etoiles: 6, echelle: 0.75 }, 3: { etoiles: 9, echelle: 1 } } as const;
const REMPLIT = 0.72;

export function CielDeForfait({ taille }: { taille: 1 | 2 | 3 }) {
  const racine = useRef<HTMLDivElement>(null);
  const { etoiles, echelle } = TAILLES_DU_CIEL_DE_FORFAIT[taille];
  const donnees = useMemo<DonneesCiel>(() => {
    const forme = formeDe("le ciel des forfaits").slice(0, etoiles);
    return { astres: [{ id: "forfait", type: "moi", x: 0, y: 0, couleurs: ["#FFFFFF", "#9DB4FF", "#2F5BEA"], forme, etats: forme.map(() => "fait") as EtatEtoile[] }], sina: null };
  }, [taille, etoiles]);
  useEffect(() => {
    const el = racine.current; if (!el) return;
    const m = monterCiel(el, donnees, { fond: true, pilote: true });
    // L'échelle de la grande constellation (les neuf étoiles), la même pour les trois cartes.
    const toutes = formeDe("le ciel des forfaits");
    // La caméra : la constellation entière (cœur compris), centrée, à la part voulue du cadre.
    const cadrer = () => {
      const { W, H } = m.mesures();
      const pts = [m.point("forfait", null), ...Array.from({ length: etoiles }, (_, i) => m.point("forfait", i))].filter((p): p is { x: number; y: number } => !!p);
      if (!pts.length || W < 2) return;
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      // La taille de la grande, en unités du ciel : ses neuf étoiles suivent la même silhouette, au même rayon.
      const R = m.mesures().R, sil = [{ x: 0, y: 0 }, ...silhouette(toutes)], gx = sil.map((p) => p.x * R), gy = sil.map((p) => p.y * R);
      const l = Math.max(1, Math.max(...gx) - Math.min(...gx)), h = Math.max(1, Math.max(...gy) - Math.min(...gy));
      const k = Math.min((W * REMPLIT) / l, (H * REMPLIT) / h) * echelle;
      m.poser(m.viser((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, k, W / 2, H / 2));
    };
    cadrer();
    const ro = new ResizeObserver(() => requestAnimationFrame(cadrer)); ro.observe(el);
    return () => { ro.disconnect(); m.detruire(); };
  }, [donnees, etoiles, echelle]);
  return (
    <div ref={racine} className="ciel ciel-forfait" data-ciel data-vu="" data-taille={taille} aria-hidden="true">
      <canvas />
    </div>
  );
}
