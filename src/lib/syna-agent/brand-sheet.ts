/**
 * La marque du client telle que SINA l'a créée, pour l'écran « Marque » (lot 2) : un écran pour VOIR, télécharger et
 * demander un changement à SINA. Rien n'y est créé ni payé : toute création passe par SINA. Lecture seule ; rien
 * d'inventé (ce qui n'existe pas encore n'est pas rendu).
 */
import { brandAt } from "../brand-versions";
import { assetUrl } from "../library";
import { loadProject } from "../projects";
import type { Brand } from "../project-types";
import { journeyOfProject } from "./construction";
import { fontFace } from "./identities";
import { chosenRoute } from "./logos";
import { logoAuVieuxNom } from "./planche-qui-suit";
import { vueDesEsquisses, type VueDesEsquisses } from "./logo-graphistes";
import { planchesMontrees } from "./journey";
import { caseDuDomaine } from "./planche-de-marque";
import { L } from "../i18n-server";
import { ETIQUETTE_AMBIANCE, LIBELLE_DU_SITE, imagesMontrees, type EtatPlancheEnVrai } from "./planche-en-vrai";
import { LIBELLE_DES_VERSIONS, estUneVersionDuLogo, policesChoisiesDeLaMarque, policesDeLaMarqueEnregistree, type PoliceChoisie } from "./planche-en-vrai-code";
import { libelleDeLElement, sansIdentifiantsDeCase } from "./planche-en-vrai-libelles";

type Shot = { url: string; w: number; h: number };
export type BrandSheet = {
  /**
   * Où en est l'étape « La marque » : rien, identités proposées, identité choisie (marque en cours), marque finie, validée ;
   * `existing` : une marque que SINA n'a pas créée (apportée par le client, ou faite avant elle), montrée telle qu'elle est.
   */
  stage: "none" | "proposed" | "chosen" | "finished" | "validated" | "existing";
  name: string | null; slogan: string | null; promise: string | null; descriptor: string | null;
  logo: string | null;
  colors: { role: "light" | "dark" | "primary" | "secondary" | "accent"; hex: string }[];
  fonts: { heading: { family: string; file: string; weight: number } | null; body: { family: string; file: string; weight: number } | null };
  tone: string[]; houseWords: string[]; bannedWords: string[]; lines: string[]; toProve: string[];
  images: { hero: Shot | null; object: Shot | null; signs: Shot | null; posts: Shot[] };
  kit: { items: { key: string; label: string; href: string; downloadHref: string | null; dark: boolean }[]; board: string | null; book: string | null; pages: number } | null;
  issues: string[];
  /** Son logo est encore dessiné avec l'ancien nom de sa marque (une image ne change pas toute seule). */
  vieuxLogo: { ecrit: string; nom: string } | null;
  /** Les esquisses de logo (méthode des graphistes), montrées tant qu'aucune n'est choisie ; sinon null. */
  esquisses: VueDesEsquisses | null;
  /**
   * Les planches de marque (nouveaux projets) : montrées seules, en entier, avec le téléchargement et la case du domaine ;
   * jamais une planche non montrée (refusée deux fois). Après le choix : seulement celle de l'identité choisie.
   */
  planches: { key: string; name: string; url: string; download: string; w: number; h: number; caseDuDomaine: string }[];
  /**
   * La planche en vrai (25 novembre 2026) : les huit versions du logo en PNG haute définition sur fond transparent, chaque
   * couleur avec son code à copier, les deux polices avec leur nom à copier et leur fichier, chaque image en haute
   * définition, la planche entière, et « Tout télécharger » (zip). Null sans planche en vrai.
   */
  enVrai: VueEnVrai | null;
};
export type VueEnVrai = {
  planche: { url: string; download: string; w: number; h: number } | null;
  logos: { version: string; label: string; url: string; download: string }[];
  /**
   * Chaque couleur mesurée, son code et son nom ; `roles` : ce qu'elle fait dans la marque (fond, texte, bouton…), dit sous
   * sa pastille (25 novembre 2026 : avec la planche en vrai, une seule section des couleurs, celle-ci, qui fait foi).
   */
  couleurs: { hex: string; nom: string; roles: BrandSheet["colors"][number]["role"][] }[];
  polices: { role: "titres" | "textes"; famille: string; fichier: string; url: string; lue: string; remplacee: boolean }[];
  /** Une couleur ou une police a changé depuis la planche : ce qui est montré est sa marque d'aujourd'hui, plus une mesure de l'image. */
  changee?: boolean;
  images: { element: string; label: string; url: string; download: string; w: number; h: number; ambiance: boolean }[];
  /** Les images refusées deux fois : l'aperçu agrandi garde leur case, sans fichier en haute définition. */
  sansFichier: string[];
  zip: string;
};
/** Sa charte s'ouvre par ici : elle est refaite d'abord si sa marque a changé depuis. */
export const adresseDeLaCharte = (projectId: string) => `/api/projects/${projectId}/brand/book?ouvrir=1`;

