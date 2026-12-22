import { z } from "zod";

// Tous les montants sont en centimes. Les taux sont en points de base (1 % = 100).
export const argent = z.number().int().min(0).max(100_000_000);
const taux = z.number().int().min(0).max(10_000);
export const hypothese = z
  .object({
    nom: z.string().trim().min(1).max(240),
    produit: z.string().max(80),
    prix: argent.min(1),
    portFacture: argent,
    tva: taux,
    remise: taux,
    achat: argent,
    port: argent,
    emballage: argent,
    autres: argent,
    /** Le temps passé sur une vente, en minutes, et ce que vaut son heure : le coût que l'on oublie toujours. */
    minutes: z.number().int().min(0).max(60_000).default(0),
    heure: argent.default(0),
    fraisFixes: argent,
    commission: taux,
    taxes: taux,
    publicite: argent,
    charges: argent,
    objectif: argent,
    ventes: z.number().int().min(1).max(1_000_000),
  })
  .strict();
export type Hypothese = z.infer<typeof hypothese>;
export const initial: Hypothese = {
  nom: "",
  produit: "",
  prix: 0,
  portFacture: 0,
  tva: 2000,
  remise: 0,
  achat: 0,
  port: 0,
  emballage: 0,
  autres: 0,
  minutes: 0,
  heure: 0,
  fraisFixes: 0,
  commission: 0,
  taxes: 0,
  publicite: 0,
  charges: 0,
  objectif: 0,
  ventes: 100,
};
const part = (base: number, bps: number) => Math.round((base * bps) / 10_000);
export function rentabilite(p: Hypothese) {
  const temps = Math.round((p.minutes * p.heure) / 60);
  const variable = p.achat + p.port + p.emballage + p.autres + temps + p.fraisFixes;
  function detail(ttc: number) {
    const ht = Math.round((ttc * 10_000) / (10_000 + p.tva));
    const commission = part(ttc, p.commission);
    const taxes = part(ht, p.taxes);
    const cout = variable + commission + taxes;
    return { ttc, ht, tva: ttc - ht, commission, taxes, cout, avantPub: ht - cout };
  }
  const plein = p.prix + p.portFacture;
  const vente = detail(plein - part(p.prix, p.remise));
  const marge = vente.avantPub - p.publicite;
  const besoin = Math.ceil((p.charges + p.objectif) / p.ventes);
  const volume = (montant: number) => (marge > 0 ? Math.ceil(montant / marge) : marge === 0 && montant === 0 ? 0 : null);

  // Les trois arrondis (HT, taxes, commission) peuvent faire perdre 1 centime
  // quand le TTC augmente. On cherche la dernière valeur insuffisante dans la
  // bande d'erreur de ±1,5 centime, en bornant au prix saisissable.
  const coef = (10_000 - p.taxes) / (10_000 + p.tva) - p.commission / 10_000;
  function plancher(cible: number) {
    if (coef < 0.0001) return null;
    const fixe = variable + p.publicite + cible;
    const plafond = p.portFacture + 100_000_000;
    const bas = Math.max(0, Math.floor((fixe - 2) / coef));
    if (bas > plafond) return null;
    const haut = Math.min(plafond, Math.ceil((fixe + 2) / coef));
    for (let n = haut; n >= bas; n--) {
      if (detail(n).avantPub < p.publicite + cible) return n === plafond ? null : Math.max(1, n + 1 - p.portFacture);
    }
    return Math.max(1, bas - p.portFacture);
  }
  const seuil = plancher(0),
    conseille = plancher(besoin);
  // Remise sûre au centième de point, port inchangé.
  const promotion =
    conseille !== null && conseille <= p.prix
      ? Math.min(9999, Math.floor(((p.prix - conseille) * 10_000 + 4999) / p.prix))
      : null;
  return {
    ...vente,
    temps,
    marge,
    tauxMarge: vente.ht ? marge / vente.ht : null,
    apresCharges: marge * p.ventes - p.charges,
    revient: vente.cout + p.publicite + Math.ceil(p.charges / p.ventes),
    cacMax: vente.avantPub,
    cacCible: vente.avantPub - besoin,
    pointMort: volume(p.charges),
    ventesCible: volume(p.charges + p.objectif),
    seuil,
    conseille,
    promotion,
  };
}
export function euros(cents: number, lang: string = "fr") {
  return new Intl.NumberFormat(lang === "en" ? "en-IE" : "fr-FR", { style: "currency", currency: "EUR" }).format(
    cents / 100,
  );
}
