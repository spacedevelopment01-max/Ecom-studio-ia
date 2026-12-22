/**
 * Médias d'une entreprise de services (artisan, coach, salon, cabinet, agence, restaurant…).
 * Pas de produit à détourer : les visuels partent des photos réelles fournies (réalisations, équipe, lieu)
 * ou, sans photo, d'une composition typographique et graphique à la marque. Les textes viennent de l'offre
 * réelle (`project.services`) : jamais d'avis, de chiffres, de tarifs ou de diplômes inventés.
 * Avec une IA d'images : images d'ambiance de l'activité, sous consignes d'honnêteté.
 */
import { decide, type GateDecision } from "../quality/gate";
import { gateSave, saveCheck } from "../quality/store";
import { isAutoUsable } from "../quality/usable";
import sharp from "sharp";
import { loadImage } from "@napi-rs/canvas";
import { z } from "zod";
import { all, json, one, run } from "../db";
import { composePoster, savePosterDoc, type PosterAspect } from "../ads-v2/poster";
import { adFitOrder } from "../stock/ad-fit";
import { assetData, saveAsset, type Asset } from "../library";
import { downloadStock, pixabayOnly, searchStock, stockCredit } from "../stock/photos";
import { rankStock, tradeStock } from "../stock/trade-queries";
import { NO_PEOPLE_EN, NO_PEOPLE_QUERY_EN, peopleAllowed, peopleAllowedFor, personCodes, queriesFor } from "../people-policy";
import { loadProject, type Project } from "../projects";
import type { ServiceItem } from "../project-types";
import { FORMATS, renderServiceCard, type Format } from "../media/compose";
import { renderServiceCreatives, SERVICE_SIZES, type ServiceCard, type ServiceFormat, type ServiceIcon } from "../media/creative-html";
import type { VideoFormat, VideoScene, VideoSpec } from "../media/video";
import { ambianceImage, imageProviderAvailable, refundMediaQuota } from "../ai/media-providers";
import { aiQcScene, qcScore, qcTier, type QcTier } from "../ai/tasks";
import { llmConfigured, llmJson } from "../ai/llm";
import { brainContext } from "../ai/context";
import { JobCancelled, JobPaused, UserFacingError, type JobContext } from "../jobs";
import { C, L } from "../i18n-server";
import { brandTypo, palette } from "./images";
import { paletteKey } from "../route-palette";
import { avoidPrompt, photoLine, photoLineInput, photoLinePrompt } from "./photo-line";
import { resolveTrade } from "../brain/trade";
import { ceQuIlVend } from "../faits-du-projet";
import { licenseOf } from "../image-v2/sources";
import { memoOf, remember as rememberCandidate } from "../image-v2/assets";
import crypto from "node:crypto";

// ---------------------------------------------------------------- textes (purs, testables)


/**
 * Contrôle obligatoire d'une image d'ambiance générée (aucun texte ou logo inventé, aucune personne déformée) ou d'une
 * photo libre (stock = true : le métier doit se voir). Le verdict vient de la barrière de qualité : contrôle impossible
 * ou en panne → jamais FINAL ; photo libre « à vérifier » → refusée (on passe à la suivante).
 */
export async function checkAmbiance(b: { userId: string; projectId: string; jobId?: string | null; usageKey: string }, img: Buffer, subject?: string, stock = false, attempt = 0): Promise<{ ok: boolean; tier: QcTier; reason: string; decision: GateDecision }> {
  const deliverable = stock ? "stock_photo" : "image_ambiance";
  const done = (decision: GateDecision) => {
    const tier: QcTier = decision.verdict === "FINAL" ? "good" : decision.verdict === "REJECTED" || decision.action === "regenerate" ? "bad" : "warn";
    return { ok: decision.verdict === "FINAL", tier, reason: decision.verdict === "FINAL" ? "" : [decision.reason, decision.feedback].filter(Boolean).join(L(" — ", " — ")), decision };
  };
  if (!llmConfigured()) return done(decide(deliverable, { checker: "none", score: null }, { attempt }));
  let r: Awaited<ReturnType<typeof aiQcScene>>;
  // Règle de présence humaine : personne visible sans autorisation du client = refus (défaut fatal).
  const people = peopleAllowed(b.projectId);
  try {
    r = await aiQcScene(b, img, subject, stock, { peopleAllowed: people });
  } catch (e) {
    if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
    return done(decide(deliverable, { checker: "ai", score: null, error: (e as Error).message }, { attempt }));
  }
  // Refus explicite du contrôleur (« ok » faux) : jamais FINAL, même avec une note haute.
  const score = r.ok === false ? Math.min(qcScore(r.score), 6.9) : qcScore(r.score);
  return done(decide(deliverable, { checker: "ai", score, codes: personCodes(r.personVisible, people), issues: r.issues }, { attempt }));
}

/**
 * Image d'ambiance contrôlée, avec UNE reprise ciblée si la barrière la demande (défauts précis relevés) : la consigne
 * reprend les défauts pour qu'ils ne se reproduisent pas. Le raté n'est ni gardé ni décompté au client.
 * Une panne du contrôle ne déclenche pas de nouvelle image (on ne repaie pas une image pour refaire un contrôle).
 */
async function ambianceChecked(ictx: { userId: string; projectId: string; jobId?: string | null }, usageKey: string, input: Parameters<typeof ambianceImage>[1], subject?: string): Promise<{ img: Buffer; check: Awaited<ReturnType<typeof checkAmbiance>>; usageKey: string }> {
  const img = await ambianceImage({ ...ictx, usageKey }, input);
  const check = await checkAmbiance({ ...ictx, usageKey: `${usageKey}:qc` }, img, subject, false, 0);
  if (!(check.decision.verdict === "RETRY" && check.decision.action === "regenerate")) return { img, check, usageKey };
  refundMediaQuota(ictx.userId, usageKey);
  const retryKey = `${usageKey}:retry`;
  try {
    const img2 = await ambianceImage({ ...ictx, usageKey: retryKey }, { ...input, prompt: `${input.prompt} A previous attempt was rejected for: ${check.decision.feedback || check.reason}. Avoid exactly these defects.` });
    const check2 = await checkAmbiance({ ...ictx, usageKey: `${retryKey}:qc` }, img2, subject, false, 1);
    return { img: img2, check: check2, usageKey: retryKey };
  } catch (e) {
    if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
    return { img, check, usageKey };
  }
}

/**
 * Sujet des vraies photos du client, reconnu par l'IA de vision (légère) : la prestation qu'elle montre, ou une photo
 * générale du métier. Enregistré avec la photo (meta.service, meta.subject) ; une photo déjà reconnue n'est pas refaite.
 */
export async function tagRealPhotos(ictx: { userId: string; projectId: string; jobId?: string | null }, p: Project): Promise<number> {
  const items = serviceItems(p);
  if (!llmConfigured() || !items.length) return 0;
  const todo = realActivityPhotos(p.id).filter((a) => json<any>(a.meta as any, {}).subjectChecked !== true).slice(0, 8);
  if (!todo.length) return 0;
  const imgs = await Promise.all(todo.map((a) => sharp(assetData(a), { failOn: "none" }).rotate().resize(768, 768, { fit: "inside" }).jpeg({ quality: 80 }).toBuffer()));
  const r = await llmJson(
    {
      task: "photo_triage",
      ...ictx,
      usageKey: `${ictx.jobId ?? "photos"}:photo-subjects:${todo.map((a) => a.id).join(",").slice(0, 60)}`,
      system: "Tu regardes des photos fournies par un artisan ou un professionnel et tu dis ce que chacune montre. Tu ne devines pas : si la prestation n'est pas clairement visible, réponds null.",
      images: imgs.map((data, i) => ({ data, label: `photo ${i + 1}` })),
      prompt: `Prestations : ${items.map((s, i) => `${i + 1}. ${s.name}${s.description ? ` (${clip(s.description, 80)})` : ""}`).join(" ; ")}.
Pour chaque photo, dans l'ordre : le numéro de la prestation clairement montrée (ou null si c'est une photo générale : équipe, lieu, outils, logo…), une courte description en français (8 mots au plus) et « person » : vrai seulement si une personne est clairement visible sur la photo.
Réponds { "photos": [ { "index": 1, "service": 2 | null, "subject": "…", "person": false } ] }.`,
      maxTokens: 1500,
    },
    z.object({ photos: z.array(z.object({ index: z.coerce.number(), service: z.coerce.number().nullable().catch(null), subject: z.string().catch(""), person: z.boolean().catch(false) })) }),
  );
  let n = 0;
  for (const x of r.photos) {
    const a = todo[x.index - 1];
    if (!a) continue;
    const s = x.service ? items[x.service - 1] : undefined;
    const prev = json<Record<string, unknown>>(a.meta as any, {});
    // Photo du client où une personne se voit : repère de la règle de présence humaine (un choix du client, déjà
    // enregistré dans `hasPerson`, n'est jamais remplacé).
    const meta = { ...prev, subjectChecked: true, subject: x.subject || undefined, ...(s ? { service: s.name } : {}), ...(x.person && prev.hasPerson === undefined ? { hasPerson: true } : {}) };
    run("UPDATE assets SET meta = ? WHERE id = ?", JSON.stringify(meta), a.id);
    n++;
  }
  return n;
}

/**
 * Emplacements déjà couverts par les vraies photos : d'abord la prestation que chaque photo montre, puis, pour les
 * photos générales, les emplacements restants dans l'ordre. Les autres sont à remplir (photos libres, puis IA).
 */
export function coveredSlots(p: Project, slots: PhotoSlot[], reals: Asset[]): Set<PhotoSlot> {
  const covered = new Set<PhotoSlot>();
  const items = serviceItems(p);
  let general = 0;
  for (const a of reals) {
    const svc = json<any>(a.meta as any, {}).service as string | undefined;
    const i = svc ? items.findIndex((s) => s.name === svc) : -1;
    const slot = i >= 0 ? (`service:${i}` as PhotoSlot) : null;
    if (slot && slots.includes(slot) && !covered.has(slot)) covered.add(slot);
    else general++;
  }
  // Photos générales (équipe, lieu, outils) : emplacements généraux d'abord (ouverture, bannière, publicité) ;
  // une prestation n'est couverte que par une photo qui la montre — sinon une photo libre ou IA de cette prestation.
  for (const s of slots.filter((x) => !x.startsWith("service:"))) {
    if (general <= 0) break;
    if (covered.has(s)) continue;
    covered.add(s);
    general--;
  }
  return covered;
}

/** Emplacements déjà remplis par une image faite pour eux (photo libre ou image IA, non écartée). */
export function filledSlots(projectId: string): Set<PhotoSlot> {
  return new Set(all<{ s: string }>("SELECT json_extract(meta, '$.slot') s FROM assets WHERE project_id = ? AND role = 'lifestyle' AND deleted_at IS NULL AND status != 'rejected' AND json_extract(meta, '$.slot') IS NOT NULL", projectId).map((x) => x.s as PhotoSlot));
}

/**
 * Photos dès l'analyse (gratuites) : sujet de vos photos reconnu, puis photos libres de droits du métier pour les
 * emplacements vides. Le site et ses aperçus ont de vraies photos avant même la validation de la marque.
 */
export async function earlyServicePhotos(ctx: JobContext, projectId: string): Promise<number> {
  const project = loadProject(projectId);
  const ictx = { userId: project.userId, projectId, jobId: ctx.job.id };
  await tagRealPhotos(ictx, project).catch((e) => {
    if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
    return 0;
  });
  const reals = realActivityPhotos(projectId);
  const covered = coveredSlots(project, stockPhotoSlots(project), reals);
  const filled = filledSlots(projectId);
  const open = stockPhotoSlots(project).filter((s) => !covered.has(s) && !filled.has(s)).map((slot) => ({ slot, aspect: (slot === "ad" ? "1:1" : slot.startsWith("service:") ? "4:5" : "16:9") as "16:9" | "4:5" | "1:1" }));
  const got = await stockFill(ictx, project, open, slug(activityName(project))).catch((e) => {
    if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
    console.warn("[photos libres] indisponibles :", (e as Error).message);
    return [] as { id: string; slot: PhotoSlot }[];
  });
  // Galerie du métier : au moins 10 belles photos libres (Pixabay d'abord) pour le site, les publications et les pubs.
  const more = await stockGallery(ictx, loadProject(projectId), slug(activityName(project))).catch((e) => {
    if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
    console.warn("[photos libres] galerie indisponible :", (e as Error).message);
    return [] as string[];
  });
  return got.length + more.length;
}

