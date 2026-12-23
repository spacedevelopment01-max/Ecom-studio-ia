import { L } from "../i18n-server";
import { HttpError } from "../auth";
import { mentionsManquantes, type Devis } from "../suivi/devis";
import { calcul, lignesAcompte, repartir, sansPrix, sansTva, somme, type DocumentCommercial, type Mentions } from "./modele";
import { euros } from "./marges";

/** Relever tout ce qui manque d'un coup, au lieu de s'arrêter au premier manque (`manquePourEmettre`). */
let releve: string[] | null = null;
export function verifier(ok: unknown, fr: string, en: string): asserts ok {
  if (ok) return;
  if (releve) releve.push(L(fr, en));
  else throw new HttpError(400, L(fr, en));
}
export const MENTION_FRANCHISE =
  "TVA non applicable, art. 293 B du CGI (art. L. 233-3 du CIBS à partir du 1er janvier 2027)";
const METIERS_TRAVAUX = ["batiment", "depannage"];
export const tauxReduit = (d: Pick<DocumentCommercial, "travail" | "lignes">) =>
  METIERS_TRAVAUX.includes(d.travail.metier) && d.lignes.some((l) => l.tva === 1000 || l.tva === 550);

/** Les textes officiels de certification du client (BOI-LETTRE-000280, 9 septembre 2026), mot pour mot. */
function certification(d: DocumentCommercial) {
  if (d.type === "avoir" || !tauxReduit(d)) return "";
  const energie = d.lignes.some((l) => l.tva === 550);
  const fin =
    "de concourir à la production d’un immeuble neuf au sens du 2° du 2 du I de l’article 257 du CGI, ni d’entraîner une augmentation de la surface de plancher des locaux existants supérieure à 10 %" +
    (energie ? " et qu’ils ont la nature de travaux de rénovation énergétique" : "") +
    ".";
  return d.type === "devis"
    ? "Je soussigné(e) " +
        d.client.nom +
        " certifie, que les travaux réalisés concernent des locaux à usage d’habitation achevés depuis plus de deux ans et qu’ils n’auront pas pour effet, sur une période de deux ans au plus, " +
        fin
    : "Par le règlement de la présente facture, le client certifie, en qualité de preneur de la prestation, que les travaux réalisés concernent des locaux à usage d’habitation achevés depuis plus de deux ans, qu’ils n’ont pas eu pour effet, sur une période de deux ans au plus, " +
        fin;
}
/** Le particulier qui signe à distance ou chez lui peut renoncer pendant 14 jours. */
export const peutRenoncer = (d: Pick<DocumentCommercial, "client" | "lieuAccord">) =>
  !d.client.pro && (d.lieuAccord === "distance" || d.lieuAccord === "domicile");
