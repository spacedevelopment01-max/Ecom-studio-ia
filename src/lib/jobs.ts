import { currentStrategyInputDigest } from "./marketing-strategy";
import { jobStrategy, strategyStamp } from "./strategy-consumption";
/**
 * File de tâches persistante (SQLite).
 *  - Exécution par le worker, indépendante du navigateur.
 *  - Bail (lease) renouvelé pendant l'exécution : une tâche abandonnée par un
 *    worker arrêté est reprise automatiquement.
 *  - Clé d'idempotence : une même demande n'est jamais mise deux fois en file.
 *  - Point de reprise (checkpoint) : une reprise ne refait pas — et ne repaie
 *    pas — les étapes déjà terminées.
 *  - Dépendances : une tâche attend que ses prérequis soient terminés.
 */
import os from "node:os";
import { createHash } from "node:crypto";
import { assertJobEntitlements } from "./job-entitlements";
import { all, id, json, logError, now, one, run, tx } from "./db";
import { redact } from "./redact";
import { jobLiveness } from "./job-liveness";
import { jobEstimate } from "./job-estimate";
import { contentLang, hasLangContext, L, userLang } from "./i18n-server";
import { pick } from "./i18n";
import { detailOutilManquant, friendlyToolError, outilManquant } from "./tool-errors";
import { defautDuService, erreurTechniqueDeLIA, panneDuStudio, phraseDeNouvelleTentative, phraseDeSinaApresUnePanne, phraseDuDefaut, phraseDuPlafond, type NatureDeLAppel } from "./ai/phrase-pour-le-client";
import { ouVoirLaTache } from "./suivi-taches";
import { messageAvecCause } from "./ai/erreur-reseau";
import { arreteeParLAnnonce, CostCapReached, withTrace } from "./ai/trace";
import { arreteeParLEssai, PlafondDeLEssaiAtteint } from "./ai/plafond-essai";
import { AsyncLocalStorage } from "node:async_hooks";
import { assertJobScope } from "./project-security";
import { accessScope } from "./access-scope";
import { HttpError } from "./auth";
import { rateTake } from "./rate-limit";

export type JobStatus = "queued" | "running" | "done" | "failed" | "cancelled" | "blocked" | "paused";

export type Job = {
  id: string;
  user_id: string;
  project_id: string | null;
  type: string;
  label: string;
  payload: string;
  status: JobStatus;
  progress: number;
  message: string;
  result: string | null;
  error: string | null;
  attempts: number;
  max_attempts: number;
  run_at: number;
  locked_by: string | null;
  locked_until: number | null;
  idempotency_key: string | null;
  parent_id: string | null;
  depends_on: string;
  checkpoint: string;
  created_at: number;
  updated_at: number;
  finished_at: number | null;
};

export type EnqueueInput = {
  userId: string;
  projectId?: string | null;
  type: string;
  label?: string;
  payload?: unknown;
  runAt?: number;
  maxAttempts?: number;
  idempotencyKey?: string;
  parentId?: string | null;
  dependsOn?: string[];
};

/**
 * LA DÉPENSE ANNONCÉE VOYAGE AVEC LA TÂCHE (26 novembre 2026) : le coût probable que la carte d'accord a montré au client.
 * Une tâche payante (avec son plafond) lancée sous `avecLaDepenseAnnoncee` le reçoit dans sa demande (`annonceMicro`) ; le
 * worker la suit avec (src/lib/ai/trace.ts, `DepassementDeLAnnonce`).
 */
const depenseAnnoncee = new AsyncLocalStorage<number>();
export const avecLaDepenseAnnoncee = <T>(annonceMicro: number | null | undefined, fn: () => T): T =>
  annonceMicro != null && Number.isFinite(annonceMicro) && annonceMicro > 0 ? depenseAnnoncee.run(Math.ceil(annonceMicro), fn) : fn();
/** La dépense annoncée enregistrée dans une tâche, sinon aucune. */
export function annonceDe(payload: unknown): number | undefined {
  const a = (payload as { annonceMicro?: unknown } | null)?.annonceMicro;
  return typeof a === "number" && Number.isFinite(a) && a > 0 ? a : undefined;
}
/**
 * Une tâche arrêtée par la dépense annoncée, qui attend l'accord du client pour continuer. `cause` « budget » : arrêtée
 * parce que son budget d'IA du mois ne suffisait plus pour la suite (30 novembre 2026) ; absente : le double de l'annonce.
 */
export type AttenteDAccord = { depenseMicro: number; annonceMicro: number; at: number; cause?: "budget" };
export function attenteDAccordDe(job: Pick<Job, "status" | "payload"> | null | undefined): AttenteDAccord | null {
  if (!job || job.status !== "paused") return null;
  const a = json<{ attenteAccord?: AttenteDAccord }>(job.payload, {}).attenteAccord;
  return a && typeof a.depenseMicro === "number" && typeof a.annonceMicro === "number" ? a : null;
}

