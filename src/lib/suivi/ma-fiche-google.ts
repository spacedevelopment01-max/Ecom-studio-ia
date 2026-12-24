/**
 * SA FICHE GOOGLE, PRÊTE À COLLER (23 décembre 2026, engagement 4). Google ne se branche pas au Studio : le client tient sa fiche lui-même. Ici, chaque
 * morceau est écrit d'après ses vraies informations, dans la longueur que Google accepte, avec ce qui a changé depuis qu'il l'a collé. Ce que
 * le Studio ne sait pas n'est pas rempli : il dit où l'ajouter. Ses publications reprennent celles qu'il a déjà acceptées, à leur propre date,
 * jamais à une date passée. Aucune IA ici ; seule une réponse à un avis en demande une (`fiche-google.ts`), sur la carte de prix.
 */
import { formatInTimeZone } from "date-fns-tz";
import { deCote } from "../atelier/verification-photos";
import { lienRdv } from "../agenda";
import { DAYS, readPrestations, shownPrice } from "../contenus/prestations";
import { carteprice, listCarte } from "../contenus/carte";
import { creneaux, fermetureDite, fermetures, heureDite, plages } from "../contenus/horaires-dits";
import { all, json, now, one, run } from "../db";
import { produitsLus } from "../faits-du-projet";
import { HttpError } from "../auth";
import { C, contentLang, L } from "../i18n-server";
import { assetUrl, DERNIERE_VERSION, getAsset, type Asset } from "../library";
import type { Project } from "../projects";
import { ficheLegale } from "../sites/fiche-legale";
import { adressePubliqueDuSite } from "../sites/store";
import { adresseMontree, companyOf } from "../syna-agent/activity";
import { calendarView, publicationsDatees, readCalendar, vueDeLaDatee, type ItemView } from "../syna-agent/calendar";
import { cibleDuCode } from "../imprimes/code";
import { metierDit, metierEcrit } from "../imprimes/textes";
import { avisGardes, OFFRE, pourLaFiche, type AvisGarde, type Geste } from "./fiche-google";

const essai = <T,>(f: () => T, sinon: T): T => { try { return f(); } catch { return sinon; } };
const net = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
/** Les longueurs que Google accepte (pages d'aide lues le 22 novembre 2026) : une description, une prestation, un produit. */
export const LONGUEURS = { description: 750, prestation: 300, produit: 1000, nomProduit: 58 } as const;

export type Morceau = {
  cle: string; nom: string; texte: string; max: number | null; aide: string | null;
  /** Ce que le Studio ne sait pas encore, et l'onglet où l'ajouter. */ manque: { dit: string; onglet: string } | null;
  etat: "jamais" | "a-jour" | "change"; /** Ce qui est encore sur Google, d'après lui. */ avant: string | null; colleLe: number | null;
  /** Il peut l'écrire à sa façon. */ aLui?: boolean; lignes?: { nom: string; prix: string; texte: string }[];
};
type Garde = { cle: string; sur_google: string | null; colle_at: number | null; a_lui: string | null };

