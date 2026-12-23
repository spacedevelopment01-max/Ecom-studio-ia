/**
 * LA VIDÉO D'UNE PUBLICATION PREND LE TEMPS DE SON TEXTE (23 décembre 2026). Vu en jouant le client : « Monter la vidéo (gratuit) »
 * s'arrêtait dès qu'une phrase dépassait dix mots, avec « voix trop longue pour 3.75 s ». Aucune IA, aucun rendu ici.
 */
import { describe, expect, it } from "vitest";
import { runWithLang } from "@/lib/i18n-server";
import { aLaMesureDeLaVideo, lignesDites, tempsDesLignes, type VideoEditorial } from "@/lib/video-v2/editorial";
import { localScript, raisonsDuTexte } from "@/lib/video-v2/script";
import type { VideoIntent } from "@/lib/video-v2/types";

const publication = (o: { title?: string; texte: string[]; kind?: string }): VideoEditorial => ({ purpose: "organic", allowCommercial: false, title: o.title ?? "Recherche et réparation de fuite", caption: o.texte.join("\n\n"), goal: "aider", blocks: o.texte.map((text) => ({ kind: o.kind ?? "paragraph", text })) });
const sujet = { brand: "Alcôve", offerName: "Réparation de fuites", facts: [], services: [], business: "services", category: { label: "Plomberie" } } as never;
const script = (e: VideoEditorial, durationS: number) => localScript(sujet, { durationS, proofs: [], style: { narrative: "educational" } } as never, { editorial: e } as unknown as VideoIntent);
const VRAIE = ["Recherche et réparation de fuite : comment ça se passe ?", "On trouve la fuite, on la répare le jour même.", "Une question ? Un appel suffit."];

describe("la vidéo d'une publication", () => {
  it("la vraie publication qui échouait tient en quinze secondes : chaque phrase a son temps, le titre ne se répète pas", () => {
    const e = publication({ texte: VRAIE }), m = aLaMesureDeLaVideo(e, { vise: 15, max: 30 });
    expect([m.durationS, m.laissees]).toEqual([15, 0]);
    expect(lignesDites(m.editorial)).toEqual(VRAIE);
    const s = script(m.editorial, m.durationS);
    expect(s.issues).toEqual([]);
    expect(s.sections.map((x) => x.part)).toEqual(["hook", "development", "development"]);
    expect(s.sections[0].onScreen).toBe("Recherche et réparation de fuite");
    expect(s.sections.reduce((t, x) => t + x.durationS, 0)).toBeCloseTo(15, 0);
    // Une phrase deux fois plus longue reste plus longtemps.
    expect(s.sections[1].durationS).toBeGreaterThan(s.sections[2].durationS);
  });

  it("un texte un peu long allonge la vidéo au lieu de l'arrêter", () => {
    const e = publication({ texte: ["Une fuite ne prévient pas, et l'eau trouve toujours son chemin.", "On coupe l'eau, on cherche d'où elle vient, on répare, puis on vérifie avec vous que tout est sec.", "Vous gardez le détail de ce qui a été fait, et de ce qui reste à surveiller.", "Un appel suffit."] });
    const m = aLaMesureDeLaVideo(e, { vise: 15, max: 30 });
    expect(m.laissees).toBe(0);
    expect(m.durationS).toBeGreaterThan(15); expect(m.durationS).toBeLessThanOrEqual(30);
    expect(script(m.editorial, m.durationS).issues).toEqual([]);
  });

  it("une longue légende garde sa première phrase, sa dernière et les suivantes tant qu'elles tiennent ; ce qui reste se dit", () => {
    const longue = Array.from({ length: 14 }, (_, i) => `Voici la phrase numéro ${i + 1}, assez longue pour prendre du temps à l'écran.`);
    const e = publication({ texte: longue }), m = aLaMesureDeLaVideo(e, { vise: 15, max: 30 }), dites = m.editorial.blocks.map((b) => b.text);
    expect(m.durationS).toBeLessThanOrEqual(30);
    expect(dites[0]).toBe(longue[0]); expect(dites.at(-1)).toBe(longue.at(-1));
    expect(m.laissees).toBe(14 - dites.length); expect(m.laissees).toBeGreaterThan(0);
    // Aucune phrase coupée en deux, l'ordre gardé.
    expect(dites.every((x) => longue.includes(x))).toBe(true);
    expect([...dites].sort((a, b) => longue.indexOf(a) - longue.indexOf(b))).toEqual(dites);
    expect(script(m.editorial, m.durationS).issues).toEqual([]);
    // La légende de la publication, elle, n'est jamais touchée.
    expect(e.blocks).toHaveLength(14); expect(m.editorial.caption).toBe(e.caption);
  });

  it("des étapes ne perdent jamais rien : la vidéo dure ce qu'il faut", () => {
    const etapes = Array.from({ length: 9 }, (_, i) => `Étape ${i + 1} : préparez la surface avec soin, puis laissez sécher une heure.`);
    const m = aLaMesureDeLaVideo(publication({ title: "Repeindre un mur", texte: etapes, kind: "step" }), { vise: 15, max: 30 });
    expect(m.laissees).toBe(0); expect(m.editorial.blocks).toHaveLength(9);
    expect(m.durationS).toBeGreaterThanOrEqual(Math.floor(tempsDesLignes(etapes).reduce((a, b) => a + b, 0)));
  });

  it("quand le texte ne passe pas, la raison se lit : le passage en cause et quoi en faire", async () => {
    await runWithLang({ ui: "fr", content: "fr" }, async () => {
      expect(raisonsDuTexte(["development : voix trop longue pour 3.75 s (11 mots)", "hook : voix trop longue pour 2 s (9 mots)"], 15)).toBe("La vidéo n'a pas été montée. Le texte est trop long pour une vidéo de 15 s : il faut le raccourcir.");
      expect(raisonsDuTexte(["development : résultat non confirmé (« en 7 jours »)"], 15)).toContain("« en 7 jours » n'est confirmé nulle part dans le projet");
      expect(raisonsDuTexte(["hook : formule creuse (« incroyable »)"], 15)).not.toMatch(/hook|creuse/);
    });
  });
});