export function enqueue(input: EnqueueInput): Job {
  assertJobScope(input);
  {
    const annonce = depenseAnnoncee.getStore(), pl = input.payload as { costCapMicro?: unknown; capMicro?: unknown; annonceMicro?: unknown } | null | undefined;
    const cap = pl?.costCapMicro ?? pl?.capMicro;
    if (annonce && pl && typeof pl === "object" && typeof cap === "number" && cap > 0 && pl.annonceMicro == null) input = { ...input, payload: { ...pl, annonceMicro: annonce } };
  }
  // La langue des contenus voyage avec la tâche (et ses sous-tâches) : choisie pour l'action ou celle du projet.
  if (input.projectId && hasLangContext() && !(input.payload && typeof input.payload === "object" && "lang" in (input.payload as object))) {
    input = { ...input, payload: { ...((input.payload as object) ?? {}), lang: contentLang() } };
  }
  if(input.projectId){const strategy=jobStrategy(input.projectId,input.type,input.payload);input={...input,payload:{...((input.payload as object)??{}),strategyVersion:strategy?.id??null,strategyInputDigest:strategy?currentStrategyInputDigest(input.projectId):null}};}
  const operationKey = input.idempotencyKey ? `job:v2:${createHash("sha256").update(JSON.stringify([input.userId, input.projectId ?? null, input.type, input.idempotencyKey])).digest("hex")}` : null;
  if (operationKey) {
    // Compatibilité des anciennes demandes, toujours dans le même compte, projet et type.
    const existing = one<Job>("SELECT * FROM jobs WHERE idempotency_key IN (?,?) AND user_id=? AND project_id IS ? AND type=?", operationKey, input.idempotencyKey!, input.userId, input.projectId ?? null, input.type);
    if (existing) return scopedDuplicate(existing,input);
  }
  assertJobEntitlements(input.type,input.projectId,input.payload);
  if(accessScope()?.kind==="http"&&!rateTake([{key:`job-submit:${input.userId}`,max:60,windowMs:60000}]))throw new HttpError(429,L("Trop de demandes rapprochées. Attendez une minute ; vos tâches existantes sont conservées.","Too many requests. Wait a minute; existing tasks are kept."),"job_submit_rate");
  const jid = id();
  const t = now();
  // ON CONFLICT : deux demandes simultanées avec la même clé renvoient la même tâche (au lieu d'une erreur 500).
  const ins = run(
    `INSERT INTO jobs (id, user_id, project_id, type, label, payload, status, run_at, max_attempts, idempotency_key, parent_id, depends_on, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(idempotency_key) DO NOTHING`,
    jid,
    input.userId,
    input.projectId ?? null,
    input.type,
    input.label ?? "",
    JSON.stringify(input.payload ?? {}),
    "queued",
    input.runAt ?? t,
    input.maxAttempts ?? 3,
    operationKey,
    input.parentId ?? null,
    JSON.stringify(input.dependsOn ?? []),
    t,
    t,
  );
  if (!ins.changes && operationKey) return scopedDuplicate(one<Job>("SELECT * FROM jobs WHERE idempotency_key = ?", operationKey)!,input);
  return getJob(jid)!;
}

/** Idempotency never returns a task belonging to another account, project or operation. */
function scopedDuplicate(job:Job,input:EnqueueInput):Job {
 if(job.user_id!==(input.userId??null)||job.project_id!==(input.projectId??null)||job.type!==input.type)throw new UserFacingError(L('Cette clé de demande est déjà utilisée pour une autre opération.','This request key is already used for another operation.'));
 return job;
}

export const getJob = (jid: string) => one<Job>("SELECT * FROM jobs WHERE id = ?", jid);

// Identifiant propre à chaque démarrage (un conteneur redémarré peut réutiliser le même nom d'hôte et le même pid).
export const WORKER_ID = `${os.hostname()}:${process.pid}:${Math.random().toString(36).slice(2, 8)}`;
export const LEASE_MS = 90_000;
/** Intervalle de renouvellement du bail pendant l'exécution d'une tâche (appels IA longs sans point d'avancement). */
export const LEASE_RENEW_MS = 30_000;

/** Tâches en cours d'exécution dans CE processus : jamais reprises par lui-même, même si leur bail a expiré. */
const inProcess = new Set<string>();
export function markRunning(jid: string) {
  inProcess.add(jid);
}
export function markFinished(jid: string) {
  inProcess.delete(jid);
}

/** Prolonge le bail d'une tâche tenue par ce worker (battement pendant l'exécution). */
export function renewLease(jid: string): boolean {
  return run("UPDATE jobs SET locked_until=? WHERE id=? AND locked_by=? AND status IN ('running','queued','paused')", now() + LEASE_MS, jid, WORKER_ID).changes === 1;
}

/**
 * Tâches courtes, sans IA, que le client attend devant l'écran (ex. appliquer le logo choisi) : servies AVANT les
 * longues tâches en file (création complète, série d'images), qui ne passent plus devant elles.
 */
export const QUICK_JOBS = ["brand.logo.v2.choose"] as const;

