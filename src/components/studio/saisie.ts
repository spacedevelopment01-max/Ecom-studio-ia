"use client";
/** Une fiche que le client remplit pendant que le Studio, lui, peut la relire : les règles sont dans `lib/saisie-suivie.ts`. */
import { useCallback, useState } from "react";
import { meme, ouvrirSaisie, relireSaisie, saisieGardee, type Saisie } from "@/lib/saisie-suivie";

/**
 * `serveur` : la fiche telle que le Studio la connaît ; `qui` : laquelle (une autre fiche repart de la sienne). `envoi()` s'appelle au moment
 * d'enregistrer et rend une fonction à appeler dès que c'est gardé, avant de relire : ce qui est enregistré ne compte plus comme en cours, ce qu'il a écrit
 * entre-temps reste.
 */
export function useSaisie<T>(serveur: T, qui = "") {
  const [lu, poser] = useState<Saisie<T>>(() => ouvrirSaisie(qui, serveur));
  const e = relireSaisie(lu, qui, serveur);
  if (e !== lu) poser(e);
  const changer = useCallback((v: Partial<T> | ((x: T) => T)) => poser((x) => ({ ...x, saisie: typeof v === "function" ? (v as (x: T) => T)(x.saisie) : ({ ...x.saisie, ...v } as T) })), []);
  const envoi = () => () => poser((x) => saisieGardee(x, e));
  return { saisie: e.saisie, changer, envoi, /** Il a écrit quelque chose qui n'est pas encore enregistré. */ change: !meme(e.saisie, e.base) };
}
