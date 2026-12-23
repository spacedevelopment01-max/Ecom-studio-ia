/**
 * Demandes réelles reçues par un site publié (#232) : formulaire de contact ou de devis du thème. Contrôle d'origine,
 * champ piège, corps borné, limites par IP et par site, validation, puis enregistrement en base ET mise en file des
 * e-mails au professionnel dans la même transaction (notify.ts) : un SMTP absent ou en panne ne perd jamais une demande.
 * Conservation : 12 mois, purge à chaque nouvelle demande du projet.
 */
import { all, id, now, one, run, tx } from "../db";
import { HttpError } from "../auth";
import { L } from "../i18n-server";
import { clientIp, rateTake } from "../rate-limit";
import { hmac } from "../secrets";
import { dropOutbox, kickOutbox, notificationState, outboxFor, queueNotifications, readFields, requestKind, type NotificationState } from "./notify";
import { notify } from "../projects";
import { identifyProject } from "../access-scope";
import { HONEYPOT } from "./publish";
import { ensureSiteTables, type Publication, type SiteAddress } from "./store";
import { nomDuChamp, reponseDite } from "./champs";
import { oublierSiRienDAutre, rangerLaDemande } from "../suivi/carnet";
import { personneDeLaDemande, urgenceDite } from "../suivi/demandes";

export const RETENTION_MS = 365 * 24 * 3600_000;
const MAX_BODY = 16_000;
const MAX_FIELDS = 20;
const MAX_VALUE = 3000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type SiteRequest = {
  id: string; publication_id: string; hostname: string; page: string; fields: Record<string, string>; email: string | null;
  created_at: number; read_at: number | null; handled_at: number | null; kind: "contact" | "devis";
  notification: NotificationState; notification_error: string | null;
};

type Outcome = { status: number; body: { ok: boolean; error?: string; message?: string } };

/** Même site : l'en-tête Origin (ou à défaut Referer) doit désigner le nom d'hôte servi. */
function sameSite(req: Request, hostname: string) {
  const src = req.headers.get("origin") ?? req.headers.get("referer");
  if (!src || src === "null") return false;
  try { return new URL(src).hostname.toLowerCase() === hostname; } catch { return false; }
}

