/**
 * LE SITE SUIT SON CATALOGUE (23 décembre 2026). Chaque fiche d'un site dessiné est écrite pour SON produit : « 26 cm de large » n'est vrai
 * que d'une assiette. Un produit ajouté au catalogue une fois le site construit prenait la fiche du produit vedette, avec ses mots et sa
 * photo ; un produit retiré laissait la sienne, avec le prix d'un autre. Maintenant, à chaque lecture :
 *  - un produit sans fiche en a une tout de suite : le bloc d'achat avec son nom, ses photos et son prix, puis les seules parties vraies
 *    pour toute la marque (la fabrication, la livraison, les questions) ;
 *  - la fiche d'un produit parti ne se montre plus, ni son lien dans le menu ; elle revient avec lui ;
 *  - un site fait pour un seul produit a sa page boutique, et son lien dans le menu et le pied de page, dès le deuxième.
 * Rien de cela n'est enregistré, et rien n'appelle l'IA : ces fiches se recalculent, et suivent les retouches de la fiche commune. Dès que
 * quelqu'un touche à l'une d'elles, elle devient la vraie fiche de ce produit-là. Données pures : aucune lecture de la base ici.
 */
import { piedAvecLaPage, piedSansLaPage } from "../dessin/pied";
import { estDessinee, siteDessine } from "./dessinees";
import { libSection } from "./library";
import type { CtPage, CtSection, CustomTheme, MenuItem } from "./theme";

export type ProduitDuCatalogue = { handle: string; title: string };
/** Au-delà, l'aperçu ne porte plus une fiche par produit (dans sa boutique, il n'y a pas de limite). */
export const FICHES_SUIVIES = 60;
/** Au plus tant de produits listés un par un dans le menu. */
const PRODUITS_AU_MENU = 8;
const LIBELLE = "Fiche produit";

