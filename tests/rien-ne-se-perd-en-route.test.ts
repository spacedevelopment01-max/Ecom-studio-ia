/**
 * RIEN NE SE PERD EN ROUTE (23 décembre 2026). « Refais mes produits avec mes photos » refaisait toute la planche : la tâche lisait sa demande
 * avec un schéma strict, qui effaçait sans bruit la précision « seulement mes produits ». Ici, le code est relu, sans rien lancer :
 *  - tout ce qu'un écran envoie à une adresse du Studio y est lu ;
 *  - tout ce qui accompagne une tâche de fond est connu du schéma qui la lit.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";

const R = process.cwd(), rel = (f: string) => path.relative(R, f), arbre = new Map<string, ts.SourceFile>();
const lire = (f: string) => { let s = arbre.get(f); if (!s) arbre.set(f, s = ts.createSourceFile(f, fs.readFileSync(f, "utf8"), ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS)); return s; };
const fichiers = (d: string): string[] => fs.readdirSync(path.join(R, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? fichiers(path.join(d, f.name)) : /\.tsx?$/.test(f.name) ? [path.join(R, d, f.name)] : []));
const parcourir = (n: ts.Node, f: (x: ts.Node) => void) => { f(n); ts.forEachChild(n, (x) => parcourir(x, f)); };
const nom = (p: ts.ObjectLiteralElementLike, s: ts.SourceFile) => p.name?.getText(s).replace(/["']/g, "") ?? "";
/** Les précisions d'un objet écrit sur place, y compris celles ajoutées sous condition (`...(x ? { y } : {})`). */
const cles = (o: ts.ObjectLiteralExpression, s: ts.SourceFile): string[] => o.properties.flatMap((p) => {
  if (!ts.isSpreadAssignment(p)) return [nom(p, s)];
  const l: string[] = [], v = (n: ts.Node) => { if (ts.isObjectLiteralExpression(n)) l.push(...cles(n, s)); else if (!ts.isArrowFunction(n)) ts.forEachChild(n, v); }; v(p.expression); return l;
});
const objets = (n: ts.Node): ts.ObjectLiteralExpression[] => (ts.isObjectLiteralExpression(n) ? [n] : ts.isConditionalExpression(n) ? [...objets(n.whenTrue), ...objets(n.whenFalse)] : ts.isParenthesizedExpression(n) || ts.isAsExpression(n) ? objets(n.expression) : []);
const valeur = (o: ts.ObjectLiteralExpression, k: string, s: ts.SourceFile) => { const p = o.properties.find((x) => nom(x, s) === k); return p && ts.isPropertyAssignment(p) ? p.initializer : null; };
const importe = (de: string, spec: string) => { const b = spec.startsWith("@/") ? path.join(R, "src", spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(de), spec) : null; return b ? [b, `${b}.ts`, `${b}.tsx`, path.join(b, "index.ts")].find((x) => fs.existsSync(x) && fs.statSync(x).isFile()) ?? null : null; };

/** Ce qu'un fichier sait lire : les champs de ses schémas, ses lectures directes, et ceux des schémas qu'il importe. */
const memo = new Map<string, Set<string>>();
function lues(f: string, n = 0): Set<string> {
  if (memo.has(f)) return memo.get(f)!;
  const out = new Set<string>(), s = lire(f); memo.set(f, out);
  parcourir(s, (x) => {
    if (ts.isObjectLiteralExpression(x) && ts.isCallExpression(x.parent) && /(^|\.)(object|strictObject|looseObject|extend|safeExtend|merge)$/.test(x.parent.expression.getText(s))) for (const p of x.properties) if (p.name) out.add(nom(p, s));
    if (ts.isCallExpression(x) && /\.get(All)?$/.test(x.expression.getText(s)) && x.arguments[0] && ts.isStringLiteral(x.arguments[0])) out.add(x.arguments[0].text);
    if (ts.isPropertyAccessExpression(x)) out.add(x.name.text);
  });
  if (n < 2) for (const d of s.statements) if (ts.isImportDeclaration(d) && d.importClause?.namedBindings && ts.isNamedImports(d.importClause.namedBindings) && d.importClause.namedBindings.elements.some((e) => /Schema|Request|Req|Body|Input|Demande|Args|Patch|Payload|Forme|^action$/i.test(e.name.text))) { const g = importe(f, (d.moduleSpecifier as ts.StringLiteral).text); if (g) for (const k of lues(g, n + 1)) out.add(k); }
  return out;
}
/** Lues ailleurs que dans la route : l'angle d'une publicité par `withCommunicationRequest`, le numéro de version d'une fiche par `identite`, la page d'arrivée par la connexion. */
const LUES_AILLEURS: Record<string, string[]> = { "/campaigns": ["angleId", "campaignId"], "/gestion": ["version"], "/auth/": ["next"] };

