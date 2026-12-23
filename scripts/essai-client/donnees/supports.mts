/** Les imprimés, la fiche Google et la relecture du site : un client dont le code sert déjà, un autre dont rien n'est en ligne. */
import type { Contexte } from "../studio.mts";

export async function remplir(c: Contexte): Promise<void> {
  const { setSetting } = await import(`${c.repo}/src/lib/settings`) as typeof import("../../../src/lib/settings");
  const { compterPassage, donnerLAdresse } = await import(`${c.repo}/src/lib/imprimes/code`) as typeof import("../../../src/lib/imprimes/code");
  const { loadProject } = await import(`${c.repo}/src/lib/projects`) as typeof import("../../../src/lib/projects");
  const G = await import(`${c.repo}/src/lib/suivi/ma-fiche-google`) as typeof import("../../../src/lib/suivi/ma-fiche-google");
  const { changerAvis, garderAvis } = await import(`${c.repo}/src/lib/suivi/fiche-google`) as typeof import("../../../src/lib/suivi/fiche-google");
  // Une adresse durable, inventée : sans elle, le Studio refuse d'imprimer un code (il mènerait à cet ordinateur).
  setSetting("app.url", "https://studio.exemple.fr");
  await c.fr(() => {
    for (const [cle, adresse] of [["boutique", "souple.example"], ["electricien", "phase-electricite.example"], ["cafe", "cafe-braise.example"]] as const) {
      const pid = c.clients[cle]?.pid;
      if (pid) donnerLAdresse(pid, adresse);
    }
    const pid = c.clients.boutique?.pid;
    if (pid && !c.db.one("SELECT 1 FROM passages_du_code WHERE project_id=?", pid)) for (const [support, jours, n] of [["etiquette", 2, 9], ["etiquette", 11, 14], ["comptoir", 5, 6], ["carte", 40, 3], ["affiche", 52, 5]] as const) for (let i = 0; i < n; i++) compterPassage(pid, support, c.jours(-jours));
    // Sa fiche Google : tout collé il y a un mois, puis un numéro et une prestation changés chez lui ; deux avis, dont un difficile.
    const velo = c.clients.velo?.pid;
    if (velo && !c.db.one("SELECT 1 FROM fiche_google WHERE project_id=?", velo)) {
      const p = loadProject(velo);
      G.noterColle(p, G.morceaux(p).map((m) => m.cle), c.jours(-31));
      c.db.run("UPDATE fiche_google SET sur_google='04 00 00 00 12' WHERE project_id=? AND cle='telephone'", velo);
      c.db.run("UPDATE fiche_google SET sur_google='Mardi au samedi, 10 h à 19 h' WHERE project_id=? AND cle='horaires'", velo);
      garderAvis(velo, { auteur: "Claire Dumas", note: 5, texte: "Mon vieux vélo de ville roule comme au premier jour. Prix annoncé avant, rendu le soir même." }, "Claire, merci. Un vélo de ville qui repart le soir même, c'est tout l'intérêt de passer le matin. Théo, Bécane", c.jours(-12));
      changerAvis(velo, c.db.one<{ id: string }>("SELECT id FROM fiche_google_reponses WHERE project_id=? AND auteur='Claire Dumas'", velo)!.id, { repondu: true }, c.jours(-11));
      garderAvis(velo, { auteur: "Marc T.", note: 2, texte: "Bon travail, mais une heure de retard et personne pour me prévenir." }, undefined, c.jours(-1));
      garderAvis(velo, { auteur: "Inès", note: 5, texte: "Accueil adorable et conseils honnêtes : il m'a dit que mes freins tenaient encore." }, undefined, c.jours(-2));
    }
  });
}
