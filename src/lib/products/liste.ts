/**
 * La liste des produits dans un tableur (22 décembre 2026) : tout sortir, corriger dans un tableur, tout rentrer.
 *  - une ligne par produit ou par version (taille, couleur) ; séparateur « ; » et accents lus par les tableurs français ;
 *  - rentrer une liste montre d'abord ce qui va changer ; rien n'est supprimé, une colonne absente ne touche à rien ;
 *  - une liste sortie de Shopify est lue aussi (ses noms de colonnes sont reconnus).
 * Aucun appel à l'IA. Tout ou rien : une ligne refusée n'enregistre rien.
 */
import { tx } from "../db";
import { HttpError } from "../auth";
import { L } from "../i18n-server";
import { enHtml, enTexte } from "./texte-description";
import { createProduct, listProducts, updateProduct, type ProductInput, type StudioProduct } from "./catalog";

export const COLONNES = ["Identifiant", "Nom", "Description", "Prix", "Prix barré", "Stock", "Référence", "Rayons", "État", "Option 1", "Valeur 1", "Option 2", "Valeur 2", "Option 3", "Valeur 3"] as const;
type Champ = "identifiant" | "nom" | "description" | "prix" | "barre" | "stock" | "reference" | "rayons" | "etat" | "o1" | "v1" | "o2" | "v2" | "o3" | "v3";
const plat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const NOMS: Record<string, Champ> = {
  identifiant: "identifiant", handle: "identifiant", nom: "nom", titre: "nom", title: "nom", produit: "nom", name: "nom", description: "description", "body html": "description",
  prix: "prix", "prix ttc": "prix", price: "prix", "variant price": "prix", "prix barre": "barre", "compare at price": "barre", "variant compare at price": "barre",
  stock: "stock", quantite: "stock", "variant inventory qty": "stock", reference: "reference", sku: "reference", "variant sku": "reference", rayons: "rayons", rayon: "rayons", categories: "rayons", categorie: "rayons", type: "rayons",
  etat: "etat", status: "etat", "option 1": "o1", "option1 name": "o1", "valeur 1": "v1", "option1 value": "v1", "option 2": "o2", "option2 name": "o2", "valeur 2": "v2", "option2 value": "v2", "option 3": "o3", "option3 name": "o3", "valeur 3": "v3", "option3 value": "v3",
};
const euros = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));
// Une cellule qui commence comme une formule ne doit jamais s'exécuter dans le tableur.
const cellule = (v: string) => { const s = /^[=+\-@\t]/.test(v) ? `'${v}` : v; return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/** Toute la liste, produits archivés exceptés. */
export function exporterListe(projectId: string): string {
  const lignes = [COLONNES.join(";")];
  for (const p of listProducts(projectId)) {
    const d = p.data, vs = p.variants.length ? p.variants : [null];
    vs.forEach((v, i) => {
      const o = [0, 1, 2].flatMap((k) => [d.options[k]?.name ?? "", v?.options[k] ?? ""]);
      lignes.push([p.handle, i ? "" : d.title, i ? "" : enTexte(d.description_html), euros(v?.price ?? d.price), euros(v?.compareAt ?? d.compareAt), v?.stock == null ? "" : String(v.stock), v?.sku ?? "", i ? "" : d.categories.join(", "), i ? "" : p.status === "draft" ? "Brouillon" : "En vente", ...o].map(cellule).join(";"));
    });
  }
  return `\uFEFF${lignes.join("\r\n")}\r\n`;
}

/** Lecture d'un tableau : « ; », « , » ou tabulation, guillemets et retours à la ligne dans une cellule compris. */
export function lireTableau(texte: string): string[][] {
  const s = texte.replace(/^\uFEFF/, ""), tete = s.slice(0, s.search(/\r?\n|$/));
  const sep = ([";", "\t", ","] as const).map((c) => [c, tete.split(c).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const out: string[][] = [];
  let ligne: string[] = [], cell = "", entre = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (entre) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else entre = false; } else cell += c; }
    else if (c === '"' && !cell) entre = true;
    else if (c === sep) { ligne.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; ligne.push(cell); out.push(ligne); ligne = []; cell = ""; }
    else cell += c;
  }
  if (cell || ligne.length) { ligne.push(cell); out.push(ligne); }
  return out.filter((l) => l.some((x) => x.trim()));
}

