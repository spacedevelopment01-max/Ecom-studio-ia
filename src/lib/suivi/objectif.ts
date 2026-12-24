/**
 * L'OBJECTIF DU MOIS (engagement 15 de la référence, partie 14 ; construit le 23 décembre 2026). « Il fixe un but simple (un nombre
 * de demandes, de ventes ou de rendez-vous). SINA construit le plan du mois pour l'atteindre, et sa journée montre chaque matin où
 * il en est, avec ses vrais chiffres. À la fin du mois, le point dit honnêtement si c'est atteint, et pourquoi. »
 *
 *  - Un seul objectif par projet et par mois. Un but ne se propose que si le Studio sait le compter pour CE projet ; sinon la
 *    raison est dite, avec ce qui le permettrait.
 *  - Le nombre proposé vient de ses mois complets. Sans historique : un premier petit but, dit comme tel. Il écrit le sien s'il veut.
 *  - L'avancement est compté dans ses données, jamais saisi ni estimé ; « ton rythme suffit » est une division, pas une prévision.
 *  - Une boutique qui ne répond pas laisse le dernier compte lu, avec sa date.
 * Aucun appel à l'IA. Le plan du mois est dans `plan-du-mois.ts`.
 */
import { HttpError } from "../auth";
import { all, json, now, one, run } from "../db";
import { suivi as suiviDuDocument } from "../gestion/modele";
import { chiffres as chiffresDeGestion } from "../gestion/store";
import { L, runWithLang, userLang } from "../i18n-server";
import { requirePlan } from "../plan-gates";
import { contactModesOf } from "../project-types";
import { projectPlan } from "../project-billing";
import { loadProject, notify, type Project } from "../projects";
import { rdvSource, reservationsPrises } from "../rendez-vous";
import { commandesIllisibles, encaisseEntre, premierDocument, ventesDuProjet } from "./mesures";
import { bornesDuMois, debutDuJour, dernierJour, jourDe, jourEnClair, joursDuMois, moisDe, moisDecale, moisEnClair, JOUR } from "./mois";
import { lirePlan, planDuMois, type ActionGardee, type ActionVue } from "./plan-du-mois";

export const BUTS = ["demandes", "commandes", "rendez-vous", "argent"] as const;
export type But = (typeof BUTS)[number];
/** L'argent se compte en centimes, le reste à l'unité. */
export const CIBLE_MAX: Record<But, number> = { demandes: 10_000, commandes: 100_000, "rendez-vous": 10_000, argent: 100_000_000 };

const fuseau = (p: Pick<Project, "settings">) => p.settings.timezone || "Europe/Paris";

