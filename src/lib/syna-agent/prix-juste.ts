/**
 * LE PRIX QUI TIENT DEBOUT (22 décembre 2026). Un prix, une remise, un budget de publicité ne se jugent pas à l'œil : ce que
 * coûte une vente, le temps passé, la TVA, les cotisations, les charges du mois. SINA donne ce qu'elle sait ; ce module fait
 * le même calcul que l'onglet Gestion (`gestion/marges.ts`) et rend, en clair, ce qui reste à chaque vente, le prix en dessous
 * duquel il perd de l'argent, celui qui le fait vivre, la remise qu'il peut se permettre, et ce qui manque pour en être sûr.
 * Rien n'est deviné : une donnée absente est dite absente, et comptée à zéro. Aucune IA.
 */
import { initial, rentabilite, type Hypothese } from "../gestion/marges";
import { chiffres, lecture } from "../gestion/store";
import { getProduct } from "../products/catalog";
import { montantsDe } from "../faits-changes";
import type { Project } from "../projects";

/** Tous les montants en unités (« 12.5 » = 12,50 €), les taux en pour cent. */
export type DonneesDePrix = {
  nom?: string; produit?: string; prestation?: string; prix?: number; portFacture?: number;
  achat?: number; emballage?: number; port?: number; autres?: number; minutes?: number; heure?: number; fraisFixes?: number;
  commission?: number; tva?: number; cotisations?: number; publicite?: number; remise?: number;
  charges?: number; objectif?: number; ventes?: number;
};

/** Les cotisations d'une micro-entreprise, telles que la page officielle les affiche ; un repère à confirmer avec lui. */
export const COTISATIONS_MICRO = "micro-entreprise : 12,3 % du chiffre d'affaires pour la vente, 21,2 % pour une prestation commerciale ou artisanale, 25,6 % pour une activité libérale (entreprendre.service-public.gouv.fr, fiche F36232, vérifiée le 1er janvier 2026)";

const c = (v: number | undefined) => Math.round((v ?? 0) * 100);
const e = (v: number) => Math.round(v) / 100;
const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

export type PrixJuste = {
  nom: string; genre: "produit" | "prestation"; partiel: boolean;
  parVente: null | { paieLeClient: number; dontTVA: number; couts: { quoi: string; montant: number }[]; reste: number; surCentEurosHorsTaxe: number | null; repris: string };
  prixPlancher: number | null; prixPourEnVivre: number | null; remiseMaximum: number | null; publiciteMaximumParVente: number | null;
  leMois: null | { ventes: number; resteUneFoisToutPaye: number; ventesPourPayerLesCharges: number | null; ventesPourSonObjectif: number | null };
  remise: null | { taux: number; resteSansRemise: number; resteAvecRemise: number; ventesPourGagnerPareil: number | null };
  manque: string[]; reperes: string[];
};

/** Ce qu'on sait d'une vente, posé une fois : pour le calcul (`prixJuste`) et pour le garder dans Gestion (`prix.garder`). */
function poser(p: Project, d: DonneesDePrix) {
  const produit = d.produit ? getProduct(p.id, d.produit) : null, prestation = d.prestation ? p.services.services.find((s) => s.key === d.prestation) : undefined;
  const nom = d.nom?.trim() || produit?.data.title || prestation?.name || "Sa vente", article = d.produit ?? (prestation?.key ? `service:${prestation.key}` : "");
  // Ce qu'il a déjà calculé dans Gestion sert de départ : on ne lui redemande pas ses coûts.
  const fiche = chiffres(p.id).simulations.find((s) => (article && s.valeur.produit === article) || plat(s.valeur.nom) === plat(nom)), garde = fiche?.valeur;
  const { factureTva, exemption } = lecture(p.id).entreprise.valeur, sansTva = factureTva === false || !!exemption.trim();
  const connu = <K extends keyof Hypothese>(k: K, donne: number | undefined, taux = false) => (donne !== undefined ? Math.round(donne * 100) : garde ? (garde[k] as number) : taux && k === "tva" && sansTva ? 0 : undefined);
  const tarif = montantsDe(prestation?.price);
  const prix = d.prix !== undefined ? c(d.prix) : garde?.prix ?? produit?.data.price ?? (tarif.length === 1 ? c(tarif[0]) : undefined);
  const genre = d.prestation || (!d.produit && p.business === "services") ? ("prestation" as const) : ("produit" as const);

  const achat = connu("achat", d.achat), emballage = connu("emballage", d.emballage), port = connu("port", d.port), tva = connu("tva", d.tva, true), taxes = connu("taxes", d.cotisations);
  // Son temps est un coût à part : il se garde tel qu'il le dit, en minutes et en prix de l'heure.
  const minutes = d.minutes !== undefined ? Math.round(d.minutes) : garde?.minutes || undefined, heure = d.heure !== undefined ? c(d.heure) : garde?.heure || undefined;
  const temps = minutes !== undefined && heure !== undefined ? Math.round((minutes * heure) / 60) : undefined;
  const charges = connu("charges", d.charges), objectif = connu("objectif", d.objectif), ventes = d.ventes ?? garde?.ventes;
  const h: Hypothese = {
    ...initial, nom, produit: article, prix: Math.max(1, prix ?? 1), portFacture: connu("portFacture", d.portFacture) ?? 0, tva: tva ?? 0, remise: 0,
    achat: achat ?? 0, port: port ?? 0, emballage: emballage ?? 0, autres: connu("autres", d.autres) ?? 0, minutes: temps === undefined ? 0 : minutes!, heure: temps === undefined ? 0 : heure!, fraisFixes: connu("fraisFixes", d.fraisFixes) ?? 0,
    commission: connu("commission", d.commission) ?? 0, taxes: taxes ?? 0, publicite: connu("publicite", d.publicite) ?? 0, charges: charges ?? 0, objectif: objectif ?? 0, ventes: Math.max(1, Math.round(ventes ?? 1)),
  };
  return { nom, fiche, garde, prix, genre, achat, emballage, port, tva, taxes, minutes, heure, temps, charges, objectif, ventes, h };
}
/** Le calcul tel qu'il se garde dans Gestion : la fiche déjà gardée pour cet article, sinon une nouvelle. */
export function hypotheseDe(p: Project, d: DonneesDePrix) {
  const { h, fiche, prix } = poser(p, d);
  return { valeur: h, fiche, prix };
}

