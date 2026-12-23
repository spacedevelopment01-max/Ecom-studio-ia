/**
 * CE QUI BOUGE ET CE QUI ARRIVE (22 décembre 2026). Les mots du propriétaire : « je veux que sina prenne les devants… qui
 * donne des conseils… qui réfléchit forcément mieux que nous ». Pour prendre les devants, encore faut-il savoir ce qui a
 * changé pendant que le client n'était pas là et ce que le calendrier prépare : une fête dans quatre semaines, une
 * publication restée à publier, une demande arrivée par son site, un prix qui ne correspond plus.
 *
 * Tout est compté par le code, sans aucun appel à l'IA : des dates, des nombres, un constat. Ce qu'il faut en faire, c'est
 * SINA qui en juge, d'après son métier.
 */
import { formatInTimeZone } from "date-fns-tz";
import { loadProject } from "../../projects";
import { feteDesMeres, feteDesPeres, nieme, paques, soldes, vendrediNoir } from "../../ciel/moments";
import { calendarGapMessage, networkLabel, readCalendar } from "../calendar";
import { candidate } from "../initiatives";
import { currentStep, type Journey } from "../journey";
import { calendrierDuMetier } from "../metiers";
import { paysDuProjet } from "../pays-du-projet";
import { declarationEnMots, declarationsARegler } from "../../sites/declarations";
import { siteRequests } from "../../sites/requests";
import { resumerDemande, trierDemande } from "../../suivi/demandes";
import { leBonMoment, raisonDe } from "../../suivi/bon-moment";
import { messagesPrets } from "../../suivi/messages";
import { objectifAChoisir, objectifEnBref } from "../../suivi/objectif";
import { anniversaire } from "../../ciel/vie";
import { lArgentQuiDort } from "../../gestion/brouillon";
import { suiviAllume } from "../../suivi/reglages";
import { premierResultat } from "../rendez-vous";
import { ferieADecider } from "../../rendez-vous";
import { ferieDit } from "../../jours-feries";
import { campagnesEnClair } from "../../saison/campagnes";
import { ideeDuJour } from "../../suivi/idee-du-jour";
import { filDeConversation } from "../store";
import { lignesDesRappels } from "./rappels";

const JOUR = 86_400_000;
/** Assez tôt pour préparer quelque chose de bien, pas plus : au-delà, une date n'aide pas. */
export const JOURS_D_AVANCE = 45;

type LaDate = { mois: number; jour: number };
type Fete = { nom: string; debut: number; fin?: number; /** Ce qu'il faut savoir avant de l'écrire. */ note?: string };
const numero = (an: number, d: LaDate) => Date.UTC(an, d.mois - 1, d.jour) / JOUR;
const enClair = (n: number, annee: boolean) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "long", ...(annee ? { year: "numeric" } : {}) }).format(new Date(n * JOUR)).replace(/^1 /, "1er ");

/** Les dates qui font acheter, offrir ou sortir, une année. Hors de France : seulement celles qui valent partout. */
function lesFetes(an: number, france: boolean): Fete[] {
  const p = numero(an, paques(an)), d = (nom: string, x: LaDate): Fete => ({ nom, debut: numero(an, x) });
  const partout: Fete[] = [
    d("Nouvel An", { mois: 1, jour: 1 }), d("Saint-Valentin", { mois: 2, jour: 14 }), { nom: "Pâques", debut: p }, d("Halloween", { mois: 10, jour: 31 }),
    d("vendredi noir (Black Friday)", vendrediNoir(an)), d("Noël", { mois: 12, jour: 25 }),
  ];
  if (!france) return partout;
  const s = soldes(an), ailleurs = "en magasin, quelques départements ont leurs propres dates";
  return [
    ...partout, d("Épiphanie", { mois: 1, jour: 6 }), { nom: "soldes d'hiver", debut: numero(an, s.hiver), fin: numero(an, s.hiver) + 27, note: `${ailleurs}, la Lorraine dès le premier jour ouvré de janvier${an === 2027 ? " ; une semaine de plus a été annoncée, à vérifier avant de l'écrire" : ""}` }, d("Chandeleur", { mois: 2, jour: 2 }),
    d("fête des grands-mères", { mois: 3, jour: nieme(an, 3, 0, 1) }), d("1er mai", { mois: 5, jour: 1 }), d("fête des mères", feteDesMeres(an)), d("fête des pères", feteDesPeres(an)),
    { nom: "soldes d'été", debut: numero(an, s.ete), fin: numero(an, s.ete) + 27, note: ailleurs }, d("rentrée", { mois: 9, jour: 1 }), d("Toussaint", { mois: 11, jour: 1 }),
  ];
}

