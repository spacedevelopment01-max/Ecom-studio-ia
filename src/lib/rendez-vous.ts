/**
 * Rubrique « Rendez-vous » du studio (mission #190, point 7) : un seul endroit pour le professionnel, quel que soit le
 * thème qui prend les réservations — ATELIER NUANCE (salon : prestations, durées, intervenants), PARENTHÈSE (cabinet :
 * séances, ateliers à places, cabinet ou visio), TABLE SAISON (restaurant : services, couverts).
 *
 * Source unique : les règles (prestations, durées, horaires, fermetures, intervenants, capacité) restent celles de la
 * section de réglages du thème (`an-salon`, `pa-cabinet`, `ts-restaurant`), lue de la même façon par le site et par le
 * serveur ; la rubrique les affiche et ouvre leur éditeur. Les réservations sont celles du service réel du studio
 * (tables par projet, transaction exclusive contre les doubles réservations). Le professionnel peut les voir, en
 * ajouter (prise par téléphone), les déplacer et les annuler.
 *
 * Après export du site (Shopify, WordPress, PrestaShop), les boutons du thème appellent le même service à l'adresse
 * publique du studio (`/api/public/<salon|cabinet|restaurant>/<projet>`, CORS ouvert, jetons dans le fragment) : la
 * rubrique voit donc aussi les réservations prises sur le site exporté. Condition : le studio a une adresse publique
 * HTTPS (APP_URL) ; sans elle, le service réel ne peut pas être activé et la rubrique le dit.
 */
import { appUrl } from "./settings";
import { isPublicAppUrl } from "./public-url";
import { currentTheme, saveThemeVersion } from "./projects";
import { applyOps } from "./theme/ops";
import type { ThemeOp } from "./theme/ops";
import type { SectionInstance, ThemeSpec } from "./theme/spec";
import * as salon from "./salon/booking";
import * as cabinet from "./cabinet/booking";
import * as restaurant from "./restaurant/booking";
import { agendaOf, creerAgenda, enregistrerAgenda, pageRdv, relierAuProjet, specAgenda, versionAgenda } from "./agenda";
import { rappelsDe } from "./rappels-rdv";
import { mailConfigured } from "./mail";
import { L } from "./i18n-server";
import { HttpError } from "./auth";
import { formatInTimeZone } from "date-fns-tz";
import { fermetures } from "./contenus/horaires-dits";
import { all, json, one } from "./db";
import { joursFeries, type JourFerie } from "./jours-feries";
import { loadProject, remember } from "./projects";
import { journeyOfProject } from "./syna-agent/construction";
import { paysDuProjet, paysNomme } from "./syna-agent/pays-du-projet";
import { ficheDe, noter } from "./suivi/carnet";
import { lesPassages } from "./suivi/passages";

export type RdvKind = "salon" | "cabinet" | "restaurant";
const SECTION_TYPE: Record<RdvKind, string> = { salon: "an-salon", cabinet: "pa-cabinet", restaurant: "ts-restaurant" };

/** Section de réglages de la prise de rendez-vous du thème installé : son gabarit, son identifiant, son type. */
export function rdvSection(spec: Pick<ThemeSpec, "templates" | "groups">): { kind: RdvKind; template: string; id: string; section: SectionInstance } | null {
  const containers: [string, { sections: Record<string, SectionInstance> } | undefined][] = [["group:header", spec.groups?.header], ...Object.entries(spec.templates ?? {})];
  for (const [template, c] of containers) for (const [id, s] of Object.entries(c?.sections ?? {})) {
    if (s.disabled) continue;
    const kind = (Object.keys(SECTION_TYPE) as RdvKind[]).find((k) => SECTION_TYPE[k] === s.type);
    if (kind) return { kind, template, id, section: s };
  }
  return null;
}

