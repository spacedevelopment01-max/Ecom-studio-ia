/**
 * Ce que partagent les trois temps du site dessiné (`job.ts` : l'accueil ; `site.ts` : les autres pages, les retouches, le vrai site) :
 * un appel de texte et son plafond, un dessin fait, relu et refait une fois, les logos prêts à être joints. Chaque étape a son point
 * de reprise : rien de fait n'est repayé.
 */
import sharp from "sharp";
import type { z } from "zod";
import { L } from "../../i18n-server";
import { UserFacingError, type JobContext } from "../../jobs";
import type { Project } from "../../projects";
import { assetData, getAsset, saveAsset } from "../../library";
import { llmJson, plafondDuPremierAppel, type LlmCall } from "../../ai/llm";
import { currentTrace, SEUIL_DE_L_ANNONCE, withTrace } from "../../ai/trace";
import { one } from "../../db";
import { aiSitePageMockup, withQuotedImageRoute } from "../../ai/media-providers";
import { jobSpentMicro } from "../budget";
import { mockupImageRoute } from "../mockup-code/tools";
import { sinaModels } from "../models";
import { DESSIN_COUTS, plafondDuDessin } from "./couts";
import { consigneCorrigee, RELECTURE_DESSIN_SYSTEM, RelectureDessinSchema, type RelectureDessin } from "./methode";
import type { DessinFait } from "./etat";

export type Tache = { ctx: JobContext; p: Project; capMicro: number };
/** La trace d'une étape : jamais plus que son plafond, jamais plus que ce qui reste à la tâche. */
export const traceDe = (t: Tache, step: string, cap: number) => { const deja = jobSpentMicro(t.ctx.job.id); return { jobId: t.ctx.job.id, projectId: t.p.id, step, costCapMicro: deja + Math.min(cap, Math.max(0, t.capMicro - deja)) }; };
/** Les réserves de la tâche : combien sont encore ouvertes, et la dernière posée. */
const reserves = (jobId: string) => { const r = one<{ ouvertes: number; derniere: number | null }>("SELECT SUM(status='held') ouvertes, MAX(rowid) derniere FROM ai_reservations WHERE job_id = ?", jobId); return { ouvertes: r?.ouvertes ?? 0, derniere: r?.derniere ?? 0 }; };
const departs = new Map<string, Promise<unknown>>(), souffler = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** Au-delà, une réserve restée ouverte n'est plus celle d'un appel en cours (tâche coupée) : l'appel part et suit la règle ordinaire. */
const ATTENTE_MAX_MS = 10 * 60_000;
/**
 * CHACUN SON TOUR (23 décembre 2026). Un appel parti met de côté son prix MAXIMAL jusqu'à sa réponse : trois appels ensemble engagent bien
 * plus qu'ils ne coûteront, et la tâche pouvait s'arrêter « au double de l'annonce » au milieu d'un travail au prix annoncé. Un appel qui ne
 * tient pas à côté des réserves encore ouvertes attend qu'un autre rende la sienne ; quand plus rien n'est ouvert, il part et le vrai arrêt
 * joue. Les départs se font l'un après l'autre : deux appels ne prennent jamais la même place.
 */
export async function sonTour<R>(t: Pick<Tache, "ctx" | "capMicro">, reserve: number, partir: () => Promise<R>): Promise<R> {
  const id = t.ctx.job.id, annonce = currentTrace().annonceMicro, limite = Math.min(t.capMicro, annonce ? annonce * SEUIL_DE_L_ANNONCE : Infinity);
  const tour = (departs.get(id) ?? Promise.resolve()).then(async () => {
    for (const t0 = Date.now(); reserves(id).ouvertes && jobSpentMicro(id) + reserve > limite && Date.now() - t0 < ATTENTE_MAX_MS;) await souffler(250);
    // Il part ; le suivant attend seulement que sa réserve soit posée (ou qu'il ait déjà fini).
    const avant = reserves(id).derniere, appel = partir(); let fini = false;
    void appel.then(() => { fini = true; }, () => { fini = true; });
    while (!fini && reserves(id).derniere <= avant) await souffler(15);
    return { appel };
  });
  departs.set(id, tour.catch(() => undefined).then(() => { if (departs.get(id) === suite) departs.delete(id); }));
  const suite = departs.get(id);
  return (await tour).appel;
}
/**
 * Un appel de texte plafonné au coût maximal de SA vraie demande (29 novembre 2026, règle « le premier appel normal part
 * toujours » : mesuré sur la fiche enrichie de Havane, le juge du plan frôlait son plafond fixe), jamais sous le plafond
 * mesuré de l'étape, toujours dans le plafond de la tâche. Le devis ne change pas. `ensemble` : plusieurs appels partent en même
 * temps, chacun à son tour (`sonTour`), seul le plafond de la tâche les retient (chacun voit la dépense des autres).
 */
export async function demander<S extends z.ZodType>(t: Tache, etape: string, cap: number, call: Partial<LlmCall> & Pick<LlmCall, "task" | "system" | "prompt" | "promptKey" | "maxTokens">, schema: S, o: { ensemble?: boolean } = {}): Promise<z.infer<S>> {
  const demande = { nouvelleSiChangee: true, sansRelanceCoupee: true, userId: t.p.userId, projectId: t.p.id, jobId: t.ctx.job.id, maxOutputTokens: call.maxTokens, ...call } as LlmCall;
  const vraie = (await plafondDuPremierAppel(demande, schema, { strict: true })).totalMicro;
  if (o.ensemble) return withTrace({ jobId: t.ctx.job.id, projectId: t.p.id, step: etape, costCapMicro: t.capMicro }, () => sonTour(t, vraie, () => llmJson(demande, schema, { strict: true })));
  return withTrace(traceDe(t, etape, Math.max(cap, vraie)), () => llmJson(demande, schema, { strict: true }));
}
export const petit = async (b: Buffer, cote: number) => sharp(b).resize(cote, cote, { fit: "inside", withoutEnlargement: true }).png().toBuffer();

