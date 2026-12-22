/**
 * LIRE UN TABLEUR (.xlsx), SANS SERVICE NI BIBLIOTHÈQUE EN PLUS (22 décembre 2026). Un commerçant garde ses produits, ses clients
 * et ses prix dans un tableur : SINA refusait ce fichier et lui demandait un « texte ». Un .xlsx est une archive de pages
 * structurées : on y lit les feuilles visibles, les mots partagés et les valeurs calculées (jamais une formule, jamais une
 * macro). Chaque feuille devient un tableau « ; », que lisent aussi les listes du catalogue (`products/liste.ts`).
 */
import { strFromU8, unzipSync } from "fflate";

const MAX_LIGNES = 5000, MAX_COLONNES = 60, MAX_PIECE = 40_000_000;
const net = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_m, d) => String.fromCodePoint(Number(d))).replace(/&amp;/g, "&");
const mots = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => net(m[1])).join("");
const attribut = (a: string, nom: string) => new RegExp(`(?:^|\\s)${nom}="([^"]*)"`).exec(a)?.[1];
/** « B » → 1, « AA » → 26. */
const colonne = (ref: string | undefined, defaut: number) => { const l = /^[A-Z]+/.exec(ref ?? "")?.[0]; return l ? [...l].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1 : defaut; };
const cellule = (v: string) => (/[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export type Feuille = { nom: string; csv: string; lignes: number };

export function lireXlsx(data: Uint8Array): Feuille[] {
  const f = unzipSync(data, { filter: (x) => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(x.name) && x.originalSize < MAX_PIECE });
  const lire = (n: string) => (f[n] ? strFromU8(f[n]) : "");
  const partages = [...lire("xl/sharedStrings.xml").matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>|<si\s*\/>/g)].map((m) => mots((m[1] ?? "").replace(/<rPh[\s\S]*?<\/rPh>/g, "")));
  const liens = new Map([...lire("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\s([^>]*)\/?>/g)].map((m) => [attribut(m[1], "Id") ?? "", (attribut(m[1], "Target") ?? "").replace(/^\/?(?:xl\/)?/, "")]));
  const out: Feuille[] = [];
  for (const m of lire("xl/workbook.xml").matchAll(/<sheet\s([^>]*)\/?>/g)) {
    if (/hidden/i.test(attribut(m[1], "state") ?? "")) continue;
    const xml = lire(`xl/${liens.get(attribut(m[1], "r:id") ?? "") ?? ""}`), lignes: string[] = [];
    for (const r of xml.matchAll(/<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g)) {
      if (lignes.length >= MAX_LIGNES) break;
      const cases: string[] = [];
      let k = 0;
      for (const c of r[1].matchAll(/<c((?:\s[^>]*?)?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const i = colonne(attribut(c[1], "r"), k), t = attribut(c[1], "t"), dedans = c[2] ?? "", v = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(dedans)?.[1];
        k = i + 1;
        if (i >= MAX_COLONNES) continue;
        const nombre = v !== undefined && (!t || t === "n") ? Number(v) : NaN;
        cases[i] = t === "s" ? partages[Number(v)] ?? "" : t === "inlineStr" ? mots(dedans) : t === "e" ? "" : t === "b" ? (v === "1" ? "oui" : "non") : Number.isFinite(nombre) ? String(Math.round(nombre * 1e6) / 1e6) : net(v ?? "");
      }
      if (cases.some((x) => x?.trim())) lignes.push(Array.from(cases, (x) => cellule((x ?? "").trim())).join(";"));
    }
    if (lignes.length) out.push({ nom: net(attribut(m[1], "name") ?? "Feuille"), csv: lignes.join("\n"), lignes: lignes.length });
  }
  return out;
}
