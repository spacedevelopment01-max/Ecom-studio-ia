"use client";
/**
 * REVENIR EN ARRIÈRE MONTRE L'ÉTAT D'AUJOURD'HUI (24 décembre 2026). Le tableau de bord est écrit par le serveur. Le navigateur garde cette page, et la remontre
 * telle quelle quand le client revient en arrière (le geste de chaque instant sur un téléphone) : ce qu'il venait de faire dans un onglet paraissait défait.
 * Chaque lecture du serveur porte son numéro : le revoir une seconde fois, c'est être revenu sur une page gardée. Elle se relit alors.
 */
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const dejaVues = new Set<string>();
/** Vrai si cette lecture a déjà été montrée : la page vient de la mémoire du navigateur. */
export function pageGardee(lecture: string): boolean {
  if (dejaVues.has(lecture)) return true;
  dejaVues.add(lecture);
  return false;
}

export function RelireAuRetour({ lecture }: { lecture: string }) {
  const router = useRouter(), faite = useRef("");
  useEffect(() => {
    if (faite.current === lecture) return;
    faite.current = lecture;
    if (pageGardee(lecture)) router.refresh();
  }, [lecture, router]);
  return null;
}
