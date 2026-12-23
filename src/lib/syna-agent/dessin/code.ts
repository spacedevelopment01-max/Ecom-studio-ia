/**
 * DES DESSINS VALIDÉS AU VRAI SITE (23 décembre 2026) : le modèle de code écrit chaque page d'après son plan (les textes) et ses
 * dessins (l'allure) ; le Studio range ce qu'il rend (dessinees.ts), y pose les vraies données et les pièces qui fonctionnent, et
 * monte le site du client, prêt à être retouché au clic et à partir dans sa boutique. Ce fichier : les consignes données au modèle
 * et les calculs sans IA. La tâche est dans `site.ts`.
 */
import { DomUtils, parseDocument } from "htmlparser2";
import { z } from "zod";
import { achatVivant } from "../custom-theme/achat-vivant";
import { INFOS, LISTES, PARTIE, partieDuSite, rangerFeuille, rangerPartie, repereDe, SOCLE_DIT, textesAbsents, textesDe, type Liste } from "../custom-theme/dessinees";
import { libSection, withBrandName } from "../custom-theme/library";
import { ENTETE_SERVICES } from "../custom-theme/familles";
import { menuAvecLaPage, proposeMenu, validMenu, type MenuProduct } from "../custom-theme/menu";
import { constructionsOf } from "../custom-theme/tenue";
import { CONSIGNES } from "../custom-theme/tenue-base";
import { auVous, avecSesPagesALui, pageDeDemande } from "./voix";
import type { Coque } from "../custom-theme/tenue-coque";
import { allSections, newUid, type CtPage, type CtSection, type CustomTheme } from "../custom-theme/theme";
import type { Tenue } from "../custom-theme/tenue";
import { insecables, type SectionDuPlan, type Vivants } from "./methode";
import { QUOI_FAIT, type PagePrete } from "./pages";
import { piedAvecLaPage, piedDuSite } from "./pied";

// ---------------------------------------------------------------- ce que rend le modèle de code

export const PartieCodeeSchema = z.object({ section: z.number().int().min(1).max(12), html: z.string().min(20), css: z.string() });
export type PartieCodee = z.infer<typeof PartieCodeeSchema>;
export const CodePageSchema = z.object({ parties: z.array(PartieCodeeSchema).min(1).max(12), notes: z.string().max(1_000) });
/** L'accueil écrit aussi le style commun : ses titres, ses boutons et ses marges servent à toutes les autres pages. */
export const CodeAccueilSchema = CodePageSchema.extend({ feuille: z.string().min(40) });

const champs = Object.entries(LISTES).map(([k, x]) => `${k} (${x.champs.join(", ")})`).join(" ; ");
/** Ce que le modèle de code doit savoir du Studio : balises, photos, liens, données vivantes. Le reste lui appartient. */
export const LE_CADRE = `LE CADRE DU STUDIO (ce qui n'y entre pas est retiré automatiquement) :
- Chaque partie est UNE balise <section> qui contient tout. Seulement du HTML simple : titres, p, listes, figure, img, a, details et summary, table, form et ses champs, div, span, article. Jamais de script, de style écrit dans une balise, de SVG, de pictogramme, d'adresse vers l'extérieur ni de commentaire.
- Des classes courtes et parlantes (« titre », « carte », « deux-colonnes ») : le Studio les range, elles ne débordent jamais d'une partie sur l'autre.
- ${SOCLE_DIT}
- UNE PHOTO : <img data-photo="P3" alt="ce qu'on y voit">. Seulement les photos de la liste, chacune UNE fois, dans SA partie, à la place que le dessin lui donne ; jamais d'image de fond dans le style, jamais une place vide.
- UN LIEN ou un bouton vers une page : <a class="bouton" data-go="CLÉ">Texte</a>, avec une clé de la liste des destinations. Jamais de href.
- UNE COORDONNÉE ne s'écrit jamais en dur : <a data-info="telephone"></a>, <a data-info="email"></a>, <span data-info="adresse"></span> (possibles : ${Object.keys(INFOS).join(", ")}) ; le Studio la remplit. Un bouton qui appelle garde ses mots : <a class="bouton" data-info="telephone" data-garder>Appeler</a>.
- UNE LISTE QUI VIT : <div class="grille" data-liste="produits" data-max="4"><a class="carte" data-modele><img data-champ="photo" alt=""><b data-champ="nom"></b><span data-champ="prix"></span></a></div>. UNE seule carte modèle, avec ses champs vides : le Studio la répète avec les vraies données. Un champ sans valeur s'en va avec sa balise : jamais un libellé seul à côté. Pour une seule famille de produits : data-famille="Nom exact". Le nombre d'éléments changera : la grille remplit sa largeur qu'il y en ait un, deux, trois ou huit (par exemple grid-template-columns: repeat(auto-fit, minmax(240px, 1fr))), jamais une case vide au bout d'une ligne. Listes et champs : ${champs}.
- UN PRODUIT NOMMÉ dans une partie : <div data-produit="Nom exact"><img data-champ="photo" alt=""><b data-champ="nom"></b><span data-champ="prix"></span><a class="bouton" data-champ="lien">Le voir</a></div>. Le nom et le prix d'un produit ne s'écrivent jamais en dur.
- UN FORMULAIRE : <form data-formulaire="contact"> avec ses champs (name="nom", name="email" type="email", name="telephone" type="tel", name="message"), chacun dans son <label>, et un <button type="submit">.
- JAMAIS un bouton, un lien ni un titre vide : ce qui n'a pas de texte ne s'écrit pas.
- LE STYLE : des règles simples, avec leurs @media. Jamais position: fixed, url(), @import, @font-face, 100vw, ni de texte dans content.`;

