/**
 * LE NOM MONTRÉ D'UN FICHIER (22 décembre 2026). Un client ouvrait ses fichiers et lisait « planche-A-markDark.png » ou
 * « recherche-1-<nom de l'outil>.png » : des noms écrits pour la machine. Chaque fichier créé par le Studio se présente ici par ce
 * qu'il est, d'après son rôle ; le nom enregistré ne change pas (d'autres parties s'en servent), et un fichier du client, ou
 * renommé par lui, garde le nom qu'il porte. La même règle pour l'écran, la recherche, le téléchargement et SINA.
 */
import { pick, type Lang } from "./i18n";

export interface FichierNomme { name: string; role?: string | null; kind?: string | null; origin?: string | null; meta?: unknown }
type Deux = readonly [fr: string, en: string];

const ROLES: Record<string, Deux> = {
  logo: ["Logo", "Logo"], "logo-svg": ["Logo, à agrandir sans perte", "Logo, scales without loss"], "logo-webp": ["Logo, format léger", "Logo, light format"],
  "logo-light": ["Logo pour fond sombre", "Logo for dark backgrounds"], "logo-light-svg": ["Logo pour fond sombre, à agrandir sans perte", "Logo for dark backgrounds, scales without loss"], "logo-light-webp": ["Logo pour fond sombre, format léger", "Logo for dark backgrounds, light format"],
  "logo-mono": ["Logo noir", "Black logo"], "logo-white": ["Logo blanc", "White logo"], "logo-small": ["Logo, petite taille", "Logo, small size"],
  "logo-horizontal": ["Logo en longueur", "Horizontal logo"], "logo-horizontal-svg": ["Logo en longueur, à agrandir sans perte", "Horizontal logo, scales without loss"],
  "logo-mark": ["Symbole seul", "Symbol only"], "logo-mark-svg": ["Symbole seul, à agrandir sans perte", "Symbol only, scales without loss"], "logo-mark-webp": ["Symbole seul, format léger", "Symbol only, light format"],
  "logo-proposal": ["Proposition de logo", "Logo proposal"], "logo-ai-full": ["Proposition de logo", "Logo proposal"], "logo-route-board": ["Planche d'une piste de logo", "Logo idea board"],
  "logo-v2": ["Logo dessiné", "Drawn logo"], "logo-v2-original": ["Logo, dessin d'origine", "Logo, original drawing"], "logo-v2-studio": ["Logo, dessin d'origine", "Logo, original drawing"], "logo-version": ["Une version du logo", "A logo version"],
  "logo-recherche": ["Planche de logos", "Logo sheet"], "logo-esquisse": ["Esquisse de logo", "Logo sketch"], "logo-esquisses": ["Tous les logos numérotés", "All the numbered logos"],
  favicon: ["Icône du site", "Website icon"], "favicon-32": ["Icône du site, petite", "Website icon, small"], "favicon-512": ["Icône du site, grande", "Website icon, large"], "social-avatar": ["Photo de profil pour les réseaux", "Social profile picture"],
  "brand-book": ["Charte de marque", "Brand guidelines"], "brand-book-page": ["Charte de marque, page", "Brand guidelines, page"], "brand-guide": ["Charte de marque, le texte", "Brand guidelines, the text"],
  "brand-envrai": ["La marque en situation", "The brand in real life"], "planche-en-vrai-brut": ["La marque en situation, dessin d'origine", "The brand in real life, original drawing"],
  "image-original": ["Image d'origine", "Original image"], "image-web": ["Photo du site", "Website photo"], site: ["Photo du site", "Website photo"],
  dessin: ["Dessin du site", "Website drawing"], mockup: ["Dessin du site", "Website drawing"], "dessin-capture": ["Photo d'écran du site", "Website screenshot"], "site-capture": ["Photo d'écran du site", "Website screenshot"],
  social: ["Publication", "Post"], "post-photo": ["Image de publication", "Post image"], "social-kit-sheet": ["Images pour les réseaux", "Social media images"], "social-kit-zip": ["Toutes les images pour les réseaux", "All the social media images"], ad: ["Publicité", "Ad"],
  video: ["Vidéo", "Video"], "video-poster": ["Image de la vidéo", "Video cover image"], "video-frame": ["Image tirée de la vidéo", "Video still"], subtitles: ["Sous-titres de la vidéo", "Video subtitles"], clip: ["Plan vidéo", "Video shot"], "ugc-frame": ["Image d'un plan vidéo", "Video shot image"],
  voice: ["Voix", "Voice"], music: ["Musique", "Music"], icon: ["Pictogramme", "Icon"], "direction-preview": ["Aperçu d'une direction", "Direction preview"], "product-ref": ["Photo du produit", "Product photo"], "theme-export": ["Fichiers du site", "Website files"],
  cutout: ["Photo détourée", "Cut-out photo"], "catalog-cutout": ["Photo détourée", "Cut-out photo"], "variant-cutout": ["Photo détourée", "Cut-out photo"],
  packshot: ["Photo sur fond uni", "Plain background photo"], "catalog-packshot": ["Photo sur fond uni", "Plain background photo"], "variant-packshot": ["Photo sur fond uni", "Plain background photo"],
  "catalog-original": ["Photo du produit", "Product photo"], "variant-original": ["Photo du produit", "Product photo"], "produit-essai": ["Image d'essai du produit", "Product trial image"],
  creation: ["Image créée avec SINA", "Image made with SINA"], "social-trial": ["Publication, premier essai", "Post, first try"], "social-kit": ["Image pour les réseaux", "Social media image"], "planche-refusee": ["Planche écartée", "Rejected board"], "theme-import": ["Thème importé", "Imported theme"],
  scene: ["Scène", "Scene"], banner: ["Bannière", "Banner"], detail: ["Détail", "Detail"], lifestyle: ["Photo d'ambiance", "Lifestyle photo"], ambiance: ["Photo d'ambiance", "Lifestyle photo"],
};

