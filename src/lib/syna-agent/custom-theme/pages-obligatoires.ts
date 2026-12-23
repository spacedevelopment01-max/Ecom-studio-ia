/**
 * UNE PAGE OBLIGATOIRE OUBLIÉE (22 décembre 2026, parcours d'une entreprise de services). Le concepteur relit sa conception, un second
 * juge aussi ; s'il manque encore une page, le Studio l'ajoute lui-même, avec les pièces qui la font. Avant, une conception entière, déjà
 * payée, était perdue pour une page « Devis » absente. Ces pièces se remplissent des vraies données du client (ses prestations, ses
 * coordonnées, ses mentions) ; ses textes s'écrivent ensuite comme ceux des autres pages. Sa fiche produit, la page qui vend, ne s'improvise
 * pas : elle reste demandée au concepteur.
 */
import type { Project } from "../../projects";
import type { Design } from "./design";
import { requiredPages, type SiteKind } from "./theme";

type Page = { key: string; label: string; sections: string[] };
const PAGES: Record<string, { label: string; sections: string[] }> = {
  shop: { label: "Boutique", sections: ["tn-catalogue"] }, cart: { label: "Panier", sections: ["tn-panier"] }, compte: { label: "Mon compte", sections: ["tn-compte"] },
  prestations: { label: "Prestations", sections: ["tn-presentation", "tn-prestations", "tn-deroule", "tn-final"] },
  biens: { label: "Nos biens", sections: ["tn-biens"] }, carte: { label: "La carte", sections: ["tn-carte"] },
  devis: { label: "Demander un devis", sections: ["tn-presentation", "tn-devis", "tn-delai-reponse"] },
  reservation: { label: "Prendre rendez-vous", sections: ["tn-presentation", "tn-rdv", "tn-annulation"] },
  visite: { label: "Demander une visite", sections: ["tn-bien-visite"] },
  about: { label: "À propos", sections: ["tn-histoire"] }, contact: { label: "Contact", sections: ["tn-contact"] }, aide: { label: "Questions", sections: ["tn-questions"] },
  legal: { label: "Informations légales", sections: ["tn-legal"] }, "404": { label: "Page introuvable", sections: ["tn-404"] },
};

/** La page qui convient à SON métier parmi celles qui remplissent la même obligation (aussi pour une page que ses dessins n'ont pas). */
export function pageDeSecours(keys: readonly string[], p: Pick<Project, "services">, k: { biens: boolean; carte: boolean }): Page | null {
  if (keys.includes("devis") && k.carte) return { key: "reservation", label: "Réserver une table", sections: ["tn-reserver-table"] };
  const cle = keys.includes("prestations") ? (k.biens ? "biens" : k.carte ? "carte" : "prestations")
    : keys.includes("devis") ? (k.biens ? "visite" : p.services?.contactMode === "booking" ? "reservation" : "devis") : keys[0];
  const x = PAGES[cle];
  return x ? { key: cle, ...x } : null;
}

/** La conception, complétée des pages obligatoires qui lui manquent ; `null` s'il n'en manque aucune que le Studio sache faire. */
export function avecSesPages(d: Design, site: SiteKind, p: Pick<Project, "services">, k: { biens: boolean; carte: boolean } = { biens: false, carte: false }): { d: Design; ajoutees: string[] } | null {
  const presentes = d.pages.map((pg) => pg.key);
  const manque = requiredPages(site).filter((r) => !presentes.some((key) => r.keys.includes(key) || r.keys.some((x) => key.startsWith(`${x}-`))));
  const neuves = manque.flatMap((r) => { const x = pageDeSecours(r.keys, p, k); return x ? [x] : []; });
  if (!neuves.length) return null;
  const page = (x: Page) => ({ key: x.key, label: x.label, journey: "Le visiteur trouve ce qu'il est venu chercher, puis agit.", sections: x.sections.map((section) => ({ section, why: "La page que tout visiteur s'attend à trouver.", says: "Les vraies informations du client.", photos: "aucune" })) });
  return { d: { ...d, pages: [...d.pages, ...neuves.map(page)] } as Design, ajoutees: neuves.map((x) => x.label) };
}
