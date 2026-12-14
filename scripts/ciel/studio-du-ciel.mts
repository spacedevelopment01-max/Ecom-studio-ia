/**
 * Le Studio du ciel : un Studio local, sans aucune clé de fournisseur ni appel à l'IA, rempli de clients inventés pour
 * voir et capturer le ciel (constellation en construction et livrée, ciel partagé, projet verrouillé, projet ouvert en
 * visite). Les données sont écrites dans un dossier hors dépôt ; rien n'est envoyé nulle part.
 *
 * Usage : CIEL_DIR=<dossier hors dépôt> CIEL_PORT=3494 npx tsx --tsconfig tsconfig.json scripts/ciel/studio-du-ciel.mts
 * (puis node scripts/ciel/captures.mjs <dossier> <sortie>).
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";

const REPO = process.cwd();
const dir = path.resolve(process.env.CIEL_DIR!);
const port = Number(process.env.CIEL_PORT ?? 3494);
fs.mkdirSync(dir, { recursive: true });
const secretFile = path.join(dir, "app-secret.txt");
if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, randomBytes(32).toString("hex"));
for (const k of ["STUDIO_ANTHROPIC_KEY", "ANTHROPIC_API_KEY", "OPENAI_API_KEY", "DASHSCOPE_API_KEY", "FAL_KEY", "GOOGLE_API_KEY", "PIXABAY_API_KEY", "ANTHROPIC_BASE_URL"]) delete process.env[k];
process.env.DATA_DIR = dir;
process.env.APP_SECRET = fs.readFileSync(secretFile, "utf8").trim();
process.env.STUDIO_SYNA_AGENT = "1";

const PASSWORD = "Ciel-fictif-2026";
const { one, run, id } = await import(`${REPO}/src/lib/db`);
const { account, project } = await import(`${REPO}/tests/conversation209-fixtures`);
const { threadFor } = await import(`${REPO}/src/lib/syna-agent/thread`);
const J = await import(`${REPO}/src/lib/syna-agent/journey`);
const { createProduct, ensureProductTables } = await import(`${REPO}/src/lib/products/catalog`);
ensureProductTables();
const { ensureSiteTables } = await import(`${REPO}/src/lib/sites/store`);
const { ensureMaintenanceTables } = await import(`${REPO}/src/lib/sites/maintenance`);
const { cleDuProjet } = await import(`${REPO}/src/lib/ciel/ciel-commun`);
const bcrypt = createRequire(REPO + "/")("bcryptjs");

const JOUR = 86_400_000, maintenant = Date.now();
async function compte(email: string, nom: string) {
  const had = one<{ id: string }>("SELECT id FROM users WHERE email=?", email);
  if (had) return one<any>("SELECT * FROM users WHERE id=?", had.id);
  const u = await account(true);
  run("UPDATE users SET name=?, email=?, password_hash=? WHERE id=?", nom, email, await bcrypt.hash(PASSWORD, 10), u.id);
  return one<any>("SELECT * FROM users WHERE id=?", u.id);
}
function projet(u: any, nom: string, secteur: string, marque: Record<string, unknown> | null, business: "products" | "services" = "products") {
  const deja = one<{ id: string }>("SELECT id FROM projects WHERE user_id=? AND name=?", u.id, nom);
  if (deja) return deja.id;
  // Un abonnement par projet : le client qui a déjà un projet reçoit un second abonnement fictif (sans paiement).
  if (one("SELECT 1 FROM projects WHERE user_id=?", u.id)) {
    const modele = one<Record<string, unknown>>("SELECT * FROM subscriptions WHERE owner_user_id=? LIMIT 1", u.id)!;
    const cols = Object.keys(modele), ligne = { ...modele, user_id: `ciel-abo-${id()}`, project_id: null };
    run(`INSERT INTO subscriptions(${cols.join(",")}) VALUES(${cols.map(() => "?").join(",")})`, ...cols.map((k) => (ligne as Record<string, unknown>)[k]));
  }
  const pid = project(u, business) as string;
  run("UPDATE projects SET name=?, sector=?, brand_json=? WHERE id=?", nom, secteur, JSON.stringify(marque ?? {}), pid);
  return pid;
}
/** Le parcours : chaque repère interne (0 à 13) avec son état et sa date. */
function parcours(u: any, pid: string, etats: Record<number, ["done" | "doing" | "review" | "skipped" | "todo", number?]>, sansAngle = false) {
  const cid = threadFor(u, pid);
  // Le fil est celui qui a créé le projet (sinon le Studio le prend pour un projet existant, hors parcours).
  run("UPDATE agent_conversations SET created_at=(SELECT created_at FROM projects WHERE id=?) WHERE id=?", pid, cid);
  J.updateJourney(cid, (j: any) => {
    for (const [n, [status, at]] of Object.entries(etats)) j.steps[Number(n)] = { status, ...(at ? { at } : {}) };
    if (sansAngle) j.sansAngle = { at: maintenant, mots: "Pas d'angle pour l'instant" };
  });
}

// ——— Le client principal : un projet en construction, un projet livré ———
const client = await compte("ciel-client@example.com", "Cliente du ciel (fictive)");
const brume = projet(client, "Brume", "artisanat", { name: "Brume", tagline: "La lumière qui reste.", palette: { primary: "#C9805A", secondary: "#F4E6D8", dark: "#3B2A20" } });
parcours(client, brume, { 0: ["done", maintenant - 3 * JOUR], 1: ["done", maintenant - 2 * JOUR], 2: ["done", maintenant - 2 * JOUR], 3: ["review", maintenant - JOUR] });
if (!one("SELECT 1 FROM studio_products WHERE project_id=?", brume)) for (const t of ["Bougie au cèdre", "Bougie figue et mousse", "Coffret trois bougies"]) createProduct(brume, { title: t, status: "active" } as never);

