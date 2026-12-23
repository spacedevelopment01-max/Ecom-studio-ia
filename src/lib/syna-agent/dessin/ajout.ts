/**
 * UNE PAGE OU UNE PARTIE DE PLUS SUR SON SITE (23 décembre 2026). Son site est dessiné puis codé ; ce qu'il y ajoute ensuite l'est aussi :
 * pensé avec son site sous les yeux, relu, dessiné, montré, et seulement alors construit. Une page pour une prestation, une page pour ses
 * ateliers, une partie sur sa livraison : elle est de la même main que le reste, jamais une pièce toute faite, et le reste de son site ne
 * bouge pas. Ce fichier : les consignes et les calculs, sans IA ; les deux tâches sont dans `ajout-tache.ts`.
 */
import { DomUtils, parseDocument } from "htmlparser2";
import { z } from "zod";
import { estDessinee } from "../custom-theme/dessinees";
import { menuAvecLaPage, validMenu, type SiteMenu } from "../custom-theme/menu";
import { newUid, sectionHtml, titreDe, type CtPage, type CtSection, type CustomTheme } from "../custom-theme/theme";
import type { AjoutDessine, PageDessinee, SiteDessine } from "./etat";
import { blocSansPhoto, decrireSections, GoogleSchema, SectionSchema, type Identite, type ProduitDuDessin, type Vivants } from "./methode";
import { accueilRedit, nomDuDessin, pageEnPlus, REGLES_DU_PLAN, type ConsigneDePage, type PageADessiner, type PlanDUnePage } from "./pages";
import { piedAvecLaPage } from "./pied";

/** Ce qu'il veut ajouter : ses mots ; pour une partie, la page qui la reçoit, et la partie qu'il a montrée. */
export type AjoutDemande = { genre: "page" | "partie"; quoi: string; /** Le nom demandé, au menu. */ nom?: string | null; /** Une partie : la clé de sa page. */ page?: string | null; /** Une partie : le repère de celle après laquelle il la veut. */ apres?: string | null; /** Une partie, sur la fiche de tous ses produits. */ toutes?: boolean };
/** Ce que la partie neuve a de chaque côté, et le nom de son dessin parmi ceux de la page. */
export type Voisines = { avant?: string | null; suivante?: string | null; dessin?: string | null };

// ---------------------------------------------------------------- son site tel qu'il est

/** Les textes d'une partie, tels qu'on les lit : une phrase, un point, la suivante. */
function enClair(html: string, max: number): string {
  const net = html.replace(/<(style|script|svg|option)\b[\s\S]*?<\/\1>/gi, " ").replace(/<(?=\/?(?:p|h[1-6]|li|a|button|summary|div|label|dt|dd|td|th|br|figcaption|blockquote)\b)/gi, " ¶ <");
  const t = DomUtils.textContent(parseDocument(net, { decodeEntities: true })).replace(/\s+/g, " ").replace(/(?:\s*¶\s*)+/g, " · ").replace(/^ · | · $/g, "").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}
const PRATIQUES = new Set(["cart", "compte", "legal", "404"]);
/** Les parties visibles d'une page, dans l'ordre : leurs numéros sont ceux donnés au concepteur. */
export const partiesDe = (t: CustomTheme, cle: string): CtSection[] => t.pages.find((p) => p.key === cle)?.sections.filter((s) => !s.cachee) ?? [];
/** Son site dit au concepteur : ses pages, leurs parties et ce qu'elles disent déjà. Une pièce qui fonctionne est seulement nommée. */
export function leSiteTelQuIlEst(t: CustomTheme, /** La page qui reçoit une partie : dite en entier, même la fiche d'un autre produit. */ hote?: string | null): string {
  const pages = t.pages.filter((p) => !PRATIQUES.has(p.key) && (!(p.suit && p.product) || p.key === hote)), fiche = pages.find((p) => /^product/.test(p.key));
  return pages.filter((p, i) => i < 16 || p.key === hote).map((p) => {
    if (/^product/.test(p.key) && p !== fiche && p.key !== hote) return `PAGE « ${p.label} » (cle ${p.key}) : la fiche d'un autre produit, dans la même mise en page.`;
    return `PAGE « ${p.label} » (cle ${p.key}) :\n${partiesDe(t, p.key).map((s, i) => `${i + 1}. « ${titreDe(s)} »${estDessinee(s) ? ` : ${enClair(sectionHtml(s), 240)}` : " (une pièce qui fonctionne)"}`).join("\n")}`;
  }).join("\n");
}
/** Son site quand il n'est encore que dessiné : ce que disent ses plans. */
export const leSiteDessine = (s: SiteDessine): string => [`PAGE « Accueil » (cle home) :\n${accueilRedit(s.accueil.plan)}`, ...(s.pages?.liste ?? []).map((p) => `PAGE « ${p.nom} » (cle ${p.cle}) :\n${accueilRedit({ ...s.accueil.plan, sections: p.sections })}`)].join("\n");

