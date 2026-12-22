/**
 * LE MESSAGER DES IMAGES (22 décembre 2026). Les mots du propriétaire, le 27 novembre 2026 : « si elle a l'API d'OpenAI, elle
 * a juste à lui demander le logo 6 qu'il va le faire sur la planche » ; « Un peu comme si c'était le pigeon voyageur entre le
 * client et les api ? » ; « Quand c'est une image c'est open ia ».
 *
 * Il parle d'une ou de plusieurs images de son projet, il dit ce qu'il veut : SINA porte ses mots et ces images à OpenAI,
 * sans rien y ajouter. L'original est toujours gardé, le résultat est un nouveau fichier. Une carte donne le prix avant.
 * Les gestes propres à une étape (choisir un logo, refaire une photo du site…) gardent leur outil : celui-ci sert à tout ce
 * qu'ils ne savent pas faire.
 */
import sharp from "sharp";
import { createHash } from "node:crypto";
import { z } from "zod";
import { L } from "../../i18n-server";
import { enqueue, PermanentError, type JobContext } from "../../jobs";
import { assetData, assetUrl, getAsset, saveAsset } from "../../library";
import { loadProject } from "../../projects";
import { routeDesImagesDeSina } from "../../ai/media-routing";
import { aiImageDemandee, photoRequestMaxMicro, withQuotedImageRoute } from "../../ai/media-providers";
import { withTrace } from "../../ai/trace";
import { controlePersonnes, modererEntree } from "../../atelier/garde-fous";
import { moderation } from "../../atelier/moderation";
import { photoAvecAccord } from "../../atelier/service";
import { peopleAllowed } from "../../people-policy";
import { journeyOf } from "../journey";
import type { AgentTool, ToolContext } from "../types";
import { project } from "../tools/common";
import { imageDuProjet, trouverUneImage } from "./regards";

export const SINA_IMAGE_JOB = "syna.image";
export const FORMATS = ["1:1", "4:5", "2:3", "3:2", "9:16", "16:9"] as const;
type Format = (typeof FORMATS)[number];
type Args = { images?: string[]; demande: string; format?: Format };
/** Sa demande, plus le nom de chaque image jointe : borne du devis, la même que celle de la réservation. */
const DEMANDE_MAX = 1500, OCTETS_MAX = 6000;

/** Le format le plus proche de l'image de départ : une retouche garde ses proportions. */
export function formatDe(largeur: number, hauteur: number): Format {
  const r = largeur / Math.max(1, hauteur), v = (f: Format) => { const [a, b] = f.split(":").map(Number); return a / b; };
  return [...FORMATS].sort((a, b) => Math.abs(Math.log(v(a) / r)) - Math.abs(Math.log(v(b) / r)))[0];
}

type Depart = { assetId: string; nom: string };
/** Les images dont il parle, retrouvées dans son projet ; une désignation sans image arrête tout, avant toute dépense. */
async function images(ctx: ToolContext, refs: readonly string[] | undefined): Promise<Depart[]> {
  const j = journeyOf(ctx.conversationId), out: Depart[] = [];
  for (const ref of refs ?? []) {
    const v = await trouverUneImage(ref, { cid: ctx.conversationId, projectId: ctx.projectId, j });
    if (typeof v === "string") throw new Error(v);
    for (const im of v) {
      if (!im.assetId) throw new Error(L(`${im.label} : cette image n'est pas un fichier de son projet. Pour son site, sers-toi des outils du site ; pour une photo jointe, attends que son projet existe.`, `${im.label}: not a project file.`));
      out.push({ assetId: im.assetId, nom: im.label });
    }
  }
  const uniques = out.filter((x, i) => out.findIndex((y) => y.assetId === x.assetId) === i);
  if (uniques.length > 4) throw new Error(L("Quatre images de départ au plus pour une demande.", "Four starting images at most."));
  return uniques;
}

