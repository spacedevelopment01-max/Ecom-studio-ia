/** Aperçu du site de SINA : aucun geste refusé par le navigateur, le bon article s'ouvre, l'e-mail du client est à sa place. */
import { describe, expect, it } from "vitest";
import { withTenueContact, articlesEnAttente } from "@/lib/syna-agent/custom-theme/tenue-data";
import { avecTextesLegauxCt, type ContexteLegal } from "@/lib/sites/textes-legaux";
import { readFileSync } from "node:fs";

const bloc = "<p>E-mail : [À compléter : e-mail]<br>Horaires : [À compléter]</p>";
const article = (title: string) => ({ title, excerpt: "", tag: null, image: null, bodyHtml: "<p>Texte</p>" });

describe("page Contact et journal du site de SINA", () => {
  it("l'e-mail et les horaires de la fiche remplacent « À compléter » ; sans horaires, la ligne s'en va", () => {
    const html = withTenueContact(bloc, { email: "bonjour@exemple.test", hours: "Lun–Ven 9 h–18 h" });
    expect(html).toContain('href="mailto:bonjour@exemple.test"');
    expect(html).toContain("Horaires : Lun");
    expect(html).not.toContain("compléter");
    const sans = withTenueContact(bloc, {});
    expect(sans).toContain("e-mail");
    expect(sans).not.toContain("Horaires");
  });
  it("chaque article attend dans l'aperçu, un seul article n'a besoin de rien", () => {
    expect(articlesEnAttente([article("Un"), article("Deux")]).match(/<template /g)).toHaveLength(2);
    expect(articlesEnAttente([article("Un")])).toBe("");
  });
  it("un métier de services sans condition de retour n'affiche pas de volet « Retours » à compléter ; une boutique, si", () => {
    const html = '<section class="tn tn-legal"><div class="tn-liste"><details><summary>Mentions légales</summary><p>Mon texte</p></details><details><summary>Retours et remboursements</summary><p>[À compléter]</p></details></div></section>';
    const fiche = (services: boolean) => ({ services }) as unknown as ContexteLegal;
    expect(avecTextesLegauxCt(html, fiche(true))).not.toContain("Retours et remboursements");
    expect(avecTextesLegauxCt(html, fiche(false))).toContain("délai de retour");
  });
  it("la place du panneau se mesure sur l'ensemble, jamais sur l'aperçu qu'il rétrécit", () => {
    const src = readFileSync("src/components/studio/custom-theme-boutique.tsx", "utf8");
    expect(src).toMatch(/const large = zoneL >= 960/);
  });
});

describe("Dispositions d'une section", () => {
  it("portent un nom court, sans doublon ni capitales de consigne", async () => {
    const { dispositionsNommees } = await import("@/lib/syna-agent/custom-theme/edition"), { TENUE_SECTIONS } = await import("@/lib/syna-agent/custom-theme/tenue");
    for (const s of TENUE_SECTIONS) {
      const noms = dispositionsNommees(s.constructions).map((c) => c.titre);
      expect(new Set(noms).size, s.id).toBe(noms.length);
      for (const n of noms) { expect(n.length, n).toBeLessThan(110); expect(n).not.toMatch(/\p{Lu}{3,}/u); }
    }
  });
  it("cliquer sur une section entière propose aussi ses photos", async () => {
    const src = (await import("node:fs")).readFileSync("src/components/studio/site-edition-panneaux.tsx", "utf8");
    expect(src).toContain("{!d.path && section && <PhotosDeSection");
  });
});
