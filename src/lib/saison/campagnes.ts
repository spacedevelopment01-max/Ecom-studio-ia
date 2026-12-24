/**
 * LA CAMPAGNE DE SAISON, PRÊTE À LANCER (23 décembre 2026), engagement 3 de la référence (partie 14) : « Trois semaines avant
 * chacun, elle prépare d'elle-même la campagne complète : publications, mise en avant sur le site, texte de l'offre s'il en veut
 * une, publicité préparée si son forfait la comprend. Elle la lui présente ; il accepte, retouche ou refuse. »
 *
 * Ce qui se prépare seul, c'est le PLAN ENTIER, fait par le code : aucun appel à l'IA. Écrire et créer les images part d'un geste
 * vers SINA, qui montre sa carte de prix comme d'habitude.
 *
 * CE QUI EST GARDÉ, CE QUI EST LU. La base ne garde que ce qu'il a décidé (accepté, refusé, ses jours, son offre, ce qui est fait
 * sur son site). « Prête » et « passée » ne s'enregistrent jamais : elles se lisent chaque fois dans ses vraies publications et sur
 * le calendrier. Une publication supprimée, et la campagne n'est plus prête.
 */
import { formatInTimeZone } from "date-fns-tz";
import { all, id, json, logError, now, one, run } from "../db";
import { HttpError } from "../auth";
import { L, runWithLang, userLang } from "../i18n-server";
import { lienAffiche } from "../imprimes/lien";
import { strategyVisibilitySql } from "../marketing-strategy/visibility";
import { planOfProject } from "../plan-gates";
import { PLANS } from "../plans";
import { loadProject, notify, type Project } from "../projects";
import { editPostV2 } from "../social-v2/engine";
import { atZoned } from "../social-v2/planner";
import { checkPost } from "../social-v2/quality";
import type { Moment as DecorDuCiel } from "../ciel/moments";
import { moveEntry, readCalendar } from "../syna-agent/calendar";
import { plat } from "../syna-agent/faits-a-montrer";
import { journeyDuProjet } from "../syna-agent/fiche";
import { currentStep } from "../syna-agent/journey";
import { activiteDe } from "../syna-agent/metiers";
import { paysDuProjet } from "../syna-agent/pays-du-projet";
import { avecArticle, contient, GENRES, jourPlus, JOURS_AVANT, joursPrevus, metierDe, numeroDuJour, occasions, quandEnClair, rolesDe, type CleMoment, type DateALui, type MomentDeSaison, type Occasion, type Phrase } from "./moments";

export type EtatDePublication = "a_creer" | "en_creation" | "a_valider" | "a_placer" | "a_corriger" | "datee" | "publiee";
export type PublicationPrevue = {
  n: 1 | 2 | 3; titre: string; quoi: string;
  /** Le jour prévu, ou le vrai jour de sa publication quand elle est datée. */
  jour: string; etat: EtatDePublication;
  /** Les jours permis, entre ses deux voisines ; `null` : elle est publiée, ou il n'y a plus de place. */
  bornes: { du: string; au: string } | null;
  post?: { id: string; titre: string };
  /** Pourquoi le Studio la retient (`a_corriger`). */
  raison?: string;
  /** Son jour est passé et rien n'est parti. */
  passee?: true;
  /** Le premier jour où le calendrier de son forfait permet de la poser. */
  poseeDes?: string;
};
export type EtatDeCampagne = "proposee" | "en_preparation" | "prete" | "refusee" | "passee";
export type CampagneDeSaison = {
  cle: string; moment: CleMoment; etat: EtatDeCampagne;
  nom: string; /** « la Saint-Valentin », dans une phrase. */ leMoment: string; titre: string; debut: string; /** Son dernier jour. */ fin: string; quand: string; /** Jours avant le moment (0 : aujourd'hui ; négatif : commencé). */ dans: number;
  pourquoi: string; avant: string;
  publications: PublicationPrevue[];
  site: { quoi: string; etat: "a_faire" | "fait" | "a_remettre" | "remis"; demande: string };
  offre: { question: string; exemple: string; /** Ses mots ; `null` : il n'en veut pas ; absent : pas encore répondu. */ reponse?: string | null };
  publicite: { comprise: boolean; dit: string; demande: string };
  /** Son affiche à imprimer, déjà à son moment, à sa date et à son offre : l'adresse qui l'ouvre dans « Imprimés ». */
  affiche: string;
  /** Ce qu'il envoie à SINA d'un geste. */
  demande: string;
  /** Le mot du ciel pendant le décor de ce moment : « Noël : ta campagne est prête ». */
  ciel: { decor: DecorDuCiel; texte: string } | null;
};
/** Un grand moment encore loin, et le jour où SINA en présentera la campagne. */
export type MomentAVenir = { cle: string; nom: string; leMoment: string; quand: string; presentee: string; /** Une date qu'il a ajoutée : il peut la retirer. */ aLui?: string };
/** Un moment tout proche qui n'a pas sa campagne : il l'a refusée (il peut changer d'avis), ou sa date à lui est trop proche pour la préparer. */
export type MomentDeCote = MomentAVenir & { etat: "refusee" | "trop_tard" };
export type SaisonDuProjet = {
  /** Celles d'aujourd'hui, la plus pressée d'abord. */
  campagnes: CampagneDeSaison[];
  /** La suite de son calendrier : les prochains grands moments de son métier, et ses dates à lui. */
  calendrier: MomentAVenir[];
  /** Ceux d'ici trois semaines qui restent sans campagne, avec la raison ; absent quand il n'y en a pas. */
  deCote?: MomentDeCote[];
  /** `inconnu` : rien à proposer sans ses dates à lui ; `reserve` : santé, droit, funéraire, jamais de campagne. */
  metier: "connu" | "inconnu" | "reserve";
};

