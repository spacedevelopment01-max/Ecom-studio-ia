/**
 * Thème sur mesure d'un projet (SINA, étape 6) : les pages et leurs sections, prises dans la bibliothèque de la
 * famille choisie par le client, avec les retouches de chaque section. Données pures + enregistrement (mémoire du
 * projet, avec l'historique pour annuler). Règles de montage du propriétaire : docs/montage-themes-sina.md.
 */
import { MIN_SECTIONS_IMPORTANTE, PAGE_KIND_LABEL, pageKind } from "./partitions";
import crypto from "node:crypto";
import { avecIllustrations } from "../../contenus/illustrations";
import { all } from "../../db";
import { remember } from "../../projects";
import type { FamilyId } from "../section-families";
import { authenticSection, FAKE_OFFER_SECTIONS, RETIRED_SECTIONS, inFamily, inlineBackgrounds, isCardSection, FEATURED_ROLE, libSection, SCRIPT_DEMO_SECTIONS, SHELL_ROLES, sectionPhotos, type LibSection } from "./library";
import { constructionsOf, isTenueSection, tenueSection, validConstruction, type Tenue } from "./tenue";
import { PARTIE } from "./tenue-base";
import type { Reglages } from "./signatures";
import { sansSonCatalogue } from "./fiches-du-catalogue";

export type CtSection = {
  /** Identifiant de CETTE section dans le thème (une même section de la bibliothèque peut servir sur deux pages). */
  uid: string;
  /** Section de la bibliothèque. */
  id: string;
  /** Le nom de cette partie, quand elle a été dessinée pour lui (dessinees.ts) : « L'atelier », « Les pièces de saison ». */
  nom?: string;
  /** HTML retouché (textes du client, photos, mise en page) ; absent : celui de la bibliothèque. */
  html?: string;
  /** Règles CSS propres à cette section (toutes préfixées par [data-ct="uid"]). */
  css?: string;
  /** Textes déjà écrits pour le client (sinon : textes d'exemple de la bibliothèque, annoncés comme tels). */
  clientTexts?: boolean;
  /** Conception (custom.design) : pourquoi cette section est là, à ce moment du parcours, et ce qu'elle doit dire. */
  intent?: string;
  /** Où mène chaque bouton ou lien écrit pour la marque (texte → clé de page, « legal:cgv », « shop:Famille ») : un texte
   *  émotionnel (« Retrouver l'été ») ne correspond à aucun mot connu du Studio et laissait le bouton mort. */
  links?: Record<string, string>;
  /** Photos décrites par le rédacteur au montage (repère de la photo d'exemple, scène, format, produit) : gardées pour
   *  créer les photos plus tard, quand le montage se fait en deux fois (textes d'abord, photos ensuite). */
  photoBriefs?: { find: string; description: string; ratio: string; product: string | null }[];
  /** Disposition choisie par le client (bouton « Disposition », revue du 10 novembre 2026, point 27). */
  layout?: SectionLayout;
  /** Construction d'une section à tenue (tenue.ts) : la façon dont elle est bâtie, choisie à la conception. */
  construction?: string;
  /** Réglages de la pièce choisis à la conception (signatures.ts) : fond, alignement, taille du titre. */
  reglages?: Reglages | null;
  /** Cachée par le client (edition.ts) : gardée dans son site, jamais montrée ni envoyée. */
  cachee?: boolean;
  /** Sur la fiche d'un produit : cette partie dessinée est vraie pour toute la marque, elle vaut donc aussi pour ses autres produits (fiches-du-catalogue.ts). */
  pourTous?: boolean;
  /** Partie dessinée, mesurée sur la page affichée : sa couleur, si elle finit par un espace, et l'allure mesurée (dessinees.ts, `unSeulEspace`). */
  air?: { fond: string; fin: boolean; de: string };
};
/** Disposition d'une section : inverser texte et image, alignement du texte, cadre ou pleine largeur, fond. */
export type SectionLayout = { flip?: boolean; align?: "left" | "center"; frame?: "frame" | "full"; bg?: "light" | "soft" | "dark" };
/**
 * Réglages du site cochés par le client (revue du propriétaire du 10 novembre 2026, points 30, 37 et 38) : les options du
 * bloc d'achat « Produit vedette », les boutons de l'en-tête, le panier sur le côté ou en page. Une option cochée ne
 * s'affiche que si le produit l'a vraiment (vraies données du client) ; décochée, elle ne s'affiche jamais.
 */
export const BUY_OPTIONS = {
  quantite: "Offre par quantité", abonnement: "Abonnement", gamme: "Choix dans la gamme", ajouts: "Produits à ajouter",
  barre: "Barre d'achat fixe", livraison: "Livraison estimée", livraisonOfferte: "Livraison offerte", fidelite: "Points de fidélité",
  cadeaux: "Cadeaux", promotion: "Promotion", couleur: "Couleurs", format: "Formats",
} as const;
export type BuyOption = keyof typeof BUY_OPTIONS;
export type SiteSettings = {
  buy?: Partial<Record<BuyOption, boolean>>;
  header?: { search?: boolean; account?: boolean; cart?: boolean };
  /** « drawer » : le panier s'ouvre sur le côté ; « page » (par défaut) : la page panier. */
  cart?: "page" | "drawer";
};
export type CtPage = {
  key: string; label: string; sections: CtSection[];
  /** Le parcours du visiteur sur la page (conception). */
  journey?: string;
  /** Référencement : titre et description de la page pour Google. */
  seo?: { title: string; description: string };
  /** Fiche d'un produit du catalogue (son repère) : la page est écrite pour LUI, son bloc d'achat montre SES photos et SON prix. */
  product?: string;
  /**
   * La coque propre à CETTE page (page d'arrivée d'une publicité) : sur elle, son en-tête et son pied remplacent ceux du
   * site, et rien d'autre du site ne s'y pose (bandeau, recherche, panier de côté, fenêtres). Un seul des deux suffit :
   * l'autre emplacement reste alors vide sur cette page. Posée par l'opération « page_shell ».
   */
  coque?: PageCoque;
  /** Fiche calculée à la lecture d'après son catalogue, jamais enregistrée telle quelle (fiches-du-catalogue.ts) ; `aLaPlaceDe` : elle remplace celle d'un produit parti. */
  suit?: { marque: string; aLaPlaceDe?: boolean };
  /** En boutique, la fiche commune : le produit vers lequel mène un lien « la fiche du produit ». */
  vedette?: string;
};
/** La coque d'une page : seulement des pièces de rôle « en-tête » et « pied de page ». */
export type PageCoque = { header?: CtSection; footer?: CtSection };
/** La page porte-t-elle sa propre coque (au moins un en-tête ou un pied à elle) ? */
export const hasCoque = (pg: Pick<CtPage, "coque">): boolean => !!(pg.coque?.header || pg.coque?.footer);
/** Place d'une pièce de coque dans « allSections » (« coque de arrivee »). */
export const coquePlace = (key: string) => `coque de ${key}`;
/**
 * Une entrée du menu principal : où elle mène (clé de page, ou « shop:Famille »), son sous-menu, et pour un grand menu
 * (un panneau large, une colonne par famille) quelques produits sous chaque famille.
 */
