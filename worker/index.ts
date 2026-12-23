/**
 * Worker d'arrière-plan : exécute les créations longues et les publications
 * programmées indépendamment du navigateur. À lancer en continu
 * (`npm run worker`, inclus dans `npm run dev` et `npm start`).
 */
import "./env";
import os from "node:os";
import { arretParLEssai } from "../src/lib/ai/plafond-essai";
import { annonceDe, claimNext, completeJob, failJob, JobContext, JobCancelled, JobPaused, LeaseLost, WORKER_ID, getJob, releaseJob, LEASE_RENEW_MS, markFinished, markRunning, renewLease } from "../src/lib/jobs";
import { stopInterruptedPaidJob } from "../src/lib/job-recovery";
import { retryStripeCancellations } from "../src/lib/payments";
import { db, logError, now, run } from "../src/lib/db";
import { enqueueDueV2, recoverStale } from "../src/lib/social-v2/scheduler";
import { realPublisher, realSocialDeps } from "../src/lib/social-v2/deps";
import { runDueAutomations } from "../src/lib/social-v2/automations";
import { runDueAutopilots } from "../src/lib/social-v2/autopilot";
import { handlers, HANDLER_TYPES } from "./handlers";
import { aiActiveFor, runForUser, withAiDisabled } from "../src/lib/ai/access";
import { selonLaCharge, withTrace } from "../src/lib/ai/trace";
import { borneDuStudioDe } from "../src/lib/ai/borne-du-studio";
import { intentsFromAction } from "../src/lib/orchestrator/intent";
import { attendreLAccordDeLaTache } from "../src/lib/syna-agent/depense-annoncee";

/**
 * Plafond de dépense accepté par le client pour cette tâche (création lancée par une demande), sinon aucun. La borne des
 * reprises à la charge du Studio se calcule sur le plafond enregistré (`borneDuStudioDe`, deux plafonds).
 */
const capOf = (payload: unknown) => {
  const c = (payload as { costCapMicro?: unknown } | null)?.costCapMicro;
  return typeof c === "number" && Number.isFinite(c) && c >= 0 ? c : undefined;
};

/** Relance accordée par le client (tâche coupée en plein appel payant) : son numéro, sinon aucune. */
const relanceOf = (payload: unknown) => {
  const n = (payload as { relance?: unknown } | null)?.relance;
  return typeof n === "number" && Number.isInteger(n) && n > 0 ? n : undefined;
};

/**
 * La tâche s'est arrêtée avant un appel qui lui aurait fait dépasser le double de la dépense annoncée au client
 * (src/lib/ai/trace.ts) : elle est mise en attente de son accord, avec ce qu'elle lui a déjà coûté (26 novembre 2026).
 */
const attendreLAccord = (jobId: string): boolean => attendreLAccordDeLaTache(jobId);

/** Intention d'une tâche de fond, sans IA (trace : chaque appel est rattaché à ce que le client a demandé). */
const jobIntent = (type: string, payload: unknown) => intentsFromAction(type, payload as { regenerate?: boolean })?.join("+");
import { runWithLang, userLang } from "../src/lib/i18n-server";
import { isLang } from "../src/lib/i18n";
import { json, one } from "../src/lib/db";
import { migrateLegacySecrets } from "../src/lib/secrets-migration";
import { processOutbox } from "../src/lib/sites/notify";
import { processWaitlistOutbox } from "../src/lib/waitlist";
import { cleanupInterrupted } from "../src/lib/sites/maintenance";
import { recheckDomains } from "../src/lib/sites/domains";
import { sitesDomain } from "../src/lib/sites/host-match";

/** Langue des contenus d'une tâche : celle choisie pour l'action, sinon celle du projet. */
function jobLangs(job: { user_id: string | null; project_id: string | null; payload: string }) {
  const p = json<{ lang?: string }>(job.payload, {});
  const proj = job.project_id ? one<{ settings_json: string }>("SELECT settings_json FROM projects WHERE id = ?", job.project_id) : null;
  const projLang = json<{ language?: string }>(proj?.settings_json ?? "{}", {}).language;
  return { ui: userLang(job.user_id), content: isLang(p.lang) ? p.lang : isLang(projLang) ? projLang : "fr", contentForced: isLang(p.lang) } as const;
}

// Sans réglage : trois tâches au plus, comme avant. Avec WORKER_CONCURRENCY : jusqu'à huit (les tâches attendent
// surtout des réponses de fournisseurs ; une création de marque garde sa place plusieurs minutes, et les réponses de
// SINA ne doivent pas attendre derrière elle).
const ASKED = Number(process.env.WORKER_CONCURRENCY);
const CONCURRENCY = ASKED > 0 ? Math.max(1, Math.min(8, Math.floor(ASKED))) : Math.max(1, Math.min(3, Math.floor(os.cpus().length / 2) || 1));
let running = 0;
let stopping = false;