/** Recherches de photos libres de droits pour un sujet de publication (IA légère si active, sinon le métier). */
async function topicQueries(ictx: { userId: string; projectId: string; jobId?: string | null }, p: Project, topic: string): Promise<{ lang: "fr" | "en"; queries: string[] }> {
  const trade = [p.product.category, activityName(p)].filter(Boolean)[0] ?? "";
  const known = tradeStock(`${topic} ${trade}`) ?? tradeStock(trade);
  const local = known ? { lang: "en" as const, queries: known.queries.slice(0, 3) } : { lang: "fr" as const, queries: [trade] };
  if (!llmConfigured()) return local;
  try {
    const r = await llmJson(
      {
        task: "classification",
        ...ictx,
        usageKey: `${ictx.jobId ?? "stock"}:topic-queries:${clip(topic, 40)}`,
        system: `You write search queries for royalty-free photo libraries. Short English queries (2 to 4 words) for a concrete, photographable scene that illustrates the post and names the trade: the work being done, its tools or materials, a recognisable result. Never a bare wall, texture, background or building. No brand names, no people's names.${peopleAllowedFor(p) ? "" : NO_PEOPLE_QUERY_EN}`,
        // Métier, gestes, scènes utiles et hors sujet, prestations, zone : contexte du Brain (scope stock).
        context: brainContext(p, "stock"),
        prompt: `Post: ${clip(topic, 300)}\nAnswer { "queries": ["query 1", "query 2"] }.`,
        maxTokens: 400,
      },
      z.object({ queries: z.array(z.string()).max(3) }),
    );
    return r.queries.length ? { lang: "en", queries: [...r.queries, ...(known ? known.queries.slice(0, 1) : [])] } : local;
  } catch (e) {
    if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
    return local;
  }
}

/** Photo libre de droits propre à une publication (jamais reprise d'une autre publication ni des visuels du site). */
export async function postStockPhoto(ictx: { userId: string; projectId: string; jobId?: string | null }, p: Project, post: { key: string; topic: string; aspect: "1:1" | "4:5" | "9:16" | "16:9"; name: string }, place: { role: string; folderKey: string } = { role: "post-photo", folderKey: "content.calendar" }): Promise<Asset | null> {
  const { lang, queries } = await topicQueries(ictx, p, post.topic);
  const used = new Set(all<{ k: string }>("SELECT json_extract(meta, '$.stock.source') || ':' || json_extract(meta, '$.stock.id') k FROM assets WHERE project_id = ? AND json_extract(meta, '$.stock') IS NOT NULL", p.id).map((x) => x.k));
  const trade = [p.product.category, activityName(p)].filter(Boolean)[0] ?? "";
  const ts = tradeStock(`${post.topic} ${trade}`) ?? tradeStock(trade);
  const must = ts?.must ?? [];
  // Concepts hors sujet du métier (registre) : les photos qui ne montrent que ça passent en dernier.
  // Règle de présence humaine : sans autorisation, requêtes et photos sans personne.
  const people = peopleAllowedFor(p);
  const ranked = rankStock(await searchStock(queriesFor(queries, people), post.aspect === "16:9" ? "landscape" : post.aspect === "1:1" ? "square" : "portrait", lang, used), must, llmConfigured(), ts?.negative, { people });
  // Parmi les photos pertinentes : celle qui fera la meilleure affiche (zone calme pour le texte, cadrage, définition).
  const found = await adFitOrder(ranked, post.aspect);
  const pick = await firstOnTopic(ictx, found, `${trade} — ${clip(post.topic, 200)}`, (ph) => `${ictx.jobId ?? "post"}:post-stockqc:${post.key}:${ph.source}:${ph.id}`, must.length > 0);
  if (!pick) return null;
  const { photo, img, gate } = pick;
  return saveAsset({ projectId: p.id, userId: p.userId, data: img, name: post.name, mime: "image/jpeg", role: place.role, folderKey: place.folderKey, origin: "import", meta: { recipe: stockCredit(photo), stock: { source: photo.source, id: photo.id, page: photo.page, author: photo.author, license: photo.license, licenseInfo: licenseOf(photo.source, photo.license) }, business: "services", format: post.aspect, ...gate.meta } });
}

/**
 * LA photo d'une publicité ou d'une publication, cherchée pour elle (Pixabay d'abord, puis Pexels, Openverse) : en
 * rapport direct avec le produit ou le service et le sujet du message, jamais déjà utilisée dans le projet, choisie
 * pour faire une belle affiche (zone calme pour le texte), contrôlée. Services : photo du métier et de la prestation ;
 * produits : l'univers du produit (lieu, matière, usage) — le vrai produit détouré y est posé ensuite par l'affiche.
 * null si aucune photo libre ne convient (l'appelant passe alors à la bibliothèque ou à l'IA d'images).
 */
export async function bestAdPhoto(ictx: { userId: string; projectId: string; jobId?: string | null }, p: Project, o: { key: string; topic: string; aspect: "1:1" | "4:5" | "9:16" | "16:9"; name: string }): Promise<Asset | null> {
  if (p.business === "services") return postStockPhoto(ictx, p, o, { role: "lifestyle", folderKey: "images.scenes" });
  const { universeQueries } = await import("./stock-universe");
  const u = await universeQueries(ictx, p);
  const used = new Set(all<{ k: string }>("SELECT json_extract(meta, '$.stock.source') || ':' || json_extract(meta, '$.stock.id') k FROM assets WHERE project_id = ? AND json_extract(meta, '$.stock') IS NOT NULL", p.id).map((x) => x.k));
  const known = tradeStock(`${p.product.category ?? ""} ${p.product.sector ?? ""} ${p.product.name ?? ""}`);
  const must = known?.must ?? [];
  const people = peopleAllowedFor(p);
  const orientation = o.aspect === "16:9" ? "landscape" : o.aspect === "1:1" ? "square" : "portrait";
  const ranked = rankStock(await searchStock(queriesFor(u.queries, people), orientation, u.lang, used), must, llmConfigured(), [], { people });
  const found = await adFitOrder(ranked, o.aspect);
  const subject = C(`publicité pour « ${ceQuIlVend(p)} » (${p.product.category ?? ""}) — ${clip(o.topic, 120)} : l'univers du produit (lieu, matière, usage), sans le produit lui-même`, `ad for "${ceQuIlVend(p)}" (${p.product.category ?? ""}) — ${clip(o.topic, 120)}: the product's world (place, material, use), without the product itself`);
  const pick = await firstOnTopic(ictx, found, subject, (ph) => `${ictx.jobId ?? "ad"}:ad-stockqc:${o.key}:${ph.source}:${ph.id}`, must.length > 0, { stockPrompt: false });
  if (!pick) return null;
  const { photo, img, gate } = pick;
  return saveAsset({ projectId: p.id, userId: p.userId, data: img, name: o.name, mime: "image/jpeg", role: "ambiance", folderKey: "images.scenes", origin: "import", meta: { recipe: stockCredit(photo), stock: { source: photo.source, id: photo.id, page: photo.page, author: photo.author, license: photo.license, licenseInfo: licenseOf(photo.source, photo.license) }, format: o.aspect, subject: clip(o.topic, 160), ...gate.meta }, status: "review" });
}

/** Recherches de photos libres de droits par emplacement : mots du métier (IA légère si disponible, sinon le texte du projet). */
type SlotQuery = { lang: "fr" | "en"; queries: string[]; must: string[] };

async function stockQueries(ictx: { userId: string; projectId: string; jobId?: string | null }, p: Project, slots: PhotoSlot[]): Promise<Partial<Record<PhotoSlot, SlotQuery>>> {
  const items = serviceItems(p);
  const trade = [p.product.category, activityName(p)].filter(Boolean)[0] ?? "";
  const known = tradeStock(`${trade} ${p.product.summary ?? ""}`) ?? tradeStock(trade);
  const tradeMust = known?.must ?? [];
  // Sans IA : scènes concrètes du métier (en anglais) quand il est reconnu, sinon son nom.
  const tq = (i: number): SlotQuery => (known ? { lang: "en", queries: [known.queries[i % known.queries.length], ...known.queries.filter((_, k) => k !== i % known.queries.length)].slice(0, 2), must: tradeMust } : { lang: "fr", queries: [trade], must: [] });
  const local: Partial<Record<PhotoSlot, SlotQuery>> = { hero: tq(0), banner: tq(1), ad: tq(2) };
  // Chaque prestation est cherchée par son propre nom (jamais la photo d'une autre prestation).
  let allKnown = !!known && ["core", "combo"].includes(resolveTrade(`${trade} ${p.product.summary ?? ""}`, p.product.sector ?? null).source);
  items.forEach((s, i) => {
    const own = tradeStock(`${s.name} ${s.description ?? ""}`);
    if (!own) allKnown = false;
    local[`service:${i}`] = own ? { lang: "en", queries: own.queries.slice(0, 2), must: own.must } : { lang: "fr", queries: [s.name, ...(known ? known.queries.slice(0, 1) : [])], must: tradeMust };
  });
  // Image V2 : métier et prestations compris par le registre → requêtes locales précises, aucun appel à l'IA.
  if (!llmConfigured() || allKnown) return local;
  try {
    const r = await llmJson(
      {
        task: "classification",
        ...ictx,
        usageKey: `${ictx.jobId ?? "stock"}:stock-queries`,
        system: `You write search queries for royalty-free photo libraries (Pexels, Pixabay). Short English queries (2 to 4 words) describing a concrete, photographable scene of the trade that names it: the work being done, its tools, its materials, a recognisable finished result. Never a bare wall, texture, background or building alone. No people's names, no brand names, no abstract words.${peopleAllowedFor(p) ? "" : NO_PEOPLE_QUERY_EN}`,
        context: brainContext(p, "stock"),
        prompt: `${p.product.summary ? `Summary: ${p.product.summary}\n` : ""}Slots: ${slots.map((s) => { const m = /^service:(\d+)$/.exec(s); return m && items[Number(m[1])] ? `${s} = ONLY the service "${items[Number(m[1])].name}"${items[Number(m[1])].description ? ` (${clip(items[Number(m[1])].description, 120)})` : ""}` : s; }).join("; ")} (hero = the trade at a glance; banner = a finished job; ad = tools or work in progress). Each service query must show that exact service and nothing else (tiling is not painting).\nAnswer { "queries": { "<slot>": ["query 1", "query 2"] } }.`,
        maxTokens: 800,
      },
      z.object({ queries: z.record(z.string(), z.array(z.string()).max(3)) }),
    );
    const out: Partial<Record<PhotoSlot, SlotQuery>> = {};
    for (const s of slots) {
      const q = (r.queries[s] ?? []).filter(Boolean).slice(0, 2);
      out[s] = q.length ? { lang: "en", queries: [...q, ...(local[s]?.lang === "en" ? local[s]!.queries.slice(0, 1) : [])], must: local[s]?.must ?? tradeMust } : local[s];
    }
    return out;
  } catch (e) {
    if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
    return local;
  }
}

/**
 * Première photo qui montre vraiment le sujet, passée par la barrière de qualité (photo libre : FINAL ou rien).
 * Filtre gratuit d'abord (mots du métier dans la description de la banque, rankStock), puis au plus 5 candidats
 * regardés par l'IA ; jamais le premier résultat pris au hasard, jamais une photo « à vérifier » ou hors sujet.
 * Sans IA (forfait sans IA) : seule une description qui cite le métier (`metadataOk`) vaut contrôle ; sinon rien.
 */