/** Le genre d'un média, dit comme partout ailleurs (undefined si on ne le connaît pas). */
export const nomDuRole = (role: string | null | undefined, lang: Lang = "fr"): string | undefined => { const r = ROLES[role ?? ""]; return r && pick(lang, r[0], r[1]); };

/** Les morceaux d'une planche de marque, tels que le Studio les nomme (planche-A-markDark.png). */
const MORCEAUX: Record<string, Deux> = {
  logo: ["logo", "logo"], mark: ["symbole", "symbol"], markDark: ["symbole pour fond sombre", "symbol for dark backgrounds"], hero: ["grande scène", "main scene"], object: ["objet de la marque", "brand object"],
  signs: ["signes de la marque", "brand signs"], site: ["écran du site", "website screen"], publications: ["publications", "posts"],
};
const FORMATS: Record<string, Deux> = { "9x16": ["en hauteur", "tall"], "4x5": ["portrait", "portrait"], "2x3": ["portrait", "portrait"], "1x1": ["carré", "square"], "16x9": ["en largeur", "wide"], "3x2": ["en largeur", "wide"], "1.91x1": ["en largeur", "wide"] };
const RESEAUX: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", pinterest: "Pinterest", linkedin: "LinkedIn", google: "Google", meta: "Facebook et Instagram", snapchat: "Snapchat", youtube: "YouTube" };
const VIDEOS: Record<string, Deux> = { social_content: ["Vidéo pour les réseaux", "Social video"], ad: ["Vidéo publicitaire", "Video ad"], product_demo: ["Vidéo du produit", "Product video"], product_ad: ["Vidéo publicitaire", "Video ad"] };