/** Réserve atomiquement la prochaine tâche prête dont les dépendances sont terminées (tâches courtes d'abord). */
export function claimNext(types?: string[]): (Job & { recovered?: boolean }) | null {
  return tx(() => {
    const t = now();
    const mine = [...inProcess];
    const candidates = all<Job>(
      `SELECT * FROM jobs
       WHERE ((status = 'queued' AND run_at <= ? AND (locked_until IS NULL OR locked_until < ?)) OR (status = 'running' AND locked_until < ?))
       ${types?.length ? `AND type IN (${types.map(() => "?").join(",")})` : ""}
       ${mine.length ? `AND id NOT IN (${mine.map(() => "?").join(",")})` : ""}
       ORDER BY CASE WHEN type IN (${QUICK_JOBS.map((q) => `'${q}'`).join(",")}) THEN 0 ELSE 1 END, run_at ASC LIMIT 200`,
      t,
      t,
      t,
      ...(types ?? []),
      ...mine,
    );
    for (const j of candidates) {
      const deps = json<string[]>(j.depends_on, []);
      if (deps.length) {
        const states = all<{ status: string; user_id: string; project_id: string | null }>(`SELECT status, user_id, project_id FROM jobs WHERE id IN (${deps.map(() => "?").join(",")})`, ...deps);
        if (states.length !== new Set(deps).size || states.some((s) => s.user_id !== j.user_id || s.project_id !== j.project_id)) {
          run("UPDATE jobs SET status='blocked', message=?, updated_at=? WHERE id=?", pick(userLang(j.user_id), "L'étape d'avant n'a pas abouti. Tout ce qui est fait est gardé.", "The step before didn't succeed. Everything done is kept."), t, j.id);
          continue;
        }
        // Prérequis en échec, annulé ou lui-même bloqué : la tâche est bloquée (visible), jamais en attente sans fin.
        if (states.some((s) => s.status === "failed" || s.status === "cancelled" || s.status === "blocked")) {
          run("UPDATE jobs SET status='blocked', message=?, updated_at=? WHERE id=?", pick(userLang(j.user_id), "Une étape préalable a échoué.", "A previous step failed."), t, j.id);
          continue;
        }
        if (states.some((s) => s.status !== "done")) continue;
      }
      const recovered = j.status === "running";
      // Reprise après interruption (worker arrêté ou tué) : bornée par le nombre d'essais. Une tâche qui tue le
      // worker à chaque fois (mémoire…) finit en échec visible au lieu de tourner en boucle « en cours » à jamais.
      if (recovered && j.attempts >= j.max_attempts) {
        const msg = pick(userLang(j.user_id), "Interrompue à répétition (le traitement s'est arrêté plusieurs fois avant la fin). Les étapes terminées sont gardées : « Réessayer » reprend à partir de là.", "Interrupted repeatedly (processing stopped several times before finishing). Completed steps are kept: \"Retry\" resumes from there.");
        run("UPDATE jobs SET status='failed', error=?, message=?, locked_by=NULL, locked_until=NULL, finished_at=?, updated_at=?, checkpoint=json_set(CASE WHEN json_valid(checkpoint) THEN checkpoint ELSE '{}' END,'$.failureCode',?) WHERE id=?", msg, msg.slice(0, 300), t, t, CODE_TACHE_COUPEE, j.id);
        continue;
      }
      run(
        "UPDATE jobs SET status='running', locked_by=?, locked_until=?, attempts=attempts+1, updated_at=?, message=? WHERE id=?",
        WORKER_ID,
        t + LEASE_MS,
        t,
        recovered ? pick(userLang(j.user_id), "Reprise après interruption…", "Resuming after an interruption…") : j.message || pick(userLang(j.user_id), "Démarrage…", "Starting…"),
        j.id,
      );
      return { ...getJob(j.id)!, recovered };
    }
    return null;
  });
}

/** Tâche encore en attente ou en cours, du même type et pour le même projet, dont la charge contient ces valeurs. */
export function pendingJob(projectId: string, type: string, match: Record<string, unknown> = {}): Job | null {
  const rows = all<Job>("SELECT * FROM jobs WHERE project_id = ? AND type = ? AND status IN ('queued','running','paused','blocked') ORDER BY created_at DESC", projectId, type);
  return rows.find((j) => { try { const p = JSON.parse(j.payload || "{}"); return Object.entries(match).every(([k, v]) => p[k] === v); } catch { return false; } }) ?? null;
}

export class JobCancelled extends Error {}
/**
 * Le bail de ce worker a expiré et un autre worker a repris la tâche : celui-ci s'arrête au prochain point
 * d'avancement, sans rien enregistrer, terminer ni remettre en file (aucun travail ni dépense en double).
 */
export class LeaseLost extends Error {}
/** Levée au prochain point d'avancement quand l'utilisateur met la tâche en pause. */
export class JobPaused extends Error {}

