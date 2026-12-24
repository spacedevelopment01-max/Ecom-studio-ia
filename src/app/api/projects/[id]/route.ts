import { couvertureSql } from "@/lib/media/couverture";
import { creationEnCours, siteDeSina } from "@/lib/syna-agent/construction";
import { synaAgentEnabled } from "@/lib/syna-agent/enabled";
import { subscriptionOfProject } from "@/lib/project-billing";
import { notifyAdmins, stripeKeys } from "@/lib/payments";
import { setProjectCancellation } from "@/lib/payments-v2";
import {SERVICE_CONTACT_LIMITS,checkedServiceContact} from '@/lib/service-contact-validation';
import {stateOf} from '@/lib/preparation/store';
import { neReservePlus, syncBookingAddress } from "@/lib/contenus/prestations";
import { changerDeFuseau } from "@/lib/fuseau-du-projet";
import { fuseauValable } from "@/lib/fuseaux";
import { pareil } from "@/lib/gestion/meme-entreprise";
import { companyOf, corrigerCompany } from "@/lib/syna-agent/activity";
import { contenusDuProjet } from "@/lib/metier-du-projet";
import { z } from "zod";
import { all, json, now, one, run,tx } from "@/lib/db";
import { body, handle, ok } from "@/lib/http";
import { cancelJob, publicJob, type Job } from "@/lib/jobs";
import { currentTheme, saveProduct, saveServices, saveSettings,loadProject } from "@/lib/projects";
import { localizeQuestions } from "@/lib/engine/local";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { aiUsage, hasAiCredits } from "@/lib/ai/access";
import { assertAutopublish, planOfProject } from "@/lib/plan-gates";
import { aiReady } from "@/lib/ai/llm";
import { balance, currentPeriod } from "@/lib/billing";
import { accountKeyFor } from "@/lib/project-billing";
import { contactModesOf, sectorLabel } from "@/lib/project-types";
import { FactSchema } from "@/lib/project-schemas";
import { previewSandbox } from "@/lib/theme/preview-access";
import { publicationsAFaire } from "@/lib/social-v2/a-faire";
import { HttpError } from "@/lib/auth";
import { L, uiLang } from "@/lib/i18n-server";

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  const active = all<Job>("SELECT * FROM jobs WHERE project_id = ? AND user_id=? AND status IN ('queued','running','paused') ORDER BY created_at DESC LIMIT 20", p.id,p.userId);
  const counts = Object.fromEntries(all<{ role: string; n: number }>("SELECT role, COUNT(*) n FROM assets WHERE project_id = ? AND user_id=? AND deleted_at IS NULL GROUP BY role", p.id,p.userId).map((r) => [r.role, r.n]));
  const posts = Object.fromEntries(all<{ status: string; n: number }>("SELECT status, COUNT(*) n FROM posts WHERE project_id = ? GROUP BY status", p.id).map((r) => [r.status, r.n]));
  const theme = currentTheme(p.id);
  const logo = one<{ id: string }>("SELECT id FROM assets WHERE project_id = ? AND user_id=? AND role = 'logo' AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1", p.id,p.userId);
  const cover = one<{ id: string }>(couvertureSql("a.project_id = ? AND a.user_id = ?"), p.id, p.userId);
  const cutout = one<{ id: string }>("SELECT id FROM assets WHERE project_id = ? AND user_id=? AND role = 'cutout' AND deleted_at IS NULL AND status != 'rejected' ORDER BY created_at LIMIT 1", p.id,p.userId);
  const b = balance(user.id, p.id);
  return ok({
    // Forfait du PROJET (un abonnement = un projet) : ouvre les créations d'images et de vidéos dans l'écran.
    plan: planOfProject(p.id),
    project: { id: p.id, name: p.name, status: p.status, platform: p.platform, storeUrl: p.row.store_url, createdAt: p.row.created_at, updatedAt: p.row.updated_at, sectorLabel: p.business === "services" && p.product.category ? p.product.category : sectorLabel(p.product.sector, uiLang()), business: p.business },
    // Questions posées au commerçant : dans la langue de son interface, quelle que soit celle du projet.
    product: { ...p.product, questions: localizeQuestions(p.product.questions ?? []) },
    business: p.business,
    // Attribut « sandbox » des aperçus en iframe (dépend de l'hébergement, voir preview-access.ts).
    previewSandbox: previewSandbox(),
    services: p.services,
    servicesVersion:p.servicesVersion,
    brand: p.brand,
    strategy: p.strategy,
    settings: p.settings,
    preparation: stateOf(p.id) ? {revision:stateOf(p.id)!.revision} : null,
    active: active.map(publicJob),
    // La dernière tâche finie, même très courte : chaque écran relit ce qu'il montre (`project-context.tsx`).
    derniereFin: one<{ f: number | null }>("SELECT MAX(finished_at) f FROM jobs WHERE project_id = ?", p.id)?.f ?? 0,
    counts,
    posts,
    /** Le même compte que l'onglet Publications : à relire, à corriger, à compléter. */
    publicationsAFaire: publicationsAFaire(p),
    theme: theme ? { versionId: theme.version.id, number: theme.version.number, direction: theme.spec.direction, summary: theme.version.summary, updatedAt: theme.version.created_at } : null,
    /** Le site fait par SINA (null : aucun), et l'étape où elle en est quand elle crée encore le projet. */
    siteDeSina: siteDeSina(p.id),
    creation: synaAgentEnabled() ? creationEnCours(p.id) : null,
    contenus: contenusDuProjet(p, theme?.spec.direction ?? null),
    // Produits en vente au Catalogue : une boutique montée avec SINA n'a pas toujours de « produit principal ».
    enVente: p.business === "services" ? 0 : p.catalog.length + Number(!!p.principalAuCatalogue),
    logoUrl: logo ? `/api/files/${logo.id}` : null,
    coverUrl: cover ? `/api/files/${cover.id}?thumb=1` : null,
    cutoutUrl: cutout ? `/api/files/${cutout.id}?thumb=1` : null,
    // credits : l'IA est réellement utilisée pour ce client (budget caché suffisant ; sinon moteur local, sans le dire).
    ai: { ...aiReady(), credits: hasAiCredits(user.id, p.id), mode: "ai" as const },
    credits: { usedPct: b.usedPct, alert: b.alert, paused: b.paused, empty: b.capacity === 0 },
    // Budget IA de CE projet en % (jauge « Reste X % » et confirmation avant une création) ; null en découverte.
    aiBudget: (() => {
      const usage = aiUsage(user.id, p.id);
      return usage ? { usage, renewsAt: currentPeriod(accountKeyFor(user.id, p.id)).end } : null;
    })(),
  });
});

