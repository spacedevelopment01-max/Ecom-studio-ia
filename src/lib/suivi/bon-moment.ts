/**
 * LE BON MOMENT POUR ÉCRIRE À UN CLIENT (23 décembre 2026, engagements 11 et 12). Deux occasions, trouvées par le code dans ses vrais
 * documents, ses rendez-vous et ses commandes, tous datés :
 *  - UN AVIS, quand la chose est finie : rendez-vous passé, travail facturé, commande reçue. Jamais avant, jamais deux fois, jamais à qui
 *    n'a pas encore été servi ni à qui a une facture en retard ; pendant deux mois, tant qu'il s'en souvient ;
 *  - UNE RELANCE D'UNE ANNÉE SUR L'AUTRE : l'entretien qui revient tous les ans, l'événement de l'an dernier, la fête pour laquelle il avait
 *    commandé ou réservé. Une seule par personne et par an, seulement si rien n'est déjà en cours avec elle, et seulement si la loi permet de
 *    lui écrire une offre (`peutRecevoir`, par un moyen qu'il a vraiment). Rien n'est supposé : la raison cite la chose et sa date.
 * Le Studio propose ; il prépare le message quand on le demande, et n'envoie rien. Aucune IA.
 */
import { avisInterdits } from "./avis-interdits";
import { formatInTimeZone } from "date-fns-tz";
import { feteDesMeres, feteDesPeres, nieme, paques } from "../ciel/moments";
import { now } from "../db";
import { suivi, type DocumentCommercial } from "../gestion/modele";
import { chiffres } from "../gestion/store";
import { L } from "../i18n-server";
import { loadProject } from "../projects";
import { journeyOfProject } from "../syna-agent/construction";
import { paysDuProjet, paysNomme } from "../syna-agent/pays-du-projet";
import { achatsDe, carnet, ecartees, peutRecevoir, VRAIS_CLIENTS, type Achat, type FicheCarnet, type Moyen } from "./carnet";
import { dernierEnvoi } from "./messages";
import { lesPassages, passagesParPersonne, type Passage } from "./passages";

const JOUR = 86_400_000;
/** Un avis se demande tant que la personne s'en souvient. */
export const AVIS_PENDANT = 60;
/** Une commande livrée se juge au bout d'une semaine ; sans date de livraison, on lui laisse trois semaines. */
const APRES_LIVRAISON = 7, SANS_LIVRAISON = 21;
/** Une relance par an : ni l'envoi, ni « Pas cette fois » ne la font revenir avant l'an prochain. */
const UNE_FOIS_PAR_AN = 300;

export type Chose = { /** Le jour où c'est arrivé. */ le: string; /** Ce que c'est, tel que c'est écrit chez lui ; vide pour une table de restaurant. */ quoi: string; /** « contact » : aucune trace datée, seulement son dernier contact. */ sorte: "rendez-vous" | "table" | "travail" | "achat" | "contact" };
export type Occasion = {
  pour: "avis" | "relance"; ficheId: string; nom: string; chose: Chose;
  /** Pour une relance : ce qui revient, et le jour visé cette année. */ genre?: "entretien" | "evenement" | "fete"; fete?: Fete; vise?: string;
};
type Interne = Chose & { mots: string; /** À partir de quel jour la chose est finie. */ fini: string; retard: boolean };

