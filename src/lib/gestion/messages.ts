/** Les messages prêts à envoyer au client de l'entreprise : elle les relit, les corrige et les envoie elle-même. */
import { decalage, repartir, somme, type DocumentCommercial } from "./modele";
import { euros } from "./marges";

const fr = (j: string) => j.split("-").reverse().join("/");
const signer = (d: DocumentCommercial) => "\n\n" + [d.entreprise.nom, d.entreprise.telephone].filter(Boolean).join("\n");
/** `lien` : la page où ce client lit et signe son devis. Avec elle, il répond en deux minutes ; sans elle, il renvoie le papier signé. */
export function messageEnvoi(d: DocumentCommercial, lien = "") {
  const total = euros(somme(repartir(d)).ttc);
  if (d.type === "devis")
    return {
      sujet: "Votre devis " + d.numero,
      texte:
        `Bonjour,\n\nVoici votre devis n° ${d.numero} pour « ${d.objet} », d’un montant de ${total}. Il est valable jusqu’au ${fr(d.echeance)}.\n\n${lien ? `Pour le lire et le signer en ligne :\n${lien}\n\nVous pouvez aussi le renvoyer daté et signé, avec la mention « bon pour accord ».` : "Pour l’accepter, renvoyez-le daté et signé, avec la mention « bon pour accord »."} Je reste à votre disposition pour toute question.` +
        signer(d),
    };
  return {
    sujet: (d.nature === "acompte" ? "Votre facture d’acompte " : "Votre facture ") + d.numero,
    texte:
      `Bonjour,\n\nVoici votre facture${d.nature === "acompte" ? " d’acompte" : ""} n° ${d.numero} pour « ${d.objet} », d’un montant de ${total}, à régler avant le ${fr(d.echeance)}.\n\nMerci de votre confiance.` +
      signer(d),
  };
}
export function messageRelance(d: DocumentCommercial, reste: number, auj: string, lien = "") {
  if (d.type === "devis")
    return {
      sujet: "Votre devis " + d.numero,
      texte:
        `Bonjour,\n\nJe reviens vers vous au sujet du devis n° ${d.numero} pour « ${d.objet} ». Il est valable jusqu’au ${fr(d.echeance)}.${lien ? `\n\nVous pouvez le lire et le signer ici :\n${lien}\n\n` : " "}Avez-vous des questions, ou souhaitez-vous changer quelque chose ?` +
        signer(d),
    };
  const deja = (d.relances ?? []).length,
    retard = d.echeance < auj;
  const debut =
    deja === 0
      ? `Sauf erreur de ma part, la facture n° ${d.numero} du ${fr(d.date)}${retard ? ", à régler avant le " + fr(d.echeance) + "," : ""} présente encore un solde de ${euros(reste)}. Il s’agit peut-être d’un simple oubli.\n\nPouvez-vous me dire quand le paiement partira ? S’il est déjà fait, ne tenez pas compte de ce message.`
      : `Malgré mon précédent message, la facture n° ${d.numero} du ${fr(d.date)} présente toujours un solde de ${euros(reste)}. Je vous remercie de le régler avant le ${fr(decalage(auj, 8))}.${
          d.client.pro ? "\n\nJe vous rappelle que tout retard entre professionnels ouvre droit à des pénalités et à une indemnité de 40 €, comme indiqué sur la facture." : ""
        }`;
  return { sujet: "Facture " + d.numero + (retard ? ", paiement en attente" : ""), texte: "Bonjour,\n\n" + debut + signer(d) };
}