// ---------------------------------------------------------------- le plan de l'ajout

export const PlanDeLAjoutSchema = z.object({
  compris: z.string().min(5).max(400),
  nom: z.string().min(2).max(60),
  idee: z.string().min(5).max(400),
  sous: z.string().max(40).nullable().optional().catch(null),
  apres: z.number().int().min(0).max(20).nullable().optional().catch(null),
  sections: z.array(SectionSchema).min(1).max(8),
  google: GoogleSchema.nullable().optional().catch(null),
});
export type PlanDeLAjout = z.infer<typeof PlanDeLAjoutSchema>;
export const PARTIES_D_UNE_PAGE = { min: 3, max: 7 } as const;
/** Photos créées au plus : pour une page de plus, pour une partie. */
export const PHOTOS_DE_L_AJOUT = { page: 3, partie: 1 } as const;

export const AJOUT_SYSTEM = `Tu es le directeur artistique et le concepteur-rédacteur d'une petite agence qui fait les meilleurs sites. Le site du client est fait, et il l'aime. Il te demande d'y ajouter quelque chose. Tu fais le PLAN de cet ajout, d'après le dossier du projet, son site tel qu'il est aujourd'hui et ses mots, et rien d'autre, en suivant la méthode de ton cahier « Dessiner puis coder une page ».
CE QU'IL DEMANDE passe avant tout : comprends ce qu'il veut VRAIMENT, même dit vite ou mal écrit, et fais-le en entier, ni moins, ni autre chose.
UNE PAGE DE PLUS a son nom au menu (deux ou trois mots clairs), donne à son visiteur, dès le premier écran, ce qu'il vient y chercher, et répond jusqu'au bout. C'est TOI qui choisis ses parties, ${PARTIES_D_UNE_PAGE.min} à ${PARTIES_D_UNE_PAGE.max} : la première porte le titre de la page, la dernière fait avancer (acheter, réserver, demander, écrire) ; jamais deux dispositions pareilles à la suite ; une partie vraie vaut mieux que deux parties de remplissage. sous : la cle de la page du menu sous laquelle elle se range (la page d'une prestation sous celle des prestations, celle d'une famille de produits sous la boutique), ou null si elle mérite sa place dans le menu.
UNE PARTIE DE PLUS est une seule partie, posée sur une page qui existe. apres : le numéro de la partie de cette page après laquelle elle se pose, là où le visiteur se pose la question (celle que le client a montrée, quand elle est donnée) ; jamais avant l'ouverture, et avant la dernière partie quand celle-ci fait avancer. Sa disposition et son fond ne sont ceux d'aucune de ses deux voisines.
MÊME SITE : la voix, le tutoiement ou le vouvoiement et l'allure sont les siens. Tu n'en redis aucune phrase et tu n'en refais aucune scène (seuls reviennent un nom, un prix, une coordonnée) ; les boutons mènent aux pages qui existent déjà.
${REGLES_DU_PLAN.vit}
${REGLES_DU_PLAN.textes}
${REGLES_DU_PLAN.photos}
${REGLES_DU_PLAN.jamais}
Réponds en JSON : compris (une phrase simple, dite au client en le tutoyant : ce que tu ajoutes et ce qu'on y trouvera) ; nom (celui de la page au menu, ou celui de la partie) ; idee (en une phrase) ; sous (une page seulement, sinon null) ; apres (une partie seulement, sinon null) ; sections (dans l'ordre : nom, pourquoi (la question du visiteur), disposition (précise), fond (clair, doux, couleur de la marque, sombre ou photo), textes (TOUS les textes exacts dans l'ordre de lecture), vit (la liste montrée, ou null), photo (la photo à créer, en une ou deux phrases, ou null), produit (le nom exact d'un produit qui a sa vraie photo, si la photo le met en scène ; sinon null), format (paysage, portrait ou carre), sienne (« C2 » ou null)) ; google (une page seulement : titre de 50 à 60 signes, description de 130 à 155 signes ; sinon null).`;

