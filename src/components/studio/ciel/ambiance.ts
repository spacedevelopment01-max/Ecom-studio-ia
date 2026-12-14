"use client";
/**
 * L'ambiance du ciel, relue chaque minute : l'heure (aube, jour, crépuscule, nuit) et les grands moments de l'année.
 * Une date d'essai peut être donnée par l'adresse (« ?ciel-date=2026-12-31T23:00 ») pour voir un décor à l'avance :
 * elle ne change que l'affichage, jamais une donnée.
 */
import { useEffect, useMemo, useState } from "react";
import { heureDuCiel, momentsDuJour } from "@/lib/ciel/moments";
import { useT } from "../../i18n";
import type { Ambiance } from "./decors";

export function dateDuCiel(): number {
  if (typeof window === "undefined") return Date.now();
  const essai = new URLSearchParams(window.location.search).get("ciel-date");
  const d = essai ? Date.parse(essai) : NaN;
  return Number.isFinite(d) ? d : Date.now();
}

export function useAmbiance(o: { journeePrete?: boolean; aurore?: boolean } = {}): Ambiance {
  const t = useT();
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    // La date de l'essai avance avec le temps réel, depuis l'ouverture de la page.
    const depart = dateDuCiel(), ouvert = Date.now();
    setAt(depart);
    const h = setInterval(() => setAt(depart + (Date.now() - ouvert)), 60_000);
    return () => clearInterval(h);
  }, []);
  const motSoldes = t("Soldes", "Sale");
  return useMemo<Ambiance>(() => (at === null ? { heure: "nuit", moments: [], aurore: !!o.aurore, motSoldes } : { heure: heureDuCiel(at, !!o.journeePrete), moments: momentsDuJour(at), aurore: !!o.aurore, motSoldes }), [at, o.journeePrete, o.aurore, motSoldes]);
}
