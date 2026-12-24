"use client";
/**
 * LES GESTES L'UN APRÈS L'AUTRE (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre de défauts »). Un second geste fait
 * avant la réponse du premier était avalé sans un mot, ou repartait de l'état d'avant. Ici chacun attend son tour, aucun ne se perd, et il se calcule au
 * moment où il part. L'écran ne se relit qu'une fois, après le dernier : jamais entre deux gestes, où il remontrerait l'état du milieu.
 */
import { useCallback, useRef, useState } from "react";

/** `cle` : ce qui tourne à l'écran (la ligne, le bouton) jusqu'à la relecture. Le résultat, ou le refus, revient à celui qui a fait le geste. */
export type Faire = <T>(cle: string, geste: () => Promise<T>) => Promise<T>;
export function creerGestes(relire: () => unknown, occupe: (cle: string | null) => void = () => {}): Faire {
  let fin: Promise<unknown> = Promise.resolve(), dernier = 0;
  return (cle, geste) => {
    const tour = ++dernier, r = fin.then(geste);
    occupe(cle);
    fin = r.catch(() => {});
    void fin.then(async () => { if (tour !== dernier) return; await relire(); if (tour === dernier) occupe(null); });
    return r;
  };
}
/** `busy` : la clé du dernier geste, tant que l'écran ne s'est pas relu. */
export function useGestes(relire: () => unknown): { busy: string | null; faire: Faire } {
  const [busy, setBusy] = useState<string | null>(null), derniere = useRef(relire);
  derniere.current = relire;
  const [faire] = useState(() => creerGestes(() => derniere.current(), setBusy));
  return { busy, faire };
}

/**
 * Un nuancier ou un curseur : ce qu'il a choisi, dit une seule fois, quand son geste est fini (nuancier refermé, curseur relâché, au doigt comme à la souris).
 * Le « onChange » de React suit chaque mouvement, et attendre que la case perde la main laissait la couleur choisie sans effet. À poser en `ref`.
 */
export function useChoixFini(fini: (valeur: string) => void): (el: HTMLInputElement | null) => (() => void) | void {
  const dernier = useRef(fini);
  dernier.current = fini;
  return useCallback((el) => {
    if (!el) return;
    const dire = () => dernier.current(el.value);
    el.addEventListener("change", dire);
    return () => el.removeEventListener("change", dire);
  }, []);
}

/** Une liste, dans l'ordre de ces identifiants ; ce qui n'y est pas garde sa place à la suite. */
export function dansLOrdre<T>(liste: T[], ids: string[], idDe: (x: T) => string = (x) => (x as { id: string }).id): T[] {
  const rang = (x: T) => { const i = ids.indexOf(idDe(x)); return i < 0 ? ids.length : i; };
  return [...liste].sort((a, b) => rang(a) - rang(b));
}
/** Le même élément, une place plus haut ou plus bas. null : il est déjà au bout. */
export function deplace<T>(liste: T[], i: number, pas: -1 | 1): T[] | null {
  const j = i + pas;
  if (i < 0 || j < 0 || j >= liste.length) return null;
  const l = [...liste];
  [l[i], l[j]] = [l[j], l[i]];
  return l;
}
