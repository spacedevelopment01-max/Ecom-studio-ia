/**
 * LES ACCENTS ET LES BORDS DE MOT (23 décembre 2026). En JavaScript, « \b » ne connaît que les lettres sans accent : /\bà la carte\b/ ou
 * /^(où|quand)\b/ ne reconnaissent jamais « à la carte » ni « Où… ». Trouvé devant une phrase interne montrée au client, que le filtre ne
 * voyait pas ; quinze règles du Studio avaient la même faute : « Où trouver… » n'était pas une question, « lundi à vendredi » n'ouvrait
 * l'agenda que deux jours, « Êtes-vous endetté ? » passait dans une publicité. Plus aucune règle ne pose « \b » contre une lettre accentuée.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { parseOpeningHours } from "@/lib/theme-v2/hours";
import { isQuestion, qmark } from "@/lib/social-v2/copy";

const ACCENT = "àâäéèêëîïôöùûüçœæÀÂÄÉÈÊËÎÏÔÖÙÛÜÇŒ", ACC = new RegExp(`[${ACCENT}]`);

/** Le groupe entre parenthèses qui s'ouvre là, en entier. */
function groupe(src: string, i: number): string | null {
  if (src[i] !== "(") return null;
  let n = 0, classe = false;
  for (let k = i; k < src.length; k++) {
    const c = src[k];
    if (c === "\\") { k++; continue; }
    if (classe) { if (c === "]") classe = false; continue; }
    if (c === "[") classe = true; else if (c === "(") n++; else if (c === ")" && --n === 0) return src.slice(i, k + 1);
  }
  return null;
}
/** Les choix d'un groupe (« a|b|c »), sans entrer dans ceux du dedans. */
function choix(src: string): string[] {
  const out: string[] = []; let n = 0, cur = "", classe = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "\\") { cur += c + (src[++i] ?? ""); continue; }
    if (classe) { if (c === "]") classe = false; cur += c; continue; }
    if (c === "[") classe = true; else if (c === "(") n++; else if (c === ")") n--;
    if (c === "|" && n === 0) { out.push(cur); cur = ""; } else cur += c;
  }
  return [...out, cur];
}
const dedans = (g: string) => g.replace(/^\((?:\?:|\?<\w+>)?/, "").replace(/\)$/, "");
const debuts = (s: string): string[] => { const g = groupe(s, 0); return g ? choix(dedans(g)).flatMap(debuts) : [s]; };
const commenceParUnAccent = (s: string): boolean => debuts(s).some((d) => ACC.test(d[0] ?? "") || (d[0] === "[" && d[1] !== "^" && ACC.test(d.slice(0, d.indexOf("]"))) && !/a-z|\\w|\\p/i.test(d.slice(0, d.indexOf("]")))));
function finitParUnAccent(s: string): boolean {
  if (ACC.test(s.at(-1) ?? "") || new RegExp(`[${ACCENT}]\\?$`).test(s)) return true;
  if (!s.endsWith(")")) return false;
  for (let i = 0; i < s.length; i++) { const g = groupe(s, i); if (g && i + g.length === s.length) return choix(dedans(g)).some(finitParUnAccent); }
  return false;
}
/** Une règle dont « \b » touche une lettre accentuée, devant ou derrière. */
export function bordAveugle(regle: string): boolean {
  for (let i = regle.indexOf("\\b"); i >= 0; i = regle.indexOf("\\b", i + 2)) {
    if (regle[i - 1] === "\\") continue;
    if (commenceParUnAccent(regle.slice(i + 2)) || finitParUnAccent(regle.slice(0, i))) return true;
  }
  return false;
}