const dit = (x: Phrase) => L(x[0], x[1]);
const sans = <T,>(f: () => T, sinon: T): T => { try { return f(); } catch { return sinon; } };
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const leMoment = (mo: MomentDeSaison) => L(avecArticle(mo), mo.nom[1]), titreDe = (mo: MomentDeSaison) => L(`Ta campagne ${mo.de}`, `Your ${mo.nom[1]} campaign`);
const jourDit = (ymd: string) => new Intl.DateTimeFormat(L("fr-FR", "en-GB"), { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${ymd}T12:00:00Z`)).replace(/\b1 /, L("1er ", "1 "));

// ---------------------------------------------------------------------------------------------- ce qu'il a décidé

type Donnees = {
  /** Ses jours, ou ceux gardés le jour de son accord. */
  jours?: Partial<Record<1 | 2 | 3, string>>;
  offre?: string | null;
  /** `fait` : son site met la campagne en avant ; `remis` : l'accueil est revenu comme avant. */
  site?: "fait" | "remis";
  /** Les publications que SINA a créées pour cette campagne, chacune à sa place (une seule de ses déclinaisons suffit). */
  publications?: Partial<Record<1 | 2 | 3, string>>;
  accepteeLe?: number;
};
type Ligne = { cle: string; etat: "proposee" | "acceptee" | "refusee"; donnees: Donnees; le: number };
const lignes = (pid: string): Map<string, Ligne> => new Map(all<{ cle: string; etat: Ligne["etat"]; donnees: string; created_at: number }>("SELECT cle,etat,donnees,created_at FROM campagnes_de_saison WHERE project_id=?", pid).map((r) => [r.cle, { cle: r.cle, etat: r.etat, donnees: json<Donnees>(r.donnees, {}), le: r.created_at }]));
function garder(pid: string, cle: string, etat: Ligne["etat"], donnees: Donnees): void {
  run("INSERT INTO campagnes_de_saison(project_id,cle,etat,donnees,created_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(project_id,cle) DO UPDATE SET etat=excluded.etat, donnees=excluded.donnees, updated_at=excluded.updated_at", pid, cle, etat, JSON.stringify(donnees), now(), now());
}

// ---------------------------------------------------------------------------------------------- ses vraies publications

type Unite = { ids: string[]; id: string; titre: string; texte: string; media: boolean; statut: "publiee" | "validee" | "a_valider" | "en_creation"; /** Son vrai jour : `null` tant qu'elle n'est pas validée, ou sans date. */ jour: string | null; /** Une date est écrite, même provisoire. */ date: boolean; ordre: number; tour: number | null; cree: number };
const VALIDEE = new Set(["approved", "scheduled", "paused", "publishing", "uncertain"]);
/** Ses publications (une par groupe de réseaux), avec leur vrai jour : la case du calendrier de SINA, sinon la date de l'onglet. */
function sesPublications(pid: string, fuseau: string, depuis: number): Unite[] {
  const cases = new Map((readCalendar(pid)?.entries ?? []).filter((e) => e.kind === "publication").map((e) => [e.ref, e]));
  const rows = all<{ id: string; group_id: string | null; status: string; scheduled_at: number | null; published_at: number | null; title: string | null; caption: string | null; hashtags: string | null; media: string | null; brief: string | null; created_at: number }>(
    `SELECT id,group_id,status,scheduled_at,published_at,title,caption,hashtags,media,brief,created_at FROM posts WHERE project_id=? AND engine='v2' AND status NOT IN ('cancelled','failed') AND ${strategyVisibilitySql(pid, "post", "posts.id")} AND (created_at>=? OR scheduled_at>=?) ORDER BY created_at, id LIMIT 400`, pid, depuis, depuis);
  const out = new Map<string, Unite>();
  for (const r of rows) {
    const brief = json<{ unit?: string; synaPlan?: number; headline?: string }>(r.brief, {}), c = cases.get(r.id), cle = r.group_id ?? brief.unit ?? r.id, media = json<string[]>(r.media, []).length > 0;
    const statut: Unite["statut"] = r.status === "published" || c?.status === "publie" ? "publiee" : VALIDEE.has(r.status) || c ? "validee" : media ? "a_valider" : "en_creation";
    const quand = c ? null : statut === "publiee" ? r.published_at ?? r.scheduled_at : r.scheduled_at;
    const jour = c?.ymd ?? (quand && (statut === "publiee" || statut === "validee") ? formatInTimeZone(quand, fuseau, "yyyy-MM-dd") : null);
    const deja = out.get(cle), texte = `${r.title ?? ""} ${brief.headline ?? ""} ${r.caption ?? ""} ${r.hashtags ?? ""}`;
    if (!deja) out.set(cle, { ids: [r.id], id: r.id, titre: r.title || brief.headline || "", texte, media, statut, jour, date: !!(c || r.scheduled_at), ordre: r.scheduled_at ?? r.created_at, tour: typeof brief.synaPlan === "number" ? brief.synaPlan : null, cree: r.created_at });
    else { deja.ids.push(r.id); deja.texte += ` ${texte}`; deja.media ||= media; deja.jour ??= jour; if (statut === "publiee" || (statut === "validee" && deja.statut !== "publiee")) deja.statut = statut; }
  }
  return [...out.values()];
}

/** Celles qui sont de cette campagne : reliées par SINA, ou qui nomment le moment dans la bonne période ; et leurs sœurs du même plan. */
function deLaCampagne(unites: Unite[], x: Occasion, d: Donnees, du: string, au: string): Unite[] {
  const mots = x.mo.mots, depuis = d.accepteeLe ?? null, reliees = new Set(Object.values(d.publications ?? {}));
  const dansLaPeriode = (u: Unite) => (u.jour ? u.jour >= du && u.jour <= au : depuis != null && u.cree >= depuis);
  const nommees = unites.filter((u) => u.ids.some((i) => reliees.has(i)) || (dansLaPeriode(u) && mots.some((m) => contient(plat(u.texte), m))));
  const plans = new Set(nommees.filter((u) => u.tour != null && depuis != null && u.cree >= depuis).map((u) => u.tour));
  return unites.filter((u) => nommees.includes(u) || (u.tour != null && plans.has(u.tour) && depuis != null && u.cree >= depuis));
}

/** À chaque place, sa publication : le plus de places remplies, dans l'ordre des jours, au plus près des jours prévus. */
function apparier(places: number[], jours: number[]): (number | null)[] {
  let mieux: { n: number; d: number; choix: (number | null)[] } = { n: -1, d: Infinity, choix: places.map(() => null) };
  const va = (i: number, j: number, n: number, d: number, choix: (number | null)[]): void => {
    if (i === places.length) { if (n > mieux.n || (n === mieux.n && d < mieux.d)) mieux = { n, d, choix }; return; }
    for (let k = j; k < jours.length; k++) va(i + 1, k + 1, n + 1, d + Math.abs(jours[k] - places[i]), [...choix, k]);
    va(i + 1, j, n, d, [...choix, null]);
  };
  va(0, 0, 0, 0, []);
  return mieux.choix;
}

// ---------------------------------------------------------------------------------------------- la lecture

/** Ce qu'il faut de son projet pour choisir ses moments ; `null` tant que rien ne doit se proposer. */
function contexte(p: Project): { activite: string; pays: string; fuseau: string } | null {
  if (!planOfProject(p.id) || !p.brand) return null;
  const fil = journeyDuProjet(p.id);
  if (fil && !fil.j.delivery && currentStep(fil.j) < 9) return null; // SINA monte encore son projet
  const activite = activiteDe(p, fil?.j ?? null);
  return activite.trim() ? { activite, pays: fil ? paysDuProjet(fil.j) : "FR", fuseau: p.settings.timezone || "Europe/Paris" } : null;
}
/** Ses dates à lui, dans l'ordre de l'année. */
const sesDates = (pid: string): DateALui[] => all<DateALui>("SELECT id, nom, mois, jour, annee FROM moments_a_lui WHERE project_id=? ORDER BY mois, jour, created_at", pid);
const lesOccasions = (p: Project, c: { activite: string; pays: string }, du: string, au: string) => occasions({ activite: c.activite, business: p.business, secteur: p.row.sector ?? null, pays: c.pays, du, au, siennes: sesDates(p.id) });

/** Le dernier jour où cette campagne vit : la fin du moment, ou sa dernière publication. */
const finDe = (x: Occasion, jours: readonly string[]) => [x.mo.periode ? x.fin : x.debut, ...jours].sort().at(-1)!;
/** Entre quels jours une publication peut se déplacer : après aujourd'hui, entre ses deux voisines, jamais après la fin du moment. */
function bornesDuJour(x: Occasion, jours: readonly string[], i: number, auj: string): { du: string; au: string } | null {
  const dernier = [x.mo.periode ? x.fin : x.debut, jourPlus(x.debut, rolesDe(x.moment, x.du.genre)[2].limite)].sort().at(-1)!;
  const du = [jourPlus(auj, 1), i ? jourPlus(jours[i - 1], 1) : ""].sort().at(-1)!, au = [jours[i + 1] ? jourPlus(jours[i + 1], -1) : dernier, dernier].sort()[0];
  return du <= au ? { du, au } : null;
}
/** Les trois jours du plan : les siens d'abord. Après son accord ils ne bougent plus tout seuls ; avant, ils se resserrent quand le temps passe. */
function joursDuPlan(x: Occasion, ligne: Ligne | undefined, auj: string): [string, string, string] {
  const prevus = joursPrevus(x, auj), roles = rolesDe(x.moment, x.du.genre), gardes = ligne?.donnees.jours, acceptee = !!ligne?.donnees.accepteeLe, out: string[] = [];
  for (const [i, r] of roles.entries()) {
    const sien = gardes?.[(i + 1) as 1 | 2 | 3], calcule = prevus?.[i] ?? jourPlus(x.debut, r.ecart), jour = sien && (acceptee || sien > auj) ? sien : calcule, avant = out[i - 1];
    // Le jour qu'il a choisi peut se faire rattraper par celui d'à côté, qui se resserre : ils se suivent toujours.
    out.push(!avant || jour > avant || acceptee ? jour : calcule > avant ? calcule : jourPlus(avant, 1));
  }
  return out as [string, string, string];
}

function construire(p: Project, x: Occasion, ligne: Ligne | undefined, unites: Unite[], auj: string): CampagneDeSaison | null {
  const d = ligne?.donnees ?? {}, roles = rolesDe(x.moment, x.du.genre), genre = GENRES[x.du.genre], plan = planOfProject(p.id), base = numeroDuJour(x.debut);
  const jours = joursDuPlan(x, ligne, auj);
  const au = [finDe(x, jours), jourPlus(x.debut, roles[2].limite)].sort().at(-1)!;
  const siennes = deLaCampagne(unites, x, d, jourPlus(x.debut, -JOURS_AVANT - 3), au);
  // Celles que SINA a reliées gardent leur place ; les places libres prennent les autres, les datées d'abord.
  const liees = ([1, 2, 3] as const).map((n) => siennes.find((u) => u.ids.includes(d.publications?.[n] ?? "")) ?? null), restantes = siennes.filter((u) => !liees.includes(u));
  const datees = restantes.filter((u) => u.jour).sort((a, b) => a.jour!.localeCompare(b.jour!) || a.ordre - b.ordre).slice(0, 12), autres = restantes.filter((u) => !u.jour).sort((a, b) => a.ordre - b.ordre);
  const libres = [0, 1, 2].filter((i) => !liees[i]), trouvees = apparier(libres.map((i) => numeroDuJour(jours[i])), datees.map((u) => numeroDuJour(u.jour!)));
  const choix = liees.map((u, i) => { if (u) return u; const k = trouvees[libres.indexOf(i)]; return k == null ? autres.shift() ?? null : datees[k]; });
  const horizon = plan ? PLANS[plan].calendarDays : 0;
  const vrais = jours.map((j, i) => choix[i]?.jour ?? j);
  const publications = roles.map((r, i): PublicationPrevue => {
    const u = choix[i], jour = vrais[i], quoi = dit(r.quoi).replace("{avant}", dit(x.du.avant)).replace("{Avant}", majuscule(dit(x.du.avant))).replace("{conseil}", x.du.conseil ? dit(x.du.conseil) : L("ce qu'il faut savoir en ce moment", "what to know right now"));
    // Un seul avis sur une publication, celui de l'onglet Publications : celle qu'il retient n'est jamais dite prête.
    const raison = u?.jour && u.statut === "validee" ? sans(() => u.ids.map((post) => checkPost(p, post).blocking[0]).find(Boolean), undefined) : undefined;
    const etat: EtatDePublication = !u ? "a_creer" : u.statut === "publiee" ? "publiee" : raison ? "a_corriger" : u.statut === "validee" ? (u.jour && u.media ? "datee" : u.media ? "a_placer" : "en_creation") : u.statut;
    const poseeDes = etat !== "datee" && etat !== "publiee" && horizon && jour > jourPlus(auj, horizon) ? jourPlus(jour, -horizon) : undefined;
    return { n: (i + 1) as 1 | 2 | 3, titre: dit(r.titre), quoi, jour, etat, bornes: etat === "publiee" ? null : bornesDuJour(x, vrais, i, auj), ...(u ? { post: { id: u.id, titre: u.titre } } : {}), ...(raison ? { raison } : {}), ...(etat !== "publiee" && jour < auj ? { passee: true as const } : {}), ...(poseeDes ? { poseeDes } : {}) };
  });
  const faites = publications.filter((q) => q.etat === "datee" || q.etat === "publiee").length, fin = finDe(x, publications.map((q) => q.jour)), finie = auj > fin;
  const etat: EtatDeCampagne = ligne?.etat === "refusee" ? "refusee" : finie ? "passee" : faites === 3 ? "prete" : ligne?.etat === "acceptee" ? "en_preparation" : "proposee";
  const nom = dit(x.mo.nom), quand = quandEnClair(x, L("fr", "en") as "fr" | "en"), avant = dit(x.du.avant), site = d.site === "fait" && finie ? "a_remettre" as const : d.site ?? "a_faire";
  const forfait = plan ? PLANS[plan] : null, decor = x.mo.ciel, demandePub = L(`Prépare une publicité pour ma campagne ${x.mo.de}.`, `Prepare an ad for my ${nom} campaign.`);
  return {
    cle: x.cle, moment: x.moment, etat, nom, leMoment: leMoment(x.mo), titre: titreDe(x.mo), debut: x.debut, quand, dans: base - numeroDuJour(auj), pourquoi: dit(x.du.pourquoi), avant, publications,
    site: { quoi: L(`On met ${avant} en premier sur l'accueil, du ${jourCourt(publications[0].jour)} au ${jourCourt(fin)}. Ensuite, tout revient comme avant.`, `We put ${avant} first on the home page, from ${jourCourt(publications[0].jour)} to ${jourCourt(fin)}. Then everything goes back as before.`), etat: site, demande: L(`Mets ${avant} en premier sur l'accueil de mon site, pour ${avecArticle(x.mo)}.`, `Put ${avant} first on my home page, for ${nom}.`).replace(/\btes\b/g, "mes").replace(/\bton\b/g, "mon").replace(/\bta\b/g, "ma").replace(/\byour\b/g, "my") },
    offre: { question: dit(genre.offre), exemple: dit(genre.exemple), ...(d.offre !== undefined ? { reponse: d.offre } : {}) },
    publicite: forfait?.campaigns
      ? { comprise: true, dit: L("Une publicité préparée avec toi, si tu en veux une. C'est toi qui la lances, avec ton budget.", "An ad prepared with you, if you want one. You launch it yourself, with your own budget."), demande: demandePub }
      : { comprise: false, dit: L(`Ton forfait ${forfait?.name.fr ?? ""} ne comprend pas la publicité : cette campagne se fait sans.`, `Your ${forfait?.name.en ?? ""} plan doesn't include ads: this campaign works without.`), demande: demandePub },
    fin, affiche: lienAffiche(p.id, { titre: nom, phrase: d.offre || undefined, date: majuscule(quand) }),
    demande: etat === "passee" ? L(`Remets l'accueil de mon site comme il était avant ${avecArticle(x.mo)}.`, `${nom} is over: put my home page back as it was.`)
      : etat === "en_preparation" || etat === "prete" ? L(`On continue ma campagne ${x.mo.de} (${quand}) ?`, `Shall we continue my ${nom} campaign (${quand})?`)
      : L(`Prépare avec moi ma campagne ${x.mo.de} (${quand}), comme sur ton plan.`, `Prepare my ${nom} campaign (${quand}) with me, following your plan.`),
    ciel: !decor || etat === "passee" || etat === "refusee" ? null : { decor, texte: `${nom}${L(" :", ":")} ${etat === "prete" ? L("ta campagne est prête", "your campaign is ready") : etat === "en_preparation" ? L("ta campagne se prépare", "your campaign is being prepared") : L("ta campagne est à préparer", "your campaign is waiting to be prepared")}` },
  };
}
const jourCourt = (ymd: string) => new Intl.DateTimeFormat(L("fr-FR", "en-GB"), { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(`${ymd}T12:00:00Z`)).replace(/^1 /, L("1er ", "1 "));

const RANG: Record<EtatDeCampagne, number> = { passee: 0, en_preparation: 1, proposee: 2, prete: 3, refusee: 4 };
/** Combien de moments à venir son calendrier montre. */
const A_VENIR = 6;
/** Ses campagnes du moment, et la suite de son calendrier. `null` : rien à lui en dire (pas de forfait, ou SINA monte encore son projet). */
export function saisonDuProjet(p: Project, at = now()): SaisonDuProjet | null {
  const c = sans(() => contexte(p), null);
  if (!c) return null;
  const connu = metierDe({ activite: c.activite, business: p.business, secteur: p.row.sector ?? null }), metier = !connu ? "inconnu" as const : connu.cle === "reserve" ? "reserve" as const : "connu" as const;
  const auj = formatInTimeZone(at, c.fuseau, "yyyy-MM-dd"), gardees = lignes(p.id), toutes = lesOccasions(p, c, jourPlus(auj, -60), jourPlus(auj, 400));
  const enVue = toutes.filter((x) => x.debut <= jourPlus(auj, JOURS_AVANT)), unites = enVue.length ? sesPublications(p.id, c.fuseau, at - 75 * 86_400_000) : [];
  const campagnes = enVue.flatMap((x) => {
    const ligne = gardees.get(x.cle), v = construire(p, x, ligne, unites, auj);
    if (!v || v.etat === "refusee") return [];
    // Passée : elle ne se montre plus, sauf si l'accueil de son site porte encore la fête d'hier (trois semaines).
    if (v.etat === "passee") return v.site.etat === "a_remettre" && auj <= jourPlus(v.fin, 21) ? [v] : [];
    // Trop tard pour bien faire : on ne propose plus ; ce qu'il a accepté, ou fait seul, reste à l'écran.
    if (v.etat === "proposee" && !joursPrevus(x, auj)) return [];
    return [v];
  }).sort((a, b) => RANG[a.etat] - RANG[b.etat] || a.debut.localeCompare(b.debut));
  const enBref = (x: Occasion): MomentAVenir => ({ cle: x.cle, nom: dit(x.mo.nom), leMoment: leMoment(x.mo), quand: quandEnClair(x, L("fr", "en") as "fr" | "en", numeroDuJour(x.debut) - numeroDuJour(auj) > 60 ? auj : undefined), presentee: jourPlus(x.debut, -JOURS_AVANT), ...(x.aLui ? { aLui: x.aLui } : {}) });
  // Les prochains moments, et toutes ses dates à lui, même lointaines : une date invisible ne se retire plus.
  const plusTard = toutes.filter((x) => x.debut > jourPlus(auj, JOURS_AVANT)), vues = new Set<string>();
  const calendrier = plusTard.filter((x, i) => { const nouvelle = !!x.aLui && !vues.has(x.aLui); if (x.aLui) vues.add(x.aLui); return i < A_VENIR || nouvelle; }).map(enBref);
  const deCote = enVue.filter((x) => x.fin >= auj && !campagnes.some((c) => c.cle === x.cle)).flatMap((x): MomentDeCote[] => { const l = gardees.get(x.cle), encoreTemps = !!l?.donnees.accepteeLe || !!joursPrevus(x, auj); return l?.etat === "refusee" && encoreTemps ? [{ ...enBref(x), etat: "refusee" }] : x.aLui ? [{ ...enBref(x), etat: "trop_tard" }] : []; });
  return { campagnes, calendrier, ...(deCote.length ? { deCote } : {}), metier };
}

/**
 * Le mot du ciel pendant le décor d'un grand moment : « Noël : ta campagne est prête ». Seulement si ce moment compte pour son
 * métier et qu'il reste quelque chose à en dire ; rien pour une campagne refusée ou qu'il est trop tard pour préparer.
 */
export function campagneDansLeCiel(p: Project, decors: readonly DecorDuCiel[], at = now()): string | null {
  return decors.length ? saisonDuProjet(p, at)?.campagnes.find((x) => x.ciel && decors.includes(x.ciel.decor))?.ciel?.texte ?? null : null;
}

// ---------------------------------------------------------------------------------------------- ses gestes, et ceux de SINA

function trouver(p: Project, cle: string, at: number): { x: Occasion; ligne: Ligne | undefined; auj: string; fuseau: string; vue: CampagneDeSaison } {
  const c = contexte(p), perdue = () => new HttpError(404, L("Cette campagne n'existe pas pour ton projet.", "This campaign doesn't exist for your project."));
  if (!c) throw perdue();
  const auj = formatInTimeZone(at, c.fuseau, "yyyy-MM-dd"), x = lesOccasions(p, c, jourPlus(auj, -60), jourPlus(auj, JOURS_AVANT)).find((y) => y.cle === cle), ligne = lignes(p.id).get(cle);
  const vue = x && construire(p, x, ligne, sesPublications(p.id, c.fuseau, at - 75 * 86_400_000), auj);
  if (!x || !vue || x.debut > jourPlus(auj, JOURS_AVANT)) throw perdue();
  return { x, ligne, auj, fuseau: c.fuseau, vue };
}
const enJours = (j: readonly string[]): Donnees["jours"] => ({ 1: j[0], 2: j[1], 3: j[2] });

/** Il l'accepte : ses jours sont gardés, et la suite se fait avec SINA (rien n'est créé ici, rien n'est dépensé). */
export function accepter(p: Project, cle: string, at = now()): CampagneDeSaison {
  const { x, ligne, auj, vue } = trouver(p, cle, at);
  if (vue.etat === "passee") throw new HttpError(409, L("Ce moment est passé : on se prépare pour le prochain.", "This moment has passed: let's get ready for the next one."));
  if (ligne?.etat !== "acceptee") {
    if (vue.etat !== "prete" && !joursPrevus(x, auj)) throw new HttpError(409, L("Il est trop tard pour bien la préparer : mieux vaut soigner la prochaine.", "It's too late to prepare it well: better to take care of the next one."));
    garder(p.id, cle, "acceptee", { ...ligne?.donnees, jours: enJours(joursDuPlan(x, ligne, auj)), accepteeLe: ligne?.donnees.accepteeLe ?? at });
  }
  return trouver(p, cle, at).vue;
}
/** « Pas cette fois » : elle ne revient pas cette année. Ce qu'il avait écrit est gardé, au cas où il change d'avis. */
export function refuser(p: Project, cle: string, at = now()): void { const { ligne } = trouver(p, cle, at); garder(p.id, cle, "refusee", ligne?.donnees ?? {}); }
/** Il s'est trompé, ou il change d'avis. */
export function reprendre(p: Project, cle: string, at = now()): CampagneDeSaison {
  const { ligne } = trouver(p, cle, at);
  if (ligne?.etat === "refusee") garder(p.id, cle, ligne.donnees.accepteeLe ? "acceptee" : "proposee", ligne.donnees);
  return trouver(p, cle, at).vue;
}

/** Il change un jour. Une publication déjà datée se déplace pour de vrai, avec les règles de son calendrier. */
export function changerLeJour(p: Project, cle: string, n: 1 | 2 | 3, jour: string, at = now()): CampagneDeSaison {
  const { ligne, auj, fuseau, vue } = trouver(p, cle, at), q = vue.publications[n - 1], b = q.bornes;
  if (q.etat === "publiee") throw new HttpError(409, L("Elle est déjà publiée : son jour ne change plus.", "It's already posted: its day can't change."));
  if (!b) throw new HttpError(409, L("Il n'y a plus de place à cet endroit : change d'abord le jour de celle d'à côté.", "No room left there: change the neighbouring one first."));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour) || jour < b.du || jour > b.au) throw new HttpError(400, L(`Choisis un jour entre le ${jourCourt(b.du)} et le ${jourCourt(b.au)}.`, `Choose a day between ${jourCourt(b.du)} and ${jourCourt(b.au)}.`));
  // Pas encore datée et trop loin pour son calendrier : le jour est gardé, elle s'y posera quand ce sera permis.
  if (q.post && q.etat !== "en_creation" && (q.etat === "datee" || q.etat === "a_corriger" || jour <= jourPlus(auj, PLANS[planOfProject(p.id)!].calendarDays))) poserLa(p, q.post.id, jour, fuseau, at);
  garder(p.id, cle, ligne?.etat ?? "proposee", { ...ligne?.donnees, jours: { ...ligne?.donnees.jours, [n]: jour } });
  return trouver(p, cle, at).vue;
}
export function repondreALOffre(p: Project, cle: string, offre: string | null, at = now()): CampagneDeSaison {
  const { ligne } = trouver(p, cle, at);
  garder(p.id, cle, ligne?.etat ?? "proposee", { ...ligne?.donnees, offre: offre?.trim() || null });
  return trouver(p, cle, at).vue;
}
/** Son site met la campagne en avant, ou son accueil est revenu comme avant. */
export function noterLeSite(p: Project, cle: string, etat: "fait" | "remis" | null, at = now()): CampagneDeSaison {
  const { ligne } = trouver(p, cle, at), { site: _s, ...reste } = ligne?.donnees ?? {};
  garder(p.id, cle, ligne?.etat ?? "proposee", { ...reste, ...(etat ? { site: etat } : {}) });
  return trouver(p, cle, at).vue;
}