/** Des phrases entières, tant qu'elles tiennent : une description coupée au milieu d'un mot ne donne pas confiance. */
function phrases(max: number, ...l: (string | null | undefined)[]): string {
  const vues = new Set<string>();
  let dit = "";
  for (const p of l.flatMap((x) => net(x).split(/(?<=[.!?…])\s+(?=[\p{Lu}«])/u))) { const s = p && !/[.!?…]$/.test(p) ? `${p}.` : p; if (!s || vues.has(s.toLowerCase()) || dit.length + s.length + 1 > max) continue; vues.add(s.toLowerCase()); dit += (dit ? " " : "") + s; }
  return dit;
}
/** Ce que Google refuse dans une description : un lien, un numéro, une promotion. Rend les défauts, pour les dire. */
export function defautsDescription(t: string): string[] {
  const d: string[] = [];
  if (t.length > LONGUEURS.description) d.push(L(`${t.length} signes : Google en accepte 750.`, `${t.length} characters: Google accepts 750.`));
  if (/https?:|www\.|\b[a-z0-9-]+\.(fr|com|net|org|shop|eu)\b/i.test(t)) d.push(L("Une adresse de site n'a pas sa place dans la description.", "A website address doesn't belong in the description."));
  if (/(?:\+|00)?\d[\d .\-]{7,}\d/.test(t)) d.push(L("Un numéro de téléphone n'a pas sa place dans la description.", "A phone number doesn't belong in the description."));
  if (OFFRE.test(t) || /\d\s?€/.test(t)) d.push(L("Google refuse les prix et les promotions dans la description.", "Google refuses prices and promotions in the description."));
  return d;
}
function descriptionComposee(p: Project): string {
  const nom = net(p.brand?.name) || p.name, metier = metierDit(p, 120), zone = p.business === "services" ? net(p.services.area) : "", o = p.product as { summary?: string } | undefined;
  const offre = p.business === "services" ? p.services.services.map((x) => net(x.name)).filter(Boolean) : essai(() => produitsLus(p.id), []).map((x) => x.nom);
  const deja = net(`${o?.summary ?? ""} ${p.brand?.story ?? ""}`).toLowerCase(), aDire = offre.filter((x) => !deja.includes(x.toLowerCase())).slice(0, 8);
  // Le métier d'abord, en clair ; puis ce qu'il en dit lui-même ; puis ce qu'il vend et où. Jamais un prix ni une promesse ajoutée.
  return phrases(LONGUEURS.description, metier && !offre.some((x) => metier.startsWith(x)) ? `${nom} : ${metier.charAt(0).toLocaleLowerCase() + metier.slice(1)}` : "", o?.summary, p.brand?.story, aDire.length ? `${p.business === "services" ? C("Nos prestations", "Our services") : C("Vous y trouvez", "You will find")} : ${aDire.join(", ")}` : "", zone ? `${C("Nous intervenons à", "We work in")} ${zone}` : "");
}

/** Ses horaires, jour par jour, tels que ses réservations les lisent ; sinon les mots de sa fiche. */
function horaires(p: Project, lang: "fr" | "en"): { texte: string; exceptionnels: string; autres: string | null } {
  const r = essai(() => readPrestations(p.id), null), jour = (i: number) => { const s = new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(lang === "en" ? "en-GB" : "fr-FR", { weekday: "long", timeZone: "UTC" }); return s.charAt(0).toUpperCase() + s.slice(1); }, ecrits = net(p.services?.hours);
  const futures = r ? fermetures(r.closures).filter((f) => f.au >= new Date().toISOString().slice(0, 10)).slice(0, 8).map((f) => { const s = fermetureDite(f, lang); return `${s.charAt(0).toUpperCase() + s.slice(1)} : ${lang === "en" ? "closed" : "fermé"}`; }).join("\n") : "";
  if (r?.open && r.kind !== "restaurant") return { texte: DAYS.map((d, i) => { const l = plages(r.hours[d] ?? ""); return `${jour(i)} : ${l.length ? l.map((x) => `${heureDite(x.de, lang)} – ${heureDite(x.a, lang)}`).join(", ") : lang === "en" ? "Closed" : "Fermé"}`; }).join("\n"), exceptionnels: futures, autres: ecrits || null };
  // Un restaurant ne donne au Studio que ses heures de service, pas ses heures d'ouverture ; et des valeurs jamais confirmées ne s'affichent pas.
  if (r?.restaurant && r.open && !r.restaurant.defaults) {
    const dits = [["midi", "lunch", r.restaurant.lunchSlots], ["soir", "dinner", r.restaurant.dinnerSlots]].map(([fr, en, s]) => { const l = creneaux(s); return l.length ? `${lang === "en" ? en : fr} ${heureDite(l[0], lang)} – ${heureDite(l.at(-1)!, lang)}` : ""; }).filter(Boolean).join(", ");
    return { texte: DAYS.map((_, i) => `${jour(i)} : ${r.restaurant!.openDays.includes((i + 1) % 7) ? dits : lang === "en" ? "Closed" : "Fermé"}`).join("\n"), exceptionnels: futures, autres: ecrits || null };
  }
  return { texte: ecrits, exceptionnels: futures, autres: null };
}

