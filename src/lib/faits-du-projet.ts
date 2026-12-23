/**
 * CE QUE LE STUDIO SAIT DE LUI, POUR TOUS CEUX QUI ÉCRIVENT (22 décembre 2026, en jouant un article de blog). Son catalogue et sa fiche
 * étaient pleins, et le rédacteur lisait « Produit : inconnu, prix : inconnu » : chaque moteur ne connaissait que l'ancienne fiche d'un seul
 * produit. Un seul endroit réunit maintenant ce qu'il vend (noms, versions et prix du jour), ce qu'il a confirmé à SINA, sa livraison, sa carte
 * et ses biens. Tout est lu à la source : rien n'est recopié, donc rien ne vieillit. Ses chiffres de gestion ne sortent jamais d'ici.
 */
import { luParLAcheteur } from "./lu-par-l-acheteur";
import { listBiens } from "./biens";
import { listCarte } from "./contenus/carte";
import { db, one } from "./db";
import { contentLang } from "./i18n-server";
import { listProducts } from "./products/catalog";
import { enTexte } from "./products/texte-description";
import type { Fact } from "./project-types";
import type { Project } from "./projects";
import { libelleDuSujet, faitsDuProjet } from "./syna-agent/faits-a-montrer";
import { genreOf, notesDuProjet, notesPubliques, notesVisibles, porteeOf, type FicheNote, type Genre, type Portee } from "./syna-agent/fiche";

export type ProduitLu = { nom: string; prix: string | null; centimes: number | null; versions: string; texte: string };
export type FaitSu = { label: string; value: string };
export type Dit = { sujet: string; value: string; genre: Genre; portee: Portee; note: FicheNote };
export type LuDuProjet = { produits: ProduitLu[]; faits: FaitSu[]; dits: Dit[]; livraison: string | null; retours: string | null; carte: string[]; biens: string[] };
export const RIEN_DE_LU: LuDuProjet = { produits: [], faits: [], dits: [], livraison: null, retours: null, carte: [], biens: [] };