export type MenuItem = { label: string; to: string; grand?: boolean; children?: { label: string; to: string; items?: { label: string; to: string }[] }[] };
/** Au-delà, les fiches produit partagent la fiche commune : une page écrite par produit coûterait trop au client. */
export const MAX_PRODUCT_PAGES = 12;
export type CustomTheme = {
  /** Lot 4 : la famille du Studio dans laquelle le site est conçu (en coulisses, jamais dite au client), et ce qui l'a décidée. */
  famille?: string | null;
  familleWhy?: string | null;
  /** Lot 4 : le style de la page qui vend (en coulisses). */
  pageStyle?: string | null;
  /** Le métier du site (clé du secteur reconnu, sinon son type d'accueil) : sert à la variété entre sites du même métier. */
  metier?: string | null;
  /** La partition choisie pour chaque page importante (clé de page → identifiant de partitions.ts), gardée pour les sites suivants. */
  partitions?: Record<string, string>;
  version: 1;
  /** Comment ce site est né : dessiné page par page puis codé (dessinees.ts) ; absent, monté avec les pièces du Studio. */
  methode?: "dessin";
  /** Le site dessiné : le style commun à toutes ses parties, et les dessins validés dont chaque page est tirée. */
  dessin?: { feuille: string; pages: Record<string, { idee: string; dessins: string[] }>; tache: string; /** Studio privé d'essai seulement : l'image créée d'après la fiche d'un produit sans photo, par adresse de produit. */ imagesDEssai?: Record<string, string> };
  family: FamilyId;
  style: string;
  header: CtSection | null;
  footer: CtSection | null;
  /** Recherche plein écran, ouverte par la loupe de l'en-tête sur toutes les pages (jamais une section de page). */
  search: CtSection | null;
  pages: CtPage[];
  /** Idée directrice du site (conception). */
  concept?: string;
  /** Choisi par le client (jamais à sa place). */
  chosen?: boolean;
  /** Réglages du site cochés par le client (bloc d'achat, en-tête, panier). */
  settings?: SiteSettings;
  /** La tenue de la marque (tenue.ts) : titres, boutons, cadre des photos, fond, petits textes, signe. */
  tenue?: Tenue;
  /** À la lecture seulement : les fiches gardées, mais pas montrées, dont le produit n'est plus au catalogue (fiches-du-catalogue.ts). */
  absentes?: string[];
  /** En boutique seulement : les fiches qui suivent le catalogue n'y ont pas leur modèle ; leur clé dit encore le produit où mène un lien. */
  fiches?: Record<string, string>;
  /** Menu principal calculé depuis le catalogue et les pages, proposé par SINA et corrigé par le client ; absent : celui écrit dans l'en-tête. */
  menu?: MenuItem[];
  /** Sections posées sur tout le site, hors des pages : bandeau au-dessus de l'en-tête, fenêtres (cookies, âge, discussion). */
  extras?: CtSection[];
  /** La version du site qu'il garde (pistes.ts), et la mise en page d'origine : il peut en changer sans perdre ses textes ni ses photos. */
  piste?: "A" | "B" | "C";
  avantChoix?: Pick<CustomTheme, "famille" | "familleWhy" | "tenue"> & { sections: Record<string, Pick<CtSection, "construction" | "reglages">> };
  rev: number;
  at: number;
  /** Le geste du client qui a fait cette version, en clair (edition.ts) ; absent : une modification de SINA. */
  motif?: string;
};
/** Le site tel que les visiteurs le voient : sans les sections que le client a cachées. */
export const sansLesCachees = (t: CustomTheme): CustomTheme => (t.pages.some((p) => p.sections.some((s) => s.cachee)) ? { ...t, pages: t.pages.map((p) => ({ ...p, sections: p.sections.filter((s) => !s.cachee) })) } : t);

export const THEME_KEY = "syna.custom_theme";
const HISTORY_KEY = "syna.custom_theme.history";
const HISTORY_MAX = 15;

export const newUid = () => "s" + crypto.randomBytes(4).toString("hex");
/** Le nom d'une section, tel qu'on le dit au client : celui de sa partie dessinée, sinon celui de la bibliothèque. */
export const titreDe = (s: Pick<CtSection, "id" | "nom">): string => s.nom?.trim() || (libSection(s.id)?.title ?? s.id).replace(/ à la tenue de la marque/i, "");
export const sectionHtml = (s: CtSection): string => { const h = avecIllustrations(s.id, withSectionLinks(inlineBackgrounds(s.html ?? libSection(s.id)?.html ?? ""), s.links)); return s.id === "scene-achetable" ? sceneGrid(h) : h; };

/**
 * Les coordonnées d'une page Contact, rangées : une ligne par information, son petit libellé au-dessus, la valeur en
 * texte courant. Le rédacteur les écrit comme des lignes séparées par des retours ; posées telles quelles dans la police
 * des titres, elles donnaient un pavé très gras illisible (vu par le propriétaire le 17 novembre 2026, sur téléphone :
 * « refais la section pour qu'elle n'ait plus jamais ce rendu au niveau du texte »). Un bloc déjà rangé n'est pas touché.
 * Posé à l'AFFICHAGE (aperçu et mise en boutique, par `withTenueSite`), jamais dans le texte enregistré : le rédacteur
 * et les retouches continuent de lire et de remplacer les lignes telles qu'elles sont écrites.
 */
export function withStructuredInfos(html: string): string {
  if (!html.includes("tn-infos")) return html;
  return html.replace(/(<div class="tn-infos"[^>]*>)([\s\S]*?)(<\/div>)/g, (m, open: string, inner: string, close: string) => {
    if (/<(?:dl|ul|ol|table|p|div)\b/i.test(inner)) return m;
    const t = /^\s*<b>[\s\S]*?<\/b>/.exec(inner), title = t ? t[0].trim() : "";
    const lines = inner.slice(t ? t[0].length : 0).split(/<br\s*\/?>/i).map((x) => x.trim()).filter(Boolean);
    if (!lines.length) return m;
    const plain = (x: string) => x.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ");
    const guess = (x: string) => (/\[À compléter/.test(x) ? "" : /@[\w-]+\.[a-z]{2,}/i.test(x) ? "E-mail" : /(?:\+33|\b0)\s?[1-9](?:[\s.]?\d{2}){4}\b/.test(x) ? "Téléphone" : /\b\d{5}\b/.test(x) ? "Adresse" : /\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b|\b\d{1,2}\s?h\b/i.test(x) ? "Horaires" : "");
    const row = (line: string) => {
      const k = /^([^:<>]{2,30}?)\s*:\s+([\s\S]+)$/.exec(line), label = k ? k[1].trim() : guess(plain(line)), value = k ? k[2].trim() : line;
      return `<div class="tn-info${label ? "" : " tn-info-seule"}">${label ? `<dt>${label}</dt>` : ""}<dd>${value}</dd></div>`;
    };
    return `${open}${title}<dl class="tn-info-liste">${lines.map(row).join("")}</dl>${close}`;
  });
}

const linkText = (inner: string) => inner.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/[→↗]/g, "").replace(/\s+/g, " ").trim();
/**
 * La table des liens d'une section (écrite par le rédacteur : texte du bouton → page) s'impose à l'attribut « data-go »
 * de ses boutons. Essai réel du 16 novembre 2026 : le rédacteur ne touche pas aux attributs, et l'aperçu comme la mise
 * en boutique lisaient d'abord l'attribut d'exemple ; « Réserver mon matin » menait à une boutique qui n'existait pas
 * alors que sa table disait « reservation ». Appliquée à chaque lecture de la section : l'aperçu, la mise en boutique,
 * le contrôle et le rédacteur voient le même lien.
 */
