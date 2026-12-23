/**
 * LES RAISONS D'UN CONTRÔLE SE LISENT (23 décembre 2026). En essayant « Créer une image », une image refusée affichait au client « défaut
 * rédhibitoire : off_topic ». Chaque défaut et chaque critère des politiques a ses mots en français et en anglais, sans tiret bas ni code.
 */
import { describe, expect, it } from "vitest";
import { POLICIES } from "@/lib/quality/policies";
import { decide } from "@/lib/quality/gate";
import { connu, critereConnu, critereEnClair, defautEnClair, noteSurDix } from "@/lib/quality/en-clair";
import { runWithLang } from "@/lib/i18n-server";
import { IMAGE_CRITERIA } from "@/lib/image-v2/types";
import { AD_CRITERIA } from "@/lib/ads-v2/types";
import { VIDEO_CRITERIA } from "@/lib/video-v2/types";
import { EDITORIAL_CRITERIA } from "@/lib/seo-v2/types";
import { ART_CRITERIA, REVIEW_CRITERIA } from "@/lib/logo-v2/types";
import { COPY_CRITERIA } from "@/lib/ai/tasks";

const P = Object.values(POLICIES) as { fatal: string[]; blocking: string[]; criteriaFloors?: Record<string, number> }[];
const codes = [...new Set([...P.flatMap((p) => [...p.fatal, ...p.blocking]), "product_changed"])];
const criteres = [...new Set([...P.flatMap((p) => Object.keys(p.criteriaFloors ?? {})), ...IMAGE_CRITERIA, ...AD_CRITERIA, ...VIDEO_CRITERIA, ...EDITORIAL_CRITERIA, ...ART_CRITERIA, ...REVIEW_CRITERIA, ...COPY_CRITERIA])];

describe("les raisons d'un contrôle, en clair", () => {
  it("chaque défaut et chaque critère a ses mots, dans les deux langues", () => {
    expect(codes.filter((c) => !connu(c))).toEqual([]);
    expect(criteres.filter((c) => !critereConnu(c))).toEqual([]);
    for (const lang of ["fr", "en"] as const) runWithLang({ ui: lang }, () => { for (const m of [...codes.map((c) => defautEnClair(c)), ...criteres.map((c) => critereEnClair(c))]) expect(m, m).not.toMatch(/_|[a-z][A-Z]/); });
  });
  it("une raison de contrôle n'affiche jamais un code, quel que soit le livrable", () => {
    for (const [d, p] of Object.entries(POLICIES) as unknown as [never, (typeof P)[number]][]) {
      for (const c of [...p.fatal, ...p.blocking]) expect(decide(d, { checker: "ai", score: 9, codes: [c] }).reason, `${d} ${c}`).not.toMatch(/_|rédhibitoire|barrière/);
      const faible = decide(d, { checker: "ai", score: 9.4, criteria: Object.fromEntries(Object.keys(p.criteriaFloors ?? { relevance: 1 }).map((k) => [k, 0.5])) });
      expect(faible.reason).not.toMatch(/_|smallSize|intendedUse|barrière/);
    }
    expect(decide("image_v2", { checker: "ai", score: 9, codes: ["off_topic"] }).reason).toBe("à ne pas garder : hors sujet");
    expect(noteSurDix(7.25)).toBe("7,3/10");
    expect(noteSurDix(8)).toBe("8/10");
  });
});
