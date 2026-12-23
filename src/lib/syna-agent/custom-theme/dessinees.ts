/**
 * LES PARTIES DESSINÉES (23 décembre 2026 ; le propriétaire : « tous les nouveaux thèmes des clients seront montés grâce aux
 * images et au codage »). Le site d'un client se dessine d'abord, page par page ; validés, ses dessins se codent. Chaque partie
 * codée devient ici une vraie section de son site : même aperçu, mêmes retouches au clic, même départ vers sa boutique que les
 * pièces du Studio. Le modèle de code écrit librement le HTML et le style ; ce fichier garantit le reste, sans IA :
 *  - rien de dangereux ni de caché n'entre (balises, attributs et règles permis, le reste est retiré) ;
 *  - le style d'une partie ne sort jamais de cette partie (classes et règles rangées sous son repère) ;
 *  - ce qui vit (produits, prix, prestations, horaires, téléphone) n'est jamais recopié : la partie porte un repère, rempli à
 *    l'affichage avec les vraies données dans l'aperçu, et lu dans la boutique une fois en ligne.
 */
import { DomUtils, parseDocument } from "htmlparser2";
import postcss, { type ChildNode as RegleCss } from "postcss";
import { destinationProbable } from "./destination-probable";
import { bienPrix, compteEnLignes, dateFr, hoursLine, hoursRows, zoneCities, type TenueSite } from "./tenue-data";
import { PARTIE } from "./tenue-base";
import type { CtSection, CustomTheme } from "./theme";

type Doc = ReturnType<typeof parseDocument>;
type Noeud = Doc["children"][number];
export type Balise = Extract<Noeud, { attribs: Record<string, string> }>;
const LECTURE = { decodeEntities: false, lowerCaseAttributeNames: true } as const;
const estBalise = (n: Noeud | null | undefined): n is Balise => !!n && "attribs" in n;
const lire = (html: string) => parseDocument(html, LECTURE);
const ecrire = (n: Noeud | Noeud[]) => DomUtils.getOuterHTML(n, { decodeEntities: false });
const balises = (n: Doc | Balise): Balise[] => (n.children as Noeud[]).flatMap((x) => (estBalise(x) ? [x, ...balises(x)] : []));
const texteBrut = (n: Noeud) => DomUtils.textContent(n).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const esc = (s: string) => s.replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Des éléments neufs, sans attache : ils se posent où l'on veut. */
const depuis = (html: string): Noeud[] => { const l = [...lire(html).children] as Noeud[]; for (const x of l) { x.parent = null; x.prev = null; x.next = null; } return l; };
const remplacer = (n: Balise, html: string) => { const neufs = depuis(html); if (!neufs.length) return DomUtils.removeElement(n); DomUtils.replaceElement(n, neufs[0]); let avant = neufs[0]; for (const x of neufs.slice(1)) { DomUtils.append(avant, x); avant = x; } };
const vider = (n: Balise, html: string) => { n.children = []; for (const x of depuis(html)) DomUtils.appendChild(n, x); };

// ---------------------------------------------------------------- la partie dans la bibliothèque

/** La partie codée d'après un dessin : son nom, ses mots et son style lui sont propres ; la bibliothèque ne connaît que son genre. */
export { PARTIE } from "./tenue-base";
export const estDessinee = (s: { id: string } | null | undefined): boolean => s?.id === PARTIE;
export const siteDessine = (t: Pick<CustomTheme, "methode"> | null | undefined): boolean => t?.methode === "dessin";
/**
 * Sur un site dessiné, ce qui reste une pièce du Studio : ce qui agit (acheter, réserver, envoyer, chercher) ou vit seulement des données du
 * client (ses avis, ses dates, sa carte). Tout le reste se dessine, une page ou une partie de plus comprise (`dessin/ajout.ts`).
 */
const QUI_FONCTIONNE = /^tn-(?:entete|pied|recherche|annonce|cookies|pays|age|discussion|fenetre-offre|achat|catalogue|panier|compte|suivi|resultats|lots|packs|offre-moment|versions|guide-tailles|rappel-achat|rdv|devis|disponibilites|inscription|reserver-table|agenda|planning|retrait|vitrine|carte|biens?|vendus|realisations|contact|infolettre|journal|article|legal|404|avis|mur-avis)(?:-|$)/;
export const pieceQuiFonctionne = (id: string): boolean => QUI_FONCTIONNE.test(id);

// ---------------------------------------------------------------- le socle commun

/**
 * Ce que toute partie dessinée a déjà avant son propre style : les polices et les couleurs de la marque, des marges à zéro, des
 * champs et des volets propres. Le modèle de code le sait (`SOCLE_DIT`) et n'a pas à le réécrire. En défilant, les textes se posent
 * doucement en entrant dans l'écran, sans script ; jamais d'animation (ni sur les captures du Studio) pour qui
 * n'en veut pas.
 */
