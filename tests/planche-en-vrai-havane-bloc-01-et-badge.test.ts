/**
 * LA PLANCHE EN VRAI DE LA MAROQUINERIE, BLOC 01 ET BADGE (essai réel du 27 novembre 2026, défauts 12 et 13 et le favicon ;
 * branche claude/essais-complets, images/maroquinerie/5c-planche-reassemblee). Rejoué sans aucun appel sur les vrais
 * fichiers (tests/fixtures/havane-planche-en-vrai : l'aperçu choisi, l'inventaire, le logo fini ; l'icône et le favicon
 * refaits en haute définition et gardés, réduits ; les verdicts réels du badge).
 *  - Point 12 : l'inversé sur fond sombre, dont l'aperçu remplit sa tuile d'un aplat sombre, posé dans une case plus large
 *    de la rangée refaite, gardait une bande claire de chaque côté : son aplat prend désormais toute la case, aux marges de
 *    l'aperçu.
 *  - Le favicon : en haute définition, posé avec la marge fixe de sa tuile, il était bien plus petit que sur l'aperçu (et
 *    l'icône plus grande) : chaque version prend la taille de son dessin sur l'aperçu.
 *  - Point 13 : le badge refusé deux fois, à juste titre ; au second tour, le relecteur a lu sur l'aperçu la phrase du logo
 *    avec une lettre en moins. Le nom et la phrase du logo, connus du Studio, remplacent un texte lu sur l'aperçu qui en
 *    est presque un : la comparaison est la même d'un tour à l'autre.
 */
import fs from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import * as P from "@/lib/syna-agent/planche-en-vrai";
import * as C from "@/lib/syna-agent/planche-en-vrai-code";
import * as T from "@/lib/syna-agent/planche-en-vrai-tache";

const F = "tests/fixtures/havane-planche-en-vrai";
const apercu = () => fs.readFileSync(`${F}/apercu-planche-A-2.jpg`);
const PHRASE = "SACS · PORTEFEUILLES · CEINTURES";
const ROUTE = { key: "A", name: "Havane", slogan: PHRASE, palette: { dark: "#052116", primary: "#BC702F", secondary: "#F6EBE2", accent: "#2A3C34", light: "#FCF8F5" },
  board: { planche: { image: { id: "", w: 1536, h: 2304 }, logo: "", domaine: "havanefrance.fr", statut: "disponible", annee: 2026, essais: 1, at: 0 } } } as never;

let assemblee: Awaited<ReturnType<typeof T.plancheEnVraiParLeCode>> | null = null;
/** Le réassemblage de l'essai : l'icône et le favicon en haute définition gardés, le badge refusé deux fois. */
async function reassembler() {
  if (assemblee) return assemblee;
  const gardes = new Map<C.VersionDuLogo, Buffer>([["favicon", fs.readFileSync(`${F}/favicon-hd-reduit.png`)], ["icone", fs.readFileSync(`${F}/icone-hd-reduit.png`)]]);
  assemblee = await T.plancheEnVraiParLeCode({ demo: apercu(), laquelle: "standard", inventaire: P.InventaireSchema.parse(JSON.parse(fs.readFileSync(`${F}/inventaire-reponse.json`, "utf8"))), route: ROUTE,
    logo: fs.readFileSync(`${F}/logo-detoure.png`), phrase: PHRASE, images: new Map(), logosEnHd: { gardes, refuses: ["badge"] } });
  return assemblee;
}
/** La boîte du dessin de chaque version : sur l'aperçu (dans sa tuile), et sur la planche en vrai (dans sa case, échelle de l'aperçu). */
async function dessins() {
  const r = await reassembler(), rangee = C.rangeeDuBloc01(r.decoupe.boites);
  const a = await sharp(apercu()).removeAlpha().raw().toBuffer({ resolveWithObject: true }), p = await sharp(r.planche).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const k = p.info.width / a.info.width;
  return { rangee, mesure: (v: C.VersionDuLogo) => {
    const l = rangee.lignes.find((x) => x.version === v)!;
    const t = l.source, f0 = C.fondDe(a.data, a.info.width, t), avant = C.boiteDuDessin(a.data, a.info.width, [t[0] + 3, t[1] + 3, t[2] - 3, t[3] - 3], f0)!;
    const b = l.cible.map((x) => x * k) as P.Boite, f1 = C.fondDe(p.data, p.info.width, b), d = C.boiteDuDessin(p.data, p.info.width, [b[0] + 6, b[1] + 6, b[2] - 6, b[3] - 6], f1)!;
    return { source: t, cible: l.cible, avant, apres: d.map((x) => x / k) as P.Boite };
  } };
}

