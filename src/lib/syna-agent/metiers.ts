/**
 * CE QUE SINA SAIT DU MÉTIER DE SON CLIENT (22 décembre 2026). « Pas adapté à mon entreprise » : c'est le deuxième reproche que
 * les petits patrons font aux assistants. Un coiffeur, un couvreur et un créateur de bijoux n'ont ni les mêmes journées, ni les
 * mêmes dates, ni les mêmes pièges. Le cahier `docs/sina-savoir/metiers.md` les dit ; ce module choisit la ou les bonnes fiches
 * d'après les mots de son activité, et ce que son calendrier à lui prépare ces semaines-ci. Aucune IA.
 */
import fs from "node:fs";
import path from "node:path";
import type { Project } from "../projects";
import { brandKnowledgeDir } from "./brand-knowledge";
import { ditLeMot, plat } from "./faits-a-montrer";
import type { Journey } from "./journey";

export const CAHIER_DES_METIERS = "metiers.md";
type Quand = "toujours" | "produits" | "services" | { mots: string[] };
export type FicheMetier = { nom: string; quand: Quand; texte: string; calendrier: { mois: number; quoi: string }[] };

/** Lit le texte du cahier (exposé pour les essais). Une fiche mal formée est une erreur claire, jamais une fiche en moins. */
export function lireLesMetiers(md: string): FicheMetier[] {
  const fiches: FicheMetier[] = [];
  for (const bloc of md.split(/^## /mu).slice(1)) {
    const [titre, ...reste] = bloc.split("\n"), h = /^Métier\s*:\s*(.+?)\s*\(quand\s*:\s*(.+)\)\s*$/u.exec(titre);
    if (!h) throw new Error(`Cahier des métiers : titre illisible « ${titre.slice(0, 80)} ».`);
    const q = h[2].trim(), quand: Quand = q === "toujours" || q === "produits" || q === "services" ? q : /^mots\s/u.test(q) ? { mots: q.slice(5).split(",").map((m) => plat(m.trim())).filter(Boolean) } : (() => { throw new Error(`Cahier des métiers : « ${h[1]} » sans « quand » lisible.`); })();
    const [texte, dates = ""] = reste.join("\n").split(/^### Calendrier\s*$/mu);
    fiches.push({ nom: h[1], quand, texte: texte.trim(), calendrier: dates.split("\n").filter((l) => /^-\s/u.test(l)).map((l) => {
      const m = /^-\s+(\d{1,2})\s+\|\s+(.+)$/u.exec(l), mois = Number(m?.[1]);
      if (!m || mois < 1 || mois > 12) throw new Error(`Cahier des métiers : date illisible « ${l.slice(0, 80)} ».`);
      return { mois, quoi: m[2].trim() };
    }) });
  }
  if (!fiches.length) throw new Error("Cahier des métiers : aucune fiche.");
  return fiches;
}

const cache = new Map<string, FicheMetier[]>();
export function cahierDesMetiers(): FicheMetier[] {
  const file = path.join(brandKnowledgeDir(), CAHIER_DES_METIERS), hit = cache.get(file);
  if (hit) return hit;
  const lu = lireLesMetiers(fs.readFileSync(file, "utf8"));
  cache.set(file, lu);
  return lu;
}

/** Deux métiers au plus en dehors de la fiche commune : un restaurant qui vend ses bocaux en a deux, personne n'en a cinq. */
const METIERS_MAX = 2;
export function fichesPour(o: { business?: string | null; activite: string }, cahier = cahierDesMetiers()): FicheMetier[] {
  const t = plat(o.activite);
  const metiers = cahier.map((f) => ({ f, n: typeof f.quand === "object" ? f.quand.mots.filter((m) => ditLeMot(t, m)).length : 0 })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, METIERS_MAX).map((x) => x.f);
  return cahier.filter((f) => f.quand === "toujours" || f.quand === o.business || (f.quand === "produits" && o.business === "products") || (f.quand === "services" && o.business === "services") || metiers.includes(f));
}

/** Les mots de son activité : ce qu'il a dit de son offre, puis ce que le Studio en a gardé. Jamais le nom de sa marque. */
export function activiteDe(p: Pick<Project, "product" | "services" | "business"> | null, j: Pick<Journey, "start"> | null): string {
  const dit = j?.start.offer?.status === "answered" ? j.start.offer.value : "", s = p?.services, o = p?.product as { name?: string; category?: string; domain?: string; summary?: string } | undefined;
  return [dit, o?.name, o?.category, o?.domain, dit ? "" : o?.summary, ...(s?.services ?? []).slice(0, 12).map((x) => x.name)].filter(Boolean).join(" . ");
}

/** Sa ou ses fiches, telles que SINA les lit. Vide tant que son activité n'est pas connue. */
export function leMetier(p: Project | null, j: Journey): string {
  const activite = activiteDe(p, j);
  if (!activite.trim()) return "";
  const fiches = fichesPour({ business: p?.business ?? (j.start.business?.status === "answered" ? j.start.business.value : null), activite });
  return ["Des repères, à vérifier avec lui : c'est lui qui connaît son métier. Ils servent à poser la bonne question au bon moment, pas à lui faire la leçon.", ...fiches.map((f) => `## ${f.nom}\n${f.texte}`)].join("\n\n");
}

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
/** Ce que son métier prépare ce mois-ci et le mois prochain. */
export function calendrierDuMetier(p: Project | null, j: Journey, mois: number): string[] {
  const activite = activiteDe(p, j);
  if (!activite.trim()) return [];
  const fiches = fichesPour({ business: p?.business ?? null, activite }), suivant = (mois % 12) + 1;
  return [mois, suivant].flatMap((m) => { const l = fiches.flatMap((f) => f.calendrier.filter((d) => d.mois === m).map((d) => d.quoi)); return l.length ? [`en ${MOIS[m - 1]} : ${l.join(" ; ")}`] : []; });
}
