/**
 * « Ta journée est prête » et « le point du mois » (engagements 6 et 1 de la référence, partie 14), construits SURTOUT PAR
 * LE CODE (audit des coûts du 22 novembre 2026) :
 *  - « Ta journée est prête » : la publication du jour, son réseau, son heure, le texte à copier et ses fichiers sont déjà
 *    connus du calendrier ; les demandes reçues depuis la veille et les commandes de la veille sont lues par le code
 *    (`suivi/mesures.ts`) ; le message se compose sans aucun appel à l'IA. Un jour vide le dit. La première semaine après
 *    la mise en ligne, le premier résultat est montré dès qu'il arrive (recherche 08, partie 7.1).
 *  - « Le point du mois » : les chiffres sont comptés par le code, jamais estimés, chacun avec sa source ; un chiffre que
 *    le Studio ne peut pas lire est écrit « non disponible » avec sa raison. Le code dit si le mois est bon ou faible et
 *    en tire l'ordre (recherche 08, partie 7.2) : un mois bon s'ouvre sur ce qui a été fait, un mois faible sur le chiffre
 *    honnête, la raison et le plan, le travail seulement après. UN seul appel au modèle le plus fort, en différé (moitié
 *    prix), écrit le bilan et trois actions ; aucun appel quand rien n'a changé depuis le dernier point (même empreinte).
 *    Un chiffre écrit par l'IA qui n'est pas dans les chiffres comptés fait refuser le bilan : rien d'inventé.
 * TOUJOURS LÀ, SANS AUCUN APPEL (22 décembre 2026) : la journée, et le point du mois composé par le code (les chiffres, bon ou
 * faible, le travail fait, les choses les plus utiles à faire), le 1er de chaque mois. Seul le texte écrit par SINA est payant
 * (environ 5 centimes par mois et par client) : il ne part qu'avec `suivi.pointDuMois` à « 1 », et une tâche déjà en file
 * n'appelle rien s'il est éteint.
 * Le rappel du calendrier (calendar.remindDue) reste le rappel des publications, sans IA.
 * L'OBJECTIF DU MOIS et CE QUE SES CLIENTS DEMANDENT (engagements 15 et 16, 23 décembre 2026) : la journée dit chaque matin où il
 * en est, le point dit honnêtement si c'est atteint et pourquoi, puis ce qui revient dans les messages reçus, avec les originaux.
 */
import { avisInterdits } from "../suivi/avis-interdits";
import { avisRecus } from "../suivi/avis-recus";
import { formatInTimeZone } from "date-fns-tz";
import { z } from "zod";
import { all, json, logError, now, one, run } from "../db";
import { L } from "../i18n-server";
import type { Project } from "../projects";
import { stableHash } from "../brain/hash";
import { TEXT_MODEL_BY_TIER } from "../orchestrator/policy";
import { budgetPctOf } from "../ai/budget-pct";
import { calendarView, publicationsDatees, readCalendar, vueDeLaDatee, type ItemView } from "./calendar";
import { chosesAFaire, type ChoseAFaire } from "./choses-a-faire";
import { avecLesMessages, ceQuiRevientDuMois, type CeQuiRevient, type SujetVu } from "../suivi/ce-qui-revient";
import { encaisseEntre, estUneBoutique, mesuresDuProjet, type Mesure } from "../suivi/mesures";
import { bornesDuMois, debutDuJour, dernierJour, moisDecale, moisEnClair } from "../suivi/mois";
import { cloreObjectif, objectifDuProjet, objectifEnBref, type BilanObjectif, type ObjectifVue } from "../suivi/objectif";
import { DANS_LA_JOURNEE } from "../suivi/plan-du-mois";
import { ceQuiAMarche, type Reussite } from "../suivi/ce-qui-a-marche";
import { ceQuiMarche } from "../social-v2/ce-qui-marche";
import { ideeDuJour, type IdeeDuJour } from "../suivi/idee-du-jour";
import { checkPost } from "../social-v2/quality";
import { projectPlan } from "../project-billing";
import { ensureSiteTables } from "../sites/store";
import type { RelectureEnBref } from "../sites/relecture";
import { enqueue } from "../jobs";
import { euros } from "../gestion/marges";
import { repartir, somme } from "../gestion/modele";
import { chiffres as chiffresDeGestion } from "../gestion/store";
import { currentStep } from "./journey";
import { journeyDuProjet } from "./fiche";
import { suiviAllume } from "../suivi/reglages";

/* ---------- Ta journée est prête (sans IA) ---------- */

export type JourneePrete = {
  ymd: string;
  /** Ce qu'il y a à publier aujourd'hui, dans l'ordre des heures. */
  aPublier: Pick<ItemView, "entryId" | "kind" | "time" | "network" | "networkLabel" | "format" | "action" | "title" | "copyText" | "files">[];
  /** Celles du jour que l'onglet Publications retient, avec sa raison : jamais dites « prêtes ». */
  aCorriger: { postId: string; time: string; networkLabel: string; title: string; raison: string }[];
  /** Cases des jours passés encore à publier. */
  enRetard: number;
  /** Publications prévues aujourd'hui qu'il n'a pas encore validées. */
  aValider: number;
  /** Demandes reçues par le site depuis hier matin, et commandes d'hier et d'aujourd'hui (lues, jamais estimées). */
  chiffres: Mesure[];
  /** La première semaine après la mise en ligne : le premier résultat arrivé (ou ce qu'on attend encore). */
  premierResultat: string | null;
  vide: boolean;
  /** Le message, composé par le code : rien d'inventé, rien de vide. */
  message: string;
  /** Les choses les plus utiles à faire maintenant, trouvées par le code dans son projet, chacune avec son geste. */
  aFaire: ChoseAFaire[];
  /** L'objectif du mois ce matin : « 6 demandes sur 10, il reste 8 jours. », « Ton rythme suffit. » ; null : il n'en a pas. */
  objectif: { phrase: string; suite: string; atteint: boolean } | null;
  /** Une idée simple pour son métier, faite par le code (suivi/idee-du-jour.ts) ; null : son métier est encadré, ou son projet se monte encore. */
  idee: IdeeDuJour | null;
};