const memeCouleur = (x: string, y: string) => x.toLowerCase() === y.toLowerCase();
/**
 * LA PLANCHE EST UNE IMAGE, SA MARQUE CONTINUE DE VIVRE (24 décembre 2026). Une couleur ou une police changée avec SINA ne se retrouvait ni dans l'onglet
 * Marque ni dans « Tout télécharger » : ils relisaient la planche. La couleur neuve prend la place de l'ancienne, la police neuve celle de son rôle ;
 * tout le reste vient de la planche. `avant` : la palette de la marque quand la planche a été faite.
 */
export function plancheDuJour(ev: EtatPlancheEnVrai, b: Pick<Brand, "palette" | "fonts"> | null | undefined, avant?: Record<string, string> | null): EtatPlancheEnVrai & { changee?: boolean } {
  const siennes = Object.entries(b?.palette ?? {}).filter(([, h]) => HEX.test(String(h)));
  let palette = ev.palette, changee = false;
  for (const [role, hex] of siennes) {
    if (palette.some((c) => memeCouleur(c.hex, hex)) || !avant?.[role] || memeCouleur(avant[role], hex)) continue;
    const i = siennes.some(([, h]) => memeCouleur(h, avant[role])) ? -1 : palette.findIndex((c) => memeCouleur(c.hex, avant[role])), neuve = { hex: hex.toUpperCase(), nom: "", mots: [] };
    palette = i < 0 ? [...palette, neuve] : palette.map((c, k) => (k === i ? neuve : c));
    changee = true;
  }
  if (!ev.polices) return { ...ev, palette, ...(changee ? { changee } : {}) };
  const lues = policesChoisiesDeLaMarque(ev.polices, ev.inventaire), actuelles = policesDeLaMarqueEnregistree(b?.fonts, ev);
  const police = (p: PoliceChoisie, poignee: string | undefined): PoliceChoisie => {
    const f = poignee && poignee !== p.handle ? fontFace(poignee) : null;
    if (!f) return p;
    changee = true;
    return { cle: poignee!.replace(/_[ni]\d$/, ""), famille: f.family, fichier: f.file, poids: f.weight, handle: poignee!, lue: "", remplacee: false };
  };
  const polices = { titres: police(lues.titres, actuelles?.heading), textes: police(lues.textes, actuelles?.body) };
  // Déjà dans leur rôle : l'inventaire ne les remet plus dans l'ordre du spécimen.
  return { ...ev, palette, polices, inventaire: undefined, ...(changee ? { changee } : {}) };
}
/** Celle de ce projet, avec sa marque d'aujourd'hui. Une autre identité choisie depuis : la planche de la première n'est plus la sienne. */
export function plancheDuProjet(projectId: string): (EtatPlancheEnVrai & { changee?: boolean }) | undefined {
  const j = journeyOfProject(projectId), ev = j?.plancheEnVrai;
  if (!ev || (j!.identityChoice && ev.key !== j!.identityChoice.key)) return undefined;
  return plancheDuJour(ev, loadProject(projectId).brand, brandAt(projectId, ev.at)?.snapshot.palette);
}