const huit = (t: string): string => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0; return h.toString(16).padStart(8, "0"); };
/** La clé de la page d'un produit, la même que partout dans le Studio. */
export const cleDeFiche = (handle: string): string => `product-${handle}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 40).replace(/-+$/, "");
/** Le repère d'une partie reprise ailleurs : toujours le même pour la même partie et la même fiche, d'une lecture à l'autre. */
const repere = (uid: string, pour: string) => `s${huit(`${uid}:${pour}`)}`;
const reprise = (s: CtSection, pour: string): CtSection => { const uid = repere(s.uid, pour); return { ...s, uid, ...(s.css ? { css: s.css.split(`data-ct="${s.uid}"`).join(`data-ct="${uid}"`) } : {}) }; };

/** Ce qui, sur la fiche écrite pour un produit, vaut aussi pour un autre : ce qui fonctionne (sans la phrase écrite pour lui) et les parties vraies pour toute la marque. */
export const partiesCommunes = (fiche: Pick<CtPage, "sections">): CtSection[] => fiche.sections.filter((s) => !estDessinee(s) || s.pourTous).map((s) => (s.html?.includes("<p data-dz-phrase>") ? { ...s, html: s.html.replace(/<p data-dz-phrase>[\s\S]*?<\/p>/, "<p data-dz-phrase></p>") } : s));

/** La page qui montre tous ses produits : la pièce qui les trie et les filtre, avec des mots qui valent pour toutes les marques. */
const LA_BOUTIQUE = "La boutique";
const toutLeCatalogue = (): CtSection => ({
  uid: repere("tn-catalogue", "shop"), id: "tn-catalogue", construction: "grille", clientTexts: true,
  html: (libSection("tn-catalogue")?.html ?? "").replace(/<h1>[\s\S]*?<\/h1>/, `<h1>${LA_BOUTIQUE}</h1>`).replace(/<p class="tn-chapo">[\s\S]*?<\/p>/, "").replace(/ Enlève un filtre, ou repars de l'ensemble\./, ""),
});

/** L'état d'une page, pour savoir si quelqu'un y a touché depuis sa lecture. */
const marqueDe = (p: CtPage): string => { const { suit: _s, ...reste } = p; return huit(JSON.stringify(reste)); };
const suivie = (p: CtPage, aLaPlaceDe = false): CtPage => ({ ...p, suit: { marque: marqueDe(p), ...(aLaPlaceDe ? { aLaPlaceDe } : {}) } });

/** Le menu suit : aucun lien vers la fiche d'un produit parti ; là où il listait tous ses produits, le nouveau vient aussi ; et la boutique y entre au deuxième. */
function menuQuiSuit(menu: MenuItem[], o: { avant: readonly CtPage[]; apres: readonly CtPage[]; neuves: readonly CtPage[]; vedettePartie: string | null; boutique: boolean }): MenuItem[] {
  const la = new Set(o.apres.map((p) => p.key)), mort = (x: { label: string; to: string }) => (/^product-/.test(x.to) && !la.has(x.to)) || (x.to === "product" && !!o.vedettePartie && x.label === o.vedettePartie);
  const siennes = o.avant.filter((p) => p.product && la.has(p.key)).map((p) => p.key), fiches = o.apres.filter((p) => p.product).map((p) => ({ label: p.label, to: p.key }));
  // Elle prend la place de la fiche du seul produit d'avant ; et s'il n'y en a de nouveau plus qu'un, elle la lui rend.
  const entree: MenuItem = { label: LA_BOUTIQUE, to: "shop", ...(fiches.length <= PRODUITS_AU_MENU ? { children: [{ label: "Tout voir", to: "shop" }, ...fiches] } : {}) };
  if (o.boutique && !menu.some((m) => m.to === "shop")) { const i = menu.findIndex((m) => /^product(?:-|$)/.test(m.to)); menu = i < 0 ? [entree, ...menu] : menu.map((m, k) => (k === i ? entree : m)); }
  if (!la.has("shop") && fiches.length === 1) menu = menu.map((m) => (m.to === "shop" ? fiches[0] : m));
  return menu.filter((m) => !mort(m)).map((m) => {
    if (!m.children) return m;
    const enfants = m.children.filter((c) => !mort(c)).map((c) => (c.items ? { ...c, items: c.items.filter((i) => !mort(i)) } : c)), produits = enfants.filter((c) => /^product(?:-|$)/.test(c.to));
    const tous = siennes.length >= 2 && siennes.every((k) => produits.some((c) => c.to === k)), plus = tous ? o.neuves.filter((p) => !enfants.some((c) => c.to === p.key)) : [];
    const { children: _c, ...seul } = m, l = plus.length && produits.length + plus.length <= PRODUITS_AU_MENU ? [...enfants, ...plus.map((p) => ({ label: p.label, to: p.key }))] : enfants;
    return l.length ? { ...m, children: l } : seul;
  });
}

/** Son site, tel que son catalogue le demande aujourd'hui. Un site monté avec les pièces du Studio n'est pas concerné. */
export function avecSonCatalogue(t: CustomTheme, produits: readonly ProduitDuCatalogue[]): CustomTheme {
  const base = siteDessine(t) ? t.pages.find((p) => p.key === "product") : undefined;
  if (!base || !produits.length) return t;
  const la = new Set(produits.map((x) => x.handle)), partis = t.pages.filter((p) => p.product && !la.has(p.product)), sans = produits.filter((x) => !t.pages.some((p) => p.product === x.handle));
  const boutique = produits.length > 1 && !t.pages.some((p) => p.key === "shop") ? suivie({ key: "shop", label: LA_BOUTIQUE, sections: [toutLeCatalogue()] }) : null, orpheline = produits.length === 1 && !t.pages.some((p) => p.key === "shop") && (!!t.menu?.some((m) => m.to === "shop") || !!t.footer?.html?.includes('data-go="shop"'));
  // Un seul produit et une fiche qui n'est écrite pour personne : c'est la sienne.
  if (!partis.length && !boutique && !orpheline && (!sans.length || (!base.product && produits.length === 1))) return t;
  const communes = base.product ? partiesCommunes(base) : base.sections, vedettePartie = partis.includes(base) ? base.label : null;
  const pages = t.pages.flatMap((p) => (!partis.includes(p) ? [p] : p === base ? [suivie({ key: "product", label: LIBELLE, sections: communes }, true)] : []));
  const cles = new Set(pages.map((p) => p.key)), i = pages.reduce((n, p, k) => (/^product/.test(p.key) ? k : n), 0) + 1;
  const neuves = sans.slice(0, FICHES_SUIVIES).map((x) => {
    let cle = cleDeFiche(x.handle);
    if (cles.has(cle)) cle = `${cle.slice(0, 31)}-${huit(x.handle)}`;
    cles.add(cle);
    return suivie({ key: cle, label: x.title.trim().slice(0, 40) || x.handle.slice(0, 40), product: x.handle, sections: communes.map((s) => reprise(s, x.handle)) });
  });
  const premiere = pages.findIndex((p) => /^product/.test(p.key)), apres = [...pages.slice(0, premiere), ...(boutique ? [boutique] : []), ...pages.slice(premiere, i), ...neuves, ...pages.slice(i)], absentes = partis.filter((p) => p !== base).map((p) => p.key);
  const pied = t.footer?.html && (boutique || orpheline) ? { footer: { ...t.footer, html: boutique ? piedAvecLaPage(t.footer.html, { cle: "shop", nom: "Toute la boutique" }) : piedSansLaPage(t.footer.html, "shop") } } : {};
  return { ...t, ...pied, pages: apres, ...(t.menu ? { menu: menuQuiSuit(t.menu, { avant: t.pages, apres, neuves, vedettePartie, boutique: !!boutique }) } : {}), ...(absentes.length ? { absentes } : {}) };
}

/** Ce qui s'enregistre : les fiches qui suivent le catalogue repartent, celle qu'on a touchée reste, celle d'un produit parti attend son retour. */
export function sansSonCatalogue(t: CustomTheme, enregistre: CustomTheme | null): CustomTheme {
  if (!t.absentes && !t.pages.some((p) => p.suit)) return t;
  const { absentes, ...reste } = t, garder = (cle: string) => enregistre?.pages.find((p) => p.key === cle);
  const pages = t.pages.flatMap((p): CtPage[] => {
    if (!p.suit) return [p];
    const { suit, ...page } = p;
    if (marqueDe(page) !== suit.marque) return [page];
    const avant = suit.aLaPlaceDe ? garder(p.key) : null;
    return avant ? [avant] : [];
  });
  // Celle d'un produit parti garde sa place, juste après la page qui la précédait.
  const d = enregistre?.pages ?? [];
  for (const [k, p] of d.entries()) if (absentes?.includes(p.key) && !pages.some((x) => x.key === p.key)) {
    const avant = d.slice(0, k).reverse().find((y) => pages.some((x) => x.key === y.key));
    pages.splice(avant ? pages.findIndex((x) => x.key === avant.key) + 1 : 0, 0, p);
  }
  return { ...reste, pages };
}

/**
 * Son site, tel qu'il part en boutique : le modèle de fiche commun est celui que la boutique donne à tout nouveau produit, il ne parle
 * donc d'aucun produit en particulier ; la fiche écrite pour le produit vedette devient la sienne, comme celle des autres.
 */
export function pourLaBoutique(t: CustomTheme): CustomTheme {
  if (!siteDessine(t)) return t;
  const base = t.pages.find((p) => p.key === "product"), suivies = t.pages.filter((p) => p.suit && p.product), pages = t.pages.filter((p) => !suivies.includes(p));
  if (suivies.length) t = { ...t, pages, fiches: Object.fromEntries(suivies.map((p) => [p.key, p.product!])) };
  if (!base?.product) return t;
  const commune: CtPage = { key: "product", label: LIBELLE, vedette: base.product, sections: partiesCommunes(base).map((s) => reprise(s, "commune")) };
  return { ...t, pages: pages.flatMap((p) => (p === base ? [commune, { ...base, key: cleDeFiche(base.product!) }] : [p])) };
}
