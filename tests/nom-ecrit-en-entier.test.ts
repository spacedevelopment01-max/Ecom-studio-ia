/**
 * Le nom écrit en entier, exactement (27 novembre 2026), rejoué sans aucun appel sur les verdicts réels de l'essai de la
 * maroquinerie (étape 2, branche claude/essais-complets, images/maroquinerie/2-esquisses ; verdicts et esquisses.json
 * copiés tels quels dans tests/fixtures/maroquinerie-esquisses, aucune image).
 *  - Le code compare le nom lu au nom exact à chaque tour, premier tour et remplacements : un nom absent (vide, « aucun »),
 *    une initiale ou un monogramme seul, une lettre en moins ou en trop font écarter l'esquisse.
 *  - Les cases 4 et 6 du remplacement portent bien le nom en entier (« HAVANE » sous le monogramme) : c'est le bandeau
 *    « EN PLUS » de la planche-contact complète, posé sur le bas de la case, qui le cachait. Il est désormais posé dessous.
 */
import fs from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

process.env.STUDIO_SYNA_AGENT = "1";

const E = await import("@/lib/syna-agent/esquisses");
const G = await import("@/lib/syna-agent/logo-graphistes");
const { MODELES_DE_RECHERCHE, demandeDeRecherche } = await import("@/lib/syna-agent/logo-recherche");
const O = await import("../scripts/syna-recette/essai-esquisses-outil");

const X = "tests/fixtures/maroquinerie-esquisses";
const lire = (f: string) => E.RelectureEsquissesSchema.parse(JSON.parse(fs.readFileSync(`${X}/${f}`, "utf8")));
const V1 = lire("relecture-1-verdict.json"), V2 = lire("relecture-2-verdict.json");
const ESSAI = JSON.parse(fs.readFileSync(`${X}/esquisses.json`, "utf8")) as { nom: string; metier: { metier: string; court: string; piste: "savoir-faire" | "univers" }; gardees: { numero: number; modele: string; tour: number; case: number; piste: string }[] };
const NOM = ESSAI.nom;

const dessin = (cx: number, cy: number) => [
  { input: { create: { width: 80, height: 80, channels: 3 as const, background: "#E0703A" } }, left: cx - 40, top: cy - 100 },
  ...Array.from({ length: 5 }, (_v, i) => ({ input: { create: { width: 44, height: 80, channels: 3 as const, background: "#1F3D5B" } }, left: cx - 150 + i * 62, top: cy + 10 })),
];
const planche = () => sharp({ create: { width: 1536, height: 1024, channels: 3, background: "#FFFFFF" } }).composite([0, 1].flatMap((r) => [0, 1, 2].flatMap((c) => dessin(256 + c * 512, 256 + r * 512)))).png().toBuffer();

/** La recherche du Studio, rejouée avec les verdicts donnés par tour (aucun appel : planches synthétiques, relecteur rejoué). */
const rejouer = async (verdicts: Record<number, typeof V1>) => {
  const prompts: { tour: number; modele: string; prompt: string }[] = [];
  const r = await E.rechercheDesEsquisses({
    planche: async (modele, prompt, tour) => { prompts.push({ tour, modele, prompt }); return { png: await planche(), requestId: null, usage: null, coutMicro: 1 }; },
    relire: async (images, _nom, tour) => { expect(images).toHaveLength(verdicts[tour].esquisses.length); return verdicts[tour]; },
    aLaChargeDuStudio: (fn) => fn(),
  }, { nom: NOM, metier: ESSAI.metier });
  return { r, prompts };
};
const avecNomLu = (v: typeof V1, numero: number, nomLu: string) => ({ esquisses: v.esquisses.map((e) => (e.numero === numero ? { ...e, nomLu } : e)) });