const net = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’`]/g, "'").replace(/œ/g, "oe").replace(/\s+/g, " ");
const plus = (ymd: string, jours: number) => new Date(Date.parse(`${ymd}T00:00:00Z`) + jours * JOUR).toISOString().slice(0, 10);
const ecart = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / JOUR);
/** Le même jour, l'année d'après (un 29 février devient un 28). */
const unAnApres = (ymd: string) => { const an = Number(ymd.slice(0, 4)) + 1; return `${an}${ymd.slice(4) === "-02-29" ? "-02-28" : ymd.slice(4)}`; };

/** Ce qui revient tous les ans chez un artisan, un soignant, un paysagiste. « Entretien individuel » n'en est pas un. */
const ENTRETIEN = /\bentretiens?\b(?! (?:individuel|decouverte|prealable|telephonique|professionnel|d'embauche|de recrutement|de motivation|annuel d'evaluation))|\brevision|\bramonage|\bvidange|\bdetartrage|\bhivernage|\bmaintenance\b|\bpurge\b|\b(?:controle|visite|bilan|examen) annuel|\bannuel(?:le)?s?\b|\bdemoussage|\belagage|\btaille (?:de |des |d'|du )?(?:la |l')?(?:haies?|arbres?|arbustes?|fruitiers?|rosiers?|vignes?|buis|oliviers?|lavandes?)|\b(?:mise en service|ouverture|fermeture) de (?:la |votre )?piscine|\bnettoyage (?:annuel|de printemps|des? (?:la |l')?(?:toitures?|gouttieres?|facades?|terrasses?|panneaux))|\baccord(?:age)? d[eu] piano/;
const PREMIER_ENTRETIEN = /\bpremier entretien\b/;
/** Un événement qui a une date et qui revient. Un baptême n'a lieu qu'une fois. */
const EVENEMENT = /\banniversaires?\b|\bnoces\b|\bmariages?\b|\bseminaires?\b|\bcousinade|\bkermesse|\bgala\b|\barbre de noel|\b(?:soiree|fete|repas|diner|dejeuner|cocktail|buffet) (?:d'entreprise|d'equipe|de famille|de fin d'annee|du personnel|associative?)|\bportes ouvertes|\bassemblee generale|\bmarche de noel|\bfete (?:des voisins|de la musique|du village|nationale)/;
/** On n'écrit ni pour un avis ni pour une offre à cause d'un deuil, d'un sinistre ou d'une séparation. */
const DELICAT = /\bobseques|\bfunerailles|\bfuneraire|\bdeuil|\bdeces\b|\bdefunt|\bcondoleances|\benterrement|\binhumation|\bcremation|\bsinistres?\b|\bdegats? des eaux|\bincendie|\bdivorce|\bfausse couche/;

/** Les fêtes pour lesquelles on commande ou l'on réserve d'une année sur l'autre. Mères, pères et grands-mères n'ont pas la même date partout : France seulement. */
export const FETES = {
  "saint-valentin": { nom: ["la Saint-Valentin", "Valentine's Day"], date: () => ({ mois: 2, jour: 14 }), mots: /saint[- ]valentin|\bvalentine/, france: false },
  "grands-meres": { nom: ["la fête des grands-mères", "Grandmothers' Day"], date: (an: number) => ({ mois: 3, jour: nieme(an, 3, 0, 1) }), mots: /grands?[- ]meres?/, france: true },
  paques: { nom: ["Pâques", "Easter"], date: paques, mots: /\bpaques\b|\bpascal\b|\beaster\b/, france: false },
  meres: { nom: ["la fête des mères", "Mother's Day"], date: feteDesMeres, mots: /fete des (?:meres|mamans)|mother'?s day/, france: true },
  peres: { nom: ["la fête des pères", "Father's Day"], date: feteDesPeres, mots: /fete des (?:peres|papas)|father'?s day/, france: true },
  noel: { nom: ["Noël", "Christmas"], date: () => ({ mois: 12, jour: 25 }), mots: /\bnoel\b|\bchristmas\b|\bavent\b|\bbuche\b/, france: false },
  "nouvel-an": { nom: ["le Nouvel An", "New Year"], date: () => ({ mois: 12, jour: 31 }), mots: /nouvel an|reveillon|new year/, france: false },
} as const;
export type Fete = keyof typeof FETES;
const leJourDe = (f: Fete, an: number) => { const d = FETES[f].date(an); return `${an}-${String(d.mois).padStart(2, "0")}-${String(d.jour).padStart(2, "0")}`; };

const jourDe = (t: number, fuseau: string) => formatInTimeZone(t, fuseau, "yyyy-MM-dd");
function choseDuPassage(p: Passage): Interne { return { le: p.date, quoi: p.prestation, sorte: p.chez === "restaurant" ? "table" : "rendez-vous", mots: net(p.prestation), fini: p.date, retard: false }; }
function choseDuDocument(d: DocumentCommercial, auj: string): Interne | null {
  const s = suivi(d, auj), sorte = d.operation === "biens" ? "achat" : "travail", mots = net([d.objet, ...d.lignes.map((l) => l.libelle)].join(" "));
  if (d.type === "facture" && d.numero && d.nature !== "acompte" && s.statut !== "credite" && s.statut !== "rembourser") { const le = d.execution || d.date; return { le, quoi: d.objet, sorte, mots, fini: le, retard: s.retard }; }
  // Un devis accepté dit seulement que le travail est commandé ; sa date de réalisation, si elle est passée, qu'il est fait.
  if (d.type === "devis" && s.statut === "accepte" && d.execution && d.execution <= auj) return { le: d.execution, quoi: d.objet, sorte, mots, fini: d.execution, retard: false };
  return null;
}
function choseDeLAchat(a: Achat, fuseau: string): Interne {
  const le = jourDe(a.le, fuseau), noms = a.produits.map((p) => p.nom);
  return { le, quoi: noms.slice(0, 2).join(L(" et ", " and ")), sorte: "achat", mots: net(noms.join(" ")), fini: a.fini_le ? plus(jourDe(a.fini_le, fuseau), APRES_LIVRAISON) : plus(le, SANS_LIVRAISON), retard: false };
}

type Dossiers = { auj: string; fuseau: string; dossiers: Dossier[] };
type Dossier = { f: FicheCarnet; choses: Interne[]; passages: Passage[]; documents: DocumentCommercial[]; achats: number };
function lesDossiers(projectId: string, at: number): Dossiers {
  const fuseau = loadProject(projectId).settings.timezone || "Europe/Paris", auj = jourDe(at, fuseau), deLaPersonne = passagesParPersonne(lesPassages(projectId, at, fuseau));
  const ranger = <T,>(l: T[], cle: (x: T) => string) => { const m = new Map<string, T[]>(); for (const x of l) m.set(cle(x), [...(m.get(cle(x)) ?? []), x]); return m; };
  const documents = ranger(chiffres(projectId).documents.map((d) => d.valeur), (d) => d.clientId), achats = ranger(achatsDe(projectId), (a) => a.fiche_id);
  return {
    auj, fuseau, dossiers: carnet(projectId).map((f) => {
      const passages = deLaPersonne(f), docs = documents.get(f.id) ?? [], pris = achats.get(f.id) ?? [];
      const choses = [...passages.filter((p) => p.etat === "passe").map(choseDuPassage), ...docs.map((d) => choseDuDocument(d, auj)).filter((x): x is Interne => !!x), ...pris.map((a) => choseDeLAchat(a, fuseau))];
      return { f, choses: choses.sort((a, b) => b.le.localeCompare(a.le)), passages, documents: docs, achats: pris.length };
    }),
  };
}
const chose = ({ le, quoi, sorte }: Interne): Chose => ({ le, quoi, sorte });

/** Les vrais clients à qui demander un avis maintenant, le plus récent d'abord. */
function lesAvis(projectId: string, { auj, fuseau, dossiers }: Dossiers): Occasion[] {
  if (avisInterdits(projectId)) return [];
  const pasCetteFois = ecartees(projectId, "avis"), out: Occasion[] = [];
  for (const { f, choses, passages, documents, achats } of dossiers) {
    if (!VRAIS_CLIENTS.includes(f.origine) || f.refus_at || f.avis_demande_at || f.avis_recu_at || pasCetteFois.has(f.id)) continue;
    if (choses.some((x) => x.retard)) continue;
    let derniere = choses.filter((x) => x.fini <= auj).sort((a, b) => b.fini.localeCompare(a.fini))[0];
    // Noté comme client sans aucune trace datée (un achat ou un chantier d'avant le Studio) : son dernier contact fait foi.
    if (!derniere && !passages.length && !documents.length && !achats && (f.origine === "achat" || f.origine === "chantier")) { const le = jourDe(f.dernier_contact_at, fuseau); derniere = { le, quoi: "", sorte: "contact", mots: "", fini: le, retard: false }; }
    if (!derniere || ecart(derniere.fini, auj) >= AVIS_PENDANT || DELICAT.test(derniere.mots)) continue;
    out.push({ pour: "avis", ficheId: f.id, nom: f.nom, chose: chose(derniere) });
  }
  return out.sort((a, b) => b.chose.le.localeCompare(a.chose.le));
}

const PAR: [keyof FicheCarnet, Moyen][] = [["email", "courriel"], ["telephone", "sms"]];
/** Ce qui revient cette année, une occasion par personne au plus, la plus proche d'abord. */
function lesRelances(projectId: string, { auj, dossiers }: Dossiers, at: number): Occasion[] {
  const pasCetteFois = ecartees(projectId, "relance"), parties = dernierEnvoi(projectId, "relance"), an = Number(auj.slice(0, 4)), out: Occasion[] = [];
  const recente = (t: number | undefined) => t !== undefined && at - t < UNE_FOIS_PAR_AN * JOUR;
  const enFrance = memo(() => { const s = loadProject(projectId).services, j = journeyOfProject(projectId); return (paysNomme(`${s.address ?? ""} ${s.area ?? ""}`) ?? (j ? paysDuProjet(j) : "FR")) === "FR"; });
  /** Les fêtes assez proches pour s'y préparer, assez loin pour qu'on ait encore le temps. */
  const fetes = (Object.keys(FETES) as Fete[]).flatMap((k) => [an, an + 1].map((a) => ({ k, le: leJourDe(k, a), avant: leJourDe(k, a - 1) }))).filter((x) => { const j = ecart(auj, x.le); return j >= 4 && j <= 28 && (!FETES[x.k].france || enFrance()); });
  for (const { f, choses, passages, documents } of dossiers) {
    if (!choses.length || recente(pasCetteFois.get(f.id)) || recente(parties.get(f.id))) continue;
    // Déjà en contact : un rendez-vous pris, un devis qui attend ou à facturer, une facture en retard. Ce n'est pas le moment.
    if (passages.some((p) => p.etat === "a-venir") || choses.some((x) => x.retard) || documents.some((d) => ["brouillon", "ouvert", "accepte"].includes(suivi(d, auj).statut))) continue;
    if (!PAR.some(([k, moyen]) => f[k] && peutRecevoir(f, "offre", { semblable: true, at, moyen, venu: passages.some((p) => p.etat === "passe") }).oui)) continue;
    const saines = choses.filter((x) => !DELICAT.test(x.mots));
    /** La dernière fois que c'est arrivé, si sa date revient dans la fenêtre. */
    const revient = (re: (x: Interne) => boolean, avant: number, apres: number) => { const x = saines.find(re); if (!x) return null; const vise = unAnApres(x.le), j = ecart(auj, vise); return j <= avant && j >= -apres ? { x, vise } : null; };
    const evenement = revient((x) => EVENEMENT.test(x.mots), 28, -2), entretien = revient((x) => (x.sorte === "travail" || x.sorte === "rendez-vous") && ENTRETIEN.test(x.mots) && !PREMIER_ENTRETIEN.test(x.mots), 30, 30);
    const pose = (o: Pick<Occasion, "genre" | "fete" | "vise">, x: Interne) => out.push({ pour: "relance", ficheId: f.id, nom: f.nom, chose: chose(x), ...o });
    if (evenement) { pose({ genre: "evenement", vise: evenement.vise }, evenement.x); continue; }
    if (entretien) { pose({ genre: "entretien", vise: entretien.vise }, entretien.x); continue; }
    for (const { k, le, avant } of fetes) {
      if (choses.some((x) => ecart(x.le, le) <= 45)) continue; // déjà revenue pour cette fête
      const x = saines.find((c) => { const j = ecart(c.le, avant); return FETES[k].mots.test(c.mots) ? j >= -2 && j <= 60 : c.sorte === "achat" ? j >= 0 && j <= 21 : c.sorte === "table" && j >= -1 && j <= 1; });
      if (x) { pose({ genre: "fete", fete: k, vise: le }, x); break; }
    }
  }
  return out.sort((a, b) => a.vise!.localeCompare(b.vise!));
}
/** Les deux occasions, lues en une fois. */
export function leBonMoment(projectId: string, at = now()): { avis: Occasion[]; relances: Occasion[] } {
  const d = lesDossiers(projectId, at);
  return { avis: lesAvis(projectId, d), relances: lesRelances(projectId, d, at) };
}
function memo<T>(f: () => T): () => T { let v: { x: T } | undefined; return () => (v ??= { x: f() }).x; }

/** « 14 janvier 2026 » dans la langue de l'écran ; l'année seulement quand ce n'est pas la même. */
export function jourDit(ymd: string, langue: "fr" | "en", at = now()): string {
  const annee = ymd.slice(0, 4) !== new Date(at).toISOString().slice(0, 4);
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString(langue === "en" ? "en-GB" : "fr-FR", { timeZone: "UTC", day: "numeric", month: "long", ...(annee ? { year: "numeric" } : {}) }).replace(/^1 /, langue === "en" ? "1 " : "1er ");
}
/** Pourquoi elle, pourquoi maintenant : la chose et sa date, rien de plus. Pour l'écran et pour SINA. */
export function raisonDe(o: Occasion, at = now()): string {
  const fr = (x: string) => jourDit(x, "fr", at), en = (x: string) => jourDit(x, "en", at), { le, quoi, sorte } = o.chose, q = quoi ? ` : « ${quoi} »` : "", qe = quoi ? `: “${quoi}”` : "";
  const fait = sorte === "contact" ? L(`Dernier contact le ${fr(le)}`, `Last contact on ${en(le)}`) : sorte === "rendez-vous" ? L(`Rendez-vous du ${fr(le)}${q}`, `Appointment on ${en(le)}${qe}`) : sorte === "table" ? L(`Table du ${fr(le)}`, `Table on ${en(le)}`) : sorte === "achat" ? L(`Commande du ${fr(le)}${q}`, `Order of ${en(le)}${qe}`) : L(`Prestation du ${fr(le)}${q}`, `Work done on ${en(le)}${qe}`);
  if (o.pour === "avis") return `${fait}.`;
  if (o.genre === "fete") { const f = FETES[o.fete!].nom; return L(`${fait}. ${f[0].charAt(0).toUpperCase()}${f[0].slice(1)} revient le ${fr(o.vise!)}.`, `${fait}. ${f[1]} is back on ${en(o.vise!)}.`); }
  const jours = ecart(jourDe(at, "Europe/Paris"), o.vise!);
  return `${fait}. ${jours > 0 ? L(`Cela fera un an le ${fr(o.vise!)}.`, `That will be a year ago on ${en(o.vise!)}.`) : L("Cela fait un an.", "That was a year ago.")}`;
}
