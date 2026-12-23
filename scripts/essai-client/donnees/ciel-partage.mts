/**
 * Le ciel partagé, plein : des projets ouverts aux visites (donc une constellation à la une), deux partenaires reliés, un badge
 * allumé, et deux exemples du Studio chez l'administration d'essai. Tout est inventé pour l'essai ; relançable.
 */
import type { Contexte } from "../studio.mts";

export async function remplir({ clients, repo, db, fr, J }: Contexte): Promise<void> {
  const { one, run, id, now } = db;
  const { ouvrirAuxVisites } = await import(`${repo}/src/lib/ciel/ciel-commun`) as typeof import("../../../src/lib/ciel/ciel-commun");
  const { accepter, inviter } = await import(`${repo}/src/lib/ciel/ponts`) as typeof import("../../../src/lib/ciel/ponts");
  const { marquerExemple } = await import(`${repo}/src/lib/ciel/exemples`) as typeof import("../../../src/lib/ciel/exemples");
  const { allumerLeBadge } = await import(`${repo}/src/lib/sites/badge`) as typeof import("../../../src/lib/sites/badge");
  const { threadFor } = await import(`${repo}/src/lib/syna-agent/thread`) as typeof import("../../../src/lib/syna-agent/thread");

  for (const cle of ["cuir", "velo", "restaurant", "salon"]) { const c = clients[cle]; if (c) ouvrirAuxVisites(c.user.id, c.pid, true); }
  for (const cle of ["cuir", "restaurant"]) { const c = clients[cle]; if (c) allumerLeBadge(c.user.id, c.pid, true); }
  // Le torréfacteur (fermé) travaille avec le maroquinier (ouvert) ; le restaurant et le salon, ouverts tous les deux, aussi.
  for (const [a, b] of [["cafe", "cuir"], ["restaurant", "salon"]] as const) {
    const x = clients[a], y = clients[b];
    if (!x || !y || one("SELECT 1 FROM ciel_ponts p JOIN ciel_ponts q ON q.pont=p.pont WHERE p.project_id=? AND q.project_id=?", x.pid, y.pid)) continue;
    await fr(() => accepter(y.user.id, y.pid, inviter(x.user.id, x.pid).code));
  }
  const admin = one<{ id: string; role: string }>("SELECT id, role FROM users WHERE email='admin@essai.test'");
  if (!admin) return;
  for (const [nom, phrase, couleurs, signature] of [
    ["Clairière", "Un atelier de céramique : du nom jusqu'au site, tout a été fait avec SINA.", ["#C7694A", "#8A5A44", "#E0A96D", "#F4E9DD", "#2F2A26"], "La terre, le feu, la main."],
    ["Halte 27", "Un café de gare : sa carte, ses horaires et ses publications tiennent ensemble.", ["#1F6F5C", "#4E9C8A", "#E2B04A", "#EAF3EF", "#14251F"], "Le temps d'un café."],
  ] as const) {
    let p = one<{ id: string }>("SELECT id FROM projects WHERE user_id=? AND name=?", admin.id, nom);
    const marque = JSON.stringify({ name: nom, tagline: signature, palette: { primary: couleurs[0], secondary: couleurs[1], accent: couleurs[2], light: couleurs[3], dark: couleurs[4] } });
    if (!p) {
      p = { id: id() };
      run("INSERT INTO projects(id,user_id,name,settings_json,business_type,brand_json,created_at,updated_at) VALUES(?,?,?,'{\"language\":\"fr\"}','products',?,?,?)", p.id, admin.id, nom, marque, now(), now());
      try { J.updateJourney(threadFor(admin as never, p.id), (j) => { for (let n = 0; n <= (nom === "Clairière" ? 9 : 6); n++) J.setStep(j, n, "done"); }); } catch (e) { console.log(`Exemple ${nom} : ${String((e as Error).message).slice(0, 160)}`); }
    }
    run("UPDATE projects SET brand_json=? WHERE id=?", marque, p.id);
    marquerExemple({ id: admin.id, role: "admin" }, p.id, phrase);
  }
}