const EXTENSION = /\.(png|jpe?g|webp|gif|avif|svg|mp4|mov|webm|wav|mp3|m4a|srt|vtt|pdf|zip|md|txt|json|csv|html)$/i;
/** Un nom écrit par une machine : aucun espace, des tirets ou un seul mot, une extension. */
const deMachine = (n: string) => EXTENSION.test(n) && !/\s/.test(n);
/** Le nom sans ce qui ne dit rien au client : extension, date chiffrée, essai, outil, format. */
const nettoyer = (n: string) => n.replace(EXTENSION, "").replace(/(?:-|_)m[a-z0-9]{7}(?=$|-)/, "").replace(/-(?:ia|ai|brute?|original|essai-\d+|retouche|web|poster)(?=$|-)/g, "").replace(/-\d+(?:\.\d+)?x\d+(?=$|-)/g, "").replace(/[-_]+/g, " ").trim();
const majuscule = (t: string) => t.replace(/^./u, (c) => c.toUpperCase());
const numero = (n: string) => n.replace(EXTENSION, "").match(/(?:^|-)(\d{1,3})(?:-(?:sans-fond|brut|image|couleurs|ameliore|planche))*$/)?.[1] ?? null;

/** Un visuel ou une vidéo monté dans le Studio n'a pas de nom à lui : on dit ce que c'est et sa forme, jamais sa référence technique. */
export function nomDuMontage(genre: "publicite" | "video", cle: string, forme: string | null | undefined, lang: Lang = "fr"): string {
  if (genre === "video") return pick(lang, `Vidéo ${forme ?? ""}`, `Video ${forme ?? ""}`).trim();
  return cle.startsWith("post:") ? pick(lang, "Visuel d'une publication", "Post design") : pick(lang, `Publicité ${forme ?? ""}`, `Ad ${forme ?? ""}`).trim();
}

/** Le client a-t-il choisi ce nom lui-même (fichier renommé) ? */
const renomme = (meta: unknown): boolean => {
  if (!meta) return false;
  if (typeof meta === "string") return meta.includes('"nomDuClient":true');
  return (meta as { nomDuClient?: boolean }).nomDuClient === true;
};