export async function firstOnTopic<T extends Parameters<typeof downloadStock>[0]>(ictx: { userId: string; projectId: string; jobId?: string | null }, found: T[], subject: string, key: (ph: T) => string, metadataOk: boolean, opts: { stockPrompt?: boolean } = {}): Promise<{ photo: T; img: Buffer; decision: GateDecision; gate: ReturnType<typeof gateSave> } | null> {
  const ai = llmConfigured();
  if (!ai && !metadataOk) return null;
  // Image V2 : un candidat déjà refusé pour ce sujet n'est ni retéléchargé ni recontrôlé (rien n'est repayé).
  const subjectKey = `legacy:${crypto.createHash("sha256").update(subject).digest("hex").slice(0, 16)}`;
  for (const photo of found.filter((ph) => memoOf(ictx.projectId, `${ph.source}:${ph.id}`, subjectKey)?.verdict !== "REJECTED").slice(0, 5)) {
    let img: Buffer;
    try {
      img = await downloadStock(photo);
    } catch {
      continue;
    }
    // Photo d'un métier : consigne « le métier doit se voir » ; univers d'un produit : contrôle d'ambiance avec le sujet.
    const checked = ai ? (await checkAmbiance({ ...ictx, usageKey: key(photo) }, img, subject, opts.stockPrompt !== false)).decision : null;
    // Défauts relevés (dont une personne non autorisée) repris tels quels dans la décision de la photo libre.
    const decision = checked ? (checked.deliverable === "stock_photo" ? checked : decide("stock_photo", { checker: checked.checked ? "ai" : "none", score: checked.score, codes: [...checked.fatalCodes, ...checked.blockingCodes], issues: checked.feedback ? [checked.feedback] : [], ...(checked.checked ? {} : { error: checked.reason }) })) : decide("stock_photo", { checker: "metadata", score: 7 });
    if (decision.verdict === "FINAL") return { photo, img, decision, gate: gateSave(ictx, decision) };
    const checkId = saveCheck(decision, { userId: ictx.userId, projectId: ictx.projectId, jobId: ictx.jobId, candidateId: `${photo.source}:${photo.id}` });
    // Contrôle réellement fait (pas une panne) : le refus est retenu pour ce sujet.
    if (decision.checked) rememberCandidate(ictx.projectId, `${photo.source}:${photo.id}`, subjectKey, { verdict: "REJECTED", score: decision.score, codes: [...decision.fatalCodes, ...decision.blockingCodes], check_id: checkId });
  }
  return null;
}

/**
 * Remplit les emplacements avec des photos libres de droits (une photo différente par emplacement). Avec l'IA, chaque
 * photo passe le même contrôle que les ambiances (texte, logo, visage, hors sujet) ; sinon la première trouvée est prise.
 */
export async function stockFill(ictx: { userId: string; projectId: string; jobId?: string | null }, p: Project, slots: { slot: PhotoSlot; aspect: "16:9" | "4:5" | "1:1" }[], base: string): Promise<{ id: string; slot: PhotoSlot }[]> {
  if (!slots.length) return [];
  const bySlot = await stockQueries(ictx, p, slots.map((x) => x.slot));
  const used = new Set(all<{ k: string }>("SELECT json_extract(meta, '$.stock.source') || ':' || json_extract(meta, '$.stock.id') k FROM assets WHERE project_id = ? AND json_extract(meta, '$.stock') IS NOT NULL", p.id).map((x) => x.k));
  const out: { id: string; slot: PhotoSlot }[] = [];
  const people = peopleAllowedFor(p);
  for (const { slot, aspect } of slots) {
    const orientation = aspect === "16:9" ? "landscape" : aspect === "1:1" ? "square" : "portrait";
    const q = bySlot[slot];
    if (!q) continue;
    const found = rankStock(await searchStock(queriesFor(q.queries, people), orientation, q.lang, used), q.must, llmConfigured(), undefined, { people });
    const want = slotSubject(p, slot);
    const pick = await firstOnTopic(ictx, found, want.subject, (ph) => `${ictx.jobId ?? "stock"}:stockqc:${slot}:${ph.source}:${ph.id}`, q.must.length > 0);
    if (!pick) continue;
    const { photo, img, gate } = pick;
    used.add(`${photo.source}:${photo.id}`);
    const a = await saveAsset({ projectId: p.id, userId: p.userId, data: img, name: `${base}-${C("photo-metier", "trade-photo")}-${slot.replace(":", "-")}.jpg`, mime: "image/jpeg", role: "lifestyle", folderKey: "images.scenes", origin: "import", meta: { recipe: stockCredit(photo), stock: { source: photo.source, id: photo.id, page: photo.page, author: photo.author, license: photo.license, licenseInfo: licenseOf(photo.source, photo.license) }, business: "services", format: aspect, slot, subject: want.subject, ...(want.service ? { service: want.service } : {}), ...gate.meta }, status: "review" });
    out.push({ id: a.id, slot });
  }
  return out;
}

/** Photos libres du métier visées pour un site de services (galerie « En images », publications, publicités). */
export const STOCK_GALLERY_TARGET = 12;

/** Recherches d'une galerie du métier : registre (sans IA) ; métier inconnu et IA active : 8 recherches écrites une fois. */
async function galleryQueries(ictx: { userId: string; projectId: string; jobId?: string | null }, p: Project): Promise<{ lang: "fr" | "en"; queries: string[]; must: string[] }> {
  const trade = [p.product.category, activityName(p)].filter(Boolean)[0] ?? "";
  const known = tradeStock(`${trade} ${p.product.summary ?? ""}`) ?? tradeStock(trade);
  if (known) return { lang: "en", queries: known.queries.slice(0, 10), must: known.must };
  if (!llmConfigured()) return { lang: "fr", queries: [trade].filter(Boolean), must: [] };
  try {
    const r = await llmJson(
      {
        task: "classification",
        ...ictx,
        usageKey: `${ictx.jobId ?? "stock"}:stock-gallery-queries`,
        system: `You write search queries for royalty-free photo libraries (Pixabay first, then Pexels). Short English queries (2 to 4 words), each a DIFFERENT concrete, photographable scene of this business's world: the place, its atmosphere, its props and objects, its tools, a typical moment. Leisure or venue businesses (escape game, bar, spa, bowling…): show the venue, the decor and the props, not generic stock. Never a bare texture or background. No brand names.${peopleAllowedFor(p) ? "" : NO_PEOPLE_QUERY_EN} Also give "must": 8 to 15 single English keywords; a photo whose library tags contain none of them is off-topic.`,
        context: brainContext(p, "stock"),
        prompt: `Business: ${trade}${p.product.summary ? `\nSummary: ${p.product.summary}` : ""}\nAnswer { "queries": ["…", 8 queries], "must": ["…"] }.`,
        maxTokens: 600,
      },
      z.object({ queries: z.array(z.string()).max(10), must: z.array(z.string()).max(20) }),
    );
    const queries = r.queries.map((q) => q.trim()).filter(Boolean).slice(0, 8);
    return queries.length ? { lang: "en", queries, must: r.must.map((m) => m.trim().toLowerCase()).filter(Boolean) } : { lang: "fr", queries: [trade], must: [] };
  } catch (e) {
    if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
    return { lang: "fr", queries: [trade].filter(Boolean), must: [] };
  }
}

/**
 * Galerie du métier : complète les photos libres du projet jusqu'à STOCK_GALLERY_TARGET (12), Pixabay en premier, avec
 * le même contrôle que les emplacements (sujet visible, pas de texte ni de logo, règle de présence humaine). Au plus
 * 30 candidates regardées ; sans IA, seules les photos dont la description cite le métier sont gardées.
 */
export async function stockGallery(ictx: { userId: string; projectId: string; jobId?: string | null }, p: Project, base: string, target = STOCK_GALLERY_TARGET): Promise<string[]> {
  const have = all<{ id: string }>("SELECT id FROM assets WHERE project_id = ? AND role = 'lifestyle' AND deleted_at IS NULL AND status != 'rejected' AND json_extract(meta, '$.stock') IS NOT NULL", p.id).length;
  if (have >= target) return [];
  const q = await galleryQueries(ictx, p);
  if (!q.queries.length) return [];
  const used = new Set(all<{ k: string }>("SELECT json_extract(meta, '$.stock.source') || ':' || json_extract(meta, '$.stock.id') k FROM assets WHERE project_id = ? AND json_extract(meta, '$.stock') IS NOT NULL", p.id).map((x) => x.k));
  const people = peopleAllowedFor(p);
  let pool = rankStock(await searchStock(queriesFor(q.queries, people), "landscape", q.lang, used, 80), q.must, llmConfigured(), undefined, { people });
  const subject = slotSubject(p, "hero").subject;
  const out: string[] = [];
  let examined = 0;
  while (pool.length && have + out.length < target && examined < 30) {
    const chunk = pool.slice(0, 5);
    const pick = await firstOnTopic(ictx, chunk, subject, (ph) => `${ictx.jobId ?? "stock"}:stockqc:gallery:${ph.source}:${ph.id}`, q.must.length > 0);
    if (!pick) {
      examined += chunk.length;
      pool = pool.slice(chunk.length);
      continue;
    }
    const at = pool.indexOf(pick.photo);
    examined += at + 1;
    pool = pool.slice(at + 1);
    const { photo, img, gate } = pick;
    used.add(`${photo.source}:${photo.id}`);
    const n = have + out.length + 1;
    const a = await saveAsset({ projectId: p.id, userId: p.userId, data: img, name: `${base}-${C("photo-metier", "trade-photo")}-${C("galerie", "gallery")}-${n}.jpg`, mime: "image/jpeg", role: "lifestyle", folderKey: "images.scenes", origin: "import", meta: { recipe: stockCredit(photo), stock: { source: photo.source, id: photo.id, page: photo.page, author: photo.author, license: photo.license, licenseInfo: licenseOf(photo.source, photo.license) }, business: "services", format: "16:9", slot: `gallery:${n}`, subject, ...gate.meta }, status: "review" });
    out.push(a.id);
  }
  return out;
}

export const isServices = (p: Pick<Project, "business"> | null | undefined) => p?.business === "services";

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || C("activite", "business");

/** Coupe un texte sur un mot (jamais au milieu), sans points de suspension inventés au-delà d'un « … ». */
export function clip(text: string | undefined, max: number): string {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const first = t.split(/(?<=[.!?])\s/)[0];
  if (first.length <= max) return first;
  return `${t.slice(0, max - 1).replace(/\s+\S*$/, "").replace(/[\s,;:–-]+$/, "")}…`;
}

/** Nom de l'activité (pour un service, `product` décrit l'activité). */
export const activityName = (p: Project) => p.product.name || p.brand?.name || p.name;

/** Prestations réellement saisies (nom non vide). */
export const serviceItems = (p: Project): ServiceItem[] => (p.services?.services ?? []).filter((s) => s.name?.trim());

/** Durée et tarif, uniquement s'ils ont été donnés par le client. */
export const serviceMeta = (s: ServiceItem) => [s.duration?.trim(), s.price?.trim()].filter(Boolean) as string[];

/** Appel à l'action selon le mode de contact choisi (jamais « Acheter »). */
export function serviceCta(p: Project, short = false): string {
  switch (p.services?.contactMode) {
    case "booking": return short ? C("Réserver", "Book now") : C("Prenez rendez-vous", "Book an appointment");
    case "quote": return short ? C("Demander un devis", "Get a quote") : C("Demandez votre devis", "Request a quote");
    case "call": return short ? C("Appeler", "Call us") : C("Appelez-nous", "Give us a call");
    default: return short ? C("Nous contacter", "Contact us") : C("Contactez-nous", "Get in touch");
  }
}

const host = (u: string) => u.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");

/** Mention courte du mode de contact (pastille), jamais de promesse (« gratuit », « 24 h/24 »). */
export function modeLabel(p: Project): string {
  switch (p.services?.contactMode) {
    case "booking": return C("Sur rendez-vous", "By appointment");
    case "quote": return C("Sur devis", "Quote on request");
    case "call": return C("Par téléphone", "By phone");
    default: return "";
  }
}

/** Ligne de contact (téléphone, lien de réservation ou e-mail), si elle existe. */
export function contactLine(p: Project): string {
  const s = p.services;
  if (!s) return "";
  if (s.contactMode === "call" && s.phone) return s.phone;
  if (s.contactMode === "booking" && s.bookingUrl) return host(s.bookingUrl);
  return s.phone || (s.bookingUrl ? host(s.bookingUrl) : "") || s.email || "";
}

/** Lieu : zone d'intervention ou adresse d'accueil. */
export const placeLine = (p: Project) => (p.services?.area || p.services?.address || "").trim();

