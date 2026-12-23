/**
 * CE QUE LE STUDIO SAIT DU CLIENT, prêt pour son site dessiné : son métier (donc ses pages), ses listes telles qu'elles s'afficheront,
 * ce que montre chaque pièce qui fonctionne, ses propres photos, et ce que les derniers sites du Studio montrent déjà. Lu dans ses
 * vraies données, sans IA.
 */
import { all } from "../../db";
import { assetData, getAsset } from "../../library";
import type { Project } from "../../projects";
import { contactModesOf } from "../../project-types";
import { listProducts } from "../../products/catalog";
import { companyOf } from "../activity";
import { clientImages, photothequeDeLaPlanche } from "../custom-theme/brand";
import type { Journey } from "../journey";
import { infosConnues, lignesVivantes, valeursVivantes, type DonneesVivantes } from "../custom-theme/dessinees";
import { siteFacts } from "../custom-theme/site-facts";
import { THEME_KEY, type CustomTheme } from "../custom-theme/theme";
import { ENTETES, PIEDS } from "../custom-theme/tenue-coque";
import { SITE_DESSINE, type SiteDessine } from "./etat";
import type { coquesPossibles, Vivants } from "./methode";
import { petit } from "./outils-de-tache";
import type { Metier } from "./pages";

/** Un produit du catalogue, tel que le site en parle. */
export type ProduitDuSite = { handle: string; titre: string; prix: string | null; fiche: string; photos: string[]; familles: string[] };
export type Matiere = { metier: Metier; donnees: DonneesVivantes; vivants: Vivants; valeurs: string[]; /** Les coordonnées qu'il a données (téléphone, adresse…). */ infos: string[]; coque: Parameters<typeof coquesPossibles>[0]; produits: ProduitDuSite[]; familles: string[] };

const SANS_SITE: CustomTheme = { version: 1, family: "classique", style: "dessin", header: null, footer: null, search: null, pages: [], rev: 0, at: 0 };
const court = (t: string, n: number) => { const x = t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(); return x.length > n ? `${x.slice(0, n - 1)}…` : x; };

export function matiereDuSite(p: Project, t: CustomTheme | null = null): Matiere {
  const boutique = p.business !== "services", f = siteFacts(p, t ?? SANS_SITE), company = (() => { try { return companyOf(p.id) as { shipping?: string; returns?: string }; } catch { return {}; } })();
  const donnees: DonneesVivantes = { site: f.site, marque: p.brand?.name ?? p.name, pages: t?.pages.map((x) => x.key) ?? [] };
  const catalogue = boutique ? (() => { try { return listProducts(p.id).filter((x) => x.status === "active"); } catch { return []; } })() : [];
  const produits = catalogue.map((x): ProduitDuSite => ({
    handle: x.handle, titre: x.data.title, prix: f.catalogue?.find((c) => c.handle === x.handle)?.price ?? null, familles: x.data.categories.map((c) => c.trim()).filter(Boolean),
    photos: x.data.images.map((i) => i.assetId).filter((id): id is string => !!id),
    fiche: [court(x.data.description_html, 900), ...x.data.options.filter((o) => o.values.length).map((o) => `${o.name} : ${o.values.join(", ")}`)].filter(Boolean).join(" ; "),
  }));
  const familles = [...new Set(produits.flatMap((x) => x.familles))];
  const s = f.site;
  return {
    metier: { boutique, produits: produits.length, produitSeul: produits.length === 1 ? produits[0].titre : null, biens: s.biens?.length ?? 0, plats: (s.carte ?? []).reduce((n, r) => n + r.items.length, 0), realisations: (s.realisations ?? []).filter((x) => x.photo).length, rendezVous: contactModesOf(p.services).includes("booking") },
    donnees, vivants: lignesVivantes(donnees), valeurs: valeursVivantes(donnees), infos: infosConnues(donnees), produits, familles,
    coque: { boutique, familles: familles.length, produits: produits.length, garanties: !!company.shipping?.trim() && !!company.returns?.trim(), pris: coquesPrises(p.id) },
  };
}
/** Ce que montre une pièce qui fonctionne, avec ses vraies données : dit au dessinateur et à son relecteur. */
export function montreDeLaPiece(id: string, m: Matiere, vedette?: ProduitDuSite | null): string | null {
  const l = (k: keyof Vivants, n: number) => (m.vivants[k] ?? []).slice(0, n).map((x) => `« ${x} »`).join(" ; ");
  if (id === "tn-achat") return vedette ? [`le produit « ${vedette.titre} »`, vedette.prix ? `son prix « ${vedette.prix} »` : "", vedette.photos.length ? "sa vraie photo jointe" : "à la place de sa photo, un cadre où est écrit « Ta photo ici »", "un bouton « Ajouter au panier »"].filter(Boolean).join(", ") : null;
  if (id === "tn-catalogue") return l("produits", 8) || null;
  if (/^tn-(?:rdv|devis|inscription|disponibilites)/.test(id)) return [l("prestations", 6), "les champs du nom et du téléphone, et un bouton pour envoyer"].filter(Boolean).join(" ; ");
  if (id === "tn-carte") return l("plats", 10) || null;
  if (/^tn-(?:biens|recherche-biens|bien-visite)/.test(id)) return l("biens", 6) || null;
  if (id === "tn-reserver-table") return [l("horaires", 7), "la date, l'heure, le nombre de couverts, le nom et le téléphone"].filter(Boolean).join(" ; ");
  return null;
}

