/**
 * CE QUI A LE MIEUX MARCHÉ CE MOIS-CI, ET EN QUOI C'ÉTAIT DIFFÉRENT (engagement 1), dit par le code avec des chiffres comptés : la
 * publication la plus vue parmi celles dont il a noté les chiffres (social-v2/ce-qui-marche.ts), la page de son site la plus regardée,
 * ce qui s'est le plus vendu. Rien n'est supposé : la différence dite est celle qu'on lit (sa forme, son heure), jamais une
 * cause, et une chose seule n'est jamais « la meilleure ». Chaque ligne a le geste qui la prolonge.
 */
import { formatInTimeZone } from "date-fns-tz";
import { all, one } from "../db";
import { L } from "../i18n-server";
import type { Project } from "../projects";
import { ceQuiMarche, chiffresDe } from "../social-v2/ce-qui-marche";
import { visitesDe } from "../sites/visites";
import { loadCustomTheme } from "../syna-agent/custom-theme/theme";
import { bornesDuMois, dernierJour } from "./mois";
import type { Mesure } from "./mesures";

export type Reussite = { cle: "publication" | "page" | "vente"; phrase: string; /** Ce qu'il envoie à SINA pour continuer dans ce sens. */ demande: string };

/** Le nom qu'il lit pour une adresse de son site : le titre de la page de son site, sinon l'accueil, sinon l'adresse. */
export function nomDePage(projectId: string, page: string): string {
  const chemin = page.replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
  if (chemin === "/") return L("l'accueil", "the home page");
  const cle = chemin.split("/").filter(Boolean).at(-1)!;
  const t = (() => { try { return loadCustomTheme(projectId); } catch { return null; } })(), p = t?.pages.find((x) => x.key === cle || x.key.replace(/^product-/, "") === cle);
  return p ? `« ${p.label} »` : `« ${chemin} »`;
}

type Vue = { format: string; medias: number; heure: number };
const FORME = (v: Vue): string => (/video|reel|short/.test(v.format) ? L("en vidéo", "in video") : v.medias > 1 ? L("avec plusieurs photos", "with several photos") : v.medias ? L("avec une seule photo", "with a single photo") : L("sans photo", "without a photo"));
const MOMENT = (v: Vue): string => (v.heure < 11 ? L("publiée le matin", "posted in the morning") : v.heure < 14 ? L("publiée à midi", "posted at midday") : v.heure < 18 ? L("publiée l'après-midi", "posted in the afternoon") : L("publiée le soir", "posted in the evening"));
/** En quoi elle se distingue des autres mesurées : seulement ce qu'aucune autre n'avait. */
function difference(p: Project, id: string, autres: string[]): string {
  const tz = p.settings.timezone || "Europe/Paris";
  const lire = (x: string): Vue | null => { const r = one<{ format: string; media: string; published_at: number | null }>("SELECT format, media, published_at FROM posts WHERE id=?", x); return r?.published_at ? { format: r.format, medias: (() => { try { return (JSON.parse(r.media || "[]") as unknown[]).length; } catch { return 0; } })(), heure: Number(formatInTimeZone(r.published_at, tz, "H")) } : null; };
  const la = lire(id), les = autres.map(lire).filter((x): x is Vue => !!x);
  if (!la || les.length < 2) return "";
  const dits = [FORME, MOMENT].flatMap((f) => { const sien = f(la); return les.every((x) => f(x) !== sien) ? [sien] : []; });
  return dits.length ? L(` C'était la seule ${dits.join(" et ")}.`, ` It was the only one ${dits.join(" and ")}.`) : "";
}

/** `chiffres` : les mesures du mois déjà lues (les ventes en viennent, sans relire la boutique). */
export function ceQuiAMarche(p: Project, month: string, chiffres: readonly Mesure[]): Reussite[] {
  const tz = p.settings.timezone || "Europe/Paris", [a, b] = bornesDuMois(month, tz), out: Reussite[] = [];
  const m = ceQuiMarche(p.id, a, b), x = m.meilleure;
  if (x && m.mesurees > 1) {
    const autres = all<{ id: string }>("SELECT id FROM posts WHERE project_id=? AND status='published' AND published_at>=? AND published_at<? AND id<>?", p.id, a, b, x.id).map((r) => r.id).filter((id) => { const c = chiffresDe(id); return c.vues != null || c.reactions != null || c.clics != null; });
    const n = x.vues != null ? L(`${x.vues.toLocaleString("fr-FR")} vue(s)`, `${x.vues.toLocaleString("en-GB")} view(s)`) : L(`${x.reactions!.toLocaleString("fr-FR")} réaction(s)`, `${x.reactions!.toLocaleString("en-GB")} reaction(s)`);
    const fois = x.fois && x.fois >= 1.2 ? L(`, ${x.fois.toLocaleString("fr-FR")} fois la moyenne des autres`, `, ${x.fois.toLocaleString("en-GB")} times the average of the others`) : "";
    out.push({ cle: "publication", phrase: L(`Ta publication « ${x.titre} » (${x.reseau}) : ${n}${fois}.`, `Your post “${x.titre}” (${x.reseau}): ${n}${fois}.`) + difference(p, x.id, autres), demande: L(`« ${x.titre} » a bien marché sur ${x.reseau} : prépare-m'en une autre dans le même esprit.`, `“${x.titre}” did well on ${x.reseau}: prepare another one in the same spirit.`) });
  }
  // La page la plus regardée après l'accueil : c'est elle qui dit ce qui attire (tout le monde passe par l'accueil).
  const v = (() => { try { return visitesDe(p.id, `${month}-01`, dernierJour(month)); } catch { return null; } })(), page = v?.pages.find((y) => (y.page.replace(/[?#].*$/, "").replace(/\/+$/, "") || "/") !== "/" && !/legal|mentions|panier|cart|404/.test(y.page));
  if (v && page && page.vues >= 5) { const nom = nomDePage(p.id, page.page); out.push({ cle: "page", phrase: L(`Sur ton site, après l'accueil, c'est la page ${nom} qu'on regarde le plus : ${page.vues} vue(s) sur ${v.vues}.`, `On your site, after the home page, people look at the ${nom} page most: ${page.vues} view(s) out of ${v.vues}.`), demande: L(`La page ${nom} est la plus regardée de mon site : comment en profiter ?`, `The ${nom} page is the most viewed on my site: how do we make the most of it?`) }); }
  const vendu = /^(.+?) \((\d+)\)/.exec(chiffres.find((c) => c.cle === "vendus")?.texte ?? "");
  if (vendu && Number(vendu[2]) > 1) out.push({ cle: "vente", phrase: L(`Ce qui s'est le plus vendu : « ${vendu[1]} », ${vendu[2]} fois.`, `Best seller: “${vendu[1]}”, ${vendu[2]} times.`), demande: L(`« ${vendu[1]} » se vend le mieux : mettons ce produit en avant sur mon site et dans mes publications.`, `“${vendu[1]}” sells best: let's feature it on my site and in my posts.`) });
  return out;
}