/** Autant de dates à lui qu'il en faut pour une année, pas un agenda. */
export const DATES_MAX = 12;
/** Il ajoute une date à lui. Rien n'est créé : sa campagne se présentera trois semaines avant, comme les autres. */
export function ajouterUneDate(p: Project, d: { nom: string; jour: string; chaqueAnnee: boolean }, at = now()): void {
  const c = contexte(p), nom = d.nom.replace(/\s+/g, " ").replace(/[«»"]/g, "").trim(), [an, mois, jour] = d.jour.split("-").map(Number);
  if (!c || metierDe({ activite: c.activite, business: p.business, secteur: p.row.sector ?? null })?.cle === "reserve") throw new HttpError(409, L("Ton calendrier s'ouvre quand ton projet est fini.", "Your calendar opens once your project is finished."));
  if (nom.length < 3 || nom.length > 60) throw new HttpError(400, L("Donne un nom court à cette date, comme « Marché de printemps ».", "Give this date a short name, like “Spring market”."));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.jour) || new Date(`${d.jour}T12:00:00Z`).toISOString().slice(0, 10) !== d.jour) throw new HttpError(400, L("Cette date n'existe pas : vérifie le jour.", "This date doesn't exist: check the day."));
  if (!d.chaqueAnnee && d.jour <= formatInTimeZone(at, c.fuseau, "yyyy-MM-dd")) throw new HttpError(400, L("Cette date est passée : choisis-en une à venir.", "This date has passed: choose an upcoming one."));
  // Une date d'une seule fois déjà passée ne se voit plus nulle part : elle ne prend plus la place d'une nouvelle.
  const auj = formatInTimeZone(at, c.fuseau, "yyyy-MM-dd"), deja = sesDates(p.id).filter((x) => !x.annee || `${x.annee}-${String(x.mois).padStart(2, "0")}-${String(x.jour).padStart(2, "0")}` >= auj);
  if (deja.length >= DATES_MAX) throw new HttpError(409, L(`Tu as déjà ${DATES_MAX} dates à toi : retires-en une d'abord.`, `You already have ${DATES_MAX} dates: remove one first.`));
  if (deja.some((x) => plat(x.nom) === plat(nom) && x.mois === mois && x.jour === jour)) return;
  run("INSERT INTO moments_a_lui(id,project_id,nom,mois,jour,annee,created_at) VALUES(?,?,?,?,?,?,?)", id(), p.id, nom, mois, jour, d.chaqueAnnee ? null : an, now());
}
export function retirerLaDate(p: Project, dateId: string): void {
  if (!run("DELETE FROM moments_a_lui WHERE id=? AND project_id=?", dateId, p.id).changes) throw new HttpError(404, L("Cette date n'est plus dans ton calendrier.", "This date is no longer in your calendar."));
}