/** D'où viennent les règles : la section du thème quand il en a une, sinon l'agenda tenu par le Studio. */
export function rdvSource(projectId: string) {
  const cur = currentTheme(projectId), sec = cur ? rdvSection(cur.spec) : null;
  if (cur && sec) return { ...sec, origine: "site" as const, spec: cur.spec as ThemeSpec, versionId: cur.version.id, agenda: null };
  const a = agendaOf(projectId);
  if (!a) return null;
  const spec = specAgenda(a);
  return { ...rdvSection(spec)!, origine: "studio" as const, spec, versionId: versionAgenda(a), agenda: a };
}
/** Ouvre l'agenda du Studio pour un projet de services dont le site n'a pas de réservation. */
export function ouvrirAgenda(projectId: string) {
  if (!rdvSource(projectId)) creerAgenda(projectId);
  return { versionId: rdvSource(projectId)!.versionId };
}

/** Réservation présentée de la même façon pour les trois services. */
export type RdvBooking = {
  number: string; status: "confirmed" | "canceled"; date: string; start: string; end: string | null;
  service: string; staff: string | null; party: number | null; modality: string | null;
  client: { name: string; email: string; phone: string | null }; note: string | null; createdAt: number; updatedAt: number;
};
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export function listBookings(projectId: string, kind: RdvKind, from: string, to: string): RdvBooking[] {
  if (kind === "salon") {
    const staff = new Map(salon.salonOf(projectId).config.staff.map((s) => [s.id, s.name]));
    return salon.listAppointments(projectId, from, to).map((a) => ({ number: a.number, status: a.status, date: a.date, start: hhmm(a.start_min), end: hhmm(a.end_min), service: a.service_name, staff: staff.get(a.staff) ?? a.staff, party: null, modality: null, client: { name: `${a.first_name} ${a.last_name}`.trim(), email: a.email, phone: a.phone || null }, note: a.note, createdAt: a.created_at, updatedAt: a.updated_at }));
  }
  if (kind === "cabinet") return cabinet.listAppointments(projectId, from, to).map((a) => ({ number: a.number, status: a.status, date: a.date, start: hhmm(a.start_min), end: hhmm(a.end_min), service: a.service_name, staff: null, party: null, modality: a.modality || null, client: { name: `${a.first_name} ${a.last_name}`.trim(), email: a.email, phone: a.phone || null }, note: a.note, createdAt: a.created_at, updatedAt: a.updated_at }));
  return restaurant.listReservations(projectId, from, to).map((r) => ({ number: r.number, status: r.status, date: r.date, start: r.time, end: null, service: "", staff: null, party: r.party, modality: null, client: { name: `${r.first_name} ${r.last_name}`.trim(), email: r.email, phone: r.phone }, note: r.note, createdAt: r.created_at, updatedAt: r.updated_at }));
}

const TABLES: Record<RdvKind, string> = { salon: "salon_appointments", cabinet: "cabinet_appointments", restaurant: "restaurant_reservations" };
/**
 * Les réservations PRISES entre deux instants (le moment où quelqu'un réserve, pas le jour du rendez-vous), sur le site ou au
 * téléphone, sans celles qui ont été annulées ; et la toute première, pour savoir depuis quand elles se comptent.
 */
export function reservationsPrises(projectId: string, kind: RdvKind, a: number, b: number): { quand: number[]; premiere: number | null } {
  if (!one("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", TABLES[kind])) return { quand: [], premiere: null };
  return {
    quand: all<{ t: number }>(`SELECT created_at t FROM ${TABLES[kind]} WHERE project_id=? AND status='confirmed' AND created_at>=? AND created_at<? ORDER BY created_at`, projectId, a, b).map((r) => r.t),
    premiere: one<{ t: number | null }>(`SELECT MIN(created_at) t FROM ${TABLES[kind]} WHERE project_id=?`, projectId)?.t ?? null,
  };
}