export function withSectionLinks(html: string, links: Record<string, string> | undefined): string {
  if (!links || !/\sdata-go="/.test(html)) return html;
  const table = new Map(Object.entries(links).map(([k, v]) => [linkText(k), v] as const));
  if (!table.size) return html;
  return html.replace(/<(a|button)\b([^>]*\sdata-go="[^"]*"[^>]*)>([\s\S]*?)<\/\1>/g, (m, tag: string, attrs: string, inner: string) => {
    const to = table.get(linkText(inner));
    return to ? `<${tag}${attrs.replace(/\sdata-go="[^"]*"/, ` data-go="${to.replace(/"/g, "&quot;")}"`)}>${inner}</${tag}>` : m;
  });
}
/**
 * Boutons et liens d'une page ou du pied qui mènent à une page absente du site (l'en-tête n'est pas lu : son menu est
 * recalculé depuis le catalogue). Un bouton ne mène jamais nulle part : c'est dit au contrôle et au compte rendu.
 */
export function deadLinks(t: CustomTheme, /** Les pages que le site montre sans les enregistrer (fiches-du-catalogue.ts). */ aussi: readonly string[] = []): { uid: string; place: string; title: string; text: string; to: string }[] {
  const keys = new Set([...t.pages.map((p) => p.key), ...aussi]);
  const alive = (to: string) => { const k = to.split(":")[0]; return keys.has(k) || k === "p" || k === "article" || (k === "product" && t.pages.some((p) => /^product/.test(p.key))); };
  const out: { uid: string; place: string; title: string; text: string; to: string }[] = [];
  for (const x of allSections(t)) {
    if (x.place === "en-tête" || x.place === "recherche") continue;
    for (const m of sectionHtml(x.s).matchAll(/<(a|button)\b[^>]*\sdata-go="([^"]*)"[^>]*>([\s\S]*?)<\/\1>/g)) {
      const text = linkText(m[3]);
      if (text && !/\[À compléter/.test(text) && !alive(m[2]) && !out.some((o) => o.uid === x.s.uid && o.text === text)) out.push({ uid: x.s.uid, place: x.page?.label ?? x.place, title: titreDe(x.s), text: text.slice(0, 60), to: m[2] });
    }
  }
  return out;
}

/**
 * Scène achetable : la grande photo laisse la place à la grille des vraies photos des produits de la liste (décision du
 * propriétaire du 10 novembre 2026, après une scène qui demandait quatre sachets à l'IA d'images : 4 cochés = 2 + 2,
 * 3 = 2 + 1, 2 = l'un au-dessus de l'autre, 1 = seul, en carré ; le script de la section suit les cases cochées).
 * Aucune photo à créer, toujours fidèle ; refaite à chaque lecture depuis la liste, donc à jour si la liste change.
 */
