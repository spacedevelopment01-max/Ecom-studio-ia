"use client";
/**
 * Le ciel seul, en décor vivant : derrière la constellation du projet, sur les pages d'entrée (connexion, inscription)
 * et en ouverture de la page d'accueil publique. Il suit l'heure et les grands moments de l'année.
 */
import "./ciel.css";
import { useEffect, useRef, type ReactNode } from "react";
import { monterCiel, type Ciel } from "./moteur";
import { useAmbiance } from "./ambiance";
import type { Ambiance } from "./decors";

export function CielFond({ className, children, ambiance, surCiel }: { className?: string; children?: ReactNode; /** Imposée (sinon : l'heure et les moments du jour). */ ambiance?: Ambiance; surCiel?: (c: Ciel | null) => void }) {
  const racine = useRef<HTMLDivElement>(null), ciel = useRef<Ciel | null>(null);
  const duJour = useAmbiance();
  const amb = ambiance ?? duJour;
  const premiere = useRef(amb);
  premiere.current = amb;
  useEffect(() => {
    if (!racine.current) return;
    const c = monterCiel(racine.current, { astres: [], sina: null }, { fond: true, ambiance: premiere.current });
    ciel.current = c; surCiel?.(c);
    return () => { c.detruire(); ciel.current = null; surCiel?.(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { ciel.current?.ambiance(amb); }, [amb]);
  return <div ref={racine} className={`ciel ciel-fond ${className ?? ""}`} data-ciel data-vu="" data-moments={amb.moments.join(" ") || undefined} data-heure={amb.heure}><canvas aria-hidden="true" />{children}</div>;
}
