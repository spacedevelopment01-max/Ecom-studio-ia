/**
 * Un plat, un bien, une réalisation : ajouter, changer, mettre en ligne, retirer (22 décembre 2026). « Ajoute la tarte aux
 * figues à 9 € », « ce bien est vendu », « mets ce chantier » : la demande de tous les jours d'un restaurant, d'une agence ou
 * d'un artisan. SINA n'avait aucun geste pour ça. Elle passe maintenant par la carte unique de `studio.apply` : le client voit
 * chaque ligne avant, tout se fait d'un bloc, et tout s'annule. Les règles (ce qu'il faut pour publier, les allergènes, les
 * photos du projet) sont celles des onglets : ce module ne fait qu'appeler les mêmes fonctions.
 */
import { z } from "zod";
import { L } from "../../i18n-server";
import type { Project } from "../../projects";
import { adapter, type ContentItem } from "../../contenus/api";
import { addCategory, listCarte } from "../../contenus/carte";
import { change, display, hash, key, requireThat, type Restore } from "./core";

export const GENRES = ["plats", "biens", "realisations"] as const;
export type Genre = (typeof GENRES)[number];
export const contenuEdit = z
  .object({
    kind: z.literal("contenu"),
    genre: z.enum(GENRES),
    /** Absent : un nouvel élément. */
    id: key.optional(),
    donnees: z.record(z.string().max(40), z.unknown()).optional(),
    etat: z.string().max(20).optional(),
    /** Rubrique de la carte (« Desserts »), créée si elle n'existe pas. */
    rubrique: z.string().trim().min(1).max(60).optional(),
  })
  .strict();
type Edit = z.infer<typeof contenuEdit>;

const NOM: Record<Genre, [string, string]> = { plats: ["Carte", "Menu"], biens: ["Bien", "Property"], realisations: ["Réalisation", "Project"] };
const CHAMPS: Record<string, [string, string]> = {
  name: ["Nom", "Name"], title: ["Titre", "Title"], description: ["Description", "Description"], price: ["Prix", "Price"], priceText: ["Mention de prix", "Price note"], rent: ["Loyer", "Rent"],
  allergens: ["Allergènes", "Allergens"], vegetarian: ["Végétarien", "Vegetarian"], available: ["Disponible", "Available"], featured: ["Mis en avant", "Featured"], photo: ["Photo", "Photo"], photos: ["Photos", "Photos"],
  city: ["Ville", "City"], surface: ["Surface", "Area"], rooms: ["Pièces", "Rooms"], bedrooms: ["Chambres", "Bedrooms"], dpe: ["Énergie", "Energy class"], ges: ["Climat", "Climate class"], summary: ["Résumé", "Summary"],
  need: ["Demande du client", "Client need"], work: ["Travail fait", "Work done"], category: ["Catégorie", "Category"], location: ["Lieu", "Location"], period: ["Période", "Period"], before: ["Photo d'avant", "Before photo"], "mentions.honoraires.charge": ["Honoraires payés par", "Fees paid by"], "mentions.honoraires.prixHors": ["Prix hors honoraires", "Price without fees"], "mentions.energie.min": ["Dépenses d'énergie, au moins", "Energy costs, from"], "mentions.energie.max": ["Dépenses d'énergie, au plus", "Energy costs, to"], "mentions.energie.annee": ["Année des prix de l'énergie", "Energy price year"], "mentions.energie.nonSoumis": ["Dispensé de diagnostic d'énergie", "Exempt from energy rating"],
  "mentions.copropriete.concerne": ["En copropriété", "Shared ownership"], "mentions.copropriete.lots": ["Nombre de lots", "Units"], "mentions.copropriete.charges": ["Charges annuelles", "Yearly charges"], "mentions.copropriete.procedure": ["Procédure en cours", "Ongoing procedure"], "mentions.copropriete.detail": ["Détail de la procédure", "Procedure details"], "neighborhood.text": ["Le quartier", "Neighbourhood"], fees: ["Honoraires", "Fees"], etat: ["État", "Status"], rubrique: ["Rubrique", "Section"],
};
const ETATS: Record<string, [string, string]> = { draft: ["brouillon", "draft"], published: ["en ligne", "online"], withdrawn: ["retiré", "withdrawn"], archived: ["archivé", "archived"], sold: ["vendu", "sold"], rented: ["loué", "let"] };
export const etatEnClair = (s: string | null | undefined) => (s && ETATS[s] ? L(...ETATS[s]) : (s ?? "—"));

type Vue = { donnees: Record<string, unknown>; etat: string | null; rubrique?: string } | null;
/** Ce qui compte pour la carte et la relecture : les données saisies, l'état, la rubrique ; jamais une date technique. */
function vue(p: Project, genre: Genre, x: ContentItem): NonNullable<Vue> {
  if (genre === "plats") {
    const { id: _i, categoryId, status, position: _p, updatedAt: _u, ...donnees } = x.data as Record<string, unknown> & { categoryId: string; status: string };
    return { donnees, etat: status, rubrique: listCarte(p.id, { archived: true }).categories.find((c) => c.id === categoryId)?.title };
  }
  if (genre === "biens") {
    const b = x.data as { transaction: string; status: string; data: Record<string, unknown> };
    return { donnees: { ...b.data, transaction: b.transaction }, etat: b.status };
  }
  const { id: _i, handle: _h, status, position: _p, createdAt: _c, updatedAt: _u, publishedAt: _q, ...donnees } = x.data as Record<string, unknown> & { status: string };
  return { donnees, etat: status };
}
const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const rubrique = (p: Project, titre: string | undefined) => (titre ? (listCarte(p.id).categories.find((c) => plat(c.title) === plat(titre)) ?? addCategory(p.id, titre)).id : undefined);
/** « desserts » désigne la rubrique « Desserts » de sa carte : c'est elle qui est écrite, et relue. */
const rubriqueConnue = (p: Project, titre: string) => listCarte(p.id).categories.find((c) => plat(c.title) === plat(titre))?.title ?? titre;
const dire = (k: string, v: unknown): string => (k === "etat" ? etatEnClair(v as string) : typeof v === "boolean" ? (v ? L("oui", "yes") : L("non", "no")) : (k === "price" || k === "rent") && typeof v === "number" ? `${String(v).replace(".", ",")} €` : Array.isArray(v) ? L(`${v.length} élément${v.length > 1 ? "s" : ""}`, `${v.length} item(s)`) : v && typeof v === "object" ? L("choisie", "set") : display(v));