export type LigneRefusee = { ligne: number; raison: string };
export type ChangementListe = { titre: string; genre: "nouveau" | "modifie"; details: string[] };
export type Projet = { changements: ChangementListe[]; inchanges: number; refus: LigneRefusee[] };
const MAX_LIGNES = 2000;

type Prevu = { existant?: StudioProduct; input: ProductInput; titre: string; ligne: number; details: string[] };
function preparer(projectId: string, texte: string): { prevus: Prevu[]; inchanges: number; refus: LigneRefusee[] } {
  const t = lireTableau(texte);
  if (t.length < 2) throw new HttpError(400, L("Cette liste est vide, ou ce n'est pas un tableau. Sortez d'abord la vôtre pour avoir un modèle.", "This list is empty or not a table. Export yours first to get a template."));
  if (t.length > MAX_LIGNES + 1) throw new HttpError(400, L(`Cette liste dépasse ${MAX_LIGNES} lignes : coupez-la en plusieurs.`, `This list has more than ${MAX_LIGNES} rows: split it.`));
  const champs = t[0].map((x) => NOMS[plat(x)]);
  if (!champs.includes("nom") && !champs.includes("identifiant")) throw new HttpError(400, L("Il manque une colonne « Nom » ou « Identifiant » sur la première ligne.", "The first row needs a “Nom” or “Identifiant” column."));
  const refus: LigneRefusee[] = [], actuels = listProducts(projectId), prevus: Prevu[] = [];
  const parRef = new Map(actuels.flatMap((p) => p.variants.filter((v) => v.sku).map((v) => [v.sku.toLowerCase(), p] as const)));
  type L1 = Partial<Record<Champ, string>> & { n: number };
  const lignes: L1[] = t.slice(1).map((l, i) => { const o: L1 = { n: i + 2 }; champs.forEach((c, k) => { if (c && o[c] === undefined) o[c] = (l[k] ?? "").trim().replace(/^'(?=[=+\-@])/, ""); }); return o; });
  // Regrouper les versions d'un même produit : même identifiant, sinon même nom, sinon la ligne du dessus.
  const groupes: L1[][] = [];
  const index = new Map<string, L1[]>();
  for (const l of lignes) {
    const k = l.identifiant ? `i:${l.identifiant.toLowerCase()}` : l.nom ? `n:${plat(l.nom)}` : "";
    const g = k ? index.get(k) : groupes.at(-1);
    if (g) g.push(l); else if (k) { const n = [l]; index.set(k, n); groupes.push(n); } else refus.push({ ligne: l.n, raison: L("aucun nom de produit", "no product name") });
  }
  const nombre = (l: L1, c: "prix" | "barre" | "stock"): number | null | undefined => {
    const brut = l[c]; if (!brut) return undefined;
    let v = brut.replace(/[\s\u00a0\u202f€]|eur(os?)?/gi, "");
    v = v.includes(",") && v.includes(".") ? v.replace(/,(?=\d{3}\b)/g, "").replace(/\.(?=\d{3},)/g, "").replace(",", ".") : v.replace(",", ".");
    const n = Number(v);
    if (!Number.isFinite(n) || (c !== "stock" && n < 0) || (c === "stock" && !Number.isInteger(n))) { refus.push({ ligne: l.n, raison: L(`« ${brut} » n'est pas ${c === "stock" ? "une quantité" : "un prix"}`, `“${brut}” is not a ${c === "stock" ? "quantity" : "price"}`) }); return undefined; }
    return c === "stock" ? n : Math.round(n * 100);
  };
  let inchanges = 0;
  for (const g of groupes) {
    const refusAvant = refus.length;
    const a = g[0], nom = g.find((l) => l.nom)?.nom;
    const existant = actuels.find((p) => a.identifiant && p.handle === a.identifiant.toLowerCase()) ?? parRef.get((g.find((l) => l.reference)?.reference ?? "\u0000").toLowerCase()) ?? (nom ? actuels.find((p) => plat(p.data.title) === plat(nom)) : undefined);
    if (!existant && !nom) { refus.push({ ligne: a.n, raison: L("produit inconnu, et aucun nom pour le créer", "unknown product, and no name to create it") }); continue; }
    const input: ProductInput = {}, details: string[] = [];
    if (nom && nom !== existant?.data.title) { input.title = nom.slice(0, 160); if (existant) details.push(L(`nom : ${nom}`, `name: ${nom}`)); }
    const desc = g.find((l) => l.description)?.description;
    if (desc && enTexte(desc) !== enTexte(existant?.data.description_html ?? "")) { input.description_html = /<[a-z][^>]*>/i.test(desc) ? desc : enHtml(desc); if (existant) details.push(L("description", "description")); }
    const rayons = g.find((l) => l.rayons)?.rayons?.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 20);
    if (rayons?.length && rayons.join() !== existant?.data.categories.join()) { input.categories = rayons; if (existant) details.push(L(`rayons : ${rayons.join(", ")}`, `categories: ${rayons.join(", ")}`)); }
    const etat = plat(g.find((l) => l.etat)?.etat ?? "");
    const status = /brouillon|draft/.test(etat) ? "draft" as const : /en vente|active|actif/.test(etat) ? "active" as const : undefined;
    if (status && status !== existant?.status) { input.status = status; if (existant) details.push(status === "draft" ? L("remis en brouillon", "back to draft") : L("mis en vente", "put on sale")); }
    // Options : une seule version sans option, ou les combinaisons écrites dans la liste.
    const noms = [a.o1, a.o2, a.o3].filter((x): x is string => !!x && !/^title$/i.test(x));
    const valeurs = (l: L1) => [l.v1, l.v2, l.v3].slice(0, noms.length).map((x) => x ?? "");
    const versions = noms.length ? g : [a];
    if (noms.length && versions.some((l) => valeurs(l).some((x) => !x))) { refus.push({ ligne: versions.find((l) => valeurs(l).some((x) => !x))!.n, raison: L(`une valeur manque pour ${noms.join(", ")}`, `a value is missing for ${noms.join(", ")}`) }); continue; }
    if (!noms.length && g.length > 1) { refus.push({ ligne: g[1].n, raison: L(`« ${nom ?? existant!.data.title} » est écrit deux fois`, `“${nom ?? existant!.data.title}” appears twice`) }); continue; }
    if (noms.length) {
      const base = existant?.data.options ?? [];
      const options = noms.map((name, k) => { const deja = base.find((o) => plat(o.name) === plat(name)); return { name: deja?.name ?? name, values: [...new Set([...(deja?.values ?? []), ...versions.map((l) => valeurs(l)[k])])] }; });
      if (existant && base.length !== options.length) { refus.push({ ligne: a.n, raison: L(`« ${existant.data.title} » n'a pas les mêmes options dans le Studio : changez-les dans sa fiche`, `“${existant.data.title}” has different options in the Studio: change them in its page`) }); continue; }
      if (JSON.stringify(options) !== JSON.stringify(base)) { input.options = options; if (existant) details.push(L("nouvelles versions", "new versions")); }
    }
    const patches: NonNullable<ProductInput["variants"]> = [];
    const prixLus = versions.map((l) => nombre(l, "prix")), barres = versions.map((l) => nombre(l, "barre"));
    const prixBase = existant?.data.price ?? prixLus.find((x) => x != null) ?? null;
    const memePrix = prixLus.every((x) => x === prixLus[0]);
    const cible = memePrix && prixLus[0] != null ? prixLus[0] : prixBase;
    if (cible !== (existant?.data.price ?? null)) { input.price = cible; if (existant) details.push(L(`prix : ${euros(existant.data.price) || "aucun"} → ${euros(cible)} €`, `price: ${euros(existant.data.price) || "none"} → ${euros(cible)} €`)); }
    const barre = barres.find((x) => x != null);
    if (barre != null && barre !== existant?.data.compareAt) { input.compareAt = barre; if (existant) details.push(L(`prix barré : ${euros(barre)} €`, `compare-at price: ${euros(barre)} €`)); }
    versions.forEach((l, i) => {
      const options = noms.length ? valeurs(l) : [];
      const v = existant?.variants.find((x) => x.options.map(plat).join() === options.map(plat).join());
      const patch: NonNullable<ProductInput["variants"]>[number] = { options: v?.options ?? options };
      const stock = nombre(l, "stock"), nomV = options.join(" / ");
      if (stock !== undefined && stock !== (v?.stock ?? null)) { patch.stock = stock; if (existant) details.push(L(`stock${nomV ? ` ${nomV}` : ""} : ${v?.stock ?? "non suivi"} → ${stock}`, `stock${nomV ? ` ${nomV}` : ""}: ${v?.stock ?? "not tracked"} → ${stock}`)); }
      if (l.reference && l.reference !== v?.sku) { patch.sku = l.reference.slice(0, 64); if (existant) details.push(L(`référence${nomV ? ` ${nomV}` : ""} : ${l.reference}`, `reference${nomV ? ` ${nomV}` : ""}: ${l.reference}`)); }
      const pv = prixLus[i];
      if (pv != null) {
        const propre = pv === cible ? null : pv;
        if ((v?.price ?? null) !== propre && (v?.price ?? existant?.data.price ?? null) !== pv) { patch.price = propre; if (existant && !memePrix) details.push(L(`prix ${nomV} : ${euros(pv)} €`, `price ${nomV}: ${euros(pv)} €`)); }
        // Une version au même prix que les autres suit la fiche, même si elle avait son propre prix avant.
        else if (v?.price != null && pv === cible && v.price !== pv) patch.price = null;
      }
      if (Object.keys(patch).length > 1) patches.push(patch);
    });
    if (patches.length) input.variants = patches;
    // Une ligne illisible : tout ce produit attend sa correction, jamais une moitié de fiche.
    if (refus.length > refusAvant) continue;
    if (existant && !Object.keys(input).length) { inchanges++; continue; }
    prevus.push({ ...(existant ? { existant } : {}), input, titre: input.title ?? existant!.data.title, ligne: a.n, details: existant ? details : [cible == null ? L("prix à renseigner", "price to enter") : `${euros(cible)} €`, ...(versions.length > 1 ? [L(`${versions.length} versions`, `${versions.length} versions`)] : [])] });
  }
  return { prevus, inchanges, refus: refus.sort((x, y) => x.ligne - y.ligne) };
}

/** Ce que la liste changerait, sans rien enregistrer. */
export function essayerListe(projectId: string, texte: string): Projet {
  const { prevus, inchanges, refus } = preparer(projectId, texte);
  return { changements: prevus.map((p) => ({ titre: p.titre, genre: p.existant ? "modifie" : "nouveau", details: p.details.slice(0, 12) })), inchanges, refus };
}
/** Enregistre la liste : toutes les lignes justes, ou rien si l'une d'elles échoue à l'enregistrement. */
export function rentrerListe(projectId: string, texte: string): { crees: number; modifies: number; refus: LigneRefusee[] } {
  const { prevus, refus } = preparer(projectId, texte);
  return tx(() => {
    let crees = 0, modifies = 0;
    for (const p of prevus) {
      try { if (p.existant) { updateProduct(projectId, p.existant.id, { ...p.input, version: p.existant.version }); modifies++; } else { createProduct(projectId, p.input); crees++; } }
      catch (e) { throw new HttpError(400, L(`Ligne ${p.ligne}, « ${p.titre} » : ${(e as Error).message} Rien n'a été enregistré.`, `Row ${p.ligne}, “${p.titre}”: ${(e as Error).message} Nothing was saved.`)); }
    }
    return { crees, modifies, refus };
  });
}

export type NouveauPrix = { id: string; version: number; prix: number; variantes?: { id: string; prix: number }[] };
/** Plusieurs prix d'un coup : tout passe, ou rien. Renvoie les prix changés, pour proposer de corriger partout. */
export function changerLesPrix(projectId: string, liste: NouveauPrix[]): { productId: string; avant: number; apres: number; titre: string }[] {
  return tx(() => {
    const par = new Map(listProducts(projectId).map((p) => [p.id, p])), out: { productId: string; avant: number; apres: number; titre: string }[] = [];
    for (const l of liste) {
      const p = par.get(l.id);
      if (!p) throw new HttpError(404, L("Un produit de la liste n'existe plus : rechargez la page.", "A product in the list no longer exists: reload the page."));
      const variants = (l.variantes ?? []).map((v) => { const x = p.variants.find((y) => y.id === v.id); if (!x) throw new HttpError(404, L(`Une version de « ${p.data.title} » n'existe plus : rechargez la page.`, `A version of “${p.data.title}” no longer exists: reload the page.`)); return { options: x.options, price: v.prix }; });
      updateProduct(projectId, p.id, { price: l.prix, ...(variants.length ? { variants } : {}), version: l.version });
      if (p.data.price != null && p.data.price !== l.prix) out.push({ productId: p.id, avant: p.data.price, apres: l.prix, titre: p.data.title });
    }
    return out;
  });
}