export const RESPONSIVE = `RESPONSIVE PARFAIT, pensé d'abord pour le téléphone (390 px), puis la tablette (768 px) et l'ordinateur (1 440 px) : jamais de défilement horizontal, aucun texte coupé ni posé sur un autre, tout empilé en une colonne sur téléphone (sauf une rangée de petits boutons), grands titres avec clamp(), boutons d'au moins 48 px de haut et vus en entier avec leur bord et leur ombre, texte courant jamais sous 15 px. Un texte posé sur une photo va sur sa partie calme, avec un dégradé assez fort dessous pour se lire partout ; jamais sur le produit ni sur le sujet ; cette partie a aussi une couleur de fond (sombre sous un texte clair), pour que le texte se lise avant même que la photo arrive. Le cadre d'une photo garde à peu près les proportions de son fichier (données avec elle) : son sujet y reste ENTIER, jamais plus d'un quart de la photo coupé, jamais le haut d'un produit ni son nom, sur téléphone comme sur ordinateur (object-fit et object-position). Aucun grand vide, aucune arche ni demi-lune autour d'une photo, aucun rond décoratif derrière un titre. Un seul mouvement permis : un effet discret au survol.`;

const ROLE = `Tu es l'intégrateur le plus exigeant d'une petite agence qui fait les meilleurs sites. Le client a validé les dessins de son site ; tu écris le HTML et le style qui les rendent VRAIS, au plus près : mêmes dispositions, mêmes proportions, mêmes fonds, même rythme, même place des photos, même force des titres. Les dessins sont larges de 1 024 pixels pour un écran de 1 440 : multiplie leurs mesures par 1,4.
LES TEXTES viennent du plan, mot pour mot, TOUS, dans l'ordre, et aucun autre : les dessins ont des fautes, le plan a toujours raison. Tu n'inventes rien : ni phrase, ni étiquette, ni chiffre, ni avis.`;
export const CODE_ACCUEIL_SYSTEM = `${ROLE}
Tu écris ici L'ACCUEIL, et avec lui le STYLE COMMUN de tout le site (feuille) : les mesures (marges, espaces) en variables sur :root, le cadre du contenu, les titres, le texte d'introduction, les boutons (plein, clair, simple lien), la carte, la grille. Les autres pages seront écrites avec ces classes : donne-leur des noms clairs. Ce qui n'appartient qu'à une partie va dans son propre style (css).
${LE_CADRE}
${RESPONSIVE}
L'en-tête, le pied de page et le menu sont déjà faits par le Studio : tu ne les écris pas. La première partie est l'ouverture : elle porte le seul h1 et remplit l'écran (min-height autour de 88svh sur ordinateur, un peu moins sur téléphone), sa photo entière dans le cadre.
Réponds en JSON : feuille (le style commun) ; parties (une par section du plan, dans l'ordre : section (son numéro), html, css) ; notes (deux phrases : ce qui a demandé un choix, ce qui reste à vérifier).`;
export const CODE_PAGE_SYSTEM = `${ROLE}
Tu écris ici UNE AUTRE PAGE du site. Le style commun est déjà écrit avec l'accueil (donné plus bas) : reprends ses classes pour les titres, les boutons, le cadre et les cartes, ne les réécris pas ; le style propre à une partie va dans css.
${LE_CADRE}
${RESPONSIVE}
L'en-tête, le pied de page et la pièce qui fonctionne (acheter, filtrer, réserver…) sont déjà faits par le Studio : tu ne les écris pas, tu laisses leur place. Le titre de la page est un h1 dans la première partie, sauf si la consigne dit qu'il est déjà pris.
Réponds en JSON : parties (une par section demandée, dans l'ordre : section (son numéro), html, css) ; notes (deux phrases).`;
export const CORRIGER_SYSTEM = `${ROLE}
Une page du site est écrite et affichée. On te montre son dessin, la page telle qu'elle s'affiche (les numéros rouges ont été ajoutés pour repérer les parties, ils n'y sont pas), le code actuel des parties à reprendre et ce qui ne va pas. Tu corriges ces parties, et elles seules : rends chacune en entier (html et css complets), sans rien perdre de ce qui était juste.
${LE_CADRE}
${RESPONSIVE}
Réponds en JSON : parties (celles à reprendre : section (son numéro), html, css) ; notes (deux phrases : ce que tu as changé).`;

// ---------------------------------------------------------------- la demande de chaque page

