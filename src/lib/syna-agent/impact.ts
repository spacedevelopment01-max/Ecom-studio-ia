import { z } from "zod";
import { id, json, now, one, run, tx } from "../db";
import { compteDesCreations } from "../media/compte";
import { L } from "../i18n-server";
import { brandImpact } from "../workflow/propagation";
import { loadProject } from "../projects";
import { listProducts } from "../products/catalog";
import { priceAlerts, simulatePrice } from "./price-impact";
import { readCalendar } from "./calendar";
import { loadCustomTheme } from "./custom-theme/theme";
import { project } from "./tools/common";
import type { AgentTool, ToolResult } from "./types";

const zones = ["marque", "angles", "offre", "site", "publications", "publicites", "videos", "calendrier", "fichiers"] as const;
type Zone = (typeof zones)[number];
const labels: Record<Zone, [string,string]> = {
  marque: ["Marque","Brand"], angles: ["Angles marketing","Marketing angles"], offre: ["Offre","Offer"],
  site: ["Site","Website"], publications: ["Publications","Posts"], publicites: ["Visuels publicitaires","Ad designs"],
  videos: ["Vidéos","Videos"], calendrier: ["Calendrier","Calendar"], fichiers: ["Fichiers","Files"],
};
const phase: Record<Zone, number> = { marque: 2, angles: 3, offre: 4, site: 5, publications: 7, publicites: 8, videos: 7, calendrier: 7, fichiers: 9 };
const downstream: Zone[] = ["site", "publications", "publicites", "videos", "calendrier"];
const links: Record<Zone, Zone[]> = {
  // Ses fichiers ne se « vérifient » pas en bloc : ce qui porte encore un ancien logo est montré, image par image, dans l'onglet Marque.
  marque: ["angles", ...downstream], angles: downstream, offre: ["angles", ...downstream],
  // Retoucher une phrase du site, une publication ou une vidéo ne rend rien d'autre faux : un rappel après chaque retouche ne se lirait plus.
  site: [], publications: [], publicites: [], videos: [], calendrier: [], fichiers: [],
};
/** Le changement de fond n'est qu'un prix ou un nom : le Studio vient de corriger tout ce qui les cite, mot pour mot, et sait dire ce qui resterait (`partout.ts`). */
const suiviALaLettre = (r: ToolResult): boolean => { const fond = (r.changes ?? []).filter((x) => x.module === "catalogue" || x.module === "services"); return fond.length > 0 && fond.every((x) => x.summary.split("\n").filter((l) => l.trim()).every((l) => /^(?:Prix|Nom|Price|Name)(?![\p{L}])[^·]*· /u.test(l.trim()))); };

export function inventory(pid: string): Record<Zone, number> {
  const p = loadProject(pid), cal = readCalendar(pid);
  const crees = compteDesCreations(pid), c = one<{ posts: number; files: number; site: number }>(
    `SELECT (SELECT COUNT(*) FROM posts WHERE project_id=? AND status NOT IN ('cancelled','published')) posts,
     (SELECT COUNT(*) FROM assets WHERE project_id=? AND deleted_at IS NULL) files,
     (SELECT COUNT(*) FROM theme_versions v JOIN projects p ON v.id=p.current_theme_version_id AND v.project_id=p.id WHERE p.id=?) site`,
    pid, pid, pid)!;
  return {
    marque: Number(!!p.brand), angles: p.strategy?.angles?.length ?? 0,
    offre: p.business === "services" ? p.services.services.length : listProducts(pid).length,
    site: loadCustomTheme(pid)?.pages.length || c.site, publications: c.posts, publicites: crees.publicites,
    videos: crees.videos, calendrier: cal?.entries.filter((e) => e.status === "a_publier").length ?? 0, fichiers: c.files,
  };
}

type Review = { id: string; from: Zone; at: number };
type Reviews = Partial<Record<Zone, Review>>;
type State = { impact?: Reviews };
function state(pid: string) {
  const row = one<{ id: string; state_json: string }>("SELECT id,state_json FROM agent_conversations WHERE project_id=?", pid);
  return { cid: row?.id, st: json<State>(row?.state_json ?? "{}", {}) };
}
function save(cid: string, st: State) {
  run("UPDATE agent_conversations SET state_json=?,updated_at=? WHERE id=?", JSON.stringify(st), now(), cid);
}
export function checks(pid: string, counts = inventory(pid)) {
  const { st } = state(pid);
  return zones.flatMap((zone) => {
    const r = st.impact?.[zone];
    return r && counts[zone] && zone !== "fichiers" ? [{ zone, phase: phase[zone], fr: labels[zone][0], en: labels[zone][1], reviewId: r.id, from: r.from, at: r.at }] : [];
  });
}
export function pendingHint(pid: string) {
  const { st } = state(pid);
  if (!st.impact || !Object.keys(st.impact).length) return "";
  const areas = checks(pid).map((x) => x.fr);
  return areas.length ? "Cohérence à vérifier avec le client (aucune propagation automatique) : " + areas.join(", ") + "." : "";
}
function affected(tool: string): Zone | undefined {
  if (tool === "project.profile") return "offre";
  switch (tool.split(".")[0]) {
    case "brand": case "identity": case "logo": return "marque";
    case "angles": return "angles";
    case "catalogue": case "services": case "activity": case "product": return "offre";
    case "blog": case "custom": case "site": return "site";
    case "posts": return "publications";
    case "ads": return "publicites";
    case "videos": return "videos";
  }
}

