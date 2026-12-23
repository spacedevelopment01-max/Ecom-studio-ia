/** Projet, mémoire, pièces jointes, tâches. Les outils du Pilote et des cinq angles ont été retirés au lot 3 (16 novembre 2026). */
import { motsDesChamps } from "./mots-des-champs";
import { z } from "zod";
import fs from "node:fs";
import { HttpError } from "../../auth";
import { all, id, json, now, one, run } from "../../db";
import { saveProfilePoint } from "../revisions";
import { DEFAULT_SETTINGS, loadProject, remember, saveProduct, saveServices } from "../../projects";
import { createProjectWithSubscription, NoFreeSubscription, pendingSubscriptions } from "../../project-billing";
import { ensureFolders, saveAsset } from "../../library";
import { initialize, updateOfferFacts } from "../../preparation/engine";
import { stateOf } from "../../preparation/store";
import { emptyInput } from "../../preparation/empty-input";
import { emptyServiceProfile, SECTOR_IDS, type ProductProfile } from "../../project-types";
import { attenteDAccordDe, cancelJob, getJob, pauseJob, publicJob, resumeJob, retryJob } from "../../jobs";

import { L } from "../../i18n-server";
import type { AgentTool } from "../types";
import { attachmentsOf } from "../attachments";
import { cents, project, short } from "./common";

const createTool: AgentTool<{ name: string; business: "products" | "services"; storeType?: "mono" | "multi" | "niche"; description: string }> = {
  name: "project.create", module: "projet", kind: "write",
  description: "Rattache le fil et ses médias à un nouveau projet. Nom provisoire, description exacte, abonnement libre requis.",
  args: z.object({ name: z.string().min(1).max(120), business: z.enum(["products", "services"]), storeType: z.enum(["mono", "multi", "niche"]).optional(), description: z.string().min(1).max(8000) }).strict(),
  run: async (ctx, a) => {
    if (ctx.projectId) return { ok: false, summary: L("Ce fil a déjà son projet.", "This thread already has a project.") };
    if (!pendingSubscriptions(ctx.user.id).length) return { ok: false, summary: L("Aucun abonnement libre : chaque abonnement finance un seul projet.", "No free subscription.") };
    const pid = id();
    try {
      const chosen = (JSON.parse(one<{ state_json: string | null }>("SELECT state_json FROM agent_conversations WHERE id=?", ctx.conversationId)?.state_json ?? "{}") as { subscriptionKey?: string }).subscriptionKey;
      // La transaction vérifie à nouveau que l’abonnement du brief appartient au client et reste libre.
      const key = chosen ?? null;
      createProjectWithSubscription(ctx.user.id, key, () => {
        run("INSERT INTO projects (id, user_id, name, status, platform, store_type, business_type, business_json, settings_json, sources_json, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
          pid, ctx.user.id, a.name, "draft", "shopify", a.storeType ?? "mono", a.business, a.business === "services" ? JSON.stringify(emptyServiceProfile()) : "{}",
          JSON.stringify({ ...DEFAULT_SETTINGS, mode: "guided", timezone: (ctx.user as any).timezone ?? DEFAULT_SETTINGS.timezone, language: "fr" }), "[]", now(), now());
        return { projectId: pid, result: pid };
      });
    } catch (e) { if (e instanceof NoFreeSubscription) return { ok: false, summary: L("L'abonnement vient d'être utilisé.", "Subscription already used.") }; throw e; }
    ensureFolders(pid);
    const p = loadProject(pid);
    initialize(pid, { ...emptyInput(), business: a.business, offerName: a.name, description: a.description, services: p.services } as never);
    run("UPDATE agent_conversations SET project_id=?, updated_at=? WHERE id=? AND project_id IS NULL", pid, now(), ctx.conversationId);
    ctx.projectId = pid;
    // Pièces jointes déjà reçues : rangées dans la bibliothèque du nouveau projet.
    for (const at of attachmentsOf(ctx.conversationId).filter((x) => !x.assetId && !x.analysis?.discussion && (x.kind === "image" || x.kind === "video"))) {
      const asset = await saveAsset({ projectId: pid, userId: ctx.user.id, name: at.name, mime: at.mime, data: fs.readFileSync(at.path), role: "original", origin: "upload", meta: { synaAttachment: { conversationId: ctx.conversationId, attachmentId: at.id } } });
      run("UPDATE syna_attachments SET asset_id=? WHERE id=?", asset.id, at.id);
    }
    const linked = one<{ project_id: string }>("SELECT project_id FROM agent_conversations WHERE id=?", ctx.conversationId)?.project_id === pid;
    return { ok: linked, summary: L(`Projet « ${a.name} » créé (${a.business === "services" ? "services" : "boutique"}) et rattaché au fil.`, `Project "${a.name}" created and linked.`), data: { projectId: pid }, changes: [{ module: "projet", object: a.name, summary: L("projet créé", "project created"), after: { id: pid, business: a.business }, verified: linked }] };
  },
};

