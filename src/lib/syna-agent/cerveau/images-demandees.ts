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
import { all, json } from "../../db";
import { L } from "../../i18n-server";
import { enqueue, PermanentError, type JobContext } from "../../jobs";
import { assetData, assetMeta, assetUrl, getAsset, saveAsset, type Asset } from "../../library";
import { remplacerDansLesCampagnes } from "../../campaigns/reunir";
import { corrigerTextes, estEcrit, textesDeLImage, type Correction } from "../../media/textes-graves";
import { editPostV2 } from "../../social-v2/engine";
import { loadProject } from "../../projects";
import { routeDesImagesDeSina } from "../../ai/media-routing";
import { aiImageDemandee, photoRequestMaxMicro, withQuotedImageRoute } from "../../ai/media-providers";
import { withTrace } from "../../ai/trace";
import { controlePersonnes, modererEntree, parleDUnePersonne } from "../../atelier/garde-fous";
import { mentionsPour } from "../../atelier/mentions";
import { moderation } from "../../atelier/moderation";
import { photoAvecAccord } from "../../atelier/service";
import { peopleAllowed } from "../../people-policy";
import { dimensionsDroites, tailleLibre } from "../../image-v2/formats";
import { remplacerDansLeCalendrier } from "../calendar";
import { journeyOf } from "../journey";
import type { AgentTool, ToolContext } from "../types";
import { project } from "../tools/common";
import { imageDuProjet, nomDUneImage, trouverUneImage } from "./regards";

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
async function images(ctx: ToolContext, refs: readonly string[] | undefined, max = 4): Promise<Depart[]> {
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
  if (uniques.length > max) throw new Error(L(`${max === 4 ? "Quatre images de départ" : `${max} images`} au plus pour une demande.`, `${max} images at most.`));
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

type Cadre = { aspect: Format; /** La vraie proportion de l'image de départ (`tailleLibre`) : une retouche revient à son format, ni coupée ni recadrée. */ taille?: string };
async function cadreVoulu(a: Args, depart: readonly Depart[]): Promise<Cadre> {
  if (a.format) return { aspect: a.format };
  const premiere = depart[0] ? getAsset(depart[0].assetId) : null, d = premiere ? await dimensionsDroites(assetData(premiere)).catch(() => null) : null;
  return d && d.w > 1 && d.h > 1 ? { aspect: formatDe(d.w, d.h), taille: tailleLibre(d.w, d.h) } : { aspect: "4:5" };
}

const prixMax = (n: number, cadre: Cadre) => photoRequestMaxMicro(routeDesImagesDeSina(), { prompt: "x".repeat(OCTETS_MAX), references: n, ...cadre, quality: "high" });

export const demanderTool: AgentTool<Args> = {
  name: "images.demander", module: "images", kind: "generate", needsProject: true, natif: true,
  description: "Porte sa demande à l'outil d'images, telle quelle, avec les images dont il parle : changer un détail, garder l'idée et l'améliorer, mélanger deux images, en faire une nouvelle. images = de 0 à 4 images de départ (« esquisse 6 », « planche B », « logo 3 », « publication 2 », l'identifiant d'un fichier ou d'une pièce jointe). demande = ce qu'il veut, avec ses mots ; n'ajoute que ce qu'il faut pour être compris sans vos échanges (ce que désigne « celui-là », ce qui ne doit pas bouger), jamais un style de ton cru. format = celui de l'image de départ si tu ne dis rien. L'original est gardé ; le résultat est un nouveau fichier que tu regardes avant de le montrer. Pas pour les logos numérotés à améliorer (logo.ameliorer) ni pour les photos déjà posées sur son site (custom.photo).",
  args: z.object({ images: z.array(z.string().min(1).max(80)).max(4).optional(), demande: z.string().trim().min(3).max(DEMANDE_MAX), format: z.enum(FORMATS).optional() }).strict(),
  estimate: async (ctx, a) => {
    project(ctx);
    const depart = await images(ctx, a.images);
    await verifier(ctx, a.demande, depart);
    const max = prixMax(depart.length, await cadreVoulu(a, depart));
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
    const cadre = await cadreVoulu(a, depart), capMicro = prixMax(depart.length, cadre);
    const cle = createHash("sha256").update(JSON.stringify([a.demande, depart.map((d) => d.assetId), cadre.aspect])).digest("hex").slice(0, 16);
    const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_IMAGE_JOB, label: L("Une image, d'après ta demande (SINA)", "An image, from your request (SINA)"), payload: { projectId: p.id, conversationId: ctx.conversationId, demande: a.demande, images: depart, ...cadre, capMicro }, maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:image:${cle}` });
    return { ok: true, jobs: [job.id], summary: L("Ton image se prépare ; je la regarde avant de te la montrer.", "Your image is being made; I check it before showing it.") };
  },
};

// ------------------------------------------------------------------------------------------------ ce qui est écrit dans une image

const mots = z.string().trim().min(1).max(200);
type Corriger = { images: string[]; textes: Correction[] };
const CORRIGEABLES = ["draft", "planned", "review", "approved", "scheduled", "paused", "failed"];
/** Les images à corriger, avec ce qui change dans chacune ; une image qui ne porte pas l'ancien texte arrête tout, avant toute dépense. */
async function aCorriger(ctx: ToolContext, a: Corriger): Promise<{ depart: Depart; cadre: Cadre; textes: Correction[] }[]> {
  const out: { depart: Depart; cadre: Cadre; textes: Correction[] }[] = [];
  for (const depart of await images(ctx, a.images, 8)) {
    const x = getAsset(depart.assetId)!, ecrits = textesDeLImage(assetMeta(x));
    // Le Studio sait ce qui est écrit dans une image qu'il a créée ; dans une photo du client, il fait confiance à SINA, qui l'a regardée.
    const textes = ecrits.length ? a.textes.filter((t) => estEcrit(ecrits, t.avant)) : a.textes;
    if (!textes.length) throw new Error(L(`${depart.nom} : ${a.textes.map((t) => `« ${t.avant} »`).join(", ")} n'y est pas écrit. Ce qui s'y lit : ${ecrits.map((t) => `« ${t} »`).join(" ; ").slice(0, 600)}`, `${depart.nom}: this text is not in the image.`));
    out.push({ depart, textes, cadre: await cadreVoulu({ demande: "" }, [depart]) });
  }
  return out;
}
/** Les mots envoyés à l'outil d'images : tout reste, seul ce texte change. */
const demandeDeCorrection = (textes: readonly Correction[]) => `Cette image est terminée et validée. Refais-la à l'identique : même photo, même cadrage, même lumière, mêmes couleurs, même logo, même typographie, même disposition, tous les autres textes mot pour mot. Une seule chose change, ce qui est écrit :
${textes.map((t) => `- « ${t.avant} » devient « ${t.apres} »`).join("\n")}
Le nouveau texte prend exactement la place, la taille, la graisse et la couleur de l'ancien. L'ancien n'apparaît plus nulle part.`;

/**
 * UN PRIX DESSINÉ DANS UNE IMAGE (22 décembre 2026). Le propriétaire : « si le client veut un prix pour un produit […] elle doit
 * modifier toute la publicité à côté ». Ses publications et ses publicités sont des images entières : leur prix est peint dedans. La carte
 * donne le prix pour toutes ; chaque image corrigée devient la version suivante de l'ancienne et prend sa place.
 */
export const corrigerImagesTool: AgentTool<Corriger> = {
  name: "images.corriger", module: "images", kind: "generate", needsProject: true, natif: true,
  description: "Change ce qui est ÉCRIT DANS des images déjà faites (un prix, une date, un mot), sans toucher au reste. Chaque image corrigée prend la place de l'ancienne dans ses publications ; l'ancienne reste dans ses fichiers.",
  args: z.object({ images: z.array(z.string().min(1).max(80)).min(1).max(8), textes: z.array(z.object({ avant: mots, apres: mots }).strict()).min(1).max(12) }).strict(),
  estimate: async (ctx, a) => {
    project(ctx);
    const l = await aCorriger(ctx, a), max = l.reduce((n, x) => n + prixMax(1, x.cadre), 0);
    return { maxMicro: max, probableMicro: Math.round(max * 0.8), label: L(l.length > 1 ? `${l.length} images corrigées` : "une image corrigée", `${l.length} corrected image(s)`) };
  },
  preview: async (ctx, a) => {
    const l = await aCorriger(ctx, a).catch(() => []), noms = l.map((x) => `« ${x.depart.nom.replace(/^Image « | »$/g, "")} »`).join(", ");
    const change = [...new Map(l.flatMap((x) => x.textes).map((t) => [t.avant, t])).values()].map((t) => `« ${t.avant} » devient « ${t.apres} »`).join(" ; ");
    return L(`${change}. Rien d'autre ne change. ${l.length > 1 ? `Les ${l.length} images corrigées prennent la place des anciennes, qui restent` : "L'image corrigée prend la place de l'ancienne, qui reste"} dans tes fichiers (${noms}).`, `${change}. Nothing else changes.`);
  },
  run: async (ctx, a) => {
    const p = project(ctx), l = await aCorriger(ctx, a);
    const jobs = l.map(({ depart, textes, cadre }) => {
      const demande = demandeDeCorrection(textes), cle = createHash("sha256").update(JSON.stringify([textes, depart.assetId])).digest("hex").slice(0, 16);
      return enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_IMAGE_JOB, label: L("Une image corrigée (SINA)", "A corrected image (SINA)"), payload: { projectId: p.id, conversationId: ctx.conversationId, demande, images: [depart], ...cadre, capMicro: prixMax(1, cadre), corrections: textes }, maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:image-corrigee:${cle}` }).id;
    });
    return { ok: true, jobs, summary: L(l.length > 1 ? `${l.length} images se corrigent ; je les regarde avant de te les montrer.` : "L'image se corrige ; je la regarde avant de te la montrer.", "Correcting the image(s); I check them before showing you.") };
  },
};

/** L'image corrigée prend la place de l'ancienne : ses publications pas encore parties (à valider, il doit la voir), son calendrier, ses campagnes. */
function prendreSaPlace(projectId: string, ancien: Asset, neuf: Asset, corrections: readonly Correction[]): string[] {
  const p = loadProject(projectId), touchees: string[] = [];
  for (const x of all<{ id: string; media: string; brief: string; title: string }>(`SELECT id,media,brief,title FROM posts WHERE project_id=? AND status IN (${CORRIGEABLES.map(() => "?").join(",")}) AND lock_token IS NULL AND EXISTS (SELECT 1 FROM json_each(posts.media) m WHERE m.value=?)`, projectId, ...CORRIGEABLES, ancien.id)) {
    const brief = json<{ editorial?: Parameters<typeof editPostV2>[2]["editorial"] }>(x.brief ?? "{}", {});
    editPostV2(p, x.id, { media: json<string[]>(x.media, []).map((m) => (m === ancien.id ? neuf.id : m)), ...(brief.editorial ? { editorial: corrigerTextes(brief.editorial, corrections) } : {}) });
    touchees.push(x.id);
  }
  remplacerDansLeCalendrier(projectId, ancien.id, neuf.id);
  remplacerDansLesCampagnes(projectId, ancien.id, neuf, (x) => corrigerTextes(x, corrections));
  return touchees;
}

const Payload = z.object({ projectId: z.string(), conversationId: z.string(), demande: z.string().min(1), images: z.array(z.object({ assetId: z.string(), nom: z.string() })).max(4), aspect: z.enum(FORMATS), taille: z.string().max(12).optional(), capMicro: z.number().min(0), corrections: z.array(z.object({ avant: z.string(), apres: z.string() })).optional() });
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
    withQuotedImageRoute(routeDesImagesDeSina(), () => (imagesDemandeesDeps.creer ?? aiImageDemandee)({ ...who, jobId: ctx.job.id, usageKey: `${ctx.job.id}:image` }, { demande: a.demande, images: depart, aspect: a.aspect, ...(a.taille ? { taille: a.taille } : {}) })));
  if (a.corrections) {
    const ancien = getAsset(a.images[0].assetId)!, { gate: _g, ...avant } = assetMeta<Record<string, unknown>>(ancien);
    let publications: string[] = [];
    // Même fiche que l'ancienne (ses textes, son contrat de création), avec le nouveau texte : le Studio sait ce qu'elle dit.
    const neuf = await saveAsset({
      ...who, data, name: ancien.name, mime: "image/png", role: ancien.role ?? undefined, folderId: ancien.folder_id, origin: "generated", status: "ready", sourceAssetId: ancien.id, versionOf: ancien.version_of ?? ancien.id,
      meta: { ...corrigerTextes(avant, a.corrections), synaImage: { demande: a.demande, de: [ancien.id], corrections: a.corrections } },
    }, (x) => { publications = prendreSaPlace(p.id, ancien, x, a.corrections!); return undefined; });
    return { assetId: neuf.id, href: assetUrl({ id: neuf.id }), label: nomDUneImage(neuf), publications, notice: L("Ton image est corrigée.", "Your image is corrected.") };
  }
  // Une personne qu'il a demandée (avec son accord) et qui n'est pas la sienne : la mention de la loi suit l'image, comme dans l'atelier.
  const mentions = mentionsPour({ personneCreee: parleDUnePersonne(a.demande) && !a.images.some((d) => assetMeta<{ hasPerson?: boolean }>(getAsset(d.assetId)!).hasPerson) });
  const nom = a.images.length ? `${a.images[0].nom}, d'après ta demande` : "Une image, d'après ta demande";
  const asset = await saveAsset({ ...who, data, name: `${nom.replace(/[«»"/\\]/g, "").slice(0, 70)}.png`, mime: "image/png", role: "creation", origin: "generated", status: "ready", ...(a.images[0] ? { sourceAssetId: a.images[0].assetId } : {}), meta: { synaImage: { demande: a.demande, de: a.images.map((d) => d.assetId) }, ...(mentions.length ? { mentions } : {}) } });
  return { assetId: asset.id, href: assetUrl({ id: asset.id }), label: nom, notice: L("Ton image est prête.", "Your image is ready.") };
}
