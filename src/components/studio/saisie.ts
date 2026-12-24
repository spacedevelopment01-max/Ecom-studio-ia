"use client";
/** Une fiche que le client remplit pendant que le Studio, lui, peut la relire : les règles sont dans `lib/saisie-suivie.ts`. */
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useToast } from "../ui";
import { useT } from "../i18n";
import { brouillonValable, poserBrouillon, useBrouillon } from "./garde";
import { meme, ouvrirSaisie, relireSaisie, reprendreSaisie, saisieGardee, type Saisie } from "@/lib/saisie-suivie";

const DE_RETOUR = ["Ce que vous aviez écrit ici est de retour : il n'est pas encore enregistré.", "What you had written here is back: it isn't saved yet."] as const;

/**
 * UNE FICHE DANS UNE FENÊTRE, FAITE DE PLUSIEURS CASES. La page s'est rechargée pendant qu'il la remplissait (un téléphone le fait tout seul quand il va voir ses photos) :
 * il la rouvre, tout est là, et on le lui dit. `valeur` : toutes ses cases ; `remettre` les remplit. Fermée par lui ou enregistrée, elle s'oublie : appeler la fonction
 * rendue. Si la fiche enregistrée a changé entre-temps, ce brouillon ne la remplace pas.
 */
export function useFicheGardee<T>(nom: string, valeur: T, remettre: (v: T) => void): () => void {
  const t = useT(), dire = useToast(), ecrit = JSON.stringify(valeur), [cle] = useState(nom), [depart, poserDepart] = useState(ecrit), ici = useRef(ecrit);
  ici.current = ecrit;
  useBrouillon(cle, { depart, valeur, modifie: ecrit !== depart, remettre: (v: T) => { remettre(v); dire("info", t(...DE_RETOUR)); } });
  return useCallback(() => { poserBrouillon(cle, null); poserDepart(ici.current); }, [cle]);
}

/**
 * `serveur` : la fiche telle que le Studio la connaît ; `qui` : laquelle (une autre fiche repart de la sienne). `envoi()` s'appelle au moment
 * d'enregistrer et rend une fonction à appeler dès que c'est gardé, avant de relire : ce qui est enregistré ne compte plus comme en cours, ce qu'il a écrit
 * entre-temps reste. `nom` : l'écran. Avec lui, ce qu'il a écrit sans l'enregistrer l'attend : il va voir un autre onglet, une autre fiche, et le retrouve.
 */
export function useSaisie<T>(serveur: T, qui = "", nom = "") {
  const t = useT(), dire = useToast();
  const [lu, poser] = useState<Saisie<T>>(() => ouvrirSaisie(qui, serveur));
  const e = relireSaisie(lu, qui, serveur);
  if (e !== lu) poser(e);
  const changer = useCallback((v: Partial<T> | ((x: T) => T)) => poser((x) => ({ ...x, saisie: typeof v === "function" ? (v as (x: T) => T)(x.saisie) : ({ ...x.saisie, ...v } as T) })), []);
  const change = !meme(e.saisie, e.base), cle = nom && serveur != null ? `${nom}:${qui}` : "";
  const ouverte = useRef(""), [reprise, reprendre] = useState("");
  // Au moment même où l'écran change : la réponse d'un enregistrement ne peut pas s'y glisser et laisser traîner ce qui vient d'être gardé.
  useLayoutEffect(() => {
    if (!cle) return;
    if (ouverte.current !== cle) {
      ouverte.current = cle;
      const r = change ? null : reprendreSaisie(brouillonValable<Pick<Saisie<T>, "base" | "saisie">>(cle, ""), qui, serveur);
      if (r) {
        poser(r);
        reprendre(cle);
        dire("info", t(...DE_RETOUR));
        return;
      }
    }
    poserBrouillon(cle, change ? { depart: "", valeur: { base: e.base, saisie: e.saisie } } : null);
  }, [cle, e, change]);
  /** Gardé, ou abandonné : plus rien ne l'attend. */
  const oublier = () => { if (cle) poserBrouillon(cle, null); };
  const envoi = () => () => { oublier(); poser((x) => saisieGardee(x, e)); };
  return { saisie: e.saisie, changer, envoi, oublier, /** Il a écrit quelque chose qui n'est pas encore enregistré. */ change, /** Ce qu'il avait laissé vient d'être remis sous ses yeux. */ reprise: !!cle && reprise === cle };
}