export function demandeDeLAjout(o: { dossier: string; site: string; mots: string; photosDites: string; vivants: Vivants; cible: { genre: "page"; nom?: string | null; menu: readonly { cle: string; nom: string }[] } | { genre: "partie"; cle: string; nom: string; parties: readonly string[]; montree?: number | null; /** C'est la fiche de ce produit. */ produit?: { titre: string; dit: string } | null; /** Elle se posera sur la fiche de tous ses produits. */ toutes?: boolean } }): string {
  const listes = Object.entries(o.vivants).filter(([, l]) => l?.length).map(([k, l]) => `- ${k} : ${l!.slice(0, 40).join(" ; ")}`), c = o.cible;
  return [
    `DOSSIER DU PROJET :\n${o.dossier}\n${o.photosDites}`,
    `SON SITE TEL QU'IL EST :\n${o.site}`,
    listes.length ? `LES LISTES VIVANTES, telles que le Studio les affichera (une liste absente d'ici est vide : aucune partie ne la montre) :\n${listes.join("\n")}` : "LISTES VIVANTES : aucune pour l'instant ; aucune partie n'en montre.",
    `CE QUE LE CLIENT VEUT AJOUTER (ses mots) : « ${o.mots.trim()} »`,
    c.genre === "page"
      ? `À PENSER : UNE PAGE DE PLUS${c.nom ? `, qu'il appelle « ${c.nom} »` : ""} ; ${PHOTOS_DE_L_AJOUT.page} photos à créer au plus. Pages déjà au menu, pour sous : ${c.menu.map((x) => `${x.cle} (${x.nom})`).join(" ; ") || "aucune"}.`
      : `À PENSER : UNE PARTIE DE PLUS sur la page « ${c.nom} » (cle ${c.cle}) ; ${PHOTOS_DE_L_AJOUT.partie} photo à créer au plus. Les parties de cette page, dans l'ordre : ${c.parties.map((x, i) => `${i + 1}. « ${x} »`).join(" ; ")}.${c.montree ? ` Le client a montré la partie ${c.montree} : la nouvelle se pose juste après elle (apres : ${c.montree}).` : ""}${c.toutes ? " Elle se posera sur la fiche de TOUS ses produits : elle ne nomme et ne montre aucun produit en particulier, et chaque phrase est vraie de tous (produit : null)." : c.produit ? ` Cette page est la fiche de « ${c.produit.titre} » (${c.produit.dit}) : chaque phrase est vraie de CE produit-là.` : ""}`,
  ].join("\n\n");
}

/** Le plan rendu, ramené à ce qui est permis (sans IA) : une seule partie quand il en demande une, jamais une liste vide, jamais trop de photos. */
export function accorderLAjout(r: PlanDeLAjout, o: { genre: "page" | "partie"; cle: string; vivants: Vivants; /** Une partie : combien en a déjà la page. */ parties?: number; montree?: number | null; toutes?: boolean }): { plan: PlanDUnePage; apres: number | null } {
  const max = o.genre === "partie" ? 1 : PARTIES_D_UNE_PAGE.max;
  let sections = r.sections.filter((s) => !s.vit || (o.vivants[s.vit]?.length ?? 0) > 0 || s.textes.join(" ").length > 90).map((s) => (s.vit && !(o.vivants[s.vit]?.length ?? 0) ? { ...s, vit: null } : s));
  if (!sections.length) sections = r.sections.slice(0, 1).map((s) => ({ ...s, vit: null }));
  // La fin d'une page fait avancer : ce qui est en trop s'en va juste avant elle.
  while (sections.length > max) sections.splice(o.genre === "partie" ? sections.length - 1 : sections.length - 2, 1);
  let photos: number = PHOTOS_DE_L_AJOUT[o.genre];
  sections = sections.map((s) => { const { retiree: _r, ...x } = s; return x.photo && !x.sienne && photos-- <= 0 ? { ...x, photo: null, produit: null } : o.toutes ? { ...x, produit: null, propre: false } : x; });
  const n = o.parties ?? 0, apres = o.genre === "page" ? null : o.montree ?? (n < 1 ? 0 : Math.max(1, Math.min(n, r.apres ?? Math.max(1, n - 1))));
  return { plan: { cle: o.cle, idee: r.idee, facon: null, sections, google: o.genre === "page" ? r.google ?? null : null }, apres };
}