/**
 * Les photos qui existent déjà : celles qu'il a envoyées (C1, C2…), puis celles créées avec sa planche de marque et validées par lui
 * (M1, M2…). Le concepteur les regarde en petit ; une photo déjà là ne se recrée ni ne se repaie.
 */
export const PHOTOS_DU_CLIENT_MAX = 10, PHOTOS_DE_LA_MARQUE_MAX = 6;
export type SaPhoto = { cle: string; id: string; nom: string };
export const sesPhotos = (projectId: string, j: Journey | null): SaPhoto[] => [
  ...(() => { try { return clientImages(projectId).slice(0, PHOTOS_DU_CLIENT_MAX).map((x, i) => ({ cle: `C${i + 1}`, id: x.id, nom: x.name })); } catch { return []; } })(),
  ...(() => { try { return photothequeDeLaPlanche(j).slice(0, PHOTOS_DE_LA_MARQUE_MAX).map((x, i) => ({ cle: `M${i + 1}`, id: x.id, nom: x.description })); } catch { return []; } })(),
];
export const sesPhotosEnPetit = async (l: readonly SaPhoto[]): Promise<{ data: Buffer; label: string }[]> => { const out: { data: Buffer; label: string }[] = []; for (const x of l) { const a = getAsset(x.id); if (a) try { out.push({ data: await petit(assetData(a), 512), label: x.cle }); } catch { /* fichier illisible : cette photo n'est pas proposée */ } } return out; };
/** Dit au concepteur : combien de photos du client sont jointes, et comment les nommer. */
export const sesPhotosDites = (l: readonly SaPhoto[]): string => {
  const de = (c: string) => l.filter((x) => x.cle.startsWith(c)), siennes = de("C"), marque = de("M");
  if (!l.length) return "PHOTOS DÉJÀ LÀ : aucune (sienne reste null).";
  return `PHOTOS DÉJÀ LÀ, jointes dans cet ordre : ${[siennes.length ? `${siennes.map((x) => x.cle).join(", ")} (envoyées par le client : elles sont vraies)` : "", marque.length ? `${marque.map((x) => `${x.cle} (${court(x.nom, 90)})`).join(", ")} (créées avec sa planche de marque)` : ""].filter(Boolean).join(" ; ")}. Regarde-les : elles passent avant une photo à créer là où elles conviennent (sienne : leur numéro).`;
};

// ---------------------------------------------------------------- deux sites ne se ressemblent pas

/** Derniers sites du Studio, d'autres marques, regardés pour ne pas les refaire. */
const DERNIERS_SITES = 6;
/** Les en-têtes et les pieds des trois derniers sites montés pour d'autres : ils ne sont pas proposés de nouveau. */
export function coquesPrises(projectId: string): { entetes: string[]; pieds: string[] } {
  try {
    const sites = all<{ value: string }>("SELECT value FROM memory WHERE kind='artifact' AND key=? AND state='active' AND project_id!=? ORDER BY updated_at DESC LIMIT 3", THEME_KEY, projectId).flatMap((r) => { try { return [JSON.parse(r.value) as CustomTheme]; } catch { return []; } });
    const cle = (l: typeof ENTETES, s: CustomTheme["header"]) => (s ? l.find((x) => x.piece === s.id && (x.construction ?? null) === (s.construction ?? x.construction ?? null))?.cle ?? null : null);
    return { entetes: [...new Set(sites.map((t) => cle(ENTETES, t.header)))].filter((x): x is string => !!x), pieds: [...new Set(sites.map((t) => cle(PIEDS, t.footer)))].filter((x): x is string => !!x) };
  } catch { return { entetes: [], pieds: [] }; }
}
/** Une disposition sans rien d'une autre marque : ni phrase citée, ni nom propre écrit entre guillemets. */
const anonyme = (t: string) => court(t.replace(/«[^»]*»/g, "").replace(/"[^"]*"/g, ""), 110);
/**
 * Ce que les derniers sites dessinés montrent déjà (« J'appelle pas ça de la variété moi », 17 novembre 2026) : leurs dispositions, sans
 * leurs mots ni leur nom. Le concepteur fait autre chose ; vide pour le premier site.
 */
export function dejaVus(projectId: string): string {
  try {
    const l = all<{ value: string }>("SELECT value FROM memory WHERE kind='artifact' AND key=? AND state='active' AND project_id!=? ORDER BY updated_at DESC LIMIT ?", SITE_DESSINE, projectId, DERNIERS_SITES).flatMap((r) => { try { return [JSON.parse(r.value) as SiteDessine]; } catch { return []; } });
    if (!l.length) return "";
    return `LES DERNIERS ACCUEILS DU STUDIO, pour d'autres marques. Le tien ne leur ressemble pas : une autre ouverture, un autre ordre, d'autres dispositions (une même idée de section peut revenir, jamais deux fois la même mise en page au même endroit) :\n${l.map((s, i) => `${i + 1}. ${s.accueil.plan.sections.slice(0, 10).map((x) => anonyme(x.disposition)).join(" / ")}`).join("\n")}`;
  } catch { return ""; }
}
