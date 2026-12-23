import { estAlcoolise } from "../../products/alcool";
import { avecLesPolicesDeLaMarque } from "../polices-du-projet";
/**
 * Mise en boutique du thème sur mesure (étape 7 de SINA) : le thème devient une version de thème du Studio, prête à
 * être exportée en ZIP ou envoyée à Shopify par les chemins qui existent déjà. Gratuit, sans IA.
 *
 * Rien ne part si un contrôle refuse : une information encore « [À compléter] » (sauf accord du client pour la
 * retirer), une photo d'exemple, une section qui n'est pas à la tenue, une section que le contrôle du Studio refuse.
 * La version créée n'est PAS activée : le thème sur mesure reste celui que le client voit dans l'onglet Boutique.
 */
import { avecRetractation, retractationUrl } from "../../sites/retractation";
import { avecRendezVous, boutonsVersAgenda, lienRdv } from "../../agenda";
import { avecResiliation } from "../../sites/resiliation";
import { ficheLegale } from "../../sites/fiche-legale";
import { prixBarresSansPreuve } from "../prix-anterieur";
import { loadShopOffers, type ShopOffers } from "../product-features";
import { companyOf } from "../activity";
import { getAsset } from "../../library";
import { listProducts, updateProduct } from "../../products/catalog";
import { manquePourVendre } from "../../products/infos-obligatoires";
import { all } from "../../db";
import { currentTheme, loadProject, remember, saveThemeVersion } from "../../projects";
import { offrePourExport } from "../../cms-v2/achat";
import { storeProducts } from "../../theme/store-products";
import type { ThemeSpec } from "../../theme/spec";
import { validateCustomSection, validateSpec } from "../../theme/ops";
import { linkMap, priceNotes, tenuePrestations, titleWeight } from "./render";
import { prixDePrestation } from "./tenue";
import { allSections } from "./theme";
import { pourLaBoutique } from "./fiches-du-catalogue";
import { siteDuClient } from "./site-du-client";
import { textesDExemple } from "./brand";
import { avecLesFaitsConnus } from "./site-facts";
import { tenueMetiers, tenueVitrine } from "./tenue-data";
import { indicateurRemises, offreDepuisOffres, type OffreBoutique, type PreuveRemises } from "./remises";
import { customThemeSpec, type ExportProblem, type ShopifyExport } from "./to-shopify";
import { lignePhotosAImporter } from "./photos-produits";

/** Un PNG sorti d'une création pèse 3 à 4 Mo et chaque visiteur l'attendait en entier : il part en WebP, la même image à l'œil, douze fois plus légère (mesuré le 23 décembre 2026 ; compile.ts convertit d'après ce nom). */
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "webp", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg" };

// ---------------------------------------------------------------- remises : la preuve lue dans la boutique du client

const PREUVE_KEY = "syna.remises_preuve";
const RETIRES_KEY = "syna.manques_retires";
/** Ce qu'il a accepté de retirer de son site faute de réponse (« retire ce qui manque »), pièce par pièce. */
export function manquesRetires(projectId: string): Record<string, string[]> {
  try { return JSON.parse(all<{ value: string }>("SELECT value FROM memory WHERE project_id=? AND kind='artifact' AND key=? AND state='active' LIMIT 1", projectId, RETIRES_KEY)[0]?.value ?? "{}"); } catch { return {}; }
}
/** Garde ce que la boutique du client a répondu sur l'état de ses remises (outil « shop.discounts_check »). */
export function gardePreuveRemises(projectId: string, preuve: PreuveRemises): void {
  remember(projectId, { kind: "artifact", key: PREUVE_KEY, value: JSON.stringify(preuve), source: "local", origin: "system" });
}
/** La dernière réponse de la boutique sur ses remises, ou null si elle n'a jamais été interrogée. */
export function preuveRemises(projectId: string): PreuveRemises | null {
  try {
    const row = all<{ value: string }>("SELECT value FROM memory WHERE project_id=? AND kind='artifact' AND key=? AND state='active' LIMIT 1", projectId, PREUVE_KEY)[0];
    const p = row ? JSON.parse(row.value) as PreuveRemises : null;
    return p && typeof p.luLe === "number" && typeof p.actif === "boolean" ? p : null;
  } catch { return null; }
}
/**
 * L'offre du projet telle qu'elle part avec le site : mêmes règles et même empreinte que l'export vers WooCommerce et
 * PrestaShop (cms-v2/achat.ts : « offreDuProjet » puis « offrePourExport »), calculées sur le catalogue du thème en
 * place ; sans thème en place, sur le catalogue du Studio. Null : aucune remise à tenir.
 */
