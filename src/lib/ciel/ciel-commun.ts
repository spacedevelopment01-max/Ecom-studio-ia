/**
 * Le ciel partagé : ce que chacun a le droit de voir des projets des autres. Tout est décidé ici, sur le serveur.
 *
 * Un projet verrouillé (le cas par défaut : ouvrir aux visites est éteint tant que son propriétaire ne l'a pas allumé)
 * n'est qu'une constellation anonyme : sa forme, sa grande famille de métiers (pour les amas, jamais son métier précis)
 * et s'il dort. Jamais son nom, ses couleurs, son avancement, son métier précis ni son vrai numéro : sa clé est une
 * empreinte. « Une étape finie quelque part » ne sort que sous la forme d'un éclat, sans date ni étape.
 *
 * La grande constellation du mois (23 décembre 2026) ne sort que sous la forme d'un nombre : combien de clients ont atteint leur
 * objectif ce mois-ci, et si celui qui regarde en est. Jamais lesquels, ni quand, ni quel objectif.
 *
 * Un projet ouvert aux visites montre en plus son nom, ses couleurs et l'état de ses étoiles ; sa visite montre sa marque
 * et l'adresse de son site. On regarde, on ne modifie rien. Ce que le client a dit à SINA ne sort jamais.
 *
 * Trois choses s'y ajoutent, chacune avec sa règle : la constellation à la une, parmi les projets ouverts (`a-la-une.ts`) ; les ponts
 * entre partenaires, dont le nom ne sort que chez les deux partenaires (`ponts.ts`) ; les exemples du Studio, qui sont des projets
 * de l'administrateur (`exemples.ts`).
 */
import { all, id as nouvelId, json, now, one, run } from "../db";
import { journeyOfProject } from "../syna-agent/construction";
import { PHASES } from "../syna-agent/journey";
import { etoileDe } from "../syna-agent/etoiles";
import { aLaUne } from "./a-la-une";
import { cleDuProjet, formeDuProjet } from "./constellations";
import { lesExemples, phraseDeLExemple } from "./exemples";
import type { Forme } from "./forme";
import { familleDe, type Famille } from "./familles";
import { adressePubliqueDuSite } from "../sites/store";
import { lesPonts } from "./ponts";
import { soleilDe, type Couleurs, type EtatEtoile } from "./vue";
import { moisDe } from "../suivi/mois";

/** Au-delà, les plus anciens ne sont pas envoyés : le ciel reste fluide. */
export const AUTRES_MAX = 200;
/** Un éclat n'est montré que pour une étape finie depuis moins longtemps que cela. */
export const ECLAT_FENETRE = 10 * 60_000;

export { cleDuProjet };

export type AstreCommun = {
  cle: string;
  famille: Famille;
  forme: Forme;
  ouvert: boolean;
  endormi: boolean;
  /** Seulement pour un projet ouvert aux visites (son nom aussi pour son partenaire, qui l'a accepté). */
  nom?: string;
  couleurs?: Couleurs | null;
  etats?: EtatEtoile[];
  /** Ce compte est relié à lui par un pont de lumière. */
  partenaire?: true;
};
/** Un exemple du Studio : un projet de l'administrateur, montré avec sa phrase. */
export type ExempleVu = { cle: string; nom: string; phrase: string; forme: Forme; couleurs: Couleurs | null; etats: EtatEtoile[] };

type Ligne = { id: string; status: string; sector: string | null; ciel_ouvert: number };

/** L'heure de la dernière étape finie d'un projet (usage interne : elle ne sort jamais telle quelle). */
export function derniereEtape(projectId: string): number {
  const j = journeyOfProject(projectId);
  return j ? Math.max(0, ...Object.values(j.steps).filter((s) => s.status === "done").map((s) => s.at ?? 0)) : 0;
}

const HEX = /^#[0-9a-f]{3,8}$/i;
/**
 * Ce qu'un projet ouvert laisse voir, et rien de plus : son nom (celui de sa marque), sa phrase, ses couleurs et l'état de
 * ses neuf étoiles. Lu directement, sans passer par le tableau de bord de son propriétaire.
 */
function apercu(projectId: string): { nom: string; phrase: string | null; couleurs: string[]; etats: EtatEtoile[] } | null {
  const p = one<{ name: string; brand_json: string | null }>("SELECT name, brand_json FROM projects WHERE id=?", projectId);
  if (!p) return null;
  const b = json<{ name?: unknown; tagline?: unknown; palette?: Record<string, unknown> }>(p.brand_json ?? "{}", {});
  const j = journeyOfProject(projectId);
  return {
    nom: typeof b.name === "string" && b.name.trim() ? b.name.trim() : p.name,
    phrase: typeof b.tagline === "string" && b.tagline.trim() ? b.tagline.trim() : null,
    couleurs: Object.values(b.palette ?? {}).filter((c): c is string => typeof c === "string" && HEX.test(c)).slice(0, 6),
    // « Attend ton avis » ne s'adresse qu'à lui : pour les autres, l'étape est simplement en cours.
    etats: PHASES.map((ph) => { const e = j ? etoileDe(projectId, j, ph) : "avenir"; return e === "avis" ? "cours" : e; }),
  };
}

