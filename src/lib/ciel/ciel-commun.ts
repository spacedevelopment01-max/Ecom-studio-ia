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
 */
import { all, id as nouvelId, json, now, one, run } from "../db";
import { sha256 } from "../secrets";
import { journeyOfProject } from "../syna-agent/construction";
import { PHASES } from "../syna-agent/journey";
import { etoileDe } from "../syna-agent/etoiles";
import { formeDuProjet } from "./constellations";
import type { Forme } from "./forme";
import { familleDe, type Famille } from "./familles";
import { soleilDe, type Couleurs, type EtatEtoile } from "./vue";
import { moisDe } from "../suivi/mois";

/** Au-delà, les plus anciens ne sont pas envoyés : le ciel reste fluide. */
export const AUTRES_MAX = 200;
/** Un éclat n'est montré que pour une étape finie depuis moins longtemps que cela. */
export const ECLAT_FENETRE = 10 * 60_000;

export const cleDuProjet = (projectId: string) => sha256(`ciel:${projectId}`).slice(0, 20);

export type AstreCommun = {
  cle: string;
  famille: Famille;
  forme: Forme;
  ouvert: boolean;
  endormi: boolean;
  /** Seulement pour un projet ouvert aux visites. */
  nom?: string;
  couleurs?: Couleurs | null;
  etats?: EtatEtoile[];
};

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
    etats: PHASES.map((ph) => (j ? etoileDe(projectId, j, ph) : "avenir")),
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
  const lignes = all<Ligne>("SELECT id, status, sector, ciel_ouvert FROM projects WHERE user_id<>? AND archived=0 AND hidden=0 ORDER BY updated_at DESC LIMIT ?", userId, AUTRES_MAX);
  const total = one<{ n: number }>("SELECT COUNT(*) n FROM projects WHERE user_id<>? AND archived=0 AND hidden=0", userId)?.n ?? 0;
  const regards = all<{ project_id: string; at: number }>("SELECT r.project_id, r.at FROM ciel_regards r JOIN projects p ON p.id=r.project_id WHERE p.user_id=? AND r.at>? ORDER BY r.at DESC LIMIT 20", userId, depuis);
  const seuil = Math.max(depuis, at - ECLAT_FENETRE);
  const eclats = lignes.filter((l) => derniereEtape(l.id) > seuil).map((l) => cleDuProjet(l.id));
  return { autres: lignes.map(astreVu), total, eclats, regards: regards.map((r) => ({ projectId: r.project_id, at: r.at })), grande: grandeDuMois(userId, at) };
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
};

/**
 * Un projet ouvert, vu par un visiteur : sa constellation, sa marque et l'adresse de son site. Ce que le client a dit
 * à SINA (sa fiche, ses notes, ses faits), son angle, ses chiffres et ses fichiers ne sortent jamais d'ici. La visite
 * est notée, sauf celle du propriétaire lui-même. Un projet verrouillé ou inconnu : rien (null).
 */
export function visiteDuProjet(cle: string, visiteurId: string, at = now()): Visite | null {
  if (!/^[0-9a-f]{20}$/.test(cle)) return null;
  const p = all<{ id: string; user_id: string; store_url: string | null }>("SELECT id, user_id, store_url FROM projects WHERE ciel_ouvert=1 AND archived=0 AND hidden=0").find((x) => cleDuProjet(x.id) === cle);
  const d = p ? apercu(p.id) : null;
  if (!p || !d) return null;
  if (p.user_id !== visiteurId) {
    // Une visite par personne et par quart d'heure suffit à faire passer la comète.
    const recente = one("SELECT 1 FROM ciel_regards WHERE project_id=? AND user_id=? AND at>?", p.id, visiteurId, at - 15 * 60_000);
    if (!recente) run("INSERT INTO ciel_regards(id, project_id, user_id, at) VALUES(?,?,?,?)", nouvelId(), p.id, visiteurId, at);
  }
  const site = typeof p.store_url === "string" && /^https:\/\//.test(p.store_url) ? p.store_url : null;
  return {
    cle,
    forme: formeDuProjet(p.id),
    nom: d.nom,
    couleurs: soleilDe(d.couleurs),
    etats: d.etats,
    marque: { nom: d.nom, phrase: d.phrase, couleurs: d.couleurs },
    site,
  };
}