// ---------------------------------------------------------------------------------------------- poser ses publications à leurs jours

/** Pose une publication (tous ses réseaux) à ce jour, à son heure : sa case du calendrier de SINA, sinon la date de l'onglet Publications. */
function poserLa(p: Project, postId: string, jour: string, fuseau: string, at: number): void {
  const r = one<{ g: string | null; scheduled_at: number | null }>("SELECT group_id g, scheduled_at FROM posts WHERE id=? AND project_id=?", postId, p.id);
  if (!r) throw new HttpError(404, L("Publication introuvable.", "Post not found."));
  const ids = r.g ? all<{ id: string }>("SELECT id FROM posts WHERE project_id=? AND group_id=?", p.id, r.g).map((y) => y.id) : [postId], entree = (readCalendar(p.id)?.entries ?? []).find((e) => ids.includes(e.ref));
  if (entree) { if (entree.ymd !== jour) moveEntry(p, entree.id, jour, { wholeUnit: true, allowSameDay: true }, at); return; }
  const heure = r.scheduled_at ? formatInTimeZone(r.scheduled_at, fuseau, "HH:mm") : "11:30", quand = atZoned(jour, heure, fuseau);
  try { for (const post of ids) editPostV2(p, post, { scheduledAt: quand }); } catch (e) { throw e instanceof HttpError ? e : new HttpError(409, (e as Error).message); }
}

