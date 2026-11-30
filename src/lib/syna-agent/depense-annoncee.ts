/**
 * L'HONNÊTETÉ SUR LA DÉPENSE (26 novembre 2026). Ses mots : « Il faut arrêter de montrer des plafond aussi haut ça va faire
 * peur aux clients ». La carte d'accord n'annonce plus que le coût probable (« environ 18 % de ton budget IA du mois ») ;
 * le plafond reste en coulisses, chaque appel est réservé avant de partir.
 *
 * En échange, SINA ne dépasse jamais en silence : si une tâche allait dépasser le double de ce qui a été annoncé, elle
 * s'arrête avant l'appel suivant (src/lib/ai/trace.ts, `DepassementDeLAnnonce`), le worker la met en attente, et le Studio
 * écrit lui-même la phrase de SINA, sans appel payant : où elle en est, puis s'il veut continuer. Oui : la tâche reprend là
 * où elle s'est arrêtée (jobs.ts, `leverLAttenteDAccord`). Non : elle est arrêtée, ce qui est fait est gardé.
 */
import { coutProbableTu } from "../ai/budget-pct";
import { arretParLAnnonce, BudgetDuMoisAtteintEnRoute, depensesDeLaTache } from "../ai/trace";
import { getJob, mettreEnAttenteDAccord } from "../jobs";
import { L, runWithLang, userLang } from "../i18n-server";

/** L'action de la carte « je continue ? » : réservée au Studio, jamais un outil que SINA peut appeler elle-même. */
export const TRAVAIL_CONTINUER = "travail.continuer";

/**
 * La phrase de SINA, une seule, claire, tutoyée, sans mot technique : où elle en est (ce que le travail a déjà pris), ce
 * qu'elle avait annoncé, pourquoi elle s'est arrêtée (l'étape suivante), ce qui est gardé, et la question.
 *
 * Ce qui est comparé (trace.ts) : le déjà dépensé PLUS la réserve de l'appel suivant, face au double de l'annoncé. Le déjà
 * dépensé seul peut donc être sous l'annonce (essai de Havane, 29 novembre 2026 : « il a déjà pris environ 0,6 % … alors
 * que je t'avais annoncé environ 0,8 % », une phrase qui se contredisait) : la phrase dit ce qui l'arrête, l'étape
 * suivante, sans jamais donner de pire cas ni de montant. `annonceMicro` est ce que le client a lu sur sa carte (l'annonce
 * d'origine, jamais celle relevée après un premier oui).
 */
export function phraseDuDepassement(userId: string, projectId: string | null, a: { depenseMicro: number; annonceMicro: number; cause?: "budget" }): string {
  const deja = coutProbableTu(userId, a.depenseMicro, projectId), annonce = coutProbableTu(userId, a.annonceMicro, projectId);
  // Son budget du mois ne suffit plus pour la suite (une reprise comprise, comptée au client depuis le 30 novembre 2026).
  if (a.cause === "budget") return L(
    `Pour ce travail, j'ai déjà utilisé ${deja} ; ton budget IA du mois ne suffit plus pour l'étape suivante, alors je me suis arrêtée avant de la lancer ; ce qui est fait est gardé, et je continue dès que ton budget le permet (une recharge de l'IA de ton projet, ou le renouvellement de ton mois) : tu veux que je continue ?`,
    `For this work, I have already used ${deja}; your monthly AI budget is no longer enough for the next step, so I stopped before starting it; what is done is kept, and I continue as soon as your budget allows (a top-up of your project's AI, or your monthly renewal): do you want me to continue?`,
  );
  return L(
    `Pour ce travail, j'ai déjà utilisé ${deja}, et je t'avais annoncé ${annonce} ; l'étape suivante pourrait me faire aller bien au-delà de ce que je t'avais annoncé, alors je me suis arrêtée avant de la lancer ; ce qui est fait est gardé, et je continue seulement si tu me dis oui : tu veux que je continue ?`,
    `For this work, I have already used ${deja}, and I had announced ${annonce}; the next step could take me well beyond what I had announced, so I stopped before starting it; what is done is kept, and I only go on if you say yes: do you want me to continue?`,
  );
}

/**
 * L'annonce que le client a lue sur sa carte : celle d'origine. Après un premier oui, la tâche garde une annonce relevée
 * (déjà dépensé plus l'annonce d'origine, jobs.ts) qu'il n'a jamais lue : la phrase ne la lui attribue jamais.
 */
export function annonceLue(job: { payload?: string | null } | null | undefined, enCours: number): number {
  try {
    const v = (JSON.parse(job?.payload ?? "{}") as { annonceDOrigineMicro?: unknown }).annonceDOrigineMicro;
    return typeof v === "number" && v > 0 ? v : enCours;
  } catch { return enCours; }
}

/** Le texte de la carte : ce que fait le oui (aucun plafond, aucun pire cas). */
export function previewDeLaSuite(cause?: "budget"): string {
  if (cause === "budget") return L(
    "Continuer ce travail là où je me suis arrêtée, dès que ton budget IA du mois le permet. Ce qui est fait est gardé ; si le budget manque encore, je m'arrête de nouveau et je te demande.",
    "Continue this work where I stopped, as soon as your monthly AI budget allows. What is done is kept; if the budget is still short, I stop again and ask you.",
  );
  return L(
    "Continuer ce travail là où je me suis arrêtée. Ce qui est fait est gardé ; si la suite devait encore coûter bien plus que prévu, je m'arrête de nouveau et je te demande.",
    "Continue this work where I stopped. What is done is kept; if the rest were to cost much more again, I stop again and ask you.",
  );
}

/**
 * Le worker, à la fin d'une tâche arrêtée avant de dépasser le double de la dépense annoncée : elle est mise en attente de
 * l'accord du client, avec ce qu'elle lui a déjà coûté, et la phrase de SINA dans son message. C'est la même pour toutes
 * les tâches, celles de SINA comme celles des écrans (publicités, créations confirmées) : l'écran qui la suit et le suivi
 * des tâches la montrent, et « Reprendre » est son oui. Rend vrai si la tâche est mise en attente.
 */
export function attendreLAccordDeLaTache(jobId: string): boolean {
  const e = arretParLAnnonce(jobId);
  if (!e) return false;
  // Arrêtée parce que son budget du mois ne suffisait plus (30 novembre 2026), ou avant le double de l'annonce.
  const cause = e instanceof BudgetDuMoisAtteintEnRoute ? ("budget" as const) : undefined;
  const job = getJob(jobId), a = { depenseMicro: depensesDeLaTache(jobId).client, annonceMicro: e.annonceMicro, ...(cause ? { cause } : {}) };
  const phrase = job ? runWithLang({ ui: userLang(job.user_id) }, () => phraseDuDepassement(job.user_id, job.project_id ?? null, { depenseMicro: a.depenseMicro, annonceMicro: annonceLue(job, a.annonceMicro), ...(cause ? { cause } : {}) })) : undefined;
  mettreEnAttenteDAccord(jobId, a, phrase);
  return true;
}