export const SOCLE = `.ctw .dz{position:relative;box-sizing:border-box;isolation:isolate;overflow:clip;background:var(--tn-fond);color:var(--tn-encre);font-family:var(--f-ui);font-size:16px;line-height:1.55;font-weight:400;letter-spacing:normal;overflow-wrap:break-word}
.ctw .dz :where(*),.ctw .dz ::before,.ctw .dz ::after{box-sizing:border-box}
.ctw .dz :where(h1,h2,h3,h4,p,figure,ul,ol,li,dl,dt,dd,blockquote,fieldset,legend,table){margin:0;padding:0;border:0}
.ctw .dz :where(h1,h2,h3,h4){font-family:var(--f-title);font-weight:var(--tn-poids,400);line-height:1.08;letter-spacing:-.01em;text-wrap:balance}
.ctw .dz :where(p,li,blockquote,dd,figcaption){text-wrap:pretty}
.ctw .dz :where(ul,ol){list-style:none}
.ctw .dz :where(a){color:inherit;text-decoration:none}
.ctw .dz :where(img){display:block;max-width:100%;height:auto}
.ctw .dz :where(button,input,select,textarea){font:inherit;color:inherit;border-radius:0}
.ctw .dz :where(button){background:none;border:0;cursor:pointer}
.ctw .dz :where(a,button,summary,input,select,textarea):focus-visible{outline:2px solid currentColor;outline-offset:3px}
.ctw .dz :where(summary){cursor:pointer;list-style:none}
.ctw .dz :where(summary)::-webkit-details-marker{display:none}
.ctw .dz :where(input:not([type=checkbox],[type=radio],[type=hidden]),select,textarea){width:100%;min-height:48px;padding:12px 14px;background:transparent;border:1px solid currentColor}
.ctw .dz :where(textarea){min-height:120px;resize:vertical}
.ctw .dz :where(.dz-sans-photo){display:grid;place-items:center;width:100%;height:100%;min-height:180px;padding:16px;text-align:center;background:color-mix(in srgb,currentColor 7%,transparent);font-size:15px}
.ctw .dz .dz-manque{background:#f3c64b;color:#1b1a17;padding:1px 6px;border-radius:5px;font:600 min(1em,16px)/1.4 var(--f-ui);letter-spacing:0;text-transform:none}
.ctw .dz .tn-ok{padding:12px 0;font-weight:600}
@media (prefers-reduced-motion:reduce){.ctw .dz :where(*),.ctw .dz ::before,.ctw .dz ::after{animation:none!important;transition:none!important}}
@keyframes dz-vient{from{opacity:0;translate:0 20px}to{opacity:1;translate:0 0}}
@media (prefers-reduced-motion:no-preference){@supports (animation-timeline:view()){.ctw .dz :where(h2,h3,p,li,figure,details,blockquote,dl,form){animation:dz-vient linear both;animation-timeline:view();animation-range:entry 0% entry 60%}}}`;

/** Le socle dit au modèle de code, en quelques lignes : ce qu'il a déjà, donc ce qu'il ne réécrit pas. */
export const SOCLE_DIT = `Déjà en place, à ne pas réécrire : toutes les marges et tous les retraits à zéro, listes sans puces, liens sans soulignement, photos en bloc à la largeur de leur boîte, champs de 48 px de haut avec un filet, volets sans triangle. Le texte est en 16 px dans la police du texte ; h1 à h4 sont dans la police des titres. Variables à utiliser (jamais une couleur ni une police écrites autrement pour ces rôles) : var(--tn-fond) fond clair de la marque, var(--tn-encre) son texte sombre, var(--tn-accent) sa couleur principale, var(--tn-sur-accent) le texte lisible posé dessus, var(--tn-doux) son fond doux, var(--tn-sourd) un texte discret, var(--f-title) la police des titres, var(--f-ui) la police du texte. Une teinte dérivée s'écrit avec color-mix() à partir de ces variables.`;

// ---------------------------------------------------------------- ce qui vit : les repères remplis par le Studio

/** Les listes vivantes qu'une partie peut montrer, et ce que chaque ligne sait dire (`data-champ`). */
export const LISTES = {
  produits: { dit: "les vrais produits du catalogue", champs: ["photo", "nom", "prix", "texte", "famille"] },
  familles: { dit: "les familles de produits (au moins deux)", champs: ["photo", "nom"] },
  prestations: { dit: "les vraies prestations et leurs prix", champs: ["nom", "texte", "duree", "prix"] },
  plats: { dit: "les plats de la vraie carte", champs: ["photo", "nom", "texte", "prix", "famille"] },
  biens: { dit: "les vrais biens à vendre ou à louer", champs: ["photo", "nom", "prix", "ville", "surface", "famille"] },
  realisations: { dit: "ses vraies réalisations en photos", champs: ["photo", "nom", "texte", "ville", "date", "famille"] },
  avis: { dit: "les vrais avis reçus (rien sans avis)", champs: ["texte", "nom", "date"] },
  horaires: { dit: "les horaires, une ligne par jour", champs: ["nom", "texte"] },
  villes: { dit: "les villes où il se déplace", champs: ["nom"] },
  reseaux: { dit: "ses réseaux", champs: ["nom", "texte"] },
} as const;
export type Liste = keyof typeof LISTES;
/** Les informations de l'entreprise qu'un texte peut porter (`data-info`). */
export const INFOS = { marque: "nom de la marque", telephone: "téléphone", email: "adresse e-mail", adresse: "adresse", horaires: "horaires", zone: "zone d'intervention", livraison: "livraison", retours: "retours" } as const;
export type Info = keyof typeof INFOS;

/** Les listes sans lesquelles une partie n'a plus rien à dire : vides, la partie entière ne se montre pas. */
const COEUR = new Set<string>(["familles", "plats", "biens", "realisations", "avis"]);
type Fiche = { champs: Partial<Record<string, string | null>>; /** Une page du site. */ go?: string | null; /** Une adresse. */ href?: string | null; /** Hors du site : s'ouvre à côté. */ ailleurs?: boolean; epuise?: boolean };
/** Ce que le Studio sait du client pour remplir les repères (le même relevé que pour ses autres pièces). */
export type DonneesVivantes = { site: TenueSite; marque: string; pages: readonly string[]; /** La page affichée : la fiche d'un produit montre les autres. */ page?: string | null };