/**
 * Les publications que SINA vient de créer pour cette campagne : elles prennent leurs jours. Une date au-delà du calendrier de
 * son forfait attend, sans date d'ici là (jamais publiée trop tôt), et se pose toute seule le jour où c'est permis.
 */
export function relier(p: Project, cle: string, parPlace: readonly (string | null | undefined)[], at = now()): CampagneDeSaison {
  const { x, ligne, auj } = trouver(p, cle, at), d = ligne?.donnees ?? {}, siennes = ([1, 2, 3] as const).flatMap((n, i) => { const post = parPlace[i]; return post && one("SELECT 1 FROM posts WHERE id=? AND project_id=? AND engine='v2'", post, p.id) ? [[n, post] as const] : []; });
  if (!siennes.length) throw new HttpError(404, L("Aucune de ces publications n'est dans ton projet.", "None of these posts are in your project."));
  garder(p.id, cle, "acceptee", { ...d, jours: enJours(joursDuPlan(x, ligne, auj)), accepteeLe: d.accepteeLe ?? at, publications: { ...d.publications, ...Object.fromEntries(siennes) } });
  poserLesJours(p, cle, at);
  return trouver(p, cle, at).vue;
}
/**
 * Chaque publication reliée à son jour prévu, quand son calendrier le permet. `enAttente` : seulement celles qui n'ont pas de
 * date (le passage du worker) ; une publication qu'il a déplacée lui-même ne revient jamais à l'ancien jour.
 */
