/**
 * LE STUDIO D'ESSAI, REMPLI DE CLIENTS INVENTÉS (22 décembre 2026). Le propriétaire : « je veux pouvoir utiliser le studio
 * comme un client et que tout fonctionne ». Pour l'essayer comme lui, il faut des projets pleins : une marque créée par SINA,
 * un catalogue, un site, des publications, un calendrier, des devis, des rendez-vous.
 *
 * Aucune clé de fournisseur, aucun accès au réseau, aucune dépense possible. Les données vivent dans un dossier hors dépôt.
 *
 *   ESSAI_DIR=<dossier hors dépôt> ESSAI_PORT=3500 npx tsx --tsconfig tsconfig.json scripts/essai-client/studio.mts
 *
 * ESSAI_SEULEMENT=1 : remplit la base puis s'arrête. ESSAI_NEXT=start : sert le site construit (npx next build d'abord).
 * ESSAI_WORKER=1 : lance aussi les tâches de fond. ESSAI_SANS_MARQUES=1 : ne va pas chercher les marques du lot 2.
 * ESSAI_JOUR=2027-01-24 : le Studio vit ce jour-là (campagnes de saison, décors du ciel) ; voir horloge.cjs.
 * Les identifiants (comptes, mot de passe, projets) sont écrits dans <ESSAI_DIR>/essai.json.
 *
 * Chaque domaine ajoute ses données dans scripts/essai-client/donnees/<domaine>.mts :
 *   export async function remplir(c: Contexte): Promise<void>   (relançable : ne crée jamais deux fois la même chose)
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";

const REPO = process.cwd();
if (!process.env.ESSAI_DIR) throw new Error("ESSAI_DIR : un dossier hors dépôt.");
const dir = path.resolve(process.env.ESSAI_DIR), port = Number(process.env.ESSAI_PORT ?? 3500);
if (dir.startsWith(REPO + path.sep)) throw new Error("ESSAI_DIR doit être hors du dépôt.");
fs.mkdirSync(dir, { recursive: true });

/** Les marques créées par SINA pendant l'essai réel du lot 2 (clients inventés, clés retirées) : branche de données. */
if (!fs.existsSync(path.join(dir, "studio.db")) && !process.env.ESSAI_SANS_MARQUES) {
  try {
    console.log("Marques d'essai : branche essai-lot2-donnees…");
    execFileSync("git", ["fetch", "-q", "--depth", "1", "origin", "essai-lot2-donnees"], { cwd: REPO, stdio: "inherit" });
    const tete = execFileSync("git", ["rev-parse", "FETCH_HEAD"], { cwd: REPO }).toString().trim(), tar = path.join(dir, "marques.tar");
    fs.rmSync(tar, { force: true });
    const morceaux = execFileSync("git", ["ls-tree", "--name-only", tete], { cwd: REPO }).toString().split("\n").filter((f) => /\.tar\.part-\d+$/.test(f)).sort();
    for (const f of morceaux) fs.appendFileSync(tar, execFileSync("git", ["show", `${tete}:${f}`], { cwd: REPO, maxBuffer: 200 * 1024 * 1024 }));
    execFileSync("tar", ["-xf", tar, "-C", dir]);
    fs.rmSync(tar, { force: true });
  } catch (e) { console.log(`Marques d'essai non récupérées (${String((e as Error).message).slice(0, 160)}) : le Studio d'essai commence sans elles.`); }
}

const secretFile = path.join(dir, "app-secret.txt");
if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, randomBytes(32).toString("hex"));
// Aucune clé, aucun relais : rien ne peut partir vers un fournisseur, même par erreur.
for (const k of ["STUDIO_ANTHROPIC_KEY", "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENAI_API_KEY", "DASHSCOPE_API_KEY", "FAL_KEY", "GOOGLE_API_KEY", "GEMINI_API_KEY", "PIXABAY_API_KEY", "PEXELS_API_KEY", "ELEVENLABS_API_KEY", "HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy", "ALL_PROXY", "all_proxy", "NODE_USE_ENV_PROXY", "GLOBAL_AGENT_HTTPS_PROXY", "ANTHROPIC_BASE_URL"]) delete process.env[k];
process.env.DATA_DIR = dir;
process.env.APP_SECRET = fs.readFileSync(secretFile, "utf8").trim();
process.env.STUDIO_SYNA_AGENT = "1";
process.env.STUDIO_SYNA_SHELL = "1";