const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’ʼ‘]/g, "'").replace(/\s+/g, " ").toLowerCase().trim();
const lignesDe = (quoi: Liste, d: DonneesVivantes, famille?: string | null): Fiche[] => {
  const s = d.site, dans = (f: string | null | undefined) => !famille || (!!f && plat(f) === plat(famille));
  if (quoi === "produits") {
    const tous = (s.products ?? []).filter((p) => !famille || (p.families ?? []).some((f) => dans(f))), autres = d.page && /^product/.test(d.page) ? tous.filter((p) => (p.go ?? "product") !== d.page) : tous;
    return (autres.length ? autres : tous).map((p) => ({ go: p.go ?? "product", epuise: p.soldOut, champs: { photo: p.image, nom: p.title, prix: p.soldOut ? "Épuisé" : p.price ?? "[À compléter : prix]", famille: p.families?.[0] ?? null, texte: p.text ?? null } }));
  }
  if (quoi === "familles") return (s.families ?? []).map((f) => ({ go: f.to, champs: { photo: f.image, nom: f.name } }));
  if (quoi === "prestations") return (s.prestations ?? []).map((p) => ({ champs: { nom: p.name, texte: p.description ?? null, duree: p.duration, prix: p.price || (p.surDevis ? "Sur devis" : null) } }));
  if (quoi === "plats") return (s.carte ?? []).flatMap((r) => (dans(r.title) ? r.items.map((x) => ({ champs: { photo: x.photo ?? null, nom: x.name, texte: x.description || null, prix: x.price, famille: r.title } })) : []));
  if (quoi === "biens") return (s.biens ?? []).map((b) => ({ go: d.pages.includes("bien") ? "bien" : d.pages.includes("biens") ? "biens" : null, champs: { photo: b.photos?.[0] ?? null, nom: b.title, prix: bienPrix(b), ville: b.city ?? null, surface: b.surface != null ? `${b.surface} m²` : null, famille: b.transaction === "location" ? "À louer" : "À vendre" } }));
  if (quoi === "realisations") return (s.realisations ?? []).filter((x) => dans(x.type)).map((x) => ({ go: d.pages.includes("realisations") ? "realisations" : null, champs: { photo: x.photo, nom: x.title, texte: x.text || null, ville: x.place || null, date: x.period || null, famille: x.type || null } }));
  if (quoi === "avis") return (s.vitrine?.avis?.liste ?? []).map((a) => ({ champs: { texte: a.text, nom: a.name, date: a.date ? dateFr(a.date) : null } }));
  if (quoi === "horaires") return s.hours ? hoursRows(s.hours).map((h) => ({ champs: { nom: h.day, texte: h.text } })) : [];
  if (quoi === "villes") return s.area ? zoneCities(s.area).map((v) => ({ champs: { nom: v } })) : [];
  return (s.reseaux ?? []).map((r) => ({ href: r.url, ailleurs: true, champs: { nom: r.nom, texte: r.compte } }));
};
const infoDe = (quoi: Info, d: DonneesVivantes): string | null => ({ marque: d.marque, telephone: d.site.phone, email: d.site.email, adresse: d.site.address, horaires: d.site.hours ? hoursLine(d.site.hours) : null, zone: d.site.area, livraison: d.site.shipping, retours: d.site.returns }[quoi]?.trim() || null);

/** Chaque liste telle qu'elle s'affichera, une ligne par élément : dite au concepteur et au dessinateur. Une carte de produit ou de bien dit son nom et son prix ; une prestation, un plat ou un avis, aussi sa phrase. */
export const lignesVivantes = (d: DonneesVivantes): Partial<Record<Liste, string[]>> => Object.fromEntries((Object.keys(LISTES) as Liste[]).map((k) => [k, lignesDe(k, d).map((f) => (["nom", ...(k === "produits" || k === "biens" ? [] : ["texte" as const]), "duree", "prix"] as const).map((c) => f.champs[c]?.replace(/\s+/g, " ").trim()).filter((x): x is string => !!x).map((x) => (x.length > 70 ? `${x.slice(0, 69)}…` : x)).join(", ")).filter(Boolean)] as const).filter(([, l]) => l.length));
/** Les coordonnées que le client a vraiment données : le modèle de code ne pose que celles-là. */
export const infosConnues = (d: DonneesVivantes): Info[] => (Object.keys(INFOS) as Info[]).filter((k) => infoDe(k, d));
/** Tout ce que le Studio écrit lui-même sur le site (noms, prix, coordonnées) : jamais attendu ni refusé dans le code d'une partie. */
export const valeursVivantes = (d: DonneesVivantes): string[] => [...new Set([...(Object.keys(LISTES) as Liste[]).flatMap((k) => lignesDe(k, d).flatMap((f) => Object.entries(f.champs).filter(([c]) => c !== "photo").map(([, v]) => v ?? ""))), ...(Object.keys(INFOS) as Info[]).map((k) => infoDe(k, d) ?? "")])].filter((x) => x.trim().length > 1);