export function poserLesJours(p: Project, cle: string, at = now(), o: { enAttente?: boolean } = {}): number {
  const t = trouver(p, cle, at), reliees = t.ligne?.donnees.publications ?? {}, jours = joursDuPlan(t.x, t.ligne, t.auj), unites = sesPublications(p.id, t.fuseau, at - 75 * 86_400_000);
  let posees = 0;
  for (const n of [1, 2, 3] as const) {
    const u = unites.find((y) => y.ids.includes(reliees[n] ?? "")), jour = jours[n - 1];
    if (!u || u.statut === "publiee" || jour <= t.auj || u.jour === jour || (o.enAttente && u.date)) continue;
    try { poserLa(p, u.id, jour, t.fuseau, at); posees++; }
    // Au-delà de son calendrier, ou un jour déjà plein : elle reste sans date, et se posera plus tard.
    catch { if (!(readCalendar(p.id)?.entries ?? []).some((e) => u.ids.includes(e.ref))) for (const post of u.ids) run("UPDATE posts SET scheduled_at=NULL, updated_at=? WHERE id=? AND project_id=? AND scheduled_at IS NOT NULL AND status IN ('draft','planned','review','approved')", now(), post, p.id); }
  }
  return posees;
}

// ---------------------------------------------------------------------------------------------- le passage régulier du worker