/** Les dates des prochaines semaines, et les périodes en cours. */
export function datesQuiArrivent(at: number, o: { france?: boolean; fuseau?: string; jours?: number } = {}): string[] {
  const [an, mois, jour] = formatInTimeZone(at, o.fuseau ?? "Europe/Paris", "yyyy-MM-dd").split("-").map(Number);
  const auj = Date.UTC(an, mois - 1, jour) / JOUR, limite = auj + (o.jours ?? JOURS_D_AVANCE);
  return [an, an + 1].flatMap((y) => lesFetes(y, o.france !== false).map((f) => ({ ...f, an: y })))
    .filter((f) => f.debut <= limite && (f.fin ?? f.debut) >= auj).sort((a, b) => a.debut - b.debut)
    .map((f) => { const note = f.note ? ` ; ${f.note}` : ""; return f.fin ? (f.debut <= auj ? `${f.nom} (en cours jusqu'au ${enClair(f.fin, f.an !== an)}${note})` : `${f.nom} (du ${enClair(f.debut, false)} au ${enClair(f.fin, f.an !== an)}${note})`) : `${f.nom} (${enClair(f.debut, f.an !== an)}${note})`; });
}

/** Quand il a écrit pour la dernière fois avant ce message-ci (`null` : c'est son premier, ou il n'a rien écrit). */
export function messageDAvant(cid: string, runId: string): number | null {
  const siens = filDeConversation(cid).filter((m) => m.role === "user");
  const i = siens.findIndex((m) => m.runId === runId);
  return (i < 0 ? siens.at(-1) : siens[i - 1])?.createdAt ?? null;
}

const n = (x: number, un: string, des: string) => `${x} ${x > 1 ? des : un}`;
const essayer = <T,>(f: () => T, sinon: T): T => { try { return f(); } catch { return sinon; } };