/** « Ta photo ici » : le cadre qui tient la place d'un produit sans photo, jamais une image inventée. */
const SANS_PHOTO = `<span class="dz-sans-photo">Ta photo ici</span>`;
const lienVers = (n: Balise, f: Pick<Fiche, "go" | "href" | "ailleurs">) => {
  for (const k of ["href", "onclick", "data-go", "target", "rel"]) delete n.attribs[k];
  if (f.href) Object.assign(n.attribs, { href: esc(f.href), ...(f.ailleurs ? { target: "_blank", rel: "noopener" } : {}) }); else if (f.go) Object.assign(n.attribs, { href: "#", onclick: "return false", "data-go": esc(f.go) });
};
/** Pose les valeurs d'une ligne dans sa carte. Une valeur absente emporte sa balise : jamais un libellé seul ni un trou. */
function poserLesChamps(carte: Balise, f: Fiche) {
  const tous = [carte, ...balises(carte)], lien = tous.find((n) => n.attribs["data-champ"] === "lien") ?? (carte.name === "a" ? carte : tous.find((n) => n.name === "a"));
  if (lien) { if (f.go || f.href) lienVers(lien, f); else if (lien === carte) { carte.name = "div"; for (const k of ["href", "onclick", "data-go"]) delete carte.attribs[k]; } }
  if (f.epuise) carte.attribs.class = `${carte.attribs.class ?? ""} dz-epuise`.trim();
  for (const n of tous) {
    const champ = n.attribs["data-champ"];
    if (!champ || champ === "lien") continue;
    const v = f.champs[champ];
    if (champ === "photo") {
      if (n.name !== "img") { if (v) n.attribs.style = `background-image:url(${esc(v)})`; continue; }
      if (v) Object.assign(n.attribs, { src: esc(v), alt: esc(f.champs.nom ?? ""), loading: "lazy", decoding: "async" });
      else if ("photo" in f.champs) remplacer(n, SANS_PHOTO);
    } else if (v) vider(n, champ === "texte" && /[@/_.]/.test(v) && !/\s/.test(v) ? compteEnLignes(v) : champ === "prix" ? esc(v).replace(/(\d)\s+(?=€|%)/g, "$1\u00a0") : esc(v));
    else if (n !== carte) DomUtils.removeElement(n);
  }
}
const cloner = (n: Balise): Balise => depuis(ecrire(n)).find(estBalise)!;
const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "x";

/** Le produit lu par la boutique, dans la variable `v` : mêmes champs que dans l'aperçu. */
const produitEnBoutique = (v: string): Fiche => ({ href: `{{ ${v}.url }}`, champs: { photo: `{{ ${v}.featured_image | image_url: width: 900 }}`, nom: `{{ ${v}.title }}`, prix: `{% if ${v}.available %}{{ ${v}.price | money }}{% else %}Épuisé{% endif %}`, texte: `{{ ${v}.description | strip_html | truncate: 120 }}`, famille: `{{ ${v}.type }}` } });
function carteEnBoutique(modele: Balise, v: string): string {
  const c = cloner(modele), f = produitEnBoutique(v);
  for (const n of [c, ...balises(c)]) if (n.attribs["data-champ"] === "photo" && n.name === "img") { n.attribs["data-dz-photo"] = "1"; }
  poserLesChamps(c, f);
  // Un produit sans photo garde sa carte : la photo seule attend.
  return ecrire(c).replace(/<img\b[^>]*data-dz-photo="1"[^>]*>/g, (img) => `{%- if ${v}.featured_image -%}${img.replace(' data-dz-photo="1"', "").replace(/&quot;/g, "'")}{%- endif -%}`);
}
/** Une liste de produits ou de familles, lue par la boutique à chaque affichage : un produit ajouté y vient tout seul. */
function listeEnBoutique(quoi: "produits" | "familles", modele: Balise, max: number, famille: string | null, d: DonneesVivantes): string {
  if (quoi === "familles") return (d.site.families ?? []).slice(0, max).map((x) => { const c = `collections['${slug(x.name)}']`, k = cloner(modele); poserLesChamps(k, { go: x.to, champs: { nom: x.name, photo: "@@photo@@" } }); return ecrire(k).replace(/<img\b[^>]*@@photo@@[^>]*>/, (img) => `{%- assign famille = ${c} -%}{%- if famille.featured_image -%}${img.replace("@@photo@@", "{{ famille.featured_image | image_url: width: 900 }}")}{%- elsif famille.products.first.featured_image -%}${img.replace("@@photo@@", "{{ famille.products.first.featured_image | image_url: width: 900 }}")}{%- endif -%}`); }).join("");
  const src = famille ? `collections['${slug(famille)}'].products` : "collections.all.products", fiche = !!d.page && /^product/.test(d.page), carte = carteEnBoutique(modele, "product");
  // Sur la fiche d'un produit, la liste montre les autres : le produit affiché est mis de côté avant la boucle.
  return fiche ? `{%- assign dz_ici = product.handle -%}{%- for product in ${src} limit: ${max + 1} -%}{%- unless product.handle == dz_ici -%}${carte}{%- endunless -%}{%- endfor -%}` : `{%- for product in ${src} limit: ${max} -%}${carte}{%- endfor -%}`;
}

/**
 * Remplit une partie dessinée : listes, champs d'un produit nommé, informations de l'entreprise. `boutique` : les produits et leurs
 * prix sont lus par la boutique ; le reste (prestations, horaires, téléphone) est écrit avec les vraies données du client. Null :
 * la partie ne vit que d'une liste vide (aucun avis, aucun article) et ne se montre pas.
 */