const net = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim();
const court = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
export const prixLu = (centimes: number, devise = "EUR") =>
  new Intl.NumberFormat(contentLang() === "en" ? "en-GB" : "fr-FR", { style: "currency", currency: devise, minimumFractionDigits: centimes % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(centimes / 100).replace(/[\u00a0\u202f]/g, " ");

/** Ce qu'il vend aujourd'hui, avec le prix de chaque version. Un produit retiré n'y est jamais ; un brouillon, seulement quand rien n'est encore en vente. */
export function produitsLus(projectId: string): ProduitLu[] {
  const tous = listProducts(projectId).filter((x) => x.data.title.trim() && x.status !== "archived"), actifs = tous.filter((x) => x.status === "active");
  return (actifs.length ? actifs : tous).map((x) => {
    const propres = x.variants.filter((v) => v.price != null && v.price !== x.data.price && v.options.length), centimes = x.data.price ?? x.variants.find((v) => v.price != null)?.price ?? null;
    return {
      nom: net(x.data.title), centimes, prix: centimes == null ? null : prixLu(centimes, x.data.currency),
      versions: [...x.data.options.map((o) => `${o.name} : ${o.values.join(", ")}`), ...propres.slice(0, 8).map((v) => `${v.options.join(" ")} ${prixLu(v.price!, x.data.currency)}`)].join(" ; "),
      texte: net(enTexte(x.data.description_html)),
    };
  });
}

/** Relu dès que la base a bougé, d'ici ou d'un autre programme ; jamais deux fois pour les phrases d'un même texte. */
const memoire = new Map<string, { etat: string; lu: LuDuProjet }>();
export function luDuProjet(p: Project): LuDuProjet {
  if (!p.id) return RIEN_DE_LU;
  const etat = `${one<{ n: number }>("SELECT total_changes() n")?.n}:${db().pragma("data_version", { simple: true })}:${contentLang()}:${p.business}:${JSON.stringify((p.settings as { company?: unknown } | undefined)?.company ?? null)}`, deja = memoire.get(p.id);
  if (deja?.etat === etat) return deja.lu;
  const lu = lireLeProjet(p);
  if (memoire.size > 200) memoire.clear();
  memoire.set(p.id, { etat, lu });
  return lu;
}
function lireLeProjet(p: Project): LuDuProjet {
  const lire = <T,>(f: () => T, sinon: T): T => { try { return f(); } catch { return sinon; } };
  const company = (p.settings as { company?: { shipping?: string; returns?: string } } | undefined)?.company, services = p.business === "services", euros = (n: number | null) => (n == null ? "" : prixLu(Math.round(n * 100)));
  const montres = lire(() => faitsDuProjet(p.id), []);
  return {
    produits: services ? [] : lire(() => produitsLus(p.id), []),
    faits: montres.filter((f) => f.etat === "donne").map((f) => ({ label: `${libelleDuSujet(f.sujet)}${f.produit ? ` (${f.produit})` : ""}`, value: net(f.noms?.length ? f.noms.join(", ") : f.valeur) })).filter((f) => f.value),
    dits: lire(() => notesPubliques(notesVisibles(notesDuProjet(p.id), montres)), []).filter((n) => net(n.value)).map((n) => ({ sujet: net(n.sujet), value: net(n.value), genre: genreOf(n), portee: porteeOf(n), note: n })),
    livraison: services ? null : luParLAcheteur(net(company?.shipping)) || null, retours: services ? null : luParLAcheteur(net(company?.returns)) || null,
    carte: services ? lire(() => listCarte(p.id).items.filter((x) => x.status === "published" && x.available).map((x) => `${x.name}${x.priceText || x.price != null ? ` (${x.priceText || euros(x.price)})` : ""}`), []) : [],
    biens: services ? lire(() => listBiens(p.id).filter((b) => b.status === "published").map((b) => net(b.data.title)).filter(Boolean), []) : [],
  };
}

const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
/** Ses faits confirmés, d'où qu'ils viennent : son onglet « Activité » et ses réponses à SINA. */
export function faitsConfirmes(p: Project): Fact[] {
  const siens = (p.product?.facts ?? []).filter((f) => f.status === "confirmed" && f.value?.trim());
  return [...siens, ...luDuProjet(p).faits.filter((x) => !siens.some((f) => plat(f.value) === plat(x.value))).map((x, i): Fact => ({ key: `sina.${i}`, label: x.label, value: x.value, status: "confirmed", source: "user" }))];
}
/** Le nom de ce qu'il vend : son produit, quand il n'en a qu'un. */
export const nomDeLOffre = (p: Project): string => { if (p.product?.name?.trim()) return p.product.name.trim(); const l = p.business === "services" ? [] : luDuProjet(p).produits; return l.length === 1 ? l[0].nom : ""; };
/** Son prix, quand il ne vend qu'une chose : celui de sa fiche, sinon celui de son catalogue. */
export const prixDeLOffre = (p: Project): number | null => { const pr = p.product?.price; if (pr?.status === "confirmed" && pr.amount != null) return pr.amount; const l = p.business === "services" ? [] : luDuProjet(p).produits; return l.length === 1 ? l[0].centimes : null; };
/** Ce qu'il vend, en un nom : son produit, sinon son métier, sinon sa marque. Jamais des guillemets vides dans une consigne. */
export const ceQuIlVend = (p: Project): string => nomDeLOffre(p) || p.product?.category?.trim() || p.brand?.name?.trim() || p.name;
/** « Pas encore d'avis » ne donne le droit de parler d'aucun avis. */
const DIT_NON = /(?<!\p{L})(pas|plus|aucun|aucune|jamais|sans|ni)(?!\p{L})/iu;
/** Tout ce qu'une phrase publique a le droit d'affirmer d'après lui : ses faits, ses fiches, ses mots, sa livraison. */
export function motsDuClient(p: Project): string[] {
  const l = luDuProjet(p);
  return [...l.faits.map((f) => `${f.label} ${f.value}`), ...l.produits.map((x) => `${x.nom} ${x.versions} ${x.texte}`), ...l.dits.filter((d) => d.genre === "fait" && !DIT_NON.test(d.value)).map((d) => `${d.sujet} ${d.value}`), l.livraison ?? "", l.retours ?? "", ...l.carte].filter(Boolean);
}

/** Une liste bornée, qui dit combien elle en tait. */
export const enListe = (xs: string[], max: number, sep = " ; "): string => xs.slice(0, max).join(sep) + (xs.length > max ? `${sep}${contentLang() === "en" ? `and ${xs.length - max} more` : `et ${xs.length - max} autres`}` : "");
/** Les produits en vente en quelques lignes : tous leurs prix, et ce que sont les premiers. */
export function lignesDesProduits(l: ProduitLu[]): string[] {
  const detail = l.length <= 3 ? 420 : l.length <= 8 ? 180 : 0;
  return l.map((x) => [`« ${x.nom} »`, x.prix ?? "prix non donné", x.versions, detail && x.texte ? court(x.texte, detail) : ""].filter(Boolean).join(" — "));
}