/** Version claire du logo, sans IA : les pixels sombres passent à la couleur claire de la marque (fonds sombres). */
export async function logoClair(png: Buffer, clair = "#FFF6E0"): Promise<Buffer> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(clair.slice(i, i + 2), 16));
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 0 && data[i] < 90 && data[i + 1] < 90 && data[i + 2] < 120) { data[i] = r; data[i + 1] = g; data[i + 2] = b; }
  return sharp(data, { raw: info }).png().toBuffer();
}
/**
 * Le logo pour le pied de page d'un dessin, sans IA : sa version claire déjà posée sur le fond sombre de la marque, avec une
 * marge (essai réel du 29 novembre 2026 : joint foncé, le logo redessiné en clair par le modèle d'images perdait sa ligne
 * sous le nom). Le dessinateur n'a plus qu'à le poser tel quel.
 */
export async function logoSurFondSombre(png: Buffer, clair = "#FFF6E0", sombre = "#111111"): Promise<Buffer> {
  const net = await logoClair(png, clair), m = await sharp(net).metadata();
  const w = m.width ?? 1, h = m.height ?? 1, marge = Math.round(0.12 * Math.max(w, h));
  return sharp({ create: { width: w + 2 * marge, height: h + 2 * marge, channels: 4, background: sombre } }).composite([{ input: net, left: marge, top: marge }]).png().toBuffer();
}
/** Le logo du projet, ou rien n'est dessiné. */
export function logoDuProjet(p: Project): { id: string; data: Buffer } {
  const id = p.brand?.logo?.assetId, asset = id ? getAsset(id) : null;
  if (!id || !asset) throw new UserFacingError(L("Il faut d'abord le logo de la marque.", "The brand logo is needed first."));
  return { id, data: assetData(asset) };
}

export type ReferenceDeDessin = Parameters<typeof aiSitePageMockup>[1]["references"][number];
/**
 * UN DESSIN : fait, relu par le modèle le plus fort (qui n'a pas dessiné), refait UNE fois s'il est refusé, relu encore. Refusé deux
 * fois, il est montré tel quel et son défaut est dit au client : jamais un troisième dessin. Le dessin refait et sa seconde relecture
 * sont comptés au client comme le premier essai (30 novembre 2026, « c'est sur le compte des clients ») ; la carte les compte.
 */
export async function dessinRelu(t: Tache, c: { nom: string; prompt: string; refs: ReferenceDeDessin[]; /** Une page en hauteur ; un écran de téléphone ; une partie seule, en largeur. */ aspect: "2:3" | "9:16" | "3:2"; appareil: DessinFait["appareil"]; sections: number[]; fichier: string; logo: Buffer; relecture: string; reprise?: Parameters<typeof consigneCorrigee>[2]; ensemble?: boolean }): Promise<DessinFait & { refait: boolean }> {
  const { ctx, p } = t, fort = sinaModels().strong;
  const dessiner = (cle: string, texte: string) => ctx.step(cle, async () => {
    const plafond = plafondDuDessin(texte, c.refs.map((r) => r.role), c.aspect), partir = () => withQuotedImageRoute(mockupImageRoute(), () => aiSitePageMockup({ userId: p.userId, projectId: p.id, jobId: ctx.job.id, usageKey: `${ctx.job.id}:${cle}` }, { prompt: texte, references: c.refs, aspect: c.aspect }));
    const img = c.ensemble ? await withTrace({ jobId: ctx.job.id, projectId: p.id, step: `dessin-${cle.slice(7)}`, costCapMicro: t.capMicro }, () => sonTour(t, plafond, partir)) : await withTrace(traceDe(t, `dessin-${cle.slice(7)}`, plafond), partir);
    const asset = await saveAsset({ projectId: p.id, userId: p.userId, data: img as Buffer, name: `${c.fichier}${cle.endsWith(":reprise") ? "-reprise" : ""}.png`, mime: "image/png", role: "dessin", origin: "generated", meta: { dessin: { jobId: ctx.job.id, morceau: c.nom, reprise: cle.endsWith(":reprise") } } });
    return asset.id;
  }) as Promise<string>;
  const relire = (cle: string, assetId: string) => ctx.step(cle, async () => demander(t, `dessin-${cle}`, DESSIN_COUTS.relecture.max, {
    task: "quality_control", system: RELECTURE_DESSIN_SYSTEM, promptKey: "syna-dessin-relecture-1", prompt: c.relecture,
    images: [{ data: await petit(assetData(getAsset(assetId)!), 1536), label: "dessin" }, { data: await petit(c.logo, 512), label: "logo" }],
    maxTokens: 8_000, usageKey: `${ctx.job.id}:${cle}`, routing: { difficulty: "complex", prefer: { provider: fort.provider, model: fort.model, effort: "high" } },
  }, RelectureDessinSchema, { ensemble: c.ensemble })) as Promise<RelectureDessin>;
  const premier = await dessiner(`dessin:${c.nom}`, c.prompt), v1 = await relire(`relecture:${c.nom}`, premier);
  if (!v1.defauts.length) return { nom: c.nom, image: premier, appareil: c.appareil, sections: c.sections, defauts: [], refait: false };
  const final = await dessiner(`dessin:${c.nom}:reprise`, consigneCorrigee(c.prompt, v1, c.reprise)), v2 = await relire(`relecture:${c.nom}:reprise`, final);
  return { nom: c.nom, image: final, appareil: c.appareil, sections: c.sections, defauts: v2.defauts.map((d) => d.detail), refait: true };
}
