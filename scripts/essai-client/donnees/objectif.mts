/**
 * L'objectif du mois et ce que ses clients demandent (23 décembre 2026) : la boutique en a un en cours, avec deux mois derrière elle et
 * un point du mois qui dit pourquoi ; l'électricien a atteint le sien ; le réparateur de vélos a pris du retard sur ses rendez-vous ;
 * l'agence n'en veut pas ce mois-ci ; le salon n'a rien choisi. Le restaurant a un an cette semaine : son bilan de l'année est prêt.
 * Aucun appel à une IA.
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
  const enLigne = (pid: string, uid: string, at: number) => {
    if (!one("SELECT 1 FROM site_publications WHERE project_id=?", pid)) run("INSERT INTO site_publications(id,project_id,user_id,number,theme_version_id,spec_hash,theme_fingerprint,code_commit,status,pages,bytes,manifest_sha,origin,created_at) VALUES(?,?,?,1,'essai','essai','essai','essai','ready',9,0,'essai','essai',?)", id(), pid, uid, at);
    // Le geste de la mise en ligne, que garde le vrai Studio à chaque publication.
    run("INSERT INTO site_live_history(id,project_id,publication_id,action,user_id,at) SELECT 'essai-'||s.id, s.project_id, s.id, 'publish', s.user_id, s.created_at FROM site_publications s WHERE s.project_id=? AND NOT EXISTS (SELECT 1 FROM site_live_history h WHERE h.publication_id=s.id)", pid);
  };
  /** Un objectif fixé tel jour, comme s'il l'avait fait lui-même ; puis relu aujourd'hui par le Studio. */
  const fixer = async (pid: string, a: { but: "demandes" | "rendez-vous" | "argent"; cible: number }, m: string, jour: number, depart = 0) => {
    await O.fixerObjectif(loadProject(pid), { but: a.but, cible: a.cible });
    run("UPDATE objectifs_du_mois SET depart=?, created_at=? WHERE project_id=? AND month=?", depart, debut(m) + (jour - 1) * JOUR, pid, mois);
    if (m === mois) return;
    // Un mois passé : son plan part de ce mois-là (trois publications par semaine, treize en tout), pas d'aujourd'hui.
    const plan = (JSON.parse(one<{ plan_json: string }>("SELECT plan_json FROM objectifs_du_mois WHERE project_id=? AND month=?", pid, mois)!.plan_json) as { cle: string }[]).map((x) => ({ ...x, depuis: debut(m) + (jour - 1) * JOUR, ...(x.cle === "publications" ? { semaine: 3, n: 13 } : {}) }));
    run("UPDATE objectifs_du_mois SET month=?, plan_json=?, atteint_at=NULL, dit_at=NULL WHERE project_id=? AND month=?", m, JSON.stringify(plan), pid, mois);
  };

  await c.fr(async () => {
    const b = c.clients.boutique;
    if (b && !deja(b.pid)) {
      for (const [j, name, email, message] of MESSAGES) demande(b.pid, `m${j}`, debut(avant) + j * JOUR, { name, email, message }, email);
      demande(b.pid, "f1", debut(mois) + 6 * JOUR, { name: "Nour", email: "nour@exemple.test", message: "Faites-vous des paquets cadeaux ?" }, "nour@exemple.test");
      await fixer(b.pid, { but: "demandes", cible: 14 }, encore, 2);
      await fixer(b.pid, { but: "demandes", cible: 12 }, avant, 2);
      await fixer(b.pid, { but: "demandes", cible: 12 }, mois, 3);
      // Les deux points du mois se recomposent avec l'objectif et ce qui revient ; le texte du dernier est écrit à la main ici, jamais par une IA.
      run("DELETE FROM syna_points_du_mois WHERE project_id=?", b.pid);
      await rdv.pointDuMois(loadProject(b.pid), encore, { ia: false });
      rdv.pointDuMoisDeps.ecrire = async () => ({ bilan: "Tu as reçu bien plus de demandes que le mois d'avant, et ton site a gardé son passage. Il en a manqué un peu pour ton objectif : aucune publication n'est partie ce mois-ci.", mieux: "La brique en liège : c'est d'elle qu'on te parle le plus.", actions: ["Écrire tes délais et ta livraison en haut de ta page d'accueil.", "Publier trois fois par semaine, avec la brique en premier.", "Répondre aux deux personnes qui ont reçu un article abîmé."] });
      try { await rdv.pointDuMois(loadProject(b.pid), avant); } finally { delete rdv.pointDuMoisDeps.ecrire; }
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
    const r = c.clients.restaurant;
    if (r && !deja(r.pid)) {
      // Né il y a un an et trois jours : l'anneau brille, et l'année se lit en entier.
      const ne = new Date(now()); ne.setUTCFullYear(ne.getUTCFullYear() - 1); ne.setUTCDate(ne.getUTCDate() - 3);
      const t0 = ne.getTime(), ymd = (t: number) => new Date(t).toISOString().slice(0, 10);
      run("UPDATE projects SET created_at=? WHERE id=?", t0, r.pid);
      run("UPDATE site_publications SET created_at=? WHERE project_id=? AND created_at=(SELECT MIN(created_at) FROM site_publications WHERE project_id=?)", t0 + 9 * JOUR, r.pid, r.pid); enLigne(r.pid, r.user.id, t0 + 9 * JOUR);
      for (let j = 10; j < 368; j++) run("INSERT OR IGNORE INTO visites(project_id,jour,page,vues) VALUES(?,?,'/',?)", r.pid, ymd(t0 + j * JOUR), 9 + ((j * 13) % 17) + Math.floor(j / 40));
      for (let i = 0; i < 74; i++) demande(r.pid, `a${i}`, t0 + (14 + i * 4.7) * JOUR, { name: ["Léa", "Paul", "Nour", "Hugo"][i % 4], message: ["Avez-vous une table samedi soir ?", "Faites-vous des repas de groupe ?", "Le menu change-t-il souvent ?"][i % 3] }, `table${i}@exemple.test`);
      for (let i = 0; i < 61; i++) { const x = `objectif-pub-${r.pid.slice(0, 6)}-${i}`, t = t0 + (16 + i * 5.6) * JOUR; run("INSERT OR IGNORE INTO posts(engine,id,project_id,network,format,status,title,caption,hashtags,media,published_at,created_at,updated_at) VALUES('v2',?,?,'instagram','image','published','Le plat du jour','Un plat, une assiette, une saison.','','[]',?,?,?)", x, r.pid, t, t, t); }
      for (let i = 11; i >= 1; i--) if (i % 4 !== 3) { const m = M.moisDecale(mois, -i), cible = 5 + (i % 3), lu = i % 5 === 1 ? cible - 2 : cible + (i % 2); run("INSERT OR IGNORE INTO objectifs_du_mois(project_id,month,but,cible,lu,lu_at,atteint_at,clos_at,created_at,updated_at) VALUES(?,?,'demandes',?,?,?,?,?,?,?)", r.pid, m, cible, lu, debut(m), lu >= cible ? debut(m) + 20 * JOUR : null, debut(mois), debut(m), debut(m)); }
      await fixer(r.pid, { but: "demandes", cible: 9 }, mois, 1);
    }
  });
}