/** Ce qu'un autre compte voit d'un projet. Les champs privés ne sont posés que si le projet est ouvert. */
export function astreVu(p: Ligne): AstreCommun {
  const base: AstreCommun = { cle: cleDuProjet(p.id), famille: familleDe(p.sector), forme: formeDuProjet(p.id), ouvert: !!p.ciel_ouvert, endormi: p.status === "paused" };
  if (!p.ciel_ouvert) return base;
  const a = apercu(p.id);
  return a ? { ...base, nom: a.nom, couleurs: soleilDe(a.couleurs), etats: a.etats } : base;
}

export type CielCommun = {
  autres: AstreCommun[];
  total: number;
  /** Les clés des constellations où une étape vient d'être finie (depuis `depuis`, au plus dix minutes) : sans nom, sans étape. */
  eclats: string[];
  /** Les visites reçues par mes projets ouverts depuis `depuis`. */
  regards: { projectId: string; at: number }[];
  /** La constellation à la une cette semaine ; `aMoi` : le numéro de mon projet quand c'est la mienne. */
  une: { cle: string; nom: string; aMoi: string | null } | null;
  /** Les ponts que ce compte a le droit de voir. Une extrémité est le numéro de mon projet, ou la clé de celui d'un autre. */
  ponts: { a: string; b: string; mien: boolean }[];
  exemples: ExempleVu[];
  /** Les clients qui ont atteint leur objectif ce mois-ci (null : personne encore, rien ne se montre). */
  grande: GrandeDuMois | null;
};

export type GrandeDuMois = { month: string; /** Combien de clients. */ n: number; /** Celui qui regarde en fait partie. */ moi: boolean };
/** Un client compte une fois, quel que soit le nombre de ses projets. Le mois est celui de Paris, le même pour tout le ciel. */
export function grandeDuMois(userId: string, at = now()): GrandeDuMois | null {
  const month = moisDe(at, "Europe/Paris");
  const l = all<{ user_id: string }>("SELECT DISTINCT p.user_id FROM objectifs_du_mois o JOIN projects p ON p.id=o.project_id WHERE o.month=? AND o.atteint_at IS NOT NULL AND o.arrete_at IS NULL AND p.archived=0 AND p.hidden=0", month);
  return l.length ? { month, n: l.length, moi: l.some((x) => x.user_id === userId) } : null;
}

/** Les projets des autres, tels que ce compte peut les voir, et les visites reçues par ses projets ouverts depuis `depuis`. */
export function cielCommun(userId: string, depuis = 0, at = now()): CielCommun {
  const montres = lesExemples(), horsExemples = "p.archived=0 AND p.hidden=0 AND NOT (p.ciel_exemple IS NOT NULL AND EXISTS (SELECT 1 FROM users u WHERE u.id=p.user_id AND u.role='admin'))";
  const lignes = all<Ligne>(`SELECT p.id, p.status, p.sector, p.ciel_ouvert FROM projects p WHERE p.user_id<>? AND ${horsExemples} ORDER BY p.updated_at DESC LIMIT ?`, userId, AUTRES_MAX);
  const total = one<{ n: number }>(`SELECT COUNT(*) n FROM projects p WHERE p.user_id<>? AND ${horsExemples}`, userId)?.n ?? 0;
  const regards = all<{ project_id: string; at: number }>("SELECT r.project_id, r.at FROM ciel_regards r JOIN projects p ON p.id=r.project_id WHERE p.user_id=? AND r.at>? ORDER BY r.at DESC LIMIT 20", userId, depuis);
  const miens = new Set(all<{ id: string }>("SELECT id FROM projects WHERE user_id=? AND archived=0 AND hidden=0", userId).map((x) => x.id));
  // La une et mes partenaires sont toujours dans mon ciel, même quand il est trop plein pour montrer tout le monde.
  const elue = aLaUne(at), ponts = lesPonts(), partenaires = new Set(ponts.flatMap((p) => (miens.has(p.projet) && !miens.has(p.autre) ? [p.autre] : miens.has(p.autre) && !miens.has(p.projet) ? [p.projet] : [])));
  const la = new Set(lignes.map((l) => l.id));
  for (const id of [elue?.projectId, ...partenaires]) if (id && !miens.has(id) && !la.has(id)) { const l = one<Ligne>(`SELECT p.id, p.status, p.sector, p.ciel_ouvert FROM projects p WHERE p.id=? AND ${horsExemples}`, id); if (l) { lignes.push(l); la.add(id); } }
  const ouverts = new Set(lignes.filter((l) => l.ciel_ouvert).map((l) => l.id));
  const seuil = Math.max(depuis, at - ECLAT_FENETRE);
  const eclats = lignes.filter((l) => derniereEtape(l.id) > seuil).map((l) => cleDuProjet(l.id));
  const autres = lignes.map((l) => { const v = astreVu(l); return partenaires.has(l.id) ? { ...v, nom: v.nom ?? apercu(l.id)?.nom, partenaire: true as const } : v; });
  const bout = (id: string) => (miens.has(id) ? id : cleDuProjet(id));
  return {
    autres, total, eclats, grande: grandeDuMois(userId, at), regards: regards.map((r) => ({ projectId: r.project_id, at: r.at })),
    une: elue ? { cle: cleDuProjet(elue.projectId), nom: apercu(elue.projectId)?.nom ?? "", aMoi: miens.has(elue.projectId) ? elue.projectId : null } : null,
    // Un pont à moi se voit toujours ; celui de deux autres, seulement s'ils sont tous deux ouverts aux visites.
    ponts: ponts.flatMap((p) => { const mien = miens.has(p.projet) || miens.has(p.autre), vus = [p.projet, p.autre].every((id) => miens.has(id) || la.has(id)); return vus && (mien || (ouverts.has(p.projet) && ouverts.has(p.autre))) ? [{ a: bout(p.projet), b: bout(p.autre), mien }] : []; }),
    exemples: montres.flatMap((x) => { const a = apercu(x.id); return a ? [{ cle: cleDuProjet(x.id), nom: a.nom, phrase: x.phrase, forme: formeDuProjet(x.id), couleurs: soleilDe(a.couleurs), etats: a.etats }] : []; }),
  };
}

