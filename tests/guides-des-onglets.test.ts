/**
 * Les guides des onglets (22 décembre 2026) disent vrai : chaque bouton cité existe mot pour mot à l'écran, en français et en anglais.
 * Les anciens décrivaient un Studio qui n'existait plus ; un libellé changé casse maintenant cet essai tant que son guide n'a pas suivi.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SPACES } from "@/lib/studio-nav";
import { TUTORIALS, TUTORIAL_IDS, tutorialFor, tutorialTab, type TutorialDef } from "@/lib/tutorials";

const fichiers = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? fichiers(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));
const paires = new Map<string, Set<string>>();
for (const f of [...fichiers("src/components"), "src/lib/studio-nav.ts"]) {
  const s = fs.readFileSync(f, "utf8"), noter = (fr: string, en: string) => paires.set(fr, (paires.get(fr) ?? new Set()).add(en));
  for (const m of s.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"/g)) noter(m[1], m[2]);
  for (const m of s.matchAll(/(?:\[|,)\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g)) noter(m[1], m[2]);
  for (const m of s.matchAll(/(?:label|fr): "((?:[^"\\]|\\.)*)", (?:labelEn|en): "((?:[^"\\]|\\.)*)"/g)) noter(m[1], m[2]);
}
const anglais = new Set([...paires.values()].flatMap((x) => [...x]));
/** Ce que le guide cite sans que ce soit un bouton du Studio : des mots écrits sur le site du client. */
const SUR_LE_SITE = new Set(["Ta photo ici", "Sur devis", "On quote"]);
const textes = (g: TutorialDef, l: "fr" | "en") => [g.summary[l], ...g.steps.map((x) => x[l]), ...(g.faq ?? []).flatMap((x) => [x.q[l], x.a[l]])];

describe("guides des onglets", () => {
  it("chaque onglet du menu a son guide, sauf le tableau de bord où SINA guide elle-même", () => {
    for (const s of SPACES) for (const business of ["products", "services"] as const) if (s.id !== "pilote") expect(tutorialFor(s.id, business), `${s.id} (${business})`).not.toBeNull();
    expect(tutorialFor("pilote", "products")).toBeNull();
    for (const id of TUTORIAL_IDS) expect(SPACES.some((s) => s.id === tutorialTab(id)), id).toBe(true);
  });

  it("chaque bouton cité existe mot pour mot à l'écran, en français et en anglais", () => {
    const absents: string[] = [];
    for (const id of TUTORIAL_IDS) {
      for (const x of textes(TUTORIALS[id], "fr")) for (const [, mot] of x.matchAll(/« ([^»]+) »/g)) if (!paires.has(mot) && !SUR_LE_SITE.has(mot)) absents.push(`${id} : « ${mot} »`);
      for (const x of textes(TUTORIALS[id], "en")) for (const [, mot] of x.matchAll(/"([^"]+)"/g)) if (!anglais.has(mot) && !SUR_LE_SITE.has(mot)) absents.push(`${id} : "${mot}"`);
    }
    expect(absents).toEqual([]);
  });

  it("courts, au vouvoiement, sans jargon ni ancien Studio", () => {
    for (const id of TUTORIAL_IDS) {
      const g = TUTORIALS[id], fr = textes(g, "fr").join(" ");
      expect(g.steps.length, id).toBeGreaterThanOrEqual(4); expect(g.steps.length, id).toBeLessThanOrEqual(7);
      for (const s of g.steps) expect(s.fr.length, `${id} : ${s.fr}`).toBeLessThanOrEqual(210);
      expect(fr, id).not.toMatch(/(?<!\p{L})(tu|ton|tes|toi)(?!\p{L})/iu);
      expect(fr, id).not.toMatch(/packshot|CapCut|SRT|\bUGC\b|moodboard|\bCTA\b|fournisseur|Trois pistes|Mise en scène|Jeu complet|Export pour le gestionnaire/i);
    }
  });
});

describe("SINA lit les mêmes guides", () => {
  it("elle donne le geste exact et le lien vers l'onglet, sans rien dépenser", async () => {
    const { getTool } = await import("@/lib/syna-agent/registry"), { account, emptySpend, project } = await import("./conversation209-fixtures");
    const u = await account(true), pid = project(u, "services"), avant = emptySpend(), outil = getTool("studio.guide")!;
    const lire = (onglet: string) => outil.run({ user: u, projectId: pid, conversationId: "c", runId: "r", natif: true, attachment: () => null } as never, outil.args.parse({ onglet })) as any;
    const site = await lire("boutique");
    expect(site).toMatchObject({ ok: true, data: { onglet: "Site", adresse: `/studio/${pid}/boutique` } });
    expect(site.data.etapes.join(" ")).toContain("« Mettre en ligne »");
    expect((await lire("produit")).data.onglet).toBe("Activité");
    expect((await lire("catalogue")).hint).toContain("n'est pas dans son menu");
    expect(emptySpend()).toEqual(avant);
  });
});