/** Contexte passé aux gestionnaires de tâches. */
export class JobContext {
  constructor(public job: Job) {}
  get payload() {
    return json<any>(this.job.payload, {});
  }
  get checkpoint() {
    return json<Record<string, any>>(this.job.checkpoint, {});
  }
  /** Met à jour l'avancement et prolonge le bail. Lève JobCancelled si annulée. */
  progress(p: number, message?: string) {
    const row = one<{ status: string; locked_by: string | null }>("SELECT status, locked_by FROM jobs WHERE id = ?", this.job.id);
    if (!row || row.status === "done" || row.status === "failed" || row.status === "blocked") throw new LeaseLost(L("Cette tâche n'est plus en cours.", "This task is no longer running."));
    if (row?.locked_by && row.locked_by !== WORKER_ID) throw new LeaseLost(L("Tâche reprise par un autre processus.", "Task taken over by another process."));
    if (row?.status === "cancelled") throw new JobCancelled(L("Tâche annulée.", "Task canceled."));
    if (row?.status === "paused") throw new JobPaused(L("Tâche mise en pause.", "Task paused."));
    // Pause puis reprise pendant que ce worker travaillait encore : il garde la main (aucun autre ne la prend
    // tant que le bail court) et poursuit, sans refaire ni repayer ce qui est en cours.
    if (row?.status === "queued" && row.locked_by === WORKER_ID) run("UPDATE jobs SET status='running' WHERE id=?", this.job.id);
    run(
      "UPDATE jobs SET progress=?, message=COALESCE(?, message), locked_until=?, updated_at=? WHERE id=? AND (locked_by IS NULL OR locked_by=?)",
      Math.max(0, Math.min(1, p)),
      message ?? null,
      now() + LEASE_MS,
      now(),
      this.job.id,
      WORKER_ID,
    );
  }
  /** Enregistre un point de reprise : utilisé pour ne pas refaire une étape coûteuse. */
  save(key: string, value: unknown) {
    const cp = { ...this.checkpoint, [key]: value };
    // Une réponse arrivée pendant pause/annulation peut encore être conservée tant que ce worker
    // détient son bail. Une tâche terminée ou un autre exécuteur ne sont jamais écrasés.
    const r = run("UPDATE jobs SET checkpoint=?, locked_until=?, updated_at=? WHERE id=? AND ((locked_by=? AND status IN ('running','queued','paused','cancelled')) OR (locked_by IS NULL AND status IN ('queued','running','paused') AND ? IS NULL))", JSON.stringify(cp), now() + LEASE_MS, now(), this.job.id, WORKER_ID, this.job.locked_by);
    if (!r.changes && one("SELECT 1 FROM jobs WHERE id = ?", this.job.id)) throw new LeaseLost(L("Tâche reprise par un autre processus.", "Task taken over by another process."));
    this.job.checkpoint = JSON.stringify(cp);
  }
  async step<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const cp = this.checkpoint;
    if (key in cp) return cp[key] as T;
    // Les appels aux fournisseurs faits pendant l'étape lui sont rattachés (trace des coûts par étape).
    const v = await withTrace({ jobId: this.job.id, projectId: this.job.project_id, step: key }, fn);
    // Arrêtée par la dépense annoncée (ou, dans un essai, par son plafond) pendant l'étape : son résultat, peut-être
    // incomplet, n'est jamais gardé comme point de reprise ; l'étape se refait à la reprise (les étapes finies avant
    // restent gardées).
    const arret = arreteeParLAnnonce(this.job.id) ?? arreteeParLEssai(this.job.id);
    if (arret) throw arret;
    this.save(key, v);
    return v;
  }
}

/** Le worker rend la main (pause ou annulation constatée) : une reprise peut alors être prise. */
export function releaseJob(jid: string) {
  run("UPDATE jobs SET locked_by=NULL, locked_until=NULL WHERE id=? AND locked_by=?", jid, WORKER_ID);
}

export function completeJob(jid: string, result: unknown) {
  const delivery = (result as { delivery?: { message?: string; state?: string; progress?:number; expected?:number;delivered?:number } } | null)?.delivery;
  const partial=delivery?.state==="partial";
  const progress=partial?Math.min(.95,Math.max(0,delivery.progress??(delivery.expected?((delivery.delivered??0)/delivery.expected):getJob(jid)?.progress??0))):1;
  const completed = run(
    "UPDATE jobs SET status='done', progress=?, result=?, error=NULL, locked_by=NULL, locked_until=NULL, message=?, finished_at=?, updated_at=? WHERE id=? AND ((status IN ('running','paused') AND (locked_by IS NULL OR locked_by=?)) OR (status='queued' AND locked_by=?))",
    progress,
    JSON.stringify(result ?? null),
    // Message au client porté par le résultat (ex. reprise débitée, annoncée en % du budget IA).
    delivery?.message ?? (typeof (result as { notice?: unknown } | null)?.notice === "string" ? `${L("Terminé", "Done")} · ${(result as { notice: string }).notice}` : L("Terminé", "Done")),
    now(),
    now(),
    jid,
    WORKER_ID,
    WORKER_ID,
  );
  // Ce que la tâche a à dire au client va aussi dans ses notifications (une reprise comptée ne se fait jamais en silence).
  // Le titre dit de quoi l'on parle : la tâche de SINA par son nom, une reprise pour une reprise.
  const notice = (result as { notice?: unknown } | null)?.notice;
  const j = completed.changes && typeof notice === "string" ? one<{ user_id: string; project_id: string | null; type: string; label: string }>("SELECT user_id, project_id, type, label FROM jobs WHERE id = ?", jid) : null;
  if (j && typeof notice === "string") run("INSERT INTO notifications (id, user_id, project_id, level, title, body, lien, created_at) VALUES (?,?,?,?,?,?,?,?)", id(), j.user_id, j.project_id, "info", (j.type.startsWith("syna.") && nomDeLaTache(j.label)) || L("Reprise d'une création par l'IA", "AI creation redone"), notice, ouVoirLaTache(j.type), now());
}