const objet = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** Une mention donnée (« honoraires à la charge du vendeur ») complète les autres, elle ne les efface pas. */
const compose = (a: Record<string, unknown>, b: Record<string, unknown>): Record<string, unknown> => ({ ...a, ...Object.fromEntries(Object.entries(b).map(([k, v]) => [k, objet(v) && objet(a[k]) ? compose(a[k] as Record<string, unknown>, v) : v])) });

/** Sans espace perdu autour des mots : ce qui est relu est exactement ce qui a été demandé. */
const net = (d: Record<string, unknown> | undefined) => Object.fromEntries(Object.entries(d ?? {}).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]));

export function contenuTarget(p: Project, e: Edit, restore?: Restore) {
  const a = adapter(e.genre), donnees = net(e.donnees);
  // Un nouvel élément reçoit son identifiant à la création ; le journal le garde, pour pouvoir l'annuler.
  const creation = restore ? restore.previous === null : !e.id;
  const neuf = { donnees, etat: e.etat ?? "draft", ...(e.genre === "plats" ? { rubrique: rubriqueConnue(p, e.rubrique ?? L("À la carte", "Menu")) } : {}) };
  const read = (): { value: Vue; guard: unknown } => {
    const x = e.id ? a.get(p.id, e.id) : null;
    if (!x) return { value: null, guard: null };
    const v = vue(p, e.genre, x);
    if (!creation) return { value: v, guard: x.version };
    // La création complète la fiche (valeurs par défaut) : on relit ce qui a été demandé, pas ce qu'elle ajoute.
    return { value: x.status === "archived" ? null : { donnees: Object.fromEntries(Object.keys(donnees).map((k) => [k, v.donnees[k]])), etat: v.etat, ...("rubrique" in neuf ? { rubrique: v.rubrique && plat(v.rubrique) === plat(neuf.rubrique!) ? neuf.rubrique : v.rubrique } : {}) }, guard: x.version };
  };
  const before = read().value, nom = String(donnees.name ?? donnees.title ?? before?.donnees.name ?? before?.donnees.title ?? "");
  requireThat(nom, L("Il faut au moins un nom ou un titre.", "At least a name or title is needed."));
  const describe = (x: Vue, y: Vue) => {
    if (y === null) return L("Retiré du Studio (l'historique le garde).", "Removed from the Studio (kept in history).");
    // Les mentions d'une annonce se lisent une par une sur la carte, jamais « choisies » en bloc.
    const feuilles = (d: Record<string, unknown>, avant = ""): [string, unknown][] => Object.entries(d).flatMap(([k, v]): [string, unknown][] => (objet(v) && ["mentions", "neighborhood"].includes((avant || k).split(".")[0]) ? feuilles(v, `${avant}${k}.`) : [[avant + k, v]]));
    const aPlat = (v: Vue): Record<string, unknown> => (v ? { ...Object.fromEntries(feuilles(v.donnees)), ...(v.rubrique !== undefined ? { rubrique: v.rubrique } : {}), etat: v.etat } : {});
    const u = aPlat(x), w = aPlat(y), vide = (v: unknown) => v === "" || v == null || v === false || (Array.isArray(v) && !v.length);
    return Object.keys(w).filter((k) => hash(u[k] ?? null) !== hash(w[k] ?? null) && !(x === null && vide(w[k])))
      .map((k) => `${CHAMPS[k] ? L(...CHAMPS[k]) : k} · ${x === null ? "" : `${dire(k, u[k])} → `}${dire(k, w[k])}`).join("\n");
  };
  return change<Vue>({
    key: `contenu:${e.genre}:${e.id ?? `nouveau:${nom.toLowerCase()}`}`,
    source: `contenus.${e.genre}`,
    module: L(...NOM[e.genre]).toLowerCase(),
    label: creation && !restore ? L(`Ajouter « ${nom} »`, `Add “${nom}”`) : nom,
    before,
    restore,
    read,
    describe,
    next: () => (creation ? neuf : { donnees: compose(before!.donnees, donnees), etat: e.etat ?? before!.etat, ...(e.genre === "plats" ? { rubrique: e.rubrique ? rubriqueConnue(p, e.rubrique) : before!.rubrique } : {}) }),
    write(v) {
      if (v === null) {
        a.status!(p.id, e.id!, "archived");
        return;
      }
      const envoi = () => (e.genre === "plats" ? { ...v.donnees, categoryId: rubrique(p, v.rubrique) } : v.donnees);
      if (!e.id) e.id = a.create!(p.id, p.userId, envoi()).id;
      else {
        // Seul l'état change (« vendu ») : la fiche elle-même n'est pas réécrite.
        const la = vue(p, e.genre, a.get(p.id, e.id));
        if (hash([la.donnees, la.rubrique ?? null]) !== hash([v.donnees, v.rubrique ?? null])) a.update(p.id, e.id, envoi());
      }
      if (v.etat && a.get(p.id, e.id).status !== v.etat) a.status!(p.id, e.id, v.etat);
    },
  });
}