export function offreDuSite(projectId: string, offres: ShopOffers | null, spec: Pick<ThemeSpec, "store"> | null): OffreBoutique | null {
  if (!offres) return null;
  try {
    if (spec?.store?.product) {
      const list = storeProducts(spec);
      const { offre } = offreDepuisOffres(offres, list.map((p) => ({ handle: p.handle, titre: p.title, centimes: p.variants[0]?.price ?? p.price })), list[0]?.currency || "EUR");
      return offrePourExport(offre, spec as ThemeSpec).offre;
    }
    const { offre } = offreDepuisOffres(offres, listProducts(projectId).filter((x) => x.status === "active").map((x) => ({ handle: x.handle, titre: x.data.title, centimes: x.variants[0]?.price ?? x.data.price })));
    return Object.keys(offre.produits).length ? offre : null;
  } catch { return null; }
}
/** Les remises du projet peuvent-elles s'afficher ? La preuve de la boutique quand elle existe, sinon la déclaration du client. */
export function remisesDuProjet(projectId: string, offres: ShopOffers | null, spec: Pick<ThemeSpec, "store"> | null, maintenant = Date.now()) {
  return indicateurRemises(offreDuSite(projectId, offres, spec), preuveRemises(projectId), !!offres?.remisesConfirmees, { maintenant });
}