function renoncer(d: DocumentCommercial) {
  if (d.type !== "devis" || d.client.pro) return "";
  if (d.lieuAccord === "urgence")
    return "Réparation urgente demandée par le client à son domicile : le droit de renoncer pendant 14 jours ne s’applique pas aux travaux strictement nécessaires à l’urgence.";
  if (!peutRenoncer(d)) return "";
  return (
    "Vous avez 14 jours à compter de la " +
    (d.operation === "services" ? "signature" : "livraison") +
    " pour renoncer à ce contrat, sans donner de raison, en écrivant à " +
    (d.entreprise.email || d.entreprise.adresse.replace(/\n/g, ", ")) +
    ". Si vous demandez que le travail commence avant, vous paierez ce qui aura été fait. Ce droit ne s’applique pas aux réparations urgentes que vous avez demandées chez vous." +
    (d.lieuAccord === "domicile" ? " Aucun paiement ne peut vous être demandé avant 7 jours." : "")
  );
}
/** Le formulaire type de rétractation (annexe de l'article R. 221-1 du code de la consommation). */
function formulaire(d: DocumentCommercial) {
  if (d.type !== "devis" || !peutRenoncer(d)) return "";
  const e = d.entreprise;
  return [
    "FORMULAIRE DE RÉTRACTATION",
    "(Veuillez compléter et renvoyer le présent formulaire uniquement si vous souhaitez vous rétracter du contrat.)",
    "À l’attention de " + [e.nom, e.adresse.replace(/\n/g, ", "), e.email].filter(Boolean).join(", ") + " :",
    "Je/nous (*) vous notifie/notifions (*) par la présente ma/notre (*) rétractation du contrat (*) portant sur la vente du bien (*)/pour la prestation de services (*) ci-dessous :",
    "Devis · " + d.objet,
    "Commandé le (*)/reçu le (*) : ____________________",
    "Nom du (des) consommateur(s) : ____________________",
    "Adresse du (des) consommateur(s) : ____________________",
    "Signature du (des) consommateur(s) (uniquement en cas de notification du présent formulaire sur papier) : ____________________",
    "Date : ____________________",
    "(*) Rayez la mention inutile.",
  ].join("\n");
}
const SAP = {
  "": "",
  prestataire: "mode prestataire",
  mandataire: "mode mandataire",
  "mise-a-disposition": "mise à disposition de personnel",
};
export const assurance = (d: DocumentCommercial) => ({
  assureur: d.travail.assureur || (d.entreprise.assurance === "oui" ? d.entreprise.assureur : ""),
  coordonnees: d.travail.coordonnees || (d.entreprise.assurance === "oui" ? d.entreprise.assureurContact : ""),
  couverture: d.travail.couverture || (d.entreprise.assurance === "oui" ? d.entreprise.assureurZone : ""),
});
/** Le montant de l'acompte demandé par un devis : exactement celui que portera sa facture. */
export const montantAcompte = (d: DocumentCommercial) => (d.acompte ? calcul(lignesAcompte(d, d.acompte)).ttc : 0);

