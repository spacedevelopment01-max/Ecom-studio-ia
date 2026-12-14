import { L } from "../i18n-server";
import { HttpError } from "../auth";
import { mentionsManquantes, type Devis } from "../suivi/devis";
import { calcul, type DocumentCommercial } from "./modele";
import { euros } from "./marges";

export function verifier(ok: unknown, fr: string, en: string): asserts ok {
  if (!ok) throw new HttpError(400, L(fr, en));
}
export function mentions(d: DocumentCommercial) {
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
export function frDate(s: string) {
  return s.split("-").reverse().join("/");
}
export function devis(d: DocumentCommercial): Devis {
  const t = d.travail;
  const m = mentions(d);
  return {
    date: d.date,
    entreprise: { nom: d.entreprise.nom, adresse: d.entreprise.adresse, siret: d.entreprise.siret },
    client: { nom: d.client.nom, adresse: d.client.adresse },
    lieu: d.livraison || d.client.adresse,
    nature: d.objet,
    lignes: calcul(d.lignes).details.map((l, i) => ({
      ...l,
      libelle: l.libelle + (l.reduction ? " (remise " + d.lignes[i].remise / 100 + " %)" : "") + " · TVA " + l.tva + " %",
    })),
    validiteJours: (Date.parse(d.echeance) - Date.parse(d.date)) / 86400000,
    gratuit: true,
    tauxHoraireTTC: t.tauxHoraireTTC,
    decompteTemps: t.decompteTemps,
    deplacement: t.deplacement,
    piecesRemplacees: true,
    dechets: { quantite: t.quantite, tri: t.tri, collecte: t.collecte, cout: t.cout },
    assurance: { assureur: t.assureur, coordonnees: t.coordonnees, couverture: t.couverture },
    expiration: d.echeance,
    annexe: ["Devis " + d.numero + " · valable jusqu’au " + frDate(d.echeance), ...Object.values(m)].join("\n\n"),
  };
}
export function controler(d: DocumentCommercial) {
  const e = d.entreprise,
    c = d.client;
  verifier(
    e.nom && e.adresse && e.siret && e.forme && e.conditions && e.escompte,
    "Complète l’entreprise, son adresse, son identifiant, sa forme, les conditions de paiement et l’escompte.",
    "Complete your business name, address, ID, legal details, payment terms and early payment discount.",
  );
  verifier(
    c.adresse && (!c.pro || c.siret),
    "Renseigne l’adresse et, pour une entreprise, le SIREN ou SIRET client.",
    "Enter the customer address and business ID if applicable.",
  );
  verifier(
    !c.pro || e.penalites,
    "Précise les pénalités de retard entre professionnels.",
    "Specify B2B late payment penalties.",
  );
  verifier(
    e.tva || !d.lignes.some((l) => l.tva > 0),
    "Renseigne le numéro de TVA de l’entreprise.",
    "Enter the business VAT number.",
  );
  verifier(
    e.exemption || !d.lignes.some((l) => l.tva === 0),
    "Précise la mention d’exonération de TVA.",
    "Enter the VAT exemption statement.",
  );
  verifier(calcul(d.lignes).ttc > 0, "Le total doit être positif.", "The total must be positive.");
  if (d.type === "devis")
    verifier(
      d.echeance > d.date,
      "Le devis doit rester valable après aujourd’hui.",
      "Quote validity must extend beyond today.",
    );
  else {
    verifier(
      d.execution && d.execution <= d.date,
      "Vérifie la date de livraison ou d’exécution, au plus tard aujourd’hui.",
      "Delivery or completion date must be today or earlier.",
    );
    verifier(d.echeance >= d.date, "L’échéance précède la date d’émission.", "The due date precedes the issue date.");
  }
  const doc = devis(d);
  if (d.type !== "devis") doc.validiteJours = 1;
  const erreurs = mentionsManquantes(doc, d.travail.metier);
  if (erreurs.length) throw new HttpError(400, erreurs.join(" · "));
}