/** Infos pratiques réellement renseignées (aucune ligne vide ni inventée). */
export function infoRows(p: Project): { icon: ServiceIcon; text: string }[] {
  const s = p.services;
  if (!s) return [];
  const rows: { icon: ServiceIcon; text: string }[] = [];
  if (s.hours?.trim()) rows.push({ icon: "clock", text: s.hours.trim() });
  if (s.area?.trim()) rows.push({ icon: "pin", text: C(`Zone : ${s.area.trim()}`, `Area: ${s.area.trim()}`) });
  if (s.address?.trim() && s.address.trim() !== s.area?.trim()) rows.push({ icon: "pin", text: s.address.trim() });
  if (s.phone?.trim()) rows.push({ icon: "phone", text: s.phone.trim() });
  if (s.email?.trim()) rows.push({ icon: "mail", text: s.email.trim() });
  if (s.bookingUrl?.trim()) rows.push({ icon: "web", text: host(s.bookingUrl.trim()) });
  return rows.slice(0, 5);
}

/** Citation de marque : signature ou première phrase de l'histoire, attribuée à la marque (jamais à un client). */
export function brandQuote(p: Project): { text: string; author: string } | null {
  const t = (p.brand?.tagline ?? "").trim();
  const story = (p.brand?.story ?? "").split(/(?<=[.!?])\s/)[0]?.trim() ?? "";
  const text = t.length >= 12 ? t : story.length >= 20 && story.length <= 150 ? story : "";
  return text ? { text: text.replace(/^[«"“]\s*|\s*[»"”]$/g, ""), author: p.brand?.name ?? activityName(p) } : null;
}

export type CardPlan = { card: Omit<ServiceCard, "photo"> & { photo?: number }; role: "banner" | "social" | "ad"; folder: string; name: string; group?: string };

/**
 * Jeu de visuels d'une activité de services, à partir de l'offre réelle. `photos` : nombre de photos disponibles
 * (réalisations, équipe, lieu, ambiances) ; une carte référence une photo par son index.
 * `tips` : conseils d'expert (écrits par l'IA ou le client) ; sans eux, le carrousel détaille les prestations.
 */
export function serviceCardPlan(p: Project, photos: number, tips?: { title: string; items: { title: string; text: string }[] } | null, assign?: Partial<Record<PhotoSlot, number>>): CardPlan[] {
  const out: CardPlan[] = [];
  const name = activityName(p);
  const items = serviceItems(p);
  const cta = serviceCta(p);
  const ctaShort = serviceCta(p, true);
  const contact = contactLine(p);
  const place = placeLine(p);
  const ph = (i: number) => (photos ? i % photos : undefined);
  // Emplacement d'image de chaque visuel (une image différente par visuel ; mêmes formats d'une publicité = même image).
  const at = (slot: PhotoSlot, i: number) => (assign && assign[slot] !== undefined ? assign[slot] : ph(i));
  // Carrousels, citation, infos pratiques : d'abord les images qu'aucun emplacement n'utilise (une image par visuel),
  // sinon une image déjà prise plutôt qu'aucune (chaque visuel a une image en fond).
  const taken = new Set(Object.values(assign ?? {}));
  const spare = photos ? Array.from({ length: photos }, (_, k) => k).filter((k) => !taken.has(k)) : [];
  const sp = (i: number) => (spare.length ? spare[i % spare.length] : ph(i));
  const tagline = p.brand?.tagline || name;
  const summary = clip(p.product.summary, 140);

  // Bannières du site : prestations (avec texte), puis ouverture (sans texte, enregistrée en dernier = choisie par le site).
  if (items.length) out.push({ role: "banner", folder: "images.banners", name: C("banniere-prestations", "services-banner"), card: { template: "services", format: "landscape", eyebrow: name, title: C("Nos prestations", "Our services"), items: items.map((s) => ({ name: clip(s.name, 48), meta: serviceMeta(s).join(" · ") })), cta, contact, photo: at("banner", 1) } });
  else out.push({ role: "banner", folder: "images.banners", name: C("banniere-activite", "business-banner"), card: { template: "announce", format: "landscape", eyebrow: name, title: tagline, text: summary, cta, contact, photo: at("banner", 1) } });

  // Réseaux : annonce d'une prestation (deux au plus), carrousel, citation, infos pratiques.
  const announce = items.length ? items.slice(0, 2) : [null];
  announce.forEach((s, i) => out.push({ role: "social", folder: "images.social", name: s ? `${C("prestation", "service")}-${slug(s.name)}` : C("annonce-activite", "business-post"), card: s ? { template: "announce", format: "portrait", eyebrow: C("Prestation", "Service"), title: clip(s.name, 60), text: clip(s.description, 150), chips: serviceMeta(s), cta, photo: at(`service:${i}` as PhotoSlot, i) } : { template: "announce", format: "portrait", eyebrow: name, title: tagline, text: summary, cta, photo: at("service:0", 0) } }));

  const slides = tips?.items.length ? tips.items.slice(0, 4).map((t) => ({ title: clip(t.title, 70), text: clip(t.text, 260) })) : items.slice(0, 4).map((s) => ({ title: clip(s.name, 70), text: clip([s.description, serviceMeta(s).join(" · ")].filter(Boolean).join(" · "), 260) }));
  if (slides.length) {
    const total = slides.length + 2;
    const group = tips?.items.length ? "tips" : "services";
    const coverTitle = tips?.items.length ? clip(tips.title, 80) : C(`${name} : nos prestations en détail`, `${name}: our services in detail`);
    const eyebrow = tips?.items.length ? C("Conseil d'expert", "Expert tip") : C("Nos prestations", "Our services");
    out.push({ role: "social", folder: "images.social", group, name: `${C("carrousel", "carousel")}-${group}-01`, card: { template: "carousel-cover", format: "square", eyebrow, title: coverTitle, index: 1, total, swipe: C("Faites glisser", "Swipe"), photo: sp(0) } });
    slides.forEach((s, k) => out.push({ role: "social", folder: "images.social", group, name: `${C("carrousel", "carousel")}-${group}-${String(k + 2).padStart(2, "0")}`, card: { template: "carousel-slide", format: "square", eyebrow, title: s.title, text: s.text, index: k + 2, total, photo: sp(1 + k) } }));
    out.push({ role: "social", folder: "images.social", group, name: `${C("carrousel", "carousel")}-${group}-${String(total).padStart(2, "0")}`, card: { template: "carousel-end", format: "square", eyebrow: name, title: cta, text: place, contact, cta: ctaShort, index: total, total, photo: sp(5) } });
  }
  const q = brandQuote(p);
  if (q) out.push({ role: "social", folder: "images.social", name: C("citation", "quote"), card: { template: "quote", format: "square", title: q.text, author: `— ${q.author}`, photo: sp(6) } });
  const rows = infoRows(p);
  if (rows.length) out.push({ role: "social", folder: "images.social", name: C("infos-pratiques", "practical-info"), card: { template: "info", format: "portrait", eyebrow: name, title: rows.some((r) => r.icon === "clock") && place ? C("Horaires et zone", "Hours and area") : rows.some((r) => r.icon === "clock") ? C("Nos horaires", "Opening hours") : C("Infos pratiques", "Practical info"), rows, cta, photo: sp(7) } });

  // Publicités : « Prenez rendez-vous » aux formats des régies (9:16, 1:1, 16:9).
  const adText = [name, place].filter(Boolean).join(" · ");
  out.push({ role: "ad", folder: "images.ads", name: `${C("publicite", "ad")}-9x16`, card: { template: "booking", format: "story", eyebrow: modeLabel(p) || name, title: cta, text: adText, contact, cta: ctaShort, photo: at("ad", 0) } });
  out.push({ role: "ad", folder: "images.ads", name: `${C("publicite", "ad")}-1x1`, card: { template: "booking", format: "square", eyebrow: name, title: items[0] ? clip(items[0].name, 60) : tagline, text: items[0] ? clip(items[0].description, 110) : summary, chips: items[0] ? serviceMeta(items[0]) : [], cta: ctaShort, photo: at("ad", 1) } });
  out.push({ role: "ad", folder: "images.ads", name: `${C("publicite", "ad")}-16x9`, card: { template: "booking", format: "landscape", eyebrow: name, title: cta, text: [summary || tagline, place].filter(Boolean).join(" · "), contact, cta: ctaShort, photo: at("ad", 2) } });

  out.push({ role: "banner", folder: "images.banners", name: C("banniere-ouverture", "hero-banner"), card: { template: "graphic", format: "banner", photo: at("hero", 0) } });
  return out;
}

// ---------------------------------------------------------------- photos de l'activité

/**
 * Photos réelles fournies par le client (réalisations, équipe, lieu : importées au départ comme photos de
 * l'activité, ou originaux), sans les photos refusées.
 */
export function realActivityPhotos(projectId: string): Asset[] {
  return all<Asset>("SELECT * FROM assets WHERE project_id = ? AND kind = 'image' AND deleted_at IS NULL AND status != 'rejected' AND (role = 'original' OR (role = 'lifestyle' AND origin != 'generated' AND json_extract(meta, '$.stock') IS NULL)) ORDER BY created_at LIMIT 24", projectId).filter(isAutoUsable).slice(0, 8);
}

/** Photos réelles d'abord, puis ambiances générées par IA. */
/**
 * Nouvelle piste de logo : les bannières du site sans photo (compositions typographiques) sont redessinées
 * aux nouvelles couleurs, sans IA. Celles faites avec une photo réelle gardent leur photo et sont aussi refaites.
 */
export async function refreshSiteBanners(projectId: string) {
  const p = loadProject(projectId);
  if (p.business !== "services" || !p.brand) return [];
  const photos = activityPhotos(projectId);
  const plan = serviceCardPlan(p, photos.length, null, assignPhotoSlots(p, photos)).filter((x) => x.role === "banner");
  const saved = await saveCards(p, plan.map((x) => ({ ...x, photoAsset: x.card.photo !== undefined ? photos[x.card.photo] : undefined })), `piste-${Date.now().toString(36)}`);
  return saved.map((s) => s.id);
}

export function activityPhotos(projectId: string): Asset[] {
  // Images faites pour un emplacement : photos libres de droits (gratuites) d'abord, puis ambiances générées par IA.
  const amb = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND role = 'lifestyle' AND (origin = 'generated' OR json_extract(meta, '$.stock') IS NOT NULL) AND kind = 'image' AND deleted_at IS NULL AND status != 'rejected' ORDER BY (json_extract(meta, '$.stock') IS NOT NULL) DESC, created_at DESC LIMIT 36", projectId).filter(isAutoUsable).slice(0, 12);
  return [...realActivityPhotos(projectId), ...amb];
}

/**
 * Emplacements d'image des visuels d'une activité de services : chaque visuel a sa propre image (une même image
 * n'est reprise que pour les formats d'un même visuel : la publicité en 9:16, 1:1 et 16:9).
 */
export type PhotoSlot = "hero" | "banner" | `service:${number}` | "ad";

/** Emplacements à illustrer, dans l'ordre d'importance (les vraies photos du client les remplissent en premier). */
/** Sujet qu'une image d'emplacement doit montrer (contrôle visuel et choix des sections du site). */
export function slotSubject(p: Project, slot: PhotoSlot): { subject: string; service?: string } {
  const trade = [p.product.category, activityName(p)].filter(Boolean)[0] ?? "";
  const m = /^service:(\d+)$/.exec(slot);
  const s = m ? serviceItems(p)[Number(m[1])] : undefined;
  if (s) return { subject: `${trade} — ${s.name}${s.description ? ` (${clip(s.description, 140)})` : ""}`, service: s.name };
  return { subject: slot === "banner" ? `${trade} — un travail terminé` : slot === "ad" ? `${trade} — outils ou travail en cours` : trade };
}

/** Photos libres de droits : une par prestation (jusqu'à 6), en plus des emplacements des visuels. */
export function stockPhotoSlots(p: Project): PhotoSlot[] {
  const extra = serviceItems(p).slice(0, 6).map((_, i) => `service:${i}` as PhotoSlot);
  return [...new Set([...photoSlots(p), ...extra])];
}

export function photoSlots(p: Project): PhotoSlot[] {
  const announced = Math.max(1, Math.min(2, serviceItems(p).length));
  return ["hero", "banner", ...(["service:0", "service:1"] as PhotoSlot[]).slice(0, announced), "ad"];
}