async function runOne() {
  const job = claimNext(HANDLER_TYPES);
  if (!job) return false;
  // Reprise d'une tâche interrompue pendant un appel payant : jamais relancée d'office (voir job-recovery.ts).
  if (job.recovered && runWithLang({ ui: userLang(job.user_id) }, () => stopInterruptedPaidJob(job))) {
    console.log(`[worker] ✗ ${job.type} ${job.id} : interrompue pendant un appel payant, non relancée d'office`);
    return true;
  }
  running++;
  markRunning(job.id);
  // Battement : le bail est prolongé pendant toute l'exécution (un appel IA peut durer plusieurs minutes sans
  // point d'avancement) ; sinon la tâche serait reprise en double après 90 s.
  const lease = setInterval(() => {
    try {
      renewLease(job.id);
    } catch (e) {
      logError("worker:lease", e, { details: { jobId: job.id } });
    }
  }, LEASE_RENEW_MS);
  const ctx = new JobContext(job);
  const started = Date.now();
  console.log(`[worker] ▶ ${job.type} ${job.id} (essai ${job.attempts})`);
  (async () => {
    try {
      // Budget IA épuisé : les étapes IA basculent discrètement sur le moteur local (voir src/lib/ai/access.ts).
      // Création lancée par une demande sans devis payant accepté : moteurs locaux seulement (aucune dépense).
      // Une tâche à la charge du Studio (« À ma charge : 0 % de ton budget ») l'est en entier, pour toutes ses dépenses
      // (essai réel de Nadia, 23 novembre 2026 : la carte disait 0 %, et son budget engagé a bougé).
      const exec = () => selonLaCharge(ctx.payload, () => handlers[job.type](ctx));
      const guarded = (ctx.payload as { aiOff?: boolean })?.aiOff ? () => withAiDisabled("demande lancée sans devis payant accepté", exec) : exec;
      // Seul le rattachement serveur persistant définit la demande commune ; jamais un ID libre du payload.
      const agentBound=one<{bound_id:string}>('SELECT bound_id FROM agent_request_jobs WHERE job_id=?',job.id);
      const result = await runWithLang(jobLangs(job), () => runForUser(job.user_id, () => withTrace({ jobId: job.id, projectId: job.project_id, intent: jobIntent(job.type, ctx.payload), costCapMicro: capOf(ctx.payload), studioCapMicro: borneDuStudioDe(ctx.payload), annonceMicro: annonceDe(ctx.payload), relance: relanceOf(ctx.payload),...(agentBound?{agentBoundId:agentBound.bound_id}:{}) }, guarded), "normal", job.project_id ?? null));
      // Essai réel : un appel refusé par le plafond de l'essai arrête la tâche (échec définitif, jamais relancée).
      const arret = arretParLEssai(job.id);
      if (arret) throw arret;
      // Elle allait dépasser le double de la dépense annoncée au client : en attente de son accord, rien n'est terminé.
      if (attendreLAccord(job.id)) return;
      // Écriture du résultat : en cas d'échec (base occupée…), nouvel essai — jamais une relance du traitement,
      // qui referait (et repaierait) ce qui vient d'être fait.
      for (let i = 0; ; i++) {
        try {
          runWithLang({ ui: userLang(job.user_id) }, () => completeJob(job.id, result));
          break;
        } catch (e) {
          if (i >= 4) throw e;
          await new Promise((r) => setTimeout(r, 500 * (i + 1)));
        }
      }
      console.log(`[worker] ✓ ${job.type} ${job.id} en ${((Date.now() - started) / 1000).toFixed(1)} s`);
    } catch (e) {
      if (e instanceof LeaseLost) {
        // Un autre processus a repris la tâche : celui-ci s'efface sans rien écrire.
        console.log(`[worker] ⇄ ${job.type} ${job.id} reprise ailleurs, abandon ici`);
      } else if (e instanceof JobCancelled) {
        releaseJob(job.id);
        console.log(`[worker] ■ ${job.type} ${job.id} annulée`);
      } else if (e instanceof JobPaused) {
        releaseJob(job.id);
        console.log(`[worker] ❚❚ ${job.type} ${job.id} en pause`);
      } else if (attendreLAccord(job.id)) {
        console.log(`[worker] ❚❚ ${job.type} ${job.id} : en attente de l'accord du client (dépense annoncée doublée)`);
      } else {
        const fresh = getJob(job.id) ?? job;
        // Mise en pause ou annulée pendant un appel : l'erreur qui suit ne la remet jamais en file.
        if (fresh.status === "paused" || fresh.status === "cancelled") return releaseJob(job.id);
        runWithLang({ ui: userLang(job.user_id) }, () => failJob(fresh, e));
        logError(`job:${job.type}`, e, { userId: job.user_id, projectId: job.project_id ?? undefined, details: { jobId: job.id } });
        console.error(`[worker] ✗ ${job.type} ${job.id} :`, (e as Error).message);
      }
    } finally {
      clearInterval(lease);
      markFinished(job.id);
      running--;
    }
  })();
  return true;
}