/** Une photo du site, telle que le code la connaît : son numéro, sa partie, ce qu'elle montre, sa taille. */
export type PhotoDuSite = { n: number; page: string; section: number; description: string; src: string; assetId: string; width: number; height: number };
export type Destination = { cle: string; nom: string };
/** Où un bouton peut mener : les pages du site, la fiche de chaque produit, une famille de la boutique. */
export function destinations(pages: readonly { cle: string; nom: string }[], produits: readonly { handle: string; title: string }[] = [], familles: readonly string[] = []): Destination[] {
  return [{ cle: "home", nom: "Accueil" }, ...pages.map((p) => ({ cle: p.cle, nom: p.nom })), ...produits.slice(0, 40).map((p) => ({ cle: `p:${p.handle}`, nom: `la fiche de « ${p.title} »` })), ...(familles.length > 1 && pages.some((p) => p.cle === "shop") ? familles.slice(0, 12).map((f) => ({ cle: `shop:${f}`, nom: `la boutique, famille « ${f} »` })) : [])];
}
const format = (p: Pick<PhotoDuSite, "width" | "height">) => { const r = p.width / Math.max(1, p.height); return `${p.width}x${p.height}, ${r > 1.15 ? "paysage" : r < 0.87 ? "portrait" : "carrée"}`; };
export function demandeDeCode(o: {
  page: { cle: string; nom: string; idee: string }; sections: readonly SectionDuPlan[]; /** Les parties à écrire (toutes, ou celles à reprendre). */ ids: readonly number[];
  photos: readonly PhotoDuSite[]; destinations: readonly Destination[]; vivants: Vivants; produits: readonly string[]; /** Les coordonnées que le client a données. */ infos: readonly string[];
  /** La pièce qui fonctionne sur cette page, et où elle est posée. */ piece?: { id: string; apres: number } | null;
  /** Le style commun du site (pages autres que l'accueil). */ feuille?: string | null;
  /** Le titre de la page est déjà porté par la pièce (la fiche d'un produit). */ titrePris?: boolean;
  /** Une seule partie, à ajouter à une page déjà construite. */ partie?: boolean;
  images: string; retouches?: string | null;
}): string {
  const ici = o.photos.filter((x) => x.page === o.page.cle), listes = [...new Set(o.sections.flatMap((s) => (s.vit && !s.retiree ? [s.vit] : [])))] as Liste[];
  return [
    ...(o.retouches?.trim() ? [`CE QUE LE CLIENT A DEMANDÉ EN VALIDANT SES DESSINS (ses mots, prioritaires pour ce qu'ils touchent) : « ${o.retouches.trim()} »`] : []),
    `PAGE « ${o.page.nom} » (idée : ${o.page.idee})${o.partie ? ". Cette page est déjà construite et en place : tu écris seulement la partie que le client y ajoute. Le h1 de la page existe déjà : son titre à elle est un h2." : o.titrePris ? ". Son h1 est déjà porté par la pièce qui fonctionne : tes titres commencent à h2." : ""}`,
    `PARTIES À ÉCRIRE :`,
    ...o.ids.map((n) => { const s = o.sections[n - 1], p = ici.filter((x) => x.section === n); return `${n}. « ${s.nom} » — disposition : ${s.disposition} — fond : ${s.fond} — textes, dans l'ordre : ${s.textes.map((t) => `« ${t} »`).join(" ")}${s.vit ? ` — montre la liste « ${s.vit} » (data-liste="${s.vit}")` : ""}${p.length ? ` — photo${p.length > 1 ? "s" : ""} : ${p.map((x) => `P${x.n}`).join(", ")}` : " — sans photo"}`; }),
    ...(o.piece ? [`PIÈCE QUI FONCTIONNE (déjà faite, tu ne l'écris pas) : « ${QUOI_FAIT[o.piece.id] ?? "agir"} », posée ${o.piece.apres ? `entre la partie ${o.piece.apres} et la suivante` : "en haut de la page, avant la partie 1"}.`] : []),
    ...(listes.length ? [`CE QUE LES LISTES MONTRERONT : ${listes.map((l) => `${l} : ${(o.vivants[l] ?? []).slice(0, 8).join(" ; ") || "rien pour l'instant"}`).join(" / ")}.`] : []),
    ...(o.produits.length ? [`PRODUITS (nom exact, pour data-produit) : ${o.produits.slice(0, 40).join(" ; ")}.`] : []),
    `COORDONNÉES CONNUES (data-info) : ${o.infos.join(", ") || "aucune"}. Une autre manque au dossier : tu ne la poses pas.`,
    `DESTINATIONS (data-go) : ${o.destinations.map((d) => `${d.cle} (${d.nom})`).join(" ; ")}.`,
    ici.length ? `PHOTOS DE CETTE PAGE :\n${ici.map((x) => `- P${x.n} (${format(x)}), pour la partie ${x.section} : ${x.description}`).join("\n")}` : "PHOTOS : aucune sur cette page.",
    ...(o.feuille ? [`STYLE COMMUN DU SITE (déjà en place) :\n${o.feuille}`] : []),
    `IMAGES JOINTES : ${o.images}`,
  ].join("\n");
}

// ---------------------------------------------------------------- ranger ce que le modèle a rendu

export type PartieRangeeDuSite = { n: number; section: CtSection; defauts: string[] };
/** Les phrases d'une partie qui ne sont dans aucun texte du plan : le modèle n'écrit rien de lui-même. */
export function textesEnTrop(html: string, attendus: readonly string[]): string[] {
  const net = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/&[a-z]+;/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim(), tout = ` ${attendus.map(net).join(" ")} `;
  const doc = parseDocument(html.replace(/<br\s*\/?>/gi, " "), { decodeEntities: true }), out: string[] = [];
  for (const n of DomUtils.find((x) => x.type === "text", doc.children, true, 2_000)) { const brut = DomUtils.textContent(n).replace(/\s+/g, " ").trim(), t = net(brut); if (t.split(" ").length >= 4 && !tout.includes(` ${t} `)) out.push(brut.slice(0, 120)); }
  return [...new Set(out)];
}
/**
 * Range les parties codées d'une page, chacune avec ses défauts dits en clair (un texte du plan absent, une phrase inventée, un lien
 * mort, une photo inconnue). Une partie du plan que le modèle n'a pas rendue est dite absente : elle se redemande.
 */
