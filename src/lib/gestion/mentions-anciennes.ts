/**
 * LE TEXTE DES MENTIONS TEL QU'IL ÉTAIT AVANT LE 22 DÉCEMBRE 2026, gardé sans un mot de changé. Il ne sert qu'une fois :
 * à figer les documents déjà émis avant que leurs mentions soient enregistrées avec eux (règles, écart 1). Ne jamais
 * corriger ce fichier : une facture émise ne change plus.
 */
import { euros } from "./marges";
import type { DocumentCommercial, Mentions } from "./modele";

const frDate = (s: string) => s.split("-").reverse().join("/");
export function mentionsAnciennes(d: DocumentCommercial): Mentions {
  const e = d.entreprise,
    c = d.client,
    t = d.travail;
  const chantier = t.metier === "batiment" || t.metier === "jardinage";
  const devis = d.type === "devis";
  const adresse = (x: typeof e | typeof c) =>
    [
      x.nom,
      x.adresse,
      x.siret && (x.siret.length === 14 ? "SIRET " : "SIREN ") + x.siret,
      x.tva && "TVA " + x.tva,
      x.email,
      x.telephone,
    ]
      .filter(Boolean)
      .join("\n");
  return {
    emetteur: [adresse(e), e.forme].filter(Boolean).join("\n"),
    destinataire: [adresse(c), c.facturation && "Facturation · " + c.facturation].filter(Boolean).join("\n"),
    operation: [
      d.objet,
      {
        biens: "Livraison de biens",
        services: "Prestation de services",
        mixte: "Livraison de biens et prestation de services",
      }[d.operation],
      d.commande && "Bon de commande n° " + d.commande,
      d.livraison && "Lieu de livraison / intervention · " + d.livraison,
      d.execution && "Livraison / exécution · " + frDate(d.execution),
      d.source && "Référence · " + d.source,
      d.motif,
    ]
      .filter(Boolean)
      .join("\n"),
    conditions: [
      devis && "Devis gratuit. Bon pour accord, date et signature du client.",
      e.conditions,
      "Escompte · " + e.escompte,
      c.pro && "Pénalités de retard · " + e.penalites,
      c.pro && "Indemnité forfaitaire pour frais de recouvrement en cas de retard de paiement · 40 €.",
      d.lignes.some((l) => l.tva === 0) && e.exemption,
      e.debits && "Option pour le paiement de la taxe d’après les débits.",
      chantier || t.metier === "depannage"
        ? [
            "Taux horaire TTC " +
              euros(t.tauxHoraireTTC ?? 0) +
              " · " +
              t.decompteTemps +
              " · Déplacement TTC " +
              euros(t.deplacement ?? 0),
            "Vous pouvez garder les pièces remplacées.",
          ].join("\n")
        : "",
      chantier &&
        "Déchets · " + t.quantite + " · Tri · " + t.tri + " · Collecte · " + t.collecte + " · Coût " + euros(t.cout ?? 0),
      t.metier === "batiment" && "Assurance · " + [t.assureur, t.coordonnees, t.couverture].join(" · "),
      d.notes,
    ]
      .filter(Boolean)
      .join("\n"),
  };
}