it("tout ce qu'un écran envoie est lu par le Studio", () => {
  const routes = fichiers("src/app/api").filter((f) => f.endsWith("route.ts")).map((f) => ({ f, seg: path.relative(path.join(R, "src/app"), path.dirname(f)).split("/") })), perdues: string[] = [];
  let envois = 0;
  for (const f of [...fichiers("src/components"), ...fichiers("src/app").filter((x) => !x.includes("/api/"))]) {
    const s = lire(f);
    parcourir(s, (x) => {
      const o = ts.isCallExpression(x) && /^(api|fetch|post|patch)$/.test(x.expression.getText(s)) ? x.arguments[1] : null; if (!o || !ts.isObjectLiteralExpression(o)) return;
      const adresse = (x as ts.CallExpression).arguments[0].getText(s).replace(/^[`"']|[`"']$/g, "").replace(/\$\{[^}]*\}/g, "¤").split("?")[0]; let corps = valeur(o, "body", s);
      if (!adresse.startsWith("/api/") || !corps) return;
      if (ts.isCallExpression(corps) && /JSON\.stringify/.test(corps.expression.getText(s))) corps = corps.arguments[0];
      const envoyes = objets(corps); if (!envoyes.length) return;
      const seg = adresse.split("/").filter(Boolean), pareil = (q: string[]) => q.filter((k, i) => k === seg[i]).length;
      const r = routes.filter((q) => q.seg.length === seg.length && q.seg.every((k, i) => k === seg[i] || k.startsWith("[") || seg[i].includes("¤"))).sort((a, b) => pareil(b.seg) - pareil(a.seg))[0];
      const lieu = `${rel(f)}:${s.getLineAndCharacterOfPosition(x.getStart(s)).line + 1}`; envois++;
      if (!r) return void perdues.push(`${lieu} : aucune adresse ${adresse}`);
      const connues = lues(r.f), ailleurs = Object.entries(LUES_AILLEURS).flatMap(([k, l]) => (adresse.includes(k) ? l : []));
      for (const k of new Set(envoyes.flatMap((q) => cles(q, s)))) if (!connues.has(k) && !ailleurs.includes(k)) perdues.push(`${lieu} → ${rel(r.f)} : ${k}`);
    });
  }
  expect(envois).toBeGreaterThan(180);
  expect(perdues).toEqual([]);
});

it("tout ce qui accompagne une tâche de SINA est connu du schéma qui la lit", () => {
  // Le schéma que chaque tâche applique à sa demande (un schéma strict efface sans bruit ce qu'il ne connaît pas).
  const LECTEURS: Record<string, string> = { SINA_BRAND_JOB: "brand-chain.ts", LOGO_GRAPHISTES_JOB: "logo-graphistes-tache.ts", SINA_ANGLES_JOB: "angles-chain.ts", SINA_ANGLES_V2_JOB: "angles-v2/chaine.ts", SINA_IMAGE_JOB: "cerveau/images-demandees.ts" };
  // Relu par le devis d'une reprise, jamais par la tâche (`relanceMarqueQuote`).
  const POUR_LE_DEVIS = new Set(["enVrai"]), inconnues: string[] = [], vus = new Set<string>();
  const schema = (f: string) => { const s = lire(path.join(R, "src/lib/syna-agent", f)), l = new Set<string>(); parcourir(s, (x) => { if (ts.isVariableDeclaration(x) && x.name.getText(s) === "Payload" && x.initializer && ts.isCallExpression(x.initializer)) for (const o of x.initializer.arguments) if (ts.isObjectLiteralExpression(o)) cles(o, s).forEach((k) => l.add(k)); }); return l; };
  const connues = Object.fromEntries(Object.entries(LECTEURS).map(([k, f]) => [k, schema(f)]));
  for (const f of [...fichiers("src/lib"), ...fichiers("src/app")]) {
    const s = lire(f);
    parcourir(s, (x) => {
      const o = ts.isCallExpression(x) && /(^|\.)enqueue$/.test(x.expression.getText(s)) ? x.arguments[0] : null; if (!o || !ts.isObjectLiteralExpression(o)) return;
      const type = valeur(o, "type", s)?.getText(s) ?? "", demande = valeur(o, "payload", s); if (!connues[type] || !demande || !ts.isObjectLiteralExpression(demande)) return;
      vus.add(type);
      for (const k of cles(demande, s)) if (!connues[type].has(k) && !POUR_LE_DEVIS.has(k)) inconnues.push(`${rel(f)}:${s.getLineAndCharacterOfPosition(x.getStart(s)).line + 1} → ${type} : ${k}`);
    });
  }
  expect([...vus].sort()).toEqual(Object.keys(LECTEURS).sort());
  expect(inconnues).toEqual([]);
});