let lastCalendarReminder = 0;
async function tick() {
  try {
    // Social V2 : verrous orphelins (worker arrêté pendant un envoi) traités sans renvoi à l'aveugle, puis
    // publications arrivées à échéance (hors calendriers en pause), puis règles d'automatisation.
    await recoverStale(realPublisher).catch((e) => logError("worker:social-recover", e));
    enqueueDueV2();
    await runDueAutomations().catch((e: unknown) => logError("worker:social-automations", e));
    // « Ma communication automatique » : remplissage glissant, visuels progressifs, validation (client ou pilote).
    await runDueAutopilots((p) => realSocialDeps(null, p, aiActiveFor(p.userId, p.id))).catch((e: unknown) => logError("worker:social-autopilot", e));
    // Sites publiés (#232) : e-mails des demandes de devis ou de contact encore à envoyer (reprises espacées).
    await processOutbox().catch((e) => logError("worker:site-notify", e));
    // Publications interrompues (arrêt pendant l'écriture) : dossiers temporaires de plus d'une heure supprimés.
    try { cleanupInterrupted(); } catch (e) { logError("worker:sites-cleanup", e); }
    try { (await import("../src/lib/sites/visites")).purgerVisites(); } catch (e) { logError("worker:visites-purge", e); }
    try { (await import("../src/lib/suivi/assistante")).purgerEchanges(); } catch (e) { logError("worker:assistante-purge", e); }
    try { (await import("../src/lib/suivi/carnet")).purgerCarnet(); } catch (e) { logError("worker:carnet-purge", e); }
    // Domaines reliés par les clients : preuve DNS revérifiée chaque jour (domaine expiré ou DNS changé → « perdu »).
    if (sitesDomain()) await recheckDomains().catch((e) => logError("worker:sites-domains", e));
    // Liste d'attente (#420) : notifications internes des nouvelles inscriptions encore à envoyer (reprises espacées).
    await processWaitlistOutbox().catch((e) => logError("worker:waitlist-notify", e));
    // Anciens abonnements Stripe dont l'arrêt a échoué (changement de forfait) : nouvel essai.
    await retryStripeCancellations().catch((e) => logError("worker:stripe-cancel", e));
    // SINA (#492), calendrier manuel : rappel du jour dans le Studio et par e-mail (à partir de 8 h, une fois par jour).
    if (now() - lastCalendarReminder > 10 * 60_000) {
      lastCalendarReminder = now();
      try { await (await import("../src/lib/syna-agent/calendar")).remindDue(); } catch (e) { logError("worker:calendar-remind", e); }
      // La veille d'un rendez-vous : un rappel par e-mail au client, une seule fois.
      try { await (await import("../src/lib/rappels-rdv")).envoyerLesRappels(); } catch (e) { logError("worker:rappels-rdv", e); }
      // Les objectifs du mois en cours (engagement 15) : recomptés, et le client apprend tout de suite que le sien est atteint.
      try { await (await import("../src/lib/suivi/objectif")).suivreLesObjectifs(); } catch (e) { logError("worker:objectifs", e); }
      // Le matin de l'anniversaire d'un projet : son bilan de l'année est compté, gardé et annoncé.
      try { await (await import("../src/lib/suivi/bilan-annee")).preparerLesBilans(); } catch (e) { logError("worker:bilans", e); }
      // Le point du mois (engagement 1) : chaque début de mois, une tâche par projet abonné, pour le mois écoulé.
      try { (await import("../src/lib/syna-agent/rendez-vous")).planifierPointsDuMois(); } catch (e) { logError("worker:point-du-mois", e); }
      // La constellation à la une du ciel : choisie chaque lundi, son propriétaire prévenu.
      try { (await import("../src/lib/ciel/a-la-une")).aLaUne(); } catch (e) { logError("worker:a-la-une", e); }
      // La campagne du prochain grand moment de chaque métier (engagement 3) : son plan, fait par le code, trois semaines avant.
      try { (await import("../src/lib/saison/campagnes")).preparerLesCampagnes(); } catch (e) { logError("worker:campagnes-de-saison", e); }
      // Les acheteurs des boutiques reliées, rangés dans le carnet une fois par jour. Sans l'attendre : une boutique lente ne retient pas la file.
      void import("../src/lib/suivi/acheteurs").then((m) => m.lireLesAcheteursDeTous()).catch((e) => logError("worker:acheteurs", e));
      // Les tarifs d'IA bientôt à vérifier : le propriétaire est prévenu avant que les créations de ses clients s'arrêtent.
      try { (await import("../src/lib/ai/tarifs-a-verifier")).prevenirDesTarifs(); } catch (e) { logError("worker:tarifs", e); }
      // Le site qui s'améliore (engagement 5) : chaque début de mois, le site entier relu par le code, sans rien changer.
      try { (await import("../src/lib/sites/relecture")).planifierRelectures(); } catch (e) { logError("worker:relecture-du-site", e); }
    }
    // L'identifiant du worker change à chaque démarrage : les battements des anciens démarrages sont purgés.
    run("DELETE FROM worker_heartbeat WHERE beat_at < ?", now() - 86400_000);
    run("INSERT INTO worker_heartbeat (id, beat_at, info) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET beat_at = excluded.beat_at, info = excluded.info", WORKER_ID, now(), JSON.stringify({ running, concurrency: CONCURRENCY }));
  } catch (e) {
    logError("worker:tick", e);
  }
}

