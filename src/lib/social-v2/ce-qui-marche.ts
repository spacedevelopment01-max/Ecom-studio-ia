/**
 * CE QUI A MARCHÉ SUR SES RÉSEAUX, AVEC SES CHIFFRES À LUI (23 décembre 2026, engagement du point du mois : « ce qui a le mieux marché »). Les
 * réseaux ne sont pas reliés au Studio (décision du propriétaire) : il lit les chiffres dans l'application du réseau et les note ici, ou les dit à
 * SINA. Rien n'est estimé : une publication sans chiffre reste sans chiffre, et on compare seulement ce qui a été noté.
 */
import { all, one, run } from "../db";
import { HttpError } from "../auth";
import { L } from "../i18n-server";
import type { Project } from "../projects";
import { recordMetrics } from "./analytics";
import { platformSpec } from "./platforms";

/** Ce qu'il lit sous sa publication : combien l'ont vue, combien ont réagi, combien ont cliqué ou écrit. */
export type Chiffres = { vues: number | null; reactions: number | null; clics: number | null };
const MESURE = { vues: "views", reactions: "interactions", clics: "clicks" } as const, NOMS = Object.keys(MESURE) as (keyof Chiffres)[];
export const CHIFFRE_MAX = 1_000_000_000;

export function chiffresDe(postId: string): Chiffres {
  const l = all<{ metric: string; value: number }>("SELECT metric, value FROM post_metrics WHERE post_id=?", postId), lu = (m: string) => l.find((x) => x.metric === m)?.value ?? null;
  return { vues: lu("views") ?? lu("impressions"), reactions: lu("interactions"), clics: lu("clicks") };
}
/** Il note (ou corrige) ses chiffres ; null efface. Seulement sur une publication déjà en ligne. */
export function noterChiffres(p: Pick<Project, "id">, postId: string, v: Partial<Chiffres>): Chiffres {
  const r = one<{ status: string }>("SELECT status FROM posts WHERE id=? AND project_id=?", postId, p.id);
  if (!r) throw new HttpError(404, L("Cette publication n'est plus là.", "This post is no longer here."));
  if (r.status !== "published") throw new HttpError(409, L("Les chiffres se notent une fois la publication en ligne.", "Figures are noted once the post is live."));
  for (const k of NOMS) {
    const x = v[k];
    if (x === undefined) continue;
    if (x === null) { run("DELETE FROM post_metrics WHERE post_id=? AND metric=?", postId, MESURE[k]); continue; }
    if (!Number.isInteger(x) || x < 0 || x > CHIFFRE_MAX) throw new HttpError(400, L("Un chiffre est un nombre entier, sans signe.", "A figure is a whole number."));
    recordMetrics(postId, { [MESURE[k]]: x }, "client");
  }
  return chiffresDe(postId);
}

export type CeQuiMarche = { publiees: number; mesurees: number; vues: number | null; reactions: number | null; clics: number | null; /** La plus vue (à défaut, celle qui a le plus fait réagir), comparée aux autres quand il y en a au moins une autre. */ meilleure: { id: string; titre: string; reseau: string; vues: number | null; reactions: number | null; /** Combien de fois la moyenne des autres, arrondi au dixième ; null : rien à comparer. */ fois: number | null } | null };
/** Ce qui a marché entre deux instants, d'après les seuls chiffres notés. */
export function ceQuiMarche(projectId: string, debut: number, fin: number): CeQuiMarche {
  const l = all<{ id: string; title: string; caption: string; network: string }>("SELECT id,title,caption,network FROM posts WHERE project_id=? AND status='published' AND published_at>=? AND published_at<? ORDER BY published_at", projectId, debut, fin).map((x) => ({ ...x, c: chiffresDe(x.id) }));
  const mesurees = l.filter((x) => x.c.vues != null || x.c.reactions != null || x.c.clics != null), somme = (k: keyof Chiffres) => { const v = mesurees.map((x) => x.c[k]).filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) : null; };
  const cle: "vues" | "reactions" = mesurees.some((x) => x.c.vues != null) ? "vues" : "reactions", rang = mesurees.filter((x) => x.c[cle] != null).sort((a, b) => b.c[cle]! - a.c[cle]!), un = rang[0], autres = rang.slice(1), moyenne = autres.length ? autres.reduce((n, x) => n + x.c[cle]!, 0) / autres.length : 0;
  return {
    publiees: l.length, mesurees: mesurees.length, vues: somme("vues"), reactions: somme("reactions"), clics: somme("clics"),
    meilleure: un && un.c[cle]! > 0 ? { id: un.id, titre: (un.title || un.caption).trim().slice(0, 90) || L("sans titre", "untitled"), reseau: platformSpec(un.network).label, vues: un.c.vues, reactions: un.c.reactions, fois: moyenne > 0 ? Math.round((10 * un.c[cle]!) / moyenne) / 10 : null } : null,
  };
}
