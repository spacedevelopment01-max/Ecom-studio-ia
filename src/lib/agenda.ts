/**
 * L'agenda du Studio : la prise de rendez-vous de n'importe quelle entreprise de services, sans dépendre du thème.
 *
 * Trois thèmes portent leurs règles de réservation dans leur propre section (`an-salon`, `pa-cabinet`, `ts-restaurant`).
 * Pour tous les autres sites, dont ceux que SINA monte, les règles vivent ici, dans la même forme que `an-salon` : le
 * moteur du salon (créneaux, deux réservations au même moment, déplacement, annulation) sert tel quel, une seule façon
 * de faire. Le visiteur réserve sur la page du Studio `/rdv/<projet>`. Si le site a sa section de réservation, c'est elle
 * qui fait foi et l'agenda du Studio n'est pas lu.
 */
import { adresseMontree } from "./adresse-montree";
import { now, one, run, tx } from "./db";
import { HttpError } from "./auth";
import { FUSEAU_PAR_DEFAUT } from "./fuseaux";
import { L } from "./i18n-server";
import { loadProject, saveServices } from "./projects";
import { appUrl } from "./settings";
import { contactModesOf, type ServiceItem } from "./project-types";
import type { SectionInstance, ThemeSpec } from "./theme/spec";

let pret = false;
function table() {
  if (pret) return;
  run("CREATE TABLE IF NOT EXISTS agenda_studio (project_id TEXT PRIMARY KEY, section TEXT NOT NULL, version INTEGER NOT NULL, updated_at INTEGER NOT NULL)");
  pret = true;
}
/** Un projet supprimé ne prend plus aucun rendez-vous. */
export const actif = (pid: string) => !!one("SELECT 1 FROM projects WHERE id=? AND archived=0", pid);
export type Agenda = { section: SectionInstance; version: number };
export function agendaOf(pid: string): Agenda | null {
  table();
  const r = one<{ section: string; version: number }>("SELECT section, version FROM agenda_studio WHERE project_id=?", pid);
  return r ? { section: JSON.parse(r.section), version: r.version } : null;
}
/** Les règles de l'agenda présentées comme un petit thème : la lecture et l'écriture des prestations restent les mêmes. */
export const specAgenda = (a: Agenda) => ({ groups: { header: { sections: { agenda: a.section }, order: ["agenda"] } }, templates: {} }) as unknown as ThemeSpec;
export const versionAgenda = (a: Agenda) => `agenda-${a.version}`;
export function enregistrerAgenda(pid: string, section: SectionInstance, version: number): Agenda {
  table();
  const r = run("UPDATE agenda_studio SET section=?, version=version+1, updated_at=? WHERE project_id=? AND version=?", JSON.stringify(section), now(), pid, version);
  if (r.changes !== 1) throw new HttpError(409, L("L'agenda a changé ailleurs. Rechargez avant d'enregistrer.", "The schedule changed elsewhere. Reload before saving."), "version_conflict");
  return { section, version: version + 1 };
}
export const net = (x: unknown) => String(x ?? "").replace(/\s+/g, " ").trim();
type Suivi = { email?: string; address?: string; services?: ServiceItem[] };
/**
 * Ce qu'il change dans ses informations change aussi ici, là où l'agenda disait la même chose : l'e-mail où arrivent ses rendez-vous, son adresse, et le
 * nom, le prix ou la durée d'une prestation. Sans cela, la page où l'on réserve gardait l'ancien prix. Ce qu'il a réglé autrement ici ne bouge pas.
 */