async function loop() {
  db();
  // Clés d'API et jetons chiffrés avec l'ancienne constante de développement : rechiffrés avec le secret actuel.
  try {
    const migrated = migrateLegacySecrets();
    if (migrated) console.log(`[worker] ${migrated} secret(s) rechiffré(s) avec le secret maître actuel`);
  } catch (e) {
    logError("worker:secrets", e);
  }
  try {
    const ranges = (await import("../src/lib/library")).rangerLesAnciensFichiers();
    if (ranges) console.log(`[worker] ${ranges} fichier(s) rangé(s) dans leurs dossiers`);
  } catch (e) {
    logError("worker:fichiers", e);
  }
  console.log(`[worker] démarré (${WORKER_ID}, ${CONCURRENCY} tâche(s) en parallèle)`);
  await tick();
  let lastTick = Date.now();
  while (!stopping) {
    let started = false;
    while (running < CONCURRENCY && (await runOne())) started = true;
    if (Date.now() - lastTick > 15_000) {
      await tick();
      lastTick = Date.now();
    }
    await new Promise((r) => setTimeout(r, started ? 200 : 1500));
  }
}

// Erreur asynchrone oubliée par un moteur (promesse sans catch) : journalisée, le worker continue — sans ce
// garde-fou, Node 22 arrête TOUT le worker (et les autres tâches en cours) pour une seule promesse rejetée.
process.on("unhandledRejection", (reason) => {
  logError("worker:unhandledRejection", reason);
  console.error("[worker] erreur asynchrone non interceptée (journalisée, le worker continue) :", reason instanceof Error ? reason.message : reason);
});
// Exception synchrone non interceptée : l'état du processus n'est plus sûr. Journalisée avec sa pile, puis arrêt
// avec le code 1 (le lanceur affiche la raison et relance ; les tâches en cours sont reprises grâce à leur bail).
process.on("uncaughtException", (err) => {
  logError("worker:uncaughtException", err);
  console.error("[worker] exception non interceptée, arrêt (code 1) :", err.stack ?? err.message);
  process.exit(1);
});

// Arrêt demandé : plus aucune nouvelle tâche ; celles en cours ont jusqu'à 45 s pour finir (un appel payant en
// cours arrive alors à son terme et son résultat est enregistré). Au-delà, elles sont reprises au redémarrage.
const STOP_GRACE_MS = 45_000;
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    if (stopping) return;
    stopping = true;
    console.log(`[worker] arrêt demandé${running ? ` ; ${running} tâche(s) en cours, jusqu'à ${STOP_GRACE_MS / 1000} s pour finir` : ""}.`);
    const started = Date.now();
    const wait = setInterval(() => {
      if (running === 0 || Date.now() - started > STOP_GRACE_MS) {
        clearInterval(wait);
        if (running) console.log("[worker] tâches encore en cours : elles seront reprises au redémarrage.");
        process.exit(0);
      }
    }, 250);
  });
}

loop().catch((e) => {
  console.error(e);
  process.exit(1);
});