const heure = (t: string) => t.replace(":", " h ");
const jourAvant = (ymd: string) => new Date(Date.parse(`${ymd}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

export { debutDuJour };

/**
 * Le premier résultat, dans les sept jours qui suivent la première mise en ligne du site (recherche 08, 7.1 : le client
 * qui « essaie » s'en va s'il ne voit rien) : première demande, sinon première page vue, sinon première publication
 * cochée. Après sept jours, ou sans site publié : rien.
 */
export function premierResultat(projectId: string, at = now()): string | null {
  let mise: number | null = null;
  try { mise = one<{ t: number | null }>("SELECT MIN(created_at) t FROM site_publications WHERE project_id=?", projectId)?.t ?? null; } catch { return null; }
  if (!mise || at - mise > 7 * 86_400_000 || at < mise) return null;
  const dem = one<{ n: number; t: number | null }>("SELECT COUNT(*) n, MIN(created_at) t FROM site_requests WHERE project_id=? AND created_at>=?", projectId, mise);
  if (dem && dem.n > 0) return L(`Premier résultat : ton site a reçu ${dem.n} demande${dem.n > 1 ? "s" : ""} depuis sa mise en ligne.`, `First result: your site has received ${dem.n} request${dem.n > 1 ? "s" : ""} since going live.`);
  const vues = one<{ n: number }>("SELECT COALESCE(SUM(vues),0) n FROM visites WHERE project_id=? AND jour>=?", projectId, new Date(mise).toISOString().slice(0, 10))?.n ?? 0;
  if (vues > 0) return L(`Premier résultat : ${vues} page${vues > 1 ? "s" : ""} de ton site ${vues > 1 ? "ont été vues" : "a été vue"} depuis sa mise en ligne. La première demande n'est pas encore arrivée.`, `First result: ${vues} page view${vues > 1 ? "s" : ""} since going live. No request yet.`);
  return L("Ton site est en ligne depuis moins d'une semaine : aucune visite comptée pour l'instant.", "Your site has been live for less than a week: no visit counted yet.");
}

/** Les visites depuis hier, dites en clair : les pages de son site, ou les visites de sa boutique reliée. */
function visitesDites(projectId: string, n: number): string {
  if (!n) return L(" Aucune visite comptée depuis hier.", " No visit counted since yesterday.");
  return estUneBoutique(projectId) ? L(` ${n} visite${n > 1 ? "s" : ""} de ta boutique depuis hier.`, ` ${n} visit${n > 1 ? "s" : ""} to your store since yesterday.`)
    : L(` ${n} page${n > 1 ? "s" : ""} de ton site ${n > 1 ? "ont été vues" : "a été vue"} depuis hier.`, ` ${n} page${n > 1 ? "s" : ""} of your site viewed since yesterday.`);
}

/** `sauf` : ce qui est déjà écrit à côté, dans son plan du mois (choses-a-faire.ts). */
export async function journeePrete(p: Project, at = now(), o: { construit?: boolean; sauf?: string[] } = {}): Promise<JourneePrete> {
  const tz = p.settings.timezone || "Europe/Paris";
  const ymd = formatInTimeZone(at, tz, "yyyy-MM-dd");
  const hier = jourAvant(ymd);
  // Depuis hier matin jusqu'à maintenant : les demandes et les commandes de la veille et du jour.
  const lues = await mesuresDuProjet(p, hier, ymd, debutDuJour(hier, tz), at), visites = lues.find((c) => c.cle === "visites" && c.valeur != null), vendu = lues.find((c) => c.cle === "vendus")?.texte;
  // Ses visites aussi, quand elles se comptent ; sans compteur, la journée n'en parle pas (le point du mois, lui, dit pourquoi).
  const chiffres = lues.filter((c) => c.cle === "demandes" || c.cle === "commandes" || c === visites);
  const premier = premierResultat(p.id, at);
  const lus = chiffres.filter((c) => c.valeur != null && !(c === visites && premier)).map((c) => c === visites
    ? visitesDites(p.id, c.valeur!) : c.cle === "demandes"
    ? (c.valeur ? L(` ${c.valeur} demande${c.valeur! > 1 ? "s" : ""} reçue${c.valeur! > 1 ? "s" : ""} depuis hier.`, ` ${c.valeur} request${c.valeur! > 1 ? "s" : ""} since yesterday.`) : L(" Aucune demande depuis hier.", " No request since yesterday."))
    : (c.valeur ? L(` ${c.valeur} commande${c.valeur! > 1 ? "s" : ""} depuis hier${vendu ? ` : ${vendu}` : ""}.`, ` ${c.valeur} order${c.valeur! > 1 ? "s" : ""} since yesterday${vendu ? `: ${vendu}` : ""}.`) : L(" Aucune commande depuis hier.", " No order since yesterday."))).join("");
  const cal = readCalendar(p.id), demain = new Date(Date.parse(`${ymd}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  // Celles qu'il a datées lui-même dans l'onglet Publications font partie de la même journée que celles du calendrier de SINA.
  const siennes = publicationsDatees(p.id, tz, debutDuJour(demain, tz), at).map((r) => vueDeLaDatee(p.id, r, at));
  const deSina = new Set((cal?.entries ?? []).map((e) => e.ref));
  const aValider = all<{ id: string }>("SELECT id FROM posts WHERE project_id=? AND engine='v2' AND status='review' AND scheduled_at>=? AND scheduled_at<?", p.id, debutDuJour(ymd, tz), debutDuJour(demain, tz)).filter((x) => !deSina.has(x.id)).length;
  const attend = aValider ? L(` ${aValider} publication${aValider > 1 ? "s" : ""} prévue${aValider > 1 ? "s" : ""} aujourd'hui attend${aValider > 1 ? "ent" : ""} ton accord.`, ` ${aValider} post${aValider > 1 ? "s" : ""} planned today ${aValider > 1 ? "are" : "is"} waiting for your approval.`) : "";
  const vise = objectifEnBref(p, at), objectif = vise && { phrase: vise.phrase, suite: vise.suite, atteint: vise.atteint };
  const suite = `${attend}${lus}${premier ? ` ${premier}` : ""}${vise ? ` ${vise.dit}` : ""}`;
  const aFaire = chosesAFaire(p, at, o), idee = o.construit === false ? null : (() => { try { return ideeDuJour(p, at); } catch (e) { logError("suivi:idee-du-jour", e); return null; } })();
  if (!cal && !siennes.length && !aValider) return { ymd, aPublier: [], aCorriger: [], enRetard: 0, aValider, aFaire, idee, objectif, chiffres, premierResultat: premier, vide: true, message: L(`Rien à publier aujourd'hui.${suite}`, `Nothing to post today.${suite}`) };
  const items = [...(cal ? calendarView(p, cal, {}, at).days.flatMap((d) => d.items) : []), ...siennes];
  const today = items.filter((i) => i.ymd === ymd && (i.status === "a_publier" || i.status === "en_retard")).sort((a, b) => a.time.localeCompare(b.time) || a.network.localeCompare(b.network));
  const enRetard = items.filter((i) => i.ymd < ymd && i.status === "en_retard").length;
  // Un seul avis sur une publication, celui de l'onglet Publications : celle qu'il retient n'est jamais annoncée prête.
  const aCorriger = today.flatMap((i) => {
    const postId = i.kind !== "publication" ? null : i.entryId.startsWith("post:") ? i.entryId.slice(5) : cal?.entries.find((e) => e.id === i.entryId)?.ref ?? null;
    const raison = postId ? checkPost(p, postId).blocking[0] : undefined;
    return postId && raison ? [{ entryId: i.entryId, postId, time: i.time, networkLabel: i.networkLabel, title: i.title, raison }] : [];
  });
  const retenues = new Set(aCorriger.map((x) => x.entryId));
  const aPublier = today.filter((i) => !retenues.has(i.entryId)).map(({ entryId, kind, time, network, networkLabel, format, action, title, copyText, files }) => ({ entryId, kind, time, network, networkLabel, format, action, title, copyText, files }));
  const late = enRetard ? L(` ${enRetard} publication${enRetard > 1 ? "s" : ""} des jours passés attend${enRetard > 1 ? "ent" : ""} encore.`, ` ${enRetard} post${enRetard > 1 ? "s" : ""} from past days still waiting.`) : "";
  const corrige = aCorriger.length ? L(` ${aCorriger.length} publication(s) d'aujourd'hui (est|sont) à corriger avant de partir.`, ` ${aCorriger.length} of today's post(s) (needs|need) fixing before going out.`) : "";
  const reste = { aCorriger: aCorriger.map(({ entryId: _e, ...x }) => x), enRetard, aValider, aFaire, idee, objectif, chiffres, premierResultat: premier };
  if (!aPublier.length) return { ymd, aPublier, ...reste, vide: !aCorriger.length, message: aCorriger.length ? `${corrige.trim()}${late}${suite}` : L(`Rien à publier aujourd'hui.${late}${suite}`, `Nothing to post today.${late}${suite}`) };
  const list = aPublier.map((x) => L(`${x.networkLabel} à ${heure(x.time)}`, `${x.networkLabel} at ${x.time}`)).join(L(", ", ", "));
  return {
    ymd, aPublier, ...reste, vide: false,
    message: L(`Ta journée est prête : ${aPublier.length} publication${aPublier.length > 1 ? "s" : ""} (${list}). L'image et le texte sont prêts : un geste pour publier.${corrige}${late}${suite}`, `Your day is ready: ${aPublier.length} post${aPublier.length > 1 ? "s" : ""} (${list}). Image and text are ready: one tap to post.${corrige}${late}${suite}`),
  };
}

/* ---------- Le point du mois (chiffres par le code, un seul appel en différé) ---------- */

export type Chiffre = Mesure;

/**
 * L'argent du mois, lu dans ses devis et ses factures (onglet Gestion) : encaissé, facturé, devis acceptés. Rien tant qu'il n'a
 * jamais émis de document : une ligne à zéro ne lui apprendrait rien.
 */
export function argentDuMois(projectId: string, month: string): Mesure[] {
  const docs = (() => { try { return chiffresDeGestion(projectId).documents.map((d) => d.valeur).filter((d) => d.numero); } catch { return []; } })();
  if (!docs.length) return [];
  const source = L("tes devis et factures dans le Studio", "your quotes and invoices in the Studio"), ce = (d: string | undefined) => !!d?.startsWith(month);
  const encaisse = encaisseEntre(projectId, `${month}-01`, dernierJour(month)) ?? 0;
  const factures = docs.filter((d) => d.type === "facture" && ce(d.date)), facture = factures.reduce((s, d) => s + somme(repartir(d)).ttc, 0);
  const acceptes = docs.filter((d) => d.type === "devis" && ce(d.date) && (d.decision === "accepte" || d.suite)).length;
  return [
    { cle: "encaisse", libelle: L("argent encaissé", "money received"), valeur: Math.round(encaisse) / 100, texte: euros(encaisse), source },
    { cle: "facture", libelle: L(factures.length > 1 ? `facturé, en ${factures.length} factures` : "facturé", "invoiced"), valeur: Math.round(facture) / 100, texte: euros(facture), source },
    { cle: "acceptes", libelle: L("devis du mois acceptés", "quotes accepted this month"), valeur: acceptes, source },
  ];
}

/**
 * Ce qui était prévu et ce qui est paru dans le mois, par contenu : la même déclinée sur deux réseaux n'en est qu'une. Celles qu'il a
 * datées et cochées lui-même dans l'onglet Publications comptent autant que celles du calendrier de SINA.
 */
export function publicationsDuMois(projectId: string, month: string, a: number, b: number): { prevues: number; parues: number } {
  const groupe = (id: string) => one<{ g: string }>("SELECT COALESCE(group_id,id) g FROM posts WHERE id=?", id)?.g ?? id;
  const lire = (sql: string) => all<{ g: string }>(`SELECT DISTINCT COALESCE(group_id,id) g FROM posts WHERE project_id=? AND ${sql}`, projectId, a, b).map((x) => x.g);
  const cases = (readCalendar(projectId)?.entries ?? []).filter((e) => e.kind === "publication" && e.ymd.startsWith(month));
  const parues = new Set([...cases.filter((e) => e.status === "publie").map((e) => groupe(e.ref)), ...lire("status='published' AND published_at>=? AND published_at<?")]);
  return { parues: parues.size, prevues: new Set([...cases.map((e) => groupe(e.ref)), ...lire("status IN ('review','approved','scheduled','publishing','published') AND scheduled_at>=? AND scheduled_at<?"), ...parues]).size };
}

/** Les chiffres du mois, comptés par le code, chacun avec sa source ; ceux que le Studio ne peut pas lire sont dits « non disponible ». */
export async function chiffresDuMois(p: Project, month: string): Promise<Chiffre[]> {
  const tz = p.settings.timezone || "Europe/Paris";
  const [a, b] = bornesDuMois(month, tz);
  const { prevues, parues } = publicationsDuMois(p.id, month, a, b), reseaux = ceQuiMarche(p.id, a, b);
  const creees = one<{ n: number }>("SELECT COUNT(*) n FROM posts WHERE project_id=? AND media != '[]' AND created_at>=? AND created_at<?", p.id, a, b)?.n ?? 0;
  const spent = one<{ c: number }>("SELECT COALESCE(SUM(cost),0) c FROM ai_calls WHERE project_id=? AND created_at>=? AND created_at<?", p.id, a, b)?.c ?? 0;
  const pct = budgetPctOf(p.userId, spent, p.id);
  const avis = avisRecus(p.id, a, b);
  const cal_ = L("ton calendrier et tes publications dans le Studio", "your calendar and posts in the Studio");
  return [
    { cle: "prevues", libelle: L("publications prévues dans le mois", "posts planned this month"), valeur: prevues, source: cal_ },
    { cle: "publiees", libelle: L("publications parues", "posts published"), valeur: parues, source: cal_ },
    { cle: "creees", libelle: L("publications créées ce mois", "posts created this month"), valeur: creees, source: L("tes publications dans le Studio", "your posts in the Studio") },
    ...(await mesuresDuProjet(p, `${month}-01`, dernierJour(month), a, b)),
    ...argentDuMois(p.id, month),
    { cle: "budget", libelle: L("part du budget d'IA du mois utilisée (en %)", "share of the month's AI budget used (%)"), valeur: pct == null ? null : Math.round(pct), ...(pct == null ? { raison: L("non disponible : budget du mois inconnu", "not available: month budget unknown") } : { source: L("compteur du Studio", "Studio counter") }) },
    reseaux.vues != null
      ? { cle: "personnes", libelle: L("vues sur tes réseaux", "views on your networks"), valeur: reseaux.vues, source: L(`les chiffres que tu as notés sur ${reseaux.mesurees} publication(s)`, `the figures you noted on ${reseaux.mesurees} post(s)`) }
      : { cle: "personnes", libelle: L("vues sur tes réseaux", "views on your networks"), valeur: null, raison: L("non disponible : tes réseaux ne sont pas reliés au Studio. Note leurs chiffres sous tes publications parues, je les compterai", "not available: your networks aren't connected to the Studio. Note their figures under your published posts and I'll count them") },
    ...(avisInterdits(p.id) ? [] : [avis != null
      ? { cle: "avis", libelle: L("avis reçus", "reviews received"), valeur: avis, source: L("les avis que tu as collés ou notés dans ton carnet", "the reviews you pasted or noted in your address book") }
      : { cle: "avis", libelle: L("avis reçus", "reviews received"), valeur: null, raison: L("non disponible : Google n'est pas relié au Studio. Colle-moi un avis reçu, ou note-le dans ton carnet, et je les compterai", "not available: Google isn't connected to the Studio. Paste me a review, or note it in your address book, and I'll count them") }]),
  ];
}

/** Le mois est-il bon ou faible ? Décidé par le code, jamais par l'IA, avec sa raison. */
export type EtatDuMois = { etat: "premier" | "bon" | "faible"; raison: string };
const v = (c: Chiffre[], k: string) => c.find((x) => x.cle === k)?.valeur ?? null;
const resultat = (c: Chiffre[]) => { const d = v(c, "demandes"), o = v(c, "commandes"); return d == null && o == null ? null : (d ?? 0) + (o ?? 0); };

export function etatDuMois(chiffres: Chiffre[], precedent: Chiffre[] | null): EtatDuMois {
  const r = resultat(chiffres), r0 = precedent ? resultat(precedent) : null;
  if (r != null && r0 != null) {
    if (r > 0 && r >= r0) return { etat: "bon", raison: L(`demandes et commandes : ${r}, contre ${r0} le mois d'avant`, `requests and orders: ${r}, against ${r0} the month before`) };
    return { etat: "faible", raison: L(`demandes et commandes : ${r}, contre ${r0} le mois d'avant`, `requests and orders: ${r}, against ${r0} the month before`) };
  }
  // Ni demande ni commande lisible, mais des factures : c'est l'argent encaissé qui dit le mois.
  const e = v(chiffres, "encaisse"), e0 = precedent ? v(precedent, "encaisse") : null, dit = (c: Chiffre[]) => c.find((x) => x.cle === "encaisse")?.texte ?? "";
  if (r == null && e != null && e0 != null) return { etat: e > 0 && e >= e0 ? "bon" : "faible", raison: L(`argent encaissé : ${dit(chiffres)}, contre ${dit(precedent!)} le mois d'avant`, `money received: ${dit(chiffres)}, against ${dit(precedent!)} the month before`) };
  const prev = v(chiffres, "prevues") ?? 0, pub = v(chiffres, "publiees") ?? 0;
  if (!precedent && r == null && !prev) return { etat: "premier", raison: L("premier mois : rien encore à comparer", "first month: nothing to compare yet") };
  if (r != null && r > 0) return { etat: "bon", raison: L(`${r} demande${r > 1 ? "s" : ""} ou commande${r > 1 ? "s" : ""} ce mois`, `${r} request(s) or order(s) this month`) };
  if (prev && pub / prev >= 0.8) return { etat: "bon", raison: L(`${pub} publications parues sur ${prev} prévues`, `${pub} of ${prev} planned posts published`) };
  return { etat: "faible", raison: r === 0 ? L("aucune demande ni commande ce mois", "no request or order this month") : L(`${pub} publications parues sur ${prev} prévues`, `${pub} of ${prev} planned posts published`) };
}

/** Les trois lignes en tête du point : les trois chiffres qui comptent le plus, chacun avec sa source. */
export function troisLignes(chiffres: Chiffre[]): string[] {
  const ordre = ["commandes", "montant", "encaisse", "demandes", "facture", "visites", "publiees", "creees", "prevues"];
  const lus = ordre.map((k) => chiffres.find((c) => c.cle === k)).filter((c): c is Chiffre => !!c && c.valeur != null);
  // Ce qui s'est vendu vient en plus, juste après les commandes et leur montant.
  const vendus = chiffres.find((c) => c.cle === "vendus"), tete = lus.slice(0, 3);
  if (vendus) tete.splice(tete.filter((c) => c.cle === "commandes" || c.cle === "montant").length, 0, vendus);
  return tete.map((c) => `${c.libelle} : ${c.texte ?? c.valeur}${c.source ? ` (${c.source})` : ""}`);
}

/** Ce que SINA a fait pour lui ce mois, compté par le code. */
export function travailDuMois(chiffres: Chiffre[]): string[] {
  const out: string[] = [];
  const c = v(chiffres, "creees"), pr = v(chiffres, "prevues");
  if (c) out.push(L(`${c} publication${c > 1 ? "s" : ""} créée${c > 1 ? "s" : ""}`, `${c} post${c > 1 ? "s" : ""} created`));
  if (pr) out.push(L(`${pr} publication${pr > 1 ? "s" : ""} prévue${pr > 1 ? "s" : ""} au calendrier`, `${pr} post${pr > 1 ? "s" : ""} planned`));
  return out;
}

/** L'ordre du point (recherche 08, 7.2) : un mois faible ne s'ouvre jamais sur la liste du travail fait. */
export const ordreDuPoint = (e: EtatDuMois["etat"]): ("lignes" | "raison" | "bilan" | "mieux" | "actions" | "travail")[] =>
  e === "faible" ? ["lignes", "raison", "bilan", "actions", "mieux", "travail"] : ["lignes", "travail", "bilan", "mieux", "actions"];

export const PointDuMoisSchema = z.object({
  bilan: z.string().min(40).max(900),
  mieux: z.string().max(400).default(""),
  actions: z.array(z.string().min(10).max(240)).length(3),
});
export type PointDuMois = {
  month: string; chiffres: Chiffre[]; empreinte: string; ecrit: z.infer<typeof PointDuMoisSchema> | null; appel: boolean; at: number;
  /** Son site, relu en entier par le code ce mois-ci (engagement 5) : ce qui est à corriger, et l'amélioration proposée. */
  relecture?: RelectureEnBref;
  /** Bon ou faible, dit par le code ; l'ordre d'affichage en découle ; les trois lignes et le travail sont écrits par le code. */
  etat?: EtatDuMois; ordre?: ReturnType<typeof ordreDuPoint>; lignes?: string[]; travail?: string[];
  /** Les choses les plus utiles à faire ce jour-là, trouvées par le code (sans texte de SINA, c'est ce que montre le point). */
  aFaire?: ChoseAFaire[];
  /** L'objectif du mois : atteint ou non, et pourquoi, avec des faits comptés. Absent : il n'en avait pas. */
  objectif?: BilanObjectif | null;
  /** Ce qui revient dans les demandes, les devis et les avis collés ; les messages y sont par numéro, relus à l'affichage. */
  revient?: (CeQuiRevient & { mois: 1 | 3 }) | null;
  /** Ce qui a le mieux marché, compté par le code : chaque ligne avec le geste qui la prolonge. Vide : rien d'assez mesuré pour le dire. */
  reussites?: Reussite[];
  /** Trois actions au plus pour le mois qui commence, choisies par le code, chacune avec son geste. */
  actions?: ActionDuMois[];
};
export type ActionDuMois = { texte: string; demande: string; onglet?: string; /** Trouvée dans son projet (choses-a-faire.ts) : elle se relit chaque jour. */ cle?: string };
/** Ce que ses clients demandent, ce qui a marché et se refait, puis le plus utile de son projet : trois, jamais une de plus, jamais deux fois la même. */
export function actionsDuMois(o: { revient: CeQuiRevient | null; reussites: readonly Reussite[]; aFaire: readonly ChoseAFaire[] }): ActionDuMois[] {
  const s = o.revient?.sujets[0], r = o.reussites[0], maj = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const refaire = r && { publication: L("Refais ce qui a marché : une publication dans le même esprit que la plus vue.", "Repeat what worked: a post in the same spirit as the most viewed one."), page: L("Mets à profit la page la plus regardée de ton site : une photo, une phrase, un bouton de plus.", "Make the most of your most viewed page: one more photo, sentence or button."), vente: L("Mets en avant ce qui se vend le mieux, sur ton site et dans tes publications.", "Feature your best seller, on your site and in your posts.") }[r.cle];
  return [
    ...(s ? [{ texte: L(`${maj(s.nom)} : ${s.propose}`, `${maj(s.nom)}: ${s.propose}`), demande: s.demande }] : []), ...(r ? [{ texte: refaire!, demande: r.demande }] : []),
    ...o.aFaire.map((x) => ({ cle: x.cle, texte: x.texte, demande: x.demande, ...(x.onglet ? { onglet: x.onglet } : {}) })),
  ].slice(0, 3);
}
const garderLePoint = (projectId: string, point: PointDuMois) => run("INSERT INTO syna_points_du_mois(project_id,month,empreinte,point_json,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(project_id,month) DO UPDATE SET empreinte=excluded.empreinte,point_json=excluded.point_json,updated_at=excluded.updated_at", projectId, point.month, point.empreinte, JSON.stringify(point), point.at);

/** Nombres écrits par l'IA absents des chiffres comptés : un bilan qui en contient est refusé (rien d'inventé). `phrases` : celles que le code a composées. */
export function nombresInventes(texte: string, chiffres: Chiffre[], month?: string, phrases: string[] = []): string[] {
  const permis = new Set([...chiffres.flatMap((c) => (c.valeur == null ? [] : [String(c.valeur), ...(c.texte?.match(/\d+(?:[.,]\d+)?/g) ?? [])])), ...(month ? [month.slice(0, 4), String(Number(month.slice(5, 7)))] : []), ...phrases.flatMap((x) => [...x.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => m[0]))]);
  // Les devises et les noms de chiffres portent parfois un nombre (« 2 », « 3 ») : seuls les nombres hors chiffres comptés sont refusés.
  return [...texte.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => m[0]).filter((n) => !permis.has(n.replace(",", ".")) && !permis.has(n));
}

export const POINT_DU_MOIS_SYSTEM = `Tu es SINA, l'assistante du Studio. Tu écris le point du mois d'un client, en français simple, au tutoiement, sans un mot d'anglais. Tu n'utilises QUE les chiffres donnés, tels quels ; un chiffre « non disponible » est dit non disponible, jamais deviné. Aucun autre nombre. Le code te dit si le mois est BON ou FAIBLE, avec sa raison. bilan : ce qui s'est passé ce mois, en trois ou quatre phrases ; un mois FAIBLE s'ouvre sur le chiffre honnête et sa raison, puis ce qu'on change, sans enjoliver et sans longue liste de travail. mieux : ce qui a le mieux marché et pourquoi, seulement pour un mois BON et si les chiffres le montrent (sinon vide). Jamais une moyenne d'autres entreprises présentée comme une promesse. actions : trois actions précises pour le mois prochain, que le client accepte d'un clic. Réponse : uniquement le JSON demandé.`;

/** Remplaçable par les essais (aucun appel réel). */
export const pointDuMoisDeps: { ecrire?: (prompt: string, usageKey: string) => Promise<unknown> } = {};

export function pointEnregistre(projectId: string, month: string): PointDuMois | null {
  const r = one<{ point_json: string }>("SELECT point_json FROM syna_points_du_mois WHERE project_id=? AND month=?", projectId, month);
  return r ? json<PointDuMois | null>(r.point_json, null) : null;
}
/** La relecture de son site n'empêche jamais son point du mois : en panne, elle manque, et le reste arrive. */
const siteRelu = async (p: Project, at?: number): Promise<RelectureEnBref | null> => { try { const r = await import("../sites/relecture"); return r.relectureEnBref(await r.relectureDuMois(p, { at })); } catch (e) { logError("point-du-mois:relecture", e, { projectId: p.id }); return null; } };

/**
 * Le point du mois. `ia` faux : composé par le code seul, aucun appel. Sinon : aucun appel si l'empreinte des chiffres n'a pas
 * changé depuis le dernier point enregistré (le point gardé est rendu tel quel), et UN appel au modèle le plus fort, en
 * différé. Le point du code est gardé d'abord : un texte refusé ou un appel en panne ne laisse jamais le client sans son point.
 */
export async function pointDuMois(p: Project, month: string, o: { jobId?: string | null; at?: number; ia?: boolean } = {}): Promise<PointDuMois> {
  const chiffres = await chiffresDuMois(p, month);
  const moisAvant = moisDecale(month, -1);
  const precedent = pointEnregistre(p.id, moisAvant)?.chiffres ?? null;
  const etat = etatDuMois(chiffres, precedent);
  const lignes = troisLignes(chiffres), travail = travailDuMois(chiffres), ordre = ordreDuPoint(etat.etat);
  const objectif = await cloreObjectif(p, month, { at: o.at, visites: { ici: v(chiffres, "visites"), avant: precedent ? v(precedent, "visites") : null } });
  const lu = ceQuiRevientDuMois(p, month), revient = lu.sujets.length ? lu : null;
  const reussites = (() => { try { return ceQuiAMarche(p, month, chiffres); } catch (e) { logError("suivi:ce-qui-a-marche", e); return []; } })();
  const empreinte = stableHash("point-du-mois-2", { month, chiffres: chiffres.map((c) => [c.cle, c.valeur]), etat: etat.etat, ...(objectif ? { objectif: [objectif.phrase, ...objectif.faits] } : {}), ...(revient ? { revient: revient.sujets.map((s) => [s.cle, s.messages]) } : {}), ...(reussites.length ? { reussites: reussites.map((x) => x.phrase) } : {}) });
  const before = pointEnregistre(p.id, month);
  if (before && before.empreinte === empreinte && (before.ecrit || o.ia === false)) return { ...before, appel: false };
  const aFaire = chosesAFaire(p, o.at ?? now());
  const parLeCode: PointDuMois = { month, chiffres, empreinte, ecrit: null, appel: false, at: o.at ?? now(), etat, ordre, lignes, travail, aFaire, objectif, revient, reussites, actions: actionsDuMois({ revient, reussites, aFaire }) };
  garderLePoint(p.id, parLeCode);
  const relu = await siteRelu(p, o.at);
  if (relu) { parLeCode.relecture = relu; garderLePoint(p.id, parLeCode); }
  if (o.ia === false) return parLeCode;
  const avant = precedent ? `\nMOIS D'AVANT (${moisAvant}) :\n${precedent.filter((c) => c.valeur != null).map((c) => `- ${c.libelle} : ${c.valeur}`).join("\n")}` : "";
  // Ce que le code a conclu de l'objectif et des demandes : SINA l'explique, elle ne le recompte pas. Jamais le texte des messages.
  const dits = [...(objectif ? [`OBJECTIF QU'IL AVAIT FIXÉ (jugé par le code) : ${objectif.phrase}`, ...objectif.faits.map((x) => `- ${x}`)] : []), ...(revient ? ["CE QUI REVIENT DANS LES DEMANDES REÇUES (compté par le code) :", ...revient.sujets.map((s) => `- ${s.nom} : ${s.personnes} personnes`)] : []), ...(reussites.length ? ["CE QUI A LE MIEUX MARCHÉ (compté par le code) :", ...reussites.map((x) => `- ${x.phrase}`)] : [])];
  const prompt = `MOIS : ${month}\nÉTAT (dit par le code) : ${etat.etat === "faible" ? "FAIBLE" : etat.etat === "bon" ? "BON" : "PREMIER MOIS"} — ${etat.raison}\nCHIFFRES (comptés par le Studio, avec leur source) :\n${chiffres.map((c) => `- ${c.libelle} : ${c.texte ?? c.valeur ?? c.raison}${c.source ? ` (${c.source})` : ""}`).join("\n")}${avant}${dits.length ? `\n${dits.join("\n")}` : ""}\n\nRéponds { "bilan": "…", "mieux": "…", "actions": ["…", "…", "…"] }.`;
  const usageKey = `point-du-mois:${p.id}:${month}:${empreinte}`;
  const raw = pointDuMoisDeps.ecrire
    ? await pointDuMoisDeps.ecrire(prompt, usageKey)
    : await (await import("../ai/llm")).llmJson({ task: "strategy", userId: p.userId, projectId: p.id, jobId: o.jobId ?? null, deferred: true, teteUnique: true, system: POINT_DU_MOIS_SYSTEM, promptKey: "syna-point-du-mois-2", prompt, maxTokens: 3000, maxOutputTokens: 16000, usageKey, routing: { difficulty: "complex", prefer: { provider: "anthropic", model: TEXT_MODEL_BY_TIER.strong, effort: "medium" } } }, PointDuMoisSchema);
  const parsed = PointDuMoisSchema.parse(raw);
  // Un mois faible n'a pas de « ce qui a le mieux marché » : rien à enjoliver.
  const ecrit = etat.etat === "faible" ? { ...parsed, mieux: "" } : parsed;
  const inventes = nombresInventes([ecrit.bilan, ecrit.mieux, ...ecrit.actions].join(" "), [...chiffres, ...(precedent ?? [])], month, dits);
  if (inventes.length) throw new Error(L(`Point du mois refusé : nombres absents des chiffres comptés (${inventes.join(", ")}).`, `Monthly report refused: numbers not in the counted figures (${inventes.join(", ")}).`));
  const point: PointDuMois = { ...parLeCode, ecrit, appel: true };
  garderLePoint(p.id, point);
  return point;
}

/**
 * L'horaire du point du mois : à partir du 1er du mois, 8 h (heure du client), une tâche de fond par projet avec un
 * forfait actif et une vie dans le Studio (un calendrier, un site publié, une boutique reliée, une publication validée, un devis ou une facture),
 * pour le mois écoulé. Une seule par mois (clé d'unicité) ; un
 * projet sans forfait n'en reçoit aucune (aucun appel à l'IA sans abonnement). Un projet né après la fin de ce mois-là n'a rien à en lire :
 * son premier point est celui du mois où il est arrivé (23 décembre 2026, un client du 23 décembre recevait un « point de novembre » à zéro).
 */
export function planifierPointsDuMois(at = now(), deps: { enqueue?: (i: { userId: string; projectId: string; type: string; label: string; payload: unknown; idempotencyKey: string }) => unknown; plan?: (projectId: string) => unknown } = {}): number {
  // Composé par le code, il est gratuit : il part toujours. Le texte de SINA, lui, attend « 1 » dans `suivi.pointDuMois`.
  const ia = suiviAllume("pointDuMois");
  let n = 0;
  ensureSiteTables();
  const table = (nom: string) => !!one("SELECT 1 FROM sqlite_master WHERE name=?", nom);
  const rows = all<{ id: string; user_id: string; settings_json: string; created_at: number }>("SELECT p.id, p.user_id, p.settings_json, p.created_at FROM projects p WHERE EXISTS (SELECT 1 FROM syna_calendars c WHERE c.project_id=p.id) OR EXISTS (SELECT 1 FROM site_publications s WHERE s.project_id=p.id) OR EXISTS (SELECT 1 FROM posts x WHERE x.project_id=p.id AND x.status IN ('approved','published')) OR EXISTS (SELECT 1 FROM project_connections pc JOIN connections c ON c.id=pc.connection_id WHERE pc.project_id=p.id AND c.provider='shopify' AND c.status='active')"
    + (table("gestion_fiches") ? " OR EXISTS (SELECT 1 FROM gestion_fiches g WHERE g.project_id=p.id AND g.groupe='document')" : "") + (table("platform_stores") ? " OR EXISTS (SELECT 1 FROM platform_stores s WHERE s.project_id=p.id)" : ""));
  for (const r of rows) {
    const tz = json<{ timezone?: string }>(r.settings_json, {}).timezone || "Europe/Paris";
    if (Number(formatInTimeZone(at, tz, "H")) < 8) continue;
    const month = moisDecale(formatInTimeZone(at, tz, "yyyy-MM"), -1);
    if (r.created_at >= bornesDuMois(month, tz)[1]) continue;
    const deja = pointEnregistre(r.id, month);
    if (deja && (deja.ecrit || !ia)) continue;
    const plan = (deps.plan ?? projectPlan)(r.id);
    if (!plan) continue;
    (deps.enqueue ?? enqueue)({ userId: r.user_id, projectId: r.id, type: "syna.point-du-mois", label: L(`Le point du mois (${moisEnClair(month)})`, `Monthly report (${moisEnClair(month)})`), payload: { month }, idempotencyKey: `point-du-mois:${r.id}:${month}` });
    n++;
  }
  return n;
}

/** La tâche de fond du point du mois. */
export async function runPointDuMoisJob(ctx: { job: { id: string; project_id: string | null }; payload: { month?: string } }): Promise<{ month: string; appel: boolean }> {
  const { loadProject, notify } = await import("../projects");
  const month = String(ctx.payload.month ?? "");
  if (!ctx.job.project_id || !/^\d{4}-\d{2}$/.test(month)) throw new Error("point du mois : projet ou mois manquant");
  const p = loadProject(ctx.job.project_id), ia = suiviAllume("pointDuMois"), deja = !!pointEnregistre(p.id, month);
  // Une tâche mise en file avant l'extinction n'appelle rien : le point se compose sans le texte de SINA.
  // Le texte de SINA en panne ou refusé ne le prive de rien : le point du code, déjà gardé, lui est annoncé et envoyé ; la panne reste visible ensuite.
  let panne: unknown = null;
  const point = await pointDuMois(p, month, { jobId: ctx.job.id, ia }).catch((e) => { const garde = ia ? pointEnregistre(p.id, month) : null; if (!garde) throw e; panne = e; return garde; });
  if (point.appel || !deja) notify(p.userId, p.id, L(`Ton point du mois est prêt : ${moisEnClair(month)}`, `Your monthly report is ready: ${moisEnClair(month)}`), [point.objectif?.phrase, ...(point.lignes ?? [])].filter(Boolean).join("\n"), "info");
  // Envoyé aussi par e-mail, une seule fois : le texte de SINA arrivé plus tard ne le renvoie pas.
  if (!deja) await (await import("../suivi/courriel-du-point")).envoyerLePoint({ id: p.id, userId: p.userId, name: p.brand?.name || p.name }, point);
  if (panne) throw panne;
  return { month: point.month, appel: point.appel };
}

/** Points du mois enregistrés d'un projet (les plus récents d'abord). */
export const pointsDuMois = (projectId: string) => all<{ point_json: string }>("SELECT point_json FROM syna_points_du_mois WHERE project_id=? ORDER BY month DESC", projectId).map((r) => json<PointDuMois | null>(r.point_json, null)).filter((x): x is PointDuMois => !!x);

/**
 * Le point garde les chiffres de son mois. Ce qu'il propose de faire et ce qu'il dit de son site, eux, sont ceux d'aujourd'hui : une facture
 * réglée ou un site mis en ligne depuis n'y sont plus demandés, et la phrase sur son site est celle de sa dernière relecture.
 */
async function pointAujourdhui(p: Project, point: PointDuMois, at: number): Promise<PointDuMois> {
  const ici = new Map(chosesAFaire(p, at, { max: 40 }).map((x) => [x.cle, x]));
  const encore = <T extends { cle?: string }>(l: T[] | undefined) => l?.flatMap((x) => { if (!x.cle) return [x]; const y = ici.get(x.cle); return y ? [{ ...x, texte: y.texte, demande: y.demande, onglet: y.onglet ?? undefined }] : []; });
  const relue = point.relecture ? await import("../sites/relecture").then((r) => r.relectureEnBref(r.derniereRelecture(p.id))).catch(() => null) : null;
  return { ...point, ...(point.actions ? { actions: encore(point.actions) } : {}), ...(point.aFaire ? { aFaire: point.aFaire.flatMap((x) => ici.get(x.cle) ?? []) } : {}), ...(relue ? { relecture: relue } : {}) };
}

/** Ce que le tableau de bord montre après la construction : la journée, l'objectif du mois, et le dernier point s'il existe. */
export type SuiviVue = { journee: JourneePrete | null; point: PointDuMois | null; objectif: ObjectifVue | null; /** Ce qui revient dans les demandes du dernier point, avec les messages d'origine. */ revient: SujetVu[] };
export async function suiviDuProjet(projectId: string, at = now()): Promise<SuiviVue | null> {
  try {
    const { loadProject } = await import("../projects");
    const p = loadProject(projectId), fil = journeyDuProjet(projectId), construit = !fil || !!fil.j.delivery || currentStep(fil.j) >= 9;
    // L'objectif d'abord : la journée redit le compte qu'il vient de relire. Pendant la création, on n'en propose pas.
    const vu = await objectifDuProjet(p, at).catch((e) => { logError("suivi:objectif", e); return null; }), objectif = vu && (construit || vu.fixe) ? vu : null;
    const sauf = (objectif?.fixe?.plan ?? []).flatMap((a) => (a.etat === "a_faire" && DANS_LA_JOURNEE[a.cle] ? [DANS_LA_JOURNEE[a.cle]] : []));
    const lue = suiviAllume("journee") ? await journeePrete(p, at, { construit, sauf }) : null, garde = pointsDuMois(projectId)[0] ?? null, point = garde && await pointAujourdhui(p, garde, at);
    // Pendant que son projet se monte, la journée n'apparaît que si elle a quelque chose à dire.
    const journee = lue && !construit && lue.vide && !lue.enRetard && !lue.aValider && !lue.aFaire.length ? null : lue;
    return journee || point || objectif ? { journee, point, objectif, revient: point?.revient ? avecLesMessages(p, point.revient) : [] } : null;
  } catch { return null; }
}