/** Le thème sur mesure du projet converti pour Shopify, avec tout ce que les contrôles relèvent. Rien n'est enregistré. */
export function customThemeExport(projectId: string, o: { dropMissing?: boolean } = {}): ShopifyExport {
  const p = avecLesPolicesDeLaMarque(loadProject(projectId)), garde = siteDuClient(projectId);
  if (!garde) throw new Error("Aucun thème sur mesure à mettre en boutique.");
  const t = pourLaBoutique(avecLesFaitsConnus(p, garde).t);
  const business = p.business === "services" ? "services" as const : "products" as const;
  const products = business === "services" ? [] : (() => { try { return listProducts(projectId).filter((x) => x.status === "active"); } catch { return []; } })();
  const company = (() => { try { return companyOf(projectId) as { shipping?: string; returns?: string; email?: string; phone?: string; address?: string; addressDiscreet?: boolean }; } catch { return {}; } })();
  // Remises : l'indicateur vient de la preuve lue dans la boutique quand elle existe, sinon de la déclaration du client.
  const base = currentTheme(projectId)?.spec ?? null;
  const saisies = (() => { try { return loadShopOffers(projectId); } catch { return null; } })();
  const remises = business === "products" ? remisesDuProjet(projectId, saisies, base) : null;
  const out = customThemeSpec(t, {
    name: p.brand?.name || p.name || "Boutique", palette: p.brand?.palette ?? null, fonts: p.brand?.fonts ?? null, business,
    products: products.map((x) => ({ handle: x.handle, title: x.data.title, categories: x.data.categories, options: x.data.options })),
    prestations: tenuePrestations(projectId), company: { shipping: company.shipping?.trim() || null, returns: company.returns?.trim() || null },
    priceNotes: priceNotes(projectId), titleWeight: titleWeight(p.brand?.fonts?.heading, t.tenue?.titres),
    site: { phone: p.services?.phone || company.phone || null, email: company.email || null, address: company.addressDiscreet === true ? null : p.services?.address || company.address || null, addressDiscreet: company.addressDiscreet === true, hours: p.services?.hours || null, area: p.services?.area || null,
      // Métiers : les vrais biens publiés et la vraie carte du client partent avec le site (jamais une ligne d'exemple).
      ...tenueMetiers(projectId), legal: ficheLegale(projectId), nom: p.brand?.name || p.name,
      // Vente directe : ce que le catalogue sait de plus (genre, prix de comparaison, « dès », versions).
      vitrine: tenueVitrine(projectId) },
    assetExt: (id) => { const a = getAsset(id); return a && a.project_id === projectId ? EXT[a.mime] ?? null : null; },
    assetSize: (id) => { const a = getAsset(id); return a && a.project_id === projectId && a.width && a.height ? { width: a.width, height: a.height } : null; },
    linkMap: linkMap(t), logoAssetId: p.brand?.logo?.assetId ?? null, dropMissing: o.dropMissing, manquesRetires: manquesRetires(projectId), base,
    offres: saisies && remises ? { ...saisies, remisesConfirmees: remises.ok } : saisies,
  });
  // Le titre et la phrase de l'accueil dans Google : ceux des autres pages partaient avec elles, les siens restaient dans le Studio.
  const accueil = t.pages.find((x) => x.key === "home")?.seo;
  if (accueil) out.spec.store.seo = accueil;
  // Contrôles du Studio : chaque section (Liquid, schéma, aucun script extérieur), puis le thème entier.
  const problems: ExportProblem[] = [...out.problems];
  // Rien d'exemple ne part : une phrase de la bibliothèque (une autre marque, un autre métier) encore sur le site.
  for (const x of textesDExemple(t, p.brand?.name || p.name || "", (uid) => out.spec.customSections[`es-custom-${uid}`]?.liquid ?? null)) problems.push({ level: "bloquant", text: `${x.page} › ${x.titre} : ${x.textes.length > 1 ? "des textes d'exemple y sont encore" : "un texte d'exemple y est encore"} (${x.textes.slice(0, 2).map((v) => `« ${v.slice(0, 80)} »`).join(", ")}${x.textes.length > 2 ? "…" : ""})` });
  // Boutique : un produit sans aucune photo du client ne part pas (décision du 17 novembre 2026 : SINA monte le site sans
  // attendre ses photos et n'invente jamais le produit ; le site n'est « prêt à partir » qu'une fois ses photos importées).
  const sansPhoto = products.filter((x) => !x.data.images.some((i) => !!i.assetId)).map((x) => x.data.title);
  if (sansPhoto.length) problems.push({ level: "bloquant", text: `${lignePhotosAImporter(sansPhoto)} (dans le fil avec le trombone, ou dans l'onglet Produits ; elles prennent leur place toutes seules)` });
  // Un prix n'est jamais obligatoire ni inventé, mais c'est ce qu'un visiteur cherche d'abord : dit avant la mise en ligne.
  const sansPrix = business === "services" ? tenuePrestations(projectId).filter((x) => !prixDePrestation(x)).map((x) => `« ${x.name} »`) : [];
  if (sansPrix.length) problems.push({ level: "à savoir", text: `${sansPrix.length > 1 ? "Ces prestations n'ont" : "Cette prestation n'a"} pas de prix : ${sansPrix.slice(0, 5).join(", ")}${sansPrix.length > 5 ? ` et ${sansPrix.length - 5} de plus` : ""}. Un prix, même « à partir de », est ce que les visiteurs cherchent en premier ; il s'écrit dans l'onglet Activité.` });
  // Vente d'alcool : l'âge demandé à l'entrée et le message sanitaire, obligatoires (22 décembre 2026, règle 27).
  const alcool = products.filter((x) => estAlcoolise(x.data));
  if (alcool.length && !allSections(t).some((x) => x.s.id === "tn-age")) problems.push({ level: "bloquant", text: `tu vends de l'alcool (${alcool.slice(0, 3).map((x) => `« ${x.data.title} »`).join(", ")}) : ajoute la pièce « Demande d'âge et message sanitaire » à tout le site` });
  // La boutique a été interrogée et ne tient pas les remises : c'est dit, même si le client les avait déclarées.
  if (remises?.source === "preuve" && !remises.ok) problems.push({ level: "à savoir", text: `Remises : ${remises.pourquoi} Aucun prix de lot ni de pack ne part tant que la boutique ne les tient pas.` });
  // « Renoncer au contrat ici » dans chaque pied de page de la boutique (directive 2023/2673) : la page et l'accusé daté
  // sont portés par le Studio, la boutique seule ne peut pas les envoyer.
  if (business === "products") {
    for (const s of Object.values(out.spec.customSections)) if (s.liquid.includes("</footer>")) s.liquid = avecResiliation(avecRetractation(s.liquid, retractationUrl(projectId)), projectId);
  }
  // « Prendre rendez-vous » dans le pied de page et sur les boutons du site, quand l'agenda du Studio est ouvert.
  else { const rdv = lienRdv(projectId); if (rdv) for (const s of Object.values(out.spec.customSections)) { s.liquid = boutonsVersAgenda(s.liquid, rdv); if (s.liquid.includes("</footer>")) s.liquid = avecRendezVous(s.liquid, rdv); } }
  for (const s of Object.values(out.spec.customSections)) { const why = validateCustomSection(s.liquid); if (why) problems.push({ level: "bloquant", text: `section « ${s.name} » refusée par le contrôle du Studio : ${why}` }); }
  for (const why of validateSpec(out.spec)) problems.push({ level: "bloquant", text: `thème : ${why}` });
  return { ...out, problems };
}