export function suivreDansLAgenda(pid: string, avant: Suivi, apres: Suivi) {
  const a = agendaOf(pid);
  if (!a) return;
  const section = structuredClone(a.section), s = (section.settings ??= {}) as Record<string, unknown>;
  for (const [k, reglage] of [["email", "notify_email"], ["address", "address"]] as const)
    if (apres[k] !== undefined && net(avant[k]) !== net(apres[k]) && net(s[reglage]) === net(avant[k])) s[reglage] = net(apres[k]);
  for (const x of apres.services ?? []) {
    const v = avant.services?.find((y) => y.key && y.key === x.key), b = v && Object.values(section.blocks ?? {}).find((y) => y.type === "service" && net(y.settings?.name) === net(v.name).slice(0, 80));
    if (!v || !b) continue;
    const r = b.settings as Record<string, unknown>, ancien = prix(v.price), neuf = prix(x.price), duree = minutes(x.duration);
    r.name = net(x.name).slice(0, 80) || r.name;
    if (net(r.short) === net(v.description).slice(0, 160).trim()) r.short = net(x.description).slice(0, 160);
    if (net(v.price) !== net(x.price) && (r.price === "" ? null : r.price) === (ancien?.price ?? null) && !!r.price_from === !!ancien?.from) Object.assign(r, { price: neuf?.price ?? "", price_from: !!neuf?.from });
    // Une durée effacée là-bas reste ici : sans elle, plus personne ne pourrait réserver.
    if (duree && (r.duration === "" ? null : r.duration) === minutes(v.duration)) r.duration = duree;
  }
  // Une prestation qu'il vient d'ajouter, avec sa durée, se réserve aussi. Sans durée, l'agenda la propose (`pasReservables`) ; retirée d'ici, elle n'y revient pas.
  if (avant.services && apres.services) {
    const blocs = (section.blocks ??= {}), noms = new Set(Object.values(blocs).filter((b) => b.type === "service").map((b) => net(b.settings?.name))), vus = new Set(Object.values(blocs).map((b) => String(b.settings?.service_id ?? "")));
    for (const x of apres.services) {
      if (!x.key || !net(x.name) || !minutes(x.duration) || avant.services.some((y) => y.key === x.key || net(y.name) === net(x.name)) || noms.has(net(x.name).slice(0, 80))) continue;
      const [cle, bloc] = blocDePrestation(x, vus);
      blocs[cle] = bloc as never; (section.block_order ??= Object.keys(blocs).filter((k) => k !== cle)).push(cle);
    }
  }
  if (JSON.stringify(section) !== JSON.stringify(a.section)) enregistrerAgenda(pid, section, a.version);
}
/** Une prestation de son activité, dite comme l'agenda la garde. `vus` : les identifiants déjà pris. */
function blocDePrestation(x: ServiceItem, vus: Set<string>) {
  let id = x.name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 34) || `prestation-${vus.size + 1}`;
  while (vus.has(id)) id += `-${vus.size + 1}`;
  vus.add(id);
  const c = prix(x.price);
  return [`service-${id}`, { type: "service", settings: { service_id: id, name: x.name.trim().slice(0, 80), category: "coupe", short: (x.description ?? "").slice(0, 160), duration: minutes(x.duration) ?? "", price: c?.price ?? "", price_from: !!c?.from } }] as const;
}
/** Ce qu'il propose dans son activité et qui ne se réserve pas sur la page du Studio : l'écran des prestations offre de l'ajouter. */
export function pasReservables(pid: string): { name: string; short: string; duration: number | null; price: number | null; priceFrom: boolean }[] {
  const a = agendaOf(pid);
  if (!a) return [];
  const noms = new Set(Object.values(a.section.blocks ?? {}).filter((b) => b.type === "service").map((b) => net(b.settings?.name)));
  return loadProject(pid).services.services.filter((x) => net(x.name) && !noms.has(net(x.name).slice(0, 80))).map((x) => { const c = prix(x.price); return { name: net(x.name).slice(0, 80), short: net(x.description).slice(0, 160), duration: minutes(x.duration), price: c?.price ?? null, priceFrom: !!c?.from }; });
}
export const pageRdv = (pid: string) => `${appUrl().replace(/\/$/, "")}/rdv/${encodeURIComponent(pid)}`;

/** « 1 h 30 », « 45 min », « 2h » : les minutes ; rien d'autre n'est deviné. */
export function minutes(texte: string | undefined): number | null {
  const s = (texte ?? "").toLowerCase().trim();
  const h = /^(\d{1,2})\s*h(?:eures?)?\s*(\d{1,2})?\s*(?:min(?:utes?)?)?$/.exec(s), m = /^(\d{1,3})\s*min(?:utes?)?$/.exec(s);
  const n = h ? Number(h[1]) * 60 + Number(h[2] ?? 0) : m ? Number(m[1]) : null;
  return n && n >= 5 && n <= 600 ? n : null;
}
export const prix = (texte: string | undefined) => {
  const m = /^\s*(d[eè]s|à partir de)?\s*(\d[\d\s\u00a0\u202f]*)(?:[.,](\d{1,2}))?\s*€\s*(?:ttc)?\s*$/i.exec(texte ?? "");
  return m ? { price: Number(`${m[2].replace(/\D/g, "")}.${m[3] ?? "0"}`), from: !!m[1] } : null;
};
/**
 * Ouvre l'agenda à partir de ce que le client a déjà donné : ses prestations (durée et prix seulement s'ils sont écrits),
 * son adresse, son e-mail. Les horaires ne sont pas inventés : ils restent à remplir, et rien ne s'ouvre au public avant.
 */
