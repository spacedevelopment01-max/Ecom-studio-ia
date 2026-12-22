/**
 * SINA (#492) — étape 11 : outils du calendrier de publication MANUEL (gratuits, sans IA, aucune publication réelle).
 * Le client publie lui-même ; SINA prépare le calendrier, le lit, coche ce qu'il a publié et déplace une date.
 * Moteur : src/lib/syna-agent/calendar.ts. Outils exportés ici, enregistrés dans le registre par ailleurs.
 */
import { z } from "zod";
import { L } from "../../i18n-server";
import { PLATFORMS } from "../../social-v2/platforms";
import type { AgentTool, Change } from "../types";
import { project, short } from "./common";
import { all } from "../../db";
import { horsDuChemin, journeyOf } from "../journey";
import { checkedAds } from "../parcours-preuves";
import { offrirLesPublicationsDeLaMarque } from "../publications-de-la-marque";
import { calendarCoverage, calendarGapMessage, calendarView, markDone, moveEntry, planCalendar, readCalendar, type Calendar, type CalendarRequest } from "../calendar";

const YMD = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const PlanArgs = z.object({
  startDate: YMD.optional(),
  // Valeurs par défaut quand le client ne précise pas : 7 jours, 1 publication par jour.
  days: z.union([z.literal(7), z.literal(15), z.literal(30)]).default(7),
  perDay: z.number().int().min(1).max(5).default(1),
  times: z.array(HHMM).max(5).optional(),
  networks: z.array(z.enum(PLATFORMS)).max(PLATFORMS.length).optional(),
  emojis: z.boolean().optional(),
  includeAds: z.boolean().optional(),
}).strict();

const openEntries = (c: Calendar | null) => (c?.entries ?? []).filter((e) => e.status === "a_publier").length;
const doneEntries = (c: Calendar | null) => (c?.entries ?? []).filter((e) => e.status === "publie").length;

// Le fil ne garde que les 6 000 premiers caractères d'un résultat. Placer les références
// avant les légendes et les fichiers. Même avec cinq réseaux absents, 30 lignes tiennent.
function gapPage(gaps: ReturnType<typeof calendarCoverage>["gaps"], offset = 0) {
  const page = gaps.slice(offset, offset + 30);
  const next = offset + page.length;
  return { ...(next < gaps.length ? { nextGapOffset: next } : {}), gaps: page };
}

