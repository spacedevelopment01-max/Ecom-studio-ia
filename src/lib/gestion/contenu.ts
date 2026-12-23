/** Ce qu'un document montre, une seule fois : l'aperçu à l'écran et le PDF disent exactement la même chose. */
import { calcul, repartir, sansPrix, sansTva, somme, suivi, jour, type DocumentCommercial } from "./modele";
import { frDate, mentions } from "./mentions";
import { euros } from "./marges";
import { quantiteDite } from "./dire";

export type Contenu = ReturnType<typeof contenu>;
const pct = (bps: number) => String(bps / 100).replace(".", ",") + " %";
export function contenu(d: DocumentCommercial) {
  const m = mentions(d),
    nette = sansTva(d),
    t = calcul(d.lignes),
    brut = repartir(d, false),
    net = repartir(d),
    total = somme(brut),
    reste = somme(net),
    avoir = d.type === "avoir",
    devis = d.type === "devis";
  const nom = devis ? "Devis" : avoir ? "Avoir" : d.nature === "acompte" ? "Facture d’acompte" : "Facture";
  const remises = d.lignes.some((l) => l.remise > 0);
  const colonnes = ["Désignation", "Qté", nette ? "Prix unitaire" : "Prix unitaire HT"];
  if (remises) colonnes.push("Remise");
  if (!nette) colonnes.push("TVA");
  colonnes.push(nette ? "Montant" : "Montant HT");
  const lignes = t.details.map((l, i) => {
    // Sur un brouillon, un prix qui manque se voit ; un cadeau est écrit « Offert », jamais « 0,00 € ».
    const manque = !d.numero && sansPrix(d.lignes[i]), offert = l.prixHT === 0 && !!d.lignes[i].offert;
    const x = [l.libelle, quantiteDite(l.quantite, l.unite), manque ? "À compléter" : offert ? "Offert" : euros(l.prixHT)];
    if (remises) x.push(l.reduction ? pct(d.lignes[i].remise) + " · −" + euros(l.reduction) : "—");
    if (!nette) x.push(pct(d.lignes[i].tva));
    x.push(manque ? "—" : euros(l.totalHT));
    return x;
  });
  const sommes: { nom: string; valeur: string; fort?: boolean }[] = [];
  const parTaux = (r: typeof brut) => {
    if (nette) return;
    sommes.push({ nom: "Total HT", valeur: euros(somme(r).ht) });
    for (const v of r) sommes.push({ nom: "TVA " + pct(v.taux) + " sur " + euros(v.ht), valeur: euros(v.tva) });
  };
  if (d.acomptes?.length) {
    parTaux(brut);
    sommes.push({ nom: nette ? "Total" : "Total TTC", valeur: euros(total.ttc) });
    for (const a of d.acomptes) {
      const s = somme(a.repartition);
      sommes.push({
        nom:
          "Acompte déjà facturé, " +
          a.numero +
          " du " +
          frDate(a.date) +
          (nette ? "" : " (HT " + euros(s.ht) + ", TVA " + euros(s.tva) + ")"),
        valeur: "−" + euros(s.ttc),
      });
    }
    if (!nette)
      for (const v of net)
        sommes.push({ nom: "Dont TVA " + pct(v.taux) + " sur " + euros(v.ht) + " restants", valeur: euros(v.tva) });
    sommes.push({ nom: "Net à payer", valeur: euros(reste.ttc), fort: true });
  } else {
    parTaux(brut);
    sommes.push({
      nom: avoir ? (nette ? "Total de l’avoir" : "Total TTC de l’avoir") : nette ? "Total à payer" : "Total TTC",
      valeur: euros(total.ttc),
      fort: true,
    });
  }
  const signe = devis && d.decision === "accepte";
  return {
    titre: (d.numero ? "" : "Brouillon · ") + (nom + " " + d.numero).trim(),
    nom,
    numero: d.numero,
    brouillon: !d.numero,
    date: (d.numero ? (d.type === "facture" ? "Émise le " : "Émis le ") : "Préparé le ") + frDate(d.date),
    delai: avoir ? "" : (devis ? "Valable jusqu’au " : "À payer au plus tard le ") + frDate(d.echeance),
    emetteur: m.emetteur,
    destinataire: m.destinataire,
    operation: m.operation,
    colonnes,
    lignes,
    sommes,
    conditions: m.conditions,
    formulaire: m.formulaire ?? "",
    accord: !devis
      ? ""
      : signe
        ? (d.signataire ? "Accord électronique simple de " + d.signataire : "Accord du client enregistré") +
          " le " +
          frDate(d.decideLe!)
        : "Bon pour accord, date et signature du client :",
    signe,
  };
}
/** L'état d'une facture, pour les phrases de relance. */
export const reste = (d: DocumentCommercial) => suivi(d, jour()).reste;