export function creerAgenda(pid: string): Agenda {
  table();
  return tx(() => {
    const deja = agendaOf(pid);
    if (deja) return deja;
    const p = loadProject(pid);
    if (p.business !== "services") throw new HttpError(409, L("La prise de rendez-vous sert aux entreprises de services.", "Bookings are for service businesses."));
    const s = p.services, vus = new Set<string>(), chezLui = (p.settings as { company?: { address?: string; addressDiscreet?: boolean } }).company ?? {};
    const blocs = s.services.filter((x) => x.name.trim()).slice(0, 60).map((x) => blocDePrestation(x, vus));
    const nom = (p.brand?.name || p.name || L("Mon entreprise", "My business")).slice(0, 60);
    const membre = ["member-equipe", { type: "member", settings: { member_id: "equipe", name: nom, initial: nom.charAt(0).toUpperCase(), title: "", skills: "", days: "" } }] as const;
    const tous = [...blocs, membre];
    const section = {
      type: "an-salon",
      // Une adresse qu'il ne veut que dans ses mentions légales ne va pas sur la page où l'on réserve. L'heure est celle de son entreprise.
      settings: { booking_mode: "demo", timezone: p.settings.timezone || FUSEAU_PAR_DEFAUT, address: (s.address.trim() && adresseMontree(chezLui, s.address).adresse) || "", notify_email: s.email, slot_step: 30, horizon_days: 90, lead_minutes: 120, cancel_hours: 24, closures: "" },
      blocks: Object.fromEntries(tous), block_order: tous.map(([k]) => k),
    } as unknown as SectionInstance;
    run("INSERT INTO agenda_studio (project_id, section, version, updated_at) VALUES (?,?,1,?)", pid, JSON.stringify(section), now());
    return { section, version: 1 };
  });
}
/** À la mise en service, le lien de réservation devient celui de l'activité (jamais à la place d'un lien déjà donné). */
export function relierAuProjet(pid: string, ouvert: boolean) {
  const s = loadProject(pid).services, url = pageRdv(pid), modes = contactModesOf(s);
  if (ouvert && (!s.bookingUrl || !modes.includes("booking")))
    saveServices(pid, { ...s, bookingUrl: s.bookingUrl || url, contactModes: modes.includes("booking") ? modes : [...modes, "booking"] });
  if (!ouvert && s.bookingUrl === url) saveServices(pid, { ...s, bookingUrl: "" });
}

/** Le lien « Prendre rendez-vous », posé dans le pied de chaque page du site quand l'agenda est ouvert. */
export function lienRdv(pid: string): string | null {
  try { return agendaOf(pid)?.section.settings?.booking_mode === "live" ? pageRdv(pid) : null; } catch { return null; }
}
export function avecRendezVous(html: string, url: string | null, lang: "fr" | "en" = "fr"): string {
  if (!url || html.includes("data-tn-rdv-studio")) return html;
  const a = `<p data-tn-rdv-studio style="text-align:center;margin:24px 16px 84px"><a href="${url.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}" target="_blank" rel="noopener" style="display:inline-block;padding:14px 26px;border:1px solid currentColor;border-radius:999px;color:inherit;text-decoration:none">${lang === "en" ? "Book an appointment" : "Prendre rendez-vous"}</a></p>`;
  return html.replace(/<\/footer>/g, `${a}</footer>`);
}
/**
 * Les boutons « Prendre rendez-vous » du site mènent droit à l'agenda ouvert, au lieu de la page de demande. Un lien vers
 * une autre adresse, choisi par le client, reste le sien ; le menu garde la page « Rendez-vous » du site.
 */
export function boutonsVersAgenda(html: string, url: string | null): string {
  if (!url) return html;
  const adresse = url.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return html.replace(/<a\b([^>]*\bclass="[^"]*\btn-bt\b[^"]*"[^>]*)>([\s\S]*?)<\/a>/g, (tout, attrs: string, dedans: string) => {
    const dit = dedans.replace(/<[^>]+>/g, " ");
    if (!/rendez-vous|cr[ée]neau|r[ée]server|\bbook\b|appointment/i.test(dit) || /annuler|d[ée]placer|g[ée]rer|cancel|manage/i.test(dit)) return tout;
    if (/\bhref="(?:https?:|tel:|mailto:|sms:)/i.test(attrs)) return tout;
    const garde = attrs.replace(/\s(?:href|onclick|data-go|target|rel)="[^"]*"/g, "");
    return `<a${garde} href="${adresse}" target="_blank" rel="noopener" data-tn-agenda>${dedans}</a>`;
  });
}
