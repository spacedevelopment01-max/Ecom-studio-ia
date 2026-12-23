/**
 * OÙ EN EST LE SITE DESSINÉ D'UN CLIENT (23 décembre 2026) : son accueil dessiné, ses autres pages dessinées, puis le vrai site codé.
 * Un seul relevé par projet, lu par les outils de SINA, par la conversation et par l'onglet Boutique. Il garde les plans entiers et
 * l'adresse de chaque dessin : rien de ce qu'il a validé ne se perd, et le code repart exactement de ce qu'il a vu.
 */
import { all } from "../../db";
import { L } from "../../i18n-server";
import { remember } from "../../projects";
import { assetUrl } from "../../library";
import type { PlanPage } from "./methode";
import type { PlanDUnePage } from "./pages";

/** Un dessin montré au client. `defauts` : ce que le relecteur n'accepte toujours pas, dit franchement. */
export type DessinFait = { nom: string; image: string; appareil: "ordinateur" | "telephone"; sections: number[]; defauts: string[]; /** Les versions d'avant, de la plus ancienne à la plus récente. */ avant?: string[] };
export type AccueilDessine = { plan: PlanPage; dessins: DessinFait[]; tache: string; at: number; consigne?: string | null };
export type PageDessinee = PlanDUnePage & { nom: string; dessins: DessinFait[] };
export type SiteDessine = {
  version: 1;
  accueil: AccueilDessine;
  /** Les autres pages, dans l'ordre du menu ; absentes tant qu'il n'a pas validé son accueil. */
  pages: { liste: PageDessinee[]; tache: string; at: number } | null;
  /** Le vrai site fait d'après ces dessins. */
  site: { tache: string; at: number } | null;
  /** Ce qu'il a demandé de changer, avec ses mots. */
  retouches: { mots: string; compris: string; dessins: string[]; at: number }[];
};
export const SITE_DESSINE = "syna.site.dessine";
export function siteDessine(projectId: string): SiteDessine | null {
  try {
    const r = all<{ value: string }>("SELECT value FROM memory WHERE project_id=? AND kind='artifact' AND key=? AND state='active' LIMIT 1", projectId, SITE_DESSINE)[0];
    const s = r ? JSON.parse(r.value) as SiteDessine : null;
    return s?.version === 1 && s.accueil?.dessins?.length ? s : null;
  } catch { return null; }
}
export const garderSiteDessine = (projectId: string, s: SiteDessine): void => { remember(projectId, { kind: "artifact", key: SITE_DESSINE, value: JSON.stringify(s), source: "local", origin: "system" }); };

/** Le temps suivant de son site : son accueil, ses autres pages, le vrai site ; « fini » une fois le site fait d'après ces dessins. */
export type Temps = "accueil" | "pages" | "site";
export const TEMPS: readonly Temps[] = ["accueil", "pages", "site"];
export const tempsSuivant = (s: SiteDessine | null): Temps | "fini" => (!s ? "accueil" : !s.pages ? "pages" : !s.site ? "site" : "fini");

/** Les dessins, prêts à être montrés : page par page, dans l'ordre du menu, avec leur légende. */
export type DessinMontre = { page: string; nom: string; href: string; label: string; appareil: DessinFait["appareil"]; defauts: string[]; dessin: string };
const PLACE_ACCUEIL: Record<string, string> = { "1-haut": "le haut", "2-milieu": "le milieu", "3-bas": "le bas" };
export function dessinsMontres(s: SiteDessine, seulement?: Temps): DessinMontre[] {
  const l = (page: string, nom: string, ds: DessinFait[]): DessinMontre[] => ds.map((d, i) => ({ page, nom, dessin: d.nom, href: assetUrl({ id: d.image }), appareil: d.appareil, defauts: d.defauts, label: d.appareil === "telephone" ? `${nom} · téléphone, le premier écran` : ds.filter((x) => x.appareil === "ordinateur").length > 1 ? `${nom} · ${PLACE_ACCUEIL[d.nom] ?? (i === 0 ? "le haut" : "la suite")}` : nom }));
  return [...(seulement === "pages" ? [] : l("home", "Accueil", s.accueil.dessins)), ...(seulement === "accueil" ? [] : (s.pages?.liste ?? []).flatMap((p) => l(p.cle, p.nom, p.dessins)))];
}

/** Le nom de l'onglet où il voit son site : « Boutique », ou « Site » quand il propose des services (`studio-nav.ts`). */
export const ongletDuSite = (services: boolean): string => (services ? L("l'onglet Site", "the Website tab") : L("l'onglet Boutique", "the Store tab"));

/**
 * Où en sont les dessins de son site, dit à SINA à chaque message : ce qu'il a sous les yeux, ce qui attend sa réponse, ce qu'il a déjà fait
 * changer, ce qui reste à reprendre. Vide quand rien n'est dessiné, ou quand le vrai site est fait (c'est alors lui qui compte).
 */
export function dessinsPourSina(s: SiteDessine | null, services = false): string[] {
  if (!s || s.site) return [];
  const pages = s.pages?.liste ?? [], restes = dessinsMontres(s).filter((x) => x.defauts.length);
  return [
    pages.length ? `Toutes ses pages sont dessinées (Accueil, ${pages.map((x) => x.nom).join(", ")}) ; il les a sous les yeux, ici et dans ${ongletDuSite(services)}. Rien n'est encore construit : son vrai site part quand il dit que ces dessins lui vont (site.dessiner, temps:"site").`
      : `Son accueil est dessiné (${s.accueil.plan.sections.filter((x) => !x.retiree).map((x) => x.nom).join(", ")}) ; il l'a sous les yeux, ici et dans ${ongletDuSite(services)}. Ses autres pages se dessinent quand il dit que cet accueil lui va (site.dessiner, temps:"pages").`,
    "S'il veut changer quelque chose dessus : site.dessiner avec retouches et ses mots.",
    s.retouches.length ? `Ce qu'il a déjà fait changer : ${s.retouches.slice(-4).map((x) => `« ${x.mots.slice(0, 160)} »`).join(" ; ")}.` : "",
    restes.length ? `Défauts connus, à lui dire s'il n'en parle pas : ${restes.slice(0, 5).map((x) => `${x.label} : ${x.defauts.join(" ; ").slice(0, 160)}`).join(" / ")}.` : "",
  ].filter(Boolean);
}