/** Les mentions d'un document. Émis : celles enregistrées ce jour-là, telles quelles ; brouillon : celles du moment. */
export function mentions(d: DocumentCommercial): Mentions {
  if (d.numero && d.mentions) return d.mentions;
  const e = d.entreprise,
    c = d.client,
    t = d.travail,
    a = assurance(d);
  const chantier = t.metier === "batiment" || t.metier === "jardinage";
  const devis = d.type === "devis",
    avoir = d.type === "avoir";
  const adresse = (x: typeof e | typeof c) =>
    [
      x.nom,
      x.adresse,
      x.siret && (x.siret.length === 14 ? "SIRET " : "SIREN ") + x.siret,
      x.tva && "N° de TVA " + x.tva,
      x.email,
      x.telephone,
    ]
      .filter(Boolean)
      .join("\n");
  const texte = formulaire(d);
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
      d.source && (avoir ? "Facture concernée · " : "Devis · ") + d.source,
      d.motif && "Motif · " + d.motif,
    ]
      .filter(Boolean)
      .join("\n"),
    conditions: [
      devis &&
        (d.gratuit ? "Devis gratuit." : "Devis payant · " + euros(d.prixDevis) + " TTC.") +
          " Bon pour accord, date et signature du client.",
      devis &&
        d.acompte > 0 &&
        "Acompte à la commande : " + euros(montantAcompte(d)) + ". L’acompte engage les deux parties.",
      d.nature === "acompte" && "Facture d’acompte : ce montant sera déduit de la facture finale.",
      !avoir && e.conditions,
      !avoir && e.iban && "Virement · IBAN " + e.iban,
      !avoir && "Escompte · " + e.escompte,
      !avoir && c.pro && "Pénalités de retard · " + e.penalites.replace(/^Pénalités de retard\s*[:·]\s*/i, ""),
      !avoir && c.pro && "Indemnité forfaitaire pour frais de recouvrement en cas de retard de paiement · 40 €.",
      d.lignes.some((l) => l.tva === 0) && (d.exemption || (sansTva(d) ? MENTION_FRANCHISE : e.exemption)),
      e.debits && !sansTva(d) && "Option pour le paiement de la taxe d’après les débits.",
      !avoir && (chantier || t.metier === "depannage")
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
      !avoir &&
        chantier &&
        "Déchets · " + t.quantite + " · Tri · " + t.tri + " · Collecte · " + t.collecte + " · Coût " + euros(t.cout ?? 0),
      !avoir &&
        a.assureur &&
        "Assurance professionnelle · " + [a.assureur, a.coordonnees, a.couverture].filter(Boolean).join(" · "),
      !avoir &&
        t.metier === "services-personne" &&
        "Services à la personne · déclaration ou agrément n° " + e.sapNumero + " · " + SAP[e.sapMode],
      certification(d),
      renoncer(d),
      devis && !c.pro && e.mediateur && "Médiateur de la consommation : " + e.mediateur,
      d.notes,
    ]
      .filter(Boolean)
      .join("\n"),
    ...(texte ? { formulaire: texte } : {}),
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
      libelle:
        l.libelle +
        (d.lignes[i].offert && l.prixHT === 0 ? " (offert)" : "") +
        (l.reduction ? " (remise " + d.lignes[i].remise / 100 + " %)" : "") +
        (sansTva(d) ? "" : " · TVA " + l.tva + " %"),
    })),
    ...(sansTva(d) ? { sansTva: true } : {}),
    validiteJours: (Date.parse(d.echeance) - Date.parse(d.date)) / 86400000,
    gratuit: d.gratuit !== false,
    prixDuDevis: d.gratuit === false ? d.prixDevis : null,
    tauxHoraireTTC: t.tauxHoraireTTC,
    decompteTemps: t.decompteTemps,
    deplacement: t.deplacement,
    piecesRemplacees: true,
    dechets: { quantite: t.quantite, tri: t.tri, collecte: t.collecte, cout: t.cout },
    assurance: assurance(d),
    expiration: d.echeance,
    annexe: ["Devis " + d.numero + " · valable jusqu’au " + frDate(d.echeance), ...Object.values(m)].join("\n\n"),
  };
}
export function controler(d: DocumentCommercial) {
  const e = d.entreprise,
    c = d.client,
    t = d.travail,
    avoir = d.type === "avoir";
  // Seulement ce qui manque vraiment : la liste entière faisait chercher des informations déjà données.
  const vides = ([[e.nom, "son nom", "its name"], [e.adresse, "son adresse", "its address"], [e.siret, "son numéro SIREN ou SIRET", "its business ID"], [e.forme, "sa forme", "its legal form"], [e.conditions, "vos conditions de paiement", "your payment terms"], [e.escompte, "l’escompte", "the early payment discount"]] as const).filter(([v]) => !v);
  verifier(
    !vides.length,
    "Complétez l’entreprise : " + vides.map((v) => v[1]).join(", ") + ".",
    "Complete your business details: " + vides.map((v) => v[2]).join(", ") + ".",
  );
  verifier(
    e.factureTva !== null && e.factureTva !== undefined,
    "Répondez d’abord à la question « Facturez-vous la TVA à vos clients ? » dans l’onglet Entreprise.",
    "First answer “Do you charge VAT to your customers?” in the Business details tab.",
  );
  verifier(
    c.adresse && (!c.pro || c.siret),
    "Renseignez l’adresse et, pour une entreprise, le SIREN ou SIRET du client.",
    "Enter the customer address and business ID if applicable.",
  );
  verifier(
    avoir || !c.pro || e.penalites,
    "Précisez les pénalités de retard entre professionnels.",
    "Specify B2B late payment penalties.",
  );
  if (sansTva(d))
    verifier(
      !d.lignes.some((l) => l.tva > 0),
      "Vous ne facturez pas la TVA : toutes les lignes doivent être à 0 %. Modifiez le brouillon, le taux se corrige tout seul.",
      "You don’t charge VAT: every line must be at 0%. Edit the draft and the rate is corrected for you.",
    );
  else {
    verifier(
      e.factureTva === null || e.factureTva === undefined || e.tva || !d.lignes.some((l) => l.tva > 0),
      "Renseignez le numéro de TVA de l’entreprise. Si vous n’en facturez pas, répondez « non » à la question sur la TVA.",
      "Enter the business VAT number. If you don’t charge VAT, answer “no” to the VAT question.",
    );
    verifier(
      e.exemption || d.exemption || !d.lignes.some((l) => l.tva === 0),
      "Précisez la mention d’exonération de TVA pour les lignes à 0 %.",
      "Enter the VAT exemption statement for the 0% lines.",
    );
  }
  // Une ligne sans prix est nommée, jamais émise à 0 € en silence. Un devis accepté avant cette règle se facture tel qu'il a été signé.
  const sans = d.source ? [] : d.lignes.filter(sansPrix).map((l) => "« " + l.libelle + " »");
  verifier(
    !sans.length,
    sans.length > 1 ? "Donnez le prix de ces lignes : " + sans.join(", ") + ". Si l’une est offerte, cochez « Offert »." : "Donnez le prix de " + sans[0] + ". Si c’est offert, cochez « Offert » sur cette ligne.",
    "Give a price for " + sans.join(", ") + ". If it’s free, tick “Free of charge” on that line.",
  );
  verifier(sans.length || somme(repartir(d)).ttc > 0, "Le total doit être positif.", "The total must be positive.");
  if (!avoir && ["jardinage", "depannage"].includes(t.metier))
    verifier(
      e.assurance || t.assureur,
      "Indiquez dans l’onglet Entreprise si vous avez une assurance professionnelle obligatoire, comme la décennale.",
      "State in the Business details tab whether you hold compulsory professional insurance.",
    );
  if (!avoir && (e.assurance === "oui" || t.assureur)) {
    const a = assurance(d);
    verifier(
      a.assureur && a.coordonnees && a.couverture,
      "Complétez votre assurance professionnelle : assureur, coordonnées et zone couverte.",
      "Complete your professional insurance: insurer, contact and area covered.",
    );
  }
  if (!avoir && t.metier === "services-personne")
    verifier(
      e.sapNumero && e.sapMode,
      "Indiquez votre numéro de déclaration ou d’agrément de services à la personne et votre mode d’intervention, dans l’onglet Entreprise.",
      "Enter your personal services declaration or approval number and mode in the Business details tab.",
    );
  if (d.type === "devis") {
    verifier(
      d.echeance > d.date,
      "Le devis doit rester valable après aujourd’hui.",
      "Quote validity must extend beyond today.",
    );
    verifier(
      d.gratuit !== false || d.prixDevis > 0,
      "Indiquez le prix du devis payant.",
      "Enter the price of the paid quote.",
    );
  } else {
    verifier(
      d.nature === "acompte" || avoir || (d.execution && d.execution <= d.date),
      "Vérifiez la date de livraison ou d’exécution, au plus tard aujourd’hui. Pour être payé avant, faites un devis puis une facture d’acompte.",
      "Delivery or completion date must be today or earlier. To be paid beforehand, use a quote and a deposit invoice.",
    );
    verifier(d.echeance >= d.date, "L’échéance précède la date d’émission.", "The due date precedes the issue date.");
  }
  const doc = devis(d);
  if (d.type !== "devis") doc.validiteJours = 1;
  const erreurs = mentionsManquantes(doc, avoir ? "autre" : t.metier);
  if (erreurs.length) throw new HttpError(400, L("Il manque : ", "Missing: ") + erreurs.join(" · "));
}
/** Tout ce qui empêche encore d'émettre ce brouillon, en clair (vide : il peut partir). Rien n'est modifié. */
export function manquePourEmettre(d: DocumentCommercial): string[] {
  const vus: string[] = (releve = []);
  try {
    controler(d);
  } catch (e) {
    vus.push((e as Error).message);
  } finally {
    releve = null;
  }
  return [...new Set(vus)];
}