/**
 * Image de chaque emplacement : les vraies photos du client d'abord (une par visuel), puis l'image d'ambiance
 * générée pour cet emplacement, puis une image encore inutilisée ; en dernier recours seulement, une image déjà prise.
 */
export function assignPhotoSlots(p: Project, pool: Asset[]): Partial<Record<PhotoSlot, number>> {
  const slots = photoSlots(p);
  const out: Partial<Record<PhotoSlot, number>> = {};
  if (!pool.length) return out;
  const used = new Set<number>();
  const stock = (a: Asset) => !!json<any>(a.meta as any, {}).stock;
  const slotOf = (a: Asset) => (a.origin === "generated" || stock(a) ? (json<any>(a.meta as any, {}).slot as PhotoSlot | undefined) : undefined);
  const real = pool.map((a, i) => (a.origin !== "generated" && !stock(a) ? i : -1)).filter((i) => i >= 0);
  // Vraie photo reconnue comme montrant une prestation : elle va sur l'emplacement de cette prestation.
  const items = serviceItems(p);
  for (const i of real) {
    const svc = json<any>(pool[i].meta as any, {}).service as string | undefined;
    const k = svc ? items.findIndex((s) => s.name === svc) : -1;
    const slot = k >= 0 ? (`service:${k}` as PhotoSlot) : null;
    if (slot && slots.includes(slot) && out[slot] === undefined) {
      out[slot] = i;
      used.add(i);
    }
  }
  const restReal = real.filter((i) => !used.has(i));
  let r = 0;
  for (const slot of slots) {
    if (out[slot] !== undefined) continue;
    if (r < restReal.length) {
      out[slot] = restReal[r++];
      used.add(out[slot]!);
      continue;
    }
    const own = pool.findIndex((a, i) => !used.has(i) && slotOf(a) === slot);
    const free = own >= 0 ? own : pool.findIndex((a, i) => !used.has(i) && !slotOf(a));
    const any = free >= 0 ? free : pool.findIndex((_, i) => !used.has(i));
    out[slot] = any >= 0 ? any : slots.indexOf(slot) % pool.length;
    used.add(out[slot]!);
  }
  return out;
}

/**
 * Image IA propre à une publication du calendrier (une image différente par publication), d'après son sujet, au
 * format du réseau. Contrôle qualité comme les ambiances ; refusée ou impossible (pas d'IA d'images, quota épuisé) :
 * null, et la publication reprend une photo existante. Rôle à part (« post-photo ») : elle ne prend jamais la place
 * des images des visuels de l'onglet Images.
 */
export async function postAmbiance(ictx: { userId: string; projectId: string; jobId?: string | null }, p: Project, post: { key: string; topic: string; aspect: "1:1" | "4:5" | "9:16" | "16:9"; name: string }): Promise<Asset | null> {
  // D'abord une photo libre de droits du sujet (gratuite, une différente par publication) ; l'IA d'images seulement à défaut.
  const free = await postStockPhoto(ictx, p, post).catch((e) => {
    if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
    return null;
  });
  if (free) return free;
  // Image payante seulement si son contrôle est possible (sinon elle ne pourrait jamais être validée).
  if (!imageProviderAvailable({ usage: "scene" }) || !llmConfigured()) return null;
  const [, , base, look] = ambianceParts(p);
  const prompt = `${base} Photograph illustrating this social media post: "${clip(post.topic, 220)}". Show the real work, tools, materials or place it talks about, a fresh angle and framing specific to this subject. ${look}${peopleAllowedFor(p) ? "" : ` ${NO_PEOPLE_EN}`}`;
  const usageKey = `${ictx.jobId ?? "post"}:post-ambiance:${post.key}`;
  let generated = false;
  try {
    const { img, check, usageKey: finalKey } = await ambianceChecked(ictx, usageKey, { prompt, aspect: post.aspect }, clip(post.topic, 200));
    generated = true;
    // Image payée gardée (visible dans Images) ; utilisée seulement si elle a franchi la barrière (FINAL).
    const keep = gateSave(ictx, check.decision);
    const a = await saveAsset({ projectId: p.id, userId: p.userId, data: await sharp(img).jpeg({ quality: 92 }).toBuffer(), name: post.name, mime: "image/jpeg", role: "post-photo", folderKey: "content.calendar", origin: "generated", meta: { recipe: L("Image générée par IA pour cette publication (illustration, pas une photo de vos clients ni de vos locaux)", "AI-generated image for this post (illustration, not a photo of your customers or premises)"), aiGenerated: true, business: "services", format: post.aspect, ...keep.meta }, status: keep.status });
    if (check.decision.verdict === "REJECTED") refundMediaQuota(ictx.userId, finalKey);
    return check.decision.verdict === "FINAL" ? a : null;
  } catch (e) {
    if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
    console.warn("[calendrier] image de publication indisponible :", (e as Error).message);
    // Image faite mais non montrée (contrôle qualité ou enregistrement en échec) : le visuel n'est pas décompté.
    if (generated) refundMediaQuota(ictx.userId, usageKey);
    return null;
  }
}

/** Consignes d'ambiance par emplacement (une image IA par visuel), pour ceux que les vraies photos ne couvrent pas. */
export function ambianceSlots(p: Project): { slot: PhotoSlot; aspect: "16:9" | "4:5" | "1:1"; prompt: string }[] {
  const [place, hands, base, look] = ambianceParts(p);
  const items = serviceItems(p);
  const serviceShot = (i: number) => {
    const s = items[i];
    return s
      ? `${base} The service "${s.name}"${s.description ? ` (${clip(s.description, 160)})` : ""} in progress: the tools and materials of this specific job on site, the result taking shape, 50mm lens, natural light, no people, no hands. ${look}`
      : `${base} A typical job of this activity in progress, tools and materials in place, 35mm lens, natural light, no people, no hands. ${look}`;
  };
  const all: { slot: PhotoSlot; aspect: "16:9" | "4:5" | "1:1"; prompt: string }[] = [
    { slot: "hero", aspect: "16:9", prompt: place },
    { slot: "banner", aspect: "16:9", prompt: `${base} Wide view of a finished, high-quality job typical of this activity, clean and well lit, nobody in frame, real materials visible, 24mm lens. ${look}` },
    { slot: "service:0", aspect: "4:5", prompt: serviceShot(0) },
    { slot: "service:1", aspect: "4:5", prompt: serviceShot(1) },
    { slot: "ad", aspect: "1:1", prompt: hands },
  ];
  const wanted = new Set(photoSlots(p));
  return all.filter((x) => wanted.has(x.slot));
}

/** Consignes d'ambiance pour l'IA d'images (anglais pour les modèles), à partir de l'activité réelle. */
export function ambiancePrompts(p: Project): string[] {
  const [place, hands] = ambianceParts(p);
  return [place, hands];
}

/** Lieu, gestes, contexte de l'activité et ligne photographique de la marque (communs à toutes les ambiances). */
function ambianceParts(p: Project): [string, string, string, string] {
  const what = [p.product.category, p.product.summary || activityName(p)].filter(Boolean).join(" — ");
  const services = serviceItems(p).slice(0, 4).map((s) => s.name).join(", ");
  const base = `Business activity: ${what}.${services ? ` Services offered: ${services}.` : ""}${placeLine(p) ? ` Location: ${placeLine(p)}.` : ""}`;
  // Ligne photographique de la marque : ambiances, bannières et visuels forment une même campagne.
  const line = photoLine(photoLineInput(p));
  // Règle de présence humaine : sans autorisation, chaque ambiance porte la consigne « aucune personne ».
  const people = peopleAllowedFor(p);
  const look = `${photoLinePrompt(line)} ${avoidPrompt(line)}${people ? "" : ` ${NO_PEOPLE_EN}`}`;
  return [
    `${base} The place where this activity happens (workshop, practice room, studio, salon or venue), tidy, lived-in and inviting, seen at eye level with a 35mm lens, ${people ? "nobody looking at the camera" : "nobody in frame"}, real tools and materials of the trade visible. ${look}`,
    `${base} Close-up of the real tools and materials of this activity on the work surface, a job in progress, 50mm lens slightly above, shallow depth of field, the tools sharp and the background soft. No people, no hands. ${look}`,
    base,
    look,
  ];
}

const aspectFor = (f: ServiceFormat | "product"): "1:1" | "4:5" | "9:16" | "16:9" => (f === "story" ? "9:16" : f === "square" ? "1:1" : f === "landscape" || f === "banner" ? "16:9" : "4:5");

// ---------------------------------------------------------------- conseils d'expert (IA)

const TipsSchema = z.object({ title: z.string(), tips: z.array(z.object({ title: z.string(), text: z.string() })).min(2).max(4) });

/** Conseils pratiques écrits par l'IA pour le carrousel : généraux, vérifiables, sans chiffre ni promesse. */
export async function aiServiceTips(b: { userId: string; projectId: string; jobId?: string | null; usageKey?: string }, p: Project, topic?: string) {
  const r = await llmJson(
    {
      task: "copywriting",
      userId: b.userId,
      projectId: b.projectId,
      jobId: b.jobId,
      usageKey: b.usageKey,
      system: C(
        "Tu écris des carrousels « conseil d'expert » pour une entreprise de services. Conseils pratiques, généraux et vérifiables, utiles au client final. Interdits : chiffres, statistiques, pourcentages, délais, tarifs, promesses de résultat, avis ou témoignages, diplômes, labels, certifications, comparaison avec des concurrents, conseil médical ou juridique personnalisé. Phrases courtes, ton de la marque, en français.",
        "You write \"expert tip\" carousels for a service business. Practical, general, verifiable advice that helps the end customer. Forbidden: figures, statistics, percentages, timeframes, prices, promises of results, reviews or testimonials, diplomas, labels, certifications, comparisons with competitors, personalized medical or legal advice. Short sentences, in the brand's tone, in English.",
      ),
      context: brainContext(p, "social"),
      prompt: C(
        `Sujet : ${topic || "un conseil utile lié aux prestations"}. Réponds { "title": "titre de couverture (8 mots max)", "tips": [{ "title": "6 mots max", "text": "2 phrases max" }] } avec 3 conseils.`,
        `Topic: ${topic || "a useful tip related to the services"}. Reply { "title": "cover title (8 words max)", "tips": [{ "title": "6 words max", "text": "2 sentences max" }] } with 3 tips.`,
      ),
      maxTokens: 1500,
    },
    TipsSchema,
  );
  const banned = /\d+\s?(%|€|\$|ans|years|jours|days|semaines|weeks|mois|months)|dipl[oô]m|certifi|label|garanti|guarantee|avis|review|témoign|testimon/i;
  const items = r.tips.filter((t) => !banned.test(`${t.title} ${t.text}`));
  return items.length >= 2 ? { title: r.title, items } : null;
}

/** Conseils saisis par le client : une ligne par conseil, « Titre : texte » ou texte seul. */
export function parseTips(lines: string[]): { title: string; text: string }[] {
  return lines.map((l) => l.trim()).filter(Boolean).slice(0, 4).map((l) => {
    const m = l.match(/^(.{3,70}?)\s*[:–-]\s+(.+)$/);
    const cap = (t: string) => t.charAt(0).toLocaleUpperCase() + t.slice(1);
    return m ? { title: m[1].trim(), text: cap(m[2].trim()) } : { title: clip(l, 70), text: l.length > 70 ? l : "" };
  });
}

// ---------------------------------------------------------------- rendu et enregistrement

type Saved = { id: string; role: string };

async function renderCards(p: Project, cards: ServiceCard[]) {
  const brand = { palette: palette(p), typo: brandTypo(p), brand: p.brand?.name ?? p.name };
  const html = await renderServiceCreatives(brand, cards).catch((e) => {
    console.warn("[services] rendu HTML indisponible :", (e as Error).message);
    return null;
  });
  if (html) return html.map((r) => ({ jpg: r.jpg, label: r.label, engine: "html" as const }));
  // Repli sans navigateur : composition Skia (même textes, mise en page simplifiée).
  const out: { jpg: Buffer; label: string; engine: "canvas" }[] = [];
  for (const c of cards) {
    const f: Format = SERVICE_SIZES[c.format];
    const lines = c.items?.map((i) => [i.name, i.meta].filter(Boolean).join(" · ")) ?? c.rows?.map((r) => r.text) ?? (c.chips ?? []);
    out.push({ jpg: await renderServiceCard({ palette: brand.palette, typo: brand.typo, format: f, brand: brand.brand, eyebrow: c.eyebrow, title: c.title ?? "", text: [c.text, c.author].filter(Boolean).join(" "), lines, cta: c.cta, photo: c.photo ? await loadImage(await sharp(c.photo).rotate().jpeg().toBuffer()) : null, textless: c.template === "graphic" }), label: f.label, engine: "canvas" });
  }
  return out;
}