/** Règles en vigueur (lues dans la section du thème, comme le site) : ce que la rubrique affiche. */
export function rdvRules(projectId: string, kind: RdvKind) {
  if (kind === "salon") {
    const c = salon.salonOf(projectId).config;
    return { timezone: c.timezone, hours: c.hours, closures: c.closures, step: c.step, horizonDays: c.horizonDays, leadMinutes: c.leadMinutes, cancelHours: c.cancelHours, services: c.services.map((s) => ({ id: s.id, name: s.name, duration: s.duration, price: s.price })), staff: c.staff.map((s) => ({ id: s.id, name: s.name, days: s.days, skills: s.skills })), capacity: null as number | null, workshops: [] as { id: string; title: string; date: string; time: string; capacity: number | null }[] };
  }
  if (kind === "cabinet") {
    const c = cabinet.cabinetOf(projectId).config;
    return { timezone: c.timezone, hours: c.hours, closures: c.closures, step: c.step, horizonDays: c.horizonDays, leadMinutes: c.leadMinutes, cancelHours: c.cancelHours, services: c.seances.map((s) => ({ id: s.id, name: s.name, duration: s.duration, price: s.price })), staff: [] as { id: string; name: string; days: number[] | null; skills: string[] }[], capacity: null as number | null, workshops: c.ateliers.map((a) => ({ id: a.id, title: a.title, date: a.date, time: a.time, capacity: a.capacity })) };
  }
  const c = restaurant.restaurantOf(projectId).config;
  return { timezone: c.timezone, hours: Object.fromEntries(c.openDays.map((d) => [d, []])), closures: c.closures, step: null, horizonDays: c.horizonDays, leadMinutes: c.leadMinutes, cancelHours: null, services: c.services.map((s) => ({ id: s.id, name: s.label, duration: null, price: null, slots: s.slots })), staff: [] as { id: string; name: string; days: number[] | null; skills: string[] }[], capacity: c.capacity, workshops: [] as { id: string; title: string; date: string; time: string; capacity: number | null }[] };
}

/** Les jours fériés où il a dit qu'il travaille : on ne le lui redemande pas. */
const CLE_JOURS_TRAVAILLES = "rdv.jours_travailles";
export const joursTravailles = (projectId: string): string[] => json<string[]>(one<{ value: string }>("SELECT value FROM memory WHERE project_id=? AND kind='artifact' AND key=? LIMIT 1", projectId, CLE_JOURS_TRAVAILLES)?.value ?? "[]", []);
export function noterJoursTravailles(projectId: string, jours: readonly string[]): string[] {
  const tous = [...new Set([...joursTravailles(projectId), ...jours.filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x))])].sort().slice(-40);
  remember(projectId, { kind: "artifact", key: CLE_JOURS_TRAVAILLES, value: JSON.stringify(tous), source: "local", origin: "system" });
  return tous;
}
/**
 * Le prochain jour férié où l'on peut encore réserver chez lui, tant qu'il n'a pas dit s'il travaille : l'écran, le tableau de bord et SINA le lui
 * demandent. Trois semaines avant, pas plus. Un projet hors de France : ses jours fériés ne sont pas ceux-là, on ne dit rien.
 */
export function ferieADecider(projectId: string, at = Date.now(), jours = 21): (JourFerie & { reserves: number }) | null {
  const src = rdvSource(projectId);
  if (!src || src.section.settings?.booking_mode !== "live") return null;
  const s = loadProject(projectId).services, j = journeyOfProject(projectId);
  if ((paysNomme(`${s.address} ${s.area}`) ?? (j ? paysDuProjet(j) : "FR")) !== "FR") return null;
  const r = rdvRules(projectId, src.kind), fuseau = r.timezone || "Europe/Paris", jour = (t: number) => formatInTimeZone(t, fuseau, "yyyy-MM-dd");
  const auj = jour(at), fin = jour(at + jours * 86_400_000), an = Number(auj.slice(0, 4)), clos = fermetures(r.closures), travailles = joursTravailles(projectId);
  const horaires = r.hours as Record<number, unknown[] | undefined>;
  const ouvert = (ymd: string) => { const h = horaires[new Date(`${ymd}T00:00:00Z`).getUTCDay()]; return src.kind === "restaurant" ? h !== undefined : !!h?.length; };
  const f = [...joursFeries(an), ...joursFeries(an + 1)].find((x) => x.ymd > auj && x.ymd <= fin && ouvert(x.ymd) && !clos.some((c) => x.ymd >= c.du && x.ymd <= c.au) && !travailles.includes(x.ymd));
  return f ? { ...f, reserves: listBookings(projectId, src.kind, f.ymd, f.ymd).filter((b) => b.status === "confirmed").length } : null;
}

