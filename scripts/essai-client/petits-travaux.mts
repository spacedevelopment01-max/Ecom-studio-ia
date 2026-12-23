/**
 * CHAQUE CRÉATION PAYANTE VA AU BOUT À SON PRIX ANNONCÉ (23 décembre 2026 ; vu à l'écran : une seule partie à ajouter au site s'arrêtait au
 * milieu pour redemander un accord). Lance un par un les gestes payants de SINA sur un client inventé, avec la doublure et des dépenses
 * réalistes, puis dit pour chacun : le prix annoncé, ce qu'il a pris, et s'il s'est arrêté en route. Aucun appel réel, aucune dépense.
 *
 *   ESSAI_DIR=<une base gardée, hors dépôt> npx tsx --tsconfig tsconfig.json scripts/essai-client/petits-travaux.mts [geste,geste]
 *   CARTES=1 : seulement ce qu'il lirait sur chaque carte d'accord, sans rien lancer. DETAIL=1 : chaque appel de chaque tâche.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const REPO = process.cwd(), source = path.resolve(process.env.ESSAI_DIR ?? "");
if (!process.env.PETITS_TRAVAUX) {
  if (!process.env.ESSAI_DIR || source.startsWith(REPO + path.sep) || !fs.existsSync(path.join(source, "studio.db"))) throw new Error("ESSAI_DIR : un dossier hors dépôt gardé par GARDER_LA_BASE.");
  const copie = fs.mkdtempSync(path.join(path.dirname(source), "petits-travaux-")); fs.cpSync(source, copie, { recursive: true });
  const vides = Object.fromEntries(["STUDIO_ANTHROPIC_KEY", "ANTHROPIC_AUTH_TOKEN", "DASHSCOPE_API_KEY", "FAL_KEY", "GOOGLE_API_KEY", "GEMINI_API_KEY", "PIXABAY_API_KEY", "PEXELS_API_KEY", "ELEVENLABS_API_KEY", "HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy"].map((k) => [k, ""]));
  const r = spawnSync(path.join(REPO, "node_modules/.bin/tsx"), ["--tsconfig", "tsconfig.json", process.argv[1], ...process.argv.slice(2)], { cwd: REPO, stdio: "inherit", env: { ...process.env, ...vides, PETITS_TRAVAUX: "1", DATA_DIR: copie, ANTHROPIC_API_KEY: "doublure", OPENAI_API_KEY: "doublure", APP_SECRET: "x".repeat(64), STUDIO_SYNA_AGENT: "1", DOUBLURE_DEPENSE: "reelle", DOUBLURE_IMAGE_MS: "5", NODE_OPTIONS: `--max-old-space-size=3072 --import=${path.join(REPO, "scripts/essai-client/doublure.mjs")}` } });
  if (!process.env.GARDER) fs.rmSync(copie, { recursive: true, force: true });
  process.exit(r.status ?? 1);
}

const { all, one, run } = await import("@/lib/db"), { runWithLang } = await import("@/lib/i18n-server"), { runForUser } = await import("@/lib/ai/access"), { withTrace, selonLaCharge } = await import("@/lib/ai/trace"), { borneDuStudioDe } = await import("@/lib/ai/borne-du-studio");
const { annonceDe, avecLaDepenseAnnoncee, claimNext, completeJob, failJob, getJob, JobContext } = await import("@/lib/jobs"), { attendreLAccordDeLaTache } = await import("@/lib/syna-agent/depense-annoncee"), { jobSpentMicro } = await import("@/lib/syna-agent/budget");
const { TOOL_LIST } = await import("@/lib/syna-agent/tools"), { handlers, HANDLER_TYPES } = await import("../../worker/handlers");
run("INSERT INTO settings(key,value,updated_at) VALUES('ai.prices.checkedAt',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", String(Date.now()), Date.now());
const p = one<{ id: string; user_id: string; name: string; business_type: string }>("SELECT id,user_id,name,business_type FROM projects LIMIT 1")!, cid = one<{ id: string }>("SELECT id FROM agent_conversations WHERE project_id=? ORDER BY updated_at DESC LIMIT 1", p.id)!.id;
const fr = <T,>(f: () => Promise<T> | T): Promise<T> => runWithLang({ ui: "fr", content: "fr" } as never, async () => f());
/** Un passage de SINA, avec l'accord du client déjà donné pour ce geste. */
const passage = (tool: string, args: unknown) => { const id = `petit-${Math.random().toString(36).slice(2)}`, t = Date.now(); run("INSERT INTO syna_runs(id,conversation_id,user_id,project_id,request_id,status,step,pending_json,waiting_jobs,created_at,updated_at) VALUES(?,?,?,?,?,'running',1,?,'[]',?,?)", id, cid, p.user_id, p.id, id, JSON.stringify({ tool, args, approved: 1 }), t, t); return { user: one("SELECT * FROM users WHERE id=?", p.user_id), projectId: p.id, conversationId: cid, runId: id, attachment: () => null } as never; };
const { accepterConditions } = await import("@/lib/atelier/service"), { fileMetadataFingerprint } = await import("@/lib/library-local-change"), { getAsset } = await import("@/lib/library"), { setStep, updateJourney } = await import("@/lib/syna-agent/journey"), { listProducts } = await import("@/lib/products/catalog");
accepterConditions(p.user_id); updateJourney(cid, (x) => { for (const k of [6, 7, 8]) setStep(x, k as never, "done"); });
const produit = p.business_type === "services" ? null : listProducts(p.id)[0]?.data.title ?? null;
const photo = one<{ id: string }>("SELECT id FROM assets WHERE project_id=? AND deleted_at IS NULL AND mime LIKE 'image/%' AND COALESCE(role,'') NOT LIKE '%logo%' ORDER BY CASE role WHEN 'product' THEN 0 WHEN 'original' THEN 1 ELSE 2 END, created_at LIMIT 1", p.id)?.id ?? null;
const eur = (m: number) => `${(m / 1e6).toFixed(3).replace(".", ",")} €`;