// ------------------------------------------------------------------------------------------------ les mots
type Mots = { un: [string, string]; des: [string, string]; feminin: boolean };
const MOTS: Record<"demandes" | "commandes" | "rendez-vous" | "reservations", Mots> = {
  demandes: { un: ["demande", "request"], des: ["demandes", "requests"], feminin: true },
  commandes: { un: ["commande", "order"], des: ["commandes", "orders"], feminin: true },
  "rendez-vous": { un: ["rendez-vous", "booking"], des: ["rendez-vous", "bookings"], feminin: false },
  reservations: { un: ["réservation", "booking"], des: ["réservations", "bookings"], feminin: true },
};
/** Un restaurant prend des réservations, pas des rendez-vous. */
export const estRestaurant = (projectId: string): boolean => { try { return rdvSource(projectId)?.kind === "restaurant"; } catch { return false; } };
const motsDe = (but: Exclude<But, "argent">, resto: boolean) => MOTS[but === "rendez-vous" && resto ? "reservations" : but];
/** « 1 240 € » : les centimes ne s'écrivent que s'il y en a. */
export const montant = (centimes: number) => new Intl.NumberFormat(L("fr-FR", "en-IE"), { style: "currency", currency: "EUR", minimumFractionDigits: centimes % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(centimes / 100);
/** « 1 240 » : un grand nombre se lit par paquets de trois. */
const nombre = (n: number) => new Intl.NumberFormat(L("fr-FR", "en-GB")).format(n);
/** Le mot seul, accordé : « demandes » pour 10, « demande » pour 1. */
const motAccorde = (but: Exclude<But, "argent">, n: number, resto: boolean) => { const m = motsDe(but, resto); return L(...(n > 1 || (n === 0 && L(false, true)) ? m.des : m.un)); };
/** « 10 demandes », « 1 rendez-vous », « 1 240 € ». */
export const enMots = (but: But, n: number, resto = false): string => (but === "argent" ? montant(n) : `${nombre(n)} ${motAccorde(but, n, resto)}`);

// ------------------------------------------------------------------------------------------------ ce qui se compte pour ce projet
export type ButVu = { but: But; nom: string; aide: string; /** Ce qui suit le nombre qu'il écrit : « demandes », « € ». */ unite: string; /** Ce qui empêche de le compter, dit en clair ; null : il se compte. */ empeche: string | null; /** Où le débloquer, et les mots du bouton. */ ou: { onglet: string; libelle: string } | null };

const siteDuStudio = (projectId: string): number | null => { try { return one<{ t: number | null }>("SELECT MIN(created_at) t FROM site_publications WHERE project_id=?", projectId)?.t ?? null; } catch { return null; } };

/** Les buts qui ont un sens pour lui, du plus parlant au moins parlant ; ceux que rien ne permet de compter disent pourquoi. */
export function butsDuProjet(p: Project): ButVu[] {
  const services = p.business === "services", resto = estRestaurant(p.id), rdv = (() => { try { return rdvSource(p.id); } catch { return null; } })(), out = new Map<But, ButVu>();
  const pose = (but: But, nom: string, aide: string, empeche: string | null, ou: ButVu["ou"] = null) => out.set(but, { but, nom, aide, unite: but === "argent" ? "€" : L(...motsDe(but, resto).des), empeche, ou: empeche ? ou : null });
  pose("demandes", L("Des demandes", "Requests"), L("les messages reçus par les formulaires de ton site", "the messages received through your site's forms"),
    siteDuStudio(p.id) ? null : services ? L("ton site n'est pas encore en ligne : aucune demande ne peut m'arriver", "your site isn't online yet, so no request can reach me") : L("les formulaires de ta boutique ne passent pas par le Studio", "your store's forms don't go through the Studio"),
    services ? { onglet: "boutique", libelle: L("Mettre mon site en ligne", "Put my site online") } : null);
  const illisible = commandesIllisibles(p);
  if (!services || !illisible) pose("commandes", L("Des commandes", "Orders"), L("les commandes lues dans ta boutique reliée", "the orders read from your linked store"), illisible, { onglet: "connexions", libelle: L("Relier ma boutique", "Link my store") });
  if (rdv || (services && contactModesOf(p.services).includes("booking")))
    pose("rendez-vous", resto ? L("Des réservations", "Bookings") : L("Des rendez-vous", "Bookings"), resto ? L("les réservations prises sur ton site ou notées par toi, sans celles qui sont annulées", "the bookings made on your site or added by you, cancelled ones excluded") : L("les rendez-vous pris sur ton site ou notés dans ton agenda, sans ceux qui sont annulés", "the bookings made on your site or added to your schedule, cancelled ones excluded"),
      rdv?.section.settings?.booking_mode === "live" ? null : L("la prise de rendez-vous n'est pas encore ouverte", "online booking isn't open yet"), { onglet: "rendez-vous", libelle: L("Ouvrir mon agenda", "Open my schedule") });
  pose("argent", L("De l'argent encaissé", "Money received"), L("les règlements notés sur tes factures, dans Gestion", "the payments recorded on your invoices, in Business"),
    premierDocument(p.id) ? null : L("aucun devis ni aucune facture n'est encore parti de Gestion", "no quote or invoice has left Business yet"), { onglet: "gestion?vue=documents", libelle: L("Faire un premier devis", "Write a first quote") });
  const ordre: But[] = services ? ["rendez-vous", "demandes", "argent", "commandes"] : ["commandes", "demandes", "argent", "rendez-vous"];
  return ordre.map((b) => out.get(b)).filter((x): x is ButVu => !!x);
}

// ------------------------------------------------------------------------------------------------ compter
/** Un compte, et le moment où une cible a été passée (null : pas encore, ou la source ne le dit pas). */
export type Compte = { valeur: number; passe: (cible: number) => number | null };

/** Ce que le Studio compte lui-même, sans rien demander à personne. `null` pour les commandes : elles sont dans sa boutique. */
export function compterIci(p: Pick<Project, "id" | "settings">, but: But, month: string): Compte | null {
  const tz = fuseau(p), [a, b] = bornesDuMois(month, tz), auMoment = (quand: number[]): Compte => ({ valeur: quand.length, passe: (cible) => quand[cible - 1] ?? null });
  if (but === "demandes") { try { return auMoment(all<{ t: number }>("SELECT created_at t FROM site_requests WHERE project_id=? AND created_at>=? AND created_at<? ORDER BY created_at", p.id, a, b).map((r) => r.t)); } catch { return auMoment([]); } }
  if (but === "rendez-vous") { const src = rdvSource(p.id); return auMoment(src ? reservationsPrises(p.id, src.kind, a, b).quand : []); }
  if (but === "argent") {
    const du = `${month}-01`, au = dernierJour(month);
    const lignes = (() => { try { return chiffresDeGestion(p.id).documents.filter((d) => d.valeur.numero).flatMap((d) => d.valeur.paiements).filter((r) => !r.annule && r.date >= du && r.date <= au).sort((x, y) => x.date.localeCompare(y.date)); } catch { return []; } })();
    return { valeur: encaisseEntre(p.id, du, au) ?? 0, passe: (cible) => { let s = 0; for (const r of lignes) { s += r.montant; if (s >= cible) return debutDuJour(r.date, tz) + JOUR / 2; } return null; } };
  }
  return null;
}
/** Le compte du mois, boutique comprise. Illisible en ce moment : la raison, jamais un zéro. */
export async function compter(p: Project, but: But, month: string): Promise<Compte | { valeur: null; raison: string }> {
  const ici = compterIci(p, but, month);
  if (ici) return ici;
  const [c] = await ventesDuProjet(p, `${month}-01`, dernierJour(month));
  return c.valeur == null ? { valeur: null, raison: c.raison!.replace(/^[^:]+: /, "") } : { valeur: c.valeur, passe: () => null };
}

/** Pour proposer un nombre, le compte de sa boutique d'il y a quelques minutes suffit : le tableau de bord ne la redemande pas à chaque ouverture. */
const ventesDuMois = new Map<string, { at: number; valeur: number }>();
async function dejaFait(p: Project, but: But, month: string, at: number, reseau: boolean): Promise<number> {
  const ici = compterIci(p, but, month);
  if (ici) return ici.valeur;
  const cle = `${p.id}:${month}`, vu = ventesDuMois.get(cle);
  if (vu && at - vu.at >= 0 && at - vu.at < RELIRE) return vu.valeur;
  const c = reseau ? await compter(p, but, month) : null;
  if (c?.valeur == null) return vu?.valeur ?? 0;
  ventesDuMois.set(cle, { at, valeur: c.valeur });
  return c.valeur;
}

// ------------------------------------------------------------------------------------------------ le nombre proposé
const ventesPassees = new Map<string, { at: number; valeur: number }>();
/** Ses trois derniers mois COMPLETS, du plus ancien au plus récent : seulement ceux où ce but se comptait déjà du premier au dernier jour. */
export async function moisComplets(p: Project, but: But, month: string, o: { reseau?: boolean; at?: number } = {}): Promise<number[]> {
  const mois = [-3, -2, -1].map((n) => moisDecale(month, n)), tz = fuseau(p);
  if (but === "commandes") {
    const gardes = mois.flatMap((m) => { const r = one<{ point_json: string }>("SELECT point_json FROM syna_points_du_mois WHERE project_id=? AND month=?", p.id, m), v = json<{ chiffres?: { cle: string; valeur: number | null }[] }>(r?.point_json, {}).chiffres?.find((c) => c.cle === "commandes")?.valeur; return v == null ? [] : [v]; });
    if (gardes.length) return gardes;
    // Aucun point du mois encore : le mois dernier, lu une fois dans sa boutique (il ne change plus).
    const cle = `${p.id}:${mois[2]}`, vu = ventesPassees.get(cle), at = o.at ?? now();
    if (vu && at - vu.at < 6 * 3_600_000) return [vu.valeur];
    if (o.reseau === false) return [];
    const c = await compter(p, but, mois[2]);
    if (c.valeur == null) return [];
    ventesPassees.set(cle, { at, valeur: c.valeur });
    return [c.valeur];
  }
  const doc = but === "argent" ? premierDocument(p.id) : null;
  const depuis = but === "demandes" ? siteDuStudio(p.id) : but === "argent" ? (doc ? debutDuJour(doc, tz) : null) : (() => { const s = rdvSource(p.id); return s ? reservationsPrises(p.id, s.kind, 0, 0).premiere : null; })();
  return depuis == null ? [] : mois.filter((m) => depuis <= bornesDuMois(m, tz)[0]).map((m) => compterIci(p, but, m)!.valeur);
}

/** Un montant rond, à la taille du chiffre : 240 €, 1 250 €, 3 400 €. */
const arrondi = (centimes: number) => { const e = centimes / 100, pas = e < 200 ? 10 : e < 1000 ? 50 : e < 5000 ? 100 : e < 20_000 ? 500 : 1000; return Math.max(pas, Math.round(e / pas) * pas) * 100; };
export type Proposition = { cible: number | null; base: "habitude" | "zero" | "premier" | "du" | "aucune" };
/**
 * Le nombre proposé. `mois` : ses mois complets ; `fait` : déjà compté ce mois-ci ; `part` : la part du mois qui reste (1 : tout le
 * mois) ; `du` : ce qu'on lui doit (argent seulement). Un cran au-dessus de son habitude, ramené à ce qui reste du mois ; jamais
 * un nombre déjà atteint ; pour l'argent sans repère, aucun nombre : c'est à lui de dire.
 */
export function nombrePropose(o: { argent: boolean; mois: number[]; fait: number; part: number; du?: number }): Proposition {
  const somme = o.mois.reduce((s, x) => s + x, 0), moyenne = o.mois.length ? somme / o.mois.length : 0;
  const petit = (n: number) => o.fait + Math.max(1, Math.round(n * o.part));
  if (somme > 0) {
    if (o.argent) { const c = arrondi(o.fait + moyenne * 1.2 * o.part); return { cible: c > o.fait ? c : arrondi(o.fait * 1.1 + 1000), base: "habitude" }; }
    return { cible: o.fait + Math.max(o.part > 0.9 ? Math.floor(moyenne) + 1 : 1, Math.round(moyenne * 1.2 * o.part)), base: "habitude" };
  }
  if (o.argent) return o.du ? { cible: o.fait + o.du, base: "du" } : { cible: null, base: "aucune" };
  return o.mois.length ? { cible: petit(2), base: "zero" } : { cible: petit(3), base: "premier" };
}
const enListe = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${L("et", "and")} ${xs.at(-1)}`);
/** D'où vient ce nombre, en une ou deux phrases. */
function pourquoi(but: But, r: Proposition, o: { mois: number[]; fait: number; jours: number; resto: boolean; du: number }): string {
  const n = o.mois.length, mot = (x: number) => (but === "argent" ? montant(x) : nombre(x));
  const dits = but === "argent" ? enListe(o.mois.map(mot)) : `${enListe(o.mois.map(mot))} ${motAccorde(but, Math.max(...o.mois, 0), o.resto)}`;
  const vise = r.cible == null ? "" : enMots(but, r.cible, o.resto);
  const quand = o.jours ? L(`Il reste ${o.jours} jour(s)`, `${o.jours} day(s) left`) : L("C'est le dernier jour", "It's the last day"), reste = o.fait ? L(` ${quand}, et tu en es déjà à ${mot(o.fait)}.`, ` ${quand}, and you're already at ${mot(o.fait)}.`) : "";
  if (r.base === "habitude") {
    const mois = n > 1 ? L(`Tes ${n === 2 ? "deux" : "trois"} derniers mois : ${dits}.`, `Your last ${n === 2 ? "two" : "three"} months: ${dits}.`) : L(`Le mois dernier : ${dits}.`, `Last month: ${dits}.`);
    // Le mois est entamé : le nombre ne vaut que pour les jours qui restent, et ne se dit pas « au-dessus » de ses mois entiers.
    if (r.cible! <= o.mois.reduce((s, x) => s + x, 0) / n) return mois + L(` ${quand}${o.fait ? `, et tu en es déjà à ${mot(o.fait)}` : ""} : en allant un peu plus vite que d'habitude, tu peux viser ${vise}.`, ` ${quand}${o.fait ? `, and you're already at ${mot(o.fait)}` : ""}: going a little faster than usual, you can aim for ${vise}.`);
    return mois + reste + (n > 1 ? L(` Je te propose un cran au-dessus de ta moyenne : ${vise}.`, ` I suggest one step above your average: ${vise}.`) : L(` Je te propose un cran au-dessus : ${vise}.`, ` I suggest one step up: ${vise}.`));
  }
  if (r.base === "zero") return o.fait
    ? L(`Rien n'était arrivé ${n > 1 ? "les mois d'avant" : "le mois d'avant"}, et tu en es déjà à ${mot(o.fait)} : ça repart. ${quand}, je te propose ${vise}.`, `Nothing had come in ${n > 1 ? "in the months before" : "the month before"}, and you're already at ${mot(o.fait)}: things are picking up. ${quand}: I suggest ${vise}.`)
    : (n > 1 ? L("Rien n'est arrivé ces derniers mois.", "Nothing came in these last months.") : L("Rien n'est arrivé le mois dernier.", "Nothing came in last month.")) + L(` Je te propose un petit but pour relancer : ${vise}. On montera ensuite.`, ` I suggest a small goal to get going: ${vise}. We'll raise it later.`);
  if (r.base === "du") return o.fait
    ? L(`On te doit ${montant(o.du)} sur des factures déjà parties, et tu as déjà reçu ${montant(o.fait)} ce mois-ci : tout encaisser te mènerait à ${vise}.`, `You're owed ${montant(o.du)} on invoices already sent, and you've already received ${montant(o.fait)} this month: collecting it all would take you to ${vise}.`)
    : L(`On te doit ${montant(o.du)} sur des factures déjà parties : les encaisser serait un bon premier but.`, `You're owed ${montant(o.du)} on invoices already sent: collecting them would be a good first goal.`);
  if (r.base === "aucune") return L("Je n'ai pas encore un mois entier à comparer : écris le montant que tu vises.", "I don't have a full month to compare yet: write the amount you're aiming for.");
  return L("Je n'ai pas encore un mois entier à comparer.", "I don't have a full month to compare yet.") + reste + L(` Je te propose un premier petit but, pour commencer : ${vise}.`, ` I suggest a small first goal, to get started: ${vise}.`);
}

// ------------------------------------------------------------------------------------------------ où il en est
export type Rythme = "atteint" | "debut" | "suffit" | "insuffisant";
/** `depart` et `fixeLe` : ce qui était déjà compté quand il l'a fixé. Le rythme se juge depuis ce jour-là, pas depuis le 1er. */
export function avancement(o: { but: But; cible: number; fait: number; depart: number; fixeLe: number; at: number; debut: number; fin: number }): { part: number; reste: number; rythme: Rythme } {
  const de = Math.max(o.debut, o.fixeLe), ecoule = Math.min(1, Math.max(0, (o.at - de) / Math.max(1, o.fin - de))), attendu = o.depart + (o.cible - o.depart) * ecoule;
  // Rien encore depuis qu'il l'a fixé, et rien d'attendu non plus : ni « ça suffit », ni « ça ne suffira pas ».
  const rien = o.fait <= o.depart && (o.but === "argent" ? ecoule < 0.2 : Math.floor(attendu) <= o.fait);
  const rythme: Rythme = o.fait >= o.cible ? "atteint" : rien ? "debut" : o.fait >= (o.but === "argent" ? attendu * 0.95 : Math.floor(attendu)) ? "suffit" : "insuffisant";
  return { part: Math.min(1, Math.max(0, o.fait / o.cible)), reste: Math.max(0, o.cible - o.fait), rythme };
}
/** « 6 demandes sur 10, il reste 8 jours. » `jours` null : le mois est fini, on ne dit plus que le compte. */
export function phrase(but: But, o: { fait: number; cible: number; jours: number | null; resto: boolean }): string {
  const cible = but === "argent" ? montant(o.cible) : nombre(o.cible), fait = enMots(but, o.fait, o.resto);
  const quand = o.jours == null ? "" : o.jours > 0 ? L(`, il reste ${o.jours} jour(s)`, `, ${o.jours} day(s) left`) : L(", c'est le dernier jour", ", last day");
  const m = but === "argent" ? null : motsDe(but, o.resto), vise = `visé${m?.feminin ? "e" : ""}${o.cible > 1 ? "s" : ""}`;
  if (o.fait > o.cible) return L(`${fait} pour ${cible} ${vise}.`, `${fait} against a goal of ${cible}.`);
  if (o.fait === o.cible) return L(`${fait} sur ${cible}.`, `${fait} out of ${cible}.`);
  if (!o.fait && m) return L(`${o.jours == null ? `Aucun${m.feminin ? "e" : ""}` : "Pas encore de"} ${m.un[0]}${o.cible > 1 ? ` sur les ${cible} ${vise}` : ""}${quand}.`, `No ${m.des[1]}${o.jours == null ? "" : " yet"}, against a goal of ${cible}${quand}.`);
  return L(`${fait} sur ${cible}${quand}.`, `${fait} out of ${cible}${quand}.`);
}
/** Ton rythme suffit-il ? Dit avec ce qui reste à faire, jamais avec une prévision. */
export function suite(but: But, o: { reste: number; jours: number; rythme: Rythme; depasse: boolean; resto: boolean }): string {
  const f = but === "argent" || motsDe(but, o.resto).feminin, un = f ? "une" : "un";
  if (o.rythme === "atteint") return o.depasse ? L("Objectif dépassé.", "Goal exceeded.") : L("Objectif atteint.", "Goal reached.");
  if (o.rythme === "debut" && o.jours > 0) return L("C'est parti : rien à rattraper pour l'instant.", "Off we go: nothing to catch up on yet.");
  const manque = but === "argent" ? L(`il manque ${montant(o.reste)}`, `${montant(o.reste)} to go`) : L(`il en manque ${o.reste === 1 ? un : nombre(o.reste)}`, `${nombre(o.reste)} to go`);
  if (o.jours < 1) return `${manque.charAt(0).toUpperCase()}${manque.slice(1)}.`;
  if (o.rythme === "suffit") return L("Ton rythme suffit.", "Your pace is enough.");
  const encore = but === "argent" ? L(`il faut encore ${montant(o.reste)}`, `you still need ${montant(o.reste)}`) : L(`il en faut encore ${o.reste === 1 ? un : nombre(o.reste)}`, `you still need ${nombre(o.reste)}`);
  const parJour = o.reste / o.jours, chaque = Math.floor(o.jours / o.reste), semaine = montant(Math.ceil(o.reste / (o.jours / 7) / 100) * 100), jour = montant(Math.ceil(parJour / 100) * 100);
  const cadence = but === "argent" ? (o.jours >= 10 ? L(`, soit ${semaine} par semaine`, `, i.e. ${semaine} a week`) : L(`, soit ${jour} par jour`, `, i.e. ${jour} a day`))
    : o.reste === 1 ? "" : parJour >= 2 ? L(`, soit environ ${Math.round(parJour)} par jour`, `, i.e. about ${Math.round(parJour)} a day`) : parJour > 1 ? L(`, soit plus d'${un} par jour`, ", i.e. more than one a day")
    : chaque >= 2 ? L(`, soit ${un} tous les ${chaque} jours`, `, i.e. one every ${chaque} days`) : parJour === 1 ? L(`, soit ${un} par jour`, ", i.e. one a day") : L(`, soit presque ${un} par jour`, ", i.e. almost one a day");
  return L(`Ce rythme ne suffira pas : ${encore} en ${o.jours} jour(s)${cadence}.`, `This pace won't be enough: ${encore} in ${o.jours} day(s)${cadence}.`);
}

// ------------------------------------------------------------------------------------------------ l'objectif gardé
type Ligne = { project_id: string; month: string; but: But; cible: number; depart: number; plan_json: string; lu: number | null; lu_at: number | null; atteint_at: number | null; dit_at: number | null; arrete_at: number | null; clos_at: number | null; created_at: number; updated_at: number };
const ligne = (projectId: string, month: string) => one<Ligne>("SELECT * FROM objectifs_du_mois WHERE project_id=? AND month=?", projectId, month);
export const moisCourant = (p: Pick<Project, "settings">, at = now()) => moisDe(at, fuseau(p));
/** L'objectif en cours, tel qu'il est gardé ; null : aucun ce mois-ci, ou il l'a arrêté. */
export const objectifEnCours = (p: Pick<Project, "id" | "settings">, at = now()): Ligne | null => { const l = ligne(p.id, moisCourant(p, at)); return l && !l.arrete_at ? l : null; };
/** Les commandes se relisent au plus toutes les quinze minutes : le tableau de bord s'ouvre souvent, sa boutique n'a pas à le payer. */
const RELIRE = 15 * 60_000;

/** Range un compte, note le moment où la cible est passée, et le lui dit une seule fois. */
function noter(p: Project, l: Ligne, c: Compte, at: number): Ligne {
  const atteint = c.valeur >= l.cible ? l.atteint_at ?? c.passe(l.cible) ?? at : null;
  if (c.valeur !== l.lu || atteint !== l.atteint_at || at - (l.lu_at ?? 0) > RELIRE) run("UPDATE objectifs_du_mois SET lu=?, lu_at=?, atteint_at=? WHERE project_id=? AND month=?", c.valeur, at, atteint, p.id, l.month);
  if (atteint && !l.dit_at && run("UPDATE objectifs_du_mois SET dit_at=? WHERE project_id=? AND month=? AND dit_at IS NULL", at, p.id, l.month).changes === 1 && l.month === moisCourant(p, at)) {
    const resto = estRestaurant(p.id);
    notify(p.userId, p.id, L("Ton objectif du mois est atteint", "You've reached your monthly goal"), phrase(l.but, { fait: c.valeur, cible: l.cible, jours: null, resto }), "success", "pilote#objectif-du-mois");
  }
  return { ...l, lu: c.valeur, lu_at: at, atteint_at: atteint };
}
/** Le compte du jour. Une boutique muette laisse le dernier compte lu, avec sa raison. */
async function relire(p: Project, l: Ligne, at: number): Promise<{ l: Ligne; raison: string | null }> {
  if (l.but === "commandes" && l.lu != null && l.lu_at != null && at - l.lu_at >= 0 && at - l.lu_at < RELIRE) return { l, raison: null };
  const c = await compter(p, l.but, l.month);
  return c.valeur == null ? { l, raison: c.raison } : { l: noter(p, l, c, at), raison: null };
}

/** Il fixe son objectif, ou change celui du mois. Le nombre est le sien ; un but qui ne se compte pas est refusé avec sa raison. */
export async function fixerObjectif(p: Project, a: { but: But; cible: number }, at = now()): Promise<void> {
  requirePlan(null, p.id);
  const vu = butsDuProjet(p).find((b) => b.but === a.but);
  if (!vu || vu.empeche) throw new HttpError(409, L(`Je ne peux pas compter ce but : ${vu?.empeche ?? "il ne correspond pas à ton activité"}.`, `I can't count this goal: ${vu?.empeche ?? "it doesn't match your business"}.`), "but_impossible");
  if (a.cible > CIBLE_MAX[a.but]) {
    const max = (a.but === "argent" ? CIBLE_MAX.argent / 100 : CIBLE_MAX[a.but]), euros = a.but === "argent";
    throw new HttpError(400, L(`C'est trop pour un mois. Écris un nombre jusqu'à ${max.toLocaleString("fr-FR")}${euros ? " €" : ""}.`, `That's too much for one month. Enter a number up to ${euros ? "€" : ""}${max.toLocaleString("en-GB")}.`), "cible");
  }
  if (!Number.isInteger(a.cible) || a.cible < 1) throw new HttpError(400, L("Écris un nombre plus grand que zéro.", "Enter a number greater than zero."), "cible");
  const month = moisCourant(p, at), c = await compter(p, a.but, month), resto = estRestaurant(p.id);
  if (c.valeur == null) throw new HttpError(409, L(`Je ne peux pas compter pour l'instant : ${c.raison}. Réessaie dans un moment.`, `I can't count right now: ${c.raison}. Try again in a moment.`), "illisible");
  if (c.valeur >= a.cible) throw new HttpError(400, L(`Tu en es déjà à ${enMots(a.but, c.valeur, resto)} ce mois-ci : vise plus haut.`, `You're already at ${enMots(a.but, c.valeur, resto)} this month: aim higher.`), "deja");
  const avant = ligne(p.id, month), suit = avant && !avant.arrete_at && avant.but === a.but;
  const plan = planDuMois(p, a.but, at, avant && !avant.arrete_at ? json<ActionGardee[]>(avant.plan_json, []) : []);
  run(`INSERT INTO objectifs_du_mois(project_id,month,but,cible,depart,plan_json,lu,lu_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(project_id,month) DO UPDATE SET but=excluded.but,cible=excluded.cible,depart=excluded.depart,plan_json=excluded.plan_json,lu=excluded.lu,lu_at=excluded.lu_at,atteint_at=NULL,dit_at=NULL,arrete_at=NULL,clos_at=NULL,created_at=excluded.created_at,updated_at=excluded.updated_at`,
    p.id, month, a.but, a.cible, suit ? avant.depart : c.valeur, JSON.stringify(plan), c.valeur, at, suit ? avant.created_at : at, at);
}
/** Il l'arrête, ou n'en veut pas ce mois-ci : rien n'est effacé ailleurs, et on ne le lui repropose qu'au mois prochain. */
export function arreterObjectif(p: Project, at = now()): void {
  run("INSERT INTO objectifs_du_mois(project_id,month,but,cible,arrete_at,created_at,updated_at) VALUES(?,?,'',0,?,?,?) ON CONFLICT(project_id,month) DO UPDATE SET arrete_at=excluded.arrete_at,atteint_at=NULL,updated_at=excluded.updated_at", p.id, moisCourant(p, at), at, at, at);
}

// ------------------------------------------------------------------------------------------------ ce que l'écran montre
export type ButPropose = ButVu & { propose: number | null; pourquoi: string };
export type ObjectifFixe = {
  but: But; nom: string; cible: number; cibleDite: string; fait: number; part: number; rythme: Rythme; jours: number;
  /** En grand : « 6 », puis « demandes sur 10 » ; ou « 1 240 € », puis « encaissés sur 2 000 € ». */
  grand: string; petit: string;
  /** « 6 demandes sur 10, il reste 8 jours. », puis « Ton rythme suffit. » */
  phrase: string; suite: string; source: string;
  /** Sa boutique n'a pas répondu : le compte est celui de la dernière lecture. */
  pasRelu: string | null;
  plan: ActionVue[]; fixeLe: number;
};
export type MoisPasse = { month: string; mois: string; texte: string; atteint: boolean; part: number };
export type ObjectifVue = {
  month: string; mois: string; /** « 31 décembre » */ fin: string; /** Jours qui restent après aujourd'hui. */ jours: number;
  /** fixe : il en a un · propose : aucun, en voici un · impossible : rien ne se compte encore · sans : il n'en veut pas ce mois-ci. */
  etat: "fixe" | "propose" | "impossible" | "sans";
  buts: ButPropose[]; fixe: ObjectifFixe | null; avant: MoisPasse[];
};

const joursRestants = (p: Project, month: string, at: number) => Math.max(0, joursDuMois(month) - Number(jourDe(at, fuseau(p)).slice(8)));
/** Ce qu'on lui doit sur ses factures parties, en centimes. */
function resteDu(p: Project): number { try { return chiffresDeGestion(p.id).documents.reduce((s, d) => s + (d.valeur.numero && d.valeur.type === "facture" ? suiviDuDocument(d.valeur, jourDe(now(), fuseau(p))).reste : 0), 0); } catch { return 0; } }

/** Les buts possibles, chacun avec son nombre proposé et d'où il vient. `reseau` faux : rien n'est demandé à sa boutique. */
export async function butsProposes(p: Project, at = now(), o: { reseau?: boolean } = {}): Promise<ButPropose[]> {
  const month = moisCourant(p, at), [a, b] = bornesDuMois(month, fuseau(p)), part = Math.min(1, Math.max(0, (b - at) / (b - a))), jours = joursRestants(p, month, at), resto = estRestaurant(p.id), out: ButPropose[] = [];
  for (const v of butsDuProjet(p)) {
    if (v.empeche) { out.push({ ...v, propose: null, pourquoi: "" }); continue; }
    const mois = await moisComplets(p, v.but, month, { reseau: o.reseau, at }), fait = await dejaFait(p, v.but, month, at, o.reseau !== false), du = v.but === "argent" ? resteDu(p) : 0;
    const r = nombrePropose({ argent: v.but === "argent", mois, fait, part, du });
    out.push({ ...v, propose: r.cible, pourquoi: pourquoi(v.but, r, { mois, fait, jours, resto, du }) });
  }
  return out;
}

/** Les mois d'avant, du plus récent au plus ancien : atteint ou non, avec le vrai compte. */
export function moisPasses(p: Project, at = now(), n = 6): MoisPasse[] {
  const resto = estRestaurant(p.id);
  return all<Ligne>("SELECT * FROM objectifs_du_mois WHERE project_id=? AND month<? AND arrete_at IS NULL ORDER BY month DESC LIMIT ?", p.id, moisCourant(p, at), n)
    .map((l) => { const fait = l.clos_at ? l.lu ?? 0 : compterIci(p, l.but, l.month)?.valeur ?? l.lu ?? 0; return { month: l.month, mois: moisEnClair(l.month), atteint: fait >= l.cible, part: Math.min(1, fait / l.cible), texte: phrase(l.but, { fait, cible: l.cible, jours: null, resto }) }; });
}

const SOURCES: Record<But, [string, string]> = {
  demandes: ["compté dans les formulaires de ton site", "counted from your site's forms"], commandes: ["lu dans ta boutique", "read from your store"],
  "rendez-vous": ["compté dans ton agenda : ce qui a été pris ce mois-ci, sans les annulés", "counted from your schedule: booked this month, cancelled ones excluded"], argent: ["compté sur les règlements notés dans Gestion", "counted from the payments recorded in Business"],
};

/** L'objectif du mois d'un projet, prêt à montrer ; null : sans forfait, on ne lui propose rien. */
export async function objectifDuProjet(p: Project, at = now()): Promise<ObjectifVue | null> {
  const month = moisCourant(p, at), gardee = ligne(p.id, month), jours = joursRestants(p, month, at), base = { month, mois: moisEnClair(month), fin: jourEnClair(dernierJour(month)), jours, avant: moisPasses(p, at) };
  if (!gardee || gardee.arrete_at) {
    if (!projectPlan(p.id)) return null;
    const buts = await butsProposes(p, at, { reseau: !gardee });
    return { ...base, buts, fixe: null, etat: gardee ? "sans" : buts.some((b) => !b.empeche) ? "propose" : "impossible" };
  }
  const { l, raison } = await relire(p, gardee, at), resto = estRestaurant(p.id), [debut, fin] = bornesDuMois(month, fuseau(p));
  const fait = l.lu ?? l.depart, av = avancement({ but: l.but, cible: l.cible, fait, depart: l.depart, fixeLe: l.created_at, at, debut, fin });
  const garde = json<ActionGardee[]>(l.plan_json, []), { vues, plan } = lirePlan(p, garde, at);
  // Une action vue faite le reste, même si ses données bougent ensuite.
  if (JSON.stringify(plan) !== JSON.stringify(garde)) run("UPDATE objectifs_du_mois SET plan_json=? WHERE project_id=? AND month=?", JSON.stringify(plan), p.id, month);
  return {
    ...base, etat: "fixe", buts: await butsProposes(p, at, { reseau: false }),
    fixe: {
      but: l.but, nom: butsDuProjet(p).find((b) => b.but === l.but)?.nom ?? "", cible: l.cible, cibleDite: enMots(l.but, l.cible, resto), fait, part: av.part, rythme: av.rythme, jours, fixeLe: l.created_at,
      grand: l.but === "argent" ? montant(fait) : nombre(fait), petit: l.but === "argent" ? L(`encaissés sur ${montant(l.cible)}`, `received out of ${montant(l.cible)}`) : L(`${motAccorde(l.but, fait, resto)} sur ${nombre(l.cible)}`, `${motAccorde(l.but, fait, resto)} out of ${nombre(l.cible)}`),
      phrase: phrase(l.but, { fait, cible: l.cible, jours, resto }), suite: suite(l.but, { reste: av.reste, jours, rythme: av.rythme, depasse: fait > l.cible, resto }), source: L(...SOURCES[l.but]),
      pasRelu: raison && l.lu_at ? L(`Je n'ai pas pu recompter aujourd'hui (${raison}) : c'est le compte du ${jourEnClair(jourDe(l.lu_at, fuseau(p)))}.`, `I couldn't recount today (${raison}): this is the count from ${jourEnClair(jourDe(l.lu_at, fuseau(p)))}.`) : null,
      plan: vues,
    },
  };
}

const petite = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/**
 * Où il en est, sans rien demander à sa boutique : pour la journée, le rappel du matin et SINA. `dit` : en court (« Ton objectif du mois :
 * 6 demandes sur 10, il reste 8 jours. Ton rythme suffit. ») ; ce qui manque par jour se lit dans sa carte. null : aucun objectif.
 */
export function objectifEnBref(p: Project, at = now()): { dit: string; phrase: string; suite: string; cible: string; atteint: boolean } | null {
  const l = objectifEnCours(p, at);
  if (!l) return null;
  const resto = estRestaurant(p.id), fait = compterIci(p, l.but, l.month)?.valeur ?? l.lu ?? l.depart, jours = joursRestants(p, l.month, at), [debut, fin] = bornesDuMois(l.month, fuseau(p));
  const av = avancement({ but: l.but, cible: l.cible, fait, depart: l.depart, fixeLe: l.created_at, at, debut, fin });
  const ph = phrase(l.but, { fait, cible: l.cible, jours, resto }), su = suite(l.but, { reste: av.reste, jours, rythme: av.rythme, depasse: fait > l.cible, resto });
  const court = av.rythme === "debut" ? "" : av.rythme === "insuffisant" && jours > 0 ? L(" Ce rythme ne suffira pas.", " This pace won't be enough.") : ` ${su}`;
  return { dit: L(`Ton objectif du mois : ${petite(ph)}${court}`, `Your goal this month: ${petite(ph)}${court}`), phrase: ph, suite: su, cible: enMots(l.but, l.cible, resto), atteint: av.rythme === "atteint" };
}

/**
 * Un mois commence sans objectif : « décembre », tant qu'il est temps d'en choisir un. null : il en a un, il n'en veut pas ce mois-ci,
 * rien ne se compte encore, ou le mois est trop avancé. Celui qui n'en a jamais eu se le voit proposer plus tard dans le mois.
 */
export function objectifAChoisir(p: Project, at = now()): string | null {
  const month = moisCourant(p, at), jour = Number(jourDe(at, fuseau(p)).slice(8));
  if (ligne(p.id, month) || joursRestants(p, month, at) < 5 || !projectPlan(p.id)) return null;
  if (jour > 10 && one("SELECT 1 FROM objectifs_du_mois WHERE project_id=? LIMIT 1", p.id)) return null;
  return butsDuProjet(p).some((b) => !b.empeche) ? moisEnClair(month).replace(/ \d{4}$/, "") : null;
}

// ------------------------------------------------------------------------------------------------ la fin du mois, honnêtement
export type BilanObjectif = { but: But; cible: number; fait: number | null; atteint: boolean; phrase: string; /** Pourquoi : seulement des faits comptés. */ faits: string[] };
/** Le mois est fini : le compte définitif, et ce que les chiffres disent. `visites` : pages vues du mois et du mois d'avant, si elles se lisent. */
export async function cloreObjectif(p: Project, month: string, o: { at?: number; visites?: { ici: number | null; avant: number | null } } = {}): Promise<BilanObjectif | null> {
  const at = o.at ?? now(), l = ligne(p.id, month);
  if (!l || l.arrete_at) return null;
  const c = await compter(p, l.but, month), resto = estRestaurant(p.id), fini = month < moisCourant(p, at);
  const lu = c.valeur == null ? l : noter(p, l, c, at), fait = c.valeur ?? l.lu, atteint = fait != null && fait >= l.cible;
  const { vues, plan } = lirePlan(p, json<ActionGardee[]>(l.plan_json, []), Math.min(at, bornesDuMois(month, fuseau(p))[1] - 1));
  run("UPDATE objectifs_du_mois SET plan_json=?, clos_at=? WHERE project_id=? AND month=?", JSON.stringify(plan), fini && c.valeur != null ? at : null, p.id, month);
  const phraseDite = fait == null ? "" : phrase(l.but, { fait, cible: l.cible, jours: fini ? null : joursRestants(p, month, at), resto }), compte = petite(phraseDite);
  const dit = fait == null
    ? L(`Ton objectif était de ${enMots(l.but, l.cible, resto)}. Je n'ai pas pu compter : ${"raison" in c ? c.raison : ""}.`, `Your goal was ${enMots(l.but, l.cible, resto)}. I couldn't count: ${"raison" in c ? c.raison : ""}.`)
    : atteint
      ? L(`Objectif atteint : ${compte}`, `Goal reached: ${compte}`)
      : fini ? L(`Objectif pas atteint : ${compte}`, `Goal not reached: ${compte}`) : L(`Objectif en cours : ${compte}`, `Goal in progress: ${compte}`);
  return { but: l.but, cible: l.cible, fait, atteint, phrase: dit, faits: faitsDuMois({ atteintLe: atteint && lu.atteint_at ? jourEnClair(jourDe(lu.atteint_at, fuseau(p))) : null, plan: vues, visites: o.visites }) };
}
/** « 1 188 pages vues ». */
const pages = (n: number) => `${nombre(n)} ${n > 1 ? L("pages vues", "page views") : L("page vue", n ? "page view" : "page views")}`;
/** Pourquoi, sans rien supposer : quand il a été atteint, ce qui a été fait ou non dans le plan, et les visites. */
export function faitsDuMois(o: { atteintLe: string | null; plan: ActionVue[]; visites?: { ici: number | null; avant: number | null } }): string[] {
  const comptent = o.plan.filter((a) => a.etat !== "passe"), faites = comptent.filter((a) => a.etat === "fait"), reste = comptent.filter((a) => a.etat === "a_faire"), v = o.visites;
  return [
    ...(o.atteintLe ? [L(`La cible a été passée le ${o.atteintLe}.`, `The goal was reached on ${o.atteintLe}.`)] : []),
    ...(comptent.length ? [faites.length === comptent.length ? L(`Ton plan a été tenu en entier : ${comptent.length} action(s).`, `You completed your whole plan: ${comptent.length} action(s).`) : L(`Ton plan : ${faites.length} action(s) faite(s) sur ${comptent.length}.`, `Your plan: ${faites.length} of ${comptent.length} action(s) done.`)] : []),
    ...reste.slice(0, 3).map((a) => L(`Pas fait : ${a.court}${a.suivi ? ` (${a.suivi})` : ""}.`, `Not done: ${a.court}${a.suivi ? ` (${a.suivi})` : ""}.`)),
    // Un écart de moins d'un dixième n'explique rien : autant de passage.
    ...(v && v.ici != null && v.avant != null ? [((x: string, y: string) => L(`${x} de passage sur ton site : ${pages(v.ici!)}, contre ${nombre(v.avant!)} le mois d'avant.`, `${y} traffic on your site: ${pages(v.ici!)}, against ${nombre(v.avant!)} the month before.`))(...((v.ici < v.avant * 0.9 ? ["Moins", "Less"] : v.ici > v.avant * 1.1 ? ["Plus", "More"] : ["Autant", "As much"]) as [string, string]))] : v?.ici != null ? [L(`Ton site a eu ${pages(v.ici)}.`, `Your site had ${pages(v.ici)}.`)] : []),
  ];
}

// ------------------------------------------------------------------------------------------------ relu tout seul
/**
 * Les objectifs en cours, relus par le travail de fond : l'étoile du ciel partagé s'allume et le client l'apprend sans avoir ouvert
 * le Studio. Une boutique n'est interrogée que toutes les trois heures.
 */
export async function suivreLesObjectifs(at = now()): Promise<number> {
  let n = 0;
  for (const x of all<{ project_id: string; month: string; lu_at: number | null; but: But }>("SELECT o.project_id,o.month,o.lu_at,o.but FROM objectifs_du_mois o JOIN projects p ON p.id=o.project_id WHERE o.arrete_at IS NULL AND o.clos_at IS NULL AND p.archived=0")) {
    try {
      const p = loadProject(x.project_id), l = ligne(x.project_id, x.month);
      if (!l || x.month !== moisCourant(p, at) || (x.but === "commandes" && at - (x.lu_at ?? 0) < 3 * 3_600_000)) continue;
      await runWithLang({ ui: userLang(p.userId) }, () => relire(p, l, at)); n++;
    } catch { /* un projet illisible n'arrête pas les autres */ }
  }
  return n;
}