const PASSWORD = "Essai-invente-2026";
const db = await import(`${REPO}/src/lib/db`) as typeof import("../../src/lib/db");
const { one, run, all, now } = db;
const { account } = await import(`${REPO}/tests/conversation209-fixtures`) as typeof import("../../tests/conversation209-fixtures");
const { runWithLang } = await import(`${REPO}/src/lib/i18n-server`) as typeof import("../../src/lib/i18n-server");
const { setSetting } = await import(`${REPO}/src/lib/settings`) as typeof import("../../src/lib/settings");
const { alignPeriod, syncAllowance } = await import(`${REPO}/src/lib/billing`) as typeof import("../../src/lib/billing");
const { demoProject } = await import(`${REPO}/tests/demo-fixtures`) as typeof import("../../tests/demo-fixtures");
const { threadFor } = await import(`${REPO}/src/lib/syna-agent/thread`) as typeof import("../../src/lib/syna-agent/thread");
const J = await import(`${REPO}/src/lib/syna-agent/journey`) as typeof import("../../src/lib/syna-agent/journey");
const bcrypt = createRequire(REPO + "/")("bcryptjs");
const hash = await bcrypt.hash(PASSWORD, 8);
const fr = <T,>(f: () => Promise<T> | T): Promise<T> => runWithLang({ ui: "fr", content: "fr" }, async () => f()) as Promise<T>;

type Ligne = Record<string, any>;
export type Client = { cle: string; email: string; user: Ligne; pid: string; nom: string; business: "products" | "services"; /** Le site composé par le thème, à la création du projet seulement. */ spec?: unknown };
/** Ce que reçoit chaque module de données : les clients, la base, et de quoi écrire en français. */
export type Contexte = { clients: Record<string, Client>; repo: string; dir: string; db: typeof db; fr: typeof fr; J: typeof J; jours: (n: number) => number };

/** Un abonnement Dominer en règle, sans aucun paiement. */
function enRegle(userId: string, plan = "dominer") {
  run("UPDATE subscriptions SET status='manual', plan=?, billing='monthly' WHERE owner_user_id=? OR user_id=?", plan, userId, userId);
  try { alignPeriod(userId, now()); syncAllowance(userId); } catch { /* un ancien abonnement déjà aligné */ }
}
async function compte(cle: string, nom: string, o: { role?: "client" | "admin"; paye?: boolean } = {}): Promise<Ligne> {
  const email = `${cle}@essai.test`, deja = one<Ligne>("SELECT * FROM users WHERE email=?", email);
  if (deja) return deja;
  const u = await account(o.paye !== false);
  run("UPDATE users SET name=?, email=?, password_hash=?, role=? WHERE id=?", nom, email, hash, o.role ?? "client", u.id);
  return one<Ligne>("SELECT * FROM users WHERE id=?", u.id)!;
}

const clients: Record<string, Client> = {};
const ajouter = (cle: string, user: Ligne, pid: string) => { const p = one<Ligne>("SELECT * FROM projects WHERE id=?", pid)!; clients[cle] = { cle, email: user.email, user, pid, nom: p.name, business: p.business_type === "services" ? "services" : "products" }; };

// 1. Les marques faites par SINA (lot 2) : un torréfacteur, un maroquinier, un réparateur de vélos.
for (const [cle, projet, nom] of [["cafe", "Braise", "Nora Belkacem"], ["cuir", "Atelier Vasco", "Vasco Pires"], ["velo", "Bécane", "Théo Lambert"], ["cuisine", "Trempe", "Élise Marin"]] as const) {
  const p = one<Ligne>("SELECT * FROM projects WHERE name=?", projet);
  if (!p) continue;
  run("UPDATE users SET email=?, name=?, password_hash=? WHERE id=?", `${cle}@essai.test`, nom, hash, p.user_id);
  enRegle(p.user_id);
  ajouter(cle, one<Ligne>("SELECT * FROM users WHERE id=?", p.user_id)!, p.id);
}
// 2. Les métiers à onglets propres, sur un thème du Studio : boutique de yoga, salon, restaurant, agence, électricien.
for (const [cle, demo, nom] of [["boutique", "souple", "Camille Roche"], ["salon", "atelier-nuance", "Inès Caron"], ["restaurant", "table-saison", "Paul Garnier"], ["agence", "maison-horizon", "Sophie Mercier"], ["electricien", "phase", "Karim Haddad"], ["architecte", "rive", "Jeanne Oudin"]] as const) {
  const user = await compte(cle, nom);
  let p = one<Ligne>("SELECT * FROM projects WHERE user_id=?", user.id), spec: unknown;
  if (!p) {
    try {
      const c = await fr(() => demoProject(user.id, demo));
      // L'abonnement du compte finance ce projet (un abonnement = un projet).
      run("UPDATE subscriptions SET project_id=? WHERE owner_user_id=? AND project_id IS NULL", c.pid, user.id);
      p = one<Ligne>("SELECT * FROM projects WHERE id=?", c.pid)!;
      spec = c.spec;
      console.log(`Projet « ${p.name} » (${demo})${c.missing.length ? `, ${c.missing.length} photo(s) absente(s) du dépôt` : ""}`);
    } catch (e) { console.log(`Projet ${demo} non créé : ${String((e as Error).stack ?? e).slice(0, 400)}`); continue; }
  }
  ajouter(cle, user, p.id);
  if (spec) clients[cle].spec = spec;
}
// 3. Celui qui vient de payer et n'a encore rien, celui qui n'a pas d'abonnement, et l'administration.
const nouveau = await compte("nouveau", "Lucie Perrin"), visiteur = await compte("visiteur", "Marc Vidal", { paye: false }), admin = await compte("admin", "Administration d'essai", { role: "admin" });
run("UPDATE users SET password_hash=? WHERE id IN (?,?,?)", hash, nouveau.id, visiteur.id, admin.id);