const gardes = (projectId: string) => new Map(all<Garde>("SELECT cle, sur_google, colle_at, a_lui FROM fiche_google WHERE project_id=?", projectId).map((x) => [x.cle, x]));
/** Tout ce qu'il a à coller, dans l'ordre où Google le demande. */
export function morceaux(p: Project): Morceau[] {
  // Son téléphone et son adresse écrits seulement dans Gestion comptent aussi : c'est là que ces lignes l'envoient les remplir.
  const c = companyOf(p.id), dit = essai<{ phone?: string | null; address?: string | null }>(() => ficheLegale(p.id), c), services = p.business === "services", sv = p.services, lang = contentLang(), g = gardes(p.id), out: Morceau[] = [], activite = services ? "produit" : "gestion?vue=entreprise";
  const pose = (cle: string, nom: string, texte: string, o: Partial<Pick<Morceau, "max" | "aide" | "manque" | "aLui" | "lignes">> = {}) => {
    const q = g.get(cle), t = texte.trim();
    if (!t && !o.manque) return;
    out.push({ cle, nom, texte: t, max: o.max ?? null, aide: o.aide ?? null, manque: t ? null : o.manque ?? null, etat: !t || q?.sur_google == null ? "jamais" : q.sur_google === t ? "a-jour" : "change", avant: q?.sur_google != null && q.sur_google !== t ? q.sur_google : null, colleLe: q?.colle_at ?? null, ...(o.aLui ? { aLui: true } : {}), ...(o.lignes?.length ? { lignes: o.lignes } : {}) });
  };
  pose("nom", L("Le nom", "The name"), net(p.brand?.name) || p.name, { aide: L("Votre vrai nom d'enseigne, sans mots en plus : Google peut suspendre une fiche au nom rallongé.", "Your real trading name, with no extra words: Google can suspend a profile with a padded name.") });
  pose("categorie", L("La catégorie", "The category"), metierEcrit(p).slice(0, 80), { aide: L("Google a sa propre liste : tapez ce mot et prenez le plus proche.", "Google has its own list: type this word and pick the closest."), manque: { dit: L("Votre métier n'est pas encore écrit dans le Studio : c'est le premier mot que Google demande.", "Your trade isn't written in the Studio yet: it's the first word Google asks for."), onglet: "produit" } });
  pose("description", L("La description", "The description"), g.get("description")?.a_lui?.trim() || descriptionComposee(p), { max: LONGUEURS.description, aLui: true, manque: { dit: L("Il manque de quoi écrire votre description : ce que vous faites, et pour qui.", "There isn't enough to write your description: what you do, and for whom."), onglet: "produit" } });
  const h = horaires(p, lang);
  pose("horaires", L("Les horaires", "The opening hours"), h.texte, { aide: h.autres && h.autres !== h.texte ? L(`Ce sont les heures de vos réservations. Votre fiche Activité dit « ${h.autres} » : si ce n'est pas la même chose, corrigez-la.`, `These are your booking hours. Your Business tab says “${h.autres}”: if they differ, correct it.`) : L("À saisir jour par jour dans Google, à la rubrique « Horaires ».", "Enter them day by day in Google, under “Hours”."), // Une boutique n'a pas de case pour ses horaires dans le Studio : la renvoyer les remplir la menait à un écran qui ne les demande pas.
    ...(services ? { manque: { dit: L("Vos horaires ne sont pas dans le Studio. Une fiche sans horaires fait venir des gens devant une porte fermée.", "Your hours aren't in the Studio. A profile without hours brings people to a closed door."), onglet: "produit" } } : {}) });
  pose("exceptionnels", L("Les fermetures à venir", "Upcoming closures"), h.exceptionnels, { aide: L("Dans Google : « Horaires exceptionnels ».", "In Google: “Special hours”.") });
  pose("telephone", L("Le téléphone", "The phone number"), net(dit.phone), { manque: { dit: L("Votre téléphone n'est pas dans le Studio.", "Your phone number isn't in the Studio."), onglet: "gestion?vue=entreprise" } });
  const lieu = adresseMontree({ address: dit.address, addressDiscreet: c.addressDiscreet }, services ? sv.address : null);
  if (lieu.discrete) pose("zone", L("La zone desservie", "The service area"), services ? net(sv.area) : "", { aide: L("Votre adresse est discrète : dans Google, masquez-la et n'indiquez que cette zone.", "Your address is discreet: hide it in Google and only enter this area."), manque: { dit: L("Votre adresse est discrète : ajoutez votre zone, c'est elle que Google montrera.", "Your address is discreet: add your area, that's what Google will show."), onglet: "produit" } });
  else {
    pose("adresse", L("L'adresse", "The address"), net(lieu.adresse), { manque: { dit: L("Votre adresse n'est pas dans le Studio.", "Your address isn't in the Studio."), onglet: "gestion?vue=entreprise" } });
    if (services) pose("zone", L("La zone desservie", "The service area"), net(sv.area), { aide: L("Une ville par ligne dans Google, vingt au plus.", "One town per line in Google, twenty at most.") });
  }
  const site = essai(() => adressePubliqueDuSite(p.id), null) ?? essai(() => { const x = cibleDuCode(p.id); return x?.sorte === "donnee" ? x.adresse : null; }, null);
  pose("site", L("Le site", "The website"), site ?? "", { manque: { dit: L("Votre site n'est pas encore en ligne : ce champ attend.", "Your site isn't online yet: this field can wait."), onglet: "boutique" } });
  const rdv = essai(() => lienRdv(p.id), null);
  if (rdv) pose("rdv", L("Le lien de rendez-vous", "The booking link"), rdv);
  const offre = services
    ? [...sv.services.map((x) => ({ nom: net(x.name), prix: net(x.price), texte: phrases(LONGUEURS.prestation, x.description) })), ...essai(() => listCarte(p.id).items.filter((x) => x.status === "published" && x.available).map((x) => ({ nom: net(x.name), prix: net(carteprice(x)), texte: phrases(LONGUEURS.prestation, x.description) })), [])]
    : essai(() => produitsLus(p.id), []).map((x) => ({ nom: x.nom.slice(0, LONGUEURS.nomProduit), prix: x.prix ?? "", texte: phrases(LONGUEURS.produit, x.texte) }));
  const vues = new Map(essai(() => readPrestations(p.id)?.services ?? [], []).filter((x) => x.price != null).map((x) => [net(x.name).toLowerCase(), shownPrice(x.price!, x.priceFrom)]));
  const lignes = offre.filter((x) => x.nom).map((x) => ({ ...x, prix: x.prix || vues.get(x.nom.toLowerCase()) || "" })).slice(0, 40);
  pose("offre", services ? L("Les prestations", "The services") : L("Les produits", "The products"), lignes.map((x) => [x.nom, x.prix, x.texte].filter(Boolean).join(" — ")).join("\n"), { lignes, aide: services ? L("Une par une dans Google, à la rubrique « Services ».", "One by one in Google, under “Services”.") : L("Un par un dans Google, à la rubrique « Produits ».", "One by one in Google, under “Products”."), manque: { dit: services ? L("Aucune prestation dans le Studio pour l'instant.", "No services in the Studio yet.") : L("Aucun produit en vente dans le Studio pour l'instant.", "No products for sale in the Studio yet."), onglet: services ? "produit" : "catalogue" } });
  return out;
}