const planTool: AgentTool<CalendarRequest> = {
  name: "calendar.plan", module: "calendrier", kind: "write", needsProject: true,
  description: "Calendrier MANUEL gratuit des créations existantes, le client publie lui-même. D’abord les 3 publications de marque offertes (Instagram et Facebook). Dès demain sauf startDate, times HH:MM du client ou conseillées. emojis:false retire les émojis. includeAds seulement si le client le demande. Les cases déjà cochées « publié » sont gardées. Rien n'est inventé. Signale les créneaux vides et les adaptations manquantes par réseau. Aucune publication automatique.",
  args: PlanArgs,
  sensitive: (_a, ctx) => !!ctx.projectId && openEntries(readCalendar(ctx.projectId)) > 0,
  preview: (ctx) => { const c = ctx.projectId ? readCalendar(ctx.projectId) : null; return L(`Refaire le calendrier : ${openEntries(c)} case(s) non publiée(s) (sera replacée|seront replacées) ; ${doneEntries(c)} case(s) déjà publiée(s) (reste telle quelle|restent telles quelles).`, `Rebuild the calendar: ${openEntries(c)} unposted entr(y|ies) will be re-placed; ${doneEntries(c)} posted entr(y stays as it is|ies stay as they are).`); },
  run: (ctx, a) => {
    const p = project(ctx), before = readCalendar(p.id);
    // Les trois publications de sa marque finie ouvrent le calendrier, offertes (aucun appel payant) : sur ses réseaux.
    const j = (() => { try { return journeyOf(ctx.conversationId); } catch { return null; } })();
    // Une reprise du planning n'ajoute pas les créations d'une campagne antérieure par accident.
    const scoped = j && !horsDuChemin(j) && (j.ads || j.films?.ad?.length);
    const includeAds = j && !horsDuChemin(j) && j.steps[10]?.status === "skipped" ? false : a.includeAds;
    const campaign = scoped && includeAds ? new Set(checkedAds(p, ctx.conversationId, j)) : undefined;
    if (campaign && (!campaign.size || j?.steps[10]?.status !== "done"))
      return { ok: false, summary: L("Valide d’abord les publicités de cette campagne.", "Approve this campaign first.") };
    // Les réseaux du brief ne disparaissent pas si une déclinaison manque dans les brouillons.
    const preferred = [a.networks, before?.settings.networks, j?.posts?.created?.networks, j?.profiles?.list.map((x) => x.network)]
      .find((list) => list?.length);
    const networks = preferred && PLATFORMS.filter((n) => preferred.includes(n));
    const known = networks ?? all<{ network: string }>("SELECT DISTINCT network FROM posts WHERE project_id=? AND engine='v2'", p.id).map((r) => r.network);
    const marque = j ? offrirLesPublicationsDeLaMarque(p, ctx.user.id, j, known) : { added: [], kept: [], notes: [] as string[] };
    const saved = planCalendar(p, { ...a, networks, includeAds }, undefined, campaign);
    const read = readCalendar(p.id);
    const ok = !!read && read.updatedAt === saved.updatedAt;
    const open = read?.entries.filter((e) => e.kind === "publication" && e.status === "a_publier") ?? [];
    const pubs = new Set(open.map((e) => e.unit)).size, sends = open.length;
    const ads = read?.entries.filter((e) => e.kind === "publicite" && e.status === "a_publier").length ?? 0;
    const v = read ? calendarView(p, read) : null;
    const offertes = read?.entries.filter((e) => e.kind === "publication" && e.unit.startsWith("marque:")).map((e) => e.unit) ?? [];
    const nMarque = new Set(offertes).size;
    const coverage = calendarCoverage(saved);
    const issue = calendarGapMessage(saved, coverage);
    const networkCount = new Set(open.map((e) => e.network)).size;
    const summary = (nMarque ? L(`Les ${nMarque} publication${nMarque > 1 ? "s" : ""} de ta marque ouvre${nMarque > 1 ? "nt" : ""} le calendrier, offerte${nMarque > 1 ? "s" : ""}. `, `Your brand's ${nMarque} post(s) open the calendar, free. `) : "") + (marque.notes.length ? L(`(${marque.notes.join(" ; ")}) `, "") : "") + L(
      `Calendrier de ${saved.settings.days} jours à partir du ${saved.settings.startDate} : ${pubs} publication(s) à faire${sends !== pubs ? `, soit ${sends} envois sur ${networkCount} réseau(x)` : ""}${ads ? `, ${ads} publicité(s) à lancer` : ""}. Tu publies toi-même (pas de publication automatique pour l'instant).`,
      `${saved.settings.days}-day calendar from ${saved.settings.startDate}: ${pubs} post(s) to do${sends !== pubs ? `, i.e. ${sends} sends on ${networkCount} network(s)` : ""}${ads ? `, ${ads} ad(s) to launch` : ""}. You post yourself (no automatic posting for now).`,
    ) + (issue ? " " + issue : "");
    const changes: Change[] = [{ module: "calendrier", object: L("calendrier de publication", "posting calendar"), summary: before ? L("calendrier refait", "calendar rebuilt") : L("calendrier créé", "calendar created"), before: before ? { entries: before.entries.length, settings: before.settings } : null, after: read ? { entries: read.entries.length, settings: read.settings } : null, verified: ok }];
    return { ok, summary, data: { ...gapPage(coverage.gaps), settings: saved.settings, warnings: saved.warnings, missing: saved.missing, missingByNetwork: coverage.byNetwork, leftover: saved.leftover, totals: v?.totals, icsHref: v?.icsHref, printHref: v?.printHref }, changes };
  },
};

