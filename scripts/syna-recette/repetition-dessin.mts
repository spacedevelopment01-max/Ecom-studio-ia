/**
 * RÉPÉTITION GRATUITE DU SITE DESSINÉ, DU PREMIER DESSIN AU VRAI SITE, à faire avant tout essai payant (décision du propriétaire du
 * 20 novembre 2026, après quatre fautes vues seulement en dépensant : « résous les pannes avant de recommencer »).
 *
 * Tout tourne pour de vrai : les tâches de fond, les réservations d'argent et leurs deux arrêts (le plafond, le double de l'annonce), les
 * appels qui partent en même temps, les images écrites sur le disque, le contrôle des pages dans un vrai navigateur, le site posé. SAUF les
 * fournisseurs : la doublure (`scripts/essai-client/doublure.mjs`) répond à leur place, avec des longueurs et des coûts proches des vrais.
 * Aucun appel ne sort de la machine.
 *
 * 1. GARDER_LA_BASE=<dossier hors dépôt> npx vitest run tests/parcours-entier.test.ts -t "il fait connaissance|ses noms, ses esquisses|devant
 *    ses planches|sa marque choisie|ses trois angles|son activité"          (plombier : tests/parcours-services.test.ts, ses deux premiers essais)
 * 2. ESSAI_DIR=<le même> DOUBLURE_SITE=fauteuil npx tsx --tsconfig tsconfig.json scripts/syna-recette/repetition-dessin.mts [--sans-changement]
 *
 * Sortie : chaque temps avec son prix annoncé, ce qu'il a pris, sa durée, le moment où il a été le plus près d'un arrêt, et le résultat.
 */
import fs from "node:fs";
import path from "node:path";

if (!process.env.ESSAI_DIR || !fs.existsSync(path.join(process.env.ESSAI_DIR, "studio.db")) || !process.env.DOUBLURE_SITE) { console.error("usage : ESSAI_DIR=<base gardée> DOUBLURE_SITE=fauteuil|plombier npx tsx --tsconfig tsconfig.json scripts/syna-recette/repetition-dessin.mts"); process.exit(2); }
for (const k of ["STUDIO_ANTHROPIC_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL", "HTTPS_PROXY", "HTTP_PROXY", "ALL_PROXY", "https_proxy", "http_proxy", "all_proxy", "NODE_USE_ENV_PROXY", "FAL_KEY", "DASHSCOPE_API_KEY", "ELEVENLABS_API_KEY"]) delete process.env[k];
Object.assign(process.env, { DATA_DIR: path.resolve(process.env.ESSAI_DIR), APP_SECRET: "x".repeat(64), STUDIO_SYNA_AGENT: "1", ANTHROPIC_API_KEY: "doublure", OPENAI_API_KEY: "doublure" });
await import("../essai-client/doublure.mjs");

const { all, now, one, run } = await import("@/lib/db"), { loadProject } = await import("@/lib/projects"), { getTool } = await import("@/lib/syna-agent/registry"), { fr, travailler } = await import("../../tests/parcours-client");
const { addNotes } = await import("@/lib/syna-agent/fiche"), { siteDessine } = await import("@/lib/syna-agent/dessin/etat"), { setSetting } = await import("@/lib/settings"), { loadCustomTheme } = await import("@/lib/syna-agent/custom-theme/theme"), { SEUIL_DE_L_ANNONCE } = await import("@/lib/ai/trace");
await import("@/lib/syna-agent/loop");
setSetting("ai.prices.checkedAt", String(now()));
const p = one<{ id: string; user_id: string }>("SELECT id, user_id FROM projects ORDER BY updated_at DESC LIMIT 1")!, cid = one<{ id: string }>("SELECT id FROM agent_conversations WHERE project_id=? ORDER BY updated_at DESC LIMIT 1", p.id)!.id, user = one("SELECT * FROM users WHERE id=?", p.user_id);
addNotes(cid, [{ sujet: "envie du site", value: "Le calme du soir", portee: "site" }, { sujet: "preuves", value: "aucune pour l'instant", portee: "site" }] as never);
const eur = (m: number) => `${(m / 1e6).toFixed(3).replace(".", ",")} €`, outil = getTool("site.dessiner")!;