/** Un geste, tel que SINA l'écrit. */
const GESTES: Record<string, Record<string, unknown>[]> = {
  "images.demander": [{ demande: "une table dressée le soir, près d'une fenêtre", format: "4:5" }],
  "images.edit": photo ? [{ assetId: photo, version: fileMetadataFingerprint(getAsset(photo)!), instruction: "enlève l'objet posé à droite" }] : [],
  "images.generate": [{ topic: "une scène du matin", aspect: "1:1", count: 1, allowGenerate: true, noStock: true }],
  "atelier.creer": photo ? [{ geste: "fond", mode: "sina", assetId: photo, mots: "un mur clair" }, { geste: "retirer", mode: "sina", assetId: photo, mots: "le vase" }, { geste: "carre", mode: "sina", assetId: photo }, { geste: "story", mode: "sina", assetId: photo }, ...(produit ? [{ geste: "scene", mode: "sina", produit, mots: "au soleil du matin" }] : [])] : [],
  "images.corriger": photo ? [{ images: [photo], textes: [{ avant: "690 €", apres: "720 €" }] }] : [],
  "posts.plan": [{}, { redo: "des idées plus gaies, moins de phrases" }], "posts.create": [{ networks: ["instagram"], groups: [1] }, { networks: ["instagram", "facebook"], groups: [2, 3] }], "ads.create": [{ platforms: ["meta_feed"], count: 1 }, { platforms: ["meta_feed", "meta_story"], count: 2 }],
  "blog.write": [{ topic: "Bien choisir avant de commander", brief: "Ce qu'il faut regarder, dans l'ordre." }],
  "google.avis": [{ auteur: "Léa", texte: "Très bien reçue, je reviendrai.", note: 5, signature: "L'équipe" }],
  "logo.ameliorer": [{ esquisses: [2], demande: "un peu plus fin" }, { esquisses: [2, 5], demande: "garde l'idée, plus lisible" }, { demande: "un trait plus fin", versions: 1 }, { demande: "un trait plus fin", versions: 3 }], "logo.choisir": [{ esquisses: [2] }], "logo.couleurs": [{ esquisse: 2, demande: "en bleu nuit" }], "logo.autre": [{ esquisse: 3 }], "logo.pistes": [{}],
  "angles.propose": [{ redo: "un angle pour ceux qui offrent, plus chaleureux" }], "gallery.create": produit ? [{ product: produit, images: [{ kind: "seul", scene: "seul, de trois quarts, sur un fond clair et une lumière douce" }], keepOwn: true, people: false }, { product: produit, images: [{ kind: "seul", scene: "seul, de trois quarts, sur un fond clair et une lumière douce" }, { kind: "chez-soi", scene: "dans un salon clair, le matin, près d'une fenêtre" }, { kind: "contenu", scene: "ce qui arrive dans le carton, posé à plat sur du lin" }], keepOwn: true, people: false }] : [], "brand.finish": [{ redo: ["post0"] }, { redo: ["hero"] }, {}], "identity.images": [{ keys: ["A"], images: ["planche"] }],
};
const voulus = process.argv[2]?.split(",") ?? Object.keys(GESTES), rapport: string[] = [];
/** L'atelier du Studio : chaque tâche avec sa trace, ses plafonds et le prix annoncé ; les reprises de parole de SINA ne sont pas jouées. */
async function travailler(faites: { type: string; id: string; etat: string; pris: number; annonce: number | null; dit?: string }[]) {
  for (let i = 0; i < 40; i++) {
    const job = claimNext(HANDLER_TYPES); if (!job) return;
    if (job.type === "syna.agent") { run("UPDATE jobs SET status='done', finished_at=? WHERE id=?", Date.now(), job.id); continue; }
    const c = new JobContext(job), pl = c.payload as { costCapMicro?: number };
    let dit = "";
    try { const r = await fr(() => runForUser(job.user_id, () => withTrace({ jobId: job.id, projectId: job.project_id, costCapMicro: pl.costCapMicro, studioCapMicro: borneDuStudioDe(c.payload), annonceMicro: annonceDe(c.payload) } as never, (() => selonLaCharge(c.payload as never, () => handlers[job.type](c))) as never), "normal", job.project_id ?? null)); if (!attendreLAccordDeLaTache(job.id)) await fr(() => completeJob(job.id, r)); }
    catch (e) { dit = String((e as Error)?.message ?? e).slice(0, 220); if (!attendreLAccordDeLaTache(job.id)) await fr(() => failJob(getJob(job.id) ?? job, e)); }
    const s = getJob(job.id)!; faites.push({ type: job.type, id: job.id, etat: s.status, pris: jobSpentMicro(job.id), annonce: annonceDe(c.payload) ?? null, ...(dit ? { dit } : {}) });
    if (s.status === "queued") run("UPDATE jobs SET status='failed' WHERE id=?", job.id);
  }
}
for (const nom of voulus) for (const args of GESTES[nom] ?? []) {
  const t = (TOOL_LIST as unknown as { name: string; estimate?: (c: never, a: never) => unknown; run: (c: never, a: never) => unknown }[]).find((x) => x.name === nom); if (!t) { rapport.push(`${nom} : inconnu`); continue; }
  const faites: Parameters<typeof travailler>[0] = [], titre = `${nom} ${JSON.stringify(args).slice(0, 70)}`;
  try {
    // Des arguments mal formés seraient un défaut du banc, jamais du Studio : dits tout de suite, comme SINA les verrait refusés.
    const lus = (t as unknown as { args: { safeParse: (a: unknown) => { success: boolean; data?: unknown; error?: { issues: { path: unknown[]; message: string }[] } } } }).args.safeParse(args);
    if (!lus.success) { rapport.push(`banc   ${titre} : arguments mal formés (${lus.error!.issues.slice(0, 3).map((i) => `${i.path.join(".")} ${i.message}`).join(" ; ")})`); console.log(rapport.at(-1)); continue; }
    // La doublure invente des noms de produits dans le plan des publications : le vrai (ou aucun, pour des services) prend leur place.
    if (nom === "posts.create") updateJourney(cid, (x) => { if (x.posts) x.posts.groups = x.posts.groups.map((g) => ({ ...g, product: produit })) as never; });
    const ctx = passage(nom, args), q = (await fr(() => t.estimate?.(ctx, args as never))) as { probableMicro?: number; maxMicro: number; label?: string } | undefined;
    if (process.env.CARTES) { console.log(`${titre}\n      « ${q?.label ?? "sans carte"} » : ${eur(q?.probableMicro ?? 0)}`); continue; }
    const r = await fr(() => avecLaDepenseAnnoncee(q?.probableMicro ?? q?.maxMicro ?? null, () => t.run(ctx, args as never))) as { ok: boolean; summary: string; jobs?: string[] };
    await travailler(faites);
    const arret = faites.filter((f) => f.etat === "paused"); for (const f of arret) run("UPDATE jobs SET status='cancelled', finished_at=? WHERE id=?", Date.now(), f.id);
    rapport.push(`${arret.length ? "ARRÊT " : r.ok ? "ok    " : "refusé"} ${titre} : annoncé ${eur(q?.probableMicro ?? 0)}, au plus ${eur(q?.maxMicro ?? 0)} ; ${faites.map((f) => `${f.type} ${f.etat} pris ${eur(f.pris)}${f.dit ? ` (${f.dit})` : ""}`).join(" ; ") || String(r.summary).slice(0, 200)}`);
  } catch (e) { rapport.push(`erreur ${titre} : ${String((e as Error)?.message ?? e).slice(0, 260)}`); }
  console.log(rapport.at(-1));
  // DETAIL=1 : chaque appel de la tâche, ce qu'il a réservé et ce qu'il a pris.
  if (process.env.DETAIL) for (const f of faites) { let somme = 0; for (const x of all<{ amount: number; actual: number | null; model: string; task: string; status: string }>("SELECT amount, actual, model, task, status FROM ai_reservations WHERE job_id=? ORDER BY rowid", f.id)) { console.log(`         déjà ${eur(somme)} + réserve ${eur(x.amount)} = ${eur(somme + x.amount)} ; pris ${eur(x.actual ?? 0)} ; ${x.task} ${x.model} ${x.status}`); somme += x.actual ?? 0; } console.log(`         ${all<{ step: string }>("SELECT step FROM ai_calls WHERE job_id=? ORDER BY created_at", f.id).map((x) => x.step).join(" | ")}`); }
}
process.exit(0);
