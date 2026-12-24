"use client";
/**
 * Ce que seul l'appareil du client sait dire : est-il réglé en sombre, a-t-il un clavier de Mac (24 décembre 2026).
 * Le serveur dessine la page sans le savoir. Lu en plein dessin, l'appareil contredisait le serveur et toute la page se
 * redessinait à l'ouverture. Ici, le premier dessin est celui du serveur ; la vraie réponse arrive juste après, sans rien refaire.
 */
import { useSyncExternalStore } from "react";

const SOMBRE = "(prefers-color-scheme: dark)";
const sombre = () => window.matchMedia?.(SOMBRE).matches ?? false;
const suivreLeSombre = (relire: () => void) => {
  const m = window.matchMedia?.(SOMBRE);
  m?.addEventListener?.("change", relire);
  return () => m?.removeEventListener?.("change", relire);
};
const jamais = () => () => {};

/** Le téléphone ou l'ordinateur est réglé en sombre. */
export const useAppareilSombre = (): boolean => useSyncExternalStore(suivreLeSombre, sombre, () => false);
/** Un clavier d'Apple : les raccourcis s'écrivent avec ⌘. */
export const useClavierMac = (): boolean => useSyncExternalStore(jamais, () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent), () => false);
