/**
 * Prestations, horaires et intervenants d'un site avec réservation native (#239, phase 2) : salon (ATELIER NUANCE),
 * cabinet (PARENTHÈSE), restaurant (TABLE SAISON, créneaux et capacité).
 *
 * Source unique : la section de réglages que lisent les moteurs de réservation (`an-salon`, `pa-cabinet`,
 * `ts-restaurant`, rendez-vous.ts). Ce module l'édite avec un formulaire dédié au lieu du panneau générique, et chaque
 * enregistrement crée une version du site (restaurable). Aucune seconde table : rien ne peut diverger.
 *
 * - Les textes « Prix / Durée affichés » écrits pour un affichage sans script (accueil, prestations, en-tête) sont
 *   remis d'accord avec la source à l'enregistrement, seulement s'ils sont remplis (un champ vide est rempli par le site).
 * - Une prestation qui a des rendez-vous à venir ne peut pas être supprimée (le déplacement deviendrait impossible) ;
 *   un rendez-vous confirmé garde le nom, le prix et la durée enregistrés à la réservation.
 */
import { z } from "zod";
import { HttpError } from "../auth";
import { all, now, one, run } from "../db";
import { L } from "../i18n-server";
import { currentTheme, loadProject, previewThemeVersionSpec, saveServices, saveThemeVersion } from "../projects";
import { enregistrerAgenda, minutes, net, prix, versionAgenda } from "../agenda";
import { rdvSection, rdvSource, type RdvKind } from "../rendez-vous";
import type { SectionInstance, ThemeSpec } from "../theme/spec";

export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const HOURS = /^\s*$|^\s*\d{2}:\d{2}\s*-\s*\d{2}:\d{2}(\s*,\s*\d{2}:\d{2}\s*-\s*\d{2}:\d{2})*\s*$/;
const SLOTS = /^\s*$|^\s*\d{2}:\d{2}(\s*,\s*\d{2}:\d{2})*\s*$/;
const CLOSURES = /^\s*$|^\s*\d{4}-\d{2}-\d{2}(\.\.\d{4}-\d{2}-\d{2})?(\s*,\s*\d{4}-\d{2}-\d{2}(\.\.\d{4}-\d{2}-\d{2})?)*\s*$/;
const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "prestation";
/** Existing IDs are opaque. A new name must never overwrite an acquired identity or exceed the input contract. */
function newNativeId(name:string,used:Set<string>,reserved:{has:(id:string)=>boolean}){
  const base=slug(name);let candidate=base,n=1;
  while(used.has(candidate)||reserved.has(candidate)){const suffix=`-${++n}`;candidate=base.slice(0,40-suffix.length)+suffix;}
  return candidate;
}
function uniqueProvidedIds(rows:{id?:string}[],ctx:z.RefinementCtx){
  const seen=new Set<string>();rows.forEach((row,index)=>{if(!row.id)return;if(seen.has(row.id))ctx.addIssue({code:'custom',path:[index,'id'],message:'Identifiant natif dupliqué : rechargez avant d’enregistrer.'});seen.add(row.id);});
}
const toMin = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));

