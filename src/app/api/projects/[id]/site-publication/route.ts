/**
 * « Publier votre site » (#232, prototype) : adresse, publication figée, historique, restauration, retrait, demandes
 * reçues (et adresses qui les reçoivent par e-mail) et domaines personnalisés. Propriétaire du projet seulement ; publication avec forfait actif (inclus, sans
 * supplément). Rien n'est servi tant que l'hébergement n'est pas configuré (SITES_DOMAIN).
 */
import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { HttpError } from "@/lib/auth";
import { L } from "@/lib/i18n-server";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { customDomainsEnabled, sitesDomain } from "@/lib/sites/host-match";
import { bookingBlockers, contentBlockers, contentPagesWithReasons, publishBlockers, renderSite, restorePublication, siteFreshness, unpublishSite, PublishBlocked } from "@/lib/sites/publish";
import { mettreLeSiteEnLigne, siteEnLigneAJour } from "@/lib/sites/a-jour";
import { sitePolicies, updatePolicy } from "@/lib/sites/policies";
import { currentTheme } from "@/lib/projects";
import { withContenus } from "@/lib/contenus";
import type { ThemeSpec } from "@/lib/theme/spec";
import { addCustomDomain, customDomains, dnsInstructions, removeCustomDomain, setCustomDomainEnabled, verifyCustomDomain } from "@/lib/sites/domains";
import { deleteRequest, markRequestHandled, markRequestRead, siteRequests, type SiteRequest } from "@/lib/sites/requests";
import { estUneBoutique } from "@/lib/suivi/mesures";
import { suiviAllume } from "@/lib/suivi/reglages";
import { resumerDemande, trierDemande } from "@/lib/suivi/demandes";
import { messagesPrets } from "@/lib/suivi/messages";
import { momentsDits, reponsesPretes } from "@/lib/suivi/mots-prets";
import { echangesDuJour, PLAFOND_JOUR } from "@/lib/suivi/assistante";
import { addRecipient, recipients, removeRecipient, retryNotification, sendVerification } from "@/lib/sites/notify";
import { mailConfigured } from "@/lib/mail";
import { siteDiagnostics, storageUsed, STORAGE_LIMIT_BYTES, KEEP_PUBLICATIONS, ensureMaintenanceTables } from "@/lib/sites/maintenance";
import { addresses, history, livePublication, publications, setStudioAddress } from "@/lib/sites/store";

/**
 * Chaque demande avec son tri, son résumé et sa réponse prête (recherche 08, points 4 et 5), par le code, sans appel à l'IA ; et le message de
 * SINA, ou celui déjà envoyé, quand il y en a un : c'est alors lui qui se montre.
 */
function triee(projectId: string) {
  const repondre = reponsesPretes(projectId), messages = messagesPrets(projectId, { limite: 500 }).filter((m) => m.pour === "demande");
  const resumer = (f: SiteRequest["fields"]) => { const s = resumerDemande(f); return { ...s, quand: momentsDits(s.quand, L<"fr" | "en">("fr", "en")) }; };
  return (r: SiteRequest) => ({ ...r, tri: trierDemande(r.fields, r.kind), resume: resumer(r.fields), reponse: repondre(r), message: messages.find((m) => m.cibleId === r.id) ?? null });
}
function overview(projectId: string) {
  const live = livePublication(projectId);
  return {
    configured: !!sitesDomain(),
    // Une boutique reçoit ses messages dans l'e-mail de sa plateforme : l'écran le dit au lieu d'en attendre ici.
    boutique: estUneBoutique(projectId),
    sitesDomain: sitesDomain(),
    customDomainsServed: customDomainsEnabled(),
    live: live ? { id: live.id, number: live.number, origin: live.origin, createdAt: live.created_at, pages: live.pages } : null,
    // Le site en ligne n'affiche pas encore les derniers changements (site, contenus métier, coordonnées, horaires) : republier.
    freshness: { ...siteFreshness(projectId), upToDate: siteEnLigneAJour(projectId).aJour },
    publications: (ensureMaintenanceTables(), publications(projectId)).map((p) => ({ id: p.id, number: p.number, createdAt: p.created_at, pages: p.pages, bytes: p.bytes, themeVersionId: p.theme_version_id, live: p.id === live?.id, purged: !!p.purged_at })),
    storage: { used: storageUsed(projectId), limit: STORAGE_LIMIT_BYTES, keep: KEEP_PUBLICATIONS },
    history: history(projectId),
    addresses: addresses(projectId).map((a) => ({ hostname: a.hostname, kind: a.kind, status: a.status, checkedAt: a.checked_at, checkError: a.check_error, dns: a.kind === "custom" ? dnsInstructions(a) : null })),
    // Domaines déjà possédés par le client : état lisible (preuve, pointage, mise en service) et instructions DNS.
    domains: customDomains(projectId),
    // Le tri, le résumé et la réponse prête (« suivi.demandes », allumé par défaut) ; fermé, les demandes restent, telles que reçues.
    requests: suiviAllume("demandes") ? siteRequests(projectId).map(triee(projectId)) : siteRequests(projectId),
    // Les liens SMS et WhatsApp, à côté de l'e-mail et de « copier » (« suivi.envoiGeste », allumé depuis le 22 décembre 2026).
    envoiGeste: suiviAllume("envoiGeste"),
    // L'assistante IA du site (recherche 08, point 4) est éteinte par défaut (« suivi.assistante » attend « 1 ») : allumée, l'écran montre
    // les échanges du jour, ce qu'elle a répondu et ce qu'elle lui a transmis.
    assistante: suiviAllume("assistante") ? { plafond: PLAFOND_JOUR, aujourdhui: echangesDuJour(projectId, new Date().toISOString().slice(0, 10)) } : null,
    // Envoi des demandes par e-mail : état du SMTP du studio et adresses du professionnel (jamais montrées aux visiteurs).
    notifications: { smtp: mailConfigured(), recipients: recipients(projectId) },
    policies: sitePolicies(projectId),
  };
}

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  return ok(overview(p.id));
});

const Schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("publish") }),
  z.object({ action: z.literal("check") }),
  z.object({ action: z.literal("diagnose") }),
  z.object({ action: z.literal("policy"), handle: z.string().max(80), title: z.string().max(120), text: z.string().max(20000) }),
  z.object({ action: z.literal("restore"), publicationId: z.string().max(40) }),
  z.object({ action: z.literal("unpublish") }),
  z.object({ action: z.literal("address"), slug: z.string().max(60) }),
  z.object({ action: z.literal("domain-add"), hostname: z.string().max(260) }),
  z.object({ action: z.literal("domain-verify"), hostname: z.string().max(260) }),
  z.object({ action: z.literal("domain-remove"), hostname: z.string().max(260) }),
  z.object({ action: z.literal("domain-enable"), hostname: z.string().max(260), enabled: z.boolean() }),
  z.object({ action: z.literal("request-read"), id: z.string().max(40) }),
  z.object({ action: z.literal("request-delete"), id: z.string().max(40) }),
  z.object({ action: z.literal("request-handled"), id: z.string().max(40), handled: z.boolean() }),
  z.object({ action: z.literal("request-retry"), id: z.string().max(40) }),
  z.object({ action: z.literal("recipient-add"), email: z.string().max(200) }),
  z.object({ action: z.literal("recipient-resend"), email: z.string().max(200) }),
  z.object({ action: z.literal("recipient-remove"), id: z.string().max(40) }),
]);
/** Actions sur les demandes et leurs e-mails : possibles même si l'hébergement n'est pas configuré sur ce studio. */
const REQUEST_ACTIONS = ["diagnose", "request-read", "request-delete", "request-handled", "request-retry", "recipient-add", "recipient-resend", "recipient-remove"];

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  const b = await body(req, Schema);
  if (!sitesDomain() && !REQUEST_ACTIONS.includes(b.action)) throw new HttpError(409, L("L'hébergement des sites n'est pas configuré sur ce studio.", "Site hosting isn't configured on this studio."), "sites_not_configured");
  if (b.action === "diagnose") return ok({ ...overview(p.id), diagnostics: siteDiagnostics(p.id) });
  if (b.action === "check") {
    // Vérification sans publier : mêmes pages et mêmes règles que la publication, rien n'est écrit.
    const cur = currentTheme(p.id);
    if (!cur) return ok({ ...overview(p.id), reasons: [L("Créez d'abord le site dans l'onglet Site.", "Create the site in the Site tab first.")] });
    const spec = withContenus(cur.spec as ThemeSpec, p.id);
    return ok({ ...overview(p.id), reasons: [...bookingBlockers(p.id, spec), ...contentBlockers(spec), ...publishBlockers(await renderSite(spec, "https://verification.invalid"), contentPagesWithReasons(spec))] });
  }
  try {
    if (b.action === "policy") updatePolicy(p.id, b.handle, b.title, b.text);
    if (b.action === "publish") { const manque = await mettreLeSiteEnLigne(p.id, user.id); if (manque.length) throw new PublishBlocked(manque); }
    if (b.action === "restore") restorePublication(p.id, b.publicationId, user.id);
    if (b.action === "unpublish") unpublishSite(p.id, user.id);
    if (b.action === "address") setStudioAddress(p.id, b.slug.trim().toLowerCase());
    if (b.action === "domain-add") addCustomDomain(p.id, b.hostname);
    if (b.action === "domain-verify") await verifyCustomDomain(p.id, b.hostname.trim().toLowerCase());
    if (b.action === "domain-remove") removeCustomDomain(p.id, b.hostname.trim().toLowerCase());
    if (b.action === "domain-enable") await setCustomDomainEnabled(p.id, b.hostname.trim().toLowerCase(), b.enabled);
    if (b.action === "request-read") markRequestRead(p.id, b.id);
    if (b.action === "request-delete") deleteRequest(p.id, b.id);
    if (b.action === "request-handled") markRequestHandled(p.id, b.id, b.handled);
    if (b.action === "request-retry") retryNotification(p.id, b.id);
    if (b.action === "recipient-add") addRecipient(p.id, b.email);
    if (b.action === "recipient-resend") sendVerification(p.id, b.email.trim().toLowerCase());
    if (b.action === "recipient-remove") removeRecipient(p.id, b.id);
  } catch (e) {
    if (e instanceof PublishBlocked) return Response.json({ error: e.message, code: "publish_blocked", reasons: e.reasons }, { status: 409 });
    throw e;
  }
  return ok(overview(p.id));
});
