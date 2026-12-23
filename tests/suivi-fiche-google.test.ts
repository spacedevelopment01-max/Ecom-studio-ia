/**
 * La fiche Google tenue à la main (recherche 08, point 7), sans aucun appel réel : le guide geste par geste avec sa page
 * officielle, les textes sans téléphone ni mot-dièse (ses publications à venir : ma-fiche-google.test.ts), et la réponse à chaque
 * avis relue par le code (prénom, détail, signature, aucune offre, jamais trop proche d'une réponse déjà donnée).
 */
import { afterEach, describe, expect, it } from "vitest";

describe("suivi : la fiche Google tenue à la main", async () => {
  const { runWithLang } = await import("@/lib/i18n-server");
  const G = await import("@/lib/suivi/fiche-google");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  afterEach(() => { delete G.ficheGoogleDeps.ecrire; });

  it("le guide : chaque geste a son chemin et sa page officielle de Google", async () => {
    const g = await fr(() => G.guideFicheGoogle());
    expect(g.map((x) => x.cle)).toEqual(["avis", "publier", "programmer", "alertes", "lien-avis"]);
    for (const x of g) { expect(x.chemin.length).toBeGreaterThan(1); expect(x.source).toMatch(/^https:\/\/support\.google\.com\/business\/answer\/\d+/); }
  });

  it("un texte pour la fiche : sans téléphone ni mot-dièse, et ses défauts sont dits", async () => {
    const t = G.pourLaFiche("Nos tables en chêne sont arrivées. Appelez le 06 12 34 56 78 #bois #artisan");
    expect(t).toBe("Nos tables en chêne sont arrivées. Appelez le");
    expect(G.defautsPublicationFiche(t)).toEqual([]);
    expect(await fr(() => G.defautsPublicationFiche("Appelez le 06 12 34 56 78 #bois"))).toHaveLength(2);
  });

  it("la réponse à un avis : relue par le code, reprise une fois avec ses défauts, enregistrée ; trop proche d'une autre refusée", async () => {
    const p = { id: `fiche-${Math.random()}`, userId: "u", name: "Atelier Bois" };
    const avis = { auteur: "Julie Martin", texte: "La table est magnifique, livrée pile à l'heure.", note: 5 };
    const vues: string[] = [];
    let n = 0;
    G.ficheGoogleDeps.ecrire = async (_s, prompt) => { vues.push(prompt); n++; return { reponse: n === 1 ? "Merci beaucoup, profitez de -10 % sur votre prochaine commande !" : "Julie, merci : savoir que la table est arrivée pile à l'heure chez vous nous fait plaisir. Marc" }; };
    const r = await fr(() => G.reponseAvis(p, avis, "Marc"));
    expect(r).toEqual({ reponse: "Julie, merci : savoir que la table est arrivée pile à l'heure chez vous nous fait plaisir. Marc", negatif: false });
    expect(vues[1]).toMatch(/À CORRIGER : .*prénom.*offre/);
    expect(G.reponsesDonnees(p.id)).toHaveLength(1);
    G.ficheGoogleDeps.ecrire = async () => ({ reponse: "Julie, merci : savoir que la table est arrivée pile à l'heure chez vous nous fait plaisir. Marc" });
    await expect(fr(() => G.reponseAvis(p, avis, "Marc"))).rejects.toThrow(/trop proche/);
  });

  it("les défauts relevés : formule toute faite, coordonnée privée, aucun détail de l'avis, signature absente", async () => {
    const avis = { auteur: "Paul", texte: "Chantier propre, équipe ponctuelle." };
    const d = await fr(() => G.defautsReponse("Merci Paul, n'hésitez pas à nous appeler au 06 11 22 33 44.", avis, "Marc", []));
    expect(d).toEqual(expect.arrayContaining(["la signature manque à la fin", "une formule toute faite", "une coordonnée privée dans la réponse publique", "aucun détail repris de l'avis"]));
  });

  it("un métier de santé : jamais « demander un avis », et une réponse qui ne dit pas que l'auteur a consulté", async () => {
    const { account, project } = await import("./conversation209-fixtures"), { loadProject, saveServices } = await import("@/lib/projects");
    const u = await account(), pid = project(u) as string;
    saveServices(pid, { ...loadProject(pid).services, services: [{ name: "Consultation de dentiste", description: "Consultation", source: "client" }] } as never);
    expect((await fr(() => G.guideFicheGoogle(true, true))).map((x) => x.cle)).toEqual(["avis", "publier", "programmer", "alertes"]);
    const avis = { auteur: "Paul", texte: "Mon implant ne me fait plus mal, merci docteur.", note: 5 }, vues: { system: string; prompt: string }[] = [];
    let n = 0;
    G.ficheGoogleDeps.ecrire = async (system, prompt) => { vues.push({ system, prompt }); return { reponse: n++ ? "Merci Paul, votre message fait très plaisir à toute l'équipe. Dr Martin" : "Merci Paul, votre implant tient bien : à votre prochaine consultation ! Dr Martin" }; };
    const r = await fr(() => G.reponseAvis({ id: pid, userId: u.id, name: "Cabinet" }, avis, "Dr Martin"));
    expect(r.reponse).toBe("Merci Paul, votre message fait très plaisir à toute l'équipe. Dr Martin");
    expect(vues[0].system).toContain("tenu au secret médical");
    expect(vues[0].system).not.toContain("un détail précis de son avis");
    expect(vues[1].prompt).toMatch(/À CORRIGER : un mot qui dit que l'auteur a consulté/);
    // Les autres métiers gardent la règle d'avant : un détail de l'avis est repris.
    expect(await fr(() => G.defautsReponse("Paul, à bientôt. Dr Martin", avis, "Dr Martin", []))).toEqual(["aucun détail repris de l'avis"]);
  });
});