const hoursSchema = z.string().max(120).regex(HOURS, "horaires : « 09:00-12:00, 14:00-18:00 » ou vide (fermé)").refine((v) => !v.trim() || !HOURS.test(v) || v.split(",").every((r) => { const [a, b] = r.split("-").map((x) => x.trim()); return toMin(a) < toMin(b) && toMin(b) <= 24 * 60; }), "horaires : l'heure de fin doit suivre l'heure de début");
const serviceSchema = z.object({
  id: z.string().max(40).optional(),
  name: z.string().trim().min(1, "nom de la prestation").max(80),
  category: z.enum(["coupe", "couleur", "coiffage", "soin"]).optional(),
  short: z.string().max(160).default(""),
  duration: z.number().int().min(5, "durée : 5 minutes au moins").max(600),
  price: z.number().min(0).max(100000).nullable(),
  priceFrom: z.boolean().default(false),
  modes: z.enum(["cabinet", "visio", "cabinet,visio"]).optional(),
});
const staffSchema = z.object({
  id: z.string().max(40).optional(),
  name: z.string().trim().min(1, "prénom de l'intervenant").max(60),
  title: z.string().max(80).default(""),
  skills: z.array(z.string().max(40)).max(40).default([]),
  days: z.array(z.number().int().min(0).max(6)).max(7).default([]),
});
const servicePatchSchema = z.object({
  id: z.string().min(1).max(40),
  price: z.number().min(0).max(100000).nullable().optional(),
  duration: z.number().int().min(5).max(600).optional(),
}).strict().refine((v) => v.price !== undefined || v.duration !== undefined, "Précisez le prix ou la durée.");
export const prestationsInput = z.object({
  servicePatch: servicePatchSchema.optional(),
  services: z.array(serviceSchema).max(60).superRefine(uniqueProvidedIds).optional(),
  staff: z.array(staffSchema).max(20).superRefine(uniqueProvidedIds).optional(),
  hours: z.object(Object.fromEntries(DAYS.map((d) => [d, hoursSchema])) as Record<(typeof DAYS)[number], typeof hoursSchema>).partial().optional(),
  address: z.string().trim().max(300).optional(),
  closures: z.string().max(2000).regex(CLOSURES, "fermetures : dates AAAA-MM-JJ ou périodes AAAA-MM-JJ..AAAA-MM-JJ").optional(),
  restaurant: z.object({
    openDays: z.array(z.number().int().min(0).max(6)).max(7),
    lunchSlots: z.string().max(200).regex(SLOTS, "créneaux : « 12:00, 12:30 »"),
    dinnerSlots: z.string().max(200).regex(SLOTS, "créneaux : « 19:00, 19:30 »"),
    capacity: z.number().int().min(1).max(500),
    minParty: z.number().int().min(1).max(50),
    maxParty: z.number().int().min(1).max(50),
    /** Faux : il a lu les valeurs proposées, et ce sont les siennes. */
    defaults: z.boolean().optional(),
  }).optional(),
}).refine((v) => !v.servicePatch || !v.services, "Ne mélangez pas remplacement et retouche ciblée des prestations.");
export type PrestationsInput = z.infer<typeof prestationsInput>;

/** Rendez-vous confirmés à venir, par prestation (salon : `salon_appointments.service`, cabinet : séance). */
function futureBookings(projectId: string, kind: RdvKind): Record<string, number> {
  const today = new Date().toISOString().slice(0, 10);
  const table = kind === "salon" ? "salon_appointments" : kind === "cabinet" ? "cabinet_appointments" : null;
  if (!table) return {};
  try {
    return Object.fromEntries(all<{ service: string; n: number }>(`SELECT service, COUNT(*) n FROM ${table} WHERE project_id = ? AND status = 'confirmed' AND date >= ? GROUP BY service`, projectId, today).map((r) => [r.service, r.n]));
  } catch { return {}; }
}

const num = (v: unknown) => (v === "" || v == null || Number.isNaN(Number(v)) ? null : Number(v));
const blocksOf = (s: SectionInstance) => (s.block_order ?? Object.keys(s.blocks ?? {})).map((k) => ({ key: k, block: s.blocks![k] })).filter((x) => x.block);

