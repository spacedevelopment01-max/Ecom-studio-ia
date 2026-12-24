/**
 * Les mentions obligatoires d'une annonce immobilière (22 décembre 2026, règle 15) : honoraires et qui les paie, montant
 * estimé des dépenses d'énergie, risques du terrain, copropriété. Pur : ni base, ni appel. Écrites une seule fois ici, à
 * partir des chiffres du client ; le site du thème et celui de SINA les reprennent.
 */
export type MentionsBien = {
  honoraires: { charge: "acquereur" | "vendeur" | null; prixHors: number | null };
  energie: { min: number | null; max: number | null; annee: number | null; nonSoumis: boolean };
  copropriete: { concerne: boolean | null; lots: number | null; charges: number | null; procedure: boolean | null; detail: string };
};
export const SANS_MENTIONS: MentionsBien = { honoraires: { charge: null, prixHors: null }, energie: { min: null, max: null, annee: null, nonSoumis: false }, copropriete: { concerne: null, lots: null, charges: null, procedure: null, detail: "" } };

type Fiche = { type: string; price: number | null; fees: string; dpe: string | null; ges: string | null; demo?: boolean; mentions: MentionsBien };
const eur = (n: number) => `${n.toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " ")} €`;
export const GEORISQUES = "Les informations sur les risques auxquels ce bien est exposé sont disponibles sur le site Géorisques : www.georisques.gouv.fr";
/** Un logement en étage ou à partager se trouve presque toujours en copropriété : la question est alors obligatoire. */
const EN_IMMEUBLE = new Set(["appartement", "loft"]);

export function pourcentageHonoraires(prix: number | null, hors: number | null): number | null {
  return prix != null && hors != null && hors > 0 && prix >= hors ? Math.round(((prix - hors) / hors) * 10_000) / 100 : null;
}
export function ligneHonoraires(transaction: "vente" | "location", d: Pick<Fiche, "price" | "fees" | "mentions">): string {
  const h = d.mentions.honoraires;
  if (transaction !== "vente" || !h.charge) return d.fees;
  if (h.charge === "vendeur") return "À la charge du vendeur";
  const pct = pourcentageHonoraires(d.price, h.prixHors);
  return pct == null ? d.fees : `À la charge de l'acquéreur : prix hors honoraires ${eur(h.prixHors!)}, soit ${String(pct).replace(".", ",")} % TTC`;
}

/** Les phrases à la suite de la description, seulement celles dont les chiffres sont donnés. Un bien d'exemple n'en porte pas. */
export function lignesMentions(transaction: "vente" | "location", d: Pick<Fiche, "type" | "demo" | "mentions">): string[] {
  if (d.demo) return [];
  const { energie: e, copropriete: c } = d.mentions, out: string[] = [];
  if (d.type !== "terrain" && !e.nonSoumis && e.min != null && e.max != null && e.annee != null) out.push(`Montant estimé des dépenses annuelles d'énergie pour un usage standard : de ${eur(e.min)} à ${eur(e.max)}. Prix de l'énergie de l'année ${e.annee}.`);
  if (transaction === "vente" && c.concerne) {
    if (c.lots != null) out.push(`Bien en copropriété de ${c.lots} lot${c.lots > 1 ? "s" : ""}.${c.charges != null ? ` Charges annuelles moyennes : ${eur(c.charges)}.` : ""}${c.procedure == null ? "" : c.procedure ? ` Procédure en cours contre le syndicat des copropriétaires${c.detail ? ` : ${c.detail.replace(/\.$/, "")}` : ""}.` : " Aucune procédure en cours contre le syndicat des copropriétaires."}`);
  }
  out.push(`${GEORISQUES}.`);
  return out;
}
export const descriptionAvecMentions = (transaction: "vente" | "location", d: Pick<Fiche, "type" | "demo" | "mentions"> & { description: string }) => [d.description, ...lignesMentions(transaction, d)].filter(Boolean).join("\n\n");

/** Ce qu'il manque pour une annonce en règle (vide : rien). Un bien d'exemple, annoncé comme tel, en est dispensé. */
export function mentionsManquantes(transaction: "vente" | "location", d: Fiche, /** La langue de l'écran. */ dire: (fr: string, en: string) => string = (fr) => fr): string[] {
  if (d.demo) return [];
  const { honoraires: h, energie: e, copropriete: c } = d.mentions, out: string[] = [];
  if (transaction === "vente") {
    if (!h.charge) out.push(dire("qui paie les honoraires", "who pays the agency fees"));
    else if (h.charge === "acquereur" && pourcentageHonoraires(d.price, h.prixHors) == null) out.push(dire("le prix hors honoraires", "the price without fees"));
  }
  if (d.type !== "terrain" && !e.nonSoumis) {
    if (!d.dpe || !d.ges) out.push(dire("les classes énergie et climat", "the energy and climate classes"));
    if (e.min == null || e.max == null || e.annee == null || e.max < e.min) out.push(dire("le montant estimé des dépenses d'énergie et l'année des prix", "the estimated energy cost and the year of the prices"));
  }
  if (transaction === "vente") {
    if (c.concerne == null && EN_IMMEUBLE.has(d.type)) out.push(dire("si le bien est en copropriété", "whether the property is in a co-ownership"));
    if (c.concerne) {
      if (c.lots == null) out.push(dire("le nombre de lots de la copropriété", "the number of lots in the co-ownership"));
      if (c.charges == null) out.push(dire("les charges annuelles moyennes", "the average yearly charges"));
      if (c.procedure == null) out.push(dire("si une procédure est en cours contre la copropriété", "whether a procedure is under way against the co-ownership"));
    }
  }
  return out;
}
