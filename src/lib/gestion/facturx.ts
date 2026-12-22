/**
 * LA FACTURE ÉLECTRONIQUE, le fichier seulement (22 décembre 2026, règles, écart 8). À partir d'une facture ou d'un avoir
 * déjà émis, le Studio écrit les données au format CII, profil EN 16931 de Factur-X, et les joint au PDF. Rien n'est
 * transmis : la transmission légale passe par une plateforme agréée, que l'entreprise choisit elle-même.
 * Un renseignement absent n'est jamais deviné : il est omis ou, s'il est obligatoire, `manquePourFacturX` le dit.
 */
import { calcul, repartir, sansTva, somme, type DocumentCommercial } from "./modele";

export const NOM_FACTURX = "factur-x.xml";
export const PROFIL_FACTURX = "EN 16931";
const esc = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const prix = (c: number) => (c / 100).toFixed(2);
const le = (d: string) => `<udt:DateTimeString format="102">${d.replaceAll("-", "")}</udt:DateTimeString>`;
const UNITES: [RegExp, string][] = [
  [/^(h|heures?)$/, "HUR"],
  [/^(j|jours?|journées?)$/, "DAY"],
  [/^(min|minutes?)$/, "MIN"],
  [/^(m²|m2|mètres? carrés?)$/, "MTK"],
  [/^(m³|m3|mètres? cubes?)$/, "MTQ"],
  [/^(m|ml|mètres?( linéaires?)?)$/, "MTR"],
  [/^(km|kilomètres?)$/, "KMT"],
  [/^(kg|kilos?|kilogrammes?)$/, "KGM"],
  [/^(g|grammes?)$/, "GRM"],
  [/^(l|litres?)$/, "LTR"],
  [/^(forfaits?)$/, "LS"],
  [/^(mois)$/, "MON"],
];
export const codeUnite = (u: string) => UNITES.find(([r]) => r.test(u.trim().toLowerCase()))?.[1] ?? "C62";

