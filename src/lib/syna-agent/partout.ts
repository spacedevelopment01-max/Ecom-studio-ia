/**
 * TOUT EST RELIÉ (22 décembre 2026). Le propriétaire : « elle doit savoir que si le client veut un prix pour un produit et
 * ben qu'elle doit modifier toute la publicité à côté ». Un prix, un nom, une adresse, un numéro : quand un fait change, tout
 * ce qui l'écrivait encore à l'ancienne façon se retrouve ici, avec la correction exacte déjà prête.
 *
 *  - `chercherPartout` : chaque endroit où l'ancienne valeur se lit (site, fiches, publications, publicités, vidéos, articles),
 *    l'extrait avant et après, ce qui est sûr et ce qui demande un œil ; à part, ce que personne ne peut corriger d'ici (déjà
 *    publié, gravé dans une image) et ce qu'il faudra refaire.
 *  - `editsPartout` : les corrections précises, que `studio.apply` montre sur une seule carte et enregistre d'un bloc.
 *
 * Rien n'est modifié en silence, rien n'est écrit par une IA : la même valeur, au même endroit, dans la même tournure.
 */
import { z } from "zod";
import { all, json, one } from "../db";
import { L, uiLang } from "../i18n-server";
import { nomDuMontage } from "../nom-de-fichier";
import { listProducts, type StudioProduct } from "../products/catalog";
import { currentTheme, loadProject, type Project } from "../projects";
import type { AdDocument, Layer } from "../ad-doc/types";
import type { VideoDocument } from "../video-v2/types";
import { strategyVisibilitySql } from "../marketing-strategy/visibility";
import type { TemplateJson, ThemeSpec } from "../theme/spec";
import { allSections, loadCustomTheme, sectionHtml, type CustomTheme } from "./custom-theme/theme";
import { readCalendar } from "./calendar";
import { faitsChanges, laisserLesFaits, montantsDe, type FaitChange } from "../faits-changes";
import { annoncesLibres } from "../campaigns/reunir";
import { DERNIERE_VERSION } from "../library";
import { textesDeLImage } from "../media/textes-graves";
import { pricePattern } from "./price-impact";
import { project } from "./tools/common";
import type { AgentTool } from "./types";

const cle = z.string().trim().min(1).max(100);
const montant = z.number().min(0).max(1_000_000).multipleOf(0.01);
const valeur = z.string().trim().min(2).max(400);
export const faitSchema = z.discriminatedUnion("quoi", [
  z.object({ quoi: z.literal("prix"), produit: cle.optional(), prestation: cle.optional(), ancien: montant, nouveau: montant }).strict(),
  z.object({ quoi: z.literal("texte"), ancien: valeur, nouveau: valeur }).strict(),
]);
export type Fait = z.infer<typeof faitSchema>;

/** Les corrections écrites par ce module (jamais par le modèle) : elles rejoignent les autres dans `studio.apply`. */
export const editsDePartout = [
  z.object({ kind: z.literal("texte_publication"), postId: cle, title: z.string().max(200).optional(), caption: z.string().max(12000).optional(), hashtags: z.string().max(500).optional() }).strict(),
  z.object({ kind: z.literal("texte_article"), articleId: cle, title: z.string().max(200).optional(), excerpt: z.string().max(4000).optional(), bodyHtml: z.string().max(400_000).optional(), metaTitle: z.string().max(400).optional(), metaDescription: z.string().max(800).optional() }).strict(),
  z.object({ kind: z.literal("texte_campagne"), campagneId: cle, textes: z.record(z.string().regex(/^\d{1,2}\.(primary|headline|hook|description)$/), z.string().max(6000)) }).strict(),
  z.object({ kind: z.literal("texte_publicite"), annonce: cle, textes: z.partialRecord(z.enum(["primary", "headline", "description"]), z.string().max(6000)) }).strict(),
  z.object({ kind: z.literal("texte_site"), uids: z.array(cle).min(1).max(200), fait: faitSchema }).strict(),
  z.object({ kind: z.literal("texte_theme"), ou: z.array(z.string().min(1).max(200)).min(1).max(300), fait: faitSchema }).strict(),
] as const;
export type EditDePartout = z.infer<(typeof editsDePartout)[number]>;
type EditConnu =
  | { kind: "visual"; docKey: string; ops: { op: "text"; id: string; text: string }[] }
  | { kind: "video"; docKey: string; ops: ({ op: "text"; clipId: string; layerId: string; text: string } | { op: "subtitle_text"; cueId: string; text: string })[] }
  | { kind: "product"; productId: string; title?: string; descriptionHtml?: string; seoTitle?: string; seoDescription?: string }
  | { kind: "service"; serviceId: string; description: string };
export type Edit = EditDePartout | EditConnu;

export type Extrait = { avant: string; apres: string };
export type Endroit = {
  cle: string; module: "site" | "catalogue" | "publications" | "publicités" | "vidéos" | "blog";
  nom: string; etat?: string; date?: string; lien: string;
  /** Vrai : c'est bien ce fait-là. Faux : le même montant ou les mêmes mots, mais quelqu'un doit regarder (`doute` dit pourquoi). */
  sur: boolean; doute?: string; extraits: Extrait[]; edit: Edit;
};
export type Partout = {
  fait: Fait; sujet: string; endroits: Endroit[];
  /** Le fait est gravé dans une image : elle est à refaire (création payante, avec sa carte). */
  aRefaire: { assetId: string; nom: string; postId?: string; /** Ce qui est dessiné aujourd'hui, et ce qui doit l'être. */ textes: Extrait[] }[];
  /** Ce qui ne se corrige pas d'ici, dit tel quel. */
  aSavoir: string[];
};

/* ---------- La valeur, dans la même tournure ---------- */