export function sceneGrid(html: string): string {
  const items = [...html.matchAll(/<label class="p8-it"[^>]*>([\s\S]*?)<\/label>/g)].map((m) => {
    const img = m[1].match(/<img\b[^>]*\bsrc="([^"]+)"/), name = m[1].match(/<b>([\s\S]*?)<\/b>/);
    return { src: img?.[1] ?? null, name: (name?.[1] ?? "").replace(/<[^>]+>/g, "").replace(/"/g, "&quot;") };
  });
  const tiles = items.map((x, i) => (x.src ? `<img data-gi="${i}" src="${x.src}" alt="${x.name}">` : "")).join("");
  if (!tiles) return html;
  const grid = `<div class="p8-ph p8-grid" data-p8g data-n="${items.filter((x) => x.src).length}">${tiles}</div>`;
  if (/<div class="p8-ph p8-grid" data-p8g[^>]*>[\s\S]*?<\/div>/.test(html)) return html.replace(/<div class="p8-ph p8-grid" data-p8g[^>]*>[\s\S]*?<\/div>/, grid);
  return html.replace(/<div class="p8-ph">[\s\S]*?<\/div>/, grid);
}

function readArtifact<T>(projectId: string, key: string): T | null {
  const row = all<{ value: string }>("SELECT value FROM memory WHERE project_id=? AND kind='artifact' AND key=? AND state='active' LIMIT 1", projectId, key)[0];
  try { return row ? JSON.parse(row.value) as T : null; } catch { return null; }
}
export function loadCustomTheme(projectId: string): CustomTheme | null {
  const t = readArtifact<CustomTheme>(projectId, THEME_KEY);
  if (!(t && t.version === 1 && Array.isArray(t.pages))) return null;
  for (const x of allSections(t)) if (staleMarkup(x.s)) dropStaleWork(x.s);
  nameProductPages(t, (handle) => { try { const r = all<{ data_json: string }>("SELECT data_json FROM studio_products WHERE project_id = ? AND handle = ?", projectId, handle)[0]; return r ? String((JSON.parse(r.data_json) as { title?: string }).title ?? "") : ""; } catch { return ""; } });
  return t;
}
/** Le libellé passe-partout de la fiche commune. */
export const GENERIC_PRODUCT_LABEL = /^(?:fiche(?:s)? (?:du |de |d['’]un )?produits?|produits?|product(?: page)?)$/i;
/**
 * Dès que le site a une fiche par produit, chaque fiche porte le NOM de son produit dans la liste des pages (essai réel
 * du 17 novembre 2026 : « Fiche produit, Besace Sillon, Pochette Pli » : la première fiche gardait son libellé
 * passe-partout). Vaut à la lecture, pour les sites déjà enregistrés. Un libellé choisi par le client n'est pas touché.
 */
export function nameProductPages(t: CustomTheme, titleOf: (handle: string) => string): CustomTheme {
  const fiches = t.pages.filter((p) => /^product/.test(p.key) && p.product);
  if (fiches.length < 2) return t;
  for (const p of fiches) if (GENERIC_PRODUCT_LABEL.test(p.label.trim())) { const title = titleOf(p.product!).trim().slice(0, 40); if (title) p.label = title; }
  return t;
}

/** Classes de la première balise d'une section (« rv-s rv-bdg »). */
const rootClasses = (html: string): string[] => (html.match(/^\s*<(?:section|footer|header|div)\b[^>]*\bclass="([^"]*)"/)?.[1] ?? "").split(/\s+/).filter(Boolean);
/**
 * Section écrite sur une mise en page de la bibliothèque qui a été refaite depuis (essai Heure Dorée du 11 novembre 2026 :
 * les « garanties » restaient sur l'ancienne version que le propriétaire avait jugée pas belle, avec des frais de livraison
 * inventés) : aucune classe de la première balise n'est commune avec la version actuelle de la bibliothèque.
 */
export function staleMarkup(s: CtSection): boolean {
  const lib = s.html ? libSection(s.id) : null;
  if (!lib?.html || !s.html) return false;
  const now = rootClasses(lib.html), mine = rootClasses(s.html);
  return now.length > 0 && !mine.some((c) => now.includes(c));
}
/** Retour à la version actuelle de la bibliothèque : ses textes d'exemple seront réécrits pour la marque. */
function dropStaleWork(s: CtSection): void {
  delete s.html; delete s.css; delete s.photoBriefs; delete s.links; s.clientTexts = false;
}
/**
 * Enregistre le thème ; la version d'avant part dans l'historique (annuler une modification). history:false pour les
 * étapes intermédiaires d'un montage : un seul point d'annulation par montage (pushCustomThemeHistory au début),
 * sinon « Annuler » ne défaisait que la dernière photo (audit du 10 novembre 2026).
 */
/**
 * Coordonnées changées après le montage (essai Éclat de thé du 10 novembre 2026 : l'ancienne adresse e-mail restait dans
 * le pied de page, l'aide et les mentions) : chaque ancienne valeur écrite dans le thème est remplacée par la nouvelle.
 */
export function replaceInCustomTheme(projectId: string, pairs: [string, string][]): number {
  const t = loadCustomTheme(projectId);
  const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const todo = pairs.filter(([a, b]) => a.trim().length >= 5 && a !== b);
  if (!t || !todo.length) return 0;
  let n = 0;
  for (const x of allSections(t)) {
    if (!x.s.html) continue;
    let h = x.s.html;
    for (const [a, b] of todo) for (const v of new Set([a, esc(a)])) if (h.includes(v)) { n += h.split(v).length - 1; h = h.split(v).join(esc(b)); }
    x.s.html = h;
  }
  if (n) saveCustomTheme(projectId, t, { history: false });
  return n;
}

/** Les deux concepts proposés au client (thème sur mesure) et son choix. */
export const CONCEPTS_KEY = "syna.custom_concepts";
export type ConceptSet = { A: { design: unknown; theme: CustomTheme }; B: { design: unknown; theme: CustomTheme }; at: number; chosen?: "A" | "B" };
export function loadConcepts(projectId: string): (ConceptSet & { A: { design: import("./design").Design }; B: { design: import("./design").Design } }) | null {
  const c = readArtifact<ConceptSet>(projectId, CONCEPTS_KEY);
  return c && c.A?.theme && c.B?.theme ? c as never : null;
}
export function saveConcepts<T extends ConceptSet>(projectId: string, c: T): T {
  remember(projectId, { kind: "artifact", key: CONCEPTS_KEY, value: JSON.stringify(c), source: "local", origin: "system" });
  return c;
}

export function saveCustomTheme(projectId: string, theme: CustomTheme, opts: { history?: boolean; motif?: string } = {}): CustomTheme {
  const before = loadCustomTheme(projectId);
  if (before && opts.history !== false) pushHistory(projectId, before);
  const { motif: _avant, ...reste } = sansSonCatalogue(theme, before);
  const next: CustomTheme = { ...reste, rev: (before?.rev ?? 0) + 1, at: Date.now(), ...(opts.motif ? { motif: opts.motif } : {}) };
  remember(projectId, { kind: "artifact", key: THEME_KEY, value: JSON.stringify(next), source: "local", origin: "system" });
  return next;
}
function pushHistory(projectId: string, version: CustomTheme) {
  const tout = [...(readArtifact<CustomTheme[]>(projectId, HISTORY_KEY) ?? []), version], recentes = tout.slice(-HISTORY_MAX);
  // Quinze petites retouches n'effacent jamais le dernier travail de SINA (une version sans motif) : il reste en tête, le client peut toujours y revenir.
  const deSina = tout.findLast((v) => !v.motif), hist = deSina && !recentes.includes(deSina) ? [deSina, ...recentes.slice(1)] : recentes;
  remember(projectId, { kind: "artifact", key: HISTORY_KEY, value: JSON.stringify(hist), source: "local", origin: "system" });
}
/** Les versions gardées, de la plus ancienne à la plus récente. */
export const customThemeHistory = (projectId: string): CustomTheme[] => readArtifact<CustomTheme[]>(projectId, HISTORY_KEY) ?? [];
/** Point d'annulation : la version actuelle part dans l'historique (début d'un montage). */
export function pushCustomThemeHistory(projectId: string): void {
  const cur = loadCustomTheme(projectId);
  if (cur) pushHistory(projectId, cur);
}
/** Revient à la version d'avant (la dernière modification est annulée). */
export function undoCustomTheme(projectId: string): CustomTheme | null {
  const hist = readArtifact<CustomTheme[]>(projectId, HISTORY_KEY) ?? [];
  const prev = hist.pop();
  if (!prev) return null;
  remember(projectId, { kind: "artifact", key: HISTORY_KEY, value: JSON.stringify(hist), source: "local", origin: "system" });
  const cur = loadCustomTheme(projectId);
  const back = { ...prev, rev: (cur?.rev ?? prev.rev) + 1, at: Date.now() };
  remember(projectId, { kind: "artifact", key: THEME_KEY, value: JSON.stringify(back), source: "local", origin: "system" });
  return back;
}

/**
 * Toutes les sections du thème, avec leur place (page ou structure). Les pièces de la coque d'une page y sont, avant et
 * après les sections de leur page, à la place « coque de <clé> » et avec l'index -1 (elles ne sont pas dans la liste
 * des sections de la page) : elles s'écrivent, se lisent et se retouchent comme les autres.
 */
export function allSections(t: CustomTheme): { place: string; page?: CtPage; index: number; s: CtSection }[] {
  const out: { place: string; page?: CtPage; index: number; s: CtSection }[] = [];
  if (t.header) out.push({ place: "en-tête", index: 0, s: t.header });
  for (const page of t.pages) {
    if (page.coque?.header) out.push({ place: coquePlace(page.key), page, index: -1, s: page.coque.header });
    page.sections.forEach((s, index) => out.push({ place: page.key, page, index, s }));
    if (page.coque?.footer) out.push({ place: coquePlace(page.key), page, index: -1, s: page.coque.footer });
  }
  if (t.footer) out.push({ place: "pied de page", index: 0, s: t.footer });
  if (t.search) out.push({ place: "recherche", index: 0, s: t.search });
  (t.extras ?? []).forEach((s, index) => out.push({ place: "tout le site", index, s }));
  return out;
}
export const findSection = (t: CustomTheme, uid: string) => allSections(t).find((x) => x.s.uid === uid) ?? null;
/** Le tiroir de panier à tenue (« tn-panier-cote »), pièce de tout le site. */
export const DRAWER_ID = "tn-panier-cote";
/**
 * Le tiroir de panier d'un site : celui que SINA a posé sur tout le site ; sinon, quand le client a coché « panier sur
 * le côté » et que le site est à tenue (son en-tête l'est), le tiroir à tenue dans sa première façon.
 */
export function drawerOf(t: CustomTheme): CtSection | null {
  const placed = (t.extras ?? []).find((s) => s.id === DRAWER_ID);
  if (placed) return placed;
  return t.settings?.cart === "drawer" && !!t.header && !!tenueSection(t.header.id) && !!tenueSection(DRAWER_ID) ? { uid: "tiroir", id: DRAWER_ID } : null;
}

export type ThemeProblem = { level: "bloquant" | "à revoir"; text: string };

/**
 * Pages d'un thème sur mesure (décision du propriétaire du 9 novembre 2026 : « pour les thèmes sur mesure il faut créer
 * toutes les pages » ; aucun thème de départ, SINA monte le site de A à Z avec les meilleures sections pour le produit
 * ou le service). Chaque entrée : clés de page acceptées (la première est celle à employer) et ce que la page contient.
 */
export type SiteKind = {
  business: "products" | "services"; products: number; platform?: string;
  /** Genre de produit (sections « seulement pour ») : mode, thé, ou autre ; inconnu = aucune section réservée. */
  genre?: "mode" | "the" | null;
  /** Photos des produits (Fichiers) : seules à pouvoir revenir, sur la carte et la fiche de leur produit. */
  productPhotos?: string[];
  /** Images envoyées par le client (hors photos des fiches produits) : seules à pouvoir remplir une section de photos
   *  impossibles à inventer (photos de ses clients, ses biens). */
  clientImages?: number;
  /** Ses biens visibles qui ont leur photo (onglet Biens) : les pièces d'une agence les montrent elles-mêmes, avec leurs photos. */
  biensEnPhoto?: number;
};
/** Pages que la plateforme tient elle-même (Shopify : paiement et confirmation de commande), jamais dans le thème. */
export const platformOwnedPages = (k: SiteKind) => (k.platform ?? "shopify") === "shopify" ? [{ keys: ["commande", "checkout"], label: "Commande" }, { keys: ["merci", "confirmation"], label: "Commande confirmée" }] : [];
export function requiredPages(k: SiteKind): { keys: string[]; label: string }[] {
  const common = [
    { keys: ["home"], label: "Accueil" },
    { keys: ["about", "journal"], label: "À propos (l'histoire, la personne derrière)" },
    { keys: ["contact"], label: "Contact" },
    { keys: ["aide", "faq"], label: "Aide (questions, livraison, retours, suivi)" },
    { keys: ["legal"], label: "Informations légales (mentions, conditions, confidentialité, cookies)" },
    { keys: ["404"], label: "Page introuvable (404)" },
  ];
  if (k.business === "services") return [...common.slice(0, 1), { keys: ["prestations", "biens", "carte", "ateliers"], label: "Prestations et leurs tarifs (ou, selon le métier : les biens d'une agence, clé « biens » ; la carte d'un restaurant, clé « carte » ; les ateliers et leurs dates, clé « ateliers »)" }, { keys: ["reservation", "devis", "visite", "inscription"], label: "Prise de rendez-vous ou demande de devis (ou, selon le métier : demande de visite, clé « visite » ; réservation de table, clé « reservation » ; inscription, clé « inscription »)" }, ...common.slice(1)];
  return [
    common[0],
    ...(k.products > 1 ? [{ keys: ["shop"], label: "Boutique (tous les produits)" }] : []),
    { keys: ["product"], label: "Fiche produit" },
    { keys: ["cart"], label: "Panier" },
    // Shopify : le bouton du panier mène au paiement de Shopify, qui tient aussi la confirmation (remarque du propriétaire).
    ...(platformOwnedPages(k).length ? [] : [{ keys: ["commande"], label: "Commande" }, { keys: ["merci"], label: "Commande confirmée" }]),
    { keys: ["compte"], label: "Mon compte" },
    ...common.slice(1),
  ];
}
export const missingPages = (t: CustomTheme, k: SiteKind) => requiredPages(k).filter((r) => !t.pages.some((p) => r.keys.includes(p.key) || r.keys.some((x) => p.key.startsWith(`${x}-`))));

/**
 * Contrôle des règles de montage du propriétaire (gratuit, sans IA). « bloquant » : le thème n'est pas enregistré.
 * Avec le genre de site (produits ou services), une page obligatoire absente est bloquante.
 */
/**
 * Nombre minimal de sections (hors en-tête et pied de page). Depuis le 16 novembre 2026 (cahier « ordre et variété » :
 * « Il y a minimum 10 sections par page », « je parle de toutes les pages importantes pas que l'accueil ») : dix sur
 * l'accueil et la fiche produit, au lieu de 8 et 7.
 */
export const MIN_SECTIONS = { home: MIN_SECTIONS_IMPORTANTE, product: MIN_SECTIONS_IMPORTANTE } as const;

export function checkCustomTheme(t: CustomTheme, site?: SiteKind, /** Les pages que le site montre sans les enregistrer : un lien peut y mener. */ aussi: readonly string[] = []): ThemeProblem[] {
  const out: ThemeProblem[] = [];
  if (site) for (const m of missingPages(t, site)) out.push({ level: "bloquant", text: `page « ${m.label} » absente (clé ${m.keys[0]}) : un thème sur mesure a toutes ses pages` });
  if (site) for (const o of platformOwnedPages(site)) if (t.pages.some((p) => o.keys.includes(p.key))) out.push({ level: "bloquant", text: `page « ${o.label} » en trop : sur Shopify, le paiement et la confirmation de commande sont des pages de Shopify (le bouton du panier y mène), jamais des pages du thème` });
  const bad = (text: string) => out.push({ level: "bloquant", text });
  const warn = (text: string) => out.push({ level: "à revoir", text });
  // Pages pleines. L'accueil et la fiche produit (les deux pages qui avaient déjà un minimum bloquant, 8 et 7) : dix,
  // bloquant. Les autres pages importantes (prestations, collections, réalisations, à propos, contact, questions) : dix
  // aussi, mais « à revoir » seulement : la bibliothèque et le dossier d'un client ne permettent pas toujours dix
  // sections vraies sur un contact ou des questions, et rien ne doit pousser à remplir. Le contrôle de la conception
  // (ordre.ts) dit au concepteur quels moments de la partition restent libres.
  // Revu le 17 novembre 2026, après le module « partitions » (chaque moment du cahier a maintenant sa pièce) : ces
  // pages restent « à revoir ». Compté avec `piecesPossibles` (ordre.ts) : un service à domicile au dossier ordinaire
  // tient 5 pièces réelles sur le contact, 6 sur les questions et l'à-propos, 7 sur les réalisations ; une boutique
  // 3 à 4 sur le contact. Dix ne s'atteignent qu'avec des preuves et des faits que tous les clients n'ont pas : un
  // minimum bloquant pousserait à remplir.
  // Un site dessiné page par page (dessinees.ts) a la mesure de ses dessins validés : 8 sections au moins sur l'accueil, 7 sur la fiche d'un
  // produit (ses mots : « on garde 8 à 10 sections »). Le client les a vues ; les autres pages ont ce qu'il a validé.
  const dessine = t.methode === "dessin";
  if (site && dessine) for (const pg of t.pages) { const min = pg.key === "home" ? 8 : pg.key === "product" && pg.product ? 7 : 1; if (pg.sections.length < min) (pg.key === "home" ? bad : warn)(`« ${pg.label} » n'a que ${pg.sections.length} section(s) : au moins ${min}`); }
  if (site && !dessine) for (const pg of t.pages) {
    const kind = pageKind(pg.key, site.business);
    if (!kind || kind === "utilitaire" || pg.sections.length >= MIN_SECTIONS_IMPORTANTE) continue;
    if (kind === "accueil" || kind === "fiche") bad(`« ${pg.label} » n'a que ${pg.sections.length} section(s) : au moins ${MIN_SECTIONS_IMPORTANTE} (${kind === "accueil" ? "accueil" : "fiche produit"})`);
    else warn(`« ${pg.label} » n'a que ${pg.sections.length} section(s) : une page importante en a au moins ${MIN_SECTIONS_IMPORTANTE}, sans remplissage (${PAGE_KIND_LABEL[kind]})`);
  }
  const lib = (s: CtSection): LibSection | null => libSection(s.id);
  for (const x of allSections(t)) {
    const l = lib(x.s);
    if (!l) { bad(`section inconnue « ${x.s.id} » (${x.place})`); continue; }
    if (l.demoFrame) bad(`« ${l.title} » est une démonstration du catalogue (fausse fenêtre) : elle ne se pose pas dans un thème`);
    if (SCRIPT_DEMO_SECTIONS.has(l.id)) bad(`« ${l.title} » affiche des contenus fabriqués par le script de démonstration (produits ou questions de la démo), impossibles à réécrire pour la marque : choisis une autre section`);
    if (!inFamily(l, t.family)) bad(`« ${l.title} » est de la famille ${l.family} : jamais de mélange de familles dans un thème (famille du thème : ${t.family})`);
    const fake = FAKE_OFFER_SECTIONS[l.id];
    if (fake) bad(fake === "compte à rebours"
      ? `« ${l.title} » affiche un compte à rebours d'exemple (calculé depuis l'heure du visiteur) : jamais de fausse urgence, choisis une autre section`
      : `« ${l.title} » est une offre d'exemple en section à part : les vraies offres du client sont des fonctions du bloc d'achat « Produit vedette »`);
    // Shopify : le panier mène au paiement de Shopify ; aucune section de commande ni de confirmation dans le thème.
    if (site && platformOwnedPages(site).length && l.role === "commande") bad(`« ${l.title} » (${x.place}) : sur Shopify, la commande et sa confirmation sont des pages de Shopify, jamais des sections du thème`);
    // Sections du panier (barre de livraison offerte, mini-panier…) : seulement sur la page Panier (retour du propriétaire
    // du 11 novembre 2026 : « barre de livraison c'est que dans le panier »).
    if (l.role === "panier" && x.page && x.page.key !== "cart") bad(`« ${l.title} » (${x.place}) va seulement dans le panier : jamais sur une autre page`);
    // Sections « seulement pour » un genre de produit : jamais ailleurs (CLAUDE.md).
    const only = (l.tags ?? []).find((g) => g === "pour-mode" || g === "pour-the");
    if (site && only && (site.business === "services" || site.genre !== (only === "pour-mode" ? "mode" : "the"))) bad(`« ${l.title} » est réservée ${only === "pour-mode" ? "aux vêtements et accessoires de mode" : "aux thés et infusions"} : jamais sur un autre site`);
    // Photos impossibles à inventer honnêtement (photos de ses clients, ses biens) : jamais posée sans ses vraies photos
    // (décision du 10 novembre 2026 : aucune image ne reste vide ni avec la photo de démonstration).
    const authentic = site ? authenticSection(l.id, site.business) : null;
    const sesBiens = authentic === "tes biens" && (site?.biensEnPhoto ?? 0) > 0;
    if (site && authentic && !sesBiens && (site.clientImages ?? 0) < sectionPhotos(l.html).length) bad(`« ${l.title} » demande ${authentic} (photos impossibles à inventer) : jamais posée sans ses vraies photos`);
  }
  const shell = (s: CtSection | null, role: string, label: string, required: boolean) => {
    if (!s) { if (required) bad(`il manque ${label}`); return; }
    const l = lib(s);
    if (l && l.role !== role) bad(`« ${l.title} » n'est pas ${label}`);
  };
  shell(t.header, SHELL_ROLES.header, "un en-tête", true);
  shell(t.footer, SHELL_ROLES.footer, "un pied de page", true);
  shell(t.search, SHELL_ROLES.search, "une recherche plein écran", false);
  if (!t.pages.length) bad("aucune page");
  const keys = new Set<string>();
  let featuredHome = 0;
  for (const page of t.pages) {
    if (keys.has(page.key)) bad(`page « ${page.label} » en double`);
    keys.add(page.key);
    if (!page.sections.length) bad(`la page « ${page.label} » est vide`);
    // Coque propre à la page : seulement un en-tête à la place de l'en-tête, un pied de page à la place du pied.
    for (const [slot, role, label] of [["header", SHELL_ROLES.header, "un en-tête"], ["footer", SHELL_ROLES.footer, "un pied de page"]] as const) {
      const own = page.coque?.[slot], l = own ? lib(own) : null;
      if (l && l.role !== role) bad(`« ${l.title} » n'est pas ${label} : la coque de « ${page.label} » ne reçoit qu'un en-tête et un pied de page`);
    }
    const libs = page.sections.map(lib);
    libs.forEach((l, i) => {
      if (!l) return;
      if (([SHELL_ROLES.header, SHELL_ROLES.footer] as string[]).includes(l.role)) bad(`« ${l.title} » (${l.role}) ne se pose pas dans une page : il sert à tout le site`);
      const prev = libs[i - 1];
      // Deux parties dessinées qui se suivent ont chacune leur mise en page : le même genre ne veut rien dire d'elles.
      if (l.id === PARTIE) return;
      if (prev && prev.id === l.id) bad(`« ${l.title} » deux fois à la suite sur « ${page.label} »`);
      else if (prev && prev.role === l.role && l.role !== "mise en avant") warn(`deux sections « ${l.role} » à la suite sur « ${page.label} » (${prev.title}, ${l.title}) : jamais deux parties de même disposition à la suite`);
    });
    const ids = libs.filter((l) => l && l.id !== PARTIE).map((l) => l!.id);
    for (const id of new Set(ids)) if (ids.filter((x) => x === id).length > 1) bad(`« ${libSection(id)?.title} » deux fois sur « ${page.label} »`);
    const cards = libs.filter((l) => l && isCardSection(l));
    if (cards.length > 1) bad(`${cards.length} sections de cartes sur « ${page.label} » (${cards.map((l) => l!.title).join(", ")}) : une seule par page`);
    const featured = libs.map((l, i) => (l?.role === FEATURED_ROLE ? i : -1)).filter((i) => i >= 0);
    if (featured.length > 1) bad(`deux sections « Produit vedette » sur « ${page.label} »`);
    if (featured.length) {
      if (page.key === "home") featuredHome++;
      else if (/^product/.test(page.key)) { if (featured[0] !== 0) bad(`« Produit vedette » doit ouvrir la fiche produit « ${page.label} » (tout en haut)`); }
      else bad(`« Produit vedette » seulement en haut de la fiche produit, ou une fois sur l'accueil (pas sur « ${page.label} »)`);
    }
    const first = libs[0];
    if (page.key === "home" && first && first.role !== "ouverture" && first.id !== PARTIE) warn(`l'accueil commence par « ${first.title} » : l'ouverture de l'accueil est une grande photo pleine avec le titre dessus`);
  }
  if (featuredHome > 1) bad("plus d'une section « Produit vedette » sur l'accueil");
  // Liens : un bouton écrit pour le client ne mène jamais à une page que le site n'a pas.
  {
    const dead = deadLinks(t, aussi).filter((d) => allSections(t).find((x) => x.s.uid === d.uid)?.s.clientTexts);
    for (const d of dead.slice(0, 8)) warn(`« ${d.title} » (${d.place}) : le bouton « ${d.text} » mène à une page qui n'existe pas dans ce site (${d.to}) : donne-lui une page du site, ou retire-le`);
    if (dead.length > 8) warn(`${dead.length - 8} autre(s) bouton(s) vers une page qui n'existe pas`);
  }
  // Sections à tenue : un site les prend en entier (elles s'habillent à la marque ; les autres ont déjà leur allure).
  {
    const kinds = allSections(t).filter((x) => x.place !== "recherche").map((x) => ({ x, tenue: isTenueSection(lib(x.s)) }));
    const tenue = kinds.filter((k) => k.tenue).length;
    if (tenue && tenue < kinds.length) warn(`le site mélange ${tenue} section(s) à tenue et ${kinds.length - tenue} section(s) qui ont déjà leur allure (${kinds.filter((k) => !k.tenue).slice(0, 4).map((k) => lib(k.x.s)?.title ?? k.x.s.id).join(", ")}) : un site à tenue l'est en entier`);
    if (tenue && !t.tenue) warn("sections à tenue sans tenue choisie : la tenue par défaut s'applique (titres fins, boutons en pilule, cadres droits)");
  }
  // Essai Heure Dorée (9 novembre 2026) : pour atteindre 8 et 7 sections, SINA avait ajouté des sections « pour en
  // ajouter » : une offre par quantité (le client n'en a pas) et la même histoire du produit sur deux pages.
  const where = new Map<string, string>();
  for (const page of t.pages) for (const sec of page.sections) {
    const l = lib(sec);
    if (!l) continue;
    // Offres (lots, quantités, coffret) : fonctions du bloc d'achat « Produit vedette », jamais une section à part.
    if (l.role === "lot" && l.title !== "Complète ta commande") bad(`« ${l.title} » sur « ${page.label} » : les offres (lots, quantités, coffret) sont des fonctions du bloc d'achat « Produit vedette », jamais une section à part`);
    // Sections retirées de la banque par le propriétaire (revue du 10 novembre 2026) : à remplacer avant le montage.
    else if (RETIRED_SECTIONS[l.id]) bad(`« ${l.title} » sur « ${page.label} » : retirée de la banque, ${RETIRED_SECTIONS[l.id]}`);
    // Une section à tenue s'écrit pour chaque page (ses textes, ses photos, sa construction) : elle peut servir sur
    // plusieurs pages ; seul un contenu écrit identique sur deux pages est refusé.
    // Un site dessiné : ses parties portent les textes ; les pièces du Studio, elles, fonctionnent (demander une visite se fait de la fiche d'un bien comme de sa page).
    if (t.methode === "dessin" && l.id !== PARTIE) continue;
    if (isTenueSection(l)) {
      // La fiche de chaque produit reprend les parties vraies pour toute la marque (la fabrication, la livraison) : c'est voulu.
      const key = sec.html && !/^product/.test(page.key) ? `${l.id}\n${sec.html}` : null;
      if (key && where.has(key) && where.get(key) !== page.label) bad(`« ${l.title} » a le même contenu sur « ${where.get(key)} » et « ${page.label} » : chaque page a ses textes et ses photos`);
      else if (key) where.set(key, page.label);
    }
    else if (where.has(l.id) && where.get(l.id) !== page.label) bad(`« ${l.title} » sur « ${where.get(l.id)} » et « ${page.label} » : une même section sur deux pages répète ses textes et ses photos`);
    else where.set(l.id, page.label);
  }
  // Photos (exigence 6.13) : jamais deux fois la même, ni dans une page (deux sections) ni d'une page à l'autre ; seule
  // la photo d'un produit revient, sur sa carte et sa fiche. Une vraie photo (Fichiers) en double est bloquante ; une
  // photo d'exemple en double est à revoir (chaque emplacement reçoit sa propre photo au montage).
  const products = new Set((site?.productPhotos ?? []).map((id) => `fichier:${id}`));
  const seen = new Map<string, { page: string; uid: string }>(), fiches = new Set(t.pages.filter((p) => /^product/.test(p.key)).map((p) => p.label));
  for (const page of t.pages) for (const sec of page.sections) {
    for (const ph of sectionPhotos(sectionHtml(sec))) {
      const before = seen.get(ph);
      if (!before) { seen.set(ph, { page: page.label, uid: sec.uid }); continue; }
      if (products.has(ph) || (dessine && /^product/.test(page.key) && before.uid !== sec.uid && fiches.has(before.page))) continue;
      const where = before.page === page.label ? `deux fois sur « ${page.label} »` : `sur « ${before.page} » et « ${page.label} »`;
      if (ph.startsWith("fichier:")) bad(`la même photo ${where} : jamais une photo en double (sauf la photo d'un produit sur sa carte et sa fiche)`);
      else warn(`photo d'exemple ${ph} ${where} : chaque emplacement doit recevoir sa propre photo`);
    }
  }
  return out;
}

/** Ajoute, retire, déplace ou remplace une section (opérations de structure, sans IA). */
export type StructureOp =
  | { op: "add"; page: string; section: string; at?: number; construction?: string }
  | { op: "remove"; uid: string }
  | { op: "move"; uid: string; page?: string; at: number }
  | { op: "replace"; uid: string; section: string; construction?: string }
  | { op: "construction"; uid: string; construction: string }
  | { op: "tenue"; tenue: Tenue }
  /** Une fiche par produit : chaque produit du catalogue reçoit sa page, bâtie comme la fiche commune (à écrire ensuite). */
  | { op: "product_pages"; products: { handle: string; title: string }[] }
  /** Menu principal (null : celui écrit dans l'en-tête). */
  | { op: "menu"; menu: MenuItem[] | null }
  /** Section de tout le site (bandeau du haut, fenêtre) : posée, ou retirée par son uid. */
  | { op: "extra"; section?: string; uid?: string; construction?: string }
  | { op: "shell"; slot: "header" | "footer" | "search"; section: string | null; construction?: string }
  /** Coque propre à UNE page (page d'arrivée de publicité) : son en-tête ou son pied, à la place de ceux du site ; null la retire. */
  | { op: "page_shell"; page: string; slot: "header" | "footer"; section: string | null; construction?: string }
  | { op: "page"; key: string; label: string; at?: number }
  | { op: "drop_page"; key: string }
  | { op: "rename_page"; key: string; label: string }
  | { op: "layout"; uid: string; flip?: boolean; align?: "left" | "center"; frame?: "frame" | "full"; bg?: "light" | "soft" | "dark" }
  | { op: "settings"; buy?: Partial<Record<BuyOption, boolean>>; header?: { search?: boolean; account?: boolean; cart?: boolean }; cart?: "page" | "drawer" };

export function applyStructure(t: CustomTheme, ops: StructureOp[]): CustomTheme {
  const next: CustomTheme = JSON.parse(JSON.stringify(t));
  const pageOf = (key: string) => {
    const p = next.pages.find((x) => x.key === key);
    if (!p) throw new Error(`page « ${key} » introuvable (pages : ${next.pages.map((x) => x.key).join(", ")})`);
    return p;
  };
  const known = (id: string) => { if (!libSection(id)) throw new Error(`section « ${id} » absente de la bibliothèque`); return id; };
  const locate = (uid: string) => {
    for (const p of next.pages) { const i = p.sections.findIndex((s) => s.uid === uid); if (i >= 0) return { p, i }; }
    throw new Error(`section ${uid} introuvable dans les pages`);
  };
  /** Une pièce de la coque d'une page, par son uid. */
  const coque = (uid: string) => { for (const p of next.pages) for (const k of ["header", "footer"] as const) if (p.coque?.[k]?.uid === uid) return { c: p.coque, k }; return null; };
  for (const o of ops) {
    // Section à tenue : sa construction (celle demandée si elle existe, sinon la première).
    const made = (id: string, construction?: string): CtSection => { const c = validConstruction(known(id), construction); return { uid: newUid(), id, ...(c ? { construction: c } : {}) }; };
    if (o.op === "add") { const p = pageOf(o.page); p.sections.splice(o.at ?? p.sections.length, 0, made(o.section, o.construction)); }
    else if (o.op === "remove") { const { p, i } = locate(o.uid); p.sections.splice(i, 1); }
    else if (o.op === "move") { const { p, i } = locate(o.uid); const [s] = p.sections.splice(i, 1); const to = o.page ? pageOf(o.page) : p; to.sections.splice(Math.min(o.at, to.sections.length), 0, s); }
    else if (o.op === "replace") {
      const shell = (["header", "footer", "search"] as const).find((k) => next[k]?.uid === o.uid);
      const own = shell ? null : coque(o.uid);
      if (shell) next[shell] = made(o.section, o.construction);
      else if (own) own.c[own.k] = made(o.section, o.construction);
      else { const { p, i } = locate(o.uid); p.sections[i] = made(o.section, o.construction); }
    }
    else if (o.op === "shell") next[o.slot] = o.section ? made(o.section, o.construction) : null;
    else if (o.op === "page_shell") {
      const p = pageOf(o.page);
      if (o.section) {
        const role = libSection(known(o.section))!.role, want = SHELL_ROLES[o.slot];
        if (role !== want) throw new Error(`« ${o.section} » n'est pas ${o.slot === "header" ? "un en-tête" : "un pied de page"} (rôle « ${role} ») : la coque d'une page ne reçoit qu'un en-tête et un pied de page`);
        p.coque = { ...p.coque, [o.slot]: made(o.section, o.construction) };
      } else if (p.coque) { delete p.coque[o.slot]; if (!hasCoque(p)) delete p.coque; }
    }
    else if (o.op === "construction") {
      const shell = (["header", "footer", "search"] as const).find((k) => next[k]?.uid === o.uid);
      const own = coque(o.uid);
      const sec = shell ? next[shell]! : own ? own.c[own.k]! : (next.extras ?? []).find((s) => s.uid === o.uid) ?? (() => { const { p, i } = locate(o.uid); return p.sections[i]; })();
      if (!constructionsOf(sec.id).some((c) => c.key === o.construction)) throw new Error(`construction « ${o.construction} » inconnue pour cette section (possibles : ${constructionsOf(sec.id).map((c) => c.key).join(", ") || "aucune"})`);
      sec.construction = o.construction;
    }
    else if (o.op === "tenue") next.tenue = o.tenue;
    else if (o.op === "product_pages") {
      const tpl = next.pages.find((p) => p.key === "product");
      if (!tpl) throw new Error("aucune fiche produit à reprendre (page « product »)");
      const list = o.products.slice(0, MAX_PRODUCT_PAGES);
      if (list[0] && !tpl.product) tpl.product = list[0].handle;
      // Une fiche par produit : la première porte aussi le nom de SON produit dans la liste des pages (jamais « Fiche produit » à côté de « Besace… »).
      const first = list.find((x) => x.handle === tpl.product);
      if (first && list.length > 1 && GENERIC_PRODUCT_LABEL.test(tpl.label.trim()) && first.title.trim()) tpl.label = first.title.trim().slice(0, 40);
      // Le parcours repris pour une autre fiche parle de SON produit : le nom du premier est remplacé, son prix n'est pas recopié.
      const journeyFor = (title: string) => { if (!tpl.journey) return null; const from = first?.title.trim(); const j = from ? tpl.journey.replace(new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), title) : tpl.journey; return j.replace(/\d[\d\s.,]*\s?€/g, "son prix"); };
      let at = Math.max(...next.pages.map((p, i) => (/^product/.test(p.key) ? i : -1))) + 1;
      for (const pr of list) {
        if (next.pages.some((p) => p.product === pr.handle)) continue;
        const key = `product-${pr.handle}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 40).replace(/-+$/, "");
        if (next.pages.some((p) => p.key === key)) continue;
        // Même structure que la fiche commune (sections, constructions, intention) ; les textes sont à écrire pour CE produit.
        next.pages.splice(at++, 0, { key, label: pr.title.slice(0, 40) || key, product: pr.handle, ...(tpl.journey ? { journey: journeyFor(pr.title.trim() || key)! } : {}), sections: tpl.sections.map((s) => ({ uid: newUid(), id: s.id, ...(s.construction ? { construction: s.construction } : {}), ...(s.intent ? { intent: s.intent } : {}) })) });
      }
    }
    else if (o.op === "menu") { if (o.menu?.length) next.menu = o.menu; else delete next.menu; }
    else if (o.op === "extra") {
      if (o.uid) { const before = (next.extras ?? []).length; next.extras = (next.extras ?? []).filter((s) => s.uid !== o.uid); if (next.extras.length === before) throw new Error(`section ${o.uid} introuvable parmi les sections de tout le site`); }
      else if (o.section) {
        const g = tenueSection(known(o.section))?.group;
        if (g !== "bandeau" && g !== "partout") throw new Error(`« ${o.section} » n'est pas une section de tout le site (bandeau du haut ou fenêtre)`);
        if ((next.extras ?? []).some((s) => s.id === o.section)) throw new Error(`« ${o.section} » est déjà posée sur tout le site`);
        next.extras = [...(next.extras ?? []), made(o.section, o.construction)];
      }
    }
    else if (o.op === "page") { if (next.pages.some((p) => p.key === o.key)) throw new Error(`la page « ${o.key} » existe déjà`); next.pages.splice(o.at ?? next.pages.length, 0, { key: o.key, label: o.label, sections: [] }); }
    else if (o.op === "drop_page") { if (pageOf(o.key).suit) throw new Error(`« ${pageOf(o.key).label} » suit son catalogue : cette fiche part toute seule quand le produit n'y est plus`); next.pages = next.pages.filter((p) => p.key !== o.key); }
    else if (o.op === "rename_page") pageOf(o.key).label = o.label;
    else if (o.op === "layout") {
      const shell = (["header", "footer", "search"] as const).find((k) => next[k]?.uid === o.uid);
      const own = coque(o.uid);
      const sec = shell ? next[shell]! : own ? own.c[own.k]! : (() => { const { p, i } = locate(o.uid); return p.sections[i]; })();
      const { op: _op, uid: _uid, ...lay } = o;
      sec.layout = { ...sec.layout, ...lay };
    }
    else if (o.op === "settings") {
      const cur = next.settings ?? {};
      next.settings = { ...cur, ...(o.buy ? { buy: { ...cur.buy, ...o.buy } } : {}), ...(o.header ? { header: { ...cur.header, ...o.header } } : {}), ...(o.cart ? { cart: o.cart } : {}) };
    }
  }
  return next;
}

/** Remplace UN passage exact du HTML d'une section (texte désigné, photo) : il doit y être une seule fois. */
export function replaceOnce(html: string, find: string, replace: string): string {
  const i = html.indexOf(find);
  if (i < 0) throw new Error(`passage introuvable dans la section : « ${find.slice(0, 80)} »`);
  if (html.indexOf(find, i + find.length) >= 0) throw new Error(`passage présent plusieurs fois dans la section : « ${find.slice(0, 80)} » (préciser l'élément)`);
  return html.slice(0, i) + replace + html.slice(i + find.length);
}

/** Règles CSS d'une section : chaque sélecteur doit commencer par [data-ct="uid"] (rien ne déborde sur le reste). */
export function scopedCss(uid: string, css: string): string {
  const scope = `[data-ct="${uid}"]`;
  const clean = css.replace(/:scope\b/g, scope).replace(/<\/?style[^>]*>/gi, "");
  if (/@import|url\(\s*["']?(?:https?:|\/\/|javascript:)/i.test(clean)) throw new Error("feuille refusée : aucune ressource extérieure");
  if (/</.test(clean)) throw new Error("feuille refusée : balise dans le CSS");
  const rules = clean.match(/[^{}]+\{[^{}]*\}/g) ?? [];
  for (const r of rules) {
    const sel = r.slice(0, r.indexOf("{")).trim();
    if (sel.startsWith("@")) continue;
    for (const part of sel.split(",")) {
      if (!part.trim().startsWith(scope)) throw new Error(`règle hors de la section : « ${part.trim().slice(0, 80)} » (chaque sélecteur commence par ${scope} ou :scope)`);
      // Jamais vers les sections voisines (« :scope ~ section », « :scope + section ») ni par :has (audit du 10 novembre 2026).
      const rest = part.trim().slice(scope.length);
      if (/^\s*[~+]/.test(rest) || /:has\(/i.test(rest)) throw new Error(`règle hors de la section : « ${part.trim().slice(0, 80)} » (une section ne touche jamais ses voisines)`);
    }
    if (/position\s*:\s*fixed/i.test(r)) throw new Error("feuille refusée : position:fixed sortirait l'élément de sa section");
  }
  return clean.trim();
}