export function remplirPartie(html: string, d: DonneesVivantes, o: { boutique?: boolean } = {}): string | null {
  const doc = lire(html), racine = (doc.children as Noeud[]).find(estBalise);
  if (!racine) return html;
  for (const l of balises(doc).filter((n) => n.attribs["data-liste"])) {
    const quoi = l.attribs["data-liste"] as Liste, modele = balises(l).find((n) => "data-modele" in n.attribs), max = Math.min(48, Math.max(1, Number(l.attribs["data-max"]) || 12)), famille = l.attribs["data-famille"]?.trim() || null;
    if (!modele || !(quoi in LISTES)) { DomUtils.removeElement(l); continue; }
    delete modele.attribs["data-modele"];
    const vues = lignesDe(quoi, d, famille).slice(0, max);
    // Une partie qui ne vit que de cette liste ne se montre pas vide ; ailleurs, la liste seule s'en va.
    if (!vues.length || (quoi === "familles" && vues.length < 2)) { if (racine.attribs["data-vit-de"] === quoi) return null; DomUtils.removeElement(l); continue; }
    const rendu = o.boutique && (quoi === "produits" || quoi === "familles") ? listeEnBoutique(quoi, modele, max, famille, d) : vues.map((f) => { const c = cloner(modele); poserLesChamps(c, f); return ecrire(c); }).join("");
    remplacer(modele, rendu);
    // Dans l'aperçu, la liste garde un repère : le contrôle vérifie qu'elle remplit sa ligne.
    if (!o.boutique) l.attribs["data-dz-liste"] = quoi;
  }
  for (const n of balises(doc).filter((x) => x.attribs["data-produit"])) {
    const nom = plat(n.attribs["data-produit"]), p = (d.site.products ?? []).find((x) => plat(x.title) === nom);
    if (!p) { DomUtils.removeElement(n); continue; }
    const handle = /^p:(.+)$/.exec(p.go ?? "")?.[1] ?? slug(p.title);
    if (!o.boutique) { poserLesChamps(n, { go: p.go ?? "product", epuise: p.soldOut, champs: { photo: p.image, nom: p.title, prix: p.soldOut ? "Épuisé" : p.price ?? "[À compléter : prix]" } }); continue; }
    const rendu = carteEnBoutique(n, "vedette");
    remplacer(n, `{%- assign vedette = all_products['${handle}'] -%}${rendu}`);
  }
  for (const n of balises(doc).filter((x) => x.attribs["data-info"])) {
    const quoi = n.attribs["data-info"] as Info, v = quoi in INFOS ? infoDe(quoi, d) : null;
    if (!v && quoi === "adresse" && d.site.addressDiscreet) { DomUtils.removeElement(n); continue; }
    if (n.name === "a" && v && (quoi === "telephone" || quoi === "email")) { for (const k of ["onclick", "data-go"]) delete n.attribs[k]; n.attribs.href = quoi === "telephone" ? `tel:${v.replace(/[^\d+]/g, "")}` : `mailto:${esc(v)}`; }
    // Un bouton « Appelez-moi » garde ses mots : seul le numéro qu'il compose vient de la fiche.
    if (n.name === "a" && "data-garder" in n.attribs && v) continue;
    vider(n, v ? esc(v).replace(/\r?\n/g, "<br>") : `[À compléter : ${INFOS[quoi] ?? "information"}]`);
  }
  for (const n of balises(doc)) for (const k of ["data-liste", "data-max", "data-famille", "data-champ", "data-modele", "data-garder", "data-vit-de"]) delete n.attribs[k];
  return ecrire(doc.children as Noeud[]);
}
/** Ce qui manque au dossier, écrit en jaune dans l'aperçu. */
export const marquerLesManques = (html: string): string => html.replace(/\[À compléter(?:\s*:\s*([^\]<]{1,80}))?\]/g, (_m, quoi: string | undefined) => `<mark class="dz-manque">À compléter${quoi ? ` : ${quoi.trim()}` : ""}</mark>`);
/** Une partie qui montre des produits ou leurs prix se remplit toute seule : l'écran le dit au lieu de proposer d'écrire dessus. */
export const venuDesDonnees = (n: { attribs?: Record<string, string>; parent?: unknown } | null): boolean => { for (let x = n as { attribs?: Record<string, string>; parent?: unknown } | null; x; x = (x.parent ?? null) as typeof x) if (x.attribs && ["data-liste", "data-champ", "data-info", "data-produit"].some((k) => k in x!.attribs!)) return true; return false; };

// ---------------------------------------------------------------- le HTML rendu par le modèle, rangé

const PERMISES = new Set("section div header footer main aside nav article h1 h2 h3 h4 p span a button ul ol li dl dt dd figure figcaption img blockquote cite q strong b em i small sup sub br hr table caption thead tbody tr th td details summary form fieldset legend label input select option textarea time address mark u s wbr".split(" "));
const ATTRIBUTS = /^(?:class|alt|type|name|placeholder|required|autocomplete|rows|value|min|max|step|open|colspan|rowspan|scope|datetime|checked|selected|multiple|inputmode|role|lang|aria-[a-z]+|data-(?:go|photo|liste|modele|champ|info|garder|produit|max|famille|formulaire))$/;
export const classeRangee = (c: string): string => (c === "dz" || c.startsWith("dz-") ? c : `dz-${c}`);
const classes = (v: string | undefined) => [...new Set((v ?? "").split(/\s+/).filter((c) => /^-?[_a-z][\w-]*$/i.test(c)).map(classeRangee))].join(" ");
/** L'attribut de la photo n° k du plan, écrit « P3 », « p3 » ou « 3 ». */
const numeroDePhoto = (v: string) => /(\d{1,2})/.exec(v)?.[1] ?? "";

export type PartieRangee = { html: string; defauts: string[] };
/**
 * Range le HTML d'une partie : une seule racine « section », les seules balises et attributs permis, des classes à elle, chaque lien
 * vers une vraie page, chaque photo dans sa vraie adresse. Les défauts qu'une reprise peut corriger sont rendus en clair ; ce qui
 * est dangereux ou mort est simplement retiré.
 */