/** Lecture pour l'éditeur : ce que lit réellement le moteur de réservation. */
export function readPrestations(projectId: string) {
  const sec = rdvSource(projectId);
  if (!sec) return null;
  const st = (sec.section.settings ?? {}) as Record<string, unknown>;
  const booked = futureBookings(projectId, sec.kind);
  const blocks = blocksOf(sec.section);
  const services = sec.kind === "salon"
    ? blocks.filter((b) => b.block.type === "service").map(({ block: b }) => { const v = b.settings ?? {}; return { id: String(v.service_id ?? ""), name: String(v.name ?? ""), category: String(v.category ?? "coupe"), short: String(v.short ?? ""), duration: num(v.duration), price: num(v.price), priceFrom: !!v.price_from, upcoming: booked[String(v.service_id ?? "")] ?? 0 }; })
    : sec.kind === "cabinet"
      ? blocks.filter((b) => b.block.type === "seance").map(({ block: b }) => { const v = b.settings ?? {}; return { id: String(v.seance_id ?? ""), name: String(v.name ?? ""), short: String(v.short ?? ""), duration: num(v.duration), price: num(v.price), priceFrom: false, modes: String(v.modes ?? "cabinet"), upcoming: booked[String(v.seance_id ?? "")] ?? 0 }; })
      : [];
  const staff = sec.kind === "salon" ? blocks.filter((b) => b.block.type === "member").map(({ block: b }) => { const v = b.settings ?? {}; return { id: String(v.member_id ?? ""), name: String(v.name ?? ""), title: String(v.title ?? ""), skills: String(v.skills ?? "").split(",").map((x) => x.trim()).filter(Boolean), days: String(v.days ?? "").split(",").map((x) => x.trim()).filter(Boolean).map(Number) }; }) : [];
  const hours = Object.fromEntries(DAYS.map((d) => [d, String(st[`hours_${d}`] ?? "")]));
  const restaurant = sec.kind === "restaurant" ? {
    openDays: String(st.open_days ?? "").split(",").map((x) => x.trim()).filter(Boolean).map(Number),
    lunchSlots: String(st.lunch_slots ?? ""), dinnerSlots: String(st.dinner_slots ?? ""),
    capacity: num(st.capacity) ?? 24, minParty: num(st.min_party) ?? 1, maxParty: num(st.max_party) ?? 8,
    // Valeurs proposées par le studio, jamais modifiées ni confirmées : le restaurateur doit les vérifier.
    defaults: !one("SELECT 1 FROM projects WHERE id=? AND creneaux_confirmes IS NOT NULL", projectId) && String(st.lunch_slots ?? "") === "12:00, 12:30, 13:00" && String(st.dinner_slots ?? "").startsWith("19:00, 19:30, 20:00") && Number(st.capacity) === 24,
  } : null;
  return { kind: sec.kind, live: st.booking_mode === "live", versionId: sec.versionId, origine: sec.origine, address: String(st.address ?? ""), services, staff, hours, closures: String(st.closures ?? ""), restaurant, open: sec.kind === "restaurant" ? !!restaurant!.openDays.length : Object.values(hours).some((h) => h.trim()) };
}