const contexte: Contexte = { clients, repo: REPO, dir, db, fr, J, jours: (n) => now() + n * 86_400_000 };
const dossier = path.join(REPO, "scripts/essai-client/donnees");
for (const f of fs.readdirSync(dossier).filter((x) => x.endsWith(".mts")).sort()) {
  try { await (await import(path.join(dossier, f)) as { remplir: (c: Contexte) => Promise<void> }).remplir(contexte); console.log(`Données : ${f}`); }
  catch (e) { console.log(`Données ${f} : ${String((e as Error).stack ?? e).slice(0, 600)}`); }
}
// Le nouveau cerveau et toutes les étapes, pour voir le Studio tel qu'il sera ; sans clé, SINA ne répond pas ici.
setSetting("sina.etapes_ouvertes", JSON.stringify([9, 10, 11, 12, 13]));
for (const c of Object.values(clients)) { try { threadFor(c.user as never, c.pid); } catch { /* le fil s'ouvrira à la première visite */ } }

fs.writeFileSync(path.join(dir, "essai.json"), JSON.stringify({ port, origine: `http://localhost:${port}`, motDePasse: PASSWORD, admin: admin.email, nouveau: nouveau.email, visiteur: visiteur.email, clients: Object.fromEntries(Object.values(clients).map((c) => [c.cle, { email: c.email, projet: c.pid, nom: c.nom, business: c.business }])) }, null, 2));
console.log(`Studio d'essai prêt : ${Object.values(clients).map((c) => `${c.cle} (${c.nom})`).join(", ")}. Mot de passe de tous les comptes : ${PASSWORD}`);
if (process.env.ESSAI_SEULEMENT) { void all; process.exit(0); }

const commun = { ...process.env, APP_URL: `http://localhost:${port}`, NEXT_TELEMETRY_DISABLED: "1" } as Record<string, string>;
const web = spawn(process.execPath, [path.join(REPO, "node_modules/next/dist/bin/next"), process.env.ESSAI_NEXT ?? "dev", "-p", String(port), "-H", process.env.SITES_DOMAIN ? "localhost" : "127.0.0.1"], { cwd: REPO, env: { ...commun, NODE_OPTIONS: `${/max-old-space-size=\d+/.exec(process.env.NODE_OPTIONS ?? "")?.[0].replace(/^/, "--") ?? "--max-old-space-size=4096"}${process.env.ESSAI_JOUR ? ` --require ${path.join(REPO, "scripts/essai-client/horloge.cjs")}` : ""}` }, stdio: "inherit" });
// Le travailleur de l'essai n'a aucune sortie vers Internet : aucune tâche ne peut coûter un centime.
const worker = process.env.ESSAI_WORKER ? spawn(path.join(REPO, "node_modules/.bin/tsx"), ["worker/index.ts"], { cwd: REPO, env: { ...commun, WORKER_CONCURRENCY: "2", HTTPS_PROXY: "http://127.0.0.1:9", HTTP_PROXY: "http://127.0.0.1:9", https_proxy: "http://127.0.0.1:9", http_proxy: "http://127.0.0.1:9" }, stdio: "inherit" }) : null;
console.log(`http://localhost:${port} : aucune clé, aucun réseau, aucune dépense.`);
const arreter = () => { web.kill(); worker?.kill(); };
process.on("SIGTERM", arreter); process.on("SIGINT", arreter);
web.on("exit", (c) => { worker?.kill(); process.exit(c ?? 0); });
