/**
 * L'accueil, le tableau de bord et le suivi : un projet qui vit depuis quatre mois (la boutique : tâches de tous les
 * états, notifications, calendrier entamé, demandes, visites, deux points du mois), un compte à dix projets, et les
 * fonctions du suivi allumées DANS L'ESSAI SEULEMENT, pour les voir. Aucun appel à une IA.
 */
import type { Contexte } from "../studio.mts";

const JOUR = 86_400_000;
const LEGENDES = [
  "Le premier étirement du matin, avant que la maison se réveille.", "Une brique sous la main, et la posture devient facile.",
  "Dix minutes, un tapis, une fenêtre ouverte.", "La sangle qui gagne les derniers centimètres sans forcer.",
  "Dimanche soir : on déroule, on respire, on recommence.", "Le liège garde la chaleur de la main.",
  "Un coin de salon suffit pour une séance.", "Le tapis reste déroulé, la séance commence toute seule.",
];
export const TACHES: [type: string, label: string, status: string, ilYA: number, o?: { progress?: number; message?: string; error?: string; duree?: number }][] = [
  ["social.v2.produce", "Publications de la semaine", "running", 0.004, { progress: 0.45, message: "Image 3 sur 7" }],
  ["files.classify", "Dossier complet du projet", "queued", 0.002],
  ["video.v2.render", "Vidéo de démonstration du tapis", "paused", 0.2, { progress: 0.3 }],
  ["social.v2.produce", "Publications du 10 au 17", "done", 5, { duree: 14 }],
  ["image.single", "Image d'ambiance pour l'accueil", "failed", 6, { error: "Le fournisseur d'images n'a pas répondu à temps.", duree: 3 }],
  ["shop.build", "Mise à jour du site", "done", 9, { duree: 6 }],
  ["blog.write", "Article : choisir l'épaisseur de son tapis", "cancelled", 12],
  ["social.v2.produce", "Publications du 1er au 9", "done", 14, { duree: 12 }],
  ["files.classify", "Export de la marque avec un nom de tâche volontairement très long pour vérifier que rien ne dépasse de la fenêtre", "done", 20, { duree: 1 }],
  ["image.single", "Photos du coffret", "blocked", 22, { error: "Budget IA du mois atteint." }],
  ...Array.from({ length: 26 }, (_, i) => ["social.v2.produce", `Publications, semaine ${26 - i}`, "done", 26 + i * 4, { duree: 10 + (i % 5) }] as [string, string, string, number, { duree: number }]),
];

export async function remplir(c: Contexte): Promise<void> {
  const { one, run, now, id } = c.db;
  const { setSetting } = await import(`${c.repo}/src/lib/settings`) as typeof import("../../../src/lib/settings");
  const { FONCTIONS_DU_SUIVI } = await import(`${c.repo}/src/lib/suivi/reglages`) as typeof import("../../../src/lib/suivi/reglages");
  // Dans le Studio d'essai seulement : tout est allumé pour être essayé. Rien ne change par défaut dans le code.
  for (const cle of Object.keys(FONCTIONS_DU_SUIVI)) setSetting(`suivi.${cle}`, "1");

  const x = c.clients.boutique;
  if (x && !one("SELECT 1 FROM syna_points_du_mois WHERE project_id=?", x.pid)) await c.fr(() => vivant(c, x.pid, x.user.id));

  // Dix projets : un compte qui en a beaucoup, à tous les stades.
  if (!one("SELECT 1 FROM users WHERE email='dix@essai.test'")) {
    const { createUser } = await import(`${c.repo}/src/lib/auth`) as typeof import("../../../src/lib/auth");
    const u = await createUser("dix@essai.test", "Essai-invente-2026", "Claire Aubry");
    const noms = ["Les Bougies de l'Estuaire", "Cabinet Aubry", "Pain d'Hier", "Studio Lumen", "Maison Fougère et Filles, ateliers de reliure", "Vélo Cargo Services", "Tisane & Cie", "Orfèvre", "Le Fournil", "Projet sans nom"];
    noms.forEach((nom, i) => {
      const pid = id(), t = now() - (i + 1) * 9 * JOUR;
      run("INSERT INTO projects(id,user_id,name,status,sector,settings_json,brand_json,business_type,archived,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)", pid, u.id, nom, ["draft", "ready", "awaiting_validation", "building", "paused", "error"][i % 6], ["Bougies", "Conseil", "Boulangerie", ""][i % 4], '{"language":"fr"}', i % 3 ? JSON.stringify({ name: nom, palette: { primary: "#7a3b2e", accent: "#d9a441", background: "#f7f1e8" } }) : "{}", i % 2 ? "services" : "products", i === 8 ? 1 : 0, t, t + i * 3_600_000);
      run("INSERT OR REPLACE INTO subscriptions(user_id,status,plan,billing,updated_at,owner_user_id,project_id,created_at,source) VALUES(?,?,?,?,?,?,?,?,'essai')", i ? `${u.id}:${i}` : u.id, "manual", ["creer", "vendre", "dominer"][i % 3], "monthly", t, u.id, pid, t);
    });
  }
}