const RECIPE: Record<ServiceCard["template"], [string, string]> = {
  announce: ["Annonce d'une prestation", "Service announcement"],
  "carousel-cover": ["Carrousel : couverture", "Carousel: cover"],
  "carousel-slide": ["Carrousel : page", "Carousel: slide"],
  "carousel-end": ["Carrousel : appel à l'action", "Carousel: call to action"],
  quote: ["Citation de la marque", "Brand quote"],
  info: ["Horaires, zone et contact", "Hours, area and contact"],
  booking: ["Publicité « prise de rendez-vous »", "\"Book an appointment\" ad"],
  services: ["Liste des prestations", "List of services"],
  graphic: ["Bannière d'ouverture sans texte (textes dans le site)", "Hero banner without text (text lives in the site)"],
};

const POSTER_OF: Record<ServiceFormat, PosterAspect> = { square: "1:1", portrait: "4:5", story: "9:16", landscape: "16:9", banner: "2:1" };

/** Ligne courte sous le titre d'une affiche : faits de l'offre (« 40 € • 1 h • Sur rendez-vous »), sinon le texte. */
function posterSubline(c: CardPlan["card"]): string | null {
  const chips = (c.chips ?? []).filter(Boolean);
  if (chips.length && chips.join(" • ").length <= 52) return chips.join(" • ");
  const t = (c.text ?? "").split(/(?<=[.!?])\s/)[0]?.trim() ?? "";
  return t ? clip(t, 70) : null;
}

/**
 * Annonce d'une prestation et appel à réserver AVEC photo : affiche de qualité agence (photo pleine page, titre en
 * grand, marque, ligne de faits, bouton) par le moteur à calques des publicités — modifiable ensuite dans l'éditeur.
 * Les autres cartes (carrousels, citations, infos pratiques, visuels sans photo) gardent leur composition.
 */
async function renderPosterCard(p: Project, x: CardPlan & { photoAsset?: Asset }, jobId: string, k: number) {
  const c = x.card;
  // Citation : la phrase en titre (la marque signe déjà l'affiche). Infos pratiques : horaires, zone, téléphone.
  const author = (c.author ?? "").replace(/^—\s*/, "").trim();
  const subline = c.template === "quote" ? (author && author !== (p.brand?.name ?? p.name) ? author : null) : c.template === "info" ? (c.rows ?? []).filter((r) => r.icon !== "mail").map((r) => r.text).slice(0, 3).join(" • ") || null : posterSubline(c);
  const r = await composePoster(p, { aspect: POSTER_OF[c.format] ?? "4:5", headline: c.title ?? activityName(p), subline, eyebrow: c.eyebrow ?? null, cta: c.cta ?? null, background: x.photoAsset ?? null, seed: `${jobId}:${k}:${x.name}` });
  return { jpg: r.jpg, label: SERVICE_SIZES[c.format].label, engine: "poster" as const, docKey: r.docKey, doc: r.doc, layout: r.layout };
}

const POSTER_TEMPLATES = new Set<ServiceCard["template"]>(["announce", "booking", "quote", "info"]);

async function saveCards(p: Project, plans: (CardPlan & { photoAsset?: Asset })[], jobId: string): Promise<Saved[]> {
  // Affiches modifiables dans l'éditeur du studio (texte, couleurs, image, modèles) : annonces, rendez-vous, citations
  // et infos pratiques, avec ou sans photo. Les carrousels et la bannière sans texte gardent leur composition.
  const poster = (x: CardPlan & { photoAsset?: Asset }) => POSTER_TEMPLATES.has(x.card.template);
  const cards: ServiceCard[] = plans.filter((x) => !poster(x)).map((x) => ({ ...x.card, photo: x.photoAsset ? assetData(x.photoAsset) : null }));
  const plain = await renderCards(p, cards);
  const rendered: { jpg: Buffer; label: string; engine: string; docKey?: string; doc?: Awaited<ReturnType<typeof composePoster>>["doc"]; layout?: string }[] = [];
  let n = 0;
  for (const [k, x] of plans.entries()) rendered.push(poster(x) ? await renderPosterCard(p, x, jobId, k) : plain[n++]);
  const base = slug(activityName(p));
  const saved: Saved[] = [];
  for (const [k, r] of rendered.entries()) {
    const x = plans[k];
    const a = await saveAsset({
      projectId: p.id,
      userId: p.userId,
      data: r.jpg,
      name: `${base}-${x.name}-${r.label.replace(":", "x")}.jpg`,
      mime: "image/jpeg",
      role: x.role,
      folderKey: x.folder,
      origin: "generated",
      sourceAssetId: x.photoAsset?.id ?? null,
      meta: {
        recipe: L(RECIPE[x.card.template][0], RECIPE[x.card.template][1]) + (r.docKey ? L(" · affiche (photo pleine page, modifiable)", " · poster (full-bleed photo, editable)") : x.photoAsset ? L(" · photo réelle de l'activité", " · real photo of the business") : L(" · composition typographique", " · typographic layout")),
        format: r.label,
        business: "services",
        template: x.card.template,
        text: { headline: x.card.title, sub: x.card.text, cta: x.card.cta },
        ...(x.group ? { carousel: { group: `${jobId}:${x.group}`, index: x.card.index, total: x.card.total } } : {}),
        engine: r.engine,
        ...(r.docKey ? { poster: { docKey: r.docKey, layout: r.layout, backgroundAssetId: x.photoAsset?.id ?? null } } : {}),
        // Couleurs avec lesquelles la carte a été dessinée : une carte d'une autre palette n'illustre plus le site.
        palette: paletteKey(palette(p)),
      },
      status: "review",
    });
    if (r.docKey && r.doc) savePosterDoc(p.id, r.docKey, r.doc, a.id);
    saved.push({ id: a.id, role: x.role });
  }
  return saved;
}

/** Photo de l'activité recadrée au format du site (aucune génération, simple recadrage et compression). */
async function photoCrop(buf: Buffer, f: Format) {
  return sharp(buf).rotate().resize(f.w, f.h, { fit: "cover", position: sharp.strategy.attention }).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}

export type ServiceSetOptions = {
  withAi?: boolean;
  social?: boolean;
  banner?: boolean;
  /** Images d'ambiance manquantes faites par Image Engine V2 (brief, recherche puis génération contrôlée, bibliothèque). */
  v2?: boolean;
};

/** Jeu complet pour une entreprise de services. Idempotent par étape (points de reprise du job). */
export async function generateServiceImageSet(ctx: JobContext, projectId: string, opts: ServiceSetOptions = {}) {
  const project = loadProject(projectId);
  const created: string[] = [];
  const base = slug(activityName(project));
  const ictx = { userId: project.userId, projectId, jobId: ctx.job.id };

  // 1. Photos réelles recadrées (4:5 HD) : elles alimentent le site (ouverture, galeries).
  const originals = realActivityPhotos(projectId).slice(0, 6);
  if (originals.length) {
    const ids = await ctx.step("svc:photos", async () => {
      ctx.progress(0.1, L("Recadrage des photos de l'activité", "Cropping the business photos"));
      const out: string[] = [];
      for (const [i, o] of originals.entries()) {
        const a = await saveAsset({ projectId, userId: project.userId, data: await photoCrop(assetData(o), FORMATS.product), name: `${base}-photo-${i + 1}.jpg`, mime: "image/jpeg", role: "scene", folderKey: "images.scenes", origin: "generated", sourceAssetId: o.id, meta: { recipe: L("Photo réelle de l'activité recadrée en 4:5 (aucune génération)", "Real business photo cropped to 4:5 (nothing generated)"), format: FORMATS.product.label, business: "services" }, status: "review" });
        out.push(a.id);
      }
      return out;
    });
    created.push(...ids);
  }

  // 1 bis. Sujet des vraies photos reconnu (quelle prestation chacune montre) : elles vont au bon endroit.
  await ctx.step("svc:photo-subjects", async () => {
    ctx.progress(0.12, L("Reconnaissance du sujet de vos photos", "Recognizing what your photos show"));
    return tagRealPhotos(ictx, project).catch((e) => {
      if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
      console.warn("[photos] sujet non reconnu :", (e as Error).message);
      return 0;
    });
  });
  const reals = realActivityPhotos(projectId);

  // 2. Photos libres de droits (gratuites, vraies photos du métier) pour les emplacements sans photo du client.
  const aiCovered = coveredSlots(project, ambianceSlots(project).map((x) => x.slot), reals);
  const already = filledSlots(projectId);
  const open = ambianceSlots(project).filter((x) => !aiCovered.has(x.slot) && !already.has(x.slot));
  const stockIds = await ctx.step("svc:stock", async () => {
    ctx.progress(0.15, L("Recherche de photos libres de droits du métier", "Searching royalty-free photos of the trade"));
    const stockCovered = coveredSlots(project, stockPhotoSlots(project), reals);
    const stockOpen = stockPhotoSlots(project).filter((s) => !stockCovered.has(s) && !already.has(s)).map((slot) => ({ slot, aspect: (slot === "ad" ? "1:1" : slot.startsWith("service:") ? "4:5" : "16:9") as "16:9" | "4:5" | "1:1" }));
    return stockFill(ictx, project, stockOpen, base).catch((e) => {
      if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
      console.warn("[photos libres] indisponibles :", (e as Error).message);
      return [] as { id: string; slot: PhotoSlot }[];
    });
  });
  created.push(...stockIds.map((x) => x.id));
  const filled = new Set(stockIds.map((x) => x.slot));
  // Galerie du métier (photos libres, Pixabay d'abord) jusqu'à 12 photos.
  const galleryIds = await ctx.step("svc:stock-gallery", async () => {
    ctx.progress(0.2, L("Galerie de photos libres du métier", "Gallery of royalty-free trade photos"));
    return stockGallery(ictx, loadProject(projectId), base).catch((e) => {
      if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
      console.warn("[photos libres] galerie indisponible :", (e as Error).message);
      return [] as string[];
    });
  });
  created.push(...galleryIds);

  // 3. Images d'ambiance (IA d'images disponible) pour les emplacements encore vides : consignes honnêtes, aucun faux client.
  // Image payante seulement si son contrôle est possible (sinon elle ne pourrait jamais être validée).
  const withAi = opts.withAi !== false && !pixabayOnly() && !!imageProviderAvailable({ usage: "scene" }) && llmConfigured();
  if (opts.v2) {
    // Image Engine V2 : par emplacement encore vide, brief du métier et de la prestation, recherche (photos déjà
    // refusées jamais recontrôlées) puis génération contrôlée seulement si possible et dans le plafond.
    const { runImageEngineV2 } = await import("../image-v2/engine");
    const todo = open.filter((x) => !filled.has(x.slot));
    for (const [i, { slot, aspect }] of todo.entries()) {
      const ids = await ctx.step(`svc:v2:${slot}`, async () => {
        ctx.progress(0.2 + (i / Math.max(1, todo.length)) * 0.3, L("Images de votre activité", "Images of your business"));
        const want = slotSubject(project, slot);
        const svc = want.service ? serviceItems(project).find((x) => x.name === want.service) : undefined;
        // Règle « Pixabay obligatoire » : à la création, photo trouvée sur Pixabay seulement, jamais générée.
        const r = await runImageEngineV2(ctx, projectId, { kind: "trade_photo", support: slot === "ad" ? "ad" : "site", aspect, topic: want.subject, service: svc ? { name: svc.name, description: svc.description } : null, slot, count: 1, ...(pixabayOnly() ? { allowGenerate: false } : {}) });
        return r.outcomes.filter((o) => o.assetId && o.verdict === "FINAL").map((o) => o.assetId!);
      });
      created.push(...ids);
    }
  } else if (withAi) {
    // Une image par visuel : vraies photos du client, puis photos libres de droits ; l'IA complète ce qui manque.
    const todo = open.filter((x) => !filled.has(x.slot));
    for (const [i, { slot, aspect, prompt }] of todo.entries()) {
      const ids = await ctx.step(`svc:ambiance:${slot}`, async () => {
        ctx.progress(0.2 + (i / Math.max(1, todo.length)) * 0.3, L("Images d'ambiance de l'activité (IA)", "Business mood images (AI)"));
        let generated = false;
        try {
          const want = slotSubject(project, slot);
          const { img, check, usageKey: finalKey } = await ambianceChecked(ictx, `${ctx.job.id}:ambiance:${i}`, { prompt, aspect, reference: originals[i] ? assetData(originals[i]) : null }, want.subject);
          generated = true;
          // Image payée toujours gardée : défaut mineur signalé ; inutilisable (texte inventé, mains déformées…)
          // écartée mais visible dans Images, non utilisée et non décomptée.
          if (check.decision.verdict === "REJECTED") refundMediaQuota(ictx.userId, finalKey);
          const keep = gateSave(ictx, check.decision);
          const a = await saveAsset({ projectId, userId: project.userId, data: await sharp(img).jpeg({ quality: 92 }).toBuffer(), name: `${base}-${C("ambiance", "mood")}-${i + 1}.jpg`, mime: "image/jpeg", role: "lifestyle", folderKey: "images.scenes", origin: "generated", meta: { recipe: L("Image d'ambiance générée par IA (illustration, pas une photo de vos clients ni de vos locaux)", "AI-generated mood image (illustration, not a photo of your customers or premises)"), aiGenerated: true, business: "services", format: aspect, slot, subject: want.subject, ...(want.service ? { service: want.service } : {}), ...keep.meta }, status: keep.status });
          // Seule une image FINAL compte comme remplie (une image à vérifier ou refusée reste visible, non réutilisée).
          return check.decision.verdict === "FINAL" ? [a.id] : ([] as string[]);
        } catch (e) {
          if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
          console.warn("[services] image d'ambiance indisponible :", (e as Error).message);
          if (generated) refundMediaQuota(ictx.userId, `${ctx.job.id}:ambiance:${i}`);
          return [] as string[];
        }
      });
      created.push(...ids);
    }
  }

  // 3. Conseils d'expert (IA de texte) pour le carrousel ; sinon le carrousel détaille les prestations.
  const tips = llmConfigured() && opts.social !== false
    ? await ctx.step("svc:tips", async () => {
        try {
          return await aiServiceTips({ ...ictx, usageKey: `${ctx.job.id}:tips` }, project);
        } catch (e) {
          if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
          return null;
        }
      })
    : null;

  // 4. Visuels : bannières, réseaux, publicités.
  const photos = activityPhotos(projectId);
  const plan = serviceCardPlan(project, photos.length, tips, assignPhotoSlots(project, photos)).filter((x) => (opts.banner === false ? x.role !== "banner" : true) && (opts.social === false ? x.role === "banner" : true));
  const ids = await ctx.step("svc:visuals", async () => {
    ctx.progress(0.55, L("Bannières, visuels réseaux et publicités", "Banners, social visuals and ads"));
    const saved = await saveCards(project, plan.map((x) => ({ ...x, photoAsset: x.card.photo !== undefined ? photos[x.card.photo] : undefined })), ctx.job.id);
    return saved.map((s) => s.id);
  });
  created.push(...ids);
  ctx.progress(0.98, L("Images prêtes", "Images ready"));
  return { created };
}

