/**
 * LES FAITS DU JOUR (23 décembre 2026, vu à l'écran : « 90 € » sur une page neuve, quand son prix venait de passer à 110 €). Entre un dessin
 * et sa construction, ou d'une page à la suivante, le client change un prix, un nom, un numéro. L'ancienne valeur, relue dans son site ou
 * dans un dessin validé, prend la nouvelle avant d'être dessinée, puis avant d'être posée. La même règle que « Corriger partout », sans IA :
 *  - ce qu'il vient d'écrire lui-même ne se corrige pas ;
 *  - un montant qui ne nomme rien n'est changé que si plus rien, dans son dossier d'aujourd'hui, ne vaut ce prix-là, et qu'un seul fait l'a quitté ;
 *  - dans le doute rien n'est touché : le juge des faits décide, et l'onglet de son site signale encore l'ancien prix.
 */
import { faitsChanges } from "../../faits-changes";
import { L } from "../../i18n-server";
import { listProducts } from "../../products/catalog";
import type { Project } from "../../projects";
import { appliquerHtml, faitActuel, nu, regleDuFait } from "../partout";
import type { PlanDesSections } from "./methode";

type AvecGoogle = PlanDesSections & { google?: { titre: string; description: string } | null };
export type FaitsDuJour = {
  texte: (t: string, autour?: string) => string;
  html: (h: string) => string;
  plan: <P extends AvecGoogle>(plan: P) => P;
  /** Ce qui a changé de valeur en chemin, à lui dire. */
  dits: () => string[];
};

export function faitsDuJour(p: Project, o: { dossier: string; /** Ses mots d'aujourd'hui, pour cette demande-ci. */ mots?: readonly (string | null | undefined)[] }): FaitsDuJour {
  const produits = listProducts(p.id), siens = (o.mots ?? []).filter(Boolean).join("\n"), vus = new Set<string>(), dits = new Set<string>();
  const regles = faitsChanges(p.id).flatMap((c) => {
    const f = faitActuel(p, produits, c), k = JSON.stringify(f);
    if (!f || vus.has(k)) return [];
    vus.add(k);
    const r = regleDuFait(p, f, produits);
    return r.dans(siens) ? [] : [{ f, r, parti: !r.dans(o.dossier) }];
  });
  /** Ce texte parle bien de ce fait-là : il le nomme, lui seul ; ou il ne nomme rien, et cette valeur n'est plus celle de rien d'autre. */
  const sur = (x: (typeof regles)[number], autour: string): boolean => {
    const { f, r, parti } = x, nomme = !r.doute(autour);
    if (f.quoi !== "prix") return nomme && parti;
    const jumeaux = regles.filter((y) => y !== x && y.f.quoi === "prix" && y.f.ancien === f.ancien);
    return nomme ? !jumeaux.some((y) => !y.r.doute(autour)) : parti && !!r.unique && !jumeaux.length && !r.dunAutre?.(autour);
  };
  const passer = (t: string, autour: string, page: boolean) => regles.reduce((lu, x) => {
    const a = page ? appliquerHtml(lu, x.r) : x.r.appliquer(lu);
    if (!a.extraits.length || !sur(x, autour)) return lu;
    for (const e of a.extraits.slice(0, 2)) dits.add(L(`« ${e.avant.trim()} » est devenu « ${e.apres.trim()} »`, `“${e.avant.trim()}” became “${e.apres.trim()}”`));
    return a.texte;
  }, t);
  const texte = (t: string, autour = t) => (regles.length ? passer(t, autour, false) : t);
  return {
    texte,
    html: (h) => (regles.length ? passer(h, nu(h), true) : h),
    plan: (plan) => (regles.length ? {
      ...plan, sections: plan.sections.map((s) => { const autour = [s.nom, ...s.textes].join("\n"); return { ...s, textes: s.textes.map((t) => texte(t, autour)), ...(s.produit ? { produit: texte(s.produit, autour) } : {}) }; }),
      ...(plan.google ? { google: { titre: texte(plan.google.titre), description: texte(plan.google.description) } } : {}),
    } : plan),
    dits: () => [...dits].slice(0, 6),
  };
}