export function rangerPartie(html: string, o: { pages: readonly string[]; photos: Readonly<Record<string, { src: string; width?: number | null; height?: number | null }>>; premiere: boolean; h1: boolean; nom: string }): PartieRangee {
  const defauts: string[] = [], doc = lire(html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|svg|iframe|object|template|noscript)\b[\s\S]*?<\/\1\s*>/gi, ""));
  const tetes = (doc.children as Noeud[]).filter(estBalise);
  let racine = tetes.length === 1 && ["section", "div", "header", "article", "aside", "footer"].includes(tetes[0].name) ? tetes[0] : null;
  if (!racine) { racine = depuis(`<section></section>`)[0] as Balise; for (const x of [...doc.children] as Noeud[]) DomUtils.appendChild(racine, x); doc.children = []; DomUtils.appendChild(doc, racine); }
  racine.name = "section";
  let h1 = o.h1 ? 0 : 1;
  for (const n of [racine, ...balises(racine)]) {
    if (!PERMISES.has(n.name)) { if (n.children.length) { for (const x of [...n.children] as Noeud[]) DomUtils.prepend(n, x); } DomUtils.removeElement(n); continue; }
    if (n.name === "h1" && h1++) n.name = "h2";
    for (const [k, v] of Object.entries(n.attribs)) {
      if (k === "href") { delete n.attribs.href; if (/^(?:tel|mailto):/i.test(v)) { n.attribs["data-info"] ??= /^tel/i.test(v) ? "telephone" : "email"; if (!/\d\D?\d.*\d|@/.test(texteBrut(n))) n.attribs["data-garder"] ??= ""; } }
      else if (k === "style") { const v2 = v.split(";").filter((x) => /^\s*--[\w-]+\s*:\s*[\w\s.,%#()+/*-]{1,80}$/.test(x) && !/url|expression/i.test(x)).join(";"); if (v2) n.attribs.style = v2; else delete n.attribs.style; }
      else if (!ATTRIBUTS.test(k)) delete n.attribs[k];
    }
    if ("class" in n.attribs) { const c = classes(n.attribs.class); if (c) n.attribs.class = c; else delete n.attribs.class; }
  }
  racine.attribs.class = ["dz", ...classes(racine.attribs.class).split(" ").filter((c) => c && c !== "dz")].join(" ");
  // Les photos : seulement celles faites pour cette page, chacune à sa vraie adresse et avec sa taille (rien ne saute au chargement).
  for (const n of balises(racine).filter((x) => x.name === "img" && x.attribs["data-champ"] !== "photo")) {
    const k = numeroDePhoto(n.attribs["data-photo"] ?? ""), ph = o.photos[k];
    delete n.attribs["data-photo"];
    if (!ph) { defauts.push(`une photo demandée n'existe pas (${k ? `P${k}` : "sans numéro"}) : utilise seulement celles de la liste`); DomUtils.removeElement(n); continue; }
    if (!n.attribs.alt?.trim()) n.attribs.alt = esc(o.nom);
    Object.assign(n.attribs, { src: ph.src, ...(ph.width && ph.height ? { width: String(ph.width), height: String(ph.height) } : {}), ...(o.premiere ? { fetchpriority: "high" } : { loading: "lazy" }), decoding: "async" });
  }
  // Un bouton hors d'un formulaire est un lien ; un lien mène à une vraie page, ou n'en est pas un.
  const dansUnFormulaire = (n: Balise) => { for (let x = n.parent as Noeud | null; x; x = x.parent as Noeud | null) if (estBalise(x) && x.name === "form") return true; return false; };
  for (const n of balises(racine).filter((x) => x.name === "a" || x.name === "button")) {
    if (n.name === "button") { if (dansUnFormulaire(n)) { n.attribs.type = "submit"; continue; } n.name = "a"; delete n.attribs.type; }
    if (n.attribs["data-info"] || n.attribs["data-champ"] === "lien" || "data-modele" in n.attribs || n.attribs["data-produit"]) continue;
    const dansUneCarte = (() => { for (let x = n.parent as Noeud | null; x; x = x.parent as Noeud | null) if (estBalise(x) && ("data-modele" in x.attribs || x.attribs["data-produit"])) return true; return false; })();
    const dit = texteBrut(n), veut = (n.attribs["data-go"] ?? "").trim(), cle = veut.split(":")[0];
    const vers = o.pages.includes(cle) || cle === "p" ? veut : dansUneCarte ? null : destinationProbable(dit, [...o.pages]) ?? null;
    if (veut && !o.pages.includes(cle) && cle !== "p") defauts.push(`« ${dit.slice(0, 40)} » mène à « ${veut} », qui n'existe pas : prends une des destinations données`);
    if (!vers) { if (dansUneCarte) continue; n.name = "span"; delete n.attribs["data-go"]; continue; }
    if (!dit && !balises(n).some((x) => x.name === "img" || x.attribs["data-champ"])) { DomUtils.removeElement(n); defauts.push("un lien n'a ni texte ni photo"); continue; }
    Object.assign(n.attribs, { href: "#", onclick: "return false", "data-go": esc(vers) });
  }
  for (const f of balises(racine).filter((x) => x.name === "form")) {
    for (const n of balises(f)) if (["input", "select", "textarea"].includes(n.name) && !["hidden", "submit"].includes(n.attribs.type ?? "")) { let l = n.parent as Noeud | null; while (l && !(estBalise(l) && l.name === "label")) l = l.parent as Noeud | null; if (!l && !n.attribs["aria-label"] && !n.attribs.placeholder) defauts.push("un champ de formulaire n'a pas d'étiquette"); }
    if (!balises(f).some((x) => x.name === "button")) DomUtils.appendChild(f, depuis(`<button type="submit" class="dz-bouton">Envoyer</button>`)[0]);
    f.attribs = { class: f.attribs.class ?? "dz-formulaire", "data-formulaire": f.attribs["data-formulaire"] ?? "contact", onsubmit: "return false" };
  }
  // Les repères vivants : une liste a un seul modèle de carte, et chaque champ existe pour elle.
  for (const l of balises(racine).filter((x) => x.attribs["data-liste"])) {
    const quoi = l.attribs["data-liste"] as Liste;
    if (!(quoi in LISTES)) { defauts.push(`la liste « ${quoi} » n'existe pas (possibles : ${Object.keys(LISTES).join(", ")})`); DomUtils.removeElement(l); continue; }
    const cartes = balises(l).filter((x) => "data-modele" in x.attribs), directe = (l.children as Noeud[]).filter(estBalise);
    if (!cartes.length) { if (directe.length) directe[0].attribs["data-modele"] = ""; else { defauts.push(`la liste « ${quoi} » n'a pas de carte modèle (data-modele)`); DomUtils.removeElement(l); continue; } }
    for (const x of cartes.slice(1)) DomUtils.removeElement(x);
    for (const x of directe.slice(1)) if (!("data-modele" in x.attribs) && !cartes.length) DomUtils.removeElement(x);
    for (const n of balises(l)) { const c = n.attribs["data-champ"]; if (c && c !== "lien" && !(LISTES[quoi].champs as readonly string[]).includes(c)) { defauts.push(`« ${c} » n'existe pas pour la liste « ${quoi} » (possibles : ${LISTES[quoi].champs.join(", ")})`); DomUtils.removeElement(n); } }
    if (COEUR.has(quoi)) racine.attribs["data-vit-de"] ??= quoi;
  }
  if (o.h1 && h1 === 0) { const t = balises(racine).find((x) => /^h[2-4]$/.test(x.name)); if (t) t.name = "h1"; }
  if (!texteBrut(racine) && !balises(racine).some((x) => x.name === "img" || x.attribs["data-liste"])) defauts.push("la partie est vide");
  return { html: ecrire(racine).replace(/>\s*\n\s*</g, "><").trim(), defauts: [...new Set(defauts)] };
}

// ---------------------------------------------------------------- le style, rangé sous son repère

/** Un sélecteur rangé sous sa racine : dedans, et sur la racine elle-même quand il la désigne. */
function rangerSelecteur(sel: string, racine: string): string[] {
  const s = sel.trim().replace(/\.(-?[_a-zA-Z][\w-]*)/g, (_m, c: string) => `.${classeRangee(c)}`);
  const seul = /^(?::root|:scope|html|body|&)(?![\w-])/.exec(s);
  if (seul) { const reste = s.slice(seul[0].length).replace(/^\s*(?:html|body)(?![\w-])/, ""); return [`.ctw ${racine}${reste}`]; }
  const tete = /^([a-z][a-z0-9]*|\*)/i.exec(s)?.[0] ?? "", dehors = tete === "*" ? [] : [`.ctw ${tete}${racine}${s.slice(tete.length)}`];
  return [`.ctw ${racine} ${s}`, ...(tete && tete !== "section" ? [] : dehors)];
}
/** Des règles écrites l'une dans l'autre sont remises à plat : elles se rangent ensuite une par une. */
function deplier(n: postcss.Container) {
  for (const x of [...(n.nodes ?? [])]) {
    if (x.type === "atrule") { if (x.nodes) deplier(x); continue; }
    if (x.type !== "rule") continue;
    let apres: RegleCss = x;
    const poser = (y: RegleCss) => { y.remove(); apres.after(y); apres = y; };
    for (const y of [...x.nodes]) {
      if (y.type === "rule") { y.selectors = x.selectors.flatMap((p) => y.selectors.map((s) => (s.includes("&") ? s.replace(/&/g, p) : `${p} ${s}`))); poser(y); }
      else if (y.type === "atrule" && y.nodes) { const seule = postcss.rule({ selector: x.selector }); seule.append(y.nodes); y.append(seule); poser(y); deplier(y); }
    }
    let y: RegleCss | undefined = apres;
    while (y && y !== x) { if (y.type === "rule" && y.nodes.some((z) => z.type !== "decl")) { deplier(n); return; } y = y.prev(); }
  }
}
const REGLES_PERMISES = new Set(["media", "supports", "container", "keyframes", "layer"]);
/** Une police écrite autrement que par les variables de la marque reprend celle de la marque : jamais une police étrangère. */
const policeDeLaMarque = (v: string) => (/var\(--f-|inherit|unset|initial/.test(v) ? v : /serif|title|titre|display/i.test(v) && !/sans-serif/i.test(v) ? "var(--f-title)" : "var(--f-ui)");

/**
 * Range une feuille écrite par le modèle : ses règles ne valent que sous `racine` (« .dz » pour le style commun du site, le repère
 * d'une partie pour le sien), sans adresse extérieure, sans élément collé à l'écran, sans texte caché dans le style.
 */
export function rangerFeuille(css: string, racine: string): { css: string; retires: string[] } {
  const retires: string[] = [];
  let feuille: postcss.Root | null = null;
  // Une accolade oubliée à la fin se referme ; une feuille illisible est refusée, avec sa ligne.
  for (let source = css.replace(/<\/?style[^>]*>/gi, ""), n = 0; !feuille; n++, source += "}") try { feuille = postcss.parse(source); } catch (e) { if (!/Unclosed block/.test((e as Error).message) || n > 3) throw new Error(`le style ne se lit pas (${(e as Error).message.replace(/^<css input>:?/, "ligne ").slice(0, 160)})`); }
  feuille.walkComments((c) => { c.remove(); });
  deplier(feuille);
  const anims = new Map<string, string>(), suffixe = racine === ".dz" ? "" : `-${racine.replace(/[^\w]/g, "").slice(-9)}`;
  feuille.walkAtRules((r) => { const nom = r.name.toLowerCase().replace(/^-\w+-/, ""); if (!REGLES_PERMISES.has(nom)) { retires.push(`@${r.name}`); r.remove(); return; } if (nom === "keyframes") { const n = r.params.trim(); anims.set(n, `${classeRangee(n)}${suffixe}`); r.params = anims.get(n)!; } });
  feuille.walkRules((r) => {
    const parent = r.parent as RegleCss | undefined;
    if (parent && parent.type === "atrule" && /keyframes$/i.test(parent.name)) return;
    r.selectors = [...new Set(r.selectors.flatMap((s) => rangerSelecteur(s, racine)))];
  });
  feuille.walkDecls((d) => {
    const p = d.prop.toLowerCase(), v = d.value;
    if (/url\(|expression\(|javascript:|@import/i.test(v) || /^(?:behavior|-moz-binding)$/.test(p)) { retires.push(`${p}: ${v.slice(0, 40)}`); d.remove(); return; }
    if (p === "position" && /fixed/i.test(v)) { retires.push("position: fixed"); d.value = "absolute"; return; }
    if (p === "z-index" && Number(v) > 20) d.value = "20";
    if (p === "font-family") d.value = policeDeLaMarque(v);
    else if (p === "font") d.value = /var\(--f-|inherit/.test(v) ? v : v.replace(/^(.*?(?:\d*\.?\d+(?:px|r?em|%|[sld]?v[wh]|ch|pt)|(?:clamp|min|max|calc)\([^()]*(?:\([^()]*\)[^()]*)*\))(?:\s*\/\s*[\w.%]+)?)\s+[\s\S]+$/, (_m, a: string) => `${a} ${policeDeLaMarque(v)}`);
    // Un mot écrit dans le style ne se lit, ne se traduit et ne se corrige pas : seul un signe y reste.
    if (p === "content" && /["'][^"']{4,}["']/.test(v)) { retires.push(`texte dans le style : ${v.slice(0, 40)}`); d.remove(); return; }
    if (/^animation(?:-name)?$/.test(p) && anims.size) d.value = v.replace(/[-\w]+/g, (m) => anims.get(m) ?? m);
  });
  feuille.walkRules((r) => { if (!r.nodes.length) r.remove(); });
  feuille.walkAtRules((r) => { if (r.nodes && !r.nodes.length) r.remove(); });
  return { css: feuille.toString().replace(/\s*\n\s*/g, "").replace(/\s{2,}/g, " ").trim(), retires: [...new Set(retires)] };
}
/** Le repère d'une partie dans sa feuille : plus fort que le style commun du site, dans l'aperçu comme en boutique. */
export const repereDe = (uid: string) => `.dz[data-ct="${uid}"]`;

// ---------------------------------------------------------------- ce que le plan promettait est-il là ?

/** Les textes d'une partie, tels qu'on les lit (les repères vivants en moins). */
export const textesDe = (html: string): string => plat(texteBrut(lire(html.replace(/<br\s*\/?>/gi, " ")) as unknown as Noeud).replace(/ /g, " "));
/**
 * Les textes du plan absents de la partie codée : chacun est attendu mot pour mot. Ce que le Studio remplit lui-même (nom ou prix
 * d'un produit, d'une prestation, téléphone) n'est pas attendu dans le code.
 */
export function textesAbsents(html: string, attendus: readonly string[], vivants: readonly string[]): string[] {
  const la = textesDe(html).replace(/[^\p{L}\p{N}]+/gu, " "), v = vivants.map(plat).filter((x) => x.length > 1);
  return attendus.filter((t) => { const x = plat(t), net = x.replace(/[^\p{L}\p{N}]+/gu, " ").trim(); return net.length > 1 && !la.includes(net) && !/^\[a completer/.test(x) && x !== "ta photo ici" && !v.some((y) => y === x || y.includes(x) || (x.includes(y) && x.length < y.length + 14)); });
}

/** Une partie prête à entrer dans le site. */
export const partieDuSite = (uid: string, nom: string, html: string, css: string, intent?: string): CtSection => ({ uid, id: PARTIE, nom, html, clientTexts: true, ...(css ? { css } : {}), ...(intent ? { intent } : {}) });

// ---------------------------------------------------------------- un seul espace entre deux parties de même couleur

/** Ce qui fait l'allure d'une partie : ses classes et son style, sans son repère (la même partie, sur la fiche d'un autre produit, en a un autre). */
const allureDe = (s: Pick<CtSection, "uid" | "css" | "html">): string => { let h = 5381; for (const c of `${/^\s*<section\b[^>]*\bclass="([^"]*)"/.exec(s.html ?? "")?.[1] ?? ""}|${(s.css ?? "").split(s.uid).join("")}`) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
/** La partie, avec ce que le Studio a mesuré d'elle sur la page affichée (rien d'uni : aucune règle). */
export const avecSonAir = (s: CtSection, m: { fond: string | null; fin: boolean } | null): CtSection => { const { air: _avant, ...reste } = s; return m?.fond && /^[0-9a-f]{6}$/.test(m.fond) ? { ...reste, air: { fond: m.fond, fin: m.fin, de: allureDe(s) } } : reste; };
/**
 * AUCUN TROU ENTRE DEUX PARTIES (23 décembre 2026). Chaque partie porte son espace en haut et en bas : deux voisines de même couleur en
 * montraient donc le double, un grand vide au milieu de la page. La seconde ne remet pas le sien quand la première vient de finir par le
 * sien. La règle est portée par la page, pas par la partie : elle suit les parties où que le client les déplace. Une partie réécrite ou
 * recolorée depuis sa mesure n'y est plus soumise.
 */
export const airDe = (s: CtSection): string => (s.air && !s.layout?.bg && s.air.de === allureDe(s) ? ` data-dz-f="${s.air.fond}"${s.air.fin ? " data-dz-fin" : ""}` : "");
export function unSeulEspace(l: readonly CtSection[], boutique = false): string {
  return [...new Set(l.filter((s) => airDe(s)).map((s) => s.air!.fond))].map((f) => { const avant = `.dz[data-dz-f="${f}"][data-dz-fin]`, elle = `.dz[data-dz-f="${f}"]`; return `${boutique ? `.shopify-section:has(>.ctw>${avant})+.shopify-section>.ctw>${elle}` : `.ctw ${avant}+${elle}`}{padding-top:0}`; }).join("\n");
}
