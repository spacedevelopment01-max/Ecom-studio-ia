"use client";
/**
 * UN CHOIX D'AFFICHAGE QUI SE RETROUVE (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre de défauts »). En grille ou en
 * liste, sur téléphone ou sur ordinateur, sept jours ou trente : ce que le client a choisi pour regarder son écran est gardé sur son appareil et l'attend
 * à la visite d'après. Une recherche ou un filtre, eux, repartent vides : on ne retrouve pas une liste amputée sans savoir pourquoi.
 * Une rubrique (Gestion › Entreprise) se garde dans l'adresse, après « # », comme dans Publications : elle se partage et le retour en arrière la suit.
 */
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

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

/* ---- Ce qu'il a écrit sans l'enregistrer. */
const nomBrouillon = (cle: string) => `ecs-brouillon:${cle}`, brouillons = new Map<string, string>();
type Brouillon = { depart: string; valeur: unknown };
function lireBrouillon(cle: string): Brouillon | null {
  let t: string | null = null;
  try { t = window.sessionStorage.getItem(nomBrouillon(cle)); } catch { /* mémoire indisponible */ }
  try { return JSON.parse(t ?? brouillons.get(cle) ?? "null") as Brouillon | null; } catch { return null; }
}
export function poserBrouillon(cle: string, b: Brouillon | null) {
  const t = b && JSON.stringify(b);
  if (t) brouillons.set(cle, t); else brouillons.delete(cle);
  try { if (t) window.sessionStorage.setItem(nomBrouillon(cle), t); else window.sessionStorage.removeItem(nomBrouillon(cle)); } catch { /* mémoire indisponible */ }
}
/** Déconnecté : rien de ce qu'il écrivait ne reste sur cet appareil (`ecs-brouillon:`, `ecs-en-cours:`). */
export function oublierLesBrouillons() {
  brouillons.clear();
  try { const s = window.sessionStorage; for (let i = s.length - 1; i >= 0; i--) { const k = s.key(i); if (k && /^ecs-(brouillon|en-cours):/.test(k)) s.removeItem(k); } } catch { /* mémoire indisponible */ }
}
/** Le brouillon qui attend, s'il part encore de ce qui est enregistré : si SINA ou un autre écran a changé la fiche depuis, il effacerait ce changement. */
export function brouillonValable<T>(cle: string, depart: string): T | null {
  const b = lireBrouillon(cle);
  if (b && b.depart !== depart) { poserBrouillon(cle, null); return null; }
  return b ? (b.valeur as T) : null;
}
/**
 * CE QU'IL A ÉCRIT SANS L'ENREGISTRER L'ATTEND. Le client remplit une fiche, va voir un autre onglet, revient : tout était revenu en arrière. Son texte est gardé
 * le temps de la visite et remis à son retour, le bouton « Enregistrer » allumé. `depart` : ce qui est enregistré (null tant que ce n'est pas lu).
 */
export function useBrouillon<T>(cle: string, { depart, valeur, modifie, remettre }: { depart: unknown; valeur: T; modifie: boolean; remettre: (v: T) => void }) {
  const base = depart == null ? null : JSON.stringify(depart), ecrit = JSON.stringify(valeur), lu = useRef(""), rendre = useRef(remettre);
  rendre.current = remettre;
  useEffect(() => {
    if (base === null || lu.current === cle) return;
    lu.current = cle;
    const v = brouillonValable<T>(cle, base);
    if (v !== null) rendre.current(v);
  }, [cle, base]);
  useEffect(() => { if (base !== null && lu.current === cle) poserBrouillon(cle, modifie ? { depart: base, valeur: JSON.parse(ecrit) } : null); }, [cle, base, ecrit, modifie]);
}