/** Il dit l'avoir collé : ce texte-là est la référence, et le prochain changement se verra. */
export function noterColle(p: Project, cles: string[], at = now()): void {
  for (const m of morceaux(p)) if (cles.includes(m.cle) && m.texte) run("INSERT INTO fiche_google(project_id,cle,sur_google,colle_at) VALUES(?,?,?,?) ON CONFLICT(project_id,cle) DO UPDATE SET sur_google=excluded.sur_google, colle_at=excluded.colle_at", p.id, m.cle, m.texte, at);
}
/** Sa description à lui ; vide, celle du Studio revient et suit sa fiche. */
export function ecrireDescription(p: Project, texte: string): void {
  const t = texte.trim(), d = defautsDescription(t);
  if (t && d.length) throw new HttpError(400, d.join(" "), "description");
  run("INSERT INTO fiche_google(project_id,cle,a_lui) VALUES(?,'description',?) ON CONFLICT(project_id,cle) DO UPDATE SET a_lui=excluded.a_lui", p.id, t && t !== descriptionComposee(p) ? t : null);
}
/** Ce qui n'est plus pareil sur Google (d'après ce qu'il a dit y avoir collé). */
export const changementsGoogle = (p: Project): Morceau[] => morceaux(p).filter((m) => m.etat === "change");

