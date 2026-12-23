/**
 * UN BOUTON QUI SE COLORE DIT AUSSI SON ÉTAT (23 décembre 2026). Vu en appuyant sur chaque bouton : des pastilles (jours, thèmes, publications par jour)
 * changeaient de couleur sans que rien ne le dise à qui écoute son écran au lieu de le voir. Tout bouton dont l'aspect dépend d'un choix porte cet état.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

/** Ceux dont la couleur ne dit pas un choix : le jour d'aujourd'hui (sa date est dite), une création en route (son texte change). */
const PERMIS = [/social-calendrier\.tsx: .*setVue\("day"\)/, /custom-theme\.tsx: .*setOpen\(true\)/];
const fichiers = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? fichiers(p) : /\.tsx$/.test(f) ? [p] : []; });
/** La balise ouvrante entière, accolades équilibrées (`=>` ne la ferme pas). */
function balise(s: string, i: number) { let prof = 0, j = i; for (; j < s.length; j++) { const c = s[j]; if (c === "{") prof++; else if (c === "}") prof--; else if (c === ">" && !prof && s[j - 1] !== "=") break; } return s.slice(i, j + 1); }

it("jours, thèmes, onglets, modèles : chaque choix se lit autrement que par sa couleur", () => {
  const muets: string[] = [];
  for (const f of fichiers("src/components")) {
    const s = readFileSync(f, "utf8");
    for (const m of s.matchAll(/<button\b/g)) {
      const b = balise(s, m.index!).replace(/\s+/g, " "), k = b.indexOf("className={");
      if (k < 0 || /aria-(?:pressed|checked|selected|current|expanded)/.test(b)) continue;
      if (/\?\s*["`][^"`]*(?:border-ink|border-signal|bg-ink|bg-signal|text-signal|ring-)[^"`]*["`]\s*:/.test(b.slice(k))) muets.push(`${path.basename(f)}: ${b.slice(0, 200)}`);
    }
  }
  expect(muets.filter((x) => !PERMIS.some((p) => p.test(x)))).toEqual([]);
});
