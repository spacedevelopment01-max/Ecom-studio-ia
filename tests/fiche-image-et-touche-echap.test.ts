/**
 * LA FICHE D'UN FICHIER, ET LA TOUCHE ÉCHAP (23 décembre 2026). Un plan vidéo montrait sa photo de départ sous « Autres versions » ; Échap,
 * dans la fiche, fermait aussi le panneau de SINA posé à côté.
 */
import fs from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }) }));

describe("la fiche d'un fichier", async () => {
  const { familles } = await import("@/components/studio/asset-viewer");
  const v = (id: string, kind: string) => ({ id, kind, name: id, url: "", thumbUrl: null }) as never as { id: string; name: string; kind: string } & Parameters<typeof familles>[1]["versions"][number];
  const noms = (a: { id: string; kind: string }, d: Parameters<typeof familles>[1]) => familles(a, d).map((f) => [f.titre[0], f.liste.map((x) => x.id)]);

  it("dit la photo de départ d'un plan vidéo, et les vidéos nées d'une photo, sans les appeler « autres versions »", () => {
    const photo = v("photo", "image"), plan = v("plan", "video"), rognee = v("rognee", "image");
    expect(noms(plan, { source: photo, versions: [plan], derived: [] })).toEqual([["Image de départ", ["photo"]]]);
    expect(noms(photo, { source: null, versions: [photo], derived: [rognee, plan] })).toEqual([["Autres versions", ["rognee"]], ["Vidéos créées avec elle", ["plan"]]]);
    expect(noms(rognee, { source: photo, versions: [rognee], derived: [] })).toEqual([["Autres versions", ["photo"]]]);
    expect(noms(photo, { source: null, versions: [photo], derived: [] })).toEqual([]);
  });

  it("Échap ne ferme que la fenêtre du dessus", () => {
    const ui = fs.readFileSync("src/components/ui.tsx", "utf8"), panneau = fs.readFileSync("src/components/studio/syna-shell.tsx", "utf8");
    expect(ui).toMatch(/!e\.defaultPrevented && auDessus\(\)\) \{ e\.preventDefault\(\); closeRef/);
    expect(panneau).toMatch(/e\.defaultPrevented \|\| \(!modal && document\.querySelector\('\[role="dialog"\]\[aria-modal="true"\]'\)\)\) return/);
  });
});
