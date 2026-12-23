import { HttpError } from "@/lib/auth";
import { saisieEnClair, soucisDeSaisie } from "@/lib/saisie-en-clair";

/** Saisie refusée par un schéma : 400 avec ce qu'il faut corriger, en mots simples (jamais une erreur 500). */
export function zodTo400<T>(fn: () => T): T {
  try { return fn(); }
  catch (e) {
    const soucis = soucisDeSaisie(e);
    if (soucis) throw new HttpError(400, saisieEnClair(soucis));
    throw e;
  }
}
