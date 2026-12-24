/**
 * UNE QUESTION DU STUDIO, JAMAIS CELLE DU NAVIGATEUR (24 décembre 2026). `window.confirm` répond « non » tout seul dans une page contenue dans une autre (la visite) et
 * dans l'application de certains téléphones : « Supprimer », « Retirer » ou « Fermer » ne faisaient alors rien, sans un mot. Aucun réseau, aucune IA.
 */
import fs from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { afficher, cliquer, ecrire, geste, pause, toutFermer } from "./ecran-sans-navigateur";
import { createElement as h, useState } from "react";
vi.mock("next/navigation", () => ({ usePathname: () => "/studio/p1/prompts", useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push() {}, refresh() {}, replace() {} }) }));
import { Button, useQuestion, type Question } from "@/components/ui";
import { useConfirmation } from "@/components/studio/gestion/champs";

afterEach(async () => { await toutFermer(); vi.unstubAllGlobals(); });
const Essai = ({ question, gestion }: { question: Question; gestion?: boolean }) => {
  const seul = useQuestion(), { demander } = useConfirmation(), [dit, setDit] = useState("rien");
  return h("div", null, h(Button, { onClick: async () => setDit(String(await (gestion ? demander : seul)(question))) }, "Geste"), h("p", null, `réponse : ${dit}`));
};
const SUPPRIMER: Question = { titre: "Supprimer cette page ?", texte: "Vous pourrez y revenir.", bouton: "Supprimer", danger: true };

describe("la question du Studio", () => {
  it("dit le geste sur son bouton ; « Annuler » ou la croix renoncent, le geste confirme ; Gestion pose la même", async () => {
    const e = await afficher(h(Essai, { question: SUPPRIMER }));
    await cliquer(e.bouton("Geste"));
    expect(e.un('[role="dialog"]').textContent).toContain("Vous pourrez y revenir."); expect(e.aLeBouton("OK")).toBe(false);
    await cliquer(e.bouton("Annuler")); expect(e.texte()).toContain("réponse : null"); expect(e.tous('[role="dialog"]')).toHaveLength(0);
    await cliquer(e.bouton("Geste")); await cliquer(e.bouton("Supprimer")); expect(e.texte()).toContain("réponse : ok"); expect(e.tous('[role="dialog"]')).toHaveLength(0);
    await e.fermer();
    const g = await afficher(h(Essai, { question: SUPPRIMER, gestion: true }));
    await cliquer(g.bouton("Geste")); await cliquer(g.bouton("Supprimer")); expect(g.texte()).toContain("réponse : ok");
  });
  it("une réponse à écrire : rien ne part tant que la case est vide, puis elle est rendue sans ses espaces", async () => {
    const e = await afficher(h(Essai, { question: { titre: "Où mène ce lien ?", raison: "Adresse de la page", bouton: "Poser le lien" } }));
    await cliquer(e.bouton("Geste")); expect(e.eteint(e.bouton("Poser le lien"))).toBe(true);
    await geste(e.un("[data-question]"), "onSubmit"); expect(e.tous('[role="dialog"]')).toHaveLength(1);
    await ecrire(e.un("[data-question] textarea"), " /pages/atelier "); await cliquer(e.bouton("Poser le lien")); expect(e.texte()).toContain("réponse : /pages/atelier");
  });
  it("aucun écran, ni du client ni de l'administration, ne laisse le navigateur poser la question à sa place", () => {
    const ecrans = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? ecrans(`${d}/${x.name}`) : /\.tsx?$/.test(x.name) ? [`${d}/${x.name}`] : []));
    for (const f of [...ecrans("src/components"), ...ecrans("src/app/studio"), ...ecrans("src/app/admin")]) expect(fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""), f).not.toMatch(/window\.(?:confirm|alert|prompt)\(|(?:^|[^.\w])(?:confirm|alert|prompt)\(t\(/);
  });
});

describe("dans un vrai écran", () => {
  it("« Supprimer » une de ses demandes : la question, puis la demande part ; renoncer n'envoie rien", async () => {
    const recus: string[] = [], demande = { id: "d1", titre: "Mes vacances", texte: "Écris une publication pour dire que je ferme deux semaines.", groupe: "textes", onglet: "publications", mienne: true };
    vi.stubGlobal("fetch", async (url: string, o?: RequestInit) => { if (o?.method === "DELETE") recus.push(String(url)); return Response.json({ prompts: [], builtins: [], favorites: [] }); });
    const { MaVersion } = await import("@/components/studio/tab-prompts"), e = await afficher(h(MaVersion, { d: demande as never, onEcrire: () => {}, onCopier: () => {}, onFini: () => {} }));
    await cliquer(e.bouton("Supprimer")); expect(e.un('[role="dialog"]').textContent).toMatch(/Supprimer «\s*Mes vacances\s*»\s\?/);
    await cliquer(e.bouton("Annuler")); await pause(10); expect(recus).toEqual([]);
    await cliquer(e.bouton("Supprimer"));
    await cliquer(e.un("[data-question]").querySelectorAll("button")[1]); await pause(20); expect(recus).toEqual(["/api/prompts/d1"]);
  });
});
