import { chiffres } from "./store";
import { bilan, jour } from "./modele";
import { euros, rentabilite } from "./marges";

/** Uniquement des demandes explicites, sur des données enregistrées. Aucun contact dans la réponse. */
export function reponseGestion(pid: string, text: string) {
  const soldes =
    /^(combien (me reste-t-il|il me reste|me reste) à encaisser|quelles sont mes factures en retard|how much is outstanding)$/.test(
      text,
    );
  const marge =
    /^(quelle est ma marge|quelle est ma rentabilité|quel est mon budget pub(licitaire)? (max|maximum|maximal)|quel est mon prix conseillé|combien de ventes pour atteindre mon objectif|what is my (margin|maximum ad budget|recommended price))$/.test(
      text,
    );
  if (!marge && !soldes) return null;
  const en = /^(what|how) /.test(text);
  const eur = (n: number) => euros(n, en ? "en" : "fr");
  const { documents, simulations } = chiffres(pid);
  if (soldes) {
    const b = bilan(documents, jour());
    return en
      ? "Outstanding across " +
          b.ouverts +
          " invoice(s) · " +
          eur(b.reste) +
          ", including " +
          eur(b.retard) +
          " overdue. Based on recorded payments."
      : "D’après les règlements enregistrés, il te reste " +
          eur(b.reste) +
          " à encaisser sur " +
          b.ouverts +
          " facture(s), dont " +
          eur(b.retard) +
          " en retard.";
  }
  const p = simulations[0]?.valeur;
  if (!p)
    return en
      ? "Save a simulation under Business → Margins first."
      : "Enregistre une simulation dans Gestion → Marges pour que je puisse te répondre.";
  const r = rentabilite(p);
  const nom = p.nom.replace(/[\n\r<>[\]*_\x60]/g, " ").slice(0, 100);
  if (en)
    return (
      "Last saved simulation “" +
      nom +
      "” · " +
      eur(r.marge) +
      " per sale after ads, before fixed costs. " +
      (r.cacMax < 0 ? "Loss even with no ads." : "Ad limit before fixed costs · " + eur(r.cacMax) + ". ") +
      (r.conseille === null
        ? "No price within range."
        : "Target price incl. VAT after discounts, excluding shipping · " + eur(r.conseille) + ". ") +
      (r.ventesCible === null ? "No profitable volume." : "Monthly sales to reach your goal · " + r.ventesCible + ".")
    );
  return (
    "Dernière simulation enregistrée « " +
    nom +
    " » à " +
    eur(r.ttc) +
    " TTC, port compris. Il te reste " +
    eur(r.marge) +
    " par vente après publicité, avant charges fixes. " +
    (r.cacMax < 0
      ? "La vente est déficitaire même sans publicité. "
      : "Plafond publicitaire avant charges fixes de " + eur(r.cacMax) + " par vente. ") +
    (r.cacCible >= 0
      ? "Pour tenir ton objectif, limite la pub à " + eur(r.cacCible) + " par vente. "
      : "Ton objectif n’est pas atteint à ce volume, même sans publicité. ") +
    (r.conseille === null
      ? "Aucun prix conseillé dans cette plage. "
      : "Prix conseillé après remise, hors port, avec la publicité saisie pour " +
        p.ventes +
        " ventes par mois, " +
        eur(r.conseille) +
        " TTC. ") +
    (r.ventesCible === null
      ? "Le volume seul ne suffit pas."
      : "Au tarif simulé, il te faut " + r.ventesCible + " ventes par mois pour atteindre ton objectif.")
  );
}