/** Champs « contact[x] » du formulaire, bornés ; le reste (form_type, utf8…) est ignoré. Accents et ponctuation d'une étiquette compris. */
export function contactFields(data: Record<string, unknown>): Record<string, string> | null {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(data)) {
    const m = k.match(/^contact\[([^\[\]<>"\u0000-\u001f]{1,80})\]$/u);
    if (!m || typeof v !== "string" || k === HONEYPOT) continue;
    if (Object.keys(out).length >= MAX_FIELDS || v.length > MAX_VALUE) return null;
    // Les formulaires du site monté par SINA nomment leurs champs en clair (« Votre nom », « La ville ») : champs.ts les range.
    const dit = nomDuChamp(m[1].trim()), nom = dit === "contact" ? (EMAIL.test(v.trim()) ? "email" : "phone") : dit;
    if (!nom) continue;
    out[out[nom] ? m[1].trim() : nom] = reponseDite(nom, v.trim());
  }
  return out;
}

/**
 * Une seule boîte des demandes, d'où qu'elles viennent (formulaire du site, formulaire d'un salon, d'un cabinet, d'un restaurant) :
 * enregistrée et mise en file d'envoi dans la même transaction, annoncée dans le Studio, gardée douze mois.
 */
export function enregistrerLaDemande(projectId: string, d: { publicationId: string; hostname: string; page: string; fields: Record<string, string>; email: string; ipHash: string | null; genre?: "devis" | "contact" }, at = now()): { id: string; enFile: number } {
  ensureSiteTables();
  const requestId = id();
  const enFile = tx(() => {
    run("DELETE FROM site_requests WHERE project_id = ? AND created_at < ?", projectId, at - RETENTION_MS);
    dropOutbox(projectId);
    run("INSERT INTO site_requests (id, project_id, publication_id, hostname, page, fields, email, ip_hash, created_at, notified, kind) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
      requestId, projectId, d.publicationId, d.hostname, d.page, JSON.stringify(d.fields), d.email, d.ipHash, at, "queued", d.genre ?? requestKind(d.page, d.fields));
    return queueNotifications(projectId, requestId);
  });
  if (!enFile) run("UPDATE site_requests SET notified = 'no_recipient' WHERE id = ?", requestId);
  // Envoi lancé sans attendre : la réponse au visiteur ne dépend jamais du SMTP (le worker reprend ce qui reste).
  else kickOutbox(projectId);
  // Annoncée aussi dans le Studio : sans e-mail réglé, il l'apprend quand même. Une annonce manquée ne perd jamais une demande.
  try {
    const u = one<{ user_id: string }>("SELECT user_id FROM projects WHERE id = ?", projectId), f = readFields(d.fields);
    const mot = (f.message || f.subject).replace(/\s+/g, " ").trim(), urgent = urgenceDite(d.fields, d.genre);
    // Une urgence se voit avant d'ouvrir : son titre le dit, son point change de couleur, et le téléphone à rappeler est dedans.
    if (u) notify(u.user_id, projectId, urgent ? L("Urgent : une demande vient d'arriver", "Urgent: a request just arrived") : L("Une demande vient d'arriver", "A request just arrived"), [[f.name || f.email || f.phone, urgent && f.name && f.phone ? f.phone : ""].filter(Boolean).join(", "), mot.length > 140 ? `${mot.slice(0, 137)}…` : mot].filter(Boolean).join(" : "), urgent ? "warning" : "info", "gestion?vue=demandes");
  } catch { /* la demande est enregistrée */ }
  // Qui écrit est rangé dans son carnet, sans jamais valoir un accord pour recevoir des offres.
  try { rangerLaDemande(projectId, { fields: d.fields, email: d.email, at }); } catch { /* la demande est enregistrée */ }
  return { id: requestId, enFile };
}

export async function receiveSiteRequest(req: Request, address: SiteAddress, pub: Publication): Promise<Outcome> {
  ensureSiteTables();
  if (!sameSite(req, address.hostname)) return { status: 403, body: { ok: false, error: "origin" } };
  const raw = await req.text();
  if (Buffer.byteLength(raw) > MAX_BODY) return { status: 413, body: { ok: false, error: "too_large" } };
  let data: Record<string, unknown>;
  try { data = (req.headers.get("content-type") ?? "").includes("application/json") ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw)); }
  catch { return { status: 400, body: { ok: false, error: "invalid" } }; }
  if (!data || typeof data !== "object" || (data.form_type !== undefined && data.form_type !== "contact")) return { status: 400, body: { ok: false, error: "invalid" } };
  // Champ piège rempli : réponse identique à un succès, rien n'est enregistré ni envoyé.
  if (typeof data[HONEYPOT] === "string" && (data[HONEYPOT] as string).trim()) return { status: 200, body: { ok: true } };
  const fields = contactFields(data);
  if (!fields) return { status: 413, body: { ok: false, error: "too_large" } };
  const email = fields.email ?? "";
  // Un téléphone suffit : « rappelez-moi » n'a pas besoin d'un courriel. Un courriel écrit doit rester valable.
  const joignable = email ? EMAIL.test(email) : (fields.phone ?? fields.tel ?? fields.telephone ?? "").replace(/\D/g, "").length >= 8;
  if (!joignable || !Object.entries(fields).some(([k, v]) => k !== "email" && v)) return { status: 422, body: { ok: false, error: "fields" } };
  const ip = clientIp(req) ?? "inconnue";
  const ipHash = hmac(`site-request:${ip}`).slice(0, 24);
  if (!rateTake([
    { key: `site-request:${address.project_id}:${ipHash}`, max: 5, windowMs: 10 * 60_000 },
    { key: `site-request:${address.project_id}`, max: 200, windowMs: 24 * 3600_000 },
  ])) return { status: 429, body: { ok: false, error: "rate" } };
  const page = (() => { try { return new URL(req.headers.get("referer") ?? "").pathname.slice(0, 200); } catch { return ""; } })();
  identifyProject(address.project_id);
  enregistrerLaDemande(address.project_id, { publicationId: pub.id, hostname: address.hostname, page, fields, email, ipHash });
  return { status: 200, body: { ok: true } };
}

export function siteRequests(projectId: string): SiteRequest[] {
  ensureSiteTables();
  const outbox = outboxFor(projectId);
  return all<{ id: string; publication_id: string; hostname: string; page: string; fields: string; email: string | null; created_at: number; read_at: number | null; handled_at: number | null; kind: string | null; notified: string }>(
    "SELECT id, publication_id, hostname, page, fields, email, created_at, read_at, handled_at, kind, notified FROM site_requests WHERE project_id = ? ORDER BY created_at DESC LIMIT 200", projectId)
    .map(({ notified, ...r }) => {
      const rows = outbox.filter((o) => o.request_id === r.id);
      return {
        ...r,
        fields: JSON.parse(r.fields) as Record<string, string>,
        kind: r.kind === "devis" ? "devis" : "contact",
        notification: notificationState(rows, undefined, notified),
        // Motif lisible (code seulement) d'un e-mail échoué ou en attente d'un nouvel essai.
        notification_error: rows.find((o) => o.status === "failed" || (o.status === "pending" && o.last_error))?.last_error ?? null,
      };
    });
}

/** Traitement minimal par le professionnel : « traitée » ou de nouveau « nouvelle ». */
export function markRequestHandled(projectId: string, requestId: string, handled: boolean) {
  ensureSiteTables();
  const changed = run("UPDATE site_requests SET handled_at = ?, read_at = COALESCE(read_at, ?) WHERE id = ? AND project_id = ?", handled ? now() : null, now(), requestId, projectId).changes;
  if (changed !== 1) throw new HttpError(404, L("Demande introuvable.", "Request not found."));
}

export function markRequestRead(projectId: string, requestId: string) {
  ensureSiteTables();
  const changed = run("UPDATE site_requests SET read_at = COALESCE(read_at, ?) WHERE id = ? AND project_id = ?", now(), requestId, projectId).changes;
  if (changed !== 1) throw new HttpError(404, L("Demande introuvable.", "Request not found."));
}

/** Effacement d'une demande à la demande du visiteur (droit à l'effacement) ou du professionnel : ce qu'elle avait fait naître part avec elle. */
export function deleteRequest(projectId: string, requestId: string) {
  ensureSiteTables();
  tx(() => {
    const r = one<{ fields: string; email: string | null }>("SELECT fields, email FROM site_requests WHERE id = ? AND project_id = ?", requestId, projectId);
    run("DELETE FROM site_requests WHERE id = ? AND project_id = ?", requestId, projectId);
    dropOutbox(projectId, [requestId]);
    if (one("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'messages_prets'")) run("DELETE FROM messages_prets WHERE project_id = ? AND pour = 'demande' AND cible_id = ?", projectId, requestId);
    if (r) oublierSiRienDAutre(projectId, personneDeLaDemande(JSON.parse(r.fields) as Record<string, string>, r.email));
  });
}