/** Prix et durée affichés sans script, au format de la composition (« 45 € », « À partir de 45 € », « 1 h 30 »). */
export const shownPrice = (price: number, from: boolean) => { const n = Math.round(price * 100) / 100; const v = n % 1 ? n.toFixed(2).replace(".", ",") : String(n); return from ? `À partir de ${v} €` : `${v} €`; };
export const shownDuration = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`);

/** Textes affichés des autres sections, remis d'accord avec la source quand ils sont remplis. */
function syncShown(spec: ThemeSpec, kind: RdvKind, byId: Map<string, { name: string; oldName: string; duration: number | null; price: number | null; priceFrom: boolean }>, fields = { price: true, duration: true }) {
  const idKey = kind === "salon" ? "service_id" : "seance_id";
  const nameKeys = ["name", "title"];
  const fix = (v: Record<string, unknown>) => {
    const ref = String(v[idKey] ?? v.ref_id ?? "");
    const s = byId.get(ref);
    if (!s) return;
    if (fields.price && typeof v.price === "string" && v.price.trim() && s.price != null) v.price = shownPrice(s.price, s.priceFrom);
    if (fields.duration && typeof v.duration === "string" && v.duration.trim() && s.duration != null) v.duration = shownDuration(s.duration);
    for (const k of nameKeys) if (typeof v[k] === "string" && v[k] === s.oldName && s.oldName !== s.name) v[k] = s.name;
  };
  const containers = [spec.groups?.header, spec.groups?.footer, ...Object.values(spec.templates ?? {})];
  for (const c of containers) for (const sec of Object.values(c?.sections ?? {})) {
    if (/^(an-salon|pa-cabinet|ts-restaurant)$/.test(sec.type)) continue;
    fix((sec.settings ?? {}) as Record<string, unknown>);
    for (const b of Object.values(sec.blocks ?? {})) fix((b.settings ?? {}) as Record<string, unknown>);
  }
}

/**
 * Construit l’aperçu depuis la source native actuelle, sans enregistrer de version, de profil ou de réservation.
 * Les appelants doivent contrôler les droits ; sourceVersionId sert à revalider leur accord avant enregistrement.
 */
function buildPrestations(projectId: string, raw: unknown) {
  const input = prestationsInput.parse(raw);
  const source = rdvSource(projectId);
  const cur = source?.agenda ? { spec: source.spec, version: { id: source.versionId } } : currentTheme(projectId);
  if (!cur) throw new HttpError(409, L("Créez d'abord le site dans l'onglet Site.", "Create the site in the Site tab first."));
  const spec = structuredClone(cur.spec) as ThemeSpec;
  const sec = rdvSection(spec);
  if (!sec) throw new HttpError(409, L("Ce site n'a pas de réservation intégrée (salon, cabinet ou restaurant).", "This site has no built-in booking (salon, practice or restaurant)."));
  const section = sec.section;
  const st = (section.settings ??= {}) as Record<string, unknown>;
  const warnings: string[] = [];
  const before = readPrestations(projectId)!;

  if (input.services && sec.kind !== "restaurant") {
    const kept = new Set(input.services.map((s) => s.id).filter(Boolean));
    const removed = before.services.filter((s) => !kept.has(s.id) && s.upcoming > 0);
    if (removed.length) throw new HttpError(409, L(`Impossible de supprimer ${removed.map((s) => `« ${s.name} » (${s.upcoming} rendez-vous à venir)`).join(", ")} : ses rendez-vous ne pourraient plus être déplacés. Gardez-la jusqu'à ses derniers rendez-vous.`, `Can't delete ${removed.map((s) => `“${s.name}” (${s.upcoming} upcoming)`).join(", ")}: its appointments could no longer be moved. Keep it until its last appointments.`), "service_has_bookings");
    const used = new Set<string>();
    const blockType = sec.kind === "salon" ? "service" : "seance";
    const idKey = sec.kind === "salon" ? "service_id" : "seance_id";
    const oldBlocks = new Map(blocksOf(section).filter((b) => b.block.type === blockType).map((b) => [String(b.block.settings?.[idKey] ?? ""), b]));
    const others = blocksOf(section).filter((b) => b.block.type !== blockType);
    const byId = new Map<string, { name: string; oldName: string; duration: number; price: number | null; priceFrom: boolean }>();
    const next: { key: string; block: { type: string; settings: Record<string, unknown> } }[] = [];
    for (const s of input.services) {
      const known = !!s.id && oldBlocks.has(s.id);
      const id = known ? s.id! : newNativeId(s.name,used,oldBlocks);
      used.add(id);
      const old = oldBlocks.get(id);
      const prev = before.services.find((x) => x.id === id);
      if (prev && prev.upcoming && prev.duration !== s.duration) warnings.push(L(`« ${s.name} » : les rendez-vous déjà pris (${prev.upcoming}) conservent leur durée enregistrée (${prev.duration} min).`, `“${s.name}”: already booked appointments (${prev.upcoming}) keep their recorded length (${prev.duration} min).`));
      const settings = { ...(old?.block.settings ?? {}), [idKey]: id, name: s.name, short: s.short, duration: s.duration, price: s.price ?? "",
        ...(sec.kind === "salon" ? { category: s.category ?? "coupe", price_from: s.priceFrom } : { modes: s.modes ?? "cabinet" }) };
      next.push({ key: old?.key ?? `${blockType}-${id}`, block: { type: blockType, settings } });
      byId.set(id, { name: s.name, oldName: prev?.name ?? s.name, duration: s.duration, price: s.price, priceFrom: s.priceFrom });
    }
    const rest = others.filter((b) => b.block.type !== "member");
    const all3 = [...next, ...others.filter((b) => b.block.type === "member"), ...rest];
    section.blocks = Object.fromEntries(all3.map((b) => [b.key, b.block as never]));
    section.block_order = all3.map((b) => b.key);
    syncShown(spec, sec.kind, byId);
  }
  if (input.servicePatch) {
    const patch = input.servicePatch;
    const blockType = sec.kind === "salon" ? "service" : "seance";
    const idKey = sec.kind === "salon" ? "service_id" : "seance_id";
    const rows = blocksOf(section).filter((b) => b.block.type === blockType && b.block.settings?.[idKey] === patch.id);
    const previous = before.services.filter((s) => s.id === patch.id);
    if (sec.kind === "restaurant" || rows.length !== 1 || previous.length !== 1) throw new HttpError(409, L("Cette prestation n'est plus réservable, ou elle existe en double. Rechargez la page.", "This service can no longer be booked, or it exists twice. Reload the page."));
    const old = previous[0], settings = rows[0].block.settings!;
    if (patch.price !== undefined) settings.price = patch.price ?? "";
    if (patch.duration !== undefined) settings.duration = patch.duration;
    if (patch.duration !== undefined && old.upcoming && old.duration !== patch.duration) warnings.push(L(`« ${old.name} » : les rendez-vous déjà pris (${old.upcoming}) conservent leur durée enregistrée (${old.duration} min).`, `“${old.name}”: already booked appointments (${old.upcoming}) keep their recorded length (${old.duration} min).`));
    syncShown(spec, sec.kind, new Map([[patch.id, { name: old.name, oldName: old.name, duration: patch.duration ?? old.duration, price: patch.price !== undefined ? patch.price : old.price, priceFrom: old.priceFrom }]]), { price: patch.price !== undefined, duration: patch.duration !== undefined });
  }
  if (input.staff && sec.kind === "salon") {
    const currentBlocks = blocksOf(section);
    const oldStaff = new Map(currentBlocks.filter((b) => b.block.type === "member").map((b) => [String(b.block.settings?.member_id ?? ""), b]));
    const usedStaff = new Set<string>();
    const staffBlocks = input.staff.map((m) => {
      const known = !!m.id && oldStaff.has(m.id);
      const id = known ? m.id! : newNativeId(m.name, usedStaff, oldStaff);
      usedStaff.add(id);
      const old = oldStaff.get(id);
      return { key: old?.key ?? `member-${id}`, block: { ...(old?.block ?? {}), type: "member", settings: { ...(old?.block.settings ?? {}), member_id: id, name: m.name, initial: m.name.charAt(0).toUpperCase(), title: m.title, skills: m.skills.join(","), days: m.days.join(",") } } };
    });
    const firstMember = currentBlocks.findIndex((b) => b.block.type === "member");
    const keptBlocks = currentBlocks.filter((b) => b.block.type !== "member");
    keptBlocks.splice(firstMember < 0 ? keptBlocks.length : firstMember, 0, ...staffBlocks);
    section.blocks = Object.fromEntries(keptBlocks.map((b) => [b.key, b.block]));
    section.block_order = keptBlocks.map((b) => b.key);
  }
  if (input.hours && sec.kind !== "restaurant") for (const d of DAYS) if (input.hours[d] !== undefined) st[`hours_${d}`] = input.hours[d]!.trim().replace(/\s*-\s*/g, "-").replace(/\s*,\s*/g, ", ");
  if (input.closures !== undefined) st.closures = input.closures.trim();
  if (input.address !== undefined) {
    st.address = input.address;
    // Confirmation de réservation sans script : son texte de secours devient l'adresse (sinon « [À renseigner] » resterait
    // affiché aux visiteurs sans JavaScript, et le site public refuserait d'être publié).
    const fallback: Record<string, string> = { "an-booking": "[À renseigner]", "pa-booking": "[Adresse du cabinet à renseigner]" };
    for (const tpl of Object.values(spec.templates ?? {})) for (const sec2 of Object.values(tpl.sections ?? {})) {
      if (fallback[sec2.type]) (sec2.settings ??= {}).address_todo = input.address || fallback[sec2.type];
    }
  }
  if (input.restaurant && sec.kind === "restaurant") {
    const r = input.restaurant;
    if (r.minParty > r.maxParty) throw new HttpError(400, L("Le nombre minimum de couverts dépasse le maximum.", "The minimum party size exceeds the maximum."));
    Object.assign(st, { open_days: [...new Set(r.openDays)].sort().join(","), lunch_slots: r.lunchSlots.trim(), dinner_slots: r.dinnerSlots.trim(), capacity: r.capacity, min_party: r.minParty, max_party: r.maxParty });
  }
  return { sourceVersionId: cur.version.id, spec, warnings, address: input.address, confirmes: input.restaurant?.defaults === false };
}

/** Aperçu de la source qui sera effectivement enregistrée, vocabulaire et sécurité inclus. */
export function previewPrestations(projectId: string, raw: unknown) {
  const built = buildPrestations(projectId, raw);
  return rdvSource(projectId)?.agenda ? built : { ...built, spec: previewThemeVersionSpec(projectId, built.spec) };
}

/** Même moteur que l’aperçu ; seuls l’enregistrement et la synchronisation du profil écrivent. */
export function savePrestations(projectId: string, raw: unknown) {
  const { spec, warnings, address, confirmes } = buildPrestations(projectId, raw);
  if (confirmes) run("UPDATE projects SET creneaux_confirmes=? WHERE id=?", now(), projectId);
  const agenda = rdvSource(projectId)?.agenda;
  if (agenda) {
    const avant = readPrestations(projectId)!, a = enregistrerAgenda(projectId, rdvSection(spec)!.section, agenda.version), prestations = readPrestations(projectId);
    suivreDansLActivite(projectId, avant.services, prestations!.services);
    return { versionId: versionAgenda(a), number: a.version, warnings, prestations };
  }
  const v = saveThemeVersion(projectId, spec, L("Prestations et horaires", "Services and hours"), "user");
  // Adresse unique (#239, phase 4) : celle des réservations est aussi celle du profil d'activité.
  if (address !== undefined) {
    const profile = loadProject(projectId).services;
    if (profile.address.trim() !== address) saveServices(projectId, { ...profile, address: address });
  }
  return { versionId: v.id, number: v.number, warnings, prestations: readPrestations(projectId) };
}

type Reservable = { id: string; name: string; price: number | null; priceFrom: boolean; duration: number | null };
/** Un nom, un prix ou une durée corrigés dans l'agenda du Studio se lisent aussi sur son site, là où il disait la même chose (l'inverse : `suivreDansLAgenda`). */
function suivreDansLActivite(projectId: string, avant: Reservable[], apres: Reservable[]) {
  const p = loadProject(projectId).services;
  const services = p.services.map((x) => {
    const v = avant.find((s) => net(s.name) === net(x.name).slice(0, 80)), n = v && apres.find((s) => s.id === v.id), dit = prix(x.price);
    if (!v || !n) return x;
    return {
      ...x,
      ...(n.name !== v.name ? { name: n.name } : {}),
      ...(dit && n.price != null && dit.price === v.price && dit.from === v.priceFrom && (n.price !== v.price || n.priceFrom !== v.priceFrom) ? { price: shownPrice(n.price, n.priceFrom) } : {}),
      ...(n.duration && v.duration && n.duration !== v.duration && minutes(x.duration) === v.duration ? { duration: shownDuration(n.duration) } : {}),
    };
  });
  if (JSON.stringify(services) !== JSON.stringify(p.services)) saveServices(projectId, { ...p, services });
}
/** Une prestation retirée de ses informations ne se réserve plus sur la page du Studio, sauf si des rendez-vous à venir la demandent encore. */
export function neReservePlus(projectId: string, noms: string[]) {
  const a = noms.length ? rdvSource(projectId)?.agenda : null;
  if (!a) return;
  const pris = futureBookings(projectId, "salon"), partent = new Set(noms.map((n) => net(n).slice(0, 80))), section = structuredClone(a.section);
  const cles = Object.entries(section.blocks ?? {}).filter(([, b]) => b.type === "service" && partent.has(net(b.settings?.name)) && !pris[String(b.settings?.service_id ?? "")]).map(([k]) => k);
  if (!cles.length) return;
  for (const k of cles) delete section.blocks![k];
  section.block_order = section.block_order?.filter((k) => !cles.includes(k));
  enregistrerAgenda(projectId, section, a.version);
}

/**
 * Adresse unique (#239, phase 4) : une adresse modifiée dans le profil d'activité est reportée dans les réglages de
 * réservation du site (confirmation, texte de secours), par une nouvelle version restaurable. Sans réservation
 * intégrée, ou si l'adresse est déjà la même, rien n'est fait.
 */
export function syncBookingAddress(projectId: string, address: string) {
  const cur = readPrestations(projectId);
  // L'agenda du Studio suit déjà (`suivreDansLAgenda`), sauf l'adresse qu'il y a écrite ou vidée lui-même (« Laissez vide si vous vous déplacez chez lui »).
  if (!cur || cur.origine === "studio" || cur.address === address.trim()) return null;
  return savePrestations(projectId, { address: address.trim() });
}