/** Adresse du service réel que les boutons du thème appellent (studio public HTTPS), ou null si le studio n'en a pas. */
export const serviceUrlFor = (projectId: string, kind: RdvKind) => (isPublicAppUrl() ? `${appUrl()}/api/public/${kind}/${projectId}` : null);

export function rdvOverview(projectId: string, from: string, to: string) {
  const sec = rdvSource(projectId);
  if (!sec) return { kind: null, reason: "no_booking_theme" as const };
  const studio = sec.origine === "studio";
  const s = sec.section.settings ?? {};
  const mode = s.booking_mode === "live" ? ("live" as const) : ("demo" as const);
  const expected = serviceUrlFor(projectId, sec.kind);
  return {
    kind: sec.kind,
    origine: sec.origine,
    page: studio ? pageRdv(projectId) : null,
    courriel: mailConfigured(),
    rappels: rappelsDe(projectId),
    section: { template: sec.template, id: sec.id, type: sec.section.type },
    mode,
    serviceUrl: String(s.service_url ?? ""),
    expectedServiceUrl: expected,
    linked: studio ? mode === "live" : mode === "live" && !!expected && String(s.service_url ?? "") === expected,
    publicStudio: isPublicAppUrl(),
    notifyEmail: String(s.notify_email ?? ""),
    rules: rdvRules(projectId, sec.kind),
    bookings: listBookings(projectId, sec.kind, from, to),
    ferie: ferieADecider(projectId),
  };
}

/**
 * Relie les boutons du thème au service réel du studio (ou les remet en démonstration). Une seule écriture, dans la
 * section de réglages du thème (source unique), enregistrée comme une version restaurable.
 */
export function setRdvLive(projectId: string, live: boolean): { versionId: string } {
  const src = rdvSource(projectId);
  if (src?.agenda) {
    // Rien ne s'ouvre au public sans créneau possible : prestation avec sa durée, horaires, adresse.
    const r = rdvRules(projectId, "salon");
    const manque = [
      !r.services.some((s) => s.duration) && L("une prestation avec sa durée", "a service with its length"),
      !Object.values(r.hours).some((h) => Array.isArray(h) && h.length) && L("vos horaires", "your hours"),
      !r.staff.length && L("au moins une personne", "at least one person"),
    ].filter(Boolean);
    if (live && manque.length) throw new HttpError(409, L(`Avant d'ouvrir les réservations, il manque : ${manque.join(", ")}.`, `Before opening bookings, add: ${manque.join(", ")}.`), "agenda_incomplet");
    const section = structuredClone(src.agenda.section);
    (section.settings ??= {}).booking_mode = live ? "live" : "demo";
    const a = enregistrerAgenda(projectId, section, src.agenda.version);
    relierAuProjet(projectId, live);
    return { versionId: versionAgenda(a) };
  }
  const cur = currentTheme(projectId);
  const sec = cur ? rdvSection(cur.spec) : null;
  if (!cur || !sec) throw new HttpError(404, L("Ce thème ne prend pas de rendez-vous.", "This theme doesn't take bookings."));
  const url = serviceUrlFor(projectId, sec.kind);
  if (live && !url) throw new HttpError(409, L("Le Studio n'a pas encore d'adresse publique : votre site ne pourrait pas envoyer les réservations. Réglez-la dans l'administration.", "The Studio doesn't have a public address yet: your site couldn't send bookings. Set it in the administration."), "no_public_url");
  const ops: ThemeOp[] = [
    { op: "set_setting", template: sec.template, section: sec.id, key: "booking_mode", value: live ? "live" : "demo" },
    ...(live ? [{ op: "set_setting", template: sec.template, section: sec.id, key: "service_url", value: url } as ThemeOp] : []),
  ];
  const r = applyOps(cur.spec, ops, { targeted: new Set([`${sec.template}:${sec.id}`]) });
  if (!r.applied.length && r.rejected.length) throw new HttpError(400, r.rejected.map((x) => x.reason).join(" ; "));
  const v = saveThemeVersion(projectId, r.spec, live ? L("Rendez-vous : service réel activé", "Bookings: live service enabled") : L("Rendez-vous : retour en démonstration", "Bookings: back to demonstration"), "user");
  return { versionId: v.id };
}

