/**
 * Le site du client tel qu'il se montre et se retouche aujourd'hui : ce qui est enregistré, plus la fiche de chaque produit de son
 * catalogue (fiches-du-catalogue.ts). Ce qui se lit pour autre chose (un ancien prix à corriger, ce que Google montre, l'historique)
 * reste sur le site enregistré, `loadCustomTheme`.
 */
import { listProducts } from "../../products/catalog";
import { avecSonCatalogue, type ProduitDuCatalogue } from "./fiches-du-catalogue";
import { loadCustomTheme, type CustomTheme } from "./theme";

export const produitsDuCatalogue = (projectId: string): ProduitDuCatalogue[] => { try { return listProducts(projectId).map((x) => ({ handle: x.handle, title: x.data.title })); } catch { return []; } };
export const suivreSonCatalogue = (projectId: string, t: CustomTheme): CustomTheme => avecSonCatalogue(t, t.methode === "dessin" ? produitsDuCatalogue(projectId) : []);
export function siteDuClient(projectId: string): CustomTheme | null {
  const t = loadCustomTheme(projectId);
  return t && suivreSonCatalogue(projectId, t);
}
/** La fiche simple d'un produit, faite toute seule d'après son catalogue ; null quand la sienne est écrite, ou sans site dessiné. */
export const saFicheSimple = (projectId: string, handle: string) => { try { return siteDuClient(projectId)?.pages.find((x) => x.suit && x.product === handle) ?? null; } catch { return null; } };