export function rangerLaPage(parties: readonly PartieCodee[], o: { cle: string; sections: readonly SectionDuPlan[]; ids: readonly number[]; pages: readonly string[]; photos: readonly PhotoDuSite[]; h1: boolean; enTete: boolean; vivants: readonly string[]; uids?: Record<number, string> }): { rangees: PartieRangeeDuSite[]; absentes: number[] } {
  const rangees: PartieRangeeDuSite[] = [], absentes: number[] = [], premier = o.ids[0];
  for (const n of o.ids) {
    const s = o.sections[n - 1], p = parties.find((x) => x.section === n);
    if (!p) { absentes.push(n); continue; }
    const uid = o.uids?.[n] ?? newUid(), miennes = o.photos.filter((x) => x.page === o.cle && x.section === n), defauts: string[] = [];
    const r = rangerPartie(p.html, { pages: [...o.pages], photos: Object.fromEntries(miennes.map((x) => [String(x.n), x])), premiere: o.enTete && n === premier, h1: o.h1 && n === premier, nom: s.nom });
    defauts.push(...r.defauts);
    for (const x of miennes) if (!r.html.includes(x.src)) defauts.push(`la photo P${x.n} n'est pas posée : elle a sa place dans cette partie`);
    const absents = textesAbsents(r.html, s.textes, o.vivants);
    if (absents.length) defauts.push(`${absents.length > 1 ? "ces textes du plan manquent" : "ce texte du plan manque"} : ${absents.slice(0, 4).map((t) => `« ${t.slice(0, 90)} »`).join(" ")}`);
    const trop = textesEnTrop(r.html, [...s.textes, ...o.vivants]);
    if (trop.length) defauts.push(`${trop.length > 1 ? "ces phrases ne sont" : "cette phrase n'est"} pas dans le plan, à retirer : ${trop.slice(0, 3).map((t) => `« ${t} »`).join(" ")}`);
    if (s.vit && !r.html.includes(`data-liste="${s.vit}"`)) defauts.push(`la liste « ${s.vit} » doit être vivante (data-liste="${s.vit}" avec une carte modèle)`);
    let css = "";
    try { css = rangerFeuille(p.css, repereDe(uid)).css; } catch (e) { defauts.push((e as Error).message); }
    // Sur la fiche d'un produit : ce qui est vrai de toute la marque, sans montrer ce produit-là, se reprend sur la fiche des autres.
    rangees.push({ n, defauts, section: { ...partieDuSite(uid, s.nom, insecables(r.html), css, s.pourquoi), ...(o.cle === "product" && s.propre === false && !(s.photo && s.produit) ? { pourTous: true } : {}) } });
  }
  return { rangees, absentes };
}

// ---------------------------------------------------------------- les mots des pièces du Studio

/**
 * LES MOTS DES PIÈCES QUI FONCTIONNENT : « Ajouter au panier », « Choisis ta prestation », la page introuvable. Écrits une fois pour
 * toutes les marques, ils prennent la voix de celle-ci (le tutoiement ou le vouvoiement de son accueil), et chaque phrase qui n'était
 * qu'une consigne devient une vraie phrase, ou s'en va.
 */
export type MotDePiece = { /** Son repère, le même à chaque montage : « shop/tn-catalogue.3 ». */ id: string; piece: string; page: string; texte: string; consigne: boolean; /** Une phrase entière : elle peut s'en aller (jamais une étiquette ni un bouton). */ retirable?: boolean; debut: number; fin: number };
type Noeud = { type: string; parent?: unknown; attribs?: Record<string, string>; name?: string; startIndex?: number | null; endIndex?: number | null };
const texteNu = (t: string) => t.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, " ").trim();
const nu = (t: string) => texteNu(t.replace(/<[^>]+>/g, " ")).toLocaleLowerCase("fr-FR");
/** La phrase sous le nom et le prix du produit : ce que c'est, ce que ça change. Écrite pour lui, à part des mots de la pièce. */
export const phraseDuBloc = (page: string) => `${page}/tn-achat.phrase`;
/** Une pièce telle qu'un visiteur la verra, ses vraies données posées : un texte qui n'y est plus ne s'écrit pas. */
export type Montrer = (html: string, page: string) => string;
const textesDesNoeuds = (html: string): Set<string> => new Set((DomUtils.find((x) => x.type === "text", parseDocument(html, { decodeEntities: false }).children, true, 6_000)).map((n) => texteNu(DomUtils.textContent(n))));
/** Les textes d'une pièce que quelqu'un peut écrire : jamais ce que le Studio remplit lui-même, ni un manque du dossier. */
export function motsDeLaPiece(s: Pick<CtSection, "id">, page: string, html: string, montrer?: Montrer): MotDePiece[] {
  const restent = montrer ? textesDesNoeuds(montrer(html, page)) : null;
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true, decodeEntities: false }), consignes = [...CONSIGNES].map(nu), out: MotDePiece[] = [];
  for (const n of DomUtils.find((x) => x.type === "text", doc.children, true, 4_000) as unknown as Noeud[]) {
    const debut = n.startIndex ?? -1, fin = (n.endIndex ?? -2) + 1, brut = html.slice(debut, fin), t = texteNu(brut);
    if (debut < 0 || !/\p{L}{2}/u.test(t) || /\[À compléter/i.test(t)) continue;
    let vivant = false, option = false, /** Un bouton, un lien, une étiquette : jamais une consigne, jamais vidé. */ usage = false;
    for (let x = n.parent as Noeud | null; x; x = x.parent as Noeud | null) { if (x.name === "style" || x.name === "svg") vivant = true; if (x.name === "option") option = true; if (["a", "button", "label", "summary"].includes(x.name ?? "")) usage = true; if (x.attribs && Object.keys(x.attribs).some((k) => /^data-(?:tn|dz)-/.test(k) && k !== "data-tn-c" && k !== "data-tn-boutique")) vivant = true; }
    const consigne = consignes.some((c) => c === t.toLocaleLowerCase("fr-FR") || (!usage && c.length > 12 && t.length > 6 && c.includes(t.toLocaleLowerCase("fr-FR"))));
    // Dans une partie remplie par les données du client, seul ce qui y reste une fois remplie est à écrire (un titre, un filtre, un total).
    if (restent ? !restent.has(t) : vivant) continue;
    if (option && !consigne) continue;
    out.push({ id: `${page}/${s.id}.${out.length + 1}`, piece: libSection(s.id)?.title.replace(/ à la tenue de la marque/i, "") ?? s.id, page, texte: t, consigne, ...((n.parent as Noeud | null)?.name === "p" ? { retirable: true } : {}), debut, fin });
  }
  return out;
}
export const MotsSchema = z.object({ mots: z.array(z.object({ id: z.string().max(90), texte: z.string().max(400) })).max(200) });
export const MOTS_SYSTEM = `Tu es le concepteur-rédacteur d'une petite marque. Les pièces qui fonctionnent sur son site (menu, bloc d'achat, panier, prise de rendez-vous, page introuvable…) ont des textes d'usage, écrits pour n'importe quelle marque. Tu leur donnes SA voix.
- Le tutoiement ou le vouvoiement est celui de son accueil, partout pareil.
- Un texte d'usage reste d'usage : court, clair à la première lecture, compris par tout le monde (« Ajouter au panier », « Total », « Votre e-mail »). Une touche de la marque dans un titre ou une phrase d'accueil, jamais dans une étiquette de champ. À peu près la même longueur que l'original.
- Un texte marqué CONSIGNE n'est qu'une indication d'écriture : remplace-le par une vraie phrase, vraie d'après le dossier, ou rends un texte vide si le dossier n'a rien pour elle.
- Certaines pièces sont posées juste sous l'ouverture de leur page (donnée plus bas) : leur titre ne souhaite pas la bienvenue une seconde fois, il dit seulement ce qu'il y a à faire ici (« Votre demande », « Choisis ton jour »), et leur phrase n'apporte que ce que l'ouverture ne dit pas, sinon elle reste vide.
- Rien d'inventé : aucun délai, aucun prix, aucune garantie, aucun service que le dossier ne donne pas.
Rends seulement les textes à changer ; un texte à retirer se rend vide. Réponds en JSON : mots (id, texte).`;
export const demandeDesMots = (o: { dossier: string; accueil: readonly string[]; mots: readonly MotDePiece[]; ouvertures?: readonly { page: string; textes: readonly string[] }[] }): string => [
  `DOSSIER DU PROJET :\n${o.dossier}`, `LA VOIX DE SON ACCUEIL (quelques textes déjà validés) : ${o.accueil.slice(0, 14).map((t) => `« ${t} »`).join(" ")}`,
  ...(o.ouvertures?.length ? [`CE QUE DIT DÉJÀ L'OUVERTURE DE LA PAGE, juste au-dessus de sa pièce :\n${o.ouvertures.map((x) => `- ${x.page} : ${x.textes.map((t) => `« ${t} »`).join(" ")}`).join("\n")}`] : []),
  `LES TEXTES DES PIÈCES :\n${o.mots.map((m) => `${m.id} [${m.page} › ${m.piece}]${m.consigne ? " CONSIGNE" : ""} : ${m.texte}`).join("\n")}`,
].join("\n\n");
/**
 * Pose les mots rendus dans la pièce (sans IA). Une consigne à laquelle rien ne répond s'en va avec sa balise : jamais une phrase de
 * remplissage sur le site d'un client. Un mot trop long pour sa place est refusé : le texte d'usage reste.
 */