describe("le bloc 01 de la planche en vrai, rangée refaite en huit cases", () => {
  it("point 12 : l'aplat sombre de l'inversé prend toute sa case, aux marges de l'aperçu, sans bande claire", async () => {
    const { rangee, mesure } = await dessins();
    expect(rangee.refaite).toBe(true);
    const m = mesure("inverse");
    // Sur l'aperçu : l'aplat remplit la tuile (à 3 et 6 points près). Sur la planche : de même dans la case, plus large.
    expect(m.avant[0] - m.source[0]).toBeLessThanOrEqual(4);
    expect(m.cible[2] - m.cible[0]).toBeGreaterThan(m.source[2] - m.source[0] + 20);
    expect(m.apres[0] - m.cible[0]).toBeLessThanOrEqual(6);
    expect(m.cible[2] - m.apres[2]).toBeLessThanOrEqual(9);
    // Aucune colonne claire entre le bord de la case et l'aplat, au milieu de sa hauteur.
    const r = await reassembler(), g = await sharp(r.planche).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true });
    const y = Math.round(((m.cible[1] + m.cible[3]) / 2) * 2);
    const claires = Array.from({ length: Math.round((m.cible[2] - m.cible[0]) * 2) - 24 }, (_v, i) => Math.round(m.cible[0] * 2) + 12 + i).filter((x) => g.data[y * g.info.width + x] > 200);
    // Le logo clair au milieu de l'aplat compte ; le long des bords de la case, rien.
    expect(claires.filter((x) => x < (m.cible[0] + 15) * 2 || x > (m.cible[2] - 15) * 2)).toEqual([]);
  }, 180_000);

  it("le favicon et l'icône en haute définition ont la taille de leur dessin sur l'aperçu (à 6 % près)", async () => {
    const { mesure } = await dessins();
    for (const v of ["favicon", "icone"] as const) {
      const m = mesure(v), w0 = m.avant[2] - m.avant[0], h0 = m.avant[3] - m.avant[1], w1 = m.apres[2] - m.apres[0], h1 = m.apres[3] - m.apres[1];
      expect(Math.abs(w1 - w0) / w0, v).toBeLessThan(0.06);
      expect(Math.abs(h1 - h0) / h0, v).toBeLessThan(0.06);
      // Centrée dans sa nouvelle case, à la même hauteur que sur l'aperçu.
      expect(Math.abs((m.apres[0] + m.apres[2]) / 2 - (m.cible[0] + m.cible[2]) / 2), v).toBeLessThan(2);
      expect(Math.abs((m.apres[1] + m.apres[3]) / 2 - (m.avant[1] + m.avant[3]) / 2), v).toBeLessThan(2);
    }
  }, 180_000);

  it("la place comme l'aperçu : contenue dans le dessin, jamais déformée, jamais hors de la case", () => {
    const p = C.poseCommeLApercu(100, 100, [0, 0, 140, 160], [0, 0, 114, 160], [21, 47, 92, 116]);
    expect(p.w).toBeCloseTo(69, 5); expect(p.h).toBeCloseTo(69, 5);
    expect(p.x).toBeCloseTo((140 - 69) / 2, 5);
    const q = C.poseCommeLApercu(400, 100, [0, 0, 100, 100], [0, 0, 100, 100], [0, 0, 100, 100]);
    expect(q.w).toBeLessThanOrEqual(90 + 1e-9); expect(q.h).toBeCloseTo(q.w / 4, 5);
    expect(q.x).toBeGreaterThanOrEqual(5 - 1e-9);
  });
});

