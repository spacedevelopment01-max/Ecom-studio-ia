// Clap 2.78 (fabrique-videos/kit) : sur le téléphone, « À publier » ne compte plus les vidéos programmées qui partent toutes
// seules par la publication automatique (4 décembre 2026 : « c'est encore à publier (2) alors qu'elles sont programmées pour
// la publication »). Elles restent visibles, rangées à part sous « Programmées : elles partent toutes seules ».
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const page = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");

const ligne = page.split("\n").find((l) => l.startsWith("const partSeule = "))!;
const partSeule = new Function(ligne + "\nreturn partSeule;")() as (v: any) => boolean;

describe("À publier sur le téléphone", () => {
  it("une vidéo programmée par la publication automatique ne lui demande rien", () => {
    expect(partSeule({ diffusion: { mode: "auto" } })).toBe(true);
    expect(partSeule({ diffusion: { mode: "auto" }, publication_auto: { statut: "programmee" } })).toBe(true);
    expect(partSeule({ publication_auto: { statut: "envoyee" } })).toBe(true);
  });
  it("ce qui l'attend vraiment reste compté", () => {
    expect(partSeule({ diffusion: { mode: "telephone" } })).toBe(false);          // décidée, à publier à la main
    expect(partSeule({})).toBe(false);                                           // prête, pas encore décidée
    expect(partSeule({ diffusion: { mode: "auto" }, publication_auto: { statut: "erreur" } })).toBe(false);   // envoi raté
    expect(partSeule({ diffusion: { mode: "auto" }, son_tiktok: { titre: "x" } })).toBe(false);              // TikTok avec le son conseillé
    expect(partSeule({ diffusion: { mode: "auto" }, publiee: "2026-12-04" })).toBe(false);                    // déjà partie
  });
  it("le compteur et la liste s'en servent, et les programmées sont rangées à part", () => {
    expect(page).toContain("const nPub = surTel() ? pretesAPublier().filter((v) => !v.publiee && !partSeule(v)).length : 0;");
    expect(page).toContain("L.filter((v) => !v.publiee && !partSeule(v))");
    expect(page).toContain("Programmées : elles partent toutes seules (${seules.length})");
  });
});
