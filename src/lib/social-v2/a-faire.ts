/**
 * COMBIEN DE PUBLICATIONS ATTENDENT LE CLIENT (23 décembre 2026). Vu à l'écran : le menu annonçait 1, la page « 10 publications à relire ». Le menu ne
 * comptait que celles « à relire » et oubliait celles qu'un contrôle retient. Même règle (`etat.ts`) et même période que l'onglet.
 */
import { all, now, one } from "../db";
import { publicationsHorsAngle } from "../marketing-strategy";
import { strategyVisibilitySql } from "../marketing-strategy/visibility";
import type { Project } from "../projects";
import { aFaire, etatDe } from "./etat";
import { checkPost } from "./quality";

const JOUR = 86_400_000;
/** Ce que l'onglet montre en s'ouvrant : une semaine avant, deux mois après, et ce qui n'a pas de date. */
export const PERIODE_DES_PUBLICATIONS = { avant: 7 * JOUR, apres: 62 * JOUR };
/** Seules celles déjà validées demandent un contrôle (3 millièmes de seconde chacune) : le compte est gardé un court moment. */
const VALIDEES = new Set(["approved", "scheduled", "paused"]), GARDE_MS = 15_000;
const garde = new Map<string, { cle: string; le: number; n: number }>();

export function publicationsAFaire(p: Project): number {
  const v = one<{ n: number; m: number | null }>("SELECT COUNT(*) n, MAX(updated_at) m FROM posts WHERE project_id=?", p.id)!, cle = `${v.n}:${v.m}`, g = garde.get(p.id);
  if (!v.n) return 0;
  if (g?.cle === cle && now() - g.le < GARDE_MS) return g.n;
  const rows = all<{ id: string; status: string; scheduled_at: number | null; engine: string | null }>(
    `SELECT p.id, p.status, p.scheduled_at, p.engine FROM posts p WHERE p.project_id=? AND ${strategyVisibilitySql(p.id, "post", "p.id")} AND p.status NOT IN ('cancelled','published','publishing') AND ((p.scheduled_at >= ? AND p.scheduled_at < ?) OR p.scheduled_at IS NULL)`,
    p.id, now() - PERIODE_DES_PUBLICATIONS.avant, now() + PERIODE_DES_PUBLICATIONS.apres);
  const horsAngle = publicationsHorsAngle(p.id);
  const n = rows.filter((r) => {
    const c = VALIDEES.has(r.status) && r.engine === "v2" ? checkPost(p, r.id) : null;
    return aFaire(etatDe({ status: r.status, scheduledAt: r.scheduled_at, blocking: c?.blocking ?? [], aRegarder: c?.aRegarder?.length ?? 0, horsAngle: horsAngle.get(r.id) ?? null }, false));
  }).length;
  garde.set(p.id, { cle, le: now(), n });
  return n;
}
