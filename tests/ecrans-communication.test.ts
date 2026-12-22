/**
 * Publications, Calendrier, Connexions, Fichiers (22 décembre 2026) : ce que ces écrans disent est vrai aujourd'hui. Les
 * branchements aux réseaux sont mis de côté ; rien n'invite à relier un compte ni ne promet une publication qui part seule.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { TUTORIALS } from "@/lib/tutorials";

const src = (f: string) => fs.readFileSync(`${process.cwd()}/${f}`, "utf8");

describe("Écrans de la communication", () => {
  it("les guides décrivent l'écran d'aujourd'hui, sans promesse d'envoi automatique", () => {
    for (const id of ["publications", "calendrier", "connexions", "fichiers"] as const) {
      const g = TUTORIALS[id], tout = JSON.stringify(g);
      expect("filme" in g).toBe(false); // la vidéo montre l'ancien écran : le guide écrit la remplace
      expect(tout).not.toMatch(/Non configuré|Reconnecter|Valider et programmer|partent à l'heure|Rechercher partout/);
    }
    expect(JSON.stringify(TUTORIALS.publications)).toContain("C'est publié");
    expect(src("src/components/studio/tutorial.tsx")).toMatch(/!ecrit && <div data-tuto-video/);
  });
  it("la stratégie n'envoie plus relier des comptes de réseaux", () => {
    expect(src("src/lib/social-v2/strategy-long.ts")).not.toMatch(/Relier vos comptes/);
  });
  it("un même message ne s'empile pas, et se ferme d'un geste", () => {
    const s = src("src/components/ui.tsx");
    expect(s.match(/x\.filter\(\(t\) => t\.text !== text\)/g)).toHaveLength(2);
    expect(s).toContain("Fermer ce message");
  });
  it("SINA ouverte à côté : les rubriques passent en liste pour laisser la place", () => {
    const s = src("src/components/studio/social-studio.tsx");
    expect(s).toMatch(/useSerre\(900\)/);
    expect(s).toMatch(/!serre && "lg:hidden"/);
  });
  it("rien à mettre en pause quand la communication automatique est éteinte", () => {
    expect(src("src/components/studio/social-autopilot.tsx")).toMatch(/\(cfg\.active \|\| relie\) && <Button/);
  });
});

describe("Client de services et angle marketing", () => {
  it("les angles choisis avec SINA sont acceptés pour planifier, et l'absence d'angle se dit avant le clic", () => {
    const route = src("src/app/api/projects/[id]/social/v2/route.ts");
    expect(route).toContain("z.enum([...ANGLE_IDS, ...SINA_ANGLE_IDS])");
    expect(src("src/components/studio/communication-angle.tsx")).toContain("data-angle-absent");
    expect(src("src/components/studio/social-studio.tsx")).toMatch(/disabled=\{!days \|\| sansAngle\}/);
  });
});
