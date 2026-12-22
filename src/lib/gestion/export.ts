import { createHash } from "node:crypto";
import { repartir, somme, suivi, type DocumentCommercial, type Gestion } from "./modele";
import type { Ecriture } from "./registre";
import { contenu } from "./contenu";

const esc = (x: unknown) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const print = "document.getElementById('print').addEventListener('click',()=>window.print())";
const hash = createHash("sha256").update(print).digest("base64");
/** L'aperçu à l'écran, imprimable. Le vrai fichier PDF est fait par `fichier.ts`, avec le même contenu. */
export function imprimer(d: DocumentCommercial, lienPdf = "") {
  const c = contenu(d);
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(c.titre)}</title>
  <style>
  @page{size:A4;margin:16mm} *{box-sizing:border-box}body{margin:0 auto;padding:30px 22px;max-width:920px;color:#182032;font:14px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
  header,.bloc,.sum{display:flex;justify-content:space-between;align-items:baseline;gap:14px}h1{font-size:26px;margin:12px 0} header{border-bottom:3px solid #26473e}nav{display:flex;gap:10px;flex-wrap:wrap}button,nav a{border:none;background:#144637;color:white;border-radius:22px;padding:12px 20px;cursor:pointer;font:inherit;text-decoration:none}nav a+button{background:#edf4f1;color:#144637}
  .bloc>div{flex:1;min-width:0}p{white-space:pre-line;margin:8px 0 16px} section{margin:18px 0}b{color:#144637} table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:right;padding:10px 6px;border-bottom:1px solid #cdd7de}th:first-child,td:first-child{width:36%;text-align:left}th{background:#edf4f1}tr,.accord,.sums{break-inside:avoid}
  .sums{max-width:420px;margin-left:auto} .sum{padding:5px 0}.sum span{white-space:nowrap}.total{font-weight:bold;font-size:18px;border-top:2px solid #26473e}footer{margin-top:24px;border-top:1px solid #cdd7de;font-size:12px}.accord{min-height:90px}.formulaire{break-before:page;border-top:1px solid #cdd7de;padding-top:16px;font-size:12px}
  @media screen and (max-width:620px){.bloc,header{display:block}.detail{overflow-x:auto}table{min-width:520px}body{padding:16px}}@media print{body{padding:0;font-size:10pt}nav{display:none}table{font-size:9pt}footer{font-size:9pt}}
  </style></head><body><nav>${lienPdf ? `<a href="${esc(lienPdf)}">Télécharger le PDF</a>` : ""}<button id="print">Imprimer</button></nav>
  <header><h1>${esc(c.titre)}</h1><span>${esc(c.date)}</span></header>
  ${c.brouillon ? "<h2>Document de travail · ne pas transmettre</h2>" : ""}
  <section class="bloc"><div><b>Émetteur</b><p>${esc(c.emetteur)}</p></div><div><b>Client</b><p>${esc(c.destinataire)}</p></div></section>
  <p>${esc(c.operation)}</p>
  ${c.delai ? "<p><b>" + esc(c.delai) + "</b></p>" : ""}
  <section class="detail"><table><thead><tr>${c.colonnes.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>
  ${c.lignes.map((l) => `<tr>${l.map((x) => `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></section>
  <section class="sums">${c.sommes.map((s) => `<div class="sum${s.fort ? " total" : ""}">${esc(s.nom)}<span>${esc(s.valeur)}</span></div>`).join("")}</section>
  ${c.accord ? `<p class="${c.signe ? "" : "accord"}"><b>${esc(c.accord)}</b></p>` : ""}
  <footer><p>${esc(c.conditions)}</p></footer>
  ${c.formulaire ? `<section class="formulaire"><p>${esc(c.formulaire)}</p></section>` : ""}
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
const OPERATIONS = { reglement: "Règlement", remboursement: "Remboursement", correction: "Correction", reprise: "Reprise" };
export const csv = (lignes: string[][]) => "\ufeff" + lignes.map((l) => l.join(";")).join("\r\n");
/** Une ligne par facture, par avoir et par taux de TVA : ce que demande un comptable. */
export function lignesJournal(documents: Gestion["documents"], auj: string, annee = "") {
  const lignes = [
    "Numéro;Date;Type;Référence;Client;SIREN ou SIRET client;Objet;Taux de TVA;HT EUR;TVA EUR;TTC EUR;TTC du document EUR;Échéance;Réglé EUR;Solde EUR;État".split(";"),
  ];
  const ordre = documents
    .map((f) => f.valeur)
    .filter((d) => d.numero && d.type !== "devis" && d.date.startsWith(annee))
    .sort((a, b) => a.date.localeCompare(b.date) || a.numero.localeCompare(b.numero));
  for (const d of ordre) {
    const s = suivi(d, auj),
      sens = d.type === "avoir" ? -1 : 1;
    // Les montants du document ne se répètent pas : ils sont sur sa première ligne, pour que les colonnes s'additionnent.
    repartir(d).forEach((r, i) =>
      lignes.push([
        champ(d.numero),
        d.date,
        d.type === "avoir" ? "avoir" : d.nature === "acompte" ? "facture d'acompte" : "facture",
        champ(d.source ?? ""),
        champ(d.client.nom),
        d.client.siret,
        champ(d.objet),
        prix(r.taux),
        prix(r.ht * sens),
        prix(r.tva * sens),
        prix((r.ht + r.tva) * sens),
        i ? "" : prix(somme(repartir(d)).ttc * sens),
        d.type === "avoir" ? "" : d.echeance,
        i || d.type === "avoir" ? "" : prix(s.regle),
        i || d.type === "avoir" ? "" : prix(s.reste - s.aRendre),
        i ? "" : ETATS[s.statut],
      ]),
    );
  }
  return lignes;
}
const ETATS: Record<string, string> = {
  avoir: "avoir",
  attente: "à régler",
  partiel: "réglée en partie",
  retard: "en retard",
  paye: "payée",
  credite: "annulée par avoir",
  rembourser: "à rembourser",
};
export function lignesRegistre(ecritures: Ecriture[]) {
  return [
    "Rang;Noté le;Opération;Facture;Date;Montant EUR;Moyen;Référence ou motif;Empreinte d'avant;Empreinte".split(";"),
    ...ecritures.map((e) => [
      String(e.rang),
      new Date(e.le).toISOString(),
      OPERATIONS[e.operation],
      champ(e.numero),
      e.jour,
      prix(e.montant),
      e.mode,
      champ(e.reference),
      e.precedent,
      e.empreinte,
    ]),
  ];
}
export const fichierCsv = (nom: string, lignes: string[][]) =>
  new Response(csv(lignes), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="' + nom + '.csv"',
    },
  });
export const journal = (g: Pick<Gestion, "documents" | "jour">) =>
  fichierCsv("journal-" + g.jour, lignesJournal(g.documents, g.jour));
