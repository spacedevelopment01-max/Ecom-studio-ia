// Clap 3.04 (fabrique-videos/kit) : « quand je clique sur une chaîne ça saute entre les autres » (propriétaire, 8 décembre
// 2026). La page se rafraîchit toutes les 2,5 s ; une réponse partie avant le changement de chaîne arrivait après lui et
// remettait l'ancienne chaîne. Ici, la vraie fonction charger() de la page, avec des réponses qui arrivent dans le désordre.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const P = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
const code = P.slice(P.indexOf("let tourCharge = 0"), P.indexOf("/** envoie une demande à Clap"));

function page(compteDepart: string) {
  const attentes: { compte: string; fin: (x: unknown) => void }[] = [];
  const affiches: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fabrique: any = new Function(
    "fetch", "afficher", "$", "location", "setTimeout", "AbortSignal",
    `let E = null, compteChoisi = ${JSON.stringify(compteDepart)}, quitte = false, erreurAffichage = '', versionVue = '';
     const proposerMaj = () => {}, proposerGuide = () => {}, h = (x) => x;
     ${code}
     return { charger, choisir: (c) => { compteChoisi = c; }, etat: () => ({ E, compteChoisi }) };`,
  );
  const p = fabrique(
    (url: string) => new Promise((fin) => {
      const compte = new URL(url, "http://x").searchParams.get("compte") || "";
      attentes.push({ compte, fin: () => fin({ status: 200, json: async () => ({ compte, comptes: [] }) }) });
    }),
    () => affiches.push(p.etat().E.compte),
    () => ({ innerHTML: "", textContent: "" }),
    { reload: () => {}, port: "4317", hostname: "localhost", hash: "" },
    () => 0,
    {},
  );
  return { p, attentes, affiches };
}

describe("changer de chaîne ne saute plus (3.04)", () => {
  it("une réponse partie avant le changement de chaîne ne remet jamais l'ancienne", async () => {
    const { p, attentes, affiches } = page("a");
    const vieux = p.charger();            // le rafraîchissement régulier, encore en route
    p.choisir("b");                       // il clique sur la chaîne b
    const nouveau = p.charger();
    attentes[1].fin(null); await nouveau; // la réponse pour b arrive
    attentes[0].fin(null); await vieux;   // puis celle, en retard, pour a
    expect(p.etat().compteChoisi).toBe("b");
    expect(affiches).toEqual(["b"]);
  });
  it("sur un ordinateur lent (chaque réponse arrive après le départ de la suivante), la page continue de s'afficher", async () => {
    const { p, attentes, affiches } = page("a");
    const un = p.charger(), deux = p.charger();
    attentes[0].fin(null); await un;      // la plus ancienne arrive d'abord : elle s'affiche
    attentes[1].fin(null); await deux;
    expect(affiches).toEqual(["a", "a"]);
  });
  it("une réponse plus ancienne que celle déjà affichée est ignorée", async () => {
    const { p, attentes, affiches } = page("a");
    const un = p.charger(), deux = p.charger();
    attentes[1].fin(null); await deux;
    attentes[0].fin(null); await un;
    expect(affiches).toEqual(["a"]);
  });
  it("la version et sa note", () => {
    expect(fs.readFileSync(path.join(KIT, "VERSION"), "utf8").trim()).toBe("3.04");
    expect(fs.readFileSync(path.join(KIT, "vendeur/notes.txt"), "utf8")).toMatch(/^3\.04 — .*chaîne/m);
  });
});