/** La vue de la planche en vrai pour l'onglet Marque (sans base : les adresses sont faites par `url`). */
export function vueEnVrai(ev: (EtatPlancheEnVrai & { changee?: boolean }) | undefined, projectId: string, url: (id: string, download?: boolean) => string): VueEnVrai | null {
  if (!ev?.planche) return null;
  const libelle = libelleDeLElement;
  return {
    planche: { url: url(ev.planche.id), download: url(ev.planche.id, true), w: ev.planche.w, h: ev.planche.h },
    // Ni logo compact ni logo empilé (27 novembre 2026) : un ancien projet qui a encore leurs fichiers ne les montre plus.
    logos: ev.logos.filter((x) => estUneVersionDuLogo(x.version)).map((x) => ({ version: x.version, label: L(LIBELLE_DES_VERSIONS[x.version].fr, LIBELLE_DES_VERSIONS[x.version].en), url: url(x.id), download: url(x.id, true) })),
    couleurs: ev.palette.map((c) => ({ hex: c.hex, nom: c.nom, roles: [] })), ...(ev.changee ? { changee: true } : {}),
    // Les polices dans leur rôle de la marque (lues sur les grandes phrases de l'aperçu), comme le site et la charte.
    polices: ev.polices ? (["titres", "textes"] as const).map((role) => { const p = policesChoisiesDeLaMarque(ev.polices!, ev.inventaire)[role]; return { role, famille: p.famille, fichier: p.fichier, url: `/api/syna/fonts/${p.fichier}`, lue: p.lue, remplacee: p.remplacee }; }) : [],
    images: imagesMontrees(ev).map((e) => ({ element: e.element, label: e.ambiance ? `${libelle(e.element)} — ${L(ETIQUETTE_AMBIANCE.fr, ETIQUETTE_AMBIANCE.en)}` : e.element === "site" ? L(LIBELLE_DU_SITE.fr, LIBELLE_DU_SITE.en) : libelle(e.element as never), url: url(e.id!), download: url(e.id!, true), w: e.w ?? 0, h: e.h ?? 0, ambiance: !!e.ambiance })),
    sansFichier: ev.elements.filter((e) => !e.id && !(ev.siteEntier && e.element.startsWith("site-"))).map((e) => libelle(e.element)),
    zip: `/api/projects/${projectId}/brand/zip`,
  };
}

const HEX = /^#[0-9a-f]{6}$/i;

export function brandSheetOf(projectId: string): BrandSheet {
  const p = loadProject(projectId), b = p.brand, j = journeyOfProject(projectId);
  const route = j ? chosenRoute(j) : null, im = route?.board.images;
  const shot = (v?: { id: string; w: number; h: number } | null): Shot | null => (v ? { url: assetUrl({ id: v.id }), w: v.w, h: v.h } : null);
  const done = (n: number) => j?.steps[n]?.status === "done";
  const parSina: BrandSheet["stage"] = !j || (!j.identities?.list.length && !b?.logo?.assetId) ? "none" : !j.identityChoice ? (j.identities?.list.length ? "proposed" : "none") : done(3) ? "validated" : j.brandFinish?.at ? "finished" : "chosen";
  // Un nom et au moins une couleur : la marque existe, même si SINA ne l'a pas créée. L'écran ne dit jamais qu'elle manque.
  const existe = !!b?.name?.trim() && [b?.palette?.primary, b?.palette?.accent].some((c) => HEX.test(String(c ?? "")));
  const stage: BrandSheet["stage"] = parSina === "none" && existe ? "existing" : parSina;
  const chosen = stage !== "none" && stage !== "proposed", vieux = chosen ? logoAuVieuxNom(projectId, j, b) : null;
  const colors: BrandSheet["colors"] = chosen && b?.palette ? (["light", "dark", "primary", "secondary", "accent"] as const).filter((r) => HEX.test(String(b.palette[r] ?? ""))).map((r) => ({ role: r, hex: b.palette[r] })) : [];
  const face = (k?: string) => { try { return k ? fontFace(k) ?? null : null; } catch { return null; } };
  return {
    stage,
    name: chosen ? b?.name?.trim() || null : null,
    slogan: chosen ? b?.tagline?.trim() || null : null,
    promise: chosen ? b?.positioning?.trim() || null : null,
    descriptor: route?.board.descriptor?.trim() || null,
    logo: chosen && b?.logo?.assetId ? assetUrl({ id: b.logo.assetId }) : null,
    colors,
    fonts: { heading: chosen ? (face(b?.fonts?.heading) as BrandSheet["fonts"]["heading"]) : null, body: chosen ? (face(b?.fonts?.body) as BrandSheet["fonts"]["body"]) : null },
    tone: chosen ? b?.personality ?? [] : [],
    houseWords: route?.board.voice.houseWords ?? [], bannedWords: route?.board.voice.bannedWords ?? [],
    lines: route?.board.lines ?? [], toProve: route?.board.toProve ?? [],
    images: { hero: shot(im?.hero), object: shot(im?.object), signs: shot(im?.signs), posts: (im?.posts ?? []).map((q) => shot(q)).filter((q): q is Shot => !!q) },
    kit: j?.brandKit && chosen ? {
      items: j.brandKit.items.map((x) => ({ key: x.key, label: x.label, href: assetUrl({ id: x.assetId }), downloadHref: x.download ? assetUrl({ id: x.assetId }, { download: true }) : null, dark: !!x.dark })),
      board: j.brandKit.boardId ? assetUrl({ id: j.brandKit.boardId }) : null,
      book: j.brandKit.bookId ? adresseDeLaCharte(projectId) : null, pages: j.brandKit.pageIds.length,
    } : null,
    issues: (j?.brandFinish?.issues ?? []).map(sansIdentifiantsDeCase),
    vieuxLogo: vieux ? { ecrit: vieux.ecrit, nom: vieux.nom } : null,
    esquisses: j?.graphistes?.choix?.length ? null : vueDesEsquisses(j?.graphistes, (id) => assetUrl({ id })),
    planches: (j ? planchesMontrees(j) : []).filter((x) => !chosen || x.key === (j?.identityChoice?.mix?.logo ?? j?.identityChoice?.key)).flatMap((x) => {
      const pl = x.board?.planche;
      if (!pl?.image) return [];
      return [{ key: x.key, name: x.name, url: assetUrl({ id: pl.image.id }), download: assetUrl({ id: pl.image.id }, { download: true }), w: pl.image.w, h: pl.image.h, caseDuDomaine: caseDuDomaine({ domaine: pl.domaine, statut: pl.revu?.statut ?? pl.statut }) }];
    }),
    enVrai: chosen ? avecLesFichiersDuLogo(avecLesRoles(vueEnVrai(plancheDuProjet(projectId), projectId, (id, download) => assetUrl({ id }, download ? { download: true } : undefined)), colors), {
      symbole: b?.logo?.markAssetId ?? null, favicons: j?.plancheEnVrai?.favicons ?? null, svg: j?.brandKit?.items.find((x) => x.key === "svg")?.assetId ?? null,
    }, (id, download) => assetUrl({ id }, download ? { download: true } : undefined)) : null,
  };
}