/** Ce qui empêche encore son site de partir, relu sur le site tel qu'il est maintenant : une information donnée, un texte corrigé n'y sont plus. */
export function resteMaintenant(projectId: string): string[] | null {
  try { return [...new Set(customThemeExport(projectId).problems.filter((x) => x.level === "bloquant").map((x) => x.text))]; } catch { return null; }
}

export type InstallResult = { ok: true; versionId: string; number: number; sections: number; templates: string[]; notes: string[] } | { ok: false; blocking: string[]; notes: string[] };
/** Crée la version de thème à envoyer en boutique (non activée) ; note sur chaque produit le modèle de sa fiche. */
export function installCustomTheme(projectId: string, o: { dropMissing?: boolean; /** Lot 4 : le site de SINA devient la version active du moteur (mise en ligne, envoi en boutique). */ activate?: boolean } = {}): InstallResult {
  const out = customThemeExport(projectId, { dropMissing: o.dropMissing });
  const notes = out.problems.filter((x) => x.level === "à savoir").map((x) => x.text), blocking = out.problems.filter((x) => x.level === "bloquant").map((x) => x.text);
  // Dans sa boutique, le prix de comparaison s'affiche barré : sans la preuve des 30 jours, il doit le retirer ou la donner.
  const sansPreuve = prixBarresSansPreuve(projectId);
  if (sansPreuve.length) blocking.push(`Prix barré sans la preuve du prix le plus bas des 30 jours : ${sansPreuve.map((x) => `« ${x.titre} »`).join(", ")}. Donne-moi le prix le plus bas de tes 30 derniers jours, ou retire le prix de comparaison.`);
  // Fabricant et sécurité (règlement européen sur la sécurité des produits) : dit avant la mise en vente, jamais deviné.
  const sansFabricant = listProducts(projectId).filter((x) => manquePourVendre(x.data).length);
  if (sansFabricant.length) notes.push(`Fabricant à compléter avant de vendre (nom, adresse, courriel), dans la fiche du produit : ${sansFabricant.slice(0, 5).map((x) => `« ${x.data.title} »`).join(", ")}${sansFabricant.length > 5 ? ` et ${sansFabricant.length - 5} autres` : ""}.`);
  if (blocking.length) return { ok: false, blocking, notes };
  // Son accord se retient : sans cela, la mise en ligne lui redemandait tout ce qu'il venait d'accepter de retirer.
  if (o.dropMissing && Object.keys(out.retires).length) remember(projectId, { kind: "artifact", key: RETIRES_KEY, value: JSON.stringify({ ...manquesRetires(projectId), ...out.retires }), source: "local", origin: "system" });
  // Une fiche par produit : chaque produit du catalogue sait quel modèle de page est le sien.
  for (const x of listProducts(projectId)) { const suffix = out.productSuffixes[x.handle] ?? ""; if ((x.data.templateSuffix ?? "") !== suffix) updateProduct(projectId, x.id, { templateSuffix: suffix }); }
  const v = saveThemeVersion(projectId, out.spec, "Thème sur mesure prêt pour la boutique", "system", undefined, undefined, { activate: !!o.activate });
  return { ok: true, versionId: v.id, number: v.number, sections: out.sections, templates: out.templates, notes };
}