/**
 * Vidé dans ses informations, un téléphone ou un e-mail se lisait toujours sur son site : la fiche de l'entreprise le portait encore. Il en part aussi,
 * si c'était le même. Son adresse, elle, reste dans ses mentions légales, où la loi la demande : elle n'est plus montrée ailleurs, et y revient s'il la réécrit.
 */
function retirerDuSite(projectId: string, avant: { phone: string; email: string; address: string }, apres: { phone: string; email: string; address: string }) {
  const c = companyOf(projectId), vide = (k: "phone" | "email" | "address") => !!avant[k].trim() && !apres[k].trim(), discrete = pareil("adresse", c.address, avant.address.trim() ? avant.address : apres.address);
  // En une seule fois : « Votre entreprise » remplit aussitôt une case vide des informations de ce qu'elle dit encore.
  const change = {
    ...(vide("phone") && pareil("telephone", c.phone, avant.phone) ? { phone: "" } : {}),
    ...(vide("email") && pareil("email", c.email, avant.email) ? { email: "" } : {}),
    ...(discrete && !c.addressDiscreet && vide("address") ? { addressDiscreet: true } : discrete && c.addressDiscreet && !avant.address.trim() && apres.address.trim() ? { addressDiscreet: false } : {}),
  };
  if (Object.keys(change).length) corrigerCompany(projectId, change);
}

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  const b = await body(
    req,
    z.object({
      name: z.string().min(1).max(120).optional(),
      platform: z.enum(["shopify", "woocommerce", "prestashop", "wix", "squarespace"]).optional(),
      settings: z
        .object({
          mode: z.enum(["autopilot", "guided"]).optional(),
          timezone: z.string().optional(),
          autopublish: z.object({ enabled: z.boolean(), networks: z.array(z.string()), requireApprovalFor: z.array(z.string()) }).optional(),
          socialLinks: z.record(z.string(), z.string()).optional(),
          language: z.enum(["fr", "en"]).optional(),
          peopleAllowed: z.boolean().optional(),
          feteVente: z.boolean().optional(),
        })
        .optional(),
      servicesVersion:z.number().int().nonnegative().optional(),
      /** Offre de services (projets « entreprise de services »). */
      services: z
        .object({
          services: z.array(z.object({ key: z.string().max(80).optional(), name: z.string().max(160), description: z.string().max(1000), price: z.string().max(60).optional(), duration: z.string().max(60).optional() })).max(40),
          area: z.string().max(SERVICE_CONTACT_LIMITS.area),
          address: z.string().max(300),
          phone: z.string().max(SERVICE_CONTACT_LIMITS.phone),
          email: z.string().max(SERVICE_CONTACT_LIMITS.email),
          hours: z.string().max(400),
          bookingUrl: z.string().max(500),
          contactMode: z.enum(["booking", "quote", "call", "form"]),
          contactModes: z.array(z.enum(["booking", "quote", "call", "form"])).max(4).optional(),
        })
        .optional(),
      /** Description de l'activité (services) : nom, catégorie, résumé, informations confirmées. */
      activity: z.object({ name: z.string().max(160).optional(), category: z.string().max(120).optional(), summary: z.string().max(2000).optional(), facts: z.array(FactSchema).max(60).optional() }).optional(),
      /** Site existant conservé : le client demande au studio de créer un nouveau site malgré tout (ou y renonce). */
      existingSite: z.object({ newSiteRequested: z.boolean() }).optional(),
    }),
  );
  return tx(()=>{
    const profile=loadProject(p.id);
    if(b.services&&(b.servicesVersion==null||b.servicesVersion!==profile.servicesVersion))throw new HttpError(409,L("Le profil d’activité a changé ou sa version manque. Votre brouillon est conservé ; rechargez avant de modifier.","The business profile changed or its version is missing. Your draft is kept; reload before editing."),"services_conflict");
  if (b.settings?.autopublish?.enabled) assertAutopublish(user, p.id);
  if (b.existingSite && p.settings.existingSite) saveSettings(p.id, { ...p.settings, existingSite: { ...p.settings.existingSite, newSiteRequested: b.existingSite.newSiteRequested } });
  if (b.name) run("UPDATE projects SET name = ?, updated_at = ? WHERE id = ?", b.name, now(), p.id);
  if (b.platform) run("UPDATE projects SET platform = ?, updated_at = ? WHERE id = ?", b.platform, now(), p.id);
  if (b.services) {
    const keys=b.services.services.flatMap(s=>s.key?[s.key]:[]),known=new Set(profile.services.services.map(s=>s.key));
    if(new Set(keys).size!==keys.length||keys.some(k=>!known.has(k)))throw new HttpError(400,'Clé de prestation inconnue ou dupliquée.');
    const sv = b.services;
    const email = checkedServiceContact('email',sv.email);
    const bookingUrl = sv.bookingUrl.trim();
    if (bookingUrl && !/^https?:\/\/\S+$/i.test(bookingUrl)) throw new HttpError(400, L("Le lien de prise de rendez-vous n'est pas correct (il doit commencer par https://).", "The booking link isn't correct (it must start with https://)."));
    saveServices(p.id, {
      services: sv.services.map((x) => ({ ...(x.key?{key:x.key}:{}),name: x.name.trim(), description: x.description.trim(), price: x.price?.trim() || undefined, duration: x.duration?.trim() || undefined })).filter((x) => x.name),
      area: checkedServiceContact('area',sv.area),
      address: sv.address.trim(),
      phone: checkedServiceContact('phone',sv.phone),
      email,
      hours: sv.hours.trim(),
      bookingUrl,
      contactMode: sv.contactMode,
      contactModes: contactModesOf(sv),
    },b.servicesVersion);
    // Adresse unique : la réservation intégrée du site reprend l'adresse du profil (nouvelle version du site).
    if (sv.address.trim() !== profile.services.address.trim()) syncBookingAddress(p.id, sv.address);
    retirerDuSite(p.id, profile.services, sv);
    neReservePlus(p.id, profile.services.services.filter((x) => x.key && !keys.includes(x.key)).map((x) => x.name));
  }
  if (b.activity) {
    const prod = { ...profile.product };
    if (b.activity.name !== undefined) Object.assign(prod, { name: b.activity.name.trim(), nameStatus: "provided" });
    if (b.activity.category !== undefined) prod.category = b.activity.category.trim();
    if (b.activity.summary !== undefined) prod.summary = b.activity.summary.trim();
    if (b.activity.facts) prod.facts = b.activity.facts.filter((f) => f.label.trim());
    saveProduct(p.id, prod);
  }
  if (b.settings) {
    // Ce qui est prévu garde son heure écrite, et ses rendez-vous suivent : l'heure ne se pose jamais seule dans les réglages.
    const { timezone, ...autres } = b.settings;
    if (timezone) {
      if (!fuseauValable(timezone)) throw new HttpError(400, L("Fuseau horaire inconnu.", "Unknown time zone."));
      changerDeFuseau(p.id, timezone);
    }
    const latest = one<{ settings_json: string }>("SELECT settings_json FROM projects WHERE id = ?", p.id);
    const curSettings = { ...p.settings, ...json<Record<string, unknown>>(latest?.settings_json, {}) };
    saveSettings(p.id, { ...curSettings, ...autres } as any);
  }
    return ok({servicesVersion:loadProject(p.id).servicesVersion});
  });
});