describe("point 13 : les textes de l'aperçu du badge, stables d'un tour à l'autre", () => {
  const lire = (f: string) => P.RelectureDesLogosEnHdSchema.parse(JSON.parse(fs.readFileSync(`${F}/${f}`, "utf8")));
  const badge = (f: string) => lire(f).versions.find((v) => v.version === "badge")!;
  const connus = { nom: "Havane", phrase: [PHRASE] };

  it("rejoué sur les deux verdicts réels : refusé deux fois, à juste titre, et pour le même mot manquant", () => {
    const avant = JSON.parse(fs.readFileSync(`${F}/badge-raisons.json`, "utf8")) as { tour: number; raisons: string[] }[];
    // Avant : au second tour, le mot attendu lu sur l'aperçu était « CEINTURE », sans S.
    expect(avant[1].raisons.join(" ")).toContain("manquent : « CEINTURE »");
    const t1 = P.raisonsDuRefusDuLogoEnHd(badge("relecture-logos-hd-verdict.json"), connus), t2 = P.raisonsDuRefusDuLogoEnHd(badge("relecture-logos-hd-r1-verdict.json"), connus);
    expect(t1).toEqual(avant[0].raisons);
    for (const r of [t1, t2]) expect(r).toContain("ses textes ne sont pas ceux de l'aperçu, lettre pour lettre (manquent : « CEINTURES ») (en trop ou mal écrits : « CENTURES »)");
    expect(t2.join(" ")).not.toContain("« CEINTURE »");
  });

  it("seul un texte presque égal au nom ou à la phrase est remplacé ; la version refaite n'est jamais corrigée", () => {
    expect(P.textesDeLApercuStables(["HAVANE", "SACS · PORTEFEUILLES · CEINTURE"], connus)).toEqual(["HAVANE", PHRASE]);
    expect(P.textesDeLApercuStables(["HAVAN", "Sacs · Portefeuilles · Ceintures"], connus)).toEqual(["HAVANE", "Sacs · Portefeuilles · Ceintures"]);
    expect(P.textesDeLApercuStables(["Havan"], connus)).toEqual(["Havane"]);
    expect(P.textesDeLApercuStables(["ATELIER DE MAROQUINERIE", "SACS · CEINTURES"], connus)).toEqual(["ATELIER DE MAROQUINERIE", "SACS · CEINTURES"]);
    expect(P.textesDeLApercuStables(["SACS · PORTEFEUILLES · CEINTURE"])).toEqual(["SACS · PORTEFEUILLES · CEINTURE"]);
    const v = { ...badge("relecture-logos-hd-r1-verdict.json"), memesLettres: true, texteCirculaire: "identique" as const, note: 9, textesLus: ["HAVANE", "SACS · PORTEFEUILLES · CEINTURE"] };
    expect(P.raisonsDuRefusDuLogoEnHd(v, connus)).toEqual(["ses textes ne sont pas ceux de l'aperçu, lettre pour lettre (manquent : « CEINTURES ») (en trop ou mal écrits : « CEINTURE »)"]);
    expect(P.raisonsDuRefusDuLogoEnHd({ ...v, textesLus: ["HAVANE", PHRASE] }, connus)).toEqual([]);
  });

  it("la tâche et l'essai donnent la phrase du logo à la relecture", () => {
    const tache = fs.readFileSync("src/lib/syna-agent/planche-en-vrai-tache.ts", "utf8"), essai = fs.readFileSync("scripts/syna-recette/essai-planche-en-vrai-outil.ts", "utf8");
    expect(tache).toContain("phrase: lignesDuTexte(o.phrase ?? o.route.slogan ?? \"\")");
    expect(essai).toContain("phrase: lignesDuTexte(donnees.phrase), versions: versionsHd");
  });
});
