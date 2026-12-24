/**
 * LES DERNIERS PETITS RESTES DES CRÉATIONS (24 décembre 2026) : une note de version en jargon, un refus sans nom, deux prix pour la même image. Aucun réseau, aucune IA.
 */
import fs from "node:fs";
import { describe, expect, it, vi } from "vitest";
const jarre = vi.hoisted(() => ({ jeton: "" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jarre.jeton ? { value: jarre.jeton } : undefined), set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
import { z } from "zod";
import { noteDeVersion } from "@/lib/note-de-version";
import { saisieEnClair } from "@/lib/saisie-en-clair";
import { runWithLang } from "@/lib/i18n-server";

const lire = (f: string) => fs.readFileSync(f, "utf8"), fr = <T,>(f: () => T) => runWithLang({ ui: "fr", content: "fr" }, f);

describe("les versions d'une création", () => {
  it("se disent en clair, dans sa langue : jamais « moteur », une clé ou un verdict", () => {
    for (const n of ["moteur — essai 2 (PASS)", "moteur — non rendu", "modification manuelle", "Rendu SINA", "", null, undefined]) expect(noteDeVersion(n), String(n)).toBeNull();
    expect([noteDeVersion("copie de ad:3f9c2b"), noteDeVersion("restauration de la version 4"), noteDeVersion("adaptation au format 1:1"), noteDeVersion("retouche locale : titre raccourci"), noteDeVersion("modèle : split-left"), noteDeVersion("plan s2 remplacé (credits)")].map((x) => x![0])).toEqual(["copie", "retour à la version 4", "adaptée au format 1:1", "titre raccourci", "autre modèle", "un plan remplacé"]);
    expect(noteDeVersion("copie de vid:88")![1]).toBe("copy"); expect(noteDeVersion("Montage gratuit de vos images")).toEqual(["Montage gratuit de vos images", "Montage gratuit de vos images"]);
    for (const f of ["ad-editor/ad-editor", "video-v2-panel"]) { const s = lire(`src/components/studio/${f}.tsx`); expect(s, f).toContain("noteDeVersion(v.note)"); expect(s, f).not.toMatch(/\{v\.note( \|\|)?/); }
  });
});

it("chaque champ d'une vidéo réglée scène par scène a un nom quand il est refusé", () => {
  const forme = z.object({ scenes: z.array(z.object({ still: z.string().min(10), motion: z.string().min(3) })), line: z.string().max(3), voiceEnd: z.string().max(3) });
  const r = forme.safeParse({ scenes: [{ still: "court", motion: "" }], line: "trop long", voiceEnd: "trop long" });
  const dit = fr(() => JSON.stringify(saisieEnClair(r.error!.issues)));
  expect(dit).toMatch(/ce qu'on voit|mouvement|phrase de la marque|phrase dite/); expect(dit).not.toMatch(/still|motion|voiceEnd|\bline\b/);
});

it("le texte à corriger d'une image ne montre plus le code interne du défaut", () => { expect(lire("src/components/studio/copy-correction.tsx")).not.toContain("{issue.code}</code>"); });
it("« scène par scène », ouverte par lui, l'est encore à la visite d'après", () => { expect(lire("src/components/studio/social-studio.tsx")).toMatch(/useGarde\("publications:scene-par-scene", "non", \["non", "oui"\]\)/); });
it("une demande commencée dans Marque ou dans les textes des pages l'attend quand il change d'onglet", () => {
  expect(lire("src/components/studio/tab-marque.tsx")).toContain("useEnCours<{ ask: string }>(`${id}:marque:demande`)");
  expect(lire("src/components/studio/content-panel.tsx")).toContain('useEnCours<{ type: string; pageKey: string; ask: string }>(`${id}:textes:${types.join(",")}`)');
});