export function poserLesMots(html: string, mots: readonly MotDePiece[], rendus: readonly { id: string; texte: string }[]): string {
  const par = new Map(rendus.map((x) => [x.id, x.texte.trim()])), esc = (t: string) => insecables(t).replace(/&(?!\w+;)/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let out = html;
  for (const m of [...mots].sort((a, b) => b.debut - a.debut)) {
    const r = par.get(m.id), garde = r != null && r.length > 0 && !/\[À compléter/i.test(r) && r.length <= Math.max(28, m.texte.length * 2.2) && !(m.consigne && nu(r) === nu(m.texte));
    if (garde) { const brut = out.slice(m.debut, m.fin), avant = /^\s*/.exec(brut)![0], apres = /\s*$/.exec(brut)![0]; out = out.slice(0, m.debut) + avant + esc(r!) + apres + out.slice(m.fin); }
    else if (m.consigne || (r === "" && m.retirable)) out = out.slice(0, m.debut) + out.slice(m.fin);
  }
  // Une balise de texte vidée s'en va (un paragraphe, un titre, une ligne de liste) ; une balise qui porte des données reste.
  for (let i = 0; i < 4; i++) out = out.replace(/<(p|h[1-6]|small|em|i|b|strong|span|li|label)(?:\s+class="[^"]*")?>\s*(?:<br\s*\/?>\s*)*<\/\1>/g, "").replace(/(?:<br\s*\/?>\s*)+(?=<\/(?:p|h[1-6])>)/g, "");
  return out;
}
/** La même pièce avec le nom de la marque et ses mots à elle : plus rien d'un exemple. */
export const pieceEcrite = (s: CtSection, marque: string, page: string, rendus: readonly { id: string; texte: string }[], montrer?: Montrer): CtSection => {
  const html = withBrandName(s.html ?? libSection(s.id)?.html ?? "", marque);
  return { ...s, html: poserLesMots(html, motsDeLaPiece(s, page, html, montrer), rendus), clientTexts: true };
};

// ---------------------------------------------------------------- les fiches des autres produits

/**
 * UNE FICHE PAR PRODUIT : la fiche dessinée est celle du produit vedette. Les autres gardent sa mise en page ; leurs textes sont écrits
 * pour eux, et une partie qui n'a rien de vrai à dire sur eux ne s'y montre pas. Au-delà, les produits partagent une fiche commune :
 * le bloc d'achat et les seules parties vraies pour toute la marque.
 */
export const FICHES_ECRITES = 4;
/** Photos créées pour la fiche d'un autre produit (il faut qu'il ait sa vraie photo). */
export const PHOTOS_PAR_FICHE = 1;
export type TexteDePartie = { id: string; section: number; texte: string; debut: number; fin: number };
/** Les textes écrits d'une partie codée (jamais ce que le Studio remplit), avec leur place exacte. */
export function textesDUnePartie(n: number, html: string): TexteDePartie[] {
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true, decodeEntities: false }), out: TexteDePartie[] = [];
  for (const x of DomUtils.find((y) => y.type === "text", doc.children, true, 2_000) as unknown as Noeud[]) {
    const debut = x.startIndex ?? -1, fin = (x.endIndex ?? -2) + 1, t = texteNu(html.slice(debut, fin));
    if (debut < 0 || !/\p{L}{2}/u.test(t)) continue;
    let vivant = false;
    for (let y = x.parent as Noeud | null; y; y = y.parent as Noeud | null) if (y.attribs && ["data-liste", "data-champ", "data-info", "data-produit"].some((k) => k in y.attribs!)) vivant = true;
    if (!vivant) out.push({ id: `${n}.${out.length + 1}`, section: n, texte: t, debut, fin });
  }
  return out;
}
export const FichesSchema = z.object({ fiches: z.array(z.object({ handle: z.string().max(120), phrase: z.string().max(280).nullable().optional().catch(null), textes: z.array(z.object({ id: z.string().max(12), texte: z.string().max(700) })).max(120), retirer: z.array(z.number().int().min(1).max(12)).max(10), google: z.object({ titre: z.string().max(90), description: z.string().max(220) }).nullable().optional().catch(null) })).max(8) });
export type FicheEcrite = z.infer<typeof FichesSchema>["fiches"][number];
/** Les fiches écrites, dites au juge des faits : une ligne par produit et par partie, et sa phrase sous le nom et le prix. */
type LigneDuJuge = { handle: string; /** null : la phrase du bloc d'achat. */ partie: number | null; textes: { id: string | null; texte: string }[] };
export const lignesDuJuge = (fiches: readonly FicheEcrite[], parties: readonly { n: number; textes: readonly TexteDePartie[] }[]): LigneDuJuge[] => fiches.flatMap((f) => [
  ...(f.phrase?.trim() ? [{ handle: f.handle, partie: null, textes: [{ id: null, texte: f.phrase.trim() }] }] : []),
  ...parties.filter((p) => !f.retirer.includes(p.n)).map((p) => ({ handle: f.handle, partie: p.n, textes: p.textes.map((t) => ({ id: t.id, texte: f.textes.find((x) => x.id === t.id)?.texte.trim() ?? t.texte })) })),
]);
/** Les corrections du juge, posées sur les fiches (sans IA) : un texte remplacé, ou retiré quand il n'y a rien de vrai à dire à sa place. */
export function fichesJugees(fiches: readonly FicheEcrite[], lignes: readonly LigneDuJuge[], corrections: readonly { section: number; avant: string; apres: string }[]): FicheEcrite[] {
  const out: FicheEcrite[] = JSON.parse(JSON.stringify(fiches)), net = (t: string) => t.trim().replace(/^[«"“„]\s*/, "").replace(/\s*[»"”]$/, "").trim();
  for (const c of corrections) {
    const l = lignes[c.section - 1], f = l && out.find((x) => x.handle === l.handle), avant = net(c.avant), apres = net(c.apres);
    if (!l || !f || !avant) continue;
    const t = l.textes.find((x) => x.texte === avant) ?? l.textes.find((x) => x.texte.includes(avant));
    if (!t) continue;
    const neuf = t.texte === avant ? apres : apres ? t.texte.replace(avant, apres) : t.texte.replace(avant, "").replace(/\s+/g, " ").trim();
    t.texte = neuf;
    if (t.id === null) f.phrase = neuf || null; else f.textes = [...f.textes.filter((x) => x.id !== t.id), { id: t.id, texte: neuf }];
  }
  return out;
}
export const FICHES_SYSTEM = `Tu es le concepteur-rédacteur d'une petite marque. La fiche de son produit vedette est écrite et validée. Tu écris la même fiche pour chacun des AUTRES produits : même mise en page, même voix, mais des textes vrais pour LUI.
- Pour chaque texte numéroté : son équivalent pour ce produit, de la même longueur à peu près. Un texte vrai pour tous les produits (la fabrication, la livraison, une question générale) ne se rend pas : il reste.
- Une partie dont le dossier ne dit rien de vrai pour ce produit va dans retirer (son numéro). N'invente jamais une matière, une mesure, un usage ni une promesse pour la remplir.
- phrase : une ou deux phrases courtes, sous son nom et son prix : ce que c'est et ce que ça change, qui le font ressentir ; vraies d'après sa fiche ; null si elle ne dit rien.
- Le nom et le prix sont écrits tels que le dossier les donne.
Réponds en JSON : fiches (handle, phrase, textes (id, texte), retirer, google (titre de 50 à 60 signes, description de 130 à 155 signes)).`;
export const demandeDesFiches = (o: { dossier: string; vedette: string; parties: readonly { n: number; nom: string; textes: readonly TexteDePartie[] }[]; produits: readonly { handle: string; titre: string; fiche: string }[] }): string => [
  `DOSSIER DU PROJET :\n${o.dossier}`,
  `LA FICHE DE « ${o.vedette} », partie par partie :\n${o.parties.map((p) => `Partie ${p.n} « ${p.nom} »\n${p.textes.map((t) => `  ${t.id} : ${t.texte}`).join("\n")}`).join("\n")}`,
  `LES PRODUITS À ÉCRIRE :\n${o.produits.map((p) => `- handle « ${p.handle} », « ${p.titre} » : ${p.fiche}`).join("\n")}`,
].join("\n\n");
export { cleDeFiche } from "../custom-theme/fiches-du-catalogue";
/** Le texte que le juge des faits a retiré : sa balise s'en va avec lui. */
const RETIRE = "\u2063";
/** La partie réécrite pour un autre produit : mêmes balises, ses mots, sa photo ; un texte vide est retiré avec sa balise, jamais remplacé par un trou (chaîne vide : il n'en reste rien). */
export function partiePourUnAutre(html: string, textes: readonly TexteDePartie[], ecrits: readonly { id: string; texte: string }[], photo: { avant: string; apres: { src: string; width: number; height: number } } | null): string {
  const par = new Map(ecrits.map((x) => [x.id, x.texte.trim()])), esc = (t: string) => insecables(t).replace(/&(?!\w+;)/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let out = html;
  for (const t of [...textes].sort((a, b) => b.debut - a.debut)) { const r = par.get(t.id); if (r !== undefined) out = out.slice(0, t.debut) + (esc(r) || RETIRE) + out.slice(t.fin); }
  // La balise d'un texte retiré s'en va, puis celle qui ne contenait qu'elle, et ainsi de suite ; une partie vidée ne se montre pas.
  const vide = new RegExp(`<([a-z][a-z0-9]*)\\b[^>]*>(?:\\s|${RETIRE})*${RETIRE}(?:\\s|${RETIRE})*</\\1>`, "g");
  for (let avant = ""; avant !== out;) { avant = out; out = out.replace(vide, RETIRE); }
  out = out.split(RETIRE).join("");
  // Sa photo prend la place de l'autre, avec sa propre taille : rien ne saute à l'affichage.
  if (photo) out = out.replace(/<img\b[^>]*>/g, (img) => (img.includes(photo.avant) ? img.replace(photo.avant, photo.apres.src).replace(/\swidth="\d+"/, ` width="${photo.apres.width}"`).replace(/\sheight="\d+"/, ` height="${photo.apres.height}"`) : img));
  return out;
}

// ---------------------------------------------------------------- le site monté

export type PageMontee = { cle: string; nom: string; idee: string; google?: { titre: string; description: string } | null; produit?: string | null; /** La phrase sous le nom et le prix (fiche d'un produit). */ phrase?: string | null; parties: CtSection[]; piece?: { id: string; construction: string | null; apres: number } | null; /** Une page qu'il a demandée en plus : la page du menu sous laquelle elle se range. */ enPlus?: { sous?: string | null } | null };
/** Sous l'ouverture dessinée d'une page, une liste ne redit pas le titre de la page : elle commence tout de suite. */
const LISTES_SANS_TITRE = new Set(["tn-catalogue", "tn-carte", "tn-biens", "tn-recherche-biens"]);
export const sansSonTitre = (html: string): string => html.replace(/^(\s*<section\b[^>]*>)\s*<h[12]\b[^>]*>[\s\S]*?<\/h[12]>(?:\s*<p\b[^>]*>[\s\S]*?<\/p>)?/, "$1");
/** Le vrai site : l'en-tête, le pied, chaque page dessinée avec sa pièce à sa place, puis les pages pratiques. Sans IA. */
export function monterLeSite(o: { pages: readonly PageMontee[]; pretes: readonly PagePrete[]; coque: { entete: Coque; pied: Coque }; tenue: Tenue; feuille: string; dessins: Record<string, { idee: string; dessins: string[] }>; tache: string; /** Studio d'essai seulement. */ imagesDEssai?: Record<string, string>; boutique: boolean; /** Son accueil vouvoie : les pièces du Studio aussi. */ vous?: boolean; produits: MenuProduct[]; metier?: string | null; concept?: string | null; recherche?: boolean }): CustomTheme {
  const piece = (id: string, construction?: string | null, o2: { phrase?: string | null; sousOuverture?: boolean } = {}): CtSection => { const c = constructionsOf(id), k = c.find((x) => x.key === construction)?.key ?? c[0]?.key, html = id === "tn-achat" ? achatVivant(libSection(id)!.html, o2.phrase) : o2.sousOuverture && LISTES_SANS_TITRE.has(id) ? sansSonTitre(libSection(id)!.html) : null; return { uid: newUid(), id, ...(k ? { construction: k } : {}), ...(html ? { html } : {}) }; };
  const pages: CtPage[] = [
    ...o.pages.map((p): CtPage => { const sections = [...p.parties]; if (p.piece) sections.splice(Math.min(p.piece.apres, sections.length), 0, piece(p.piece.id, p.piece.construction, { phrase: p.phrase, sousOuverture: p.piece.apres > 0 })); return { key: p.cle, label: p.nom, sections, journey: p.idee, ...(p.google ? { seo: { title: p.google.titre, description: p.google.description } } : {}), ...(p.produit ? { product: p.produit } : {}) }; }),
    ...o.pretes.map((p): CtPage => ({ key: p.cle, label: p.nom, sections: p.pieces.filter((id) => libSection(id)).map((id) => piece(id)) })),
  ];
  // Ses liens : les pages de CE site, avec leur nom.
  const enPlus = o.pages.filter((p) => p.enPlus).map((p) => ({ cle: p.cle, nom: p.nom, sous: p.enPlus?.sous ?? null }));
  const pied = (): CtSection => { const s = piece(o.coque.pied.piece, o.coque.pied.construction), html = libSection(o.coque.pied.piece)?.html; return html ? { ...s, html: enPlus.reduce(piedAvecLaPage, piedDuSite(html, pages, o.boutique)) } : s; };
  const t: CustomTheme = {
    version: 1, methode: "dessin", dessin: { feuille: rangerFeuille(o.feuille, ".dz").css, pages: o.dessins, tache: o.tache, ...(o.imagesDEssai && Object.keys(o.imagesDEssai).length ? { imagesDEssai: o.imagesDEssai } : {}) }, family: "classique", style: "dessin",
    header: piece(o.coque.entete.piece, o.coque.entete.construction), footer: pied(), search: o.boutique && o.recherche !== false ? piece("tn-recherche", "panneau") : null,
    pages, tenue: o.tenue, rev: 0, at: Date.now(), chosen: false, ...(o.metier ? { metier: o.metier } : {}), ...(o.concept ? { concept: o.concept.slice(0, 400) } : {}),
  };
  // Les pièces du Studio, avec les pages de ce site et la voix de son accueil : le rédacteur part de textes déjà justes.
  for (const s of [t.header, t.footer, t.search, ...t.pages.flatMap((p) => p.sections)]) {
    const html = s && s.id !== PARTIE ? s.html ?? libSection(s.id)?.html : null, juste = html ? avecSesPagesALui(s!.id, o.vous ? auVous(html) : html, pages, o.boutique) : null;
    if (juste && juste !== html) s!.html = juste;
  }
  const { menu } = validMenu(t, enPlus.reduce((l, p) => menuAvecLaPage(l, p).menu, proposeMenu(t, o.produits, o.boutique ? "products" : "services")));
  // La page que porte déjà le bouton de l'en-tête n'est pas redite dans le menu.
  const sans = t.header?.id === ENTETE_SERVICES ? menu.filter((x) => x.to !== pageDeDemande(pages).key) : menu, garde = sans.length >= 2 ? sans : menu;
  return garde.length ? { ...t, menu: garde } : t;
}
/**
 * La photo d'exemple d'une pièce (le lieu, l'atelier) ne part jamais avec le site d'un client : une vraie photo à lui prend sa place,
 * sinon la pièce se passe de photo. Son lieu ne s'invente pas ; la page introuvable, elle, accepte aussi une photo de sa marque.
 */
const PHOTO_DU_LIEU = new Set(["tn-rdv", "tn-reserver-table", "tn-inscription", "tn-disponibilites"]);
export function avecSesPhotos(t: CustomTheme, libres: readonly { cle: string; src: string }[]): CustomTheme {
  const reste = [...libres], s2: CustomTheme = JSON.parse(JSON.stringify(t));
  const prendre = (id: string) => { const i = reste.findIndex((x) => id === "tn-404" || x.cle.startsWith("C")); return i < 0 ? null : reste.splice(i, 1)[0].src; };
  for (const p of s2.pages) for (const s of p.sections) {
    if (s.id !== "tn-404" && !PHOTO_DU_LIEU.has(s.id)) continue;
    const h = s.html ?? libSection(s.id)?.html ?? "", photos = [...new Set([...h.matchAll(/photos\/[\w.-]+/g)].map((m) => m[0]))];
    let out = h;
    for (const ph of photos) { const src = prendre(s.id); out = src ? out.split(ph).join(src) : out.replace(new RegExp(`<(div|figure|span)\\b[^>]*${ph.replace(/\./g, "\\.")}[^>]*></\\1>|<img\\b[^>]*${ph.replace(/\./g, "\\.")}[^>]*>`, "g"), "").replace(new RegExp(`\\sstyle="[^"]*${ph.replace(/\./g, "\\.")}[^"]*"`, "g"), ""); }
    s.html = out;
  }
  return s2;
}
/** Les pièces du Studio posées sur le site, dont les mots restent à dire avec la voix de la marque. */
export const piecesDuStudio = (t: CustomTheme): { s: CtSection; page: string }[] => allSections(t).filter((x) => x.s.id !== PARTIE).map((x) => ({ s: x.s, page: x.page?.key ?? x.place }));
/** Tous les textes d'usage du site, à dire avec la voix de la marque. */
export const motsDuSite = (t: CustomTheme, marque: string, montrer?: Montrer, vedette?: string | null): MotDePiece[] => [
  ...piecesDuStudio(t).flatMap((x) => motsDeLaPiece(x.s, x.page, withBrandName(x.s.html ?? libSection(x.s.id)?.html ?? "", marque), montrer)),
  ...(vedette ? [{ id: phraseDuBloc("product"), piece: `Le bloc d'achat de « ${vedette} »`, page: "product", texte: "Sous son nom et son prix : ce que c'est, et ce que ça change, en une ou deux phrases courtes qui le font ressentir.", consigne: true, debut: -1, fin: -1 }] : []),
];
/** Le site avec les mots de chaque pièce : la voix de la marque, plus aucun texte d'exemple. */
export function avecSesMots(t: CustomTheme, marque: string, rendus: readonly { id: string; texte: string }[], montrer?: Montrer): CustomTheme {
  const s2: CustomTheme = JSON.parse(JSON.stringify(t)), page = new Map(piecesDuStudio(s2).map((x) => [x.s.uid, x.page]));
  const ecrire = (s: CtSection): CtSection => (page.has(s.uid) ? pieceEcrite(s, marque, page.get(s.uid)!, rendus, montrer) : s);
  return { ...s2, header: s2.header ? ecrire(s2.header) : null, footer: s2.footer ? ecrire(s2.footer) : null, search: s2.search ? ecrire(s2.search) : null, pages: s2.pages.map((p) => ({ ...p, sections: p.sections.map(ecrire) })) };
}

/** Les phrases du plan qui servent de voix aux autres textes : les plus longues d'abord écartées, les titres gardés. */
export const voixDuPlan = (sections: readonly SectionDuPlan[]): string[] => sections.flatMap((s) => s.textes).filter((t) => t.length > 12 && t.length < 160).slice(0, 14);
export { textesDe };