const readTool: AgentTool<{ from?: string; to?: string; today?: boolean; gapOffset?: number }> = {
  name: "calendar.read", module: "calendrier", kind: "read", needsProject: true,
  description: "Calendrier manuel du jour (today) ou période AAAA-MM-JJ. Cases avec entryId, horaire, réseau, action, fichier, textes, statut. Agenda .ics et liste imprimable. Déclinaisons manquantes dans gaps. Pour la suite, reprends nextGapOffset dans gapOffset avec les mêmes dates. Lis la source avec posts.list(postId=sourcePostId).",
  args: z.object({ from: YMD.optional(), to: YMD.optional(), today: z.boolean().optional(), gapOffset: z.number().int().nonnegative().optional() }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), cal = readCalendar(p.id);
    if (!cal) return { ok: true, summary: L("Aucun calendrier pour l'instant.", "No calendar yet."), data: null };
    const { days, ...overview } = calendarView(p, cal, a);
    const { totals, settings, autoPublish, icsHref, printHref } = overview;
    const filtered = a.today || a.from || a.to;
    // Les avertissements et les créneaux entièrement vides concernent le mois entier.
    const info = filtered ? { totals, settings, autoPublish, icsHref, printHref } : overview;
    const dates = new Set(days.map((d) => d.ymd));
    const todo = totals.todo + totals.late;
    const coverage = calendarCoverage(cal);
    const page = gapPage(coverage.gaps.filter((g) => dates.has(g.ymd)), a.gapOffset);
    const issue = filtered ? "" : calendarGapMessage(cal, coverage);
    return {
      ok: true,
      summary: a.today ? L(`Aujourd'hui : ${todo} chose(s) à publier.`, `Today: ${todo} thing(s) to post.`) : L(`${totals.done} publiée(s), ${totals.todo} à publier, ${totals.late} en retard.`, `${totals.done} posted, ${totals.todo} to post, ${totals.late} late.`) + (issue ? " " + issue : ""),
      data: { ...page, ...info, days: days.map((d) => ({ ...d, items: d.items.map((i) => ({ ...i, copyText: short(i.copyText, 600) })) })) },
    };
  },
};

const doneTool: AgentTool<{ entryIds: string[]; done: boolean }> = {
  name: "calendar.mark_done", module: "calendrier", kind: "write", needsProject: true,
  description: "Coche (done) ou décoche les cases de calendar.read sur déclaration du client. Une publication cochée passe publiée et ne sera jamais renvoyée. Il peut aussi cocher sur la carte.",
  args: z.object({ entryIds: z.array(z.string().min(1).max(120)).min(1).max(50), done: z.boolean().default(true) }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), r = markDone(p, a.entryIds, a.done), read = readCalendar(p.id);
    const want = a.done ? "publie" : "a_publier";
    const changes: Change[] = r.changed.map((eid) => ({ module: "calendrier", object: eid, summary: a.done ? L("cochée « publié »", "ticked as posted") : L("décochée", "unticked"), after: want, verified: read?.entries.find((e) => e.id === eid)?.status === want }));
    return { ok: !r.refused.length, summary: L(`${r.changed.length} case(s) mise(s) à jour${r.refused.length ? ` ; refusé : ${r.refused.map((x) => `${x.id} (${x.reason})`).join(", ")}` : ""}.`, `${r.changed.length} entr(y|ies) updated${r.refused.length ? `; refused: ${r.refused.map((x) => `${x.id} (${x.reason})`).join(", ")}` : ""}.`), data: { changed: r.changed, refused: r.refused }, changes };
  },
};

const moveTool: AgentTool<{ entryId: string; date: string; time?: string; wholeGroup: boolean; allowSameDay: boolean }> = {
  name: "calendar.move", module: "calendrier", kind: "write", needsProject: true,
  description: "Déplace une case non publiée (AAAA-MM-JJ, HH:MM). wholeGroup inclut les autres réseaux. Date future dans le forfait, allowSameDay seulement sur demande expresse.",
  args: z.object({ entryId: z.string().min(1).max(120), date: YMD, time: HHMM.optional(), wholeGroup: z.boolean().default(true), allowSameDay: z.boolean().default(false) }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), before = readCalendar(p.id)?.entries.find((e) => e.id === a.entryId);
    const r = moveEntry(p, a.entryId, a.date, { time: a.time, wholeUnit: a.wholeGroup, allowSameDay: a.allowSameDay });
    const read = readCalendar(p.id);
    const changes: Change[] = r.moved.map((eid) => { const e = read?.entries.find((x) => x.id === eid); return { module: "calendrier", object: eid, summary: `${before?.ymd ?? "?"} ${before?.time ?? ""} → ${e?.ymd} ${e?.time}`, before: before ? { ymd: before.ymd, time: before.time } : null, after: e ? { ymd: e.ymd, time: e.time } : null, verified: e?.ymd === a.date }; });
    return { ok: changes.every((c) => c.verified), summary: L(`Déplacé au ${a.date}${a.time ? ` à ${a.time}` : ""} (${r.moved.length} case(s)).`, `Moved to ${a.date}${a.time ? ` at ${a.time}` : ""} (${r.moved.length} entr(y|ies)).`), data: { moved: r.moved }, changes };
  },
};

/** Outils de l'étape 11, à ajouter au registre (`TOOL_LIST`). */
export const calendarTools: AgentTool[] = [planTool, readTool, doneTool, moveTool];