async function vivant(c: Contexte, pid: string, uid: string): Promise<void> {
  const { all, run, now, id } = c.db;
  const { loadProject } = await import(`${c.repo}/src/lib/projects`) as typeof import("../../../src/lib/projects");
  const { planCalendar, readCalendar, markDone } = await import(`${c.repo}/src/lib/syna-agent/calendar`) as typeof import("../../../src/lib/syna-agent/calendar");
  const rdv = await import(`${c.repo}/src/lib/syna-agent/rendez-vous`) as typeof import("../../../src/lib/syna-agent/rendez-vous");
  const t0 = now(), ymd = (t: number) => new Date(t).toISOString().slice(0, 10);
  // Un remplissage interrompu se reprend au propre.
  for (const t of ["syna_calendars", "posts", "site_publications", "site_requests", "visites", "jobs", "notifications"]) run(`DELETE FROM ${t} WHERE project_id=?`, pid);
  run("DELETE FROM assets WHERE project_id=? AND name LIKE 'publication-%'", pid);
  run("UPDATE projects SET status='ready', created_at=? WHERE id=?", t0 - 125 * JOUR, pid);

  // Tout le parcours est validé : c'est un projet terminé, qui vit.
  const { threadFor } = await import(`${c.repo}/src/lib/syna-agent/thread`) as typeof import("../../../src/lib/syna-agent/thread");
  const cid = threadFor(c.clients.boutique.user as never, pid);
  run("UPDATE agent_conversations SET created_at=? WHERE id=?", t0 - 125 * JOUR, cid);
  c.J.updateJourney(cid, (j) => { for (const s of c.J.JOURNEY_STEPS) c.J.setStep(j, s.n, s.n === 8 || s.n === 10 ? "skipped" : "done"); });

  // Les publications : une copie de chaque image d'ambiance (le calendrier refuse une image déjà posée sur le site).
  const images = all<Record<string, unknown>>("SELECT * FROM assets WHERE project_id=? AND kind='image' AND (name LIKE 'souple-ambiance%' OR name LIKE 'souple-tapis%' OR name LIKE 'souple-sangle%' OR name LIKE 'souple-brique%') ORDER BY name", pid);
  images.forEach((a, i) => {
    const aid = id(), t = t0 - 24 * JOUR + i * 60_000, cols = Object.keys(a);
    run(`INSERT INTO assets(${cols.join(",")}) VALUES(${cols.map(() => "?").join(",")})`, ...cols.map((k) => (k === "id" ? aid : k === "name" ? `publication-${i + 1}.webp` : k === "role" ? "social" : k === "created_at" ? t : a[k]) as never));
    run("INSERT INTO posts(id,project_id,network,format,status,title,caption,hashtags,media,brief,engine,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,'v2',?,?)",
      id(), pid, i % 3 === 2 ? "facebook" : "instagram", "image", "approved", LEGENDES[i % LEGENDES.length], `${LEGENDES[i % LEGENDES.length]}\n\nDécouvre la collection sur notre site.`, "#yoga #souple", JSON.stringify([aid]), JSON.stringify({ serie: String(1 + (i % 3)) }), t, t);
  });
  const p = loadProject(pid);
  planCalendar(p, { days: 30, perDay: 1, startDate: ymd(t0 - 18 * JOUR), networks: ["instagram", "facebook"] as never }, t0 - 19 * JOUR);
  // Tout est publié jusqu'à avant-hier, sauf une oubliée : c'est ce qu'un vrai mois donne.
  const passees = (readCalendar(pid)?.entries ?? []).filter((e) => e.ymd < ymd(t0 - JOUR));
  markDone(p, passees.slice(0, -1).map((e) => e.id));

  // Le site en ligne depuis quatre mois : visites de chaque jour et demandes reçues.
  const pub = id();
  run("INSERT INTO site_publications(id,project_id,user_id,number,theme_version_id,spec_hash,theme_fingerprint,code_commit,status,pages,bytes,manifest_sha,origin,created_at) VALUES(?,?,?,1,'essai','essai','essai','essai','ready',14,0,'essai','essai',?)", pub, pid, uid, t0 - 118 * JOUR);
  for (let j = 0; j < 110; j++) for (const [page, v] of [["/", 14], ["/collection", 8], ["/produit", 5]] as const) run("INSERT OR IGNORE INTO visites(project_id,jour,page,vues) VALUES(?,?,?,?)", pid, ymd(t0 - j * JOUR), page, v + ((j * 7) % 9));
  const demandes: [number, Record<string, string>][] = [
    [0.1, { name: "Julie Morin", email: "julie@exemple.test", message: "Bonjour, le tapis rose est-il encore disponible ? Je voudrais l'offrir samedi." }],
    [0.8, { name: "Studio Asana", email: "contact@asana.exemple.test", message: "Nous voudrions un devis pour douze tapis et douze briques." }],
    [9, { name: "Marc", email: "marc@exemple.test", message: "Ma commande est arrivée abîmée." }], [21, { name: "Léa", email: "lea@exemple.test", message: "Quelle épaisseur pour des genoux sensibles ?" }], [34, { name: "Ana", email: "ana@exemple.test", message: "Livrez-vous en Belgique ?" }], [55, { name: "Tom", email: "tom@exemple.test", message: "Une question sur le liège." }],
  ];
  for (const [j, f] of demandes) run("INSERT INTO site_requests(id,project_id,publication_id,hostname,page,fields,email,created_at,read_at,notified,kind) VALUES(?,?,?,'souple.example','/contact',?,?,?,?,'oui','contact')", id(), pid, pub, JSON.stringify(f), f.email, t0 - j * JOUR, j > 5 ? t0 - j * JOUR : null);

  for (const [type, label, status, ilYA, o] of TACHES) {
    const cree = t0 - ilYA * JOUR, fini = ["done", "failed", "cancelled", "blocked"].includes(status);
    run("INSERT INTO jobs(id,user_id,project_id,type,label,payload,status,progress,message,error,run_at,created_at,updated_at,finished_at) VALUES(?,?,?,?,?,'{}',?,?,?,?,?,?,?,?)", id(), uid, pid, type, label, status, status === "done" ? 1 : o?.progress ?? 0, o?.message ?? "", o?.error ?? null, cree, cree, cree + 20_000, fini ? cree + (o?.duree ?? 1) * 60_000 : null);
  }
  const notes: [number, string, string, string][] = [
    [0.1, "info", "Une demande vient d'arriver", "Julie Morin demande si le tapis rose est encore disponible."], [0.4, "info", "Ta journée est prête", "Une publication à poster aujourd'hui."],
    [6, "error", "Une image n'a pas pu être créée", "Le fournisseur d'images n'a pas répondu à temps. Rien n'a été compté sur ton budget."], [5, "success", "Tes publications sont prêtes", "Sept publications du 10 au 17."],
    ...Array.from({ length: 14 }, (_, i) => [14 + i * 6, "success", "Tes publications sont prêtes", `Semaine ${14 - i}`] as [number, string, string, string]),
  ];
  for (const [j, level, title, body] of notes) run("INSERT INTO notifications(id,user_id,project_id,level,title,body,read_at,created_at) VALUES(?,?,?,?,?,?,?,?)", id(), uid, pid, level, title, body, j > 5.5 ? t0 - j * JOUR : null, t0 - j * JOUR);

  // Deux points du mois, écrits à la main ici (jamais par une IA) : les chiffres, eux, sont comptés par le Studio.
  const d = new Date(t0), mois = (n: number) => { const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)); return m.toISOString().slice(0, 7); };
  rdv.pointDuMoisDeps.ecrire = async () => ({ bilan: "Ton site a reçu des visites tous les jours, et des demandes sont arrivées par le formulaire. Les questions portent surtout sur l'épaisseur du tapis et la livraison.", mieux: "Les pages du tapis sont les plus regardées.", actions: ["Écrire l'épaisseur du tapis en haut de sa page produit.", "Dire clairement où tu livres, dès la page d'accueil.", "Publier une photo de la brique en liège, la plus demandée."] });
  try { for (const n of [2, 1]) await rdv.pointDuMois(loadProject(pid), mois(n)); } finally { delete rdv.pointDuMoisDeps.ecrire; }
}
