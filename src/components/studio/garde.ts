"use client";
/**
 * UN CHOIX D'AFFICHAGE QUI SE RETROUVE (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre de défauts »). En grille ou en
 * liste, sur téléphone ou sur ordinateur, sept jours ou trente : ce que le client a choisi pour regarder son écran est gardé sur son appareil et l'attend
 * à la visite d'après. Une recherche ou un filtre, eux, repartent vides : on ne retrouve pas une liste amputée sans savoir pourquoi.
 * Une rubrique (Gestion › Entreprise) se garde dans l'adresse, après « # », comme dans Publications : elle se partage et le retour en arrière la suit.
 */
import { useCallback, useSyncExternalStore } from "react";

const suivis = new Map<string, Set<() => void>>(), enMemoire = new Map<string, string>();
const nomGarde = (cle: string) => `ecs-vue:${cle}`;

/** Ce qui est gardé pour ce choix, ou null. La mémoire de l'appareil peut manquer (navigation privée) : le choix tient alors le temps de la visite. */
export function lireGarde(cle: string): string | null {
  try { const v = window.localStorage.getItem(nomGarde(cle)); if (v !== null) return v; } catch { /* mémoire indisponible */ }
  return enMemoire.get(cle) ?? null;
}
export function garder(cle: string, valeur: string | null) {
  if (valeur === null) enMemoire.delete(cle); else enMemoire.set(cle, valeur);
  try { if (valeur === null) window.localStorage.removeItem(nomGarde(cle)); else window.localStorage.setItem(nomGarde(cle), valeur); } catch { /* mémoire indisponible */ }
  suivis.get(cle)?.forEach((f) => f());
}

/** `cle` : l'écran et le réglage (« fichiers:disposition »). `choix` : les valeurs permises, pour qu'un ancien choix disparu ne bloque pas l'écran. */
export function useGarde<T extends string>(cle: string, defaut: T, choix: readonly T[]): readonly [valeur: T, choisir: (v: T) => void] {
  const suivre = useCallback((f: () => void) => {
    const l = suivis.get(cle) ?? new Set<() => void>();
    suivis.set(cle, l.add(f));
    return () => void l.delete(f);
  }, [cle]);
  // Le premier dessin est celui du serveur, qui ne connaît pas l'appareil : la valeur par défaut, puis aussitôt son choix.
  const brut = useSyncExternalStore(suivre, () => lireGarde(cle), () => null);
  const valeur = brut !== null && (choix as readonly string[]).includes(brut) ? (brut as T) : defaut;
  return [valeur, useCallback((v: T) => garder(cle, v), [cle])];
}