/** Ce qui demande un geste ou mérite un mot, compté dans son projet. Vide quand rien ne bouge. */
export function ceQuiBouge(cid: string, pid: string | null, depuis: number | null, at = Date.now()): string[] {
  if (!pid) return [];
  const out: string[] = [], cal = essayer(() => readCalendar(pid), null);
  if (cal) {
    const tz = cal.settings.timezone || "Europe/Paris", ymd = formatInTimeZone(at, tz, "yyyy-MM-dd"), aFaire = cal.entries.filter((e) => e.mode === "manuel" && e.status === "a_publier");
    const jour = aFaire.filter((e) => e.ymd === ymd), passees = aFaire.filter((e) => e.ymd < ymd), suivante = aFaire.filter((e) => e.ymd > ymd).sort((a, b) => a.at - b.at)[0];
    if (jour.length) out.push(`À publier aujourd'hui : ${jour.map((e) => `${networkLabel(e.network)} à ${e.time.replace(":", " h ")}`).join(", ")} ; l'image et le texte sont prêts dans son calendrier.`);
    if (passees.length) out.push(`${n(passees.length, "publication des jours passés n'est pas cochée", "publications des jours passés ne sont pas cochées")} « publiée${passees.length > 1 ? "s" : ""} » : peut-être postée${passees.length > 1 ? "s" : ""} sans le dire, peut-être oubliée${passees.length > 1 ? "s" : ""}.`);
    if (!jour.length && suivante) out.push(`Prochaine publication prévue : ${networkLabel(suivante.network)}, le ${enClair(Date.parse(`${suivante.ymd}T00:00:00Z`) / JOUR, false)}.`);
    else if (!jour.length && !suivante && cal.entries.length) out.push("Son calendrier de publication est arrivé au bout : plus rien n'est prévu.");
    if (cal.missing > 0) out.push(calendarGapMessage(cal));
  }
  // Un acheteur qui renonce ou qui résilie : un délai légal court, et l'écrit daté doit partir.
  const declarees = essayer(() => declarationsARegler(pid), []);
  if (declarees.length) out.push(`${n(declarees.length, "acheteur renonce à sa commande ou arrête son abonnement", "acheteurs renoncent à une commande ou arrêtent un abonnement")}, pas encore réglé : ${declarees.slice(0, 3).map(declarationEnMots).join(" ; ")}. demandes.lire donne tout ; demandes.ranger note ce qui est réglé.`);
  // Une demande est un client déjà là : elle passe avant le reste, avec ce qu'elle dit.
  const demandes = suiviAllume("demandes") ? essayer(() => siteRequests(pid).filter((r) => !r.handled_at), []) : [];
  if (demandes.length) {
    const tri = demandes.map((r) => ({ r, sorte: trierDemande(r.fields, r.kind).case })), pressee = tri.find((x) => x.sorte === "urgence") ?? tri[0], q = resumerDemande(pressee.r.fields);
    const recentes = depuis ? demandes.filter((r) => r.created_at >= depuis).length : 0;
    out.push(`${n(demandes.length, "demande reçue par son site attend une réponse", "demandes reçues par son site attendent une réponse")}${recentes ? `, dont ${recentes} depuis son message d'avant` : ""}. ${pressee.sorte === "urgence" ? "Une urgence" : "La dernière"} : ${q.qui}, « ${q.quoi.slice(0, 140)} ». Tout se lit avec demandes.lire.`);
  }
  const ferie = essayer(() => ferieADecider(pid, at), null);
  if (ferie) out.push(`Le ${ferieDit(ferie)} est férié et ses clients peuvent encore réserver ce jour-là${ferie.reserves ? ` (${n(ferie.reserves, "rendez-vous déjà pris", "rendez-vous déjà pris")})` : ""} : demande-lui s'il travaille. bookings.configure ferme ce jour, ou note qu'il travaille.`);
  const prets = essayer(() => messagesPrets(pid).filter((m) => !m.envoyeLe && at - m.creeLe > JOUR && at - m.creeLe < 21 * JOUR), []);
  if (prets.length) out.push(`${n(prets.length, "message que tu lui as préparé n'est pas encore noté comme envoyé", "messages que tu lui as préparés ne sont pas encore notés comme envoyés")} (${prets.slice(0, 3).map((m) => m.nom || m.objet).join(", ")}) : peut-être parti sans le dire, peut-être oublié.`);
  out.push(...essayer(() => lArgentQuiDort(pid, formatInTimeZone(at, "Europe/Paris", "yyyy-MM-dd")), []));
  // Son objectif du mois : où il en est, ou un mois qui commence sans.
  const vise = essayer(() => { const p = loadProject(pid), o = objectifEnBref(p, at), sans = o ? null : objectifAChoisir(p, at); return o ? `Son objectif du mois : ${o.phrase} ${o.suite}` : sans ? `Il n'a pas encore d'objectif pour ${sans} : tu peux lui en proposer un (objectif.mois).` : ""; }, "");
  if (vise) out.push(vise);
  // La semaine de son anniversaire : une vraie occasion de lui dire bravo, avec ses chiffres.
  const an = essayer(() => anniversaire(loadProject(pid).row.created_at, at), null);
  if (an?.cetteSemaine) out.push(`Son projet a ${an.annees > 1 ? `${an.annees} ans` : "un an"} cette semaine : son bilan de l'année, avec ses vrais chiffres, est prêt à lire et à imprimer sous sa constellation.`);
  const { relances } = essayer(() => leBonMoment(pid, at), { avis: [], relances: [] });
  if (relances.length) out.push(`${n(relances.length, "client de l'an dernier à qui c'est le moment de réécrire", "clients de l'an dernier à qui c'est le moment de réécrire")} : ${relances.slice(0, 3).map((o) => `${o.nom} (${raisonDe(o, at)})`).join(" ; ")} message.preparer, pour « relance ».`);
  const premier = essayer(() => premierResultat(pid, at), null);
  if (premier) out.push(premier);
  // Le grand moment de son métier qui approche : le plan est prêt, il attend sa réponse ou la suite (engagement 3).
  out.push(...essayer(() => campagnesEnClair(loadProject(pid), at), []));
  // Le constat que le Studio sait faire seul : un contenu à revoir, deux publications comparées.
  const vu = essayer(() => candidate(pid, cid), undefined)?.card;
  // Un prix ou un nom resté à l'ancienne façon a déjà sa rubrique, plus complète (etat.ts, « suivre »).
  if (vu && vu.kind !== "calendar" && vu.kind !== "price") out.push(`${vu.title} : ${vu.detail}`);
  return out;
}

/** La rubrique entière, en français. */
export function leMoment(o: { cid: string; pid: string | null; j: Journey; depuis: number | null; /** Son dernier message porte une photo. */ photo?: boolean; at?: number }): string {
  const at = o.at ?? Date.now(), projet = essayer(() => (o.pid ? loadProject(o.pid) : null), null), fuseau = projet?.settings.timezone || "Europe/Paris";
  const dates = datesQuiArrivent(at, { france: paysDuProjet(o.j) === "FR", fuseau }), metier = essayer(() => calendrierDuMetier(projet, o.j, Number(formatInTimeZone(at, fuseau, "M"))), []);
  const rappels = lignesDesRappels(o.cid, at), idee = projet && o.pid && (!!o.j.delivery || currentStep(o.j) >= 9) ? essayer(() => ideeDuJour(projet, at), null) : null;
  return [
    // Une fois sa marque et son activité en place, une photo est souvent une nouveauté à montrer (engagement 2).
    o.photo && o.pid && (!!o.j.delivery || !!o.j.outside || currentStep(o.j) >= 6) ? "Il vient d'envoyer une photo. Si c'est quelque chose à montrer ou à vendre (un produit, un plat, un chantier, un bien, un moment), photo.preparer fait la fiche, les publications et la story d'un coup ; fais-le venir avec outils.chercher s'il n'est pas là. Si elle sert à autre chose, fais ce qu'il demande." : "",
    rappels ? `Ta liste (ce que tu lui as promis ou que tu suis pour lui ; rappel.noter raye ce qui est réglé) :\n${rappels}` : "",
    ...ceQuiBouge(o.cid, o.pid, o.depuis, at),
    // Sous ses yeux dans « Ta journée » une fois son projet monté : « on fait ton idée » se comprend sans qu'il la recopie.
    idee ? `Ton idée du jour, déjà affichée dans sa journée (n'en parle que s'il la reprend) : ${idee.texte}` : "",
    metier.length ? `Dans son métier, ${metier.join(" ; ")}. Des repères : ce qui se prépare chez lui, c'est lui qui le sait.` : "",
    dates.length ? `Dates qui arrivent : ${dates.join(" ; ")}. Toutes ne comptent pas pour son métier : à toi de juger.` : "",
  ].filter(Boolean).join("\n");
}

/** « Il ne t'avait pas écrit depuis le 12 décembre » : dit seulement après deux jours de silence. */
export function depuisQuand(avant: number | null, at = Date.now()): string {
  if (!avant || at - avant < 2 * JOUR) return "";
  return `Il ne t'avait pas écrit depuis le ${new Date(avant).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" })}.`;
}
export const SILENCE_MS = 2 * JOUR;
