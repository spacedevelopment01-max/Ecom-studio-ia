/**
 * OUVRIR LE STUDIO SUR CE QU'UN PARCOURS ENTIER A CRÉÉ (22 décembre 2026). Les deux parcours (`tests/parcours-entier.test.ts`,
 * `tests/parcours-services.test.ts`) mènent un client inventé du premier mot à son quotidien ; on regarde ensuite chaque écran tel qu'il
 * le voit, avec tout ce que SINA a fait pour lui. Aucune clé, aucun réseau, aucune dépense.
 *
 *   GARDER_LA_BASE=<dossier hors dépôt> npx vitest run tests/parcours-entier.test.ts
 *   ESSAI_DIR=<le même> ESSAI_PORT=3501 ESSAI_CLE=fauteuil npx tsx --tsconfig tsconfig.json scripts/essai-client/parcours.mts
 *
 * DOUBLURE_SITE=fauteuil ou plombier (avec DOUBLURE=1) : le site dessiné se fait en entier, par la conversation et l'onglet Boutique, joué par
 * `atelier-du-site.mts`. La base gardée s'arrête alors avant le site (npx vitest run … -t "il fait connaissance|…|son activité").
 *
 * DOUBLURE=1 : le Studio d'un client abonné, IA allumée, mais jouée par `doublure.mjs` (aucun appel, aucune dépense), avec ses tâches de
 * fond. Chaque bouton payant se montre avec son prix, se lance et finit.
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const REPO = process.cwd(), dir = path.resolve(process.env.ESSAI_DIR ?? ""), port = Number(process.env.ESSAI_PORT ?? 3501), cle = process.env.ESSAI_CLE ?? "client";
if (!process.env.ESSAI_DIR || dir.startsWith(REPO + path.sep) || !fs.existsSync(path.join(dir, "studio.db"))) throw new Error("ESSAI_DIR : le dossier hors dépôt gardé par GARDER_LA_BASE.");
const vides = Object.fromEntries(["STUDIO_ANTHROPIC_KEY", "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENAI_API_KEY", "DASHSCOPE_API_KEY", "FAL_KEY", "GOOGLE_API_KEY", "GEMINI_API_KEY", "PIXABAY_API_KEY", "PEXELS_API_KEY", "ELEVENLABS_API_KEY", "HTTPS_PROXY", "HTTP_PROXY", "ALL_PROXY", "https_proxy", "http_proxy", "all_proxy", "NODE_USE_ENV_PROXY"].map((k) => [k, undefined]));
const MOT_DE_PASSE = "Essai-invente-2026", requis = createRequire(REPO + "/"), Base = requis("better-sqlite3"), db = new Base(path.join(dir, "studio.db"));
const p = db.prepare("SELECT id, user_id, name, business_type FROM projects ORDER BY updated_at DESC").all() as { id: string; user_id: string; name: string; business_type: string }[];
const clients: Record<string, { email: string; projet: string; nom: string; business: string }> = {};
// Une base rouverte : l'ordre des projets a pu changer, chaque adresse est libérée avant d'être redonnée.
for (const x of p) db.prepare("UPDATE users SET email=? WHERE id=?").run(`${x.user_id}@attente.test`, x.user_id);
p.forEach((x, i) => {
  const c = i ? `${cle}${i + 1}` : cle, email = `${c}@essai.test`;
  db.prepare("UPDATE users SET email=?, password_hash=? WHERE id=?").run(email, requis("bcryptjs").hashSync(MOT_DE_PASSE, 8), x.user_id);
  clients[c] = { email, projet: x.id, nom: x.name, business: x.business_type === "services" ? "services" : "products" };
});
// Un Studio réglé : les prix des services ont été confirmés dans l'Administration (sans cela, toute création payante attend).
// Le modèle vidéo par défaut y est confirmé aussi : ses plans sont fabriqués par la doublure.
const regler = db.prepare("INSERT INTO settings(key,value,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at");
if (process.env.DOUBLURE === "1") {
  regler.run("ai.prices.checkedAt", String(Date.now()), Date.now());
  regler.run("ai.media.models", JSON.stringify({ "vertex:veo-3.1-lite-generate-001": { enabled: true, confirmedAt: Date.now() } }), Date.now());
}
db.close();
fs.writeFileSync(path.join(dir, "essai.json"), JSON.stringify({ port, origine: `http://localhost:${port}`, motDePasse: MOT_DE_PASSE, clients }, null, 1));
console.log(`Ouvert sur : ${Object.entries(clients).map(([k, v]) => `${k} (${v.nom})`).join(", ")}, http://localhost:${port}`);
const doublure = process.env.DOUBLURE === "1";
const joue = doublure ? { ANTHROPIC_API_KEY: "doublure", OPENAI_API_KEY: "doublure", PROVIDER_VERTEX_APIKEY: "doublure", NODE_OPTIONS: `--max-old-space-size=3072 --import=${path.join(REPO, "scripts/essai-client/doublure.mjs")}` } : {};
const commun = { ...process.env, ...vides, ...joue, DATA_DIR: dir, APP_SECRET: "x".repeat(64), APP_URL: `http://localhost:${port}`, STUDIO_SYNA_AGENT: "1", STUDIO_SYNA_SHELL: "1", NEXT_TELEMETRY_DISABLED: "1", SITES_DOMAIN: process.env.SITES_DOMAIN ?? "sites.test" } as NodeJS.ProcessEnv;
const worker = doublure ? spawn(path.join(REPO, "node_modules/.bin/tsx"), ["worker/index.ts"], { cwd: REPO, stdio: "inherit", env: { ...commun, WORKER_CONCURRENCY: "2" } }) : null;
const web = spawn(process.execPath, [path.join(REPO, "node_modules/next/dist/bin/next"), process.env.ESSAI_NEXT ?? "start", "-p", String(port), "-H", "127.0.0.1"], { cwd: REPO, stdio: "inherit", env: commun });
const arreter = () => { web.kill(); worker?.kill(); };
process.on("SIGTERM", arreter); process.on("SIGINT", arreter);
web.on("exit", (c) => { worker?.kill(); process.exit(c ?? 0); });
