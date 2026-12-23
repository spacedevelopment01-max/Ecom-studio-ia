/**
 * L'objectif du mois et ce que ses clients demandent (23 décembre 2026) : la boutique en a un en cours, avec deux mois derrière elle et
 * un point du mois qui dit pourquoi ; l'électricien a atteint le sien ; le réparateur de vélos a pris du retard sur ses rendez-vous ;
 * l'agence n'en veut pas ce mois-ci ; le salon n'a rien choisi. Aucun appel à une IA.
 */
import type { Contexte } from "../studio.mts";

const JOUR = 86_400_000;
/** Ce que ses clients lui ont écrit le mois dernier : des sujets qui reviennent, et un seul qui ne revient pas. */
const MESSAGES: [jour: number, nom: string, email: string, message: string][] = [
  [3, "Louise Bernard", "louise@exemple.test", "Bonjour, la brique en liège existe-t-elle en plus grand ? Je pratique tous les matins."],
  [5, "Yanis Haddad", "yanis@exemple.test", "Avez-vous des coussins de méditation ? Je cherche quelque chose de ferme."],
  [6, "Studio Lotus", "contact@lotus.exemple.test", "Nous aimerions douze briques en liège pour la rentrée de janvier. Livrez-vous à Bruxelles ?"],
  [9, "Marion Petit", "marion@exemple.test", "Ma commande est arrivée abîmée : un coin de la brique est enfoncé."],
  [12, "Sofia Reis", "sofia@exemple.test", "Je cherche des coussins assortis au tapis rose, en avez-vous ?"],
  [15, "Paul Lefèvre", "paul@exemple.test", "Quel est le délai de livraison ? C'est pour un anniversaire."],
  [18, "Inès Moreau", "ines@exemple.test", "Quand pourrez-vous livrer à Bruxelles ? La sangle est reçue cassée, je suis déçue."],
  [22, "Chloé Garnier", "chloe@exemple.test", "Est-ce que je serai livrée avant Noël ? Le tapis me fait très envie."],
  [26, "Hugo Martin", "hugo.m@exemple.test", "Proposez-vous des cartes cadeaux ?"],
];

export async function remplir(c: Contexte): Promise<void> {
  const { one, run, now, id } = c.db;
  const { loadProject } = await import(`${c.repo}/src/lib/projects`) as typeof import("../../../src/lib/projects");
  const O = await import(`${c.repo}/src/lib/suivi/objectif`) as typeof import("../../../src/lib/suivi/objectif");
  const M = await import(`${c.repo}/src/lib/suivi/mois`) as typeof import("../../../src/lib/suivi/mois");
  const rdv = await import(`${c.repo}/src/lib/syna-agent/rendez-vous`) as typeof import("../../../src/lib/syna-agent/rendez-vous");
  const { ensureSiteTables } = await import(`${c.repo}/src/lib/sites/store`) as typeof import("../../../src/lib/sites/store");
  ensureSiteTables();
  const TZ = "Europe/Paris", mois = M.moisDe(now(), TZ), avant = M.moisDecale(mois, -1), encore = M.moisDecale(mois, -2);
  const debut = (m: string) => M.bornesDuMois(m, TZ)[0];
  const deja = (pid: string) => !!one("SELECT 1 FROM objectifs_du_mois WHERE project_id=?", pid);
  const demande = (pid: string, cle: string, at: number, champs: object, email: string, kind = "contact") => run("INSERT OR IGNORE INTO site_requests(id,project_id,publication_id,hostname,page,fields,email,created_at,read_at,notified,kind) VALUES(?,?,'essai','essai.example','/contact',?,?,?,?,'oui',?)", `objectif-${pid.slice(0, 6)}-${cle}`, pid, JSON.stringify(champs), email, at, at, kind);
  const enLigne = (pid: string, uid: string, at: number) => { if (!one("SELECT 1 FROM site_publications WHERE project_id=?", pid)) run("INSERT INTO site_publications(id,project_id,user_id,number,theme_version_id,spec_hash,theme_fingerprint,code_commit,status,pages,bytes,manifest_sha,origin,created_at) VALUES(?,?,?,1,'essai','essai','essai','essai','ready',9,0,'essai','essai',?)", id(), pid, uid, at); };
  /** Un objectif fixé tel jour, comme s'il l'avait fait lui-même ; puis relu aujourd'hui par le Studio. */
  const fixer = async (pid: string, a: { but: "demandes" | "rendez-vous" | "argent"; cible: number }, m: string, jour: number, depart = 0) => {
    await O.fixerObjectif(loadProject(pid), { but: a.but, cible: a.cible });
    run("UPDATE objectifs_du_mois SET depart=?, created_at=? WHERE project_id=? AND month=?", depart, debut(m) + (jour - 1) * JOUR, pid, mois);
    if (m !== mois) run("UPDATE objectifs_du_mois SET month=?, atteint_at=NULL, dit_at=NULL WHERE project_id=? AND month=?", m, pid, mois);
  };

  await c.fr(async () => {
    const b = c.clients.boutique;
    if (b && !deja(b.pid)) {
      for (const [j, name, email, message] of MESSAGES) demande(b.pid, `m${j}`, debut(avant) + j * JOUR, { name, email, message }, email);
      demande(b.pid, "f1", debut(mois) + 6 * JOUR, { name: "Nour", email: "nour@exemple.test", message: "Faites-vous des paquets cadeaux ?" }, "nour@exemple.test");
      await fixer(b.pid, { but: "demandes", cible: 14 }, encore, 2);
      await fixer(b.pid, { but: "demandes", cible: 12 }, avant, 2);
      await fixer(b.pid, { but: "demandes", cible: 12 }, mois, 3);
      // Les deux points du mois se recomposent avec l'objectif et ce qui revient ; leur texte est écrit à la main ici, jamais par une IA.
      run("DELETE FROM syna_points_du_mois WHERE project_id=?", b.pid);
      for (const m of [encore, avant]) await rdv.pointDuMois(loadProject(b.pid), m, { ia: false });
    }
    const e = c.clients.electricien;
    if (e && !deja(e.pid)) {
      enLigne(e.pid, e.user.id, debut(encore) - 40 * JOUR);
      for (let i = 0; i < 6; i++) demande(e.pid, `d${i}`, debut(mois) + (3 + i * 3) * JOUR, { name: ["Nadia", "Marc", "Élodie", "Samir", "Claire", "Jean"][i], message: "Bonjour, il me faudrait un devis pour une prise extérieure." }, `client${i}@exemple.test`, "devis");
      await fixer(e.pid, { but: "demandes", cible: 12 }, mois, 2);
      run("UPDATE objectifs_du_mois SET cible=6 WHERE project_id=? AND month=?", e.pid, mois);
    }
    const v = c.clients.velo;
    if (v && !deja(v.pid)) { try { await fixer(v.pid, { but: "rendez-vous", cible: 15 }, mois, 2); } catch (err) { console.log(`Objectif du vélo : ${(err as Error).message}`); } }
    const a = c.clients.agence;
    if (a && !deja(a.pid)) { enLigne(a.pid, a.user.id, debut(encore)); O.arreterObjectif(loadProject(a.pid)); }
    const s = c.clients.salon;
    if (s) enLigne(s.pid, s.user.id, debut(encore) - 5 * JOUR);
  });
}