// ---------------------------------------------------------------- ses photos
export type PhotoConseillee = { id: string; url: string; download: string; dit: string; /** Son logo : il ne compte pas comme une vraie photo. */ logo?: true };
/** Ses vraies photos seulement : ses clients doivent reconnaître l'endroit et ce qu'il vend. Une image créée n'y a pas sa place. */
export function photosConseillees(p: Project): PhotoConseillee[] {
  const vraies = all<Asset>(`SELECT * FROM assets WHERE project_id=? AND kind='image' AND deleted_at IS NULL AND status!='rejected' AND origin IN ('upload','site','link') AND role NOT LIKE 'logo%' AND role NOT LIKE 'brand%' AND MIN(COALESCE(width,0),COALESCE(height,0))>=500 AND ${DERNIERE_VERSION} ORDER BY starred DESC, created_at DESC LIMIT 120`, p.id).filter((a) => !deCote(json(a.meta, {})));
  const vue = (a: Asset, dit: string): PhotoConseillee => ({ id: a.id, url: assetUrl(a), download: assetUrl(a, { download: true }), dit }), prises = new Set<string>(), prendre = (a: Asset | undefined, dit: string) => { if (a && !prises.has(a.id)) { prises.add(a.id); out.push(vue(a, dit)); } };
  const out: PhotoConseillee[] = [], logo = one<{ id: string }>("SELECT id FROM assets WHERE project_id=? AND role='social-avatar' AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1", p.id)?.id ?? p.brand?.logo?.assetId, l = logo ? getAsset(logo) : undefined;
  if (l && !l.deleted_at) { prendre(l, L("Votre logo, carré", "Your logo, square")); out[0].logo = true; }
  prendre(vraies.find((a) => (a.width ?? 0) >= 1024 && (a.width ?? 0) / (a.height ?? 1) >= 1.3), L("La photo de couverture, en largeur", "The cover photo, wide"));
  const produits = p.business === "services" ? [] : essai(() => all<{ i: string }>("SELECT json_extract(data_json,'$.images[0].assetId') i FROM studio_products WHERE project_id=? AND status='active' ORDER BY position LIMIT 4", p.id).map((x) => x.i), []);
  for (const i of produits) prendre(vraies.find((a) => a.id === i), L("Ce que vous vendez", "What you sell"));
  for (const a of vraies) { if (out.length >= 8) break; prendre(a, p.business === "services" ? L("Votre travail, votre lieu", "Your work, your place") : L("Vos produits en vrai", "Your products for real")); }
  return out;
}