/** Échec : nouvelle tentative avec attente exponentielle, sauf erreur définitive. */
export function failJob(job: Job, err: unknown, opts: { permanent?: boolean } = {}) {
  // Erreur d'un appel à l'IA au résultat incertain ou coupée par le réseau (26 novembre 2026) : le texte technique
  // (fournisseur, modèle, cause, réservation retenue) reste au Studio — colonne `error`, journal des erreurs ; le client ne
  // lit que la phrase de SINA, dans le suivi de la tâche comme dans sa notification.
  const technique = erreurTechniqueDeLIA(err);
  const brut = err instanceof Error ? err.message : String(err);
  // Outil du Studio manquant (ffmpeg) : la marche à suivre pour l'installer reste au Studio ; le client lit une phrase simple.
  const outil = !technique && outilManquant(brut);
  // Une panne du Studio lui-même, ou le plafond de sécurité d'une création : le texte de la machine reste au Studio, lui aussi.
  // Même chose pour une clé refusée, un modèle introuvable ou une demande que le service d'IA a refusée.
  const defaut = technique || outil || err instanceof ErreurAuDetailDuStudio || err instanceof CostCapReached ? null : defautDuService(err);
  const panne = !technique && !outil && !defaut && !(err instanceof ErreurAuDetailDuStudio) && panneDuStudio(err), plafond = err instanceof CostCapReached && !(err instanceof PlafondDeLEssaiAtteint);
  const detail = technique || panne || defaut ? redact(messageAvecCause(err)) : outil ? detailOutilManquant(brut) : null;
  const message = detail ?? brut;
  const code=err instanceof UserFacingError && typeof err.code==="string" && /^[A-Z_]{3,80}$/.test(err.code)?err.code:technique?CODE_APPEL_INCERTAIN:outil?CODE_OUTIL_MANQUANT:null;
  const phrase = err instanceof ErreurAuDetailDuStudio ? err.auClient : outil ? friendlyToolError(brut) : defaut ? phraseDuDefaut(defaut) : plafond ? phraseDuPlafond() : panne ? phraseDeSinaApresUnePanne({ nature: "texte", reseau: false }) : message;
  const permanent = opts.permanent || (err as any)?.permanent === true || job.attempts >= job.max_attempts;
  // Seule une tâche encore tenue (ni annulée, ni mise en pause entre-temps) change d'état : une tâche annulée
  // pendant un appel puis interrompue par une erreur ne revient jamais en file.
  // Jamais celle qu'un autre worker a reprise entre-temps (bail expiré) : elle ne revient pas en file sous lui.
  const held = "((status='running' AND (locked_by IS NULL OR locked_by=?)) OR (status='queued' AND locked_by=?))";
  if (permanent) {
    const auClient = technique ? phraseDeSinaApresUnePanne(technique, imagesTouchees(job, technique.nature)) : phrase;
    const r = run(
      `UPDATE jobs SET status='failed', error=?, message=?, locked_by=NULL, locked_until=NULL, finished_at=?, updated_at=?, checkpoint=CASE WHEN ? IS NULL THEN json_remove(checkpoint,'$.failureCode') ELSE json_set(checkpoint,'$.failureCode',?) END WHERE id=? AND ${held}`,
      message.slice(0, 4000),
      auClient.slice(0, 300),
      now(),
      now(),
      code,
      code,
      job.id,
      WORKER_ID,
      WORKER_ID,
    );
    // Échec définitif d'une tâche lancée par le client : notification (cloche du studio) avec la vraie raison,
    // même sur les écrans qui ne suivent pas cette tâche — aucune tâche ne disparaît sans explication.
    if (r.changes && !job.parent_id) {
      const name = nomDeLaTache(job.label) || job.type;
      run(
        "INSERT INTO notifications (id, user_id, project_id, level, title, body, lien, created_at) VALUES (?,?,?,?,?,?,?,?)",
        id(),
        job.user_id,
        job.project_id,
        "error",
        technique || panne || plafond || defaut ? L(`Pas tout à fait fini : ${name}`, `Not quite finished: ${name}`).slice(0, 200) : L(`Échec : ${name}`, `Failed: ${name}`).slice(0, 200),
        auClient.slice(0, 600),
        ouVoirLaTache(job.type),
        now(),
      );
    }
    if (r.changes && detail) logError(`tache:${job.type}`, new Error(detail), { userId: job.user_id, projectId: job.project_id ?? undefined, details: { tache: job.id, ...(technique ? { nature: technique.nature } : { outil: true }) } });
  } else {
    const delay = Math.min(15 * 60_000, 20_000 * 2 ** (job.attempts - 1));
    run(
      `UPDATE jobs SET status='queued', error=?, message=?, run_at=?, locked_by=NULL, locked_until=NULL, updated_at=? WHERE id=? AND ${held}`,
      message.slice(0, 4000),
      technique ? phraseDeNouvelleTentative(Math.round(delay / 1000)) : defaut ? L(`Nouvelle tentative dans ${Math.round(delay / 1000)} s, après un problème passager.`, `Retrying in ${Math.round(delay / 1000)} s, after a temporary problem.`) : L(`Nouvelle tentative dans ${Math.round(delay / 1000)} s : ${phrase.slice(0, 200)}`, `Retrying in ${Math.round(delay / 1000)} s: ${phrase.slice(0, 200)}`),
      now() + delay,
      now(),
      job.id,
      WORKER_ID,
      WORKER_ID,
    );
  }
}

