/**
 * La vie de la constellation d'un projet, lue sur le serveur dans ce qui existe vraiment. Rien n'est inventé : une
 * donnée absente reste absente (null, liste vide), et le ciel n'allume alors rien.
 *
 * - la forme du projet (gardée pour toujours) et s'il est ouvert aux visites ;
 * - la naissance : la date où chacune des neuf étapes a été finie (pour la rejouer en trente secondes) ;
 * - la mise en ligne (l'aurore) et la date de création (l'anneau d'anniversaire) ;
 * - la croissance : le vrai travail de chaque mois (tâches finies), en petites étoiles ;
 * - les produits, en étoiles autour de « L'activité » ;
 * - les demandes reçues par le site (la boîte des demandes) ;
 * - l'activité du site (ses vraies visites de la semaine), pour qu'elle brille ;
 * - la première vente réglée (gestion commerciale), pour l'aurore si le client le veut.
 */
import { all, json, one } from "../db";
import { listProducts } from "../products/catalog";
import { journeyOfProject } from "../syna-agent/construction";
import { PHASES } from "../syna-agent/journey";
import { suiviAllume } from "../suivi/reglages";
import { chiffres } from "../gestion/store";
import { formeDuProjet } from "./constellations";
import type { Forme } from "./forme";

export type VieDuProjet = {
  forme: Forme;
  ouvert: boolean;
  creeLe: number;
  /** Pour chaque étape (1 à 9), la date où elle a été finie, ou null. */
  naissance: (number | null)[];
  enLigneLe: number | null;
  croissance: { mois: string; taches: number; etoiles: number }[];
  produits: { id: string; nom: string }[];
  produitsTotal: number;
  demandes: { nonLues: number; recentes: number[] } | null;
  activite: { semaine: number; avant: number } | null;
  premiereVente: string | null;
  /** Il veut la fêter, il ne le veut pas, ou il n'a rien choisi (`null`). */
  feteVente: boolean | null;
};

/** Le vrai travail d'un mois devient de petites étoiles : une pour quatre tâches finies, au moins une, au plus six. */
export const etoilesDuMois = (taches: number) => (taches <= 0 ? 0 : Math.min(6, Math.max(1, Math.round(taches / 4))));

