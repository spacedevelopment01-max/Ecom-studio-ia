/**
 * UNE FICHE COMMENCÉE ATTEND SON AUTEUR (24 décembre 2026, « trouver et corriger tous ce genre de défauts »). Un produit à moitié rempli, une page rechargée par le téléphone
 * parti voir ses photos : tout était à refaire. Une page « rechargée » ici : le code repart de zéro, la mémoire de l'onglet reste. Aucun réseau, aucune IA.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ usePathname: () => "/studio/p1/catalogue", useSearchParams: () => new URLSearchParams(), useParams: () => ({ id: "p1" }), useRouter: () => ({ push() {}, refresh() {}, replace() {} }) }));
import { afficher, cliquer, ecrire, oublierLAppareil, pause, toutFermer } from "./ecran-sans-navigateur";
import { createElement as h } from "react";
import fs from "node:fs";

beforeEach(oublierLAppareil);
afterEach(async () => { await toutFermer(); vi.useRealTimers(); });
const DE_RETOUR = "Ce que vous aviez écrit ici est de retour";

/** Une fiche de deux cases dans sa fenêtre, comme celles du Studio ; `serveur` : ce qui est enregistré. */
async function fiche(serveur = { nom: "", prix: "" }, nom = "produit:p1:nouveau") {
  vi.resetModules();
  const { useFicheGardee } = await import("@/components/studio/saisie"), { useState } = await import("react");
  const Fiche = () => {
    const [f, setF] = useState(serveur), [ouverte, setOuverte] = useState(true), oublier = useFicheGardee(nom, f, setF);
    return ouverte ? h("div", null, ...(["nom", "prix"] as const).map((k) => h("input", { key: k, "aria-label": k, value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) })),
      h("button", { type: "button", onClick: () => { oublier(); setOuverte(false); } }, "Annuler"), h("button", { type: "button", onClick: () => oublier() }, "Enregistrer")) : null;
  };
  const e = await afficher(h(Fiche)); await pause(5);
  return { ...e, lu: () => ["nom", "prix"].map((k) => e.champ(k).value) };
}

describe("la règle commune des fiches en fenêtre", () => {
  it("page rechargée : tout revient, et c'est dit ; rien écrit : rien n'est dit", async () => {
    let e = await fiche(); expect(e.texte()).not.toContain(DE_RETOUR);
    await ecrire(e.champ("nom"), "Bougie figue"); await ecrire(e.champ("prix"), "24,90"); await e.fermer();
    e = await fiche(); expect(e.lu()).toEqual(["Bougie figue", "24,90"]); expect(e.texte()).toContain(DE_RETOUR);
  });
  it("fermée par lui, ou enregistrée : la fiche suivante repart propre", async () => {
    for (const bouton of ["Annuler", "Enregistrer"]) {
      let e = await fiche(); await ecrire(e.champ("nom"), "Bougie figue"); await cliquer(e.bouton(bouton)); await pause(5); await e.fermer();
      e = await fiche(); expect(e.lu(), bouton).toEqual(["", ""]); expect(e.texte()).not.toContain(DE_RETOUR); await e.fermer();
    }
  });
  it("restée ouverte après l'enregistrement, seul ce qu'il écrit ensuite l'attend", async () => {
    let e = await fiche({ nom: "Bougie", prix: "20" }); await ecrire(e.champ("prix"), "22"); await cliquer(e.bouton("Enregistrer")); await pause(5); await e.fermer();
    e = await fiche({ nom: "Bougie", prix: "22" }); expect(e.lu()).toEqual(["Bougie", "22"]); expect(e.texte()).not.toContain(DE_RETOUR);
  });
  it("la fiche a changé entre-temps (SINA, une vente, un autre écran) : son brouillon ne la remplace pas", async () => {
    let e = await fiche({ nom: "Bougie", prix: "20" }); await ecrire(e.champ("nom"), "Bougie du soir"); await e.fermer();
    e = await fiche({ nom: "Bougie", prix: "25" }); expect(e.lu()).toEqual(["Bougie", "25"]);
  });
  it("chaque fiche a son brouillon : celui d'un produit ne remplit pas un autre", async () => {
    let e = await fiche(undefined, "produit:p1:a"); await ecrire(e.champ("nom"), "A"); await e.fermer();
    e = await fiche(undefined, "produit:p1:b"); expect(e.lu()).toEqual(["", ""]);
  });
  it("déconnecté : rien de ce qu'il écrivait ne reste sur l'appareil", async () => {
    let e = await fiche(); await ecrire(e.champ("nom"), "Nom d'un client"); await e.fermer();
    const { oublierLesBrouillons } = await import("@/components/studio/garde"); oublierLesBrouillons();
    e = await fiche(); expect(e.lu()).toEqual(["", ""]);
    expect(fs.readFileSync("src/components/studio/shell.tsx", "utf8")).toContain('await api("/api/auth/logout", { method: "POST" }); oublierLesBrouillons();');
  });
});

describe("les fiches du Studio s'en servent", () => {
  const lire = (f: string) => fs.readFileSync(`src/components/studio/${f}.tsx`, "utf8");
  it.each([["tab-catalogue", "produit:${id}:${product?.id"], ["tab-biens", "bien:${id}:${bien.id}"], ["tab-carte", "plat:${id}:${item.id"], ["tab-realisations", "realisation:${id}:${real.id"], ["tab-rendez-vous", "rendez-vous:${id}"]])("%s : fermer ou enregistrer l'oublie", (f, cle) => {
    const s = lire(f), corps = s.slice(s.indexOf("useFicheGardee(`"));
    expect(corps).toContain(`useFicheGardee(\`${cle}`); expect(s).toContain("<Modal open onClose={fermer}"); expect(corps).toContain("fermer = () => { oublier(); onClose(); }"); expect(corps.match(/oublier\(\)/g)!.length).toBeGreaterThanOrEqual(2);
  });
  it.each([["tab-blog", "article:${id}"], ["ad-editor/ai-ad-creator", "visuel:${id}"], ["tab-atelier", "atelier:${id}"], ["ad-campaigns", "campagne:${id}"]])("%s garde aussi ce qui s'y écrit", (f, cle) => expect(lire(f)).toContain(`useBrouillon(\`${cle}\``));
});