/** Le propriétaire ouvre ou referme son projet aux visites. */
export function ouvrirAuxVisites(userId: string, projectId: string, ouvert: boolean): boolean {
  return run("UPDATE projects SET ciel_ouvert=? WHERE id=? AND user_id=? AND archived=0", ouvert ? 1 : 0, projectId, userId).changes === 1;
}

export const estOuvert = (projectId: string) => !!one<{ o: number }>("SELECT ciel_ouvert o FROM projects WHERE id=?", projectId)?.o;

export type Visite = {
  cle: string;
  forme: Forme;
  nom: string;
  couleurs: Couleurs | null;
  etats: EtatEtoile[];
  marque: { nom: string | null; phrase: string | null; couleurs: string[] } | null;
  site: string | null;
  /** Exemple du Studio : la phrase de l'administrateur. */
  exemple?: string;
};

/**
 * Un projet ouvert, vu par un visiteur : sa constellation, sa marque et l'adresse de son site. Ce que le client a dit
 * à SINA (sa fiche, ses notes, ses faits), son angle, ses chiffres et ses fichiers ne sortent jamais d'ici. La visite
 * est notée, sauf celle du propriétaire lui-même. Un projet verrouillé ou inconnu : rien (null).
 */
export function visiteDuProjet(cle: string, visiteurId: string, at = now()): Visite | null {
  const p = projetOuvert(cle), v = p && laVisite(p);
  if (!p || !v) return null;
  if (p.user_id !== visiteurId) {
    // Une visite par personne et par quart d'heure suffit à faire passer la comète.
    const recente = one("SELECT 1 FROM ciel_regards WHERE project_id=? AND user_id=? AND at>?", p.id, visiteurId, at - 15 * 60_000);
    if (!recente) run("INSERT INTO ciel_regards(id, project_id, user_id, at) VALUES(?,?,?,?)", nouvelId(), p.id, visiteurId, at);
  }
  return v;
}
/**
 * La même visite, pour quelqu'un qui arrive du site du client en cliquant sur son badge, sans compte au Studio : seulement si le
 * projet est ouvert aux visites ET si le client a allumé le badge (les deux le disent en clair). Elle n'est pas notée.
 */
export function visiteDepuisLeBadge(cle: string): Visite | null {
  const p = projetOuvert(cle);
  return p?.badge_studio ? laVisite(p) : null;
}

type ProjetOuvert = { id: string; user_id: string; store_url: string | null; badge_studio: number };
/** Le projet ouvert aux visites, ou l'exemple du Studio, que cette clé désigne. Une clé qui n'en est pas une ne fouille pas la base. */
const projetOuvert = (cle: string): ProjetOuvert | null => (/^[0-9a-f]{20}$/.test(cle) ? all<ProjetOuvert>("SELECT p.id, p.user_id, p.store_url, p.badge_studio FROM projects p JOIN users u ON u.id=p.user_id WHERE (p.ciel_ouvert=1 OR (p.ciel_exemple IS NOT NULL AND u.role='admin')) AND p.archived=0 AND p.hidden=0").find((x) => cleDuProjet(x.id) === cle) ?? null : null);
function laVisite(p: ProjetOuvert): Visite | null {
  const d = apercu(p.id), exemple = phraseDeLExemple(p.id);
  if (!d) return null;
  // L'adresse de sa boutique, sinon celle du site que le Studio héberge et qui est vraiment en ligne.
  const site = typeof p.store_url === "string" && /^https:\/\//.test(p.store_url) ? p.store_url : adressePubliqueDuSite(p.id);
  return {
    cle: cleDuProjet(p.id),
    forme: formeDuProjet(p.id),
    nom: d.nom,
    couleurs: soleilDe(d.couleurs),
    etats: d.etats,
    marque: { nom: d.nom, phrase: d.phrase, couleurs: d.couleurs },
    site,
    ...(exemple ? { exemple } : {}),
  };
}