/** Archivage (les fichiers restent conservés). */
export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  // L'abonnement du projet s'arrête avec lui : jamais facturé pour un projet disparu. Si l'arrêt n'est pas confirmé par
  // le service de paiement, le projet n'est pas supprimé et l'erreur le dit.
  const sub = subscriptionOfProject(p.id);
  if (sub?.stripe_subscription_id && ["active", "past_due"].includes(sub.status) && !sub.cancel_at_period_end) {
    if (stripeKeys().secret) await setProjectCancellation(p.id, true);
    // Sans clé de paiement, le Studio ne peut pas joindre le service : l'équipe est prévenue pour arrêter l'abonnement.
    else notifyAdmins(L("Abonnement à arrêter", "Subscription to stop"), L(`Le projet « ${p.name} » a été supprimé alors que le paiement n'est pas branché : arrêtez l'abonnement ${sub.stripe_subscription_id} à la main.`, `The project "${p.name}" was deleted while payment isn't connected: stop subscription ${sub.stripe_subscription_id} by hand.`));
  }
  run("UPDATE projects SET archived = 1, updated_at = ? WHERE id = ?", now(), p.id);
  run("UPDATE posts SET status = 'cancelled' WHERE project_id = ? AND status IN ('scheduled','review','draft')", p.id);
  // Créations en cours ou en pause du projet : arrêtées (une tâche en cours s'arrête à son prochain point d'avancement).
  for (const j of all<{ id: string }>("SELECT id FROM jobs WHERE project_id = ? AND status IN ('queued','running','blocked','paused')", p.id)) cancelJob(j.id);
  run("UPDATE jobs SET status = 'cancelled', finished_at = ?, updated_at = ? WHERE project_id = ? AND status = 'paused'", now(), now(), p.id);
  return ok();
});