/**
 * Autres publications (le texte vient du client, rien d'inventé) : surtitre propre au type, titre et ligne saisis,
 * bouton selon le type ; rendues en affiches modifiables, sur la photo choisie.
 */
export const POST_KINDS = {
  promo: { eyebrow: ["Offre du moment", "Current offer"], need: ["Écrivez l'offre (par exemple « -20 % sur la session du jeudi »).", "Write the offer (e.g. \"20% off Thursday sessions\")."], cta: true },
  event: { eyebrow: ["Événement", "Event"], need: ["Écrivez l'événement et sa date.", "Write the event and its date."], cta: true },
  new: { eyebrow: ["Nouveau", "New"], need: ["Écrivez la nouveauté.", "Write what's new."], cta: true },
  review: { eyebrow: ["Avis client", "Customer review"], need: ["Collez le texte d'un vrai avis client (le studio n'en invente jamais).", "Paste the text of a real customer review (the studio never makes one up)."], cta: false },
  question: { eyebrow: ["Et vous ?", "Your turn"], need: ["Écrivez la question à poser à votre communauté.", "Write the question to ask your community."], cta: false },
  team: { eyebrow: ["Coulisses", "Behind the scenes"], need: ["Écrivez ce que montre la photo (l'équipe, la préparation…).", "Write what the photo shows (the team, the preparation…)."], cta: false },
  closing: { eyebrow: ["Horaires exceptionnels", "Special hours"], need: ["Écrivez les horaires ou la fermeture à annoncer.", "Write the hours or closure to announce."], cta: false },
} as const;
export type PostKind = keyof typeof POST_KINDS;

export type ServiceSingleRequest = {
  kind: "banner" | "service" | "tips" | "quote" | "info" | "booking" | "ambiance" | "social" | "ad" | "scene" | PostKind;
  format?: string;
  headline?: string;
  subline?: string;
  cta?: string;
  useAi?: boolean;
  serviceIndex?: number;
  items?: string[];
  usePhoto?: boolean;
  /** Fond des visuels avec image : photo de l'activité, nouvelle image (libre de droits, sinon IA) ou aucune. */
  background?: "photo" | "image" | "none";
  photoId?: string;
  /** « Image par l'IA, le studio fait le reste » : la nouvelle image est créée par l'IA (pas de photo libre). */
  aiImage?: boolean;
};

const FORMAT_OF: Record<string, ServiceFormat> = { square: "square", portrait: "portrait", story: "story", landscape: "landscape", banner: "banner", product: "portrait", packshot: "square", pin: "portrait" };

/**
 * Nouvelle image d'ambiance du métier (ni photo du client, ni image déjà utilisée) : d'abord une photo libre de droits
 * (gratuite), l'IA d'images seulement à défaut (budget IA du projet, image contrôlée). Renvoie l'id du fichier créé.
 */
async function freshAmbiance(ctx: JobContext, p: Project, fs: ServiceFormat, topic: string, o: { useAi?: boolean; subline?: string; reference?: Asset | null; forceAi?: boolean }): Promise<string> {
  const projectId = p.id;
  const name = activityName(p);
  const req = { subline: o.subline, useAi: o.useAi, format: fs as string };
  const photo = o.reference ?? undefined;
  // D'abord une photo libre de droits du métier (Pixabay en premier, gratuite) ; l'IA d'images seulement à défaut.
  // Image demandée à l'IA par le client : pas de recherche de photo libre.
  const free = o.forceAi ? null : await ctx.step("ambiance:stock", async () => {
    const a = await postStockPhoto({ userId: p.userId, projectId, jobId: ctx.job.id }, p, { key: `single-${ctx.job.id}`, topic, aspect: aspectFor(fs), name: `${slug(name)}-${C("ambiance", "mood")}-${Date.now().toString(36)}.jpg` }, { role: "lifestyle", folderKey: "images.scenes" }).catch((e) => {
      if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
      return null;
    });
    return a?.id ?? null;
  });
  if (free) return free;
  if (o.forceAi && (!imageProviderAvailable({ usage: "scene" }) || !llmConfigured())) throw new UserFacingError(L("L'IA d'images n'est pas disponible pour ce projet : choisissez « Image gratuite, mise en page du studio ».", "The AI image generator isn't available for this project: choose \"Free image, studio layout\"."));
  if (!imageProviderAvailable({ usage: "scene" }) || req.useAi === false || !llmConfigured()) throw new UserFacingError(L("Aucune photo libre de droits ne convient et l'IA d'images n'est pas disponible ici. Importez plutôt des photos de vos réalisations, de votre équipe ou de votre lieu.", "No royalty-free photo fits and the AI image generator is not available here. Upload photos of your work, team or premises instead."));
  const f = fs;
  const prompts = ambiancePrompts(p);
  const img = await ctx.step("ambiance", async () => {
    const { img: buf, check, usageKey: finalKey } = await ambianceChecked({ userId: p.userId, projectId, jobId: ctx.job.id }, `${ctx.job.id}:ambiance`, { prompt: req.subline ? `${prompts[0]} ${req.subline}` : prompts[ctx.job.id.length % 2], aspect: aspectFor(f), reference: photo && photo.origin !== "generated" ? assetData(photo) : null });
    if (check.decision.verdict === "REJECTED") refundMediaQuota(p.userId, finalKey);
    const keep = gateSave({ userId: p.userId, projectId, jobId: ctx.job.id }, check.decision);
    return JSON.stringify({ b64: buf.toString("base64"), keep });
  });
  // Image payée toujours livrée dans Images : FINAL utilisable ; sinon à vérifier ou écartée (non réutilisée).
  const got = JSON.parse(img) as { b64: string; keep: ReturnType<typeof gateSave> };
  const a = await saveAsset({ projectId, userId: p.userId, data: await sharp(Buffer.from(got.b64, "base64")).jpeg({ quality: 92 }).toBuffer(), name: `${slug(name)}-${C("ambiance", "mood")}-${Date.now().toString(36)}.jpg`, mime: "image/jpeg", role: "lifestyle", folderKey: "images.scenes", origin: "generated", meta: { recipe: L("Image d'ambiance générée par IA (illustration, pas une photo de vos clients ni de vos locaux)", "AI-generated mood image (illustration, not a photo of your customers or premises)"), aiGenerated: true, business: "services", format: aspectFor(f), ...got.keep.meta }, status: got.keep.status });
  return a.id;
}

// ---------------------------------------------------------------- variété des textes (demandes répétées)

/**
 * Nombre de visuels déjà faits pour une même demande : sert à faire tourner les formulations, pour qu'une demande
 * répétée (même prestation, même format) donne un texte différent. Toutes les formulations viennent des vraies
 * informations du projet (nom, description, durée, prix, zone, signature, mode de contact) : rien n'est inventé.
 */
export function priorCount(projectId: string, nameLike: string): number {
  return one<{ n: number }>("SELECT COUNT(*) n FROM assets WHERE project_id = ? AND name LIKE ?", projectId, nameLike)?.n ?? 0;
}
const sentencesOf = (t: string | undefined) => (t ?? "").split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter((x) => x.length >= 12 && x.length <= 110);
const nth = <T,>(xs: T[], n: number): T => xs[((n % xs.length) + xs.length) % xs.length];

/** Boutons possibles selon le mode de contact (jamais de promesse : ni « gratuit », ni « immédiat »). */
export function ctaVariants(p: Project): string[] {
  switch (p.services?.contactMode) {
    case "booking": return [C("Prenez rendez-vous", "Book an appointment"), C("Réserver", "Book now"), C("Réservez votre créneau", "Book your slot"), C("Je réserve", "Reserve")];
    case "quote": return [C("Demandez votre devis", "Request a quote"), C("Demander un devis", "Get a quote"), C("Obtenez votre devis", "Get your quote"), C("Parlons de votre projet", "Let's talk about your project")];
    case "call": return [C("Appelez-nous", "Give us a call"), C("Appeler", "Call us"), C("Nous appeler", "Call now"), C("Parlons-en", "Let's talk")];
    default: return [C("Contactez-nous", "Get in touch"), C("Nous contacter", "Contact us"), C("Écrivez-nous", "Write to us"), C("Parlons-en", "Let's talk")];
  }
}