/** Ce que l'écran, la recherche et SINA disent d'un fichier. Un fichier apporté par le client garde son nom, mot pour mot. */
export function nomMontre(a: FichierNomme, lang: Lang = "fr"): string {
  const t = (x: Deux) => pick(lang, x[0], x[1]), n = a.name, role = a.role ?? "";
  if (a.origin !== "generated" || renomme(a.meta)) return n;
  // Déjà une phrase (« Publicité Ce soir, on dîne au marché.jpg ») : il ne manque que de retirer l'extension.
  if (!deMachine(n)) return n.replace(EXTENSION, "").trim() || n;
  const nu = n.replace(EXTENSION, ""), recadree = nu.match(/^(.+)-(?:recadree|cropped)$/);
  if (recadree) return nomMontre({ ...a, name: recadree[1] + n.slice(nu.length) }, lang) + pick(lang, ", recadrée", ", cropped");
  const piece = nu.match(/^planche-([A-Z])-([A-Za-z]+)(\d)?(-brute)?$/);
  if (piece) {
    const quoi = piece[2] === "post" ? pick(lang, `publication ${Number(piece[3] ?? 0) + 1}`, `post ${Number(piece[3] ?? 0) + 1}`) : MORCEAUX[piece[2]] ? t(MORCEAUX[piece[2]]) : nettoyer(piece[2]);
    return pick(lang, `Planche ${piece[1]}, ${quoi}`, `Board ${piece[1]}, ${quoi}`) + (piece[4] ? pick(lang, ", dessin d'origine", ", original drawing") : "");
  }
  if (/^planche-de-marque-([A-Z])/.test(nu)) return pick(lang, `Planche de marque ${nu[18]}`, `Brand board ${nu[18]}`);
  if (role === "brand-board") {
    const e = nu.match(/^logo-(?:esquisse-)?(\d+)/), sansFond = /sans-fond/.test(nu), couleurs = /couleurs/.test(nu);
    if (e) return pick(lang, `Logo ${e[1]}${couleurs ? ", aux couleurs de la marque" : ""}${sansFond ? ", sans fond" : ""}`, `Logo ${e[1]}${couleurs ? ", in the brand colours" : ""}${sansFond ? ", no background" : ""}`);
    if (/clair/.test(nu)) return t(ROLES["logo-light"]);
    return pick(lang, "Planche de marque", "Brand board");
  }
  if (role === "logo-esquisse" && /ameliore/.test(nu)) { const e = nu.match(/^logo-(\d+)-le-(\d+)/); if (e) return pick(lang, `Logo ${e[1]}, d'après le ${e[2]}`, `Logo ${e[1]}, based on ${e[2]}`); }
  if (role === "logo-recherche") { const e = nu.match(/^recherche-(\d+)/); return t(ROLES[role]) + (e ? pick(lang, `, recherche ${e[1]}`, `, search ${e[1]}`) : ""); }
  if (role === "logo-mark" || role === "logo-mark-svg") { if (/simplif/.test(nu)) return pick(lang, "Logo simplifié", "Simplified logo") + (role.endsWith("svg") ? pick(lang, ", à agrandir sans perte", ", scales without loss") : ""); }
  const format = FORMATS[nu.match(/(?:^|-)(\d+(?:\.\d+)?x\d+)(?=$|-)/)?.[1] ?? ""], enFormat = format ? `, ${t(format)}` : "";
  const reseau = RESEAUX[nu.match(new RegExp(`(?:^|-)(${Object.keys(RESEAUX).join("|")})(?=$|-)`))?.[1] ?? ""] ?? "";
  if (role === "social" || role === "ad") return t(ROLES[role]) + (reseau ? ` ${reseau}` : "") + enFormat;
  const video = nu.match(/^video-([a-z_]+)-\d/);
  if (video && (role === "video" || !role)) return t(VIDEOS[video[1]] ?? ROLES.video) + enFormat;
  if (role === "subtitles") return t(ROLES.subtitles) + (/\.vtt$/i.test(n) ? pick(lang, ", pour le web", ", for the web") : "");
  if (role === "dessin-capture" || role === "site-capture") return t(ROLES[role]) + (/mobile|telephone|phone/.test(nu) ? pick(lang, ", sur téléphone", ", on a phone") : /desktop|ordinateur/.test(nu) ? pick(lang, ", sur ordinateur", ", on a computer") : "");
  // Le nom d'un produit reste lisible : « Photo détourée, bol en grès ».
  if (/(cutout|packshot)$/.test(role)) { const produit = nettoyer(nu.replace(/-(?:detoure|cutout|packshot|sans-fond|entier|whole)\b.*$/, "")); return t(ROLES[role]) + (produit && produit.length > 2 && !/^photo$/i.test(produit) ? `, ${produit}` : ""); }
  const fixe = ROLES[role];
  if (fixe) { const k = ["brand-book-page", "logo-esquisse", "brand-envrai", "clip", "ugc-frame", "voice", "scene", "lifestyle", "ambiance", "site", "logo-version"].includes(role) ? numero(n) : null; return t(fixe) + (k ? ` ${k}` : "") + enFormat; }
  return majuscule(nettoyer(nu)) || n;
}

/** Le nom du fichier téléchargé : le même, toujours avec son extension (`rangement` : son adresse dans le Studio), sans signe refusé par un ordinateur. */
export function nomAuTelechargement(a: FichierNomme, lang: Lang = "fr", rangement = ""): string {
  const montre = nomMontre(a, lang), ext = (a.name.match(EXTENSION) ?? rangement.match(EXTENSION))?.[0].toLowerCase() ?? "";
  if (EXTENSION.test(montre)) return montre;
  return montre.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 150) + ext;
}