/** Une fois par heure et par projet : le worker, lui, passe toutes les dix minutes. */
const regardes = new Map<string, string>();
/**
 * Trois semaines avant : SINA présente la campagne (une notification, une seule fois) et la garde. Les publications qui
 * attendaient leur jour se posent dès que le calendrier de son forfait le permet. Aucun appel à l'IA.
 */
export function preparerLesCampagnes(at = now()): { proposees: number; posees: number } {
  let proposees = 0, posees = 0;
  for (const r of all<{ id: string; user_id: string }>("SELECT id,user_id FROM projects WHERE archived=0 AND hidden=0 AND brand_json NOT IN ('','{}','null')")) {
    const heure = new Date(at).toISOString().slice(0, 13);
    if (regardes.get(r.id) === heure) continue;
    regardes.set(r.id, heure);
    try {
      const lang = userLang(r.user_id);
      runWithLang({ ui: lang, content: lang }, () => {
        const p = loadProject(r.id), s = saisonDuProjet(p, at);
        if (!s) return;
        const gardees = lignes(p.id);
        for (const c of s.campagnes) {
          const l = gardees.get(c.cle);
          if (l?.etat === "acceptee" && l.donnees.publications && c.etat !== "passee") posees += poserLesJours(p, c.cle, at, { enAttente: true });
          if (l || c.etat !== "proposee") continue;
          garder(p.id, c.cle, "proposee", {});
          notify(p.userId, p.id, L(`${majuscule(c.leMoment)} ${c.leMoment.startsWith("les ") ? "arrivent" : "arrive"} : ta campagne t'attend`, `${c.nom}: your campaign is waiting`), L(`C'est ${c.quand}. J'ai préparé le plan : trois publications avec leur jour, et une mise en avant sur ton site. Tu acceptes, tu retouches ou tu refuses.`, `It's ${c.quand}. I've prepared the plan: three posts with their days, and a highlight on your site. Accept it, adjust it or decline it.`), "info", "pilote");
          proposees++;
        }
      });
    } catch (e) { logError("saison:campagnes", e); }
  }
  return { proposees, posees };
}