const cree = maintenant - 368 * JOUR;
const ondee = projet(client, "Ondée", "beaute", { name: "Ondée", tagline: "L'eau douce de la peau.", palette: { primary: "#4F8FA8", secondary: "#E6F2F5", dark: "#183844" } });
run("UPDATE projects SET created_at=?, store_url='https://ondee.example' WHERE id=?", cree, ondee);
const d = (jours: number) => cree + jours * JOUR;
parcours(client, ondee, {
  0: ["done", d(1)], 1: ["done", d(4)], 2: ["done", d(5)], 3: ["done", d(6)], 4: ["skipped"], 5: ["done", d(9)], 6: ["done", d(14)], 8: ["done", d(16)],
  7: ["done", maintenant - 3 * JOUR], 9: ["done", d(30)], 11: ["done", d(32)], 12: ["done", d(35)], 10: ["done", d(60)], 13: ["done", d(90)],
}, true);
if (!one("SELECT 1 FROM studio_products WHERE project_id=?", ondee)) for (const t of ["Sérum à l'eau de rose", "Crème nuit", "Huile de bain", "Brume visage", "Baume des lèvres"]) createProduct(ondee, { title: t, status: "active" } as never);
if (!one("SELECT 1 FROM jobs WHERE project_id=?", ondee)) {
  const tache = (type: string, at: number) => run("INSERT INTO jobs(id,user_id,project_id,type,label,status,run_at,created_at,updated_at,finished_at) VALUES(?,?,?,?,?,'done',?,?,?,?)", id(), client.id, ondee, type, type, at, at, at, at);
  for (let m = 0; m < 12; m++) for (let k = 0; k < 2 + ((m * 5) % 9); k++) tache("image.ai_post", cree + (m * 30 + 3 + k) * JOUR);
}
ensureSiteTables();
ensureMaintenanceTables();
if (!one("SELECT 1 FROM site_requests WHERE project_id=?", ondee)) {
  for (const h of [30, 5]) run("INSERT INTO site_requests(id,project_id,publication_id,hostname,page,fields,email,created_at,notified,kind) VALUES(?,?,?,?,?,?,?,?,?,?)", id(), ondee, "pub", "ondee.example", "/contact", "{}", null, maintenant - h * 3600_000, "[]", "contact");
  for (let j = 1; j <= 35; j++) run("INSERT OR REPLACE INTO site_traffic(project_id, day, requests, bytes) VALUES(?,?,?,0)", ondee, new Date(maintenant - j * JOUR).toISOString().slice(0, 10), j <= 7 ? 140 : 60);
}

// ——— Les autres clients : des projets verrouillés (par défaut), un projet ouvert aux visites, un projet en pause ———
const autres: [string, string, string, boolean, boolean][] = [
  ["Copeau", "batiment", "#B7864F", true, false],
  ["Projet A", "batiment", "#6A8F5B", false, false], ["Projet B", "artisanat", "#9E6BB5", false, false], ["Projet C", "restauration", "#D4573B", false, false],
  ["Projet D", "alimentation", "#E0A43B", false, true], ["Projet E", "mode", "#2E2E2E", false, false], ["Projet F", "coaching", "#3BA37A", false, false],
  ["Projet G", "conseil", "#3B5BD4", false, false], ["Projet H", "maison", "#B5806B", false, false], ["Projet I", "beaute", "#E08AA8", false, false],
];
let copeau = "";
for (const [i, [nom, secteur, couleur, ouvert, pause]] of autres.entries()) {
  const u = await compte(`ciel-autre${i}@example.com`, `Autre client ${i} (fictif)`);
  const pid = projet(u, nom, secteur, { name: nom, tagline: nom === "Copeau" ? "Le bois qui reste." : null, palette: { primary: couleur } }, secteur === "batiment" || secteur === "coaching" || secteur === "conseil" ? "services" : "products");
  const fini = 1 + ((i * 3) % 12);
  const etats: Record<number, ["done" | "doing", number]> = {};
  for (let n = 0; n <= 13; n++) if (n < fini) etats[n] = ["done", maintenant - (20 - n) * JOUR]; else if (n === fini) etats[n] = ["doing", maintenant];
  parcours(u, pid, etats);
  run("UPDATE projects SET ciel_ouvert=?, status=?, store_url=? WHERE id=?", ouvert ? 1 : 0, pause ? "paused" : "draft", ouvert ? "https://copeau.example" : null, pid);
  if (nom === "Copeau") copeau = pid;
}

fs.writeFileSync(path.join(dir, "ciel.json"), JSON.stringify({ port, password: PASSWORD, client: client.email, brume, ondee, copeau: cleDuProjet(copeau) }, null, 2));
console.log("Studio du ciel prêt :", { brume, ondee, copeau: cleDuProjet(copeau) });

const origin = `http://localhost:${port}`;
const web = spawn(process.execPath, [path.join(REPO, "node_modules/next/dist/bin/next"), process.env.CIEL_NEXT ?? "dev", "-p", String(port), "-H", "127.0.0.1"], { cwd: REPO, env: { ...process.env, APP_URL: origin, NEXT_TELEMETRY_DISABLED: "1", NODE_OPTIONS: "--max-old-space-size=6144" } as Record<string, string>, stdio: "inherit" });
console.log(`Studio du ciel : ${origin} — sans aucune clé, aucun appel à l'IA.`);
const stop = () => web.kill();
process.on("SIGTERM", stop); process.on("SIGINT", stop);
web.on("exit", (c) => process.exit(c ?? 0));
