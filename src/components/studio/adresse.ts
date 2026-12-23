"use client";
/**
 * CE QU'UN LIEN DEMANDE D'OUVRIR (23 décembre 2026). « Relire et émettre », « Dans une publication », « Il sert ici » : ces liens glissent dans
 * l'adresse ce qu'il faut ouvrir (`?document=`, `?photo=`, `?post=`…). Les écrans ne la lisaient qu'en s'affichant : déjà sur l'onglet, le lien
 * ne faisait plus rien. Elle est relue à chaque lien suivi, puis effacée, pour que le même lien marche encore la fois d'après.
 */
import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";

/** `lire` reçoit les réglages glissés dans l'adresse et la rubrique après « # » ; il rend les clés qu'il a servies, retirées de l'adresse. */
export function useAdresse(lire: (p: URLSearchParams, rubrique: string) => string[] | void, /** Relire quand cette valeur change (ex. la liste enfin chargée). */ quand: unknown = null): void {
  const cle = useSearchParams()?.toString() ?? "", dernier = useRef(lire);
  dernier.current = lire;
  useEffect(() => {
    const u = new URL(window.location.href), servies = dernier.current(u.searchParams, u.hash.slice(1)) ?? [];
    if (!servies.length) return;
    for (const k of servies) u.searchParams.delete(k);
    history.replaceState(null, "", `${u.pathname}${u.search}${u.hash}`);
  }, [cle, quand]);
}