/** Formulations d'une annonce de prestation (surtitre, titre, ligne), tirées de la prestation et du projet. */
export function serviceVariants(p: Project, s: ServiceItem): { eyebrow: string; title: string; text: string; chips: string[] }[] {
  const meta = serviceMeta(s);
  const sents = sentencesOf(s.description);
  const place = placeLine(p);
  const tagline = (p.brand?.tagline ?? "").trim();
  const out = [
    { eyebrow: C("Prestation", "Service"), title: clip(s.name, 60), text: clip(s.description, 150), chips: meta },
    sents[0] ? { eyebrow: clip(s.name, 40), title: clip(sents[0], 90), text: meta.join(" • "), chips: [] } : null,
    { eyebrow: place ? clip(place, 40) : activityName(p), title: clip(s.name, 60), text: sents[1] ?? sents[0] ?? meta.join(" • "), chips: [] },
    tagline ? { eyebrow: clip(s.name, 40), title: clip(tagline, 80), text: meta.join(" • ") || (sents[0] ?? ""), chips: [] } : null,
    meta.length ? { eyebrow: modeLabel(p) || C("Prestation", "Service"), title: clip(s.name, 60), text: meta.join(" • "), chips: [] } : null,
  ].filter((x): x is { eyebrow: string; title: string; text: string; chips: string[] } => !!x && !!x.title);
  // Formulations identiques retirées (même titre et même ligne).
  return out.filter((x, i) => out.findIndex((y) => y.title === x.title && y.text === x.text) === i);
}

/** Image unique à la demande (studio Images) pour une entreprise de services. */
export async function generateServiceSingleImage(ctx: JobContext, projectId: string, req: ServiceSingleRequest) {
  const p = loadProject(projectId);
  const photos = activityPhotos(projectId);
  // Image de fond : une photo de l'activité (par défaut), une nouvelle image (libre de droits ou IA), ou aucune.
  // Image par l'IA : toujours une nouvelle image (créée par l'IA), le studio pose ensuite les textes.
  const background = req.aiImage ? "image" : req.background ?? (req.usePhoto === false ? "none" : "photo");
  // Image choisie par le client parmi toutes les images du projet (ses photos, photos libres, ambiances…).
  const chosen = req.photoId ? one<Asset>("SELECT * FROM assets WHERE id = ? AND project_id = ? AND kind = 'image' AND deleted_at IS NULL", req.photoId, projectId) : undefined;
  let photo = background !== "photo" ? undefined : chosen || photos[0];
  const kind = req.kind === "scene" ? "ambiance" : req.kind === "social" ? "service" : req.kind === "ad" ? "booking" : req.kind;
  const items = serviceItems(p);
  const name = activityName(p);
  ctx.progress(0.2, L("Composition de l'image", "Composing the image"));

  if (kind === "ambiance") return { assetId: await freshAmbiance(ctx, p, FORMAT_OF[req.format ?? "portrait"] ?? "portrait", req.subline || clip(p.product.summary, 160) || name, { useAi: req.aiImage || req.useAi, subline: req.subline, reference: photo, forceAi: req.aiImage }) };

  // « Une nouvelle image » (pas une photo de l'activité) : photo libre de droits du métier, sinon image créée par l'IA,
  // puis le visuel est composé dessus. « Sans image » : visuel typographique.
  if (background === "image" && ["service", "booking", "banner", "quote", "info", "tips", ...Object.keys(POST_KINDS)].includes(kind)) {
    const s = kind === "service" ? items[Math.max(0, Math.min(items.length - 1, req.serviceIndex ?? 0))] : undefined;
    const topic = [s?.name, s ? clip(s.description, 120) : req.subline || clip(p.product.summary, 140)].filter(Boolean).join(" — ") || name;
    const fs: ServiceFormat = kind === "banner" ? (FORMAT_OF[req.format ?? "banner"] === "landscape" ? "landscape" : "banner") : FORMAT_OF[req.format ?? "portrait"] ?? "portrait";
    const fresh = await freshAmbiance(ctx, p, fs, topic, { useAi: req.aiImage || req.useAi, subline: s?.name ?? req.subline, reference: null, forceAi: req.aiImage });
    photo = one<Asset>("SELECT * FROM assets WHERE id = ?", fresh) ?? undefined;
    ctx.progress(0.7, L("Composition du visuel sur la nouvelle image", "Composing the visual on the new image"));
  }

  // Demande répétée : bouton et formulations changent d'un visuel à l'autre (n = visuels déjà faits pour la demande).
  const familyName = kind === "service" ? `${C("prestation", "service")}-${slug(items[Math.max(0, Math.min(items.length - 1, req.serviceIndex ?? 0))]?.name ?? "")}` : kind === "booking" ? C("publicite", "ad") : kind === "quote" ? C("citation", "quote") : kind === "info" ? C("infos-pratiques", "practical-info") : String(kind);
  const n = priorCount(projectId, `%${familyName}%`);
  const cta = req.cta || (kind === "booking" ? nth([serviceCta(p, true), ...ctaVariants(p)], n) : nth(ctaVariants(p), n));
  const pick = (template: CardPlan["card"]["template"]) => serviceCardPlan(p, photo ? 1 : 0).find((x) => x.card.template === template);
  let plans: CardPlan[] = [];
  if (kind === "banner") {
    const f = FORMAT_OF[req.format ?? "banner"] === "landscape" ? "landscape" : "banner";
    plans = [{ role: "banner", folder: "images.banners", name: C("banniere-ouverture", "hero-banner"), card: { template: "graphic", format: f, photo: photo ? 0 : undefined } }];
  } else if (kind === "service") {
    const s = items[Math.max(0, Math.min(items.length - 1, req.serviceIndex ?? 0))];
    const v = s ? nth(serviceVariants(p, s), n) : { eyebrow: name, title: p.brand?.tagline || name, text: clip(p.product.summary, 140), chips: [] as string[] };
    plans = [{ role: "social", folder: "images.social", name: s ? `${C("prestation", "service")}-${slug(s.name)}` : C("annonce", "post"), card: { template: "announce", format: FORMAT_OF[req.format ?? "portrait"] ?? "portrait", eyebrow: v.eyebrow, title: req.headline || v.title, text: req.subline ?? v.text, chips: req.subline ? [] : v.chips, cta, photo: photo ? 0 : undefined } }];
  } else if (kind === "tips") {
    const given = parseTips(req.items ?? []);
    const tips = given.length >= 2 ? { title: req.headline || C("Nos conseils", "Our tips"), items: given } : llmConfigured() ? await ctx.step("tips", () => aiServiceTips({ userId: p.userId, projectId, jobId: ctx.job.id, usageKey: `${ctx.job.id}:tips` }, p, req.headline)) : null;
    if (!tips && !items.length) throw new UserFacingError(L("Écrivez au moins deux conseils (un par ligne) ou ajoutez vos prestations : le carrousel n'invente rien.", "Write at least two tips (one per line) or add your services: the carousel doesn't make anything up."));
    plans = serviceCardPlan(p, photo ? Math.max(1, photos.length) : 0, tips).filter((x) => x.card.template.startsWith("carousel"));
  } else if (kind === "quote") {
    // Sans phrase saisie : signature, puis phrases de l'histoire de la marque, à tour de rôle.
    const lines = [...new Set([(p.brand?.tagline ?? "").trim(), ...sentencesOf(p.brand?.story)].filter((x) => x.length >= 12))];
    const q = req.headline ? { text: req.headline, author: p.brand?.name ?? name } : lines.length ? { text: nth(lines, n).replace(/^[«"“]\s*|\s*[»"”]$/g, ""), author: p.brand?.name ?? name } : brandQuote(p);
    if (!q) throw new UserFacingError(L("Aucune phrase de marque à citer : écrivez-la dans le champ « Titre » (votre engagement, votre signature).", "No brand line to quote: write it in the \"Headline\" field (your promise, your signature)."));
    plans = [{ role: "social", folder: "images.social", name: C("citation", "quote"), card: { template: "quote", format: FORMAT_OF[req.format ?? "square"] ?? "square", title: q.text, author: `— ${q.author}`, photo: photo ? 0 : undefined } }];
  } else if (kind in POST_KINDS) {
    const k = POST_KINDS[kind as PostKind];
    if (!req.headline?.trim()) throw new UserFacingError(L(k.need[0], k.need[1]));
    plans = [{ role: "social", folder: "images.social", name: slug(C(k.eyebrow[0], k.eyebrow[1])), card: { template: "announce", format: FORMAT_OF[req.format ?? "portrait"] ?? "portrait", eyebrow: C(k.eyebrow[0], k.eyebrow[1]), title: clip(req.headline, 140), text: req.subline ?? "", cta: k.cta ? cta : undefined, photo: photo ? 0 : undefined } }];
  } else if (kind === "info") {
    const base = pick("info");
    if (!base) throw new UserFacingError(L("Renseignez d'abord vos horaires, votre zone ou vos coordonnées (onglet Produit / Activité).", "First fill in your hours, area or contact details (Product / Business tab)."));
    const titles = [base.card.title ?? "", C("Infos pratiques", "Practical info"), C("Où et quand nous trouver", "Where and when to find us"), C("Nous rendre visite", "Come and see us")].filter(Boolean);
    plans = [{ ...base, card: { ...base.card, format: FORMAT_OF[req.format ?? "portrait"] ?? "portrait", title: req.headline || nth([...new Set(titles)], n), cta, photo: photo ? 0 : undefined } }];
  } else {
    const f = FORMAT_OF[req.format ?? "story"] ?? "story";
    plans = [{ role: "ad", folder: "images.ads", name: `${C("publicite", "ad")}-${SERVICE_SIZES[f].label.replace(":", "x")}`, card: { template: "booking", format: f, eyebrow: nth([name, modeLabel(p) || name, placeLine(p) || name], n), title: req.headline || nth([serviceCta(p), ...[p.brand?.tagline ?? "", ...items.slice(0, 3).map((x) => clip(x.name, 60))].filter(Boolean)], n), text: req.subline ?? nth([[name, placeLine(p)].filter(Boolean).join(" · "), clip(p.product.summary, 110) || name], n), contact: contactLine(p), cta, photo: photo ? 0 : undefined } }];
  }
  // L'image choisie (ou la nouvelle) en premier ; les pages d'un carrousel prennent ensuite les autres images du projet.
  const pool = photo ? [photo, ...photos.filter((a) => a.id !== photo!.id)] : [];
  const saved = await saveCards(p, plans.map((x) => ({ ...x, photoAsset: x.card.photo !== undefined && pool.length ? pool[x.card.photo % pool.length] : undefined })), ctx.job.id);
  return { assetId: saved[0].id, assetIds: saved.map((s) => s.id) };
}

// ---------------------------------------------------------------- vidéo (découpage local)

/**
 * Découpage d'une vidéo de présentation d'activité : ouverture (photo ou typographie), prestations,
 * photos, infos pratiques, appel à prendre rendez-vous. Textes tirés de l'offre réelle uniquement.
 */
export function localServiceVideoPlan(p: Project, format: VideoFormat, imageCount: number, url?: string, opts: { short?: boolean } = {}): VideoSpec {
  const name = activityName(p);
  const brand = p.brand?.name ?? name;
  const items = serviceItems(p);
  const tagline = p.brand?.tagline || name;
  const scenes: VideoScene[] = [];
  if (imageCount > 0) scenes.push({ kind: "hook", duration: 2.8, image: 0, headline: clip(tagline, 70), tag: brand });
  else scenes.push({ kind: "title", duration: 2.6, text: clip(tagline, 70), sub: tagline === name ? clip(p.product.summary, 90) || undefined : name, bg: "brand" });
  if (items.length) scenes.push({ kind: "list", duration: Math.min(5.5, 2 + items.slice(0, 4).length * 0.8), heading: C("Nos prestations", "Our services"), items: items.slice(0, 4).map((s) => [clip(s.name, 44), serviceMeta(s).join(" · ")].filter(Boolean).join(" · ")) });
  else if (p.product.summary) scenes.push({ kind: "words", duration: 2.4, items: [clip(p.product.summary, 80)] });
  if (imageCount > 1 && !opts.short) scenes.push({ kind: "scene", duration: 2.4, image: 1, caption: items[0] ? clip(items[0].name, 50) : undefined });
  else if (items[0]?.description && !opts.short) scenes.push({ kind: "words", duration: 2.4, items: [clip(items[0].description, 80)] });
  const rows = infoRows(p).filter((r) => r.icon !== "mail").slice(0, 3);
  if (rows.length) scenes.push({ kind: "info", duration: 3.2, heading: C("Infos pratiques", "Practical info"), rows });
  scenes.push({ kind: "end", duration: 3, headline: brand, cta: serviceCta(p), url: url || contactLine(p) || undefined });
  return { format, scenes, transition: imageCount ? "fade" : "panel", music: "calm", captions: true };
}