// ---------------------------------------------------------------- le dessin d'une partie seule

/** Ce qu'il ajoute, tel que le dessinateur et le modèle de code le connaissent : une page comme les autres, ou une page réduite à sa partie neuve. */
export const pageDeLAjout = (a: Pick<AjoutDessine, "genre" | "mots" | "page">): PageADessiner => (a.genre === "page"
  ? pageEnPlus(a.page.enPlus ?? { cle: a.page.cle, nom: a.page.nom, quoi: a.mots }, a.page.sections.length)
  : { cle: a.page.cle, nom: a.page.nom, attend: a.mots, parties: { min: 1, max: 2 }, dessins: 1, photos: PHOTOS_DE_L_AJOUT.partie, piece: null });
/** Le nom du dessin d'une partie de plus, jamais celui d'un dessin que la page a déjà. */
export const nomDeSonDessin = (cle: string, deja: readonly { nom: string }[]): string => { let n = 1; while (deja.some((d) => d.nom === `${cle}-plus-${n}`)) n++; return `${cle}-plus-${n}`; };

/** Une seule partie, large comme l'écran : ni en-tête, ni pied, ni voisine. Images jointes : le logo (ses couleurs), puis le haut de son accueil (l'allure). */
export function consigneDeLaPartie(p: PageADessiner, plan: PlanDUnePage, id: Identite, o: { produits?: readonly ProduitDuDessin[]; essai?: boolean; vivants?: Vivants } & Voisines = {}): ConsigneDePage {
  const ids = plan.sections.flatMap((s, i) => (s.retiree ? [] : [i + 1])), sansPhoto = blocSansPhoto(o.produits ?? [], !!o.essai);
  const voisines = [o.avant ? `juste après « ${o.avant} »` : "", o.suivante ? `juste avant « ${o.suivante} »` : ""].filter(Boolean).join(" et ");
  return {
    nom: o.dessin ?? nomDuDessin(`${p.cle}-plus`, 1), cle: p.cle, titre: p.nom, sections: ids, piece: false, entete: false, deja: [], ailleurs: [], suite: null,
    prompt: [
      `MAQUETTE D'UNE SEULE PARTIE du site internet de la marque « ${id.marque} ». Rendu d'une capture d'écran nette et plate, SANS navigateur, sans écran, sans appareil autour, sans perspective. Niveau des meilleurs sites.`,
      `IDENTITÉ : ${id.couleurs}. ${id.polices}. AUCUN logo ni en-tête dans ce dessin (le logo, image 1, est joint seulement pour ses couleurs).`,
      `LE MÊME SITE QUE L'ACCUEIL : l'image 2 est le haut de son accueil, DÉJÀ construit et aimé. Garde ses polices, ses tailles de titres, ses boutons, ses marges, ses couleurs et la lumière de ses photos ; ne recopie ni sa mise en page, ni ses photos, ni ses textes.`,
      `Écrire EXACTEMENT les textes donnés, en français avec leurs accents, et aucun autre texte. Aucune personne, aucun visage, aucune main. Aucun pictogramme.`,
      `RÈGLES : chaque photo est dans un cadre droit et rectangulaire ; chaque bouton se voit en entier, avec son bord et son ombre ; les photos montrent des lieux, des matières et des objets, sans personne ; un produit de la marque n'est dessiné que d'après sa vraie photo jointe, à l'identique.${sansPhoto ? `\n${sansPhoto}` : ""}`,
      `Elle s'ajoute à la page « ${p.nom} »${voisines ? `, ${voisines}` : ""} (elles ne sont pas dessinées ici) : ${plan.idee}`,
      `Vue ORDINATEUR, pleine largeur. CE DESSIN : cette partie seule, de bord à bord ; son fond remplit toute l'image, avec autant d'air au-dessus qu'en dessous :`,
      decrireSections(plan, ids, o),
      `Rien d'autre dans l'image : ni en-tête, ni pied de page, ni une autre partie de la page.`,
    ].join("\n"),
  };
}
/** Ce que le relecteur doit savoir du dessin d'une partie seule. */
export function relectureDeLaPartie(p: PageADessiner, plan: PlanDUnePage, o: { produits?: readonly ProduitDuDessin[]; essai?: boolean; vivants?: Vivants } = {}): string {
  const produits = o.produits ?? [];
  return [
    `DESSIN : une partie seule, à ajouter à la page « ${p.nom} » du site, vue ORDINATEUR.`,
    `EN-TÊTE : AUCUN ; PIED DE PAGE : AUCUN.`,
    `SECTIONS ATTENDUES, chacune une seule fois, avec ses textes exacts :\n${decrireSections(plan, plan.sections.flatMap((s, i) => (s.retiree ? [] : [i + 1])), o)}`,
    `OUVERTURE : ce n'est pas l'accueil : la règle ne s'applique pas.`,
    `LOGO : aucun logo n'est attendu dans ce dessin.`,
    `PRODUITS : ${produits.length ? produits.map((x) => `« ${x.titre} » ${x.photo ? "a sa vraie photo (dessiné à l'identique d'elle)" : "SANS photo : jamais dessiné, sa place est un cadre « Ta photo ici »"}`).join(" ; ") : "aucun produit"}.`,
    `PRIX : tels qu'écrits dans les textes attendus et dans les listes.`,
  ].join("\n");
}