const profileTool: AgentTool<any> = {
  name: "project.profile", module: "projet", kind: "write", needsProject: true,
  description: "Offre commune à la marque, au site et aux contenus. Garde l’angle choisi et les champs omis. Les faits seuls ne nécessitent aucune analyse. Prix confirmé par le client. D’après photo, seulement une proposition.",
  args: z.object({
    name: z.string().max(160).optional(), nameStatus: z.enum(["provided", "proposed"]).optional(), category: z.string().max(120).optional(), sector: z.enum(SECTOR_IDS).optional(),
    summary: z.string().max(4000).optional(), colors: z.array(z.object({ hex: z.string().regex(/^#[0-9a-fA-F]{6}$/), name: z.string().max(40), share: z.number().min(0).max(1) })).max(8).optional(),
    materials: z.array(z.string().max(60)).max(10).optional(), visualDescription: z.string().max(1200).optional(),
    price: z.object({ amount: z.number().min(0).max(1_000_000).describe("Prix TTC en euros (ex. 89)"), currency: z.string().regex(/^[A-Z]{3}$/).default("EUR") }).optional(),
    variants: z.array(z.object({ name: z.string().max(40), values: z.array(z.string().max(60)).max(30) })).max(3).optional(),
    sourceAttachmentIds: z.array(z.string().max(40)).max(12).optional(),
  }).strict(),
  run: (ctx, a: any) => {
    const p = project(ctx), before = p.product;
    // Fiche du Pilote validée : les FAITS passent par la porte native (fiche + produit ensemble, angle conservé) ;
    // un changement de nom, catégorie ou secteur est une nouvelle offre (fiche du Pilote, nouvelle analyse).
    const briefApproved = stateOf(p.id)?.stages.brief?.status === "approved";
    const coreChange = (a.name && a.name !== before.name) || (a.category && a.category !== before.category) || (a.sector && a.sector !== before.sector);
    if (briefApproved && coreChange) return { ok: false, summary: L("Le nom, la catégorie ou le secteur définissent l'offre : les changer demande une nouvelle analyse de la fiche. Les faits (prix, matières, présentation) se modifient sans analyse.", "Name, category or sector define the offer: change them in the Pilot brief."), hint: "Modifie-les dans la fiche du Pilote (pilot.answer champs offerName/description)." };
    const applyFacts = (next: ProductProfile) => {
      if (a.summary) { next.summary = a.summary; next.summaryStatus = "provided"; }
      if (a.colors || a.materials || a.visualDescription) next.visual = { ...next.visual, ...(a.colors ? { colors: a.colors } : {}), ...(a.materials ? { materials: a.materials } : {}), ...(a.visualDescription ? { description: a.visualDescription } : {}) };
      // Le profil stocke le prix en centimes (comme le catalogue) ; l'outil le reçoit en euros.
      if (a.price) {
        next.price = { amount: cents(a.price.amount), currency: a.price.currency, status: "confirmed" };
        const shown = `${String(a.price.amount).replace(".", ",")} € TTC`;
        for (const f of next.facts ?? []) if (/prix/i.test(f.label) && f.status !== "unknown") { f.value = shown; f.status = "confirmed"; f.source = "user"; }
      }
      if (a.variants) next.variants = a.variants;
      for (const aid of a.sourceAttachmentIds ?? []) { const at = ctx.attachment(aid); if (at && !next.sources.some((s) => s.ref === (at.assetId ?? at.id))) next.sources.push({ type: "photo", ref: at.assetId ?? at.id, summary: short(a.visualDescription ?? at.name, 200) }); }
    };
    if (briefApproved) {
      try { updateOfferFacts(p.id, applyFacts); }
      catch (e: any) { return { ok: false, summary: short(e?.message, 300) }; }
      const read = loadProject(p.id).product;
      return { ok: true, summary: L("Faits de l'offre enregistrés dans la fiche et le Pilote ; angle et étapes validées conservés.", "Offer facts saved; angle kept."), data: { name: read.name, price: read.price }, changes: [{ module: "projet", object: "faits de l'offre", summary: motsDesChamps(a), before: { price: before.price, summary: short(before.summary, 120) }, after: { price: read.price, summary: short(read.summary, 120) }, verified: read.price?.amount === (a.price ? cents(a.price.amount) : read.price?.amount) }] };
    }
    const next: ProductProfile = structuredClone(before);
    if (a.name) { next.name = a.name; next.nameStatus = a.nameStatus ?? "proposed"; }
    if (a.category) next.category = a.category;
    if (a.sector) next.sector = a.sector;
    if (a.summary) { next.summary = a.summary; next.summaryStatus = "proposed"; }
    if (a.colors || a.materials || a.visualDescription) next.visual = { ...next.visual, ...(a.colors ? { colors: a.colors } : {}), ...(a.materials ? { materials: a.materials } : {}), ...(a.visualDescription ? { description: a.visualDescription } : {}) };
    // Le profil stocke le prix en centimes (comme le catalogue) ; l'outil le reçoit en euros.
    if (a.price) next.price = { amount: cents(a.price.amount), currency: a.price.currency, status: "confirmed" };
    if (a.variants) next.variants = a.variants;
    for (const aid of a.sourceAttachmentIds ?? []) { const at = ctx.attachment(aid); if (at && !next.sources.some((s) => s.ref === (at.assetId ?? at.id))) next.sources.push({ type: "photo", ref: at.assetId ?? at.id, summary: short(a.visualDescription ?? at.name, 200) }); }
    saveProduct(p.id, next);
    const read = loadProject(p.id).product;
    return { ok: true, summary: L("Fiche de l'offre enregistrée et relue.", "Offer profile saved."), data: { name: read.name, category: read.category, sector: read.sector }, changes: [{ module: "projet", object: "fiche de l'offre", summary: motsDesChamps(a), before: { name: before.name, category: before.category, price: before.price }, after: { name: read.name, category: read.category, price: read.price }, verified: true }] };
  },
};

const servicesTool: AgentTool<any> = {
  name: "services.profile", module: "services", kind: "write", needsProject: true,
  description: "Prestations, zone et coordonnées. Prix et durées donnés par le client uniquement. Premier contactMode pour le bouton du site. quote = devis, booking = rendez-vous.",
  args: z.object({
    services: z.array(z.object({ name: z.string().min(1).max(120), description: z.string().max(1000).default(""), price: z.string().max(60).optional(), duration: z.string().max(60).optional() })).max(30).optional(),
    area: z.string().max(200).optional(), address: z.string().max(300).optional(), phone: z.string().max(40).optional(), email: z.string().max(200).optional(), hours: z.string().max(300).optional(), bookingUrl: z.string().max(400).optional(),
    contactModes: z.array(z.enum(["booking", "quote", "call", "form"])).min(1).max(4).optional(),
  }).strict(),
  run: (ctx, a: any) => {
    const p = project(ctx);
    if (p.business !== "services") return { ok: false, summary: L("Ce projet est une boutique de produits, pas une activité de services.", "This project is a product store.") };
    const before = p.services;
    const next = { ...before, ...Object.fromEntries(Object.entries(a).filter(([k, v]) => v !== undefined && !["services", "contactModes"].includes(k))) } as any;
    if (a.services) next.services = a.services.map((s: any) => ({ ...s, source: "client" }));
    if (a.contactModes) { next.contactMode = a.contactModes[0]; next.contactModes = a.contactModes; }
    saveServices(p.id, next, p.servicesVersion);
    const after = loadProject(p.id), read = after.services;
    saveProfilePoint(ctx, p, after, "services");
    return { ok: true, summary: L("Profil de services enregistré et relu.", "Services profile saved."), data: read, changes: [{ module: "services", object: "profil de l'activité", summary: motsDesChamps(a), before, after: read, verified: true }] };
  },
};

// Noter ce que dit le client : une seule façon, la fiche (start.note, `fiche.ts`, 21 novembre 2026).

const attachmentReadTool: AgentTool<{ attachmentId: string; from?: number; length?: number }> = {
  name: "attachment.read", module: "fichiers", kind: "read",
  description: "Lis une tranche du document ou l’analyse vidéo jointe (plans, durées, rythme).",
  args: z.object({ attachmentId: z.string().max(40), from: z.number().int().min(0).default(0), length: z.number().int().min(100).max(30000).default(12000) }).strict(),
  run: (ctx, a) => {
    const at = ctx.attachment(a.attachmentId) as any;
    if (!at) return { ok: false, summary: L("Pièce jointe introuvable dans ce fil.", "Attachment not found.") };
    if (at.kind === "document") { const t = String(at.analysis?.text ?? ""), from = a.from ?? 0, len = a.length ?? 12000; return { ok: true, summary: L(`${at.name} : caractères ${from}–${Math.min(t.length, from + len)} sur ${t.length}.`, `${at.name}`), data: { text: t.slice(from, from + len), total: t.length } }; }
    const { frames, ...rest } = at.analysis ?? {};
    return { ok: true, summary: at.name, data: { kind: at.kind, assetId: at.assetId, ...rest, frames: frames?.length } };
  },
};

const jobTool: AgentTool<{ jobId?: string }> = {
  name: "jobs.status", module: "tâches", kind: "read", needsProject: true,
  description: "Relit l'état et le résultat d'une tâche de fond du projet ; sans jobId, les créations en cours et les dernières finies.",
  args: z.object({ jobId: z.string().max(40).optional() }).strict(),
  run: (ctx, a) => {
    if (!a.jobId) {
      const jobs = all<{ id: string; label: string | null; type: string; status: string; message: string | null }>("SELECT id,label,type,status,message FROM jobs WHERE project_id=? AND type<>'syna.agent' AND parent_id IS NULL ORDER BY CASE WHEN status IN ('running','queued','blocked','paused') THEN 0 ELSE 1 END, created_at DESC LIMIT 8", ctx.projectId!);
      return { ok: true, summary: jobs.length ? L(`${jobs.length} création${jobs.length > 1 ? "s" : ""} relue${jobs.length > 1 ? "s" : ""}.`, `${jobs.length} job(s).`) : L("Aucune création lancée dans ce projet.", "No job in this project."), data: jobs.map((j) => ({ id: j.id, creation: j.label || j.type, etat: ETAT_DE_TACHE[j.status] ?? j.status, ...(j.message ? { message: j.message.slice(0, 240) } : {}) })) };
    }
    const j = getJob(a.jobId);
    if (!j || j.project_id !== ctx.projectId) return { ok: false, summary: L("Tâche introuvable.", "Job not found.") };
    return { ok: true, summary: `${j.type} : ${j.status}`, data: publicJob(j) };
  },
};
const ETAT_DE_TACHE: Record<string, string> = { queued: "en attente", running: "en cours", blocked: "en attente d'une autre", paused: "en pause, attend son accord", done: "finie", failed: "arrêtée en route", cancelled: "annulée" };

/**
 * TENIR UNE CRÉATION LANCÉE (22 décembre 2026, conversation jouée : une création partie de travers, et SINA « ne peut pas
 * l'arrêter en route »). Le client a ces boutons dans son écran ; SINA le fait pour lui quand il le demande, ou quand elle voit
 * que ce qui tourne n'est pas ce qu'il voulait. Une dépense de plus ne se décide jamais ici : une création qui attend son
 * accord, ou une création payante à refaire, passe par sa carte.
 */
const DISENT = { arreter: ["queued", "running", "blocked", "paused"], pause: ["queued", "running", "blocked"], reprendre: ["paused"], relancer: ["failed", "cancelled"] } as const;
const gratuite = (j: { type: string; payload: string }) => json<{ costCapMicro?: number }>(j.payload, {}).costCapMicro === 0 || j.type === "files.classify";
const gererTool: AgentTool<{ geste: keyof typeof DISENT; jobId?: string }> = {
  name: "jobs.gerer", module: "tâches", kind: "write", needsProject: true, natif: true,
  description: "Une création en arrière-plan : arreter (ce qui est fait est gardé, rien de plus ne part), pause, reprendre, relancer (une création gratuite qui a échoué ; une payante se relance avec son outil, sa carte dit le prix). Sans jobId : la seule concernée.",
  args: z.object({ geste: z.enum(["arreter", "pause", "reprendre", "relancer"]), jobId: z.string().max(40).optional() }).strict(),
  run: (ctx, a) => {
    const etats = DISENT[a.geste], possibles = all<{ id: string; label: string | null; type: string; payload: string }>(`SELECT id,label,type,payload FROM jobs WHERE project_id=? AND type<>'syna.agent' AND parent_id IS NULL AND status IN (${etats.map(() => "?").join(",")}) ${a.geste === "relancer" ? "AND updated_at > ?" : ""} ORDER BY created_at DESC LIMIT 12`, ctx.projectId!, ...etats, ...(a.geste === "relancer" ? [Date.now() - 7 * 86_400_000] : []));
    const cible = a.jobId ? possibles.find((j) => j.id === a.jobId) : possibles.length === 1 ? possibles[0] : undefined;
    if (!cible) return { ok: false, internal: true, summary: possibles.length ? `Plusieurs créations sont concernées, dis laquelle (jobId) : ${possibles.map((j) => `${j.id} = ${j.label || j.type}`).join(" ; ")}.` : `Aucune création à ${{ arreter: "arrêter", pause: "mettre en pause", reprendre: "reprendre", relancer: "relancer" }[a.geste]} dans ce projet.` };
    const nom = cible.label || L("la création", "the creation");
    if (a.geste === "reprendre" && attenteDAccordDe(getJob(cible.id))) return { ok: false, summary: L(`${nom} attend l'accord de dépense que le Studio t'a demandé : c'est à toi d'y répondre.`, `${nom} is waiting for your spending approval.`), hint: "Explique-lui simplement ce qui est déjà fait et ce que la suite apporterait ; il répond lui-même." };
    if (a.geste === "relancer" && !gratuite(cible)) return { ok: false, internal: true, summary: `« ${nom} » est une création payante : relance-la avec l'outil qui l'a lancée. Ce qui était fini est repris, et la carte dit le prix du reste.` };
    ({ arreter: cancelJob, pause: pauseJob, reprendre: resumeJob, relancer: retryJob })[a.geste](cible.id);
    const apres = getJob(cible.id)?.status, ok = a.geste === "arreter" ? apres === "cancelled" : a.geste === "pause" ? apres === "paused" : apres === "queued" || apres === "running";
    const DIT = { arreter: L(`Arrêté : ${nom}. Ce qui était déjà fait est gardé.`, `Stopped: ${nom}.`), pause: L(`En pause : ${nom}.`, `Paused: ${nom}.`), reprendre: L(`Repris : ${nom}.`, `Resumed: ${nom}.`), relancer: L(`Relancé : ${nom}.`, `Restarted: ${nom}.`) }[a.geste];
    return {
      ok, summary: ok ? DIT : L("Elle vient de se terminer : il n'y a plus rien à changer.", "It has just finished."),
      ...(ok && (a.geste === "reprendre" || a.geste === "relancer") ? { jobs: [cible.id] } : {}),
      changes: ok ? [{ module: "tâches", object: cible.label || cible.type, summary: { arreter: L("arrêtée", "stopped"), pause: L("en pause", "paused"), reprendre: L("reprise", "resumed"), relancer: L("relancée", "restarted") }[a.geste], verified: true }] : [],
    };
  },
};

export const projectTools: AgentTool[] = [createTool, profileTool, servicesTool, attachmentReadTool, jobTool, gererTool];
export const _unused = { HttpError };
