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
import type { PageVoulue, PlanDUnePage } from "./pages";

/** Un dessin montré au client. `defauts` : ce que le relecteur n'accepte toujours pas, dit franchement. */
export type DessinFait = { nom: string; image: string; appareil: "ordinateur" | "telephone"; sections: number[]; defauts: string[]; /** Les versions d'avant, de la plus ancienne à la plus récente. */ avant?: string[] };
export type AccueilDessine = { plan: PlanPage; dessins: DessinFait[]; tache: string; at: number; consigne?: string | null };
export type PageDessinee = PlanDUnePage & { nom: string; dessins: DessinFait[]; /** Une page qu'il a demandée en plus de celles de son métier. */ enPlus?: PageVoulue };
/**
 * UNE PAGE OU UNE PARTIE DE PLUS, sur un site déjà construit : dessinée d'abord, regardée par le client, puis elle seule est construite
 * et posée ; le reste de son site ne bouge pas. Une partie : `page` est la page qui la reçoit, avec cette seule partie dans son plan.
 */
export type AjoutDessine = {
  genre: "page" | "partie"; /** Ses mots. */ mots: string; compris: string; page: PageDessinee;
  /** Une partie : celle après laquelle elle se pose (son repère sur le site) ; null : tout en haut de la page. */ apres?: string | null;
  /** Une partie qui va sur la fiche de tous ses produits. */ toutes?: boolean;
  /** Une partie : ses deux voisines, pour qu'elle s'accorde avec elles sans leur ressembler. */ voisines?: { avant?: string | null; suivante?: string | null };
  tache: string; at: number;
};
export type SiteDessine = {
  version: 1;
  accueil: AccueilDessine;
  /** Les autres pages, dans l'ordre du menu ; absentes tant qu'il n'a pas validé son accueil. */
  pages: { liste: PageDessinee[]; tache: string; at: number } | null;
  /** Le vrai site fait d'après ces dessins ; `feuille` : son style commun, tel qu'il a été écrit (une page de plus reprend les mêmes classes). */
  site: { tache: string; at: number; feuille?: string } | null;
  /** Il refait son site : les pages qu'il avait demandées en plus reviennent avec les autres, sans qu'il ait à les redire. */
  voulues?: PageVoulue[];
  /** Dessinée, pas encore construite : la page ou la partie qu'il ajoute à son site. */
  ajout?: AjoutDessine | null;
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
export const tempsSuivant = (s: SiteDessine | null): Temps | "fini" => (!s ? "accueil" : !s.pages ? "pages" : !s.site || s.ajout ? "site" : "fini");
/** Les pages à dessiner en plus de celles de son métier : celles de son site d'avant, et celles qu'il vient de demander. */
export const pagesVoulues = (s: Pick<SiteDessine, "voulues"> | null, neuves: readonly PageVoulue[] = []): PageVoulue[] => [...new Map([...(s?.voulues ?? []), ...neuves].map((x) => [x.cle, x] as const)).values()];
/** Quand il refait son site : ce qu'il y avait ajouté, tant qu'il ne l'a pas retiré. */
export const pagesARetrouver = (s: SiteDessine | null, surSonSite: readonly string[]): PageVoulue[] => (!s ? [] : !s.pages ? s.voulues ?? [] : s.pages.liste.flatMap((x) => (x.enPlus && (!s.site || surSonSite.includes(x.cle)) ? [x.enPlus] : [])));
/** La page ou la partie de plus qui attend sa réponse, une fois son site construit. */
export const ajoutEnAttente = (s: SiteDessine | null): AjoutDessine | null => (s?.site && s.ajout ? s.ajout : null);

/** Le nom de ce qu'il ajoute : celui de sa page, ou de sa partie et de la page qui la reçoit. */
export const nomDeLAjout = (a: AjoutDessine): string => (a.genre === "page" ? a.page.nom : `${a.page.sections[0]?.nom ?? "La partie"} (${ouVaLAjout(a)})`);
/** La page qui reçoit la partie de plus, telle qu'on la lui dit. */
export const ouVaLAjout = (a: Pick<AjoutDessine, "toutes" | "page">): string => (a.toutes ? L("toutes tes fiches produit", "all your product pages") : a.page.nom);
/** Les dessins qu'un temps fini vient de faire : ceux qu'on lui montre. */
export const dessinsDuTemps = (s: SiteDessine, r: { etape?: string; change?: boolean; refaits?: readonly string[] }): DessinMontre[] => (r.etape === "ajout" ? dessinsMontres(s, "ajout") : dessinsMontres(s, r.change ? undefined : r.etape === "pages" ? "pages" : "accueil")).filter((x) => !r.change || !!r.refaits?.includes(x.dessin));

/** Les dessins, prêts à être montrés : page par page, dans l'ordre du menu, avec leur légende. */
export type DessinMontre = { page: string; nom: string; href: string; label: string; appareil: DessinFait["appareil"]; defauts: string[]; dessin: string };
const PLACE_ACCUEIL: Record<string, string> = { "1-haut": "le haut", "2-milieu": "le milieu", "3-bas": "le bas" };
export function dessinsMontres(s: SiteDessine, seulement?: Temps | "ajout"): DessinMontre[] {
  const l = (page: string, nom: string, ds: DessinFait[]): DessinMontre[] => ds.map((d, i) => ({ page, nom, dessin: d.nom, href: assetUrl({ id: d.image }), appareil: d.appareil, defauts: d.defauts, label: d.appareil === "telephone" ? `${nom} · téléphone, le premier écran` : ds.filter((x) => x.appareil === "ordinateur").length > 1 ? `${nom} · ${PLACE_ACCUEIL[d.nom] ?? (i === 0 ? "le haut" : "la suite")}` : nom }));
  if (seulement === "ajout") return s.ajout ? l(s.ajout.page.cle, nomDeLAjout(s.ajout), s.ajout.page.dessins) : [];
  return [...(seulement === "pages" ? [] : l("home", "Accueil", s.accueil.dessins)), ...(seulement === "accueil" ? [] : (s.pages?.liste ?? []).flatMap((p) => l(p.cle, p.nom, p.dessins)))];
}

/** Le nom de l'onglet où il voit son site : « Boutique », ou « Site » quand il propose des services (`studio-nav.ts`). */
export const ongletDuSite = (services: boolean): string => (services ? L("l'onglet Site", "the Website tab") : L("l'onglet Boutique", "the Store tab"));

/**
 * Où en sont les dessins de son site, dit à SINA à chaque message : ce qu'il a sous les yeux, ce qui attend sa réponse, ce qu'il a déjà fait
 * changer, ce qui reste à reprendre. Vide quand rien n'est dessiné, ou quand le vrai site est fait (c'est alors lui qui compte).
 */
export function dessinsPourSina(s: SiteDessine | null, services = false): string[] {
  const a = ajoutEnAttente(s), changements = s?.retouches.length ? `Ce qu'il a déjà fait changer : ${s.retouches.slice(-4).map((x) => `« ${x.mots.slice(0, 160)} »`).join(" ; ")}.` : "";
  if (a) return [
    `${a.genre === "page" ? `Une page de plus est dessinée, « ${a.page.nom} »` : `Une partie de plus est dessinée pour ${a.toutes ? "toutes ses fiches produit" : `la page « ${a.page.nom} »`} : « ${a.page.sections[0]?.nom ?? ""} »`}, comme il l'a demandé (« ${a.mots.slice(0, 200)} ») ; il a le dessin sous les yeux, ici et dans ${ongletDuSite(services)}. Rien n'est encore construit : quand il dit que ça lui va, site.dessiner avec temps:"site" la construit seule, sans toucher au reste de son site.`,
    "S'il veut la changer : site.dessiner avec retouches et ses mots. S'il n'en veut plus : site.dessiner avec laisser:true, gratuit.",
    ...dessinsMontres(s!, "ajout").filter((x) => x.defauts.length).slice(0, 2).map((x) => `Défaut connu, à lui dire s'il n'en parle pas : ${x.defauts.join(" ; ").slice(0, 160)}.`),
  ];
  if (!s || s.site) return [];
  const pages = s.pages?.liste ?? [], restes = dessinsMontres(s).filter((x) => x.defauts.length);
  return [
    pages.length ? `Toutes ses pages sont dessinées (Accueil, ${pages.map((x) => x.nom).join(", ")}) ; il les a sous les yeux, ici et dans ${ongletDuSite(services)}. Rien n'est encore construit : son vrai site part quand il dit que ces dessins lui vont (site.dessiner, temps:"site").`
      : `Son accueil est dessiné (${s.accueil.plan.sections.filter((x) => !x.retiree).map((x) => x.nom).join(", ")}) ; il l'a sous les yeux, ici et dans ${ongletDuSite(services)}. Ses autres pages se dessinent quand il dit que cet accueil lui va (site.dessiner, temps:"pages").`,
    "S'il veut changer quelque chose dessus : site.dessiner avec retouches et ses mots.",
    changements,
    restes.length ? `Défauts connus, à lui dire s'il n'en parle pas : ${restes.slice(0, 5).map((x) => `${x.label} : ${x.defauts.join(" ; ").slice(0, 160)}`).join(" / ")}.` : "",
  ].filter(Boolean);
}