// ---------------------------------------------------------------- posé dans son site

/** Le style commun de son site, tel que le modèle de code l'a écrit ; à défaut, celui qui est rangé dans son site, sans ses repères. */
export const feuilleDuSite = (s: Pick<SiteDessine, "site">, t: CustomTheme): string => s.site?.feuille ?? (t.dessin?.feuille ?? "").replace(/\.ctw \.dz(?=[\s{,:.])\s*/g, "").replace(/(^|[{},])(?=\{)/g, "$1:root").replace(/\}/g, "}\n").trim();
/** La même partie, ailleurs sur le site : son propre repère, le même style. */
export const autreExemplaire = (s: CtSection): CtSection => { const uid = newUid(); return { ...s, uid, ...(s.css ? { css: s.css.split(`data-ct="${s.uid}"`).join(`data-ct="${uid}"`) } : {}) }; };
/**
 * LA FICHE QU'IL A VALIDÉE, dans son site d'aujourd'hui : la page du produit vedette, avec ses parties dessinées et leur plan. C'est elle que
 * reprend la fiche d'un produit ajouté depuis. Null : son site n'en a pas (ou n'en a plus une partie).
 */
export function ficheValidee(t: CustomTheme, s: Pick<SiteDessine, "pages">): { page: CtPage; sections: PageDessinee["sections"]; rangees: { n: number; defauts: string[]; section: CtSection }[] } | null {
  const plan = s.pages?.liste.find((x) => x.cle === "product");
  if (!plan) return null;
  const vues = t.pages.filter((p) => p.product && !p.suit).map((page) => ({ page, sections: plan.sections, rangees: plan.sections.flatMap((x, i) => { const section = x.retiree ? undefined : page.sections.find((y) => estDessinee(y) && !y.cachee && y.nom === x.nom); return section ? [{ n: i + 1, defauts: [], section }] : []; }) }));
  // Celle du produit vedette est la première, et la seule à les avoir toutes.
  const la = [...vues].sort((a, b) => b.rangees.length - a.rangees.length)[0];
  return la?.rangees.length ? la : null;
}
/** La fiche d'un produit, écrite : les pièces qui fonctionnent de la fiche validée (sa phrase à lui sous le nom et le prix), puis ses parties, dans le même ordre. */
export function ficheDUnProduit(validee: CtPage, o: { cle: string; nom: string; handle: string; idee: string; phrase?: string | null; google?: { titre: string; description: string } | null; parties: readonly CtSection[] }): CtPage {
  const esc = (x: string) => x.replace(/&(?!\w+;)/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const sections = validee.sections.flatMap((s): CtSection[] => {
    if (estDessinee(s)) { const x = o.parties.find((y) => y.nom === s.nom); return x ? [x] : []; }
    const { cachee: _c, ...piece } = autreExemplaire(s);
    return [{ ...piece, ...(piece.html ? { html: piece.html.replace(/<p data-dz-phrase>[\s\S]*?<\/p>/, () => `<p data-dz-phrase>${o.phrase?.trim() ? esc(o.phrase.trim()) : ""}</p>`) } : {}) }];
  });
  return { key: o.cle, label: o.nom, product: o.handle, journey: o.idee, sections, ...(o.google ? { seo: { title: o.google.titre, description: o.google.description } } : {}) };
}
/** Les pages que tout site a, après lesquelles une page de plus ne se range jamais. */
const APRES_TOUT = /^(?:cart|compte|legal|404|bien|journal|article)$/;
/**
 * SON SITE AVEC CE QU'IL AJOUTE (sans IA) : une page rejoint ses pages, son menu et son pied ; une partie se pose après sa voisine. Rien
 * d'autre ne change : ni un mot, ni une photo, ni l'ordre de ce qu'il a déjà.
 */
export function poserLAjout(t: CustomTheme, a: Pick<AjoutDessine, "genre" | "page" | "apres" | "toutes">, parties: readonly CtSection[], menuPropose: SiteMenu): { site: CustomTheme; dansLeMenu: boolean } {
  const site: CustomTheme = JSON.parse(JSON.stringify(t)), dessins = a.page.dessins.map((d) => d.image);
  const ranger = (idee: string) => { if (site.dessin) site.dessin.pages[a.page.cle] = { idee: site.dessin.pages[a.page.cle]?.idee ?? idee, dessins: [...site.dessin.pages[a.page.cle]?.dessins ?? [], ...dessins] }; };
  if (a.genre === "partie") {
    const page = site.pages.find((p) => p.key === a.page.cle);
    if (!page) throw new Error(`la page « ${a.page.nom} » n'est plus sur son site`);
    const i = a.apres ? page.sections.findIndex((s) => s.uid === a.apres) : -1;
    // Sa voisine a été retirée depuis : elle se pose avant la fin de la page.
    const voisine = i >= 0 ? page.sections[i] : null;
    page.sections.splice(a.apres === null ? 0 : i >= 0 ? i + 1 : Math.max(1, page.sections.length - 1), 0, ...parties.map((s) => (a.toutes ? { ...s, pourTous: true } : s)));
    // Sur toutes ses fiches : celles qui sont écrites la reçoivent aussi, à côté de la même voisine ; les fiches simples la reprennent d'elles-mêmes.
    if (a.toutes) for (const p of site.pages.filter((x) => x !== page && x.product && !x.suit)) {
      const k = voisine ? p.sections.findIndex((s) => (voisine.nom ? s.nom === voisine.nom : s.id === voisine.id)) : -1;
      p.sections.splice(k >= 0 ? k + 1 : Math.max(1, p.sections.length - 1), 0, ...parties.map(autreExemplaire));
    }
    ranger(a.page.idee);
    return { site, dansLeMenu: true };
  }
  const ou = site.pages.findIndex((p) => APRES_TOUT.test(p.key)), page = { key: a.page.cle, label: a.page.nom, sections: [...parties], journey: a.page.idee, ...(a.page.google ? { seo: { title: a.page.google.titre, description: a.page.google.description } } : {}) };
  site.pages.splice(ou < 0 ? site.pages.length : ou, 0, page);
  ranger(a.page.idee);
  const x = { cle: a.page.cle, nom: a.page.nom, sous: a.page.enPlus?.sous ?? null }, { menu, dansLeMenu } = menuAvecLaPage(site.menu ?? menuPropose, x);
  site.menu = validMenu(site, menu).menu;
  if (site.footer?.html) site.footer.html = piedAvecLaPage(site.footer.html, x);
  return { site, dansLeMenu };
}