/** Le nom d'une tâche tel qu'il se lit dans un titre : « Tes logos, finis (SINA) » devient « Tes logos, finis ». */
const nomDeLaTache = (label: string | null | undefined) => (label ?? "").replace(/\s*\(SINA\)\s*$/, "").trim();

/** Combien d'images (ou de vidéos) de cette tentative sont restées au résultat incertain : au moins une. */
function imagesTouchees(job: Job, nature: NatureDeLAppel): number {
  if (nature === "texte") return 1;
  try {
    const n = one<{ n: number }>("SELECT COUNT(*) AS n FROM ai_reservations WHERE job_id = ? AND status = 'uncertain' AND task = ? AND COALESCE(settled_at, created_at) >= ?", job.id, nature === "video" ? "video_generation" : "image_generation", Math.max(job.created_at, job.run_at ?? 0))?.n ?? 0;
    return Math.max(1, n);
  } catch { return 1; }
}

export function cancelJob(jid: string) {
  const job=controlledJob(jid);if(!job)return;
  const cancelled = L("Annulée", "Canceled");
  run("UPDATE jobs SET status='cancelled', message=?, finished_at=?, updated_at=? WHERE id=? AND status IN ('queued','running','blocked','paused')", cancelled, now(), now(), jid);
  // Les sous-tâches sont annulées aussi, y compris celles en cours (leur worker s'arrête à son prochain point
  // d'avancement : aucune dépense ne continue après « Arrêter »).
  run("UPDATE jobs SET status='cancelled', message=?, finished_at=?, updated_at=? WHERE parent_id=? AND user_id=? AND project_id IS ? AND status IN ('queued','blocked','running','paused')", cancelled, now(), now(), jid,job.user_id,job.project_id);
}

function controlledJob(jid:string){const job=getJob(jid),scope=accessScope();if(job&&scope?.userId&&scope.userId!==job.user_id&&!scope.administration)throw new HttpError(404,L("Tâche introuvable.","Task not found."));return job;}

/**
 * Pause : une tâche en file n'est plus prise ; une tâche en cours s'arrête à son prochain point
 * d'avancement. Les étapes terminées restent enregistrées (points de reprise).
 */
export function pauseJob(jid: string) {
  const job=controlledJob(jid);if(!job)return;
  const t = now();
  // L'essai consommé par une tâche interrompue volontairement n'est pas compté. Le bail du worker est
  // conservé : tant qu'il n'a pas rendu la main, une reprise rapide ne peut pas lancer un second worker.
  const paused = L("En pause", "Paused");
  run("UPDATE jobs SET status='paused', message=?, attempts=MAX(0, attempts-1), updated_at=? WHERE (id=? OR parent_id=?) AND user_id=? AND project_id IS ? AND status='running'", paused, t, jid, jid,job.user_id,job.project_id);
  run("UPDATE jobs SET status='paused', message=?, updated_at=? WHERE (id=? OR parent_id=?) AND user_id=? AND project_id IS ? AND status IN ('queued','blocked')", paused, t, jid, jid,job.user_id,job.project_id);
}

/**
 * Le worker met en attente une tâche arrêtée par la dépense annoncée (26 novembre 2026) : en pause, avec ce qu'elle a déjà
 * coûté au client et ce qui lui avait été annoncé ; ses étapes finies restent gardées. Rien ne repart sans son accord.
 */
