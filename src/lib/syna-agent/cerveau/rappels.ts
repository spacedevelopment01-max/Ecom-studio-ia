/**
 * CE QU'ELLE S'EST ENGAGÉE À FAIRE (22 décembre 2026). Conversation jouée : SINA promet à une céramiste « Je t'écrirai le
 * message pour le laboratoire », la conversation passe à autre chose, et le message n'arrive jamais. Une assistante qu'on
 * garde des années tient ses promesses sans qu'on les lui rappelle.
 *
 * SINA tient donc sa liste : ce qu'elle a promis, ce qu'elle doit demander plus tard, ce qu'elle veut revérifier à une date
 * (« demander samedi comment s'est passé le marché »). Elle la relit à chaque message ; une date arrivée remonte en tête.
 * C'est son pense-bête à elle : le client ne le voit pas, il en voit le résultat. Rien n'est envoyé ni programmé d'office.
 */
import { formatInTimeZone } from "date-fns-tz";
import { z } from "zod";
import { json, one, run, tx } from "../../db";
import type { AgentTool } from "../types";

export type Rappel = { id: string; quoi: string; quand?: string; at: number };
/** Assez pour tenir ses promesses ; au-delà, ce n'est plus une liste qu'on relit. */
export const RAPPELS_MAX = 25;

const etat = (cid: string) => json<Record<string, unknown> & { rappels?: Rappel[] }>(one<{ state_json: string | null }>("SELECT state_json FROM agent_conversations WHERE id=?", cid)?.state_json ?? "{}", {});
export const rappelsDuFil = (cid: string): Rappel[] => (Array.isArray(etat(cid).rappels) ? etat(cid).rappels! : []);
const ecrire = (cid: string, change: (r: Rappel[]) => Rappel[]) => tx(() => {
  const st = etat(cid), rappels = change(Array.isArray(st.rappels) ? st.rappels : []);
  run("UPDATE agent_conversations SET state_json=? WHERE id=?", JSON.stringify({ ...st, rappels }), cid);
  return rappels;
});

const aujourdhui = (at: number) => formatInTimeZone(at, "Europe/Paris", "yyyy-MM-dd");
const enClair = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

/** Les rappels dont la date est arrivée (ou passée). */
export const rappelsDus = (cid: string, at = Date.now()): Rappel[] => rappelsDuFil(cid).filter((r) => r.quand && r.quand <= aujourdhui(at));

/** Sa liste, telle qu'elle la relit : d'abord ce qui est à faire maintenant. */
export function lignesDesRappels(cid: string, at = Date.now()): string {
  const j = aujourdhui(at), tous = rappelsDuFil(cid).sort((a, b) => (a.quand ?? "9999").localeCompare(b.quand ?? "9999") || a.at - b.at);
  if (!tous.length) return "";
  return tous.map((r) => `[${r.id}] ${r.quoi}${r.quand ? (r.quand === j ? " : c'est aujourd'hui" : r.quand < j ? ` : c'était pour ${enClair(r.quand)}` : ` : pour ${enClair(r.quand)}`) : ""}`).join("\n");
}

const Ajout = z.object({ quoi: z.string().trim().min(4).max(240), quand: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date au format AAAA-MM-JJ").optional() }).strict();
export const noterTool: AgentTool<{ rappels?: z.infer<typeof Ajout>[]; faits?: string[] }> = {
  name: "rappel.noter", module: "sina", kind: "write", natif: true,
  description: "Note pour toi ce que tu lui as promis, ce que tu dois lui demander plus tard ou revérifier à une date ; raye ce qui est fait. Tu relis cette liste à chaque message.",
  args: z.object({ rappels: z.array(Ajout).min(1).max(6).optional(), faits: z.array(z.string().min(2).max(8)).min(1).max(RAPPELS_MAX).optional() }).strict().refine((a) => !!a.rappels || !!a.faits, "donne rappels (à noter) ou faits (à rayer)"),
  run: (ctx, a) => {
    const avant = rappelsDuFil(ctx.conversationId), ids = new Set(a.faits ?? []), retires = avant.filter((r) => ids.has(r.id));
    if (a.faits && !retires.length && !a.rappels) return { ok: false, internal: true, summary: `Aucun de ces rappels n'est dans ta liste${avant.length ? ` (elle a : ${avant.map((r) => r.id).join(", ")})` : ", elle est vide"}.` };
    const garde = avant.filter((r) => !ids.has(r.id)), ajouts = a.rappels ?? [];
    if (garde.length + ajouts.length > RAPPELS_MAX) return { ok: false, internal: true, summary: `Ta liste a déjà ${garde.length} rappels (${RAPPELS_MAX} au plus) : raye d'abord ceux qui ne comptent plus (faits).` };
    const pris = new Set(avant.map((r) => r.id)), numero = () => { for (let n = 1; ; n++) if (!pris.has(`r${n}`)) { pris.add(`r${n}`); return `r${n}`; } };
    const neufs: Rappel[] = ajouts.map((r) => ({ id: numero(), quoi: r.quoi, ...(r.quand ? { quand: r.quand } : {}), at: Date.now() }));
    ecrire(ctx.conversationId, (l) => [...l.filter((r) => !ids.has(r.id)), ...neufs]);
    return { ok: true, internal: true, summary: [neufs.length ? `Noté pour toi : ${neufs.map((r) => `[${r.id}] ${r.quoi}`).join(" ; ")}.` : "", retires.length ? `Rayé : ${retires.map((r) => r.quoi).join(" ; ")}.` : ""].filter(Boolean).join(" ") };
  },
};