// ---------------------------------------------------------------- ses publications
export type PublicationAVenir = { ref: string; ymd: string; heure: string; jour: string; texte: string; image: string | null; faite: boolean };
/**
 * Une par semaine, reprise de ses publications acceptées et encore à venir, à leur propre date : « ce samedi » reste vrai. Une date passée n'y est
 * jamais, une heure déjà passée aujourd'hui non plus. Rien d'accepté : rien n'est inventé.
 */
export function publicationsAVenir(p: Project, at = now(), semaines = 6): PublicationAVenir[] {
  const fuseau = p.settings.timezone || "Europe/Paris", ici = formatInTimeZone(at, fuseau, "yyyy-MM-dd HH:mm"), auj = ici.slice(0, 10), cal = essai(() => readCalendar(p.id), null);
  const vues: ItemView[] = [...(cal ? essai(() => calendarView(p, cal, { from: auj }, at).days.flatMap((d) => d.items), []) : []), ...essai(() => publicationsDatees(p.id, fuseau, at + semaines * 7 * 86_400_000, at).map((x) => vueDeLaDatee(p.id, x, at)), [])];
  const lundi = (y: string) => { const d = new Date(`${y}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); }, g = gardes(p.id), prises = new Set<string>(), textes = new Set<string>(), out: PublicationAVenir[] = [];
  for (const v of vues.filter((x) => x.kind === "publication" && x.status !== "introuvable" && `${x.ymd} ${x.time}` > ici).sort((a, b) => `${a.ymd} ${a.time}`.localeCompare(`${b.ymd} ${b.time}`))) {
    const texte = pourLaFiche(v.copyText), s = lundi(v.ymd);
    if (!texte || prises.has(s) || textes.has(texte)) continue;
    prises.add(s); textes.add(texte);
    out.push({ ref: v.entryId, ymd: v.ymd, heure: v.time, jour: new Date(`${v.ymd}T12:00:00Z`).toLocaleDateString(L("fr-FR", "en-GB"), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }), texte, image: v.files[0]?.href ?? null, faite: g.get(`post:${v.entryId}`)?.sur_google === texte });
    if (out.length >= semaines) break;
  }
  return out;
}
export function noterPubliee(p: Project, ref: string, faite: boolean, at = now()): void {
  const x = publicationsAVenir(p, at).find((q) => q.ref === ref);
  if (!x) throw new HttpError(404, L("Cette publication n'est plus à venir.", "This post is no longer upcoming."));
  if (faite) run("INSERT INTO fiche_google(project_id,cle,sur_google,colle_at) VALUES(?,?,?,?) ON CONFLICT(project_id,cle) DO UPDATE SET sur_google=excluded.sur_google, colle_at=excluded.colle_at", p.id, `post:${ref}`, x.texte, at);
  else run("DELETE FROM fiche_google WHERE project_id=? AND cle=?", p.id, `post:${ref}`);
}

// ---------------------------------------------------------------- l'écran
export type MaFicheGoogle = { morceaux: Morceau[]; changements: number; jamaisCollee: boolean; photos: PhotoConseillee[]; publications: PublicationAVenir[]; avis: AvisGarde[] };
/** Ce que lit l'écran ; `ouvert` faux : l'administration a éteint cette partie. */
export type VueFicheGoogle = ({ ouvert: true; guide: Geste[] } & MaFicheGoogle) | { ouvert: false };
export function maFicheGoogle(p: Project, at = now()): MaFicheGoogle {
  const m = morceaux(p);
  return { morceaux: m, changements: m.filter((x) => x.etat === "change").length, jamaisCollee: m.every((x) => x.etat === "jamais"), photos: photosConseillees(p), publications: publicationsAVenir(p, at), avis: avisGardes(p.id) };
}