export function mettreEnAttenteDAccord(jid: string, a: { depenseMicro: number; annonceMicro: number; cause?: "budget" }, phrase?: string) {
  const job = getJob(jid);
  if (!job) return;
  const payload = { ...json<Record<string, unknown>>(job.payload, {}), attenteAccord: { depenseMicro: Math.max(0, Math.round(a.depenseMicro)), annonceMicro: Math.round(a.annonceMicro), at: now(), ...(a.cause ? { cause: a.cause } : {}) } };
  run("UPDATE jobs SET status='paused', payload=?, message=?, attempts=MAX(0, attempts-1), locked_by=NULL, locked_until=NULL, updated_at=? WHERE id=? AND status IN ('running','queued','paused')", JSON.stringify(payload), phrase ?? L("En attente de votre accord pour continuer", "Waiting for your approval to continue"), now(), jid);
}

/**
 * Le client dit oui : la tâche continue là où elle s'est arrêtée. La nouvelle dépense annoncée est ce qui est déjà dépensé
 * plus l'annonce d'origine (la suite ne devrait pas coûter plus que tout le travail annoncé) ; si elle allait encore en
 * dépasser le double, la tâche s'arrête de nouveau et le redemande. Le plafond de la tâche ne bouge pas.
 */
export function leverLAttenteDAccord(jid: string): boolean {
  const job = getJob(jid), a = attenteDAccordDe(job);
  if (!job || !a) return false;
  const p = json<Record<string, unknown>>(job.payload, {});
  const origine = typeof p.annonceDOrigineMicro === "number" && p.annonceDOrigineMicro > 0 ? p.annonceDOrigineMicro : a.annonceMicro;
  const { attenteAccord: _a, ...reste } = p;
  const payload = { ...reste, annonceDOrigineMicro: origine, annonceMicro: Math.ceil(a.depenseMicro + origine), accordsPourContinuer: (typeof p.accordsPourContinuer === "number" ? p.accordsPourContinuer : 0) + 1 };
  run("UPDATE jobs SET payload=? WHERE id=?", JSON.stringify(payload), jid);
  return true;
}

/** Reprise après une pause : repart du dernier point de reprise. */
export function resumeJob(jid: string) {
  // Une tâche qui attendait l'accord du client pour continuer : « Reprendre » est ce oui.
  if (attenteDAccordDe(controlledJob(jid))) leverLAttenteDAccord(jid);
  const job=controlledJob(jid);if(!job)return;const payload=json<any>(job.payload,{});
  assertJobScope({userId:job.user_id,projectId:job.project_id,payload,parentId:job.parent_id,dependsOn:json<string[]>(job.depends_on,[])});
  if(job?.project_id && payload.strategyAwaitingChoice){const stamp=strategyStamp(job.project_id);if(!stamp)throw new UserFacingError(L("Choisissez d’abord votre angle marketing dans Marque.","First choose your marketing angle in Brand."));run("UPDATE jobs SET payload=? WHERE id=?",JSON.stringify({...payload,strategyAwaitingChoice:false,strategyVersion:stamp.id,strategyInputDigest:currentStrategyInputDigest(job.project_id)}),jid);}

  run("UPDATE jobs SET status='queued', run_at=?, message=?, updated_at=? WHERE (id=? OR parent_id=?) AND user_id=? AND project_id IS ? AND status='paused'", now(), L("Reprise…", "Resuming…"), now(), jid, jid,job.user_id,job.project_id);
}

/** Relance manuelle : repart du dernier point de reprise. */
export function retryJob(jid: string, opts: { recoveryOnly?: boolean } = {}) {
  const root=controlledJob(jid);if(!root)return;
  assertJobScope({userId:root.user_id,projectId:root.project_id,payload:json(root.payload,{}),parentId:root.parent_id,dependsOn:json<string[]>(root.depends_on,[])});
  if (opts.recoveryOnly) {
    const job = getJob(jid);
    if (!job || job.status !== "failed") return;
    run("UPDATE jobs SET payload=? WHERE id=?", JSON.stringify({ ...json<Record<string, unknown>>(job.payload, {}), recoveryOnly: true }), jid);
    for (const child of all<{id:string;depends_on:string}>("SELECT id,depends_on FROM jobs WHERE status='queued' AND user_id=? AND project_id IS ? AND depends_on LIKE ?",root.user_id,root.project_id,`%${jid}%`)) {
      if (json<string[]>(child.depends_on,[]).includes(jid)) run("UPDATE jobs SET status='blocked',message=?,updated_at=? WHERE id=? AND status='queued'",L("Étape conservée en attente d'une confirmation après récupération.","Step kept pending confirmation after recovery."),now(),child.id);
    }
  }
  run(
    "UPDATE jobs SET status='queued', run_at=?, attempts=0, error=NULL, finished_at=NULL, message=?, updated_at=? WHERE id=? AND status IN ('failed','cancelled','blocked')",
    now(),
    L("Relance demandée", "Retry requested"),
    now(),
    jid,
  );
  // Une récupération sans nouvel achat ne réactive pas d'autres tâches potentiellement payantes.
  if (opts.recoveryOnly) return;
  // Les tâches bloquées parce que celle-ci avait échoué attendent de nouveau (elles partiront quand elle aura réussi).
  for (const b of all<{ id: string; depends_on: string }>("SELECT id, depends_on FROM jobs WHERE status='blocked' AND user_id=? AND project_id IS ? AND depends_on LIKE ?",root.user_id,root.project_id, `%${jid}%`)) {
    if (json<string[]>(b.depends_on, []).includes(jid)) run("UPDATE jobs SET status='queued', message=?, updated_at=? WHERE id=? AND status='blocked'", L("En attente de l'étape relancée", "Waiting for the retried step"), now(), b.id);
  }
}