export function prixJuste(p: Project, d: DonneesDePrix): PrixJuste {
  const { nom, garde, prix, genre, achat, emballage, port, tva, taxes, minutes, heure, temps, charges, objectif, ventes, h } = poser(p, d);
  const r = rentabilite(h), remise = Math.round((d.remise ?? 0) * 100), avec = remise ? rentabilite({ ...h, remise }) : null;

  const manque: string[] = [];
  if (prix === undefined) manque.push("le prix qu'il en demande, ou celui qu'il imagine");
  if (genre === "produit") {
    if (achat === undefined) manque.push("ce que lui coûte une pièce : matières ou prix d'achat");
    if (minutes === undefined && !garde?.autres) manque.push("s'il la fabrique : le temps passé sur une pièce, et ce que vaut son heure");
    if (emballage === undefined && port === undefined) manque.push("l'emballage et l'envoi : ce que ça lui coûte, et ce que le client paie pour le port");
  } else {
    if (minutes === undefined && !garde?.autres) manque.push("le temps passé, préparation et trajet compris, et ce que vaut son heure");
    if (achat === undefined) manque.push("les produits ou fournitures utilisés à chaque fois");
  }
  if (minutes !== undefined && heure === undefined) manque.push("ce que vaut son heure de travail");
  if (tva === undefined) manque.push("s'il facture la TVA, et à quel taux (compté ici : aucune)");
  if (taxes === undefined) manque.push(`ses cotisations (${COTISATIONS_MICRO})`);
  if (charges === undefined || ventes === undefined || objectif === undefined) manque.push("ses charges du mois (loyer, assurance, abonnements), ce qu'il veut se verser, et combien de ventes il fait ou espère par mois");
  const partiel = prix === undefined || (genre === "produit" ? achat === undefined && temps === undefined : temps === undefined && !garde?.autres);
  const mois = charges !== undefined || objectif !== undefined ? ventes : undefined;

  return {
    nom, genre, partiel,
    parVente: prix === undefined ? null : {
      paieLeClient: e(r.ttc), dontTVA: e(r.tva),
      couts: ([["achat ou matières", h.achat], ["son temps", temps ?? 0], ["emballage", h.emballage], ["envoi", h.port], ["autres", h.autres], ["frais fixes par vente", h.fraisFixes], ["commission", r.commission], ["cotisations", r.taxes], ["publicité", h.publicite]] as [string, number][]).filter(([, v]) => v > 0).map(([quoi, v]) => ({ quoi, montant: e(v) })),
      reste: e(r.marge), surCentEurosHorsTaxe: r.tauxMarge === null ? null : Math.round(r.tauxMarge * 1000) / 10,
      repris: garde ? "ses coûts viennent de Gestion, complétés par ce que tu donnes" : "ce que tu donnes, rien d'autre",
    },
    prixPlancher: r.seuil === null ? null : e(r.seuil),
    prixPourEnVivre: ventes === undefined || (charges === undefined && objectif === undefined) || r.conseille === null ? null : e(r.conseille),
    remiseMaximum: prix === undefined || ventes === undefined || r.promotion === null ? null : r.promotion / 100,
    publiciteMaximumParVente: prix === undefined ? null : e(Math.max(0, r.cacMax)),
    leMois: prix === undefined || mois === undefined ? null : { ventes: h.ventes, resteUneFoisToutPaye: e(r.apresCharges), ventesPourPayerLesCharges: r.pointMort, ventesPourSonObjectif: r.ventesCible },
    remise: !avec || prix === undefined ? null : { taux: remise / 100, resteSansRemise: e(r.marge), resteAvecRemise: e(avec.marge), ventesPourGagnerPareil: avec.marge > 0 && r.marge > 0 ? Math.ceil((h.ventes * r.marge) / avec.marge) : null },
    manque,
    reperes: [
      ...(garde?.autres && d.minutes !== undefined ? [`Dans Gestion, « autres coûts » vaut ${e(garde.autres)} € : si son temps y était déjà compté, ne le compte pas deux fois.`] : []),
      ...(prix !== undefined && r.marge <= 0 ? ["À ce prix il perd de l'argent à chaque vente : plus il vend, plus il perd."] : []),
      ...(avec && avec.marge <= 0 && r.marge > 0 ? ["Avec cette remise, chaque vente lui coûte de l'argent."] : []),
    ],
  };
}