/** Les mêmes garde-fous que l'atelier, sans son accord d'utilisation : personne sans accord écrit, demande et photos vérifiées. */
async function verifier(ctx: ToolContext, demande: string, depart: readonly Depart[]): Promise<void> {
  const lang = L("fr", "en") === "en" ? "en" as const : "fr" as const;
  const accord = peopleAllowed(ctx.projectId) || depart.some((d) => photoAvecAccord(ctx.projectId!, d.assetId));
  const personnes = controlePersonnes(demande, accord, lang);
  if (personnes) throw new Error(`${personnes}${L(" (Si sa demande ne montre en fait personne, redis-la sans ce mot.)", "")}`);
  const siennes: { mime: string; base64: string }[] = [];
  for (const d of depart) {
    const a = getAsset(d.assetId);
    if (a && ["upload", "site", "link"].includes(a.origin)) siennes.push({ mime: "image/jpeg", base64: (await sharp(assetData(a), { failOn: "none" }).rotate().resize(768, 768, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer()).toString("base64") });
  }
  const v = await modererEntree({ texte: demande, images: siennes }, moderation, lang);
  if (!v.ok) throw new Error(v.raison);
}

async function formatVoulu(a: Args, depart: readonly Depart[]): Promise<Format> {
  if (a.format) return a.format;
  const premiere = depart[0] ? getAsset(depart[0].assetId) : null;
  if (!premiere) return "4:5";
  const m = await sharp(assetData(premiere), { failOn: "none" }).metadata().catch(() => null);
  return m?.width && m.height ? formatDe(m.width, m.height) : "4:5";
}

const prixMax = (n: number, aspect: Format) => photoRequestMaxMicro(routeDesImagesDeSina(), { prompt: "x".repeat(OCTETS_MAX), references: n, aspect, quality: "high" });

export const demanderTool: AgentTool<Args> = {
  name: "images.demander", module: "images", kind: "generate", needsProject: true, natif: true,
  description: "Porte sa demande à l'outil d'images, telle quelle, avec les images dont il parle : changer un détail, garder l'idée et l'améliorer, mélanger deux images, en faire une nouvelle. images = de 0 à 4 images de départ (« esquisse 6 », « planche B », « logo 3 », « publication 2 », l'identifiant d'un fichier ou d'une pièce jointe). demande = ce qu'il veut, avec ses mots ; n'ajoute que ce qu'il faut pour être compris sans vos échanges (ce que désigne « celui-là », ce qui ne doit pas bouger), jamais un style de ton cru. format = celui de l'image de départ si tu ne dis rien. L'original est gardé ; le résultat est un nouveau fichier que tu regardes avant de le montrer. Pas pour les logos numérotés à améliorer (logo.ameliorer) ni pour les photos déjà posées sur son site (custom.photo).",
  args: z.object({ images: z.array(z.string().min(1).max(80)).max(4).optional(), demande: z.string().trim().min(3).max(DEMANDE_MAX), format: z.enum(FORMATS).optional() }).strict(),
  estimate: async (ctx, a) => {
    project(ctx);
    const depart = await images(ctx, a.images);
    await verifier(ctx, a.demande, depart);
    const max = prixMax(depart.length, await formatVoulu(a, depart));
    return { maxMicro: max, probableMicro: Math.round(max * 0.8), label: L("une image, d'après ta demande", "one image, from your request") };
  },
  // Ce qui part à l'outil d'images est écrit pour lui, pas pour le client : la carte dit de quelle image on part, SINA explique le reste au-dessus.
  preview: async (ctx, a) => {
    const depart = await images(ctx, a.images).catch(() => []);
    return depart.length
      ? L(`Une nouvelle image à partir de ${depart.map((d) => `« ${d.nom} »`).join(" et ")}, d'après ta demande. L'original est gardé.`, `A new image from ${depart.map((d) => `“${d.nom}”`).join(" and ")}, from your request. The original is kept.`)
      : L("Une nouvelle image, d'après ta demande.", "A new image, from your request.");
  },
  run: async (ctx, a) => {
    const p = project(ctx), depart = await images(ctx, a.images);
    const aspect = await formatVoulu(a, depart), capMicro = prixMax(depart.length, aspect);
    const cle = createHash("sha256").update(JSON.stringify([a.demande, depart.map((d) => d.assetId), aspect])).digest("hex").slice(0, 16);
    const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_IMAGE_JOB, label: L("Une image, d'après ta demande (SINA)", "An image, from your request (SINA)"), payload: { projectId: p.id, conversationId: ctx.conversationId, demande: a.demande, images: depart, aspect, capMicro }, maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:image:${cle}` });
    return { ok: true, jobs: [job.id], summary: L("Ton image se prépare ; je la regarde avant de te la montrer.", "Your image is being made; I check it before showing it.") };
  },
};

const Payload = z.object({ projectId: z.string(), conversationId: z.string(), demande: z.string().min(1), images: z.array(z.object({ assetId: z.string(), nom: z.string() })).max(4), aspect: z.enum(FORMATS), capMicro: z.number().min(0) });
/** Remplaçable par les essais (aucun appel réel). */
export const imagesDemandeesDeps: { creer?: typeof aiImageDemandee } = {};

/** La tâche : une seule image, un seul envoi, jamais relancée seule. */
export async function runSinaImageJob(ctx: JobContext) {
  const a = Payload.parse(ctx.payload), p = loadProject(a.projectId);
  const depart = a.images.map((d) => {
    const x = imageDuProjet(d.assetId, p.id);
    if (typeof x === "string") throw new PermanentError(L(`${d.nom} : ${x}. Rien n'a été décompté.`, `${d.nom}: ${x}. Nothing was charged.`));
    return { nom: d.nom, data: assetData(x) };
  });
  const who = { userId: p.userId, projectId: p.id };
  const data = await withTrace({ jobId: ctx.job.id, projectId: p.id, step: "syna-image", costCapMicro: a.capMicro }, () =>
    withQuotedImageRoute(routeDesImagesDeSina(), () => (imagesDemandeesDeps.creer ?? aiImageDemandee)({ ...who, jobId: ctx.job.id, usageKey: `${ctx.job.id}:image` }, { demande: a.demande, images: depart, aspect: a.aspect })));
  const nom = a.images.length ? `${a.images[0].nom}, d'après ta demande` : "Une image, d'après ta demande";
  const asset = await saveAsset({ ...who, data, name: `${nom.replace(/[«»"/\\]/g, "").slice(0, 70)}.png`, mime: "image/png", role: "creation", origin: "generated", status: "ready", ...(a.images[0] ? { sourceAssetId: a.images[0].assetId } : {}), meta: { synaImage: { demande: a.demande, de: a.images.map((d) => d.assetId) } } });
  return { assetId: asset.id, href: assetUrl({ id: asset.id }), label: nom, notice: L("Ton image est prête.", "Your image is ready.") };
}