// ---------------------------------------------------------------------------------------------- pour SINA

/** SINA lit le Studio en français, quelle que soit la langue de l'écran. */
export const enFrancais = <T,>(f: () => T): T => runWithLang({ ui: "fr", content: "fr" }, f);
/** L'orientation du plan de publications (`posts.plan`), écrite par le code : les trois rôles, leurs jours, son offre avec ses mots. */
export function orientationDuPlan(c: CampagneDeSaison): string {
  const offre = c.offre.reponse ? ` Son offre, avec ses mots : « ${c.offre.reponse.slice(0, 160)} ».` : c.offre.reponse === null ? " Sans offre : il n'en veut pas." : "";
  return `${c.titre.replace(/^Ta campagne/, "Campagne")} (${c.quand}). Les trois publications, dans cet ordre : ${c.publications.map((q) => `${q.n}. ${q.titre} (${jourDit(q.jour)}) : ${q.quoi}`).join(" ")} Chacune nomme ${c.nom}. À mettre en avant : ${c.avant}.${offre}`.slice(0, 900);
}
/** Une ligne pour ce qui bouge dans son projet (`cerveau/moment.ts`) : ce qu'elle doit savoir avant de lui parler. */
export function campagnesEnClair(p: Project, at = now()): string[] {
  return enFrancais(() => saisonDuProjet(p, at)?.campagnes ?? []).slice(0, 2).map((c) => {
    const faites = c.publications.filter((q) => q.etat === "datee" || q.etat === "publiee").length, tete = `${c.titre.replace(/^Ta/, "Sa")} (${c.quand})`;
    if (c.etat === "passee") return `${tete} est finie, et l'accueil de son site la met encore en avant : propose-lui de le remettre comme avant (saison.campagne, geste « site », etat « remis »).`;
    if (c.etat === "prete") return `${tete} est prête : ses trois publications sont datées${c.site.etat === "a_faire" ? " ; la mise en avant sur son site reste à faire" : ""}.`;
    if (c.etat === "en_preparation") return `${tete}, qu'il a acceptée, avance : ${faites} publication${faites > 1 ? "s" : ""} sur 3 ${faites > 1 ? "sont datées" : "est datée"}. saison.campagne donne la suite.`;
    return `${tete} : tu en as préparé le plan (trois publications, son site${c.publicite.comprise ? ", une publicité" : ""}), il n'a pas encore répondu. Présente-la-lui avec ta raison ; saison.campagne la donne en entier.`;
  });
}