export class PermanentError extends Error {
  permanent = true;
}

/** Erreur utilisateur à afficher telle quelle, sans nouvelle tentative. */
export class UserFacingError extends PermanentError {
  constructor(message:string,public readonly code?:string){super(message);}
}

/**
 * Les codes d'une tâche COUPÉE en route (arrêt en plein travail, étape déjà lancée, appel au résultat incertain) : la
 * reprise d'une création coupée (site compris) les reconnaît par ce code, jamais par le texte lu par le client, qui peut
 * changer (décision du chef d'orchestre du 26 novembre 2026 : textes du client alignés, tutoyés, sans mot technique).
 */
export const CODE_DEJA_LANCEE = "OPERATION_DEJA_LANCEE";
export const CODE_TACHE_COUPEE = "TACHE_COUPEE";
export const CODE_APPEL_INCERTAIN = "APPEL_IA_INCERTAIN";
export const CODE_OUTIL_MANQUANT = "OUTIL_MANQUANT";
export const CODES_DE_COUPURE: ReadonlySet<string> = new Set([CODE_DEJA_LANCEE, CODE_TACHE_COUPEE, CODE_APPEL_INCERTAIN]);
/** Codes dont le détail (colonne `error`) reste au Studio : le client lit la phrase de SINA (colonne `message`). */
const CODES_DETAIL_AU_STUDIO: ReadonlySet<string> = new Set([CODE_TACHE_COUPEE, CODE_APPEL_INCERTAIN, CODE_OUTIL_MANQUANT]);

/** Erreur dont le détail reste au Studio (colonne `error`, journal) ; le client ne lit que `auClient`, la phrase de SINA. */
export class ErreurAuDetailDuStudio extends UserFacingError {
  constructor(detail: string, public readonly auClient: string, code: string) { super(detail, code); }
}

// Une vidéo ou une image peut être destinée à plusieurs espaces. Ne transmettre au
// navigateur que sa destination, jamais la consigne ni les références du client.
export type MediaTarget = "ad" | "post" | "site" | "brand" | "files";
function mediaTarget(j: Job): MediaTarget | undefined {
  if (!["image.v2", "image.edit", "image.ai_post", "video.v2", "video.v2.render"].includes(j.type)) return;
  const request = json<{ request?: Record<string, unknown> } | null>(j.payload, null)?.request;
  if (request?.as === "ad" || request?.purpose === "ad") return "ad";
  if (request?.as === "post" || request?.purpose === "organic") return "post";
  if (j.type.startsWith("video.")) return;
  if (request?.themePlacement) return "site";
  switch (request?.support) {
    case "ad": return "ad";
    case "brand": return "brand";
    case "site": case "gallery": case "service_page": case "product_page": return "site";
    case "social": case "video": case "blog": return "post";
    default: return "files";
  }
}

export function publicJob(j: Job) {
  const target = mediaTarget(j);
  const failure=j.status==="failed"?json<Record<string,any>>(j.checkpoint,{}):null;
  const failureCode=failure?.failureCode??failure?.["ai-post"]?.code;
  return {
    id: j.id,
    type: j.type,
    ...(target ? { mediaTarget: target } : {}),
    label: j.label,
    status: j.status,
    progress: j.progress,
    message: j.message,
    // Le texte technique d'un appel à l'IA reste au Studio : le client lit la phrase de SINA (le message de la tâche).
    // Même chose pour une tâche coupée en route ou un outil du Studio manquant (reconnus par leur code).
    error: j.status === "failed" ? (erreurTechniqueDeLIA(j.error) || defautDuService(j.error) || (typeof failureCode === "string" && CODES_DETAIL_AU_STUDIO.has(failureCode)) || outilManquant(j.error ?? "") ? j.message : j.error) : null,
    ...(typeof failureCode==="string" && /^[A-Z_]{3,80}$/.test(failureCode)?{failureCode}:{}),
    attempts: j.attempts,
    parentId: j.parent_id,
    result: json(j.result, null),
    createdAt: j.created_at,
    updatedAt: j.updated_at,
    finishedAt: j.finished_at,
    // Début de l'exécution en cours (création, ou dernière reprise / nouvelle tentative) : temps écoulé affiché.
    startedAt: Math.min(now(), Math.max(j.created_at, j.run_at ?? 0)),
    // Durée habituelle de ce type de tâche (médiane mesurée, sinon ordre de grandeur) : temps restant affiché.
    ...(j.status === "queued" || j.status === "running" || j.status === "paused" ? { estimate: jobEstimate(j.type) } : {}),
    ...jobLiveness(j),
  };
}