/**
 * Avec la planche en vrai, une seule section des logos (25 novembre 2026 : « Ta charte et tes fichiers » répétait « Tes
 * logos ») : après les huit versions, le symbole seul, le favicon 32, l'icône 512, l'avatar des réseaux et le logo vectoriel,
 * chacun en haute définition à télécharger seul ; jamais un fichier en double.
 */
export function avecLesFichiersDuLogo(v: VueEnVrai | null, f: { symbole?: string | null; favicons?: { f32: string; f512: string; avatar: string } | null; svg?: string | null }, url: (id: string, download?: boolean) => string): VueEnVrai | null {
  if (!v) return v;
  const deja = new Set(v.logos.map((l) => l.url));
  const autres = ([
    ["symbole", f.symbole, "Symbole seul", "Symbol only"], ["favicon-32", f.favicons?.f32, "Favicon 32 px", "Favicon 32 px"],
    ["icone-512", f.favicons?.f512, "Icône 512 px", "Icon 512 px"], ["avatar", f.favicons?.avatar, "Avatar des réseaux", "Social avatar"],
    ["svg", f.svg, "Logo vectoriel (SVG)", "Vector logo (SVG)"],
  ] as const).filter(([, id]) => id && !deja.has(url(id))).map(([version, id, fr, en]) => ({ version, label: L(fr, en), url: url(id!), download: url(id!, true) }));
  return { ...v, logos: [...v.logos, ...autres] };
}

/** Le rôle de chaque couleur de la planche en vrai, lu dans la marque du projet (la palette mesurée, rôles donnés par le code). */
export function avecLesRoles(v: VueEnVrai | null, colors: BrandSheet["colors"]): VueEnVrai | null {
  if (!v) return v;
  return { ...v, couleurs: v.couleurs.map((c) => ({ ...c, roles: colors.filter((x) => x.hex.toLowerCase() === c.hex.toLowerCase()).map((x) => x.role) })) };
}