/** « 24 € » → « 29 € », « 24,00€ » → « 29,00€ », « €24.00 » → « €29.90 », « 1 490 € » → « 1 590 € ». */
export function ecrirePrix(modele: string, centimes: number): string {
  const lu = /\d(?:[\d.,\s\u00a0\u202f]*\d)?/.exec(modele)?.[0];
  if (!lu) return modele;
  const decimales = /([.,])\d{1,2}$/.exec(lu);
  const virgule = decimales?.[1] ?? (/^\s*(?:€|EUR|\$|£)/i.test(modele) ? "." : ",");
  const milliers = /\d([ \u00a0\u202f])\d{3}/.exec(lu)?.[1] ?? (/\d{4}/.test(lu) ? "" : "\u00a0");
  const reste = centimes % 100;
  return modele.replace(lu, String(Math.floor(centimes / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, milliers) + (reste || decimales ? virgule + String(reste).padStart(2, "0") : ""));
}

type Applique = { texte: string; extraits: Extrait[]; /** Trouvé, mais laissé exprès (« au lieu de 24 € »). */ gardes: number };
export type Regle = {
  appliquer: (texte: string) => Applique;
  /** Ce texte parle-t-il bien de ce fait ? (null : oui) */
  doute: (texte: string, handle?: string) => string | null;
  /** Ce qui se lit dans une image connue du Studio. */
  dans: (texte: string) => boolean;
  /** Liens mailto: et tel: d'une page. */
  lien?: (href: string) => string;
};

const echappe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const mot = (s: string) => new RegExp(`(?<![\\p{L}\\p{N}])${echappe(s.trim()).replace(/\s+/g, "[\\s\\u00a0\\u202f]+")}(?![\\p{L}\\p{N}])`, "iu");
/** Un ancien prix affiché exprès : il raconte une baisse, il ne se corrige pas. */
const EXPRES = /(?:au lieu d[eu]|ancien(?:ne)? (?:prix|tarif)|prix barré|barré à?|avant|était (?:à|de)|valeur(?: de)?|instead of|was|previously)\s*:?\s*$/iu;
/** Une promotion peut garder l'ancien montant exprès : quelqu'un regarde. */
const PROMOTION = /promo(?:tion)?s?\b|soldes?\b|offre (?:limitée|spéciale|de lancement|du moment)|remises?\b|réductions?\b|black friday|vendredi noir|limited offer|discount|\bsale\b/iu;
const autour = (t: string, debut: number, fin: number, dedans: string) => {
  const g = t.slice(Math.max(0, debut - 46), debut), d = t.slice(fin, fin + 46);
  const net = (x: string) => x.replace(/[\s\u00a0\u202f]+/g, " ");
  return (debut > 46 ? "…" : "") + net(debut > 46 ? g.replace(/^\S*\s/, "") : g) + dedans + net(fin + 46 < t.length ? d.replace(/\s\S*$/, "") : d) + (fin + 46 < t.length ? "…" : "");
};
function parMotif(motif: RegExp, nouveau: (lu: string) => string, garde?: RegExp): Regle["appliquer"] {
  const g = new RegExp(motif.source, motif.flags.includes("g") ? motif.flags : motif.flags + "g");
  return (texte) => {
    const extraits: Extrait[] = [];
    let gardes = 0;
    const apres = texte.replace(g, (lu: string, ...reste: unknown[]) => {
      const ou = reste.find((x): x is number => typeof x === "number") ?? 0;
      if (garde?.test(texte.slice(Math.max(0, ou - 28), ou))) { gardes++; return lu; }
      const n = nouveau(lu);
      if (n !== lu) extraits.push({ avant: autour(texte, ou, ou + lu.length, lu), apres: autour(texte, ou, ou + lu.length, n) });
      return n;
    });
    return { texte: apres, extraits, gardes };
  };
}

const chiffres = (t: string) => t.replace(/\D/g, "");
/** Un numéro s'écrit de dix façons ; il se remplace dans celle où il est lu (« 06… » ou « +33 6… »). */
function regleTelephone(ancien: string, nouveau: string): Regle {
  const national = (t: string) => { const c = chiffres(t); return c.startsWith("33") && c.length === 11 ? "0" + c.slice(2) : c; };
  const a = national(ancien), n = national(nouveau), sep = "[\\s\\u00a0\\u202f.\\-]?";
  const suite = a.slice(1).split("").join(sep);
  const motif = new RegExp(`(?<!\\d)(?:0${sep}|\\+33${sep}(?:\\(0\\)${sep})?|0033${sep})${suite}(?!\\d)`, "g");
  const ecrire = (lu: string) => {
    if (/^(?:\+33|0033)/.test(lu)) return `+33 ${n.slice(1).replace(/^(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5")}`;
    return /^\d+$/.test(lu) ? n : nouveau;
  };
  const appliquer = parMotif(motif, ecrire);
  return { appliquer, doute: () => null, dans: (t) => new RegExp(motif.source).test(t), lien: (h) => (/^tel:/i.test(h) && national(h.slice(4)) === a ? `tel:${h.includes("+33") ? "+33" + n.slice(1) : n}` : h) };
}

/** Un nom, une adresse, une phrase : la même suite de mots, avec ses majuscules à elle. */
function regleTexte(ancien: string, nouveau: string): Regle {
  if (/^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(ancien)) {
    const motif = new RegExp(`(?<![\\w.+-])${echappe(ancien)}(?![\\w-])`, "gi");
    return { appliquer: parMotif(motif, () => nouveau), doute: () => null, dans: (t) => new RegExp(motif.source, "i").test(t), lien: (h) => (h.toLowerCase().startsWith(`mailto:${ancien.toLowerCase()}`) ? `mailto:${nouveau}${h.slice(7 + ancien.length)}` : h) };
  }
  if (/^[+\d][\d\s\u00a0\u202f.()-]{8,}$/.test(ancien) && [10, 11].includes(chiffres(ancien).length) && /\d{9}/.test(chiffres(nouveau))) return regleTelephone(ancien, nouveau);
  const corps = (x: string) => echappe(x).replace(/\s+/g, "[\\s\\u00a0\\u202f]+").replace(/['’]/g, "['’]");
  const formes = [...new Set([ancien, ancien.toLocaleUpperCase("fr-FR"), ...(ancien === ancien.toLocaleLowerCase("fr-FR") ? [ancien.charAt(0).toLocaleUpperCase("fr-FR") + ancien.slice(1)] : [])])];
  const motif = new RegExp(`(?<![\\p{L}\\p{N}])(?:${formes.map(corps).join("|")})(?![\\p{L}\\p{N}])`, "gu");
  const ecrire = (lu: string) => (lu.length > 1 && lu === lu.toLocaleUpperCase("fr-FR") && lu !== lu.toLocaleLowerCase("fr-FR") && ancien !== ancien.toLocaleUpperCase("fr-FR") ? nouveau.toLocaleUpperCase("fr-FR")
    : ancien === ancien.toLocaleLowerCase("fr-FR") && lu.charAt(0) !== ancien.charAt(0) ? nouveau.charAt(0).toLocaleUpperCase("fr-FR") + nouveau.slice(1) : nouveau);
  // Le nouveau contient l'ancien (« Fil » → « Fil d'Or ») : ce qui est déjà juste ne se corrige pas deux fois.
  const deja = nouveau.toLocaleLowerCase("fr-FR").includes(ancien.toLocaleLowerCase("fr-FR")) ? mot(nouveau) : null;
  const brut = parMotif(motif, ecrire);
  return {
    appliquer: (t) => (deja?.test(t) ? { texte: t, extraits: [], gardes: 0 } : brut(t)),
    doute: () => (ancien.length < 4 ? L("mots très courts : à relire", "very short words: check") : null),
    dans: (t) => new RegExp(motif.source, "u").test(t) && !deja?.test(t),
  };
}

/** « Tapis de yoga rose poudré » se dit « le tapis » dans une publication : le mot qui le désigne, s'il ne désigne que lui. */
const MOTS_VIDES = new Set(["offre", "offres", "prix", "tarif", "tarifs", "produit", "produits", "service", "services", "notre", "votre", "avec", "pour", "sans", "dans", "tout", "toute", "tous", "nouveau", "nouvelle", "petit", "petite", "grand", "grande", "the", "with", "our", "your"]);
const enTete = (titre: string) => titre.match(/\p{L}{4,}/gu)?.find((x) => !MOTS_VIDES.has(x.toLowerCase())) ?? "";
const motNu = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[sx]$/, "");
const designe = (x: string) => new RegExp(`(?<![\\p{L}\\p{N}])${echappe(x.replace(/[sx]$/i, ""))}(?:s|x|es)?(?![\\p{L}\\p{N}])`, "iu");

function reglePrix(p: Project, produits: StudioProduct[], f: Extract<Fait, { quoi: "prix" }>): Regle & { nom: string; handle?: string; /** Rien d'autre n'était à ce prix. */ unique: boolean; /** Ce texte parle d'un autre de ses produits. */ dunAutre: (texte: string) => boolean } {
  const produit = produits.find((x) => x.id === f.produit), prestation = p.services.services.find((s) => s.key === f.prestation);
  const devise = produit?.data.currency ?? "EUR", avant = Math.round(f.ancien * 100), apres = Math.round(f.nouveau * 100);
  const motif = pricePattern(avant, devise), nom = produit?.data.title ?? prestation?.name ?? "";
  // Les autres produits au même ancien prix : si leur nom est dans le même texte, on ne sait plus de qui on parle.
  const autres = produits.filter((x) => x.id !== produit?.id && x.status !== "archived" && [x.data.price, ...x.variants.map((v) => v.price)].includes(avant)).map((x) => x.data.title).filter((t) => t.trim().length >= 3);
  const autresPrestations = p.services.services.filter((s) => s.key !== prestation?.key && pricePattern(avant, devise).test(s.price ?? "")).map((s) => s.name).filter((t) => t.trim().length >= 3);
  const freres = [...(produit || !prestation ? autres : []), ...(prestation ? autresPrestations : [])];
  const seul = !freres.length;
  const titres = [...produits.filter((x) => x.id !== produit?.id && x.status !== "archived").map((x) => x.data.title), ...p.services.services.filter((s) => s.key !== prestation?.key).map((s) => s.name)];
  const tete = enTete(nom), sien = tete && !titres.some((t) => (t.match(/\p{L}{4,}/gu) ?? []).some((x) => motNu(x) === motNu(tete))) ? designe(tete) : null, voisins = titres.map(enTete).filter(Boolean).map(designe);
  /** Dans la phrase même du montant, son mot à lui et celui d'aucun autre ; un montant de livraison n'est pas son prix. */
  const parSonMot = (t: string) => {
    const phrases = sien ? t.split(/(?<=[.!?…])\s+|\n+/).filter((x) => motif.test(x)) : [];
    return phrases.length > 0 && phrases.every((x) => sien!.test(x) && !voisins.some((v) => v.test(x)) && !/livraison|frais de port|port offert|shipping|delivery/i.test(x));
  };
  return {
    nom, handle: produit?.handle, unique: seul,
    dunAutre: (t) => titres.some((x) => x.trim().length >= 3 && mot(x).test(t)) || voisins.some((v) => v.test(t)),
    appliquer: parMotif(motif, (lu) => ecrirePrix(lu, apres), EXPRES),
    dans: (t) => motif.test(t),
    doute(t, handle) {
      if (handle && produit && handle !== produit.handle) return L("la page d'un autre produit", "another product's page");
      if (PROMOTION.test(t)) return L("une promotion : ce prix est peut-être voulu", "a promotion: this price may be intended");
      const frere = freres.find((x) => mot(x).test(t));
      if (frere) return L(`« ${frere} » est au même prix dans ce texte`, `“${frere}” has the same price in this text`);
      if ((handle && handle === produit?.handle) || (nom.trim().length >= 3 && mot(nom).test(t)) || parSonMot(t)) return null;
      return seul && produits.filter((x) => x.status !== "archived").length + p.services.services.length <= 1 ? null
        : L(`le montant est le même, mais « ${nom || "ce tarif"} » n'est pas nommé`, `same amount, but “${nom || "this price"}” is not named`);
    },
  };
}
export function regleDuFait(p: Project, f: Fait, produits = listProducts(p.id)): Regle & { nom?: string; handle?: string; unique?: boolean; dunAutre?: (texte: string) => boolean } {
  return f.quoi === "prix" ? reglePrix(p, produits, f) : regleTexte(f.ancien, f.nouveau);
}

/* ---------- Dans une page ---------- */

const ENTITES: [RegExp, string][] = [[/&nbsp;|&#160;|&#xa0;/gi, "\u00a0"], [/&#8239;/g, "\u202f"], [/&euro;|&#8364;/gi, "€"], [/&#39;|&apos;|&rsquo;|&#8217;/gi, "’"], [/&quot;/gi, "\""], [/&lt;/gi, "<"], [/&gt;/gi, ">"], [/&amp;/gi, "&"]];
const lire = (t: string) => ENTITES.reduce((s, [de, a]) => s.replace(de, a), t);
const ecrire = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const LUS = /\b(alt|title|aria-label|placeholder|content)\s*=\s*("([^"]*)"|'([^']*)')/gi;

/** Le même remplacement dans une page : seulement ce qui se lit (textes, descriptions d'images, liens de contact), jamais le code. */
export function appliquerHtml(html: string, r: Regle): Applique {
  const extraits: Extrait[] = [];
  let gardes = 0, muet: string | null = null;
  const passe = (t: string, ecrit: (x: string) => string) => {
    const lu = lire(t), a = r.appliquer(lu);
    extraits.push(...a.extraits); gardes += a.gardes;
    return a.texte === lu ? t : ecrit(a.texte);
  };
  const texte = html.split(/(<!--[\s\S]*?-->|<[^>]*>)/).map((x, i) => {
    if (i % 2 === 0) return muet || !x.trim() ? x : passe(x, ecrire);
    const balise = /^<(\/?)([a-z][\w-]*)/i.exec(x);
    if (!balise) return x;
    const nom = balise[2].toLowerCase();
    if (["script", "style", "template", "noscript"].includes(nom)) { muet = balise[1] ? (muet === nom ? null : muet) : /\/>$/.test(x) ? muet : muet ?? nom; return x; }
    if (muet) return x;
    const y = x.replace(LUS, (tout, att: string, _q, double: string | undefined, simple: string | undefined) => { const v = double ?? simple ?? "", w = passe(v, (z) => ecrire(z).replace(/"/g, "&quot;")); return w === v ? tout : `${att}="${w}"`; });
    return r.lien ? y.replace(/\bhref\s*=\s*"([^"]*)"/gi, (tout, h: string) => { const n = r.lien!(h); return n === h ? tout : `href="${n}"`; }) : y;
  }).join("");
  return { texte, extraits, gardes };
}
const estHtml = (t: string) => /<[a-z/][^>]*>/i.test(t);
const appliquerA = (t: string, r: Regle): Applique => (estHtml(t) ? appliquerHtml(t, r) : r.appliquer(t));
/** Ce qui se lit d'une page, sans son code. */
export const nu = (h: string) => lire(h.replace(/<(script|style|template|noscript)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " "));

/* ---------- Le thème du Studio ---------- */

const PAS_UN_TEXTE = /^(?:#[0-9a-f]{3,8}|https?:\/\/|shopify:\/\/|\/[\w-]|[\w-]+\.(?:jpe?g|png|webp|svg|mp4)$)/i;
/** Les réglages de texte du thème qui changent : adresse du réglage → nouvelle valeur. */
export function reglagesDuTheme(spec: ThemeSpec, r: Regle, ou?: Set<string>): { chemin: string; ou: string; nom: string; avant: string; apres: string; extraits: Extrait[]; gardes: number }[] {
  const out: ReturnType<typeof reglagesDuTheme> = [];
  const essai = (chemin: string, place: string, nom: string, v: unknown) => {
    if (typeof v !== "string" || !v.trim() || PAS_UN_TEXTE.test(v.trim()) || (ou && !ou.has(place))) return;
    const a = appliquerA(v, r);
    if (a.texte !== v || a.gardes) out.push({ chemin, ou: place, nom, avant: v, apres: a.texte, extraits: a.extraits, gardes: a.gardes });
  };
  const modeles: [string, TemplateJson][] = [["header", spec.groups.header], ["footer", spec.groups.footer], ...Object.entries(spec.templates)];
  for (const [modele, t] of modeles) for (const [sid, s] of Object.entries(t?.sections ?? {})) {
    const place = `${modele}:${sid}`;
    for (const [k, v] of Object.entries(s.settings ?? {})) essai(JSON.stringify([modele, sid, null, k]), place, modele, v);
    for (const [bid, b] of Object.entries(s.blocks ?? {})) for (const [k, v] of Object.entries(b.settings ?? {})) essai(JSON.stringify([modele, sid, bid, k]), place, modele, v);
  }
  (spec.store.pages ?? []).forEach((pg) => {
    const place = `page:${pg.handle}`;
    essai(JSON.stringify(["page", pg.handle, null, "title"]), place, pg.title, pg.title);
    essai(JSON.stringify(["page", pg.handle, null, "body_html"]), place, pg.title, pg.body_html);
    essai(JSON.stringify(["page", pg.handle, "seo", "title"]), place, pg.title, pg.seo?.title);
    essai(JSON.stringify(["page", pg.handle, "seo", "description"]), place, pg.title, pg.seo?.description);
  });
  return out;
}
/** Lit un réglage par son adresse (undefined : il n'existe plus). */
export function reglageDuTheme(spec: ThemeSpec, chemin: string): string | undefined {
  const [m, s, b, k] = JSON.parse(chemin) as [string, string, string | null, string];
  if (m === "page") { const pg = spec.store.pages?.find((x) => x.handle === s); return (b === "seo" ? pg?.seo?.[k as "title"] : pg?.[k as "title"]) as string | undefined; }
  const sec = (m === "header" || m === "footer" ? spec.groups[m] : spec.templates[m])?.sections[s], v = b ? sec?.blocks?.[b]?.settings[k] : sec?.settings[k];
  return typeof v === "string" ? v : undefined;
}
export function ecrireReglage(spec: ThemeSpec, chemin: string, v: string): void {
  const [m, s, b, k] = JSON.parse(chemin) as [string, string, string | null, string];
  if (m === "page") { const pg = spec.store.pages?.find((x) => x.handle === s); if (pg) { if (b === "seo" && pg.seo) pg.seo[k as "title"] = v; else if (b !== "seo") pg[k as "title"] = v; } return; }
  const sec = (m === "header" || m === "footer" ? spec.groups[m] : spec.templates[m])?.sections[s];
  if (b) { if (sec?.blocks?.[b]) sec.blocks[b].settings[k] = v; } else if (sec) sec.settings[k] = v;
}
const PAGES_DU_THEME: [RegExp, string, string][] = [[/^index/, "Accueil", "Home"], [/^product/, "Fiche produit", "Product page"], [/^collection|^list-collections/, "Collection", "Collection"], [/^cart/, "Panier", "Cart"], [/^page\.contact/, "Contact", "Contact"], [/^header/, "En-tête", "Header"], [/^footer/, "Pied de page", "Footer"], [/^blog|^article/, "Blog", "Blog"]];
const nomDeLaPage = (m: string) => { const x = PAGES_DU_THEME.find(([re]) => re.test(m)); return x ? L(x[1], x[2]) : m.replace(/^page\./, "").replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase()); };

/* ---------- Chercher ---------- */

const MODIFIABLES = ["draft", "planned", "review", "approved", "scheduled", "paused", "failed"];
type PostLu = { id: string; title: string; caption: string; hashtags: string; status: string; network: string; scheduled_at: number | null; media: string; lock_token: string | null; remote_id: string | null; publish_job_id: string | null };
const ETATS: Record<string, [string, string]> = { draft: ["brouillon", "draft"], review: ["à valider", "to approve"], planned: ["prévue", "planned"], approved: ["validée", "approved"], scheduled: ["programmée", "scheduled"], paused: ["en pause", "paused"], failed: ["à reprendre", "to redo"], ready: ["prêt", "ready"], published: ["en ligne", "online"] };
const etatDe = (s: string) => (ETATS[s] ? L(...ETATS[s]) : undefined);
const jour = (at: number | null | undefined) => (at && Number.isFinite(at) ? new Date(at).toISOString().slice(0, 10) : undefined);

/** Garde d'un objet les seuls champs réellement modifiés. */
function champs<T extends Record<string, string>>(lus: T, r: Regle): { neuf: Partial<T>; extraits: Extrait[]; gardes: number } {
  const neuf: Partial<T> = {}, extraits: Extrait[] = [];
  let gardes = 0;
  for (const [k, v] of Object.entries(lus) as [keyof T, string][]) {
    const a = appliquerA(v ?? "", r);
    gardes += a.gardes;
    if (a.texte !== (v ?? "")) { neuf[k] = a.texte as T[keyof T]; extraits.push(...a.extraits); }
  }
  return { neuf, extraits, gardes };
}
/** Les textes de chaque annonce d'une campagne, rangés par « numéro.champ ». */
export function textesDeCampagne(plan: string): Record<string, string> {
  const ads = json<{ ads?: Record<string, unknown>[] }>(plan, {}).ads ?? [];
  return Object.fromEntries(ads.flatMap((a, i) => (["primary", "headline", "hook", "description"] as const).filter((k) => typeof a[k] === "string" && a[k]).map((k) => [`${i}.${k}`, a[k] as string])));
}
const calques = (ls: Layer[], r: Regle) => ls.flatMap((l) => {
  if (l.kind !== "text" && l.kind !== "button") return [];
  const a = r.appliquer(l.text);
  return a.texte === l.text ? [] : [{ l, texte: a.texte, extraits: a.extraits }];
});

/** Tous les liens du menu, dans l'ordre où ils se lisent. */
const liensDuMenu = (t: CustomTheme): { label: string }[] => (t.menu ?? []).flatMap((m) => [m, ...(m.children ?? []).flatMap((c) => [c, ...(c.items ?? [])])]);
/**
 * Ce qui se lit du site monté par SINA : chaque section, ce que Google affiche de chaque page (son titre, sa description), le nom de chaque
 * page et son menu (23 décembre 2026 : une marque renommée gardait son ancien nom dans le menu, et rien ne le voyait).
 */
export type VueDuSite = { uid: string; page: string | null; produit?: string; ailleurs?: string; texte: string; suivre: (r: Regle) => Applique; poser: (v: string) => void };
export const vuesDuSite = (t: CustomTheme): VueDuSite[] => [
  ...allSections(t).map(({ s, page, place }): VueDuSite => ({ uid: s.uid, page: page?.label ?? null, produit: page?.product, ailleurs: /pied|footer/i.test(place) ? L("Pied de page", "Footer") : L("En-tête", "Header"), texte: sectionHtml(s), suivre: (r) => appliquerHtml(sectionHtml(s), r), poser: (v) => { s.html = v; } })),
  ...t.pages.flatMap((pg): VueDuSite[] => (pg.seo ? [{ uid: `google:${pg.key}`, page: L(`${pg.label}, dans Google`, `${pg.label}, in Google`), produit: pg.product, texte: `${pg.seo.title}\n${pg.seo.description}`, suivre: (r) => r.appliquer(`${pg.seo!.title}\n${pg.seo!.description}`), poser: (v) => { const [title, ...reste] = v.split("\n"); pg.seo = { title, description: reste.join("\n") }; } }] : [])),
  ...t.pages.map((pg): VueDuSite => ({ uid: `nom:${pg.key}`, page: L(`${pg.label}, le nom de la page`, `${pg.label}, page name`), produit: pg.product, texte: pg.label, suivre: (r) => r.appliquer(pg.label), poser: (v) => { pg.label = v; } })),
  ...(t.menu?.length ? [((liens): VueDuSite => ({ uid: "menu", page: L("Menu", "Menu"), texte: liens.map((m) => m.label).join("\n"), suivre: (r) => r.appliquer(liens.map((m) => m.label).join("\n")), poser: (v) => { v.split("\n").forEach((x, i) => { if (liens[i]) liens[i].label = x; }); } }))(liensDuMenu(t))] : []),
];

/** « Ouvert du mardi au samedi, de 9 h à 19 h » : un jour, puis une heure, dans la même phrase. */
const PARLE_D_HORAIRES = /[^.\n]{0,40}(?:(?:lun|mar|mercre|jeu|vendre|same)di|dimanche|week-end|jours? fériés?)[^.\n]{0,80}?\d{1,2}\s?(?:h|:)\s?(?:\d{2})?[^.\n]{0,40}/iu;

export function chercherPartout(pid: string, fait: Fait): Partout {
  const p = loadProject(pid), produits = listProducts(pid), r = regleDuFait(p, fait, produits);
  const endroits: Endroit[] = [], aRefaire: Partout["aRefaire"] = [], aSavoir: string[] = [], base = `/studio/${pid}`;
  let gardes = 0;
  const ajoute = (e: Omit<Endroit, "sur" | "doute" | "lien"> & { lien: string }, contexte: string, handle?: string) => {
    if (!e.extraits.length) return;
    const doute = r.doute(contexte, handle);
    endroits.push({ ...e, lien: `${base}/${e.lien}`, extraits: e.extraits.slice(0, 6), sur: !doute, ...(doute ? { doute } : {}) });
  };

  // Le site monté par SINA, section par section.
  const perso = loadCustomTheme(pid);
  if (perso?.pages.length) {
    for (const v of vuesDuSite(perso)) {
      const a = v.suivre(r);
      gardes += a.gardes;
      if (a.texte !== v.texte) ajoute({ cle: `site:${v.uid}`, module: "site", nom: v.page ?? v.ailleurs ?? "", lien: "boutique", extraits: a.extraits, edit: { kind: "texte_site", uids: [v.uid], fait } }, nu(v.texte), v.produit);
    }
  } else {
    const spec = currentTheme(pid)?.spec;
    if (spec && !spec.imported) {
      const lots = new Map<string, ReturnType<typeof reglagesDuTheme>>();
      for (const x of reglagesDuTheme(spec, r)) { gardes += x.gardes; if (x.avant !== x.apres) lots.set(x.ou, [...(lots.get(x.ou) ?? []), x]); }
      for (const [ou, xs] of lots) ajoute({ cle: `theme:${ou}`, module: "site", nom: ou.startsWith("page:") ? xs[0].nom : nomDeLaPage(xs[0].nom), lien: "boutique", extraits: xs.flatMap((x) => x.extraits), edit: { kind: "texte_theme", ou: [ou], fait } }, xs.map((x) => nu(x.avant)).join("\n"));
    } else if (spec?.imported) aSavoir.push(L("Le site est un thème importé : ses textes se corrigent dans l'éditeur de la boutique.", "The site is an imported theme: edit its texts in the shop editor."));
  }

  // Les fiches et les prestations qui le citent dans leur description.
  for (const x of produits.filter((x) => x.status !== "archived")) {
    const c = champs({ ...(fait.quoi === "texte" ? { title: x.data.title } : {}), descriptionHtml: x.data.description_html ?? "", seoTitle: x.data.seo?.title ?? "", seoDescription: x.data.seo?.description ?? "" } as Record<string, string>, r);
    gardes += c.gardes;
    if (c.extraits.length) ajoute({ cle: `produit:${x.id}`, module: "catalogue", nom: x.data.title, lien: "catalogue", extraits: c.extraits, edit: { kind: "product", productId: x.id, ...c.neuf } }, `${x.data.title}\n${nu(x.data.description_html ?? "")}`, x.handle);
  }
  if (p.business === "services") for (const s of p.services.services) {
    const a = r.appliquer(s.description ?? "");
    if (s.key && a.texte !== (s.description ?? "")) ajoute({ cle: `prestation:${s.key}`, module: "catalogue", nom: s.name, lien: "produit", extraits: a.extraits, edit: { kind: "service", serviceId: s.key, description: a.texte } }, `${s.name}\n${s.description}`);
  }

  // Les publications : celles qui restent à faire se corrigent, même validées ou prévues ; les autres se disent. Celles de
  // l'ancien format ne se modifient plus : les proposer mènerait à un refus.
  const dates = readCalendar(pid)?.entries ?? [];
  let parties = 0;
  const posts = all<PostLu>(`SELECT id,title,caption,hashtags,status,network,scheduled_at,media,lock_token,remote_id,publish_job_id FROM posts WHERE project_id=? AND status<>'cancelled' AND engine='v2' AND ${strategyVisibilitySql(pid, "post", "posts.id")} ORDER BY scheduled_at IS NULL, scheduled_at, updated_at DESC`, pid);
  for (const x of posts) {
    const c = champs({ title: x.title ?? "", caption: x.caption ?? "", hashtags: x.hashtags ?? "" }, r);
    if (!c.extraits.length) { gardes += c.gardes; continue; }
    if (!MODIFIABLES.includes(x.status) || x.remote_id || x.lock_token || x.publish_job_id) { parties++; continue; }
    gardes += c.gardes;
    ajoute({ cle: `publication:${x.id}`, module: "publications", nom: (x.title || x.caption.split("\n")[0] || x.network).slice(0, 90), etat: etatDe(x.status), date: dates.find((e) => e.kind === "publication" && e.ref === x.id && e.status === "a_publier")?.ymd ?? jour(x.scheduled_at), lien: "publications", extraits: c.extraits, edit: { kind: "texte_publication", postId: x.id, ...c.neuf } }, `${x.title}\n${x.caption}`);
  }
  if (parties) aSavoir.push(L(`${parties} publication${parties > 1 ? "s" : ""} déjà partie${parties > 1 ? "s" : ""} l'écri${parties > 1 ? "vent" : "t"} encore : ${parties > 1 ? "elles se corrigent" : "elle se corrige"} sur le réseau, si besoin.`, `${parties} published post(s) still show it: edit them on the network if needed.`));

  // Les articles.
  for (const x of all<{ id: string; title: string; body_html: string; excerpt: string; meta_title: string; meta_description: string; status: string; platform_ref: string | null }>(`SELECT id,title,body_html,excerpt,meta_title,meta_description,status,platform_ref FROM blog_articles WHERE project_id=? AND deleted_at IS NULL AND ${strategyVisibilitySql(pid, "seo", "blog_articles.id")}`, pid)) {
    const c = champs({ title: x.title ?? "", excerpt: x.excerpt ?? "", bodyHtml: x.body_html ?? "", metaTitle: x.meta_title ?? "", metaDescription: x.meta_description ?? "" }, r);
    gardes += c.gardes;
    if (!c.extraits.length) continue;
    ajoute({ cle: `article:${x.id}`, module: "blog", nom: x.title, etat: etatDe(x.status), lien: "blog", extraits: c.extraits, edit: { kind: "texte_article", articleId: x.id, ...c.neuf } }, `${x.title}\n${nu(x.body_html ?? "")}`);
    if (x.platform_ref) aSavoir.push(L(`« ${x.title} » est aussi sur la boutique en ligne : à renvoyer depuis l'onglet Blog après la correction.`, `“${x.title}” is also on your shop: send it again from the Blog tab afterwards.`));
  }

  // Les annonces des campagnes : leurs textes partent dans le pack de lancement. Une campagne rangée ne part plus.
  for (const x of all<{ id: string; name: string; plan: string }>(`SELECT id,name,plan FROM campaigns WHERE project_id=? AND status<>'archived' AND ${strategyVisibilitySql(pid, "campaign", "campaigns.id")}`, pid)) {
    const lus = textesDeCampagne(x.plan), c = champs(lus, r);
    gardes += c.gardes;
    if (!c.extraits.length) continue;
    ajoute({ cle: `campagne:${x.id}`, module: "publicités", nom: L(`Annonces de « ${x.name} »`, `Ads in “${x.name}”`), lien: `publicites?campaignId=${x.id}#campagnes`, extraits: c.extraits, edit: { kind: "texte_campagne", campagneId: x.id, textes: c.neuf as Record<string, string> } }, Object.values(lus).join("\n"));
  }

  // Les publicités sans campagne : leur texte à coller à la régie (l'image, elle, se refait plus bas).
  for (const x of annoncesLibres(pid)) {
    const c = champs(x.textes, r);
    gardes += c.gardes;
    if (c.extraits.length) ajoute({ cle: `publicite:${x.cle}`, module: "publicités", nom: L(`Publicité « ${x.accroche || x.textes.headline} »`, `Ad “${x.accroche || x.textes.headline}”`).slice(0, 120), lien: "publicites", extraits: c.extraits, edit: { kind: "texte_publicite", annonce: x.cle, textes: c.neuf } }, Object.values(x.textes).join("\n"));
  }

  // Les visuels et les vidéos en calques.
  const derniers = (table: string, module: "ad" | "video") => all<{ doc_key: string; doc_json: string }>(`SELECT doc_key,doc_json FROM (SELECT d.doc_key,d.doc_json,row_number() OVER(PARTITION BY d.doc_key ORDER BY d.version DESC) n FROM ${table} d WHERE d.project_id=? AND ${strategyVisibilitySql(pid, module, "d.id")}) WHERE n=1`, pid);
  for (const d of derniers("ad_documents", "ad")) {
    const doc = json<AdDocument | null>(d.doc_json, null);
    if (!doc?.layers) continue;
    const vus = calques(doc.layers, r), libres = vus.filter((x) => !x.l.locked), social = d.doc_key.startsWith("post:");
    if (vus.length > libres.length) aSavoir.push(L("Un visuel l'écrit dans un calque verrouillé : à déverrouiller pour qu'il suive.", "A design shows it in a locked layer: unlock it so it follows."));
    if (!libres.length) continue;
    const quand = dates.find((e) => e.status === "a_publier" && (e.ref === d.doc_key || e.docs?.includes(d.doc_key)))?.ymd;
    ajoute({ cle: `visuel:${d.doc_key}`, module: social ? "publications" : "publicités", nom: nomDuMontage("publicite", d.doc_key, doc.format?.aspect, uiLang()), date: quand, lien: social ? "publications" : "publicites", extraits: libres.flatMap((x) => x.extraits), edit: { kind: "visual", docKey: d.doc_key, ops: libres.slice(0, 16).map((x) => ({ op: "text" as const, id: x.l.id, text: x.texte })) } }, doc.layers.map((l) => ("text" in l ? l.text : "")).join("\n"));
  }
  for (const d of derniers("video_documents", "video")) {
    const doc = json<VideoDocument | null>(d.doc_json, null);
    if (!doc?.clips) continue;
    const ops: Extract<EditConnu, { kind: "video" }>["ops"] = [], extraits: Extrait[] = [], tout: string[] = [];
    for (const c of doc.clips) {
      const ls = [...(c.source.kind === "doc" ? c.source.doc.layers : []), ...c.overlays];
      tout.push(...ls.map((l) => ("text" in l ? l.text : "")));
      for (const x of calques(ls, r)) if (!x.l.locked) { ops.push({ op: "text", clipId: c.id, layerId: x.l.id, text: x.texte }); extraits.push(...x.extraits); }
    }
    for (const q of doc.subtitles?.cues ?? []) { tout.push(q.text); const a = r.appliquer(q.text); if (a.texte !== q.text) { ops.push({ op: "subtitle_text", cueId: q.id, text: a.texte }); extraits.push(...a.extraits); } }
    if ((doc.audio?.voice ?? []).some((v) => v.assetId && r.dans(v.text))) aSavoir.push(L("La voix d'une vidéo le dit encore : elle est à réenregistrer.", "A video's voice still says it: it needs re-recording."));
    if (!ops.length) continue;
    ajoute({ cle: `video:${d.doc_key}`, module: "vidéos", nom: nomDuMontage("video", d.doc_key, doc.aspect, uiLang()), lien: "videos", extraits, edit: { kind: "video", docKey: d.doc_key, ops: ops.slice(0, 16) } }, tout.join("\n"));
  }

  // Les images dont le texte est gravé : le Studio sait ce qu'elles disent, il ne peut pas l'effacer.
  // Une image déjà corrigée a sa nouvelle version : l'ancienne, gardée dans ses fichiers, n'est plus à refaire.
  for (const a of all<{ id: string; meta: string }>(`SELECT id,meta FROM assets WHERE project_id=? AND kind='image' AND deleted_at IS NULL AND status<>'rejected' AND json_extract(meta,'$.aiPost.texts') IS NOT NULL AND ${DERNIERE_VERSION} AND ${strategyVisibilitySql(pid, "asset", "assets.id")}`, pid)) {
    const ecrits = textesDeLImage(json(a.meta, {})), lus = ecrits.join("\n");
    if (!r.dans(lus)) continue;
    const post = posts.find((x) => json<string[]>(x.media, []).includes(a.id));
    if (post && !MODIFIABLES.includes(post.status)) continue;
    // Il la reconnaît à ce qui est écrit dessus, pas à un nom de fichier.
    const titre = lus.split("\n").find((x) => x.trim())!.trim().slice(0, 70);
    const textes = ecrits.map((avant) => ({ avant, apres: r.appliquer(avant).texte })).filter((x) => x.avant !== x.apres).slice(0, 6);
    aRefaire.push({ assetId: a.id, nom: L(`Image « ${titre} »`, `Image “${titre}”`), ...(post ? { postId: post.id } : {}), textes });
  }

  // Ce qui vit hors du Studio, et que lui seul peut changer : un horaire faux sur une fiche Google, c'est un client venu pour rien.
  if (fait.quoi === "texte") {
    const c = (p.settings as { company?: { email?: string; phone?: string; address?: string } }).company ?? {}, neuf = fait.nouveau.trim(), horaires = neuf === p.services.hours?.trim();
    if (horaires || [c.email, c.phone, c.address, p.services.phone, p.services.email, p.brand?.name].some((x) => x?.trim() === neuf))
      aSavoir.push(horaires ? L("À changer aussi hors du Studio : la fiche Google, les pages sur les réseaux, la messagerie vocale, la porte d'entrée.", "Also to change outside the Studio: the Google profile, social pages, voicemail, the front door.") : L("À changer aussi hors du Studio : la fiche Google, les pages sur les réseaux, les cartes et les papiers déjà imprimés.", "Also to change outside the Studio: the Google profile, social pages, printed cards and papers."));
    // Le site peut dire ses horaires autrement, avec d'autres mots : montré, jamais réécrit au hasard.
    if (horaires && perso?.pages.length) for (const { s, page } of allSections(perso)) {
      const dit = PARLE_D_HORAIRES.exec(nu(sectionHtml(s)))?.[0].trim();
      if (dit && !dit.includes(neuf) && !endroits.some((e) => e.cle === `site:${s.uid}`)) aSavoir.push(L(`Le site parle aussi d'horaires avec d'autres mots, à relire : « ${dit.slice(0, 140)} »${page ? ` (${page.label})` : ""}.`, `The site also mentions hours in other words, to check: “${dit.slice(0, 140)}”${page ? ` (${page.label})` : ""}.`));
    }
  }

  // Ce qui ne se touche pas, et ce qui reste à faire ensuite.
  if (gardes) aSavoir.push(L(`${gardes} passage${gardes > 1 ? "s" : ""} « au lieu de » gardé${gardes > 1 ? "s" : ""} tel${gardes > 1 ? "s" : ""} quel${gardes > 1 ? "s" : ""} : l'ancien prix y est affiché exprès.`, `${gardes} “instead of” passage(s) kept as is: the old price is shown on purpose.`));
  if (endroits.some((e) => e.module === "site") && enLigne(pid)) aSavoir.push(L("Le site en ligne garde l'ancienne version jusqu'à la prochaine mise en ligne.", "The live site keeps the previous version until you publish again."));
  if (fait.quoi === "prix") { const n = devisOuverts(pid, r); if (n) aSavoir.push(L(`${n} devis ${n > 1 ? "déjà faits gardent" : "déjà fait garde"} l'ancien prix : un devis ne change jamais tout seul.`, `${n} existing quote(s) keep the old price: a quote never changes by itself.`)); }

  const rang = ["site", "catalogue", "publications", "publicités", "vidéos", "blog"];
  endroits.sort((a, b) => Number(b.sur) - Number(a.sur) || rang.indexOf(a.module) - rang.indexOf(b.module) || String(a.date ?? "9").localeCompare(String(b.date ?? "9")));
  const euros = (n: number) => ecrirePrix("0 €", Math.round(n * 100));
  const sujet = fait.quoi === "prix" ? L(`le prix de « ${r.nom || "ce tarif"} », ${euros(fait.ancien)} → ${euros(fait.nouveau)}`, `the price of “${r.nom || "this item"}”, ${euros(fait.ancien)} → ${euros(fait.nouveau)}`) : `« ${fait.ancien} » → « ${fait.nouveau} »`;
  return { fait, sujet, endroits, aRefaire: aRefaire.slice(0, 20), aSavoir: [...new Set(aSavoir)] };
}

const table = (n: string) => !!one("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", n);
const enLigne = (pid: string) => table("site_live") && !!one("SELECT 1 FROM site_live WHERE project_id=?", pid);
/** Les devis pas encore signés ni refusés qui l'écrivent (jamais modifiés). */
function devisOuverts(pid: string, r: Regle & { nom?: string }): number {
  if (!table("gestion_fiches") || !r.nom) return 0;
  return all<{ valeur: string }>("SELECT valeur FROM gestion_fiches WHERE project_id=? AND groupe='document'", pid).filter((d) => {
    const v = json<{ type?: string; decision?: string; suite?: string; lignes?: { libelle?: string }[] }>(d.valeur, {});
    return v.type === "devis" && !v.decision && !v.suite && (v.lignes ?? []).some((l) => mot(r.nom!).test(l.libelle ?? ""));
  }).length;
}

/* ---------- Corriger ---------- */

/**
 * Les corrections des endroits choisis (par défaut, tous ceux qui sont sûrs). Le site se corrige en une seule version, quel
 * que soit le nombre de sections touchées. Rend aussi ceux qui n'existent plus : la proposition a vieilli.
 */
export function editsPartout(pid: string, fait: Fait, endroits?: string[]): { edits: Edit[]; choisis: Endroit[]; perdus: string[]; /** Trouvés, pas corrigés : quelqu'un doit d'abord les lire. */ aRegarder: Endroit[]; /** Les images où l'ancien est dessiné : elles se corrigent ensuite (images.corriger). */ aRefaire: Partout["aRefaire"] } {
  const { endroits: trouve, aRefaire } = chercherPartout(pid, fait);
  const choisis = endroits?.length ? trouve.filter((e) => endroits.includes(e.cle)) : trouve.filter((e) => e.sur);
  const perdus = (endroits ?? []).filter((c) => !trouve.some((e) => e.cle === c));
  const site = choisis.flatMap((e) => (e.edit.kind === "texte_site" ? e.edit.uids : [])), theme = choisis.flatMap((e) => (e.edit.kind === "texte_theme" ? e.edit.ou : []));
  return {
    choisis, perdus, aRefaire, aRegarder: endroits?.length ? [] : trouve.filter((e) => !e.sur),
    edits: [
      ...(site.length ? [{ kind: "texte_site" as const, uids: site, fait }] : []), ...(theme.length ? [{ kind: "texte_theme" as const, ou: theme, fait }] : []),
      ...choisis.map((e) => e.edit).filter((e) => e.kind !== "texte_site" && e.kind !== "texte_theme"),
    ],
  };
}

/* ---------- Ce qui a changé et n'a pas suivi ---------- */

export type ACorriger = Partout & { /** Les changements du journal que cette correction règle (« laisser comme ça » les retire). */ changements: string[]; le: number };
/** Le fait d'aujourd'hui derrière un changement du journal : l'ancienne valeur, et celle qui vaut maintenant. */
export function faitActuel(p: Project, produits: StudioProduct[], c: FaitChange): Fait | null {
  const company = (p.settings as { company?: { email?: string; phone?: string; address?: string } }).company ?? {};
  const texte = (nouveau: string | undefined | null): Fait | null => { const n = (nouveau ?? "").trim(), r = faitSchema.safeParse({ quoi: "texte", ancien: c.ancien, nouveau: n }); return n && n !== c.ancien && r.success ? r.data : null; };
  const prix = (o: { produit?: string; prestation?: string }, ancien: number, nouveau: number | null | undefined): Fait | null => (nouveau == null || nouveau === ancien ? null : { quoi: "prix", ...o, ancien, nouveau });
  switch (c.quoi) {
    case "prix-produit": { const x = produits.find((y) => y.id === c.sujet && y.status !== "archived"); return x?.data.price == null ? null : prix({ produit: x.id }, Number(c.ancien) / 100, x.data.price / 100); }
    case "prix-variante": { const x = produits.find((y) => y.id === c.sujet && y.status !== "archived"), encore = x?.variants.some((v) => v.price === Number(c.nouveau)); return x && encore ? prix({ produit: x.id }, Number(c.ancien) / 100, Number(c.nouveau) / 100) : null; }
    case "prix-prestation": { const s = p.services.services.find((y) => y.key === c.sujet), n = montantsDe(s?.price); return s && n.length === 1 ? prix({ prestation: s.key }, montantsDe(c.ancien)[0], n[0]) : null; }
    case "nom-produit": return texte(produits.find((y) => y.id === c.sujet)?.data.title);
    case "nom-prestation": return texte(p.services.services.find((y) => y.key === c.sujet)?.name);
    case "marque": return texte(p.brand?.name);
    case "email": return texte(c.sujet === "activite" ? p.services.email : company.email);
    case "telephone": return texte(c.sujet === "activite" ? p.services.phone : company.phone);
    case "adresse": return texte(c.sujet === "activite" ? p.services.address : company.address);
    case "horaires": return texte(p.services.hours);
    case "phrase": return texte(p.brand?.tagline);
    case "zone": return texte(p.services.area);
  }
}
/** Tout ce qui a changé ces derniers mois et se lit encore à l'ancienne façon quelque part, le plus récent d'abord. */
export function aCorriger(pid: string): ACorriger[] {
  const journal = faitsChanges(pid);
  if (!journal.length) return [];
  const p = loadProject(pid), produits = listProducts(pid), vus = new Map<string, ACorriger | null>();
  let trouves = 0;
  for (const c of journal) {
    const f = faitActuel(p, produits, c);
    if (!f) continue;
    const k = JSON.stringify(f), deja = vus.get(k);
    if (deja) { deja.changements.push(c.id); continue; }
    // Dix prix changés d'un coup, plusieurs fois : un changement déjà en ordre partout ne prend la place d'aucun autre.
    if (deja === null || vus.size >= 120 || trouves >= 12) continue;
    const r = chercherPartout(pid, f);
    const reste = r.endroits.length || r.aRefaire.length;
    if (reste) trouves++;
    vus.set(k, reste ? { ...r, changements: [c.id], le: c.changed_at } : null);
  }
  return [...vus.values()].filter((x): x is ACorriger => !!x);
}
export const laisserCommeCa = laisserLesFaits;

/* ---------- Les mots de SINA ---------- */

const OU: Record<Endroit["module"], [string, string]> = { site: ["le site", "the site"], catalogue: ["les fiches", "product pages"], publications: ["les publications", "posts"], "publicités": ["les publicités", "ads"], "vidéos": ["les vidéos", "videos"], blog: ["le blog", "the blog"] };
/** « le site (3), les publications (2) » */
export function resumeDesEndroits(es: Endroit[]): string {
  const n = new Map<Endroit["module"], number>();
  for (const e of es) n.set(e.module, (n.get(e.module) ?? 0) + 1);
  return [...n].map(([m, x]) => `${L(...OU[m])} (${x})`).join(", ");
}
export const imagesPourSina = (l: Partout["aRefaire"]) => l.map((x) => ({ fichier: x.assetId, nom: x.nom, ...(x.postId ? { publication: x.postId } : {}), textes: x.textes }));
const pourSina = (r: Partout) => ({
  fait: r.fait,
  endroits: r.endroits.slice(0, 60).map((e) => ({ cle: e.cle, ou: `${e.module} · ${e.nom}`, ...(e.etat ? { etat: e.etat } : {}), ...(e.date ? { date: e.date } : {}), extraits: e.extraits.slice(0, 3).map((x) => `${x.avant} → ${x.apres}`), ...(e.sur ? {} : { aRegarder: e.doute }) })),
  ...(r.aRefaire.length ? { imagesARefaire: imagesPourSina(r.aRefaire) } : {}),
  ...(r.aSavoir.length ? { aSavoir: r.aSavoir } : {}),
});
/** Une ligne par fait resté en arrière, pour l'état du projet que SINA lit en arrivant. */
export function restesEnArriere(pid: string): string {
  return aCorriger(pid).slice(0, 6).map((r) => {
    const surs = r.endroits.filter((e) => e.sur), doutes = r.endroits.length - surs.length;
    return `- ${r.sujet} : l'ancien est encore écrit sur ${resumeDesEndroits(r.endroits)}${doutes ? `, dont ${doutes} à regarder` : ""}${r.aRefaire.length ? ` ; gravé dans ${r.aRefaire.length} image${r.aRefaire.length > 1 ? "s" : ""}` : ""}. Pour tout corriger : studio.apply avec ${JSON.stringify({ kind: "partout", fait: r.fait })}.`;
  }).join("\n");
}

const demande = z.object({
  produit: cle.optional(), prestation: cle.optional(), prix: montant.optional(), ancienPrix: montant.optional(),
  ancien: valeur.optional(), nouveau: valeur.optional(),
}).strict();
const chercher: AgentTool<z.infer<typeof demande>> = {
  name: "partout.chercher", module: "projet", kind: "read", needsProject: true, args: demande,
  description: "Où une information est encore écrite à l'ancienne façon (site, fiches, publications, publicités, vidéos, articles), avec la correction prête. produit ou prestation + prix ; ou ancien + nouveau pour un nom, une coordonnée, un mot. Sans argument : tout ce qui a changé et n'a pas suivi.",
  run: (ctx, a) => {
    const p = project(ctx);
    if (!Object.values(a).some((x) => x !== undefined)) {
      const l = aCorriger(p.id);
      return { ok: true, summary: l.length ? L(`${l.length} information${l.length > 1 ? "s" : ""} changée${l.length > 1 ? "s" : ""} et encore écrite${l.length > 1 ? "s" : ""} à l'ancienne façon.`, `${l.length} changed detail(s) still written the old way.`) : L("Tout est à jour partout.", "Everything is up to date."), data: { aCorriger: l.map(pourSina) } };
    }
    let fait: Fait | null = null;
    if (a.ancien && a.nouveau) fait = { quoi: "texte", ancien: a.ancien, nouveau: a.nouveau };
    else if (a.prix !== undefined && (a.produit || a.prestation)) {
      const x = a.produit ? listProducts(p.id).find((y) => y.id === a.produit) : undefined, s = a.prestation ? p.services.services.find((y) => y.key === a.prestation) : undefined;
      const avant = a.ancienPrix ?? (x?.data.price != null && Math.round(a.prix * 100) !== x.data.price ? x.data.price / 100 : s && montantsDe(s.price).length === 1 ? montantsDe(s.price)[0] : undefined);
      if (!x && !s) return { ok: false, summary: L("Produit ou prestation introuvable.", "Product or service not found.") };
      if (avant === undefined) return { ok: false, internal: true, summary: "Dis aussi ancienPrix : la fiche porte déjà ce prix, ou n'en avait pas." };
      fait = { quoi: "prix", ...(x ? { produit: x.id } : { prestation: s!.key }), ancien: avant, nouveau: a.prix };
    }
    if (!fait) return { ok: false, internal: true, summary: "Il faut produit ou prestation avec prix, ou ancien avec nouveau." };
    const r = chercherPartout(p.id, fait);
    return {
      ok: true,
      summary: r.endroits.length ? L(`${r.sujet} : ${resumeDesEndroits(r.endroits)}.`, `${r.sujet}: ${resumeDesEndroits(r.endroits)}.`) : L(`${r.sujet} : l'ancien n'est écrit nulle part ailleurs.`, `${r.sujet}: the old value is not written anywhere else.`),
      data: pourSina(r),
      hint: "Pour corriger : studio.apply avec une ligne {kind:\"partout\", fait}, qui prend tous les endroits sûrs ; endroits : les clés, quand tu en choisis (ceux à regarder se lisent d'abord). Un prix qui change va dans la même proposition, avec une ligne {kind:\"price\"} ou {kind:\"service\"} : une seule carte pour lui. imagesARefaire : l'ancien y est dessiné ; une fois les textes changés, images.corriger avec ces fichiers et ces textes (sa carte donne le prix).",
    };
  },
};
export const partoutTools = [chercher];
