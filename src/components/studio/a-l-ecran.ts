"use client";
/**
 * CE QU'IL A SOUS LES YEUX QUAND IL ÉCRIT À SINA (22 décembre 2026). « Change celle-ci » devant une publicité n'avait rien à quoi se
 * rattacher : elle ne savait ni sur quel onglet il était, ni ce qu'il venait d'ouvrir. L'écran le note ici, et son message l'emporte.
 */
import { useEffect } from "react";
import type { GenreALEcran } from "@/lib/syna-agent/a-l-ecran";

let vu: { genre: GenreALEcran; id: string; nom?: string; onglet: string; ouvert: boolean; le: number } | null = null;
const ongletCourant = () => (typeof window === "undefined" ? "" : window.location.pathname.match(/^\/studio\/[^/]+\/([\w-]+)/)?.[1] ?? "");
/** Refermé depuis moins de dix minutes, il en parle sans doute encore (la fenêtre cache la conversation pendant qu'elle est ouverte). */
const ENCORE = 10 * 60_000;

/** À poser dans ce qui s'ouvre : une publication, une campagne, un produit… */
export function useALEcran(genre: GenreALEcran, id: string | null | undefined, nom?: string | null) {
  useEffect(() => {
    if (!id) return;
    const moi = { genre, id, nom: nom ?? undefined, onglet: ongletCourant(), ouvert: true, le: Date.now() };
    vu = moi;
    return () => { if (vu === moi) vu = { ...moi, ouvert: false, le: Date.now() }; };
  }, [genre, id, nom]);
}

export function aLEcran(): { onglet: string; objet?: { genre: GenreALEcran; id: string; nom?: string; ouvert: boolean } } | undefined {
  const onglet = ongletCourant();
  if (!onglet) return undefined;
  const o = vu && vu.onglet === onglet && (vu.ouvert || Date.now() - vu.le < ENCORE) ? vu : null;
  return { onglet, ...(o ? { objet: { genre: o.genre, id: o.id, ...(o.nom ? { nom: o.nom.slice(0, 120) } : {}), ouvert: o.ouvert } } : {}) };
}