type Ligne = { task: string; amount: number; actual: number | null; created_at: number; settled_at: number | null; status: string };
/** Le moment où la tâche a été le plus près d'un arrêt : ce qui est payé, plus les réserves encore ouvertes, plus celle de l'appel qui part. */
function auPlusPres(l: Ligne[]): { engage: number; ouverts: number } {
  let pire = { engage: 0, ouverts: 0 };
  for (const x of l) { const ouverts = l.filter((y) => y !== x && y.created_at <= x.created_at && (y.settled_at ?? Infinity) > x.created_at), regles = l.filter((y) => y !== x && (y.settled_at ?? Infinity) <= x.created_at); const e = x.amount + ouverts.reduce((n, y) => n + y.amount, 0) + regles.reduce((n, y) => n + (y.actual ?? y.amount), 0); if (e > pire.engage) pire = { engage: e, ouverts: ouverts.length }; }
  return pire;
}
async function temps(nom: string, args: Record<string, unknown>) {
  const ctx = { user, projectId: p.id, conversationId: cid, runId: `repetition-${nom}-${Date.now()}`, natif: true, attachment: () => null } as never, est = await fr(() => outil.estimate!(ctx, args)), t0 = Date.now(), r = await fr(() => outil.run(ctx, args));
  if (!r.ok) { console.log(`${nom} : refusé : ${r.summary}`); process.exitCode = 1; return; }
  const jobId = r.jobs![0];
  // La dépense annoncée, comme la carte la donne à la tâche.
  run("UPDATE jobs SET payload=json_set(payload,'$.annonceMicro',?) WHERE id=?", est!.probableMicro, jobId);
  const faites = await travailler(async () => { throw new Error("SINA n'est pas appelée ici"); }), j = one<{ status: string; error: string | null; result: string | null }>("SELECT status, error, result FROM jobs WHERE id=?", jobId)!;
  const l = all<Ligne>("SELECT task, amount, actual, created_at, settled_at, status FROM ai_reservations WHERE job_id=? ORDER BY created_at", jobId), paye = l.reduce((n, x) => n + (x.actual ?? x.amount), 0), pres = auPlusPres(l), limite = Math.min(est!.maxMicro, est!.probableMicro! * SEUIL_DE_L_ANNONCE);
  console.log(`\n${nom.toUpperCase()} : ${j.status}${j.error ? ` (${j.error})` : ""}, ${Math.round((Date.now() - t0) / 1000)} s, ${l.length} appels\n  annoncé ${eur(est!.probableMicro!)}, pris ${eur(paye)}, plafond ${eur(est!.maxMicro)}, arrêt au double de l'annonce ${eur(est!.probableMicro! * SEUIL_DE_L_ANNONCE)}\n  au plus près d'un arrêt : ${eur(pres.engage)} engagés sur ${eur(limite)} (${Math.round((100 * pres.engage) / limite)} %), dont ${pres.ouverts} réserves d'appels partis en même temps${j.status === "done" ? "" : `\n  ${faites.map((x) => `${x.type}:${x.etat}`).join(" ")}`}`);
  if (j.status !== "done") process.exitCode = 1;
  return j.result ? JSON.parse(j.result) : null;
}
await temps("accueil", { temps: "accueil", consigne: "Le calme du soir." });
if (!process.argv.includes("--sans-changement")) await temps("changement", { retouches: "Sur les dessins, page « Accueil » : dis plutôt « Ta place à toi, le soir »" });
await temps("pages", { temps: "pages" });
const fait = await temps("site", { temps: "site" });
const t = loadCustomTheme(p.id), s = siteDessine(p.id);
console.log(`\n${loadProject(p.id).brand?.name} : ${t?.pages.length ?? 0} pages posées (${t?.pages.map((x) => `${x.label} ${x.sections.length}`).join(", ") ?? "aucune"}), ${s?.accueil.dessins.length ?? 0} dessins d'accueil et ${s?.pages?.liste.reduce((n, x) => n + x.dessins.length, 0) ?? 0} des autres pages.`);
if (fait) console.log(`Reste à régler : ${fait.reste?.join(" | ") || "rien"}\nÀ revoir : ${JSON.stringify(fait.aRevoir ?? [])}\nRegards : ${fait.regards?.map((x: { page: string; note: number | null }) => `${x.page} ${x.note ?? "non regardée"}`).join(", ")}`);
process.exit(process.exitCode ?? 0);