const mois = (at: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit" }).format(at);

export function vieDuProjet(projectId: string, at = Date.now()): VieDuProjet | null {
  const p = one<{ created_at: number; ciel_ouvert: number; business_type: string; settings_json: string }>("SELECT created_at, ciel_ouvert, business_type, settings_json FROM projects WHERE id=?", projectId);
  if (!p) return null;
  const j = journeyOfProject(projectId);
  const naissance = PHASES.map((ph) => {
    if (!j) return null;
    const st = (ph.steps as readonly number[]).map((n) => j.steps[n]);
    if (!st.every((s) => s && (s.status === "done" || s.status === "skipped")) || !st.some((s) => s?.status === "done")) return null;
    return Math.max(0, ...st.map((s) => (s?.status === "done" ? s.at ?? 0 : 0))) || null;
  });

  // La mise en ligne : l'étape finie, sinon la première fois que le site a été servi en ligne.
  let enLigneLe = naissance[5];
  if (!enLigneLe) {
    try { enLigneLe = one<{ at: number }>("SELECT MIN(at) at FROM site_live_history WHERE project_id=? AND action='publish'", projectId)?.at ?? null; } catch { enLigneLe = null; }
  }

  // Le vrai travail : les tâches de fond finies, mois par mois (la conversation elle-même n'en est pas une).
  const lignes = all<{ finished_at: number }>("SELECT finished_at FROM jobs WHERE project_id=? AND status='done' AND finished_at IS NOT NULL AND type<>'syna.agent' AND finished_at<=?", projectId, at);
  const parMois = new Map<string, number>();
  for (const l of lignes) parMois.set(mois(l.finished_at), (parMois.get(mois(l.finished_at)) ?? 0) + 1);
  const croissance = [...parMois.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([m, taches]) => ({ mois: m, taches, etoiles: etoilesDuMois(taches) }));

  // Une entreprise de services n'a pas de catalogue : une étoile de produit y mènerait à un écran qui dit « Vous vendez des prestations ».
  const actifs = p.business_type === "services" ? [] : listProducts(projectId).filter((x) => x.status === "active" && x.data.title?.trim());
  const produits = actifs.slice(0, 8).map((x) => ({ id: x.id, nom: x.data.title.trim() }));

  let demandes: VieDuProjet["demandes"] = null;
  if (suiviAllume("demandes")) {
    try {
      const nonLues = one<{ n: number }>("SELECT COUNT(*) n FROM site_requests WHERE project_id=? AND read_at IS NULL", projectId)?.n ?? 0;
      const recentes = all<{ created_at: number }>("SELECT created_at FROM site_requests WHERE project_id=? AND created_at>? ORDER BY created_at DESC LIMIT 20", projectId, at - 14 * 86_400_000).map((r) => r.created_at);
      const total = one<{ n: number }>("SELECT COUNT(*) n FROM site_requests WHERE project_id=?", projectId)?.n ?? 0;
      // L'étoile « Les demandes » naît avec la première vraie demande reçue par le site.
      demandes = total > 0 ? { nonLues, recentes } : null;
    } catch { demandes = null; }
  }

  let activite: VieDuProjet["activite"] = null;
  try {
    const jour = (d: number) => new Date(at - d * 86_400_000).toISOString().slice(0, 10);
    const semaine = one<{ n: number | null }>("SELECT SUM(requests) n FROM site_traffic WHERE project_id=? AND day>?", projectId, jour(7))?.n ?? 0;
    const avant = one<{ n: number | null }>("SELECT SUM(requests) n FROM site_traffic WHERE project_id=? AND day>? AND day<=?", projectId, jour(35), jour(7))?.n ?? 0;
    activite = semaine || avant ? { semaine, avant } : null;
  } catch { activite = null; }

  let premiereVente: string | null = null;
  try {
    const dates = chiffres(projectId).documents.flatMap((d) => (d.valeur.type === "facture" ? d.valeur.paiements.filter((x) => !x.annule && x.montant > 0).map((x) => x.date) : []));
    premiereVente = dates.sort()[0] ?? null;
  } catch { premiereVente = null; }

  return { forme: formeDuProjet(projectId), ouvert: !!p.ciel_ouvert, creeLe: p.created_at, naissance, enLigneLe, croissance, produits, produitsTotal: actifs.length, demandes, activite, premiereVente, feteVente: json<{ feteVente?: boolean }>(p.settings_json, {}).feteVente ?? null };
}

/**
 * L'éclat du site : plus il est visité cette semaine par rapport à son habitude (les quatre semaines d'avant), plus la
 * constellation brille. Sans chiffre, elle garde sa lumière normale (1).
 */
export function eclatDuSite(a: VieDuProjet["activite"]): number {
  if (!a || a.semaine <= 0) return 1;
  const habitude = a.avant / 4;
  if (habitude <= 0) return 1.15;
  return Math.max(0.9, Math.min(1.4, 1 + 0.25 * Math.log2(a.semaine / habitude)));
}

/** Les années pleines depuis la création, et si c'est la semaine de l'anniversaire. */
export function anniversaire(creeLe: number, at = Date.now()): { annees: number; cetteSemaine: boolean; prochain: number } {
  const d = new Date(creeLe);
  let annees = new Date(at).getUTCFullYear() - d.getUTCFullYear();
  const jourJ = (n: number) => Date.UTC(d.getUTCFullYear() + n, d.getUTCMonth(), d.getUTCDate());
  if (jourJ(annees) > at) annees--;
  annees = Math.max(0, annees);
  const dernier = jourJ(annees);
  return { annees, cetteSemaine: annees > 0 && at - dernier < 7 * 86_400_000, prochain: jourJ(annees + 1) };
}
