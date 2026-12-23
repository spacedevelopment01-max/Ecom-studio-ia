/** Les imprimés, la fiche Google et la relecture du site : un client dont le code sert déjà, un autre dont rien n'est en ligne. */
import type { Contexte } from "../studio.mts";

export async function remplir(c: Contexte): Promise<void> {
  const { setSetting } = await import(`${c.repo}/src/lib/settings`) as typeof import("../../../src/lib/settings");
  const { compterPassage, donnerLAdresse } = await import(`${c.repo}/src/lib/imprimes/code`) as typeof import("../../../src/lib/imprimes/code");
  // Une adresse durable, inventée : sans elle, le Studio refuse d'imprimer un code (il mènerait à cet ordinateur).
  setSetting("app.url", "https://studio.exemple.fr");
  await c.fr(() => {
    for (const [cle, adresse] of [["boutique", "souple.example"], ["electricien", "phase-electricite.example"], ["cafe", "cafe-braise.example"]] as const) {
      const pid = c.clients[cle]?.pid;
      if (pid) donnerLAdresse(pid, adresse);
    }
    const pid = c.clients.boutique?.pid;
    if (pid && !c.db.one("SELECT 1 FROM passages_du_code WHERE project_id=?", pid)) for (const [support, jours, n] of [["etiquette", 2, 9], ["etiquette", 11, 14], ["comptoir", 5, 6], ["carte", 40, 3], ["affiche", 52, 5]] as const) for (let i = 0; i < n; i++) compterPassage(pid, support, c.jours(-jours));
  });
}