/** Une piste de relecture signale une dépendance possible. Elle ne modifie et ne valide jamais le support. */
export function noteImpact(pid: string, cid: string, tool: string, result: ToolResult) {
  if (!result.ok || !result.changes?.some((x) => x.verified)) return "";
  // Il vient de valider son site, ou de le mettre en ligne : ses informations du jour y sont, le rappel « à vérifier » n'a plus lieu d'être.
  if (tool === "custom.choose" || tool === "site.enligne") return tx(() => { const s = state(pid); if (s.cid === cid && s.st.impact?.site) { delete s.st.impact.site; save(cid, s.st); } return ""; });
  // Valider ne change rien : ce qui a bougé avant a déjà son rappel, et une image de sa planche refaite ne rend rien d'autre faux (23 décembre 2026).
  if (tool === "activity.validate" || (tool === "brand.kit_validate" && (result.data as { memeMarque?: boolean } | undefined)?.memeMarque)) return "";
  // Les coordonnées de son entreprise : le Studio les change lui-même partout où elles se lisent, et dit au mot près ce qui resterait (partout.ts).
  if (tool === "activity.company") return "";
  if (tool === "studio.apply" && suiviALaLettre(result)) return tx(() => { const s = state(pid); if (s.cid === cid && s.st.impact) { for (const z of zones) if (s.st.impact[z]?.from === "offre") delete s.st.impact[z]; save(cid, s.st); } return ""; });
  if (tool === "project.undo") tool = (result.data as { restoredTool: string }).restoredTool;
  const sources = tool === "studio.apply" || tool === "studio.undo" ? (result.data as {sources:string[]}).sources : [tool];
  const origins = new Set(sources.map(affected).filter((z): z is Zone => !!z));
  if (!origins.size) return "";
  const counts = inventory(pid), todo = new Map<Zone, Zone>();
  for (const from of origins) for (const z of links[from]) if (counts[z] > 0 && !todo.has(z)) todo.set(z,from);
  if (!todo.size) return "";
  return tx(() => {
    const s = state(pid);
    if (s.cid !== cid) return "";
    const impact = s.st.impact ??= {};
    for (const [zone,from] of todo) impact[zone] = { id: id(), from, at: now() };
    save(cid, s.st);
    return "À contrôler si pertinent, sans les modifier ni déclarer d’erreur : " + [...todo.keys()].map((z) => labels[z][0]).join(", ") + ".";
  });
}
const impactArgs = z.object({ change: z.enum(zones).optional(), productId: z.string().min(1).max(80).optional(),
  price: z.number().min(0).max(1e8).multipleOf(0.01).optional() }).strict().refine((a) => a.price === undefined || !!a.productId);
const impact: AgentTool<z.infer<typeof impactArgs>> = {
  name: "project.impact", module: "projet", kind: "read", needsProject: true,
  description: "Supports concernés si une partie change, envois prévus et rappels à vérifier. Simulation tarifaire sans écriture avec productId et price en unités monétaires.",
  args: impactArgs,
  run(ctx, { change, productId, price }) {
    const p = project(ctx), counts = inventory(p.id);
    const item = productId && listProducts(p.id).find((x) => x.id === productId);
    const simulation = item && price != null ? simulatePrice(p.id, item, Math.round(price*100)) : null;
    if (price != null && !simulation) return { ok:false, summary:L("Vérifie le produit et son prix de départ.", "Check the product and its base price.") };
    const candidates = (change ? links[change] : [...zones]).filter((z) => counts[z] > 0);
    const previousIdentity = !change || change === "marque" ? brandImpact(p).items.slice(0, 10).map(({ key, label, changes, userEdited, reapproval }) =>
      ({ key, label, changes, userEdited, reapproval })) : [];
    const dates = (readCalendar(p.id)?.entries ?? []).filter((e) => e.status === "a_publier").slice(0, 6)
      .map(({ ref, kind, ymd, network }) => ({ ref, kind, ymd, network }));
    return { ok: true, summary: L("Supports existants relus. Les liens restent à vérifier.", "Existing work checked. Possible dependencies need review."),
      data: { counts, candidates, dates, reviews: checks(p.id, counts), previousIdentity, ...(simulation ? { simulation } : { priceAlerts: priceAlerts(p.id) }) } };
  },
};
const checked: AgentTool<{ reviewId: string }> = {
  name: "project.review", module: "projet", kind: "write", needsProject: true, sensitive: true,
  description: "Retire le rappel de project.impact après accord. Aucun contenu validé.",
  args: z.object({ reviewId: z.string().min(1).max(40) }).strict(),
  preview(ctx, { reviewId }) {
    const area = checks(project(ctx).id).find((x) => x.reviewId === reviewId);
    return area ? L(`Tu confirmes avoir vérifié « ${area.fr} » et veux retirer ce rappel ?`, `Mark “${area.en}” as checked and clear this reminder?`) : L("Ce rappel a changé.", "This reminder changed.");
  },
  run: (ctx, { reviewId }) => tx(() => {
    const p = project(ctx), { cid, st } = state(p.id);
    const target = zones.find((z) => st.impact?.[z]?.id === reviewId);
    if (!target || !cid || ctx.conversationId !== cid) return { ok: false, summary: L("Rappel expiré ou remplacé.", "Reminder expired or replaced.") };
    delete st.impact![target];
    save(cid, st);
    const ok = !state(p.id).st.impact?.[target], summary = L("Rappel retiré.", "Reminder cleared.");
    return { ok, summary, changes: [{ module: "projet", object: L(...labels[target]), summary, verified: ok }] };
  }),
};
export const impactTools = [impact, checked];
