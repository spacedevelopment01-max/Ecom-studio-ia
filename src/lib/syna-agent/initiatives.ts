/** Une seule piste au repos, sans appel de modèle. L'ouverture du fil ne lance ni tâche ni modification. */
import { json, one, readSnapshot } from "../db";
import { L } from "../i18n-server";
import { aCorriger, resumeDesEndroits, type Fait } from "./partout";
import { hiddenValues, measurements } from "./company-memory";
import { calendarGapMessage, readCalendar } from "./calendar";
import { checks } from "./impact";
import { hash } from "./studio/core";
import { refusVerrou } from "./verrous";
import { propositionOuverte } from "./devants";
import { strategyStamp } from "../strategy-consumption";
import { activeRun, type SynaRun } from "./store";

export type Initiative = {
  key: string;
  kind: "price" | "calendar" | "review" | "performance";
  title: string;
  detail: string;
  prompt?: string;
};
type Edit = { kind: "partout"; fait: Fait };
type Suggestion = { card: Initiative; edits?: Edit[] };

/**
 * Un fait a changé (dans un onglet ou avec SINA) et l'ancien se lit encore ailleurs : la carte montre chaque phrase et corrige
 * tout d'un coup (`partout.ts`). S'il faut regarder d'abord (une promotion, deux produits au même prix), la question est prête.
 */
