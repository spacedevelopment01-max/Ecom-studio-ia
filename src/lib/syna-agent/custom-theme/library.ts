/**
 * Bibliothèque des sections des THÈMES SUR MESURE (SINA, étape 6 ; décision du propriétaire du 9 novembre 2026 :
 * « on ne va plus appeler ça maquette mais thème sur mesure »). Les sections viennent du catalogue montré au
 * propriétaire (public/sections/, préparé par scripts/sections-library.py) : 191 sections, familles « Classique » et
 * « Moderne », jamais mélangées dans un thème. Gratuit, sans IA.
 */
import fs from "node:fs";
import path from "node:path";
import type { FamilyId } from "../section-families";
import { TENUE_SECTIONS, TENUE_TAG, tenueTraits } from "./tenue";
import { PARTIE, PIECE_DESSINEE } from "./tenue-base";

export type LibSection = {
  id: string;
  title: string;
  /** Catégorie et place dans le site (ex. « Ouverture · accueil »). */
  kind: string;
  /** Ce que fait la section, tel que le propriétaire l'a validé. */
  does: string;
  anim: string;
  family: FamilyId;
  /** Famille Moderne : style d'exemple de la section (les deux styles se reprennent aux couleurs de la marque). */
  style: string | null;
  /** Rôle dans l'histoire de la page (en-tête, ouverture, produits, produit vedette, confiance, pied de page…). */
  role: string;
  tags: string[];
  /** Démonstration dans une fausse fenêtre qui défile (catalogue seulement) : jamais posée telle quelle dans un thème. */
  demoFrame?: boolean;
  html: string;
};
type Library = { version: number; fonts: string[]; sections: LibSection[] };

let cache: Library | null = null;
export const LIBRARY_DIR = () => path.join(process.cwd(), "public", "sections");
export function sectionLibrary(): Library {
  if (!cache) {
    const lib = JSON.parse(fs.readFileSync(path.join(LIBRARY_DIR(), "library.json"), "utf8")) as Library;
    // Sections à tenue (tenue.ts) : écrites à la main, elles ne viennent pas du catalogue et s'y ajoutent.
    const known = new Set(lib.sections.map((s) => s.id));
    cache = { ...lib, sections: [...lib.sections, ...TENUE_SECTIONS.filter((s) => !known.has(s.id)).map(({ constructions: _c, trait: _t, ...s }) => s)] };
  }
  return cache;
}
/**
 * Photos de fond posées par la feuille commune (ex. « .hero .bg{background:url(photos/hero.jpg)} ») : écrites dans la
 * section elle-même (style en ligne), pour que SINA les voie, les compte et les remplace comme les autres photos (essai
 * réel du 9 novembre 2026 : la théière d'exemple restait en ouverture d'un site de confitures).
 */