describe("le nom écrit en entier, exactement, comparé par le code", () => {
  it("seul le nom exact passe ; absent, « aucun », une initiale, un monogramme ou une lettre fausse font écarter", () => {
    expect(E.raisonDuNomLu("HAVANE", NOM)).toBeNull();
    expect(E.raisonDuNomLu("Havane", NOM)).toBeNull();
    expect(E.raisonDuNomLu(" havane ", NOM)).toBeNull();
    for (const vide of ["", "  ", "aucun", "Aucune", "(vide)", "—", "-", "néant"]) expect(E.raisonDuNomLu(vide, NOM), vide).toBe("le nom n'y est pas");
    expect(E.raisonDuNomLu(undefined, NOM)).toBe("le nom n'y est pas");
    expect(E.raisonDuNomLu("H", NOM)).toMatch(/^le nom n'est pas écrit en entier : seulement « H »/);
    expect(E.raisonDuNomLu("HV", NOM)).toMatch(/^le nom n'est pas écrit en entier/);
    expect(E.raisonDuNomLu("HAANE", NOM)).toBe("nom mal écrit : « HAANE »");
    expect(E.raisonDuNomLu("HAVANE MAROQUINERIE", NOM)).toBe("nom mal écrit : « HAVANE MAROQUINERIE »");
    expect(E.raisonDuNomLu("Ecume", "Écume")).toBe("nom mal écrit : « Ecume »");
  });
  it("la consigne du relecteur dit qu'une initiale ou un monogramme seul n'est pas le nom, sans nom ni exemple d'essai", () => {
    expect(E.RELECTEUR_DES_ESQUISSES).toContain("une initiale ou un monogramme seul n'est pas le nom : si l'esquisse ne montre que lui, recopie seulement ses lettres ; vide si aucun nom n'est écrit ;");
    expect(E.RELECTEUR_DES_ESQUISSES).not.toMatch(/havane|maroquin|cuir/i);
  });
});

describe("rejeu des verdicts réels de la maroquinerie (aucun appel)", () => {
  it("les 12 gardées de l'essai ne changent pas : 11 correctes dès les planches, « HAANE » remplacée ; les cases 4 et 6 du remplacement ont le nom en entier", async () => {
    const { r, prompts } = await rejouer({ 1: V1, 2: V2 });
    expect(r.complete).toBe(true);
    expect(r.correctesDesLesPlanches).toBe(11);
    expect(r.remplacees.map((x) => [x.modele, x.index + 1, x.raison])).toEqual([["gpt-image-2.6-flare", 3, "nom mal écrit : « HAANE »"]]);
    // Les mêmes 12 esquisses, dans le même ordre, avec les mêmes pistes, que l'essai réel.
    expect(r.esquisses.map((e) => [e.numero, e.modele, e.tour, e.index + 1, e.piste])).toEqual(ESSAI.gardees.map((g) => [g.numero, g.modele, g.tour, g.case, g.piste]));
    // Chaque esquisse lue par le relecteur au premier tour et au remplacement porte le nom exact, sauf « HAANE ».
    expect([...V1.esquisses, ...V2.esquisses].filter((v) => E.raisonDuNomLu(v.nomLu, NOM)).map((v) => v.nomLu)).toEqual(["HAANE"]);
    // Le remplacement : case 1 écartée par le relecteur, case 2 prise, cases 3 à 6 correctes en plus (nom entier).
    const t2 = r.refusees.filter((x) => x.tour === 2);
    expect(t2.map((x) => [x.index + 1, !!x.enPlus])).toEqual([[1, false], [3, true], [4, true], [5, true], [6, true]]);
    expect(prompts.filter((p) => p.tour === 2).map((p) => p.modele)).toEqual(["gpt-image-2.6-flare"]);
  });
  it("un monogramme seul ou un nom absent n'est jamais gardé, au premier tour comme au remplacement", async () => {
    // Au remplacement : la case 2 (celle qui avait été prise) ne montre que son initiale ; la case 3 la remplace.
    const a = await rejouer({ 1: V1, 2: avecNomLu(V2, 2, "H") });
    expect(a.r.complete).toBe(true);
    expect(a.r.refusees.find((x) => x.tour === 2 && x.index === 1)?.raison).toMatch(/^le nom n'est pas écrit en entier/);
    expect(a.r.esquisses.at(-1)).toMatchObject({ tour: 2, index: 2, modele: "gpt-image-2.6-flare" });
    // Au premier tour : la case 4 de la première planche sans nom (« aucun ») est écartée puis remplacée par le même modèle.
    // Il manque à chaque modèle : une planche de chacun, relues ensemble (le verdict réel du remplacement, deux fois).
    const deux = { esquisses: [...V2.esquisses, ...V2.esquisses.map((e) => ({ ...e, numero: e.numero + 6 }))] };
    const b = await rejouer({ 1: avecNomLu(V1, 4, "aucun"), 2: deux });
    expect(b.r.remplacees.map((x) => [x.modele, x.index + 1, x.raison])).toEqual([["gpt-image-2.5-sunburst", 4, "le nom n'y est pas"], ["gpt-image-2.6-flare", 3, "nom mal écrit : « HAANE »"]]);
    expect(b.r.esquisses.some((e) => e.tour === 1 && e.modele === "gpt-image-2.5-sunburst" && e.index === 3)).toBe(false);
    for (const m of MODELES_DE_RECHERCHE) expect(b.r.esquisses.filter((e) => e.modele === m)).toHaveLength(6);
    // Tous les monogrammes du remplacement : aucune esquisse de ce tour n'est gardée.
    let v = V2; for (const n of [1, 2, 3, 4, 5, 6]) v = avecNomLu(v, n, "H");
    const c = await rejouer({ 1: V1, 2: v, 3: v, 4: v });
    expect(c.r.complete).toBe(false);
    expect(c.r.esquisses).toEqual([]);
  });
});

describe("la planche-contact complète : le bandeau sous l'esquisse, jamais sur elle", () => {
  it("le bas de l'esquisse (là où le nom s'écrit sous un monogramme) reste visible, même écartée ou en plus", async () => {
    // Une esquisse dont le nom est une barre sombre en bas de la case.
    const png = await sharp({ create: { width: 512, height: 512, channels: 3, background: "#FFFFFF" } })
      .composite([{ input: { create: { width: 300, height: 40, channels: 3, background: "#111111" } }, left: 106, top: 440 }]).png().toBuffer();
    const complete = await O.plancheContactComplete([{ tour: 2, modele: "gpt-image-2.6-flare", index: 3, png, raison: "correcte, mais pas nécessaire", enPlus: true }], 1);
    const { data, info } = await sharp(complete).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(info.height).toBe(16 + 256 + O.BANDEAU_SOUS_L_ESQUISSE + 16);
    // La barre du nom, à 460/512 de la case : visible (sombre, sous le voile), pas sous un bandeau gris uni.
    const px = (x: number, y: number) => data[(y * info.width + x) * 3];
    expect(px(16 + 128, 16 + Math.round((460 / 512) * 256))).toBeLessThan(140);
    // Le bandeau gris est sous la case.
    expect(px(16 + 20, 16 + 256 + 40)).toBe(0x6b);
  });
});
