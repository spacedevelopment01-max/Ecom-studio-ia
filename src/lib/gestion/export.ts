import { createHash } from "node:crypto";
import { calcul, suivi, type DocumentCommercial, type Gestion } from "./modele";
import { euros } from "./marges";
import { frDate, mentions } from "./mentions";

const esc = (x: unknown) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const print = "document.getElementById('print').addEventListener('click',()=>window.print())";
const hash = createHash("sha256").update(print).digest("base64");
export function imprimer(d: DocumentCommercial) {
  const m = mentions(d),
    t = calcul(d.lignes),
    devis = d.type === "devis",
    avoir = d.type === "avoir";
  const titre =
    (d.numero ? "" : "Brouillon · ") + { devis: "Devis", facture: "Facture", avoir: "Avoir" }[d.type] + " " + d.numero;
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(titre)}</title>
  <style>
  @page{size:A4;margin:16mm} *{box-sizing:border-box}body{margin:0 auto;padding:30px 22px;max-width:920px;color:#182032;font:14px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
  header,.bloc,.sum{display:flex;justify-content:space-between;align-items:baseline;gap:14px}h1{font-size:26px;margin:12px 0} header{border-bottom:3px solid #26473e}button{border:none;background:#144637;color:white;border-radius:22px;padding:12px 20px;cursor:pointer}
  .bloc>div{flex:1;min-width:0}p{white-space:pre-line;margin:8px 0 16px} section{margin:18px 0}b{color:#144637} table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:right;padding:10px 6px;border-bottom:1px solid #cdd7de}th:first-child,td:first-child{width:32%;text-align:left}th{background:#edf4f1}tr,footer,.sums{break-inside:avoid}
  .sums{max-width:360px;margin-left:auto} .sum{padding:5px 0}.total{font-weight:bold;font-size:18px;border-top:2px solid #26473e}footer{margin-top:24px;border-top:1px solid #cdd7de;font-size:12px}
  @media screen and (max-width:620px){.bloc,header{display:block}.detail{overflow-x:auto}body{padding:16px}}@media print{body{padding:0;font-size:10pt}button,nav{display:none}table{font-size:9pt}footer{font-size:9pt}}
  </style></head><body><nav><button id="print">Imprimer / Enregistrer en PDF</button></nav>
  <header><h1>${esc(titre)}</h1><span>${d.numero ? "Émis le " : "Préparé le "}${esc(frDate(d.date))}</span></header>
  ${d.numero ? "" : "<h2>Document de travail · ne pas transmettre</h2>"}
  <section class="bloc"><div><b>Émetteur</b><p>${esc(m.emetteur)}</p></div><div><b>Client</b><p>${esc(m.destinataire)}</p></div></section>
  <p>${esc(m.operation)}</p>
  ${avoir ? "" : "<p><b>" + (devis ? "Valable jusqu’au " : "Paiement au plus tard le ") + esc(frDate(d.echeance)) + "</b></p>"}
  <section class="detail"><table><thead><tr><th>Désignation</th><th>Qté</th><th>PU HT</th><th>Remise</th><th>TVA</th><th>Net HT</th></tr></thead><tbody>
  ${t.details.map((l, i) => `<tr><td>${esc(l.libelle)}</td><td>${l.quantite.toLocaleString("fr-FR")} ${esc(l.unite)}</td><td>${euros(l.prixHT)}</td><td>${l.reduction ? d.lignes[i].remise / 100 + " % · " + euros(l.reduction) : "—"}</td><td>${l.tva} %</td><td>${euros(l.totalHT)}</td></tr>`).join("")}</tbody></table></section>
  <section class="sums"><div class="sum">Total HT<span>${euros(t.ht)}</span></div>
  ${t.tva.map((v) => `<div class="sum">TVA ${v.taux} % sur ${euros(t.details.filter((l) => l.tva === v.taux).reduce((s, l) => s + l.totalHT, 0))}<span>${euros(v.montant)}</span></div>`).join("")}
  <div class="sum total">${avoir ? "Total TTC à déduire" : "Total TTC"}<span>${euros(t.ttc)}</span></div></section>
  <footer><p>${esc(m.conditions)}</p>${devis ? "<p>" + (d.signataire ? "Accord électronique simple de " + esc(d.signataire) + " le " + esc(frDate(d.decideLe!)) : "Signature du client ____________________") + "</p>" : ""}</footer>
  <script>${print}</script></body></html>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'none'; script-src 'sha256-" +
        hash +
        "'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    },
  });
}
const champ = (s: string) =>
  '"' + ((/^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" : "") + s).replaceAll('"', '""').replace(/[\r\n]/g, " ") + '"';
const prix = (c: number) => (c / 100).toFixed(2).replace(".", ",");
export function journal(g: Gestion) {
  const lignes = [
    [
      "Numéro",
      "Date",
      "Type",
      "Référence",
      "Client",
      "Objet",
      "HT EUR",
      "TVA EUR",
      "TTC EUR",
      "Échéance",
      "Réglé EUR",
      "Solde EUR",
      "État",
    ].join(";"),
  ];
  for (const { valeur: d } of g.documents) {
    if (!d.numero || d.type === "devis") continue;
    const t = calcul(d.lignes),
      s = suivi(d, g.jour),
      sens = d.type === "avoir" ? -1 : 1;
    lignes.push(
      [
        champ(d.numero),
        d.date,
        d.type,
        champ(d.source ?? ""),
        champ(d.client.nom),
        champ(d.objet),
        prix(t.ht * sens),
        prix((t.ttc - t.ht) * sens),
        prix(t.ttc * sens),
        d.type === "avoir" ? "" : d.echeance,
        prix(s.regle),
        prix(s.reste),
        s.statut,
      ].join(";"),
    );
  }
  return new Response("\ufeff" + lignes.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="journal-' + g.jour + '.csv"',
    },
  });
}
