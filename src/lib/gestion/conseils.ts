/** Ce que l'entreprise doit savoir sur un document, dit au bon moment. Rien ici ne bloque : les blocages sont dans `controler`. */
import { decalage, sansTva, type DocumentCommercial } from "./modele";

export type Conseil = { cle: string; fr: string; en: string };
const TRAVAUX = ["batiment", "jardinage", "depannage"];
export function conseils(d: DocumentCommercial): Conseil[] {
  const c: Conseil[] = [],
    dire = (cle: string, fr: string, en: string) => c.push({ cle, fr, en });
  const devis = d.type === "devis",
    facture = d.type === "facture",
    travaux = TRAVAUX.includes(d.travail.metier);
  if (facture && d.client.pro && d.echeance > decalage(d.date, 60))
    dire(
      "delai",
      "Entre entreprises, le paiement ne peut pas être fixé à plus de 60 jours après la date de la facture.",
      "Between businesses, payment can’t be set later than 60 days after the invoice date.",
    );
  if (devis && !d.client.pro && !d.entreprise.mediateur)
    dire(
      "mediateur",
      "Votre médiateur de la consommation n’est pas renseigné : pour un particulier, ses coordonnées sont obligatoires. Ajoutez-les dans l’onglet Entreprise.",
      "Your consumer mediator is missing: for a private customer, the details are compulsory. Add them in the Business details tab.",
    );
  if (devis && travaux && (d.entreprise.assurance === "oui" || d.travail.assureur))
    dire(
      "attestation",
      "Pensez à joindre votre attestation d’assurance au devis.",
      "Remember to attach your insurance certificate to the quote.",
    );
  if (
    !sansTva(d) &&
    ["batiment", "depannage"].includes(d.travail.metier) &&
    d.lignes.some((l) => l.tva === 1000 || l.tva === 550) &&
    d.type !== "avoir"
  )
    dire(
      "certification",
      "Taux réduit : le texte par lequel votre client certifie que son logement a plus de deux ans est ajouté tout seul. Gardez le devis ou la facture signés.",
      "Reduced rate: the statement by which your customer certifies the home is over two years old is added for you. Keep the signed document.",
    );
  if (devis && !d.client.pro && d.lieuAccord === "domicile")
    dire(
      "sept-jours",
      "Devis signé chez le client : aucun paiement n’est permis avant 7 jours, sauf réparation urgente.",
      "Quote signed at the customer’s home: no payment is allowed for 7 days, except urgent repairs.",
    );
  if (d.type !== "devis" && d.client.pro)
    dire(
      "electronique",
      "Ce PDF contient déjà les données au format légal, mais l’envoyer par e-mail n’en fait pas une facture électronique au sens de la loi : à partir du 1er septembre 2027, elle devra partir par votre plateforme agréée. Le Studio ne transmet rien.",
      "This PDF already holds the data in the legal format, but emailing it doesn’t make it an electronic invoice under the law: from 1 September 2027 it must go through your approved platform. The Studio transmits nothing.",
    );
  return c;
}