let bgRules: { classes: string[]; file: string }[] | null = null;
function backgroundRules() {
  if (bgRules) return bgRules;
  bgRules = [];
  let css = "";
  try { css = fs.readFileSync(path.join(LIBRARY_DIR(), "library.css"), "utf8"); } catch { return bgRules; }
  for (const m of css.matchAll(/([^{}]+)\{[^{}]*?background(?:-image)?\s*:[^;{}]*url\(\s*["']?photos\/([\w.-]+\.(?:webp|png|jpe?g))["']?\s*\)/g)) {
    for (const sel of m[1].split(",")) {
      if (/[:\[>+~*]/.test(sel)) continue; // pseudo-éléments, attributs : jamais en ligne
      const classes = sel.trim().split(/\s+/).map((x) => x.match(/^\.([\w-]+)$/)?.[1] ?? null);
      if (!classes.length || classes.some((c) => !c)) continue;
      bgRules.push({ classes: classes as string[], file: m[2] });
    }
  }
  return bgRules;
}
export function inlineBackgrounds(html: string): string {
  let out = html;
  for (const r of backgroundRules()) {
    const last = r.classes[r.classes.length - 1];
    const has = (c: string) => new RegExp(`class="[^"]*\\b${c}\\b[^"]*"`).test(out);
    if (!r.classes.every(has)) continue;
    const tag = new RegExp(`<([a-z][a-z0-9]*)\\b([^>]*\\bclass="[^"]*\\b${last}\\b[^"]*"[^>]*)>`);
    const m = tag.exec(out);
    if (!m || /background-image|photos\//.test(m[2])) continue;
    const attrs = /\bstyle="/.test(m[2]) ? m[2].replace(/\bstyle="/, `style="background-image:url(photos/${r.file});`) : `${m[2]} style="background-image:url(photos/${r.file})"`;
    out = out.slice(0, m.index) + `<${m[1]}${attrs}>` + out.slice(m.index + m[0].length);
  }
  return out;
}
/** La partie dessinée n'est pas dans la banque (personne ne la choisit dans une liste) : elle se connaît seulement par son nom. */
export const libSection = (id: string): LibSection | null => (id === PARTIE ? PIECE_DESSINEE : sectionLibrary().sections.find((s) => s.id === id) ?? null);
/**
 * Sections dont le contenu AFFICHÉ est fabriqué par le script de démonstration (produits, questions ou prestations de
 * la démo : thés, électricien, restaurant) : le rédacteur ne voit pas ces textes et ne peut pas les réécrire pour la
 * marque. Relevé automatique du 9 novembre 2026 (rendu de chaque section comparé à son HTML) après l'essai Heure Dorée
 * (« Comment conserver mon thé ? » sur un site de confitures). Interdites aux thèmes sur mesure tant qu'elles ne sont
 * pas rendues réécrivables. Les paniers restent permis (le vrai panier est un chantier à part).
 */
export const SCRIPT_DEMO_SECTIONS = new Set([
  "comparateur-de-produits", "composition-interactive", "choisir-selon-le-moment", "recherche-guidee", "quiz-quel-produit-pour-toi",
  "produit-vedette-lots-degressifs", "produit-vedette-loupe-et-onglets", "produit-vedette-abonnement",
  "produit-vedette-toute-la-gamme", "produit-vedette-calculateur-de-tasses", "panier-tiroir-a-paliers", "prise-de-rendez-vous",
  "demande-de-devis-en-etapes", "la-carte-du-restaurant", "panier-tiroir-neon",
]);
/**
 * Sections qui fabriquent une urgence ou une offre d'exemple (audit du 10 novembre 2026) : comptes à rebours calculés
 * depuis l'heure du visiteur (« dans 3 j 5 h »), remises, codes promo et cadeaux d'exemple. Jamais posées : les offres
 * réelles du client sont des fonctions du bloc d'achat « Produit vedette », lues dans ses vraies données.
 */
export const FAKE_OFFER_SECTIONS: Record<string, "compte à rebours" | "offre"> = {
  "ouverture-drop": "compte à rebours", "produit-vedette-drop-limite": "compte à rebours", "lancement-facon-drop": "compte à rebours",
  "barre-compte-a-rebours": "compte à rebours", "compte-a-rebours-en-bloc": "compte à rebours",
  "offre-en-deux-tuiles": "offre", "abonnement-ou-achat-unique": "offre", "code-promo-a-copier": "offre", "cadeau-offert-des-un-montant": "offre",
};
/**
 * Sections retirées de la banque par le propriétaire (revue du 10 novembre 2026, docs/revue-banque-sections.md) : jamais
 * proposées ni posées dans un nouveau thème. Un thème qui en contient déjà une la garde et l'affiche toujours (aucune
 * suppression silencieuse) ; la raison dit ce qui la remplace.
 */
export const RETIRED_SECTIONS: Record<string, string> = {
  "ouverture-en-mosaique": "supprimée par le propriétaire (ne fait pas une ouverture)",
  "ouverture-qui-s-agrandit-au-defilement": "supprimée par le propriétaire",
  "comparateur-de-produits": "supprimée par le propriétaire",
  "panier-en-feuille-du-bas": "supprimée par le propriétaire",
  "une-prestation-en-detail": "supprimée par le propriétaire",
  "abonnement-ou-achat-unique": "devenue une option du bloc « Produit vedette » (abonnement)",
  "offre-par-quantite": "devenue une option du bloc « Produit vedette » (offre par quantité)",
  "complete-ta-commande": "devenue une option du bloc « Produit vedette » (produits à ajouter)",
  "souvent-achetes-ensemble": "devenue une option du bloc « Produit vedette » (produits à ajouter)",
  "bouton-d-achat-toujours-visible": "devenue une option du bloc « Produit vedette » (barre d'achat fixe)",
  "panier-coulissant": "devenue un réglage du site (panier sur le côté ou page panier)",
  "recherche-instantanee": "devenue un réglage de l'en-tête (bouton Rechercher, recherche par-dessus la page)",
  "emballage-cadeau-en-option": "devenue une ligne à cocher du panier (emballage cadeau, seulement si le client le propose)",
  "fiche-produit-photos-qui-defilent": "retirée par le propriétaire (revue du 10 novembre 2026, point 25)",
};
/**
 * Sections qu'un thème de cette famille peut recevoir : jamais les démonstrations en fausse fenêtre, les contenus
 * fabriqués par un script de démonstration, les faux comptes à rebours, les offres d'exemple ni les sections retirées.
 */
/** Une section à tenue prend l'allure de la marque, pas celle d'une famille : elle va avec les deux. */
export const inFamily = (s: Pick<LibSection, "family" | "tags">, family: FamilyId) => s.family === family || (s.tags ?? []).includes(TENUE_TAG);
export const familySections = (family: FamilyId): LibSection[] => sectionLibrary().sections.filter((s) => inFamily(s, family) && !s.demoFrame && !SCRIPT_DEMO_SECTIONS.has(s.id) && !FAKE_OFFER_SECTIONS[s.id] && !RETIRED_SECTIONS[s.id]);
/** Retrouve une section par son identifiant ou par son titre exact. */
export const sectionByRef = (ref: string): LibSection | null => libSection(ref) ?? sectionLibrary().sections.find((s) => s.title === ref) ?? null;

/** Rôles « de structure » : un seul de chaque dans un thème, posé hors des pages. */
export const SHELL_ROLES = { header: "en-tête", footer: "pied de page", search: "recherche" } as const;
/** Sections de cartes produits ou familles : une seule par page (consigne du propriétaire du 8 novembre). */
const CARD_FAMILIES = new Set(["Choisis ton terrain", "Mosaïque de collections", "Familles en cartes défilantes", "Familles en éventail"]);
/** Sections réservées à un genre de produit (étiquettes de la bibliothèque) : jamais posées ailleurs (contrôle bloquant). */
const ONLY_FOR: Record<string, string> = { "pour-mode": "vêtements et accessoires de mode (tailles, tenues, looks)", "pour-the": "thés et infusions" };
export const onlyFor = (tags: string[] | undefined) => (tags ?? []).map((t) => ONLY_FOR[t]).find(Boolean) ?? null;
/** Section à tenue réservée à un genre de produit ou à un métier (dit en clair), ou null. */
export const tenueOnly = (id: string): string | null => TENUE_SECTIONS.find((s) => s.id === id)?.only ?? null;
/** Section de cartes : cartes produits, ou cartes de familles avec photos (une liste de rayons en texte n'en est pas une). */
export const isCardSection = (l: Pick<LibSection, "role" | "title">) => l.role === "produits" || CARD_FAMILIES.has(l.title) || TENUE_SECTIONS.some((s) => s.cards && s.title === l.title);
export const FEATURED_ROLE = "produit vedette";

/**
 * Photos que SINA ne peut pas inventer honnêtement : les photos publiées par ses clients (un faux témoignage) et les
 * biens mis en vente ou en location (de vraies annonces). Seules les vraies photos du client y vont ; sans elles, la
 * section n'est jamais posée (contrôle bloquant). Décision du propriétaire du 10 novembre 2026 : les réalisations, les
 * chantiers et l'avant / après d'un artisan sont créés par SINA quand le client n'en a pas assez, en suivant la règle
 * des personnes (`REGLE_PERSONNES`, people-policy.ts) ; elles ne sont plus dans cette liste.
 */
const AUTHENTIC_SECTIONS: Record<string, { kind: string; services?: boolean }> = {
  "vus-dans-la-rue": { kind: "les photos de tes clients" },
  "recherche-de-biens": { kind: "tes biens" }, "fiche-d-un-bien": { kind: "tes biens" },
};
/** Nature d'une photo impossible à inventer dans cette section, ou null (photo que SINA peut créer). */
export function authenticSection(id: string, business: "products" | "services"): string | null {
  const a = AUTHENTIC_SECTIONS[id];
  if (a) return !a.services || business === "services" ? a.kind : null;
  // Sections à tenue : la nature de la photo impossible à inventer est écrite sur la section elle-même.
  return TENUE_SECTIONS.find((s) => s.id === id)?.authentic ?? null;
}
/**
 * Photos d'exemple DÉTOURÉES (fond transparent : le mannequin ou le produit qui déborde de l'ouverture Moderne), relevées
 * sur la transparence réelle des fichiers de public/sections/photos le 10 novembre 2026. La photo créée à leur place est
 * faite sur un fond uni puis détourée par le Studio (gratuit, sur la machine), pour garder la signature de la famille.
 */
export const CUTOUT_PHOTOS = new Set(["sl-h1.webp", "sl-h2.webp", "sl-h3.webp", "rp-d1.webp"]);
export const isCutoutPhoto = (find: string) => CUTOUT_PHOTOS.has(find.replace(/^.*\//, ""));

/** Sections où une photo de produit est la VRAIE photo du produit (cartes, bloc d'achat), jamais une scène créée. */
export const isProductPhotoSection = (l: Pick<LibSection, "role" | "title">) => isCardSection(l) || l.role === FEATURED_ROLE;

/** Photos de démonstration citées par une section (avec ou sans dossier). */
export function sectionPhotos(html: string): string[] {
  return [...new Set([...html.matchAll(/\/api\/files\/([\w-]+)|\b([a-z]{2,}-[a-z0-9]+\.(?:webp|png|jpg)|[a-z]+\.jpg)\b/g)].map((m) => m[1] ? `fichier:${m[1]}` : m[2]))];
}
/** Photos d'une section, une entrée par emplacement (une même photo deux fois dans la section compte deux fois). */
export function sectionPhotoUses(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/(?:src|data-src)="([^"]+)"|url\(['"]?([^'")]+)['"]?\)/g)) {
    const v = m[1] ?? m[2] ?? "";
    const f = /\/api\/files\/([\w-]+)/.exec(v)?.[1];
    if (f) out.push(`fichier:${f}`);
    else { const ph = /(?:^|\/)([a-z]{2,}-[a-z0-9]+\.(?:webp|png|jpg)|[a-z]+\.jpg)$/.exec(v.split("?")[0])?.[1]; if (ph) out.push(ph); }
  }
  return out;
}

/**
 * Marques des démonstrations écrites dans les sections : remplacées par la marque du client au rendu (jamais le nom
 * d'un modèle sur le site d'un client), en gardant la casse (MAJUSCULES, Capitale, minuscules) ; un mot-dièse perd
 * ses espaces.
 */
export const DEMO_BRANDS = ["Atelier Nuance", "Brindi", "Solstice", "Rupture"];
/**
 * Filet (essai réel du 16 novembre 2026 : une photo n'avait pas pu être créée, et la photo d'exemple de la bibliothèque,
 * celle d'un tout autre métier, est restée sur l'accueil du client). Une photo d'exemple (« photos/… ») n'est JAMAIS
 * montrée dans le site d'un client : à sa place, un cadre neutre, uni, à la couleur douce de la marque, sans aucun mot
 * (un visiteur peut le voir). Vaut pour l'aperçu et pour la mise en boutique, y compris pour un site déjà enregistré.
 */
const EXAMPLE_PHOTO = /(?:\/sections\/|\.\/)?photos\/[\w.-]+\.(?:webp|png|jpe?g)/g;
const hex = (v: string | null | undefined) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : null);
/** Couleur douce de la marque : son fond clair à peine teinté de sa couleur ; sans palette, un ton neutre. */
export function softBrandColor(pal?: { light?: string | null; primary?: string | null } | null): string {
  const light = hex(pal?.light), primary = hex(pal?.primary);
  if (!light) return "#EEEAE3";
  if (!primary) return light;
  const ch = (c: string, i: number) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2].map((i) => Math.round(ch(light, i) * 0.86 + ch(primary, i) * 0.14).toString(16).padStart(2, "0")).join("")}`;
}
/** Le cadre neutre (image unie, sans mot), utilisable partout où une source d'image est attendue. */
export function neutralFrame(pal?: { light?: string | null; primary?: string | null } | null): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200"><rect width="1200" height="1200" fill="${softBrandColor(pal)}"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
export const hasExamplePhoto = (html: string) => new RegExp(EXAMPLE_PHOTO.source).test(html);
/** Remplace toute photo d'exemple restante par le cadre neutre de la marque. */
export function withoutExamplePhotos(html: string, pal?: { light?: string | null; primary?: string | null } | null): string {
  if (!hasExamplePhoto(html)) return html;
  const frame = neutralFrame(pal);
  return html.replace(EXAMPLE_PHOTO, frame);
}

/** Le panneau sombre de la marque (image unie, sans mot) : il tient la place d'une photo sur laquelle un texte clair est posé. */
export function darkFrame(pal?: { dark?: string | null } | null): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200"><rect width="1200" height="1200" fill="${hex(pal?.dark) ?? "#2B2722"}"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
/**
 * L'emplacement « Ta photo ici » (décision du propriétaire, 17 novembre 2026 : SINA monte le site sans attendre les
 * photos des produits, et le client les importe ensuite) : à la place de la photo d'un produit qui n'en a pas encore,
 * dans l'aperçu du Studio. Propre, à la tenue de la marque (feuille « tn-ta-photo »), avec le nom du produit quand
 * l'emplacement ne le porte pas déjà. Il se désigne d'un clic comme une photo (« tn-ph »), pour la demander à SINA.
 */
export const TA_PHOTO_ICI = "Ta photo ici";
const escTxt = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const taPhotoIci = (cls: string, name = ""): string => `<div class="${cls} tn-ta-photo" role="img" aria-label="${escTxt(name ? `${TA_PHOTO_ICI} : ${name}` : TA_PHOTO_ICI).replace(/"/g, "&quot;")}"><span>${TA_PHOTO_ICI}</span>${name ? ` <small>${escTxt(name)}</small>` : ""}</div>`;
const EXAMPLE_BG = /\sstyle="background-image:url\((?:\/sections\/|\.\/)?photos\/[\w.-]+\.(?:webp|png|jpe?g)\)"/;
const lisible = (html: string) => html.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
/**
 * « Aucun vide » (essai réel du 17 novembre 2026 : sept photos ratées et des pages sans photo créée laissaient de grands
 * cadres unis). Dans un site monté, une photo qui manque (photo d'exemple restée, ou produit sans photo) ne montre plus
 * de cadre vide. Sans IA, au rendu, section par section (« data-ct ») :
 *  - un emplacement de produit sans photo (carte, galerie du bloc d'achat) montre « Ta photo ici » (17 novembre 2026) ;
 *    une petite ligne de produit (recherche, suggestion, panier) perd seulement son cadre (« tn-sans-photo ») ;
 *  - une photo avec sa légende (« figure ») s'en va avec sa légende ; s'il n'en reste aucune, la section ne se rend pas ;
 *  - une pièce dont le texte se pose SUR la photo (fond « photo ») reçoit un panneau sombre à la couleur de la marque,
 *    pour que son texte clair reste lisible ;
 *  - ailleurs, le cadre est retiré (« tn-ph-manque ») et le texte prend la place (règles de la feuille) ; une section qui
 *    n'était QUE photo ne se rend pas.
 * `fondPhoto` : dit, pour l'identifiant d'une section du thème (uid), si son texte se pose sur la photo.
 */
export function withoutMissingPhotos(html: string, pal: { light?: string | null; primary?: string | null; dark?: string | null } | null | undefined, fondPhoto: (uid: string) => boolean): string {
  // 0) Emplacements de produit sans photo du client (décision du 17 novembre 2026) : « Ta photo ici », jamais un cadre
  //    vide ni une photo d'exemple, jamais un produit inventé. Le bloc d'achat et « le produit, son prix, son bouton ».
  let out = html.replace(/<section\b[^>]*\sdata-tn-(?:achat|appel-produit)\b[^>]*>(?:(?!<section\b)[\s\S])*?<\/section>/g, (sec) => {
    const name = lisible(/<h1>([\s\S]*?)<\/h1>/.exec(sec)?.[1] ?? /<b class="tn-nom-a">([\s\S]*?)<\/b>/.exec(sec)?.[1] ?? "").replace(/^À compléter.*$/, "");
    return sec.replace(new RegExp(`<div class="(tn-grande tn-ph|tn-ph)"${EXAMPLE_BG.source}></div>`), (_m, cls: string) => taPhotoIci(cls, name))
      .replace(/<div class="tn-vignettes">[\s\S]*?<\/div>/, (v) => (EXAMPLE_BG.test(v) ? "" : v));
  });
  // 1) Cartes de produit sans photo : « Ta photo ici » dans le cadre ; les petites lignes (recherche, suggestions,
  //    panier), trop petites pour un libellé, perdent leur cadre vide et le disent à la feuille.
  //    Aussi : la carte de vente qui porte l'étiquette d'une offre sur sa photo (l'étiquette reste posée sur l'emplacement),
  //    et la carte « ajout rapide » d'une collection (un cadre, son lien vers la fiche, son bouton dessous).
  out = out.replace(/(<a class="tn-(?:carte-p|v-carte)[^"]*"[^>]*>|<div class="tn-carte-p[^"]*"[^>]*><a class="tn-v-vers"[^>]*>)<div class="tn-ph">((?:<em class="tn-v-offre">(?:(?!<\/em>)[\s\S])*<\/em>)?)<\/div>/g, (_m, open: string, tag: string) => `${open}${taPhotoIci("tn-ph").replace(/<\/div>$/, `${tag}</div>`)}`)
    .replace(/<a class="(tn-r|tn-s)"([^>]*)><div class="tn-ph"><\/div>/g, '<a class="$1 tn-sans-photo"$2>')
    .replace(/<div class="tn-ligne"([^>]*)><div class="tn-ph"><\/div>/g, '<div class="tn-ligne tn-sans-photo"$1>')
    .replace(/<div class="tn-ph"><\/div>/g, '<div class="tn-ph tn-ph-manque"></div>');
  if (!hasExamplePhoto(out)) return unePhotoParEtape(out);
  // 2) Section par section.
  const starts = [...out.matchAll(/<(section|footer|header|aside|div)\b[^>]*\sdata-ct="([\w-]+)"[^>]*>/g)].map((m) => ({ at: m.index!, tag: m[1], uid: m[2], open: m[0] }));
  if (!starts.length) return withoutExamplePhotos(out, pal);
  const parts: string[] = [out.slice(0, starts[0].at)];
  starts.forEach((st, i) => {
    const chunk = out.slice(st.at, i + 1 < starts.length ? starts[i + 1].at : out.length);
    const end = chunk.lastIndexOf(`</${st.tag}>`);
    if (end < 0 || !hasExamplePhoto(chunk)) { parts.push(chunk); return; }
    let sec = chunk.slice(0, end + st.tag.length + 3);
    const rest = chunk.slice(end + st.tag.length + 3);
    // Une section qui n'était que photo (aucun texte posé dessus) : sans la photo, un panneau sombre serait un vide.
    if (fondPhoto(st.uid) && !lisible(sec.replace(/<(?:small|figcaption)\b[\s\S]*?<\/(?:small|figcaption)>/g, ""))) return void parts.push(rest);
    if (fondPhoto(st.uid)) { parts.push(sec.replace(/^<[^>]*>/, (o) => o.replace(/>$/, ' data-tn-photo-manque="fond">')).replace(EXAMPLE_PHOTO, darkFrame(pal)) + rest); return; }
    // Une photo et sa légende : elles partent ensemble.
    const figures = sec.match(/<figure\b[\s\S]*?<\/figure>/g) ?? [];
    const gone = figures.filter((x) => EXAMPLE_BG.test(x));
    for (const x of gone) sec = sec.replace(x, "");
    if (figures.length && gone.length === figures.length) return void parts.push(rest);
    // Le cadre s'en va, le texte reste.
    sec = sec.replace(new RegExp(`(<[a-z]+ class="[^"]*\\btn-ph\\b[^"]*)"${EXAMPLE_BG.source}`, "g"), '$1 tn-ph-manque"');
    // Une section qui n'était que photo : sans elle, plus rien à lire.
    if (!lisible(sec)) return void parts.push(rest);
    parts.push(sec.replace(/^<[^>]*>/, (o) => (/data-tn-photo-manque/.test(o) ? o : o.replace(/>$/, " data-tn-photo-manque>"))) + rest);
  });
  // Ce qui reste d'exemple ailleurs (image d'un gabarit) : le cadre neutre.
  return unePhotoParEtape(withoutExamplePhotos(parts.join(""), pal));
}

/**
 * Des étapes de fabrication où certaines ont leur photo et d'autres non (17 novembre 2026, sur le site d'essai,
 * téléphone : une seule étape sur quatre avait sa photo, les trois autres laissaient de grands vides à côté d'elle ;
 * « Ça fait pas beau comme ça donc change »). Côte à côte, une étape sans photo fait un trou. La section passe alors
 * « en lignes » : chaque photo à côté de son texte, et l'étape sans photo prend toute la largeur. Aucune photo perdue,
 * aucun vide.
 */
export function unePhotoParEtape(html: string): string {
  return html.replace(/<section\b[^>]*\btn-fabrication\b[^>]*>(?:(?!<section\b)[\s\S])*?<\/section>/g, (sec) => {
    const ol = /<ol class="tn-etapes">[\s\S]*?<\/ol>/.exec(sec)?.[0] ?? "";
    const cadres = ol.match(/<div class="tn-ph\b[^"]*"/g) ?? [];
    const manque = cadres.filter((c) => /\btn-ph-manque\b/.test(c)).length;
    if (!manque || manque === cadres.length) return sec;
    return sec.replace(/^<section\b[^>]*>/, (o) => (/\sdata-tn-c="/.test(o) ? o.replace(/\sdata-tn-c="[^"]*"/, ' data-tn-c="lignes"') : o.replace(/>$/, ' data-tn-c="lignes">')));
  });
}

const escHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
export function withBrandName(html: string, name: string): string {
  const n = escHtml(name.trim());
  if (!n) return html;
  // Mot géant écrit lettre par lettre (<span style="--i:0">S</span>…) : réécrit avec les lettres du nom du client.
  let out = html.replace(/(?:<span style="--i:\d+">[^<]<\/span>){3,}/g, (m) => {
    const letters = [...m.matchAll(/>([^<])</g)].map((x) => x[1]).join("");
    if (!DEMO_BRANDS.some((d) => d.replace(/\s+/g, "").toLowerCase() === letters.toLowerCase())) return m;
    const v = letters === letters.toUpperCase() ? name.trim().toUpperCase() : name.trim();
    return [...v].map((c, i) => `<span style="--i:${i}">${c === " " ? "&nbsp;" : escHtml(c)}</span>`).join("");
  });
  for (const demo of DEMO_BRANDS) {
    const re = new RegExp(`(#?)\\b(${demo.replace(/\s+/g, "\\s+")})\\b`, "gi");
    out = out.replace(re, (_m, hash: string, word: string) => {
      const v = word === word.toUpperCase() ? n.toUpperCase() : word === word.toLowerCase() ? n.toLowerCase() : n;
      return hash ? `#${v.replace(/\s+/g, "")}` : v;
    });
  }
  return out;
}

/** Caractéristiques mesurées des sections (scripts/section-traits.cjs). */
export type Trait = { fond: "clair" | "sombre" | "couleur" | "photo"; densite: "dense" | "moyenne" | "aérée"; photos: number; hauteur: number };
let traitsCache: Record<string, Trait | null> | null = null;
export function sectionTraits(): Record<string, Trait | null> {
  if (!traitsCache) { try { traitsCache = JSON.parse(fs.readFileSync(path.join(LIBRARY_DIR(), "section-traits.json"), "utf8")); } catch { traitsCache = {}; } traitsCache = { ...traitsCache, ...tenueTraits() }; }
  return traitsCache!;
}