function enArriere(pid: string, cid: string, hidden: (t: string) => boolean): Suggestion | undefined {
  const stamp = strategyStamp(pid);
  const r = aCorriger(pid).find((x) => x.endroits.length && !hidden([x.sujet, ...x.endroits.flatMap((e) => [e.nom, ...e.extraits.map((y) => y.apres)])].join(" ")));
  if (!r) return;
  const surs = r.endroits.filter((e) => e.sur),
    verrouille = surs.some((e) => refusVerrou(cid, e.module === "publications" ? "posts.edit" : e.module === "publicités" ? "ads.edit" : e.module === "site" ? "custom.edit" : "catalogue.update")),
    prix = r.fait.quoi === "prix";
  const ou = resumeDesEndroits(surs.length ? surs : r.endroits);
  return {
    card: {
      kind: "price",
      key: hash([pid, cid, stamp, r.fait, r.endroits.map((e) => [e.cle, e.sur, e.extraits])]),
      title: prix ? L("L'ancien prix est encore écrit ailleurs", "The old price is still shown elsewhere") : L("L'ancienne information est encore écrite ailleurs", "The old detail is still written elsewhere"),
      detail: surs.length
        ? L(`C'est changé : ${r.sujet}. Mais l'ancien se lit encore sur ${ou}. Je te montre chaque phrase, et je corrige tout d'un coup.`, `Changed: ${r.sujet}. But the old value still shows on ${ou}. I'll show you each sentence and fix them all at once.`)
        : L(`C'est changé : ${r.sujet}. L'ancien se lit encore sur ${ou}, et je préfère qu'on regarde ensemble avant d'y toucher.`, `Changed: ${r.sujet}. The old value still shows on ${ou}; I'd rather check with you first.`),
      ...(surs.length && !verrouille ? {} : { prompt: L(`Regarde où l'ancienne information est encore écrite (${r.sujet}) et dis-moi ce qu'il faut corriger.`, `Check where the old detail is still written (${r.sujet}) and tell me what to fix.`) }),
    },
    ...(surs.length && !verrouille ? { edits: [{ kind: "partout" as const, fait: r.fait }] } : {}),
  };
}
function pick(pid: string, cid: string): Suggestion | undefined {
  const hidden = hiddenValues(pid);
  const stamp = strategyStamp(pid);
  const retard = enArriere(pid, cid, hidden);
  if (retard) return retard;
  const cal = readCalendar(pid);
  if (cal) {
    const pending = cal.entries.filter((x) => x.mode === "manuel" && x.status === "a_publier").sort((a, b) => a.at - b.at);
    const due = pending.filter((x) => x.at <= Date.now());
    if (due.length || cal.missing > 0) {
      return {
        card: {
          kind: "calendar",
          key: hash([pid, cid, stamp, cal.updatedAt, due.map((x) => x.id), cal.missing]),
          title: due.length
            ? L("Des créneaux sont passés", "Past time slots")
            : L("Ton calendrier a des places libres", "Your calendar has gaps"),
          detail: due.length
            ? L(
                `${due.length} créneau(x) passé(s) sans confirmation de publication. Vérifie les envois avant de les déplacer.`,
                `${due.length} past slots without publication confirmation. Check them before rescheduling.`,
              )
            : calendarGapMessage(cal),
          prompt: due.length
            ? L(
                "Relis mon calendrier et propose de nouvelles dates pour les créneaux passés. Attends ma confirmation.",
                "Review overdue items and suggest new dates. Wait for confirmation.",
              )
            : L(
                "Repère les réseaux et créneaux à compléter. Propose les adaptations manquantes et des idées pour les créneaux vides, sans publier.",
                "Check for missing networks and empty slots. Suggest adaptations and topics without publishing.",
              ),
        },
      };
    }
  }
  const check = checks(pid).sort((a, b) => b.at - a.at)[0];
  if (check)
    return {
      card: {
        kind: "review",
        key: hash([pid, cid, stamp, check.reviewId]),
        title: L(check.fr + " à vérifier", "Review " + check.en),
        detail: L(
          "Le projet a évolué. Ce contenu pourrait encore reprendre une ancienne information.",
          "The project changed. This content might still use older information.",
        ),
        prompt: L(
          "Vérifie la cohérence de la rubrique « " +
            check.fr +
            " » avec les derniers changements. Signale les écarts précis sans rien modifier.",
          "Check " + check.en + " for discrepancies with recent changes, without editing anything.",
        ),
      },
    };
  const result = measurements(pid).comparison;
  if (
    result &&
    result.top.id !== result.other.id &&
    !hidden([result.top.title, result.other.title, result.top.angle, result.other.angle].join(" "))
  ) {
    const top = result.top,
      other = result.other;
    const labels: Record<string, string> = {
      views: "vues",
      clicks: "clics",
      impressions: "impressions",
      reach: "comptes atteints",
      interactions: "interactions",
      likes: "mentions J’aime",
      comments: "commentaires",
      shares: "partages",
      saves: "enregistrements",
      engagement: "engagement",
    };
    return {
      card: {
        kind: "performance",
        key: hash([pid, cid, stamp, top.id, other.id, top.metric, top.value, other.value]),
        title: L("Une idée à tester sur " + top.network, "An idea to test on " + top.network),
        detail: L(
          "« " +
            top.title +
            " » a obtenu " +
            top.value +
            " " +
            labels[top.metric] +
            ", contre " +
            other.value +
            " pour « " +
            other.title +
            " ». Ce sont des volumes bruts.",
          "“" +
            top.title +
            "” recorded " +
            top.value +
            " " +
            top.metric +
            " compared with " +
            other.value +
            " for “" +
            other.title +
            "”. These are raw counts.",
        ),
        prompt: L(
          "Compare les publications à l’origine de cette suggestion, indique ce qui reste incertain et propose un test éditorial sans publier.",
          "Compare these posts and suggest an editorial experiment without publishing.",
        ),
      },
    };
  }
}
export function candidate(pid: string, cid: string) {
  return readSnapshot(() => pick(pid, cid));
}
export function initiativeFor(cid: string, pid: string | null, r: SynaRun | null): Suggestion | undefined {
  if (
    !pid ||
    activeRun(cid) ||
    (r && ["waiting_user", "failed", "cancelled"].includes(r.status)) ||
    propositionOuverte(cid, pid)?.ouverte
  )
    return;
  const user = one(
    "SELECT content_json FROM syna_messages WHERE conversation_id=? AND role='user' ORDER BY seq DESC LIMIT 1",
    cid,
  );
  if (json<any>(user?.content_json, {}).discussion) return;
  const selected = candidate(pid, cid);
  if (!selected) return;
  const seen = one(
    "SELECT 1 FROM syna_messages WHERE conversation_id=? AND role='event' AND json_extract(content_json,'$.kind')='initiative_hidden' AND json_extract(content_json,'$.key')=? LIMIT 1",
    cid,
    selected.card.key,
  );
  return seen ? undefined : selected;
}