describe("les accents et les bords de mot", () => {
  it("le contrôle lui-même voit la faute, et seulement elle", () => {
    for (const r of ["\\bà la carte\\b", "^(comment|où|quand)\\b", "\\b(vous êtes|êtes-vous)\\s", "\\b(?:a|b|ôter)\\s+", "\\bétoiles?\\b", "posé?\\b"]) expect(bordAveugle(r), r).toBe(true);
    for (const r of ["\\b(prix|tarif)\\b", "\\bgaranti[es]?\\b", "(?<!\\p{L})à la carte(?!\\p{L})", "\\bjournées?\\b", "\\bmédaill[ée]e?s?", "[^é]\\bvoir"]) expect(bordAveugle(r), r).toBe(false);
  });

  it("aucune règle du Studio ne pose « \\b » contre une lettre accentuée", () => {
    const fautes: string[] = []; let lues = 0;
    const marche = (d: string) => {
      for (const f of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, f.name);
        if (f.isDirectory()) { if (f.name !== "node_modules") marche(p); continue; }
        if (!/\.(ts|tsx|mts)$/.test(f.name)) continue;
        const texte = fs.readFileSync(p, "utf8");
        // Seuls les fichiers où une même ligne porte « \b » et un accent sont relus en détail.
        if (!texte.split("\n").some((l) => l.includes("\\b") && ACC.test(l))) continue;
        const sf = ts.createSourceFile(p, texte, ts.ScriptTarget.Latest, true, p.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
        const voir = (n: ts.Node) => {
          if (n.kind === ts.SyntaxKind.RegularExpressionLiteral) {
            const lit = n.getText(sf); lues++;
            if (bordAveugle(lit.slice(1, lit.lastIndexOf("/")))) fautes.push(`${p}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1} ${lit.slice(0, 120)}`);
          }
          ts.forEachChild(n, voir);
        };
        voir(sf);
      }
    };
    marche("src"); marche("worker");
    expect(lues).toBeGreaterThan(300);
    expect(fautes).toEqual([]);
  }, 60_000);

  it("ses horaires, écrits comme il parle : « lundi à vendredi » ouvre cinq jours, « fermé le lundi » n'ouvre pas le lundi", () => {
    expect(parseOpeningHours("lundi à vendredi 9h à 18h")).toMatchObject({ days: [1, 2, 3, 4, 5], open: "09:00", close: "18:00" });
    expect(parseOpeningHours("Lundi à samedi de 8h30 à 12h et de 14h à 19h")).toMatchObject({ days: [1, 2, 3, 4, 5, 6], open: "08:30", close: "19:00", breakStart: "12:00", breakEnd: "14:00" });
    expect(parseOpeningHours("du mardi au samedi 9h30 - 19h, fermé le lundi")?.days).toEqual([2, 3, 4, 5, 6]);
    expect(parseOpeningHours("Du lundi au samedi de 9h à 18h, sauf le mercredi")?.days).toEqual([1, 2, 4, 5, 6]);
    expect(parseOpeningHours("Tous les jours de 9h à 20h, fermé dimanche et lundi")?.days).toEqual([2, 3, 4, 5, 6]);
    expect(parseOpeningHours("mardi et jeudi 10h-17h")?.days).toEqual([2, 4]);
    // Ce qui n'est pas dit ne se devine pas.
    expect(parseOpeningHours("Fermé le lundi, 9h-18h")).toBeNull();
    expect(parseOpeningHours("Du lundi au vendredi de 9h à 18h, le samedi de 9h à 12h")).toBeNull();
  });

  it("une question qui commence par « Où » ou « Qu'est-ce » est une question", () => {
    expect(qmark("Où trouver un bon fleuriste")).toBe("Où trouver un bon fleuriste ?");
    for (const q of ["Où intervenez-vous", "Qu'est-ce qu'un enduit à la chaux", "À quoi sert un détartrage", "Taille : où mesurer", "Quand tailler ses rosiers"]) expect(isQuestion(q), q).toBe(true);
    for (const x of ["Oubli de clé", "Création de jardin", "Fleuriste artisan"]) expect(isQuestion(x), x).toBe(false);
  });
});