/** Déplacement par le professionnel (même contrôle de créneau, sans le délai imposé aux clients). */
export function proMove(projectId: string, kind: RdvKind, number: string, change: { date: string; time: string; staff?: string; party?: number }) {
  if (kind === "salon") return salon.proMoveAppointment(projectId, number, change);
  if (kind === "cabinet") return cabinet.proMoveAppointment(projectId, number, change);
  return restaurant.proModifyReservation(projectId, number, change);
}

export function proCancel(projectId: string, kind: RdvKind, number: string) {
  if (kind === "salon") return salon.proCancelAppointment(projectId, number);
  if (kind === "cabinet") return cabinet.proCancelAppointment(projectId, number);
  return restaurant.proCancelReservation(projectId, number);
}

/** Réservation saisie par le professionnel (client au téléphone) : mêmes règles et même protection que le site. */
export type ProCreate = { service?: string; staff?: string; modality?: string; date: string; time: string; party?: number; firstName: string; lastName: string; email: string; phone?: string; note?: string };
export function proCreate(projectId: string, kind: RdvKind, b: ProCreate) {
  const numero = prendre(projectId, kind, b);
  // La personne est rangée dans son carnet, comme celle qui réserve d'elle-même ; un souci ici ne défait pas le rendez-vous.
  if (b.email || b.phone) try { noter(projectId, { nom: `${b.firstName} ${b.lastName}`.trim(), email: b.email, telephone: b.phone, origine: "reservation" }); } catch { /* le rendez-vous est pris */ }
  return numero;
}
/** La fiche de la personne, dans son carnet : celle où elle s'est rangée en réservant, ou une nouvelle s'il l'avait effacée et la redemande. */
export function ficheDuRendezVous(projectId: string, kind: RdvKind, number: string): string {
  const p = lesPassages(projectId).find((x) => x.chez === kind && x.numero === number.toUpperCase());
  if (!p) throw new HttpError(404, L("Réservation introuvable.", "Booking not found."));
  if (!p.email && !p.telephone) throw new HttpError(409, L("Ce rendez-vous n'a ni e-mail ni téléphone : il n'y a pas de fiche à ouvrir.", "This appointment has no email or phone: there is no contact to open."));
  return (ficheDe(projectId, p) ?? noter(projectId, { nom: p.nom, email: p.email, telephone: p.telephone, origine: p.etat === "annule" ? "ajout" : "reservation", at: p.pris })).id;
}
function prendre(projectId: string, kind: RdvKind, b: ProCreate) {
  if (kind === "salon") return salon.createAppointment(projectId, { service: b.service ?? "", staff: b.staff, date: b.date, time: b.time, firstName: b.firstName, lastName: b.lastName, email: b.email, phone: b.phone ?? "", note: b.note, terms: true, pro: true }).appointment.number;
  // Une séance donnée seulement en visio se prend en visio : « au cabinet » la refusait toujours.
  const modes = kind === "cabinet" ? cabinet.cabinetOf(projectId).config.seances.find((s) => s.id === b.service)?.modes ?? [] : [];
  if (kind === "cabinet") return cabinet.createAppointment(projectId, { kind: "seance", service: b.service ?? "", modality: b.modality ?? (modes.length && !modes.includes("cabinet") ? modes[0] : "cabinet"), date: b.date, time: b.time, firstName: b.firstName, lastName: b.lastName, email: b.email, phone: b.phone ?? "", note: b.note, terms: true } as never).appointment.number;
  return restaurant.createReservation(projectId, { party: b.party ?? 2, date: b.date, time: b.time, firstName: b.firstName, lastName: b.lastName, email: b.email, phone: b.phone, note: b.note, terms: true }).reservation.number;
}