/** L'adresse libre découpée : la ligne qui porte un code postal donne la ville, le reste la rue. */
export function adresse(texte: string, pays = "FR") {
  const parts = texte
    .split(/[\n,]/)
    .map((x) => x.trim())
    .filter(Boolean);
  const i = parts.findIndex((x) => /^\d{5}\s+\S/.test(x));
  const [, code, ville] = i < 0 ? [] : (/^(\d{5})\s+(.+)$/.exec(parts[i]) ?? []);
  const rue = parts.filter((_, k) => k !== i).filter((x) => !/^france$/i.test(x));
  return (
    "<ram:PostalTradeAddress>" +
    (code ? `<ram:PostcodeCode>${code}</ram:PostcodeCode>` : "") +
    (rue[0] ? `<ram:LineOne>${esc(rue[0])}</ram:LineOne>` : "") +
    (rue.length > 1 ? `<ram:LineTwo>${esc(rue.slice(1).join(", "))}</ram:LineTwo>` : "") +
    (ville ? `<ram:CityName>${esc(ville)}</ram:CityName>` : "") +
    `<ram:CountryID>${pays}</ram:CountryID></ram:PostalTradeAddress>`
  );
}
const paysDe = (tva: string) => /^([A-Z]{2})[A-Z0-9]/.exec(tva.replace(/\s/g, "").toUpperCase())?.[1].replace("EL", "GR") ?? "FR";
function partie(p: DocumentCommercial["entreprise"] | DocumentCommercial["client"], vendeur: boolean) {
  const siren = p.siret.slice(0, 9),
    tva = p.tva.replace(/[\s.]/g, "").toUpperCase(),
    pro = vendeur || ("pro" in p && p.pro);
  return (
    (p.siret.length === 14 && pro ? `<ram:GlobalID schemeID="0009">${p.siret}</ram:GlobalID>` : "") +
    `<ram:Name>${esc(p.nom)}</ram:Name>` +
    (siren && pro
      ? `<ram:SpecifiedLegalOrganization><ram:ID schemeID="0002">${siren}</ram:ID></ram:SpecifiedLegalOrganization>`
      : "") +
    (vendeur && (p.telephone || p.email)
      ? "<ram:DefinedTradeContact>" +
        `<ram:PersonName>${esc(p.nom)}</ram:PersonName>` +
        (p.telephone
          ? `<ram:TelephoneUniversalCommunication><ram:CompleteNumber>${esc(p.telephone)}</ram:CompleteNumber></ram:TelephoneUniversalCommunication>`
          : "") +
        (p.email
          ? `<ram:EmailURIUniversalCommunication><ram:URIID>${esc(p.email)}</ram:URIID></ram:EmailURIUniversalCommunication>`
          : "") +
        "</ram:DefinedTradeContact>"
      : "") +
    adresse(p.adresse, vendeur ? "FR" : paysDe(tva)) +
    (siren && pro
      ? `<ram:URIUniversalCommunication><ram:URIID schemeID="0225">${siren}</ram:URIID></ram:URIUniversalCommunication>`
      : "") +
    (tva && pro
      ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${esc(tva)}</ram:ID></ram:SpecifiedTaxRegistration>`
      : vendeur && siren
        ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="FC">${siren}</ram:ID></ram:SpecifiedTaxRegistration>`
        : "")
  );
}
/** Ce qui empêche d'écrire un fichier juste ; vide : le fichier peut être fait. */
export function manquePourFacturX(d: DocumentCommercial): { fr: string; en: string }[] {
  const m: { fr: string; en: string }[] = [];
  if (!d.numero || d.type === "devis") m.push({ fr: "une facture ou un avoir émis", en: "an issued invoice or credit note" });
  if (!/^\d{9}/.test(d.entreprise.siret)) m.push({ fr: "votre SIREN", en: "your SIREN" });
  if (d.client.pro && !d.client.siret) m.push({ fr: "le SIREN du client", en: "the customer’s SIREN" });
  return m;
}
export function facturx(d: DocumentCommercial): Buffer | null {
  if (manquePourFacturX(d).length) return null;
  const e = d.entreprise,
    c = d.client,
    avoir = d.type === "avoir",
    net = repartir(d),
    total = somme(net),
    franchise = sansTva(d),
    raison = franchise
      ? "TVA non applicable, art. 293 B du CGI"
      : d.exemption || e.exemption || "Exonération de TVA",
    autoliquidation = !franchise && /autoliquid/i.test(d.exemption) && !!c.tva,
    categorie = (taux: number) => (taux ? "S" : autoliquidation ? "AE" : "E");
  const type = avoir ? "381" : d.nature === "acompte" ? "386" : "380";
  // Cadre de facturation français : biens, services ou les deux, facture sans particularité.
  const cadre = { biens: "B1", services: "S1", mixte: "M1" }[d.operation];
  const notes: [string, string?][] = [];
  const conditions = d.mentions?.conditions.split("\n") ?? [];
  const cherche = (r: RegExp) => conditions.find((x) => r.test(x));
  const recouvrement = cherche(/^Indemnité forfaitaire/),
    penalites = cherche(/^Pénalités de retard/),
    escompte = cherche(/^Escompte/);
  if (recouvrement) notes.push([recouvrement, "PMT"]);
  if (penalites) notes.push([penalites, "PMD"]);
  if (escompte) notes.push([escompte, "AAB"]);
  if (e.forme) notes.push([e.forme, "REG"]);
  const reste = conditions.filter((x) => ![recouvrement, penalites, escompte].includes(x)).join("\n");
  if (d.motif) notes.push(["Motif · " + d.motif]);
  if (reste) notes.push([reste]);
  const taxe = (taux: number) =>
    `<ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>${categorie(taux)}</ram:CategoryCode><ram:RateApplicablePercent>${prix(taux)}</ram:RateApplicablePercent></ram:ApplicableTradeTax>`;
  let rang = 0;
  const ligne = (libelle: string, quantite: string, unite: string, prixHT: number, taux: number, ht: number, remise = 0) =>
    `<ram:IncludedSupplyChainTradeLineItem><ram:AssociatedDocumentLineDocument><ram:LineID>${++rang}</ram:LineID></ram:AssociatedDocumentLineDocument><ram:SpecifiedTradeProduct><ram:Name>${esc(libelle)}</ram:Name></ram:SpecifiedTradeProduct><ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>${prix(prixHT)}</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement><ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="${codeUnite(unite)}">${quantite}</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery><ram:SpecifiedLineTradeSettlement>${taxe(taux)}${
      remise
        ? `<ram:SpecifiedTradeAllowanceCharge><ram:ChargeIndicator><udt:Indicator>false</udt:Indicator></ram:ChargeIndicator><ram:ActualAmount>${prix(remise)}</ram:ActualAmount><ram:ReasonCode>95</ram:ReasonCode><ram:Reason>Remise</ram:Reason></ram:SpecifiedTradeAllowanceCharge>`
        : ""
    }<ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>${prix(ht)}</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation></ram:SpecifiedLineTradeSettlement></ram:IncludedSupplyChainTradeLineItem>`;
  const lignes = calcul(d.lignes).details.map((l, i) =>
    ligne(l.libelle, (d.lignes[i].milli / 1000).toFixed(3), l.unite, l.prixHT, d.lignes[i].tva, l.totalHT, l.reduction),
  );
  // Les acomptes déjà facturés sont des lignes en moins : la TVA du fichier est exactement celle qui reste due.
  for (const a of d.acomptes ?? [])
    for (const r of a.repartition)
      if (r.ht) lignes.push(ligne("Acompte déduit, facture " + a.numero, "-1.000", "forfait", r.ht, r.taux, -r.ht));
  const reference = (numero: string, date?: string) =>
    `<ram:InvoiceReferencedDocument><ram:IssuerAssignedID>${esc(numero)}</ram:IssuerAssignedID>${date ? `<ram:FormattedIssueDateTime><qdt:DateTimeString format="102">${date.replaceAll("-", "")}</qdt:DateTimeString></ram:FormattedIssueDateTime>` : ""}</ram:InvoiceReferencedDocument>`;
  const texte = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100" xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100">
<rsm:ExchangedDocumentContext><ram:BusinessProcessSpecifiedDocumentContextParameter><ram:ID>${cadre}</ram:ID></ram:BusinessProcessSpecifiedDocumentContextParameter><ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:cen.eu:en16931:2017</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext>
<rsm:ExchangedDocument><ram:ID>${esc(d.numero)}</ram:ID><ram:TypeCode>${type}</ram:TypeCode><ram:IssueDateTime>${le(d.date)}</ram:IssueDateTime>${notes
    .map(
      ([x, code]) =>
        `<ram:IncludedNote><ram:Content>${esc(x)}</ram:Content>${code ? `<ram:SubjectCode>${code}</ram:SubjectCode>` : ""}</ram:IncludedNote>`,
    )
    .join("")}</rsm:ExchangedDocument>
<rsm:SupplyChainTradeTransaction>
${lignes.join("\n")}
<ram:ApplicableHeaderTradeAgreement><ram:SellerTradeParty>${partie(e, true)}</ram:SellerTradeParty><ram:BuyerTradeParty>${partie(c, false)}</ram:BuyerTradeParty>${
    d.commande
      ? `<ram:BuyerOrderReferencedDocument><ram:IssuerAssignedID>${esc(d.commande)}</ram:IssuerAssignedID></ram:BuyerOrderReferencedDocument>`
      : ""
  }</ram:ApplicableHeaderTradeAgreement>
<ram:ApplicableHeaderTradeDelivery>${
    d.livraison ? `<ram:ShipToTradeParty><ram:Name>${esc(c.nom)}</ram:Name>${adresse(d.livraison)}</ram:ShipToTradeParty>` : ""
  }${d.execution ? `<ram:ActualDeliverySupplyChainEvent><ram:OccurrenceDateTime>${le(d.execution)}</ram:OccurrenceDateTime></ram:ActualDeliverySupplyChainEvent>` : ""}</ram:ApplicableHeaderTradeDelivery>
<ram:ApplicableHeaderTradeSettlement><ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>${
    e.iban && !avoir
      ? `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>30</ram:TypeCode><ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${esc(e.iban.replace(/\s/g, "").toUpperCase())}</ram:IBANID></ram:PayeePartyCreditorFinancialAccount></ram:SpecifiedTradeSettlementPaymentMeans>`
      : ""
  }${net
    .map(
      (r) =>
        `<ram:ApplicableTradeTax><ram:CalculatedAmount>${prix(r.tva)}</ram:CalculatedAmount><ram:TypeCode>VAT</ram:TypeCode>${r.taux ? "" : `<ram:ExemptionReason>${esc(raison)}</ram:ExemptionReason>`}<ram:BasisAmount>${prix(r.ht)}</ram:BasisAmount><ram:CategoryCode>${categorie(r.taux)}</ram:CategoryCode>${
          r.taux ? "" : franchise ? "<ram:ExemptionReasonCode>VATEX-FR-FRANCHISE</ram:ExemptionReasonCode>" : autoliquidation ? "<ram:ExemptionReasonCode>VATEX-EU-AE</ram:ExemptionReasonCode>" : ""
        }${e.debits && !franchise ? "<ram:DueDateTypeCode>5</ram:DueDateTypeCode>" : ""}<ram:RateApplicablePercent>${prix(r.taux)}</ram:RateApplicablePercent></ram:ApplicableTradeTax>`,
    )
    .join("")}${
    avoir
      ? ""
      : `<ram:SpecifiedTradePaymentTerms>${e.conditions ? `<ram:Description>${esc(e.conditions)}</ram:Description>` : ""}<ram:DueDateDateTime>${le(d.echeance)}</ram:DueDateDateTime></ram:SpecifiedTradePaymentTerms>`
  }<ram:SpecifiedTradeSettlementHeaderMonetarySummation><ram:LineTotalAmount>${prix(total.ht)}</ram:LineTotalAmount><ram:TaxBasisTotalAmount>${prix(total.ht)}</ram:TaxBasisTotalAmount><ram:TaxTotalAmount currencyID="EUR">${prix(total.tva)}</ram:TaxTotalAmount><ram:GrandTotalAmount>${prix(total.ttc)}</ram:GrandTotalAmount><ram:DuePayableAmount>${prix(total.ttc)}</ram:DuePayableAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation>${
    avoir && d.source ? reference(d.source) : (d.acomptes ?? []).map((a) => reference(a.numero, a.date)).join("")
  }</ram:ApplicableHeaderTradeSettlement>
</rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>
`;
  return Buffer.from(texte, "utf8");
}
