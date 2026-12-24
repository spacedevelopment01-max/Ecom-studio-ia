/**
 * MODIFIER SON SITE SOI-MÊME (22 décembre 2026 ; le propriétaire : « je veux pouvoir utiliser le studio comme un client et
 * que tout fonctionne »). Le site monté par SINA ne se changeait qu'en le lui demandant. Ici, le client change de sa main un
 * texte, une photo, une couleur, un bouton ; il ajoute, déplace, cache ou retire une section ou une page ; il règle son
 * menu ; il annule, rétablit, revient à une version d'avant. Gratuit, sans IA, une version à chaque geste.
 *
 * Même règle que pour SINA : rien d'autre que l'élément visé ne bouge, aucun code ne s'ajoute, et ce qui vient de ses
 * données (prix, nom d'un produit, téléphone) se change là où elles vivent, jamais dans une copie.
 */
import { createHash } from "node:crypto";
import { Parser } from "htmlparser2";
import { z } from "zod";
import { HttpError } from "../../auth";
import { all } from "../../db";
import { L } from "../../i18n-server";
import { assetUrl, getAsset } from "../../library";
import { loadProject, remember } from "../../projects";
import { listProducts } from "../../products/catalog";
import { companyOf } from "../activity";
import { authenticSection, FEATURED_ROLE, libSection, SHELL_ROLES } from "./library";
import { customThemeExport, installCustomTheme } from "./install";
import { siteDessine } from "./dessinees";
import { siteDuClient } from "./site-du-client";
import { proposeMenu, validMenu } from "./menu";
import { versionDefaite } from "../parcours-actions";
import { menuProducts } from "./render";
import { SECTION_GROUPS, sectionGroup } from "./section-groups";
import { constructionsOf, TENUE_SECTIONS } from "./tenue";
import { allSections, applyStructure, customThemeHistory, findSection, loadCustomTheme, newUid, requiredPages, saveCustomTheme, sectionHtml, titreDe, undoCustomTheme, type CtSection, type CustomTheme, type MenuItem } from "./theme";

// ---------------------------------------------------------------- lire le HTML d'une section, sans jamais le réécrire

type Noeud = { tag: string; attrs: Record<string, string>; debut: number; finOuverture: number; fin: number; parent: Noeud | null; enfants: Noeud[]; textes: { debut: number; fin: number }[]; brut: string };

/** L'arbre d'une section avec la place exacte de chaque balise et de chaque texte : on ne remplace que ce morceau-là. */
export function arbre(html: string): Noeud {
  const racine: Noeud = { tag: "", attrs: {}, debut: 0, finOuverture: 0, fin: html.length, parent: null, enfants: [], textes: [], brut: "" };
  let ici = racine;
  const p: Parser = new Parser({
    onopentag(tag, attrs) {
      const n: Noeud = { tag, attrs: { ...attrs }, debut: p.startIndex, finOuverture: p.endIndex + 1, fin: p.endIndex + 1, parent: ici, enfants: [], textes: [], brut: "" };
      ici.enfants.push(n); ici = n;
    },
    ontext() {
      const d = ici.textes.at(-1);
      if (d && d.fin === p.startIndex) d.fin = p.endIndex + 1; else ici.textes.push({ debut: p.startIndex, fin: p.endIndex + 1 });
    },
    onclosetag() { ici.fin = Math.max(ici.fin, p.endIndex + 1); ici = ici.parent ?? racine; },
  }, { decodeEntities: false });
  p.write(html); p.end();
  return racine;
}
const parcours = (n: Noeud): Noeud[] => n.enfants.flatMap((x) => [x, ...parcours(x)]);
const ENTITES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", laquo: "«", raquo: "»", hellip: "…", eacute: "é", egrave: "è", agrave: "à", euro: "€", ndash: "–", mdash: "—" };
const lire = (s: string) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) => (e[0] === "#" ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITES[e.toLowerCase()] ?? m));
const ecrire = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/\r?\n/g, "<br>");
const plat = (s: string) => lire(s).replace(/[\u00ad\u200b]/g, "").replace(/\s+/g, " ").trim();
const morceaux = (n: Noeud): { debut: number; fin: number }[] => (n.tag === "svg" || n.tag === "style" || n.tag === "script" ? [] : [...n.textes, ...n.enfants.flatMap(morceaux)]).sort((a, b) => a.debut - b.debut);
const texteDe = (html: string, n: Noeud) => plat(morceaux(n).map((m) => html.slice(m.debut, m.fin)).join(""));

/** L'adresse d'un élément dans sa section, comme l'aperçu l'écrit (« div:nth-child(1) > h2:nth-child(2) »). */
export const CHEMIN = /^[a-z0-9]+:nth-child\(\d{1,3}\)(?: > [a-z0-9]+:nth-child\(\d{1,3}\)){0,24}$/;
const chemin = (n: Noeud, racine: Noeud): string => { const s: string[] = []; for (let x: Noeud | null = n; x && x !== racine && x.parent; x = x.parent) s.unshift(`${x.tag}:nth-child(${x.parent.enfants.indexOf(x) + 1})`); return s.join(" > "); };

export type Vise = { path?: string | null; tag?: string | null; text?: string | null; src?: string | null };
/** L'élément désigné dans l'aperçu, retrouvé dans la section telle qu'elle est enregistrée (null : il vient des données du client). */
export function trouver(html: string, v: Vise): Noeud | null {
  const top = arbre(html).enfants.find((n) => /^(section|footer|header|div|nav|aside)$/.test(n.tag));
  if (!top) return null;
  if (!v.path) return top;
  // L'aperçu montre « À compléter : titre » là où la section porte « [À compléter : titre] ».
  const nu = (x: string) => x.replace(/\[(À compléter[^\]]*)\]/g, "$1").slice(0, 300);
  const tous = parcours(top), texte = nu(plat(v.text ?? "")), meme = tous.filter((n) => !v.tag || n.tag === v.tag);
  const exact = meme.find((n) => chemin(n, top) === v.path);
  if (v.src) {
    const nom = v.src.replace(/^.*\//, "");
    const avec = meme.filter((n) => image(n) !== null && (image(n)!.endsWith(nom) || image(n) === v.src));
    return avec.find((n) => n === exact) ?? avec[0] ?? (exact && image(exact) !== null && /^data:/.test(v.src) ? exact : null);
  }
  const pareils = meme.filter((n) => nu(texteDe(html, n)) === texte);
  if (exact && pareils.includes(exact)) return exact;
  if (!texte) return exact ?? null;
  return pareils.length === 1 ? pareils[0] : pareils.sort((a, b) => commun(chemin(b, top), v.path!) - commun(chemin(a, top), v.path!))[0] ?? null;
}
const commun = (a: string, b: string) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
const FOND = /background(?:-image)?\s*:[^;"]*url\((?:&quot;|["'])?([^"')&]+)/i;
/** La photo portée par un élément (balise image ou photo de fond), sinon null. */
const image = (n: Noeud): string | null => (n.tag === "img" ? n.attrs.src ?? "" : FOND.exec(n.attrs.style ?? "")?.[1] ?? null);

// ---------------------------------------------------------------- ce que l'écran montre

export type Champ = { i: number; valeur: string };
export type Element = { champs: Champ[]; lien: string | null; bouton: boolean; photo: string | null; couleur: string | null; fond: string | null } | { origine: "catalogue" | "coordonnees" | "site"; phrase: string };
/** Le nom d'une disposition pour le client : le début de sa description, sans les précisions écrites pour le concepteur. */
export function dispositionsNommees(cs: readonly { key: string; label: string }[]): { cle: string; titre: string }[] {
  const vus = new Map<string, number>();
  return cs.map((c) => {
    const entier = c.label.replace(/\s+/g, " ").replace(/\p{Lu}{3,}/gu, (m) => m.toLowerCase()).trim(), morceaux = entier.split(/\s*[,;:(]\s*/).filter(Boolean);
    let titre = morceaux[0] ?? entier;
    for (const m of morceaux.slice(1)) if (titre.length < 26 && titre.length + m.length < 62) titre += `, ${m.replace(/\)$/, "")}`; else break;
    titre = titre.charAt(0).toUpperCase() + titre.slice(1);
    const n = (vus.get(titre) ?? 0) + 1; vus.set(titre, n);
    return { cle: c.key, titre: n > 1 ? `${titre} (${n})` : titre };
  });
}
export type SectionVue = { uid: string; titre: string; page: string | null; place: string; cachee: boolean; fixe: boolean; constructions: { cle: string; titre: string }[]; construction: string | null; masques: string[]; photos: string[]; fond: string | null; rang: number; total: number };

const regle = (uid: string, path: string | null) => `[data-ct="${uid}"]${path ? ` > ${path}` : ""}`;
/** Les règles posées par le client portent toujours « !important » et une seule famille de propriétés : elles se relisent. */
function regleDe(css: string | undefined, sel: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of (css ?? "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (m[1].trim() === sel) for (const d of m[2].split(";")) { const [k, ...v] = d.split(":"); if (v.length) out[k.trim()] = v.join(":").replace("!important", "").trim(); }
  return out;
}
/** Remplace la règle d'un élément (null : la retire) ; les autres règles de la section ne bougent pas. */
function poserRegle(s: CtSection, sel: string, decl: string | null, propres: RegExp) {
  const garde = (s.css ?? "").replace(/([^{}]+)\{([^{}]*)\}/g, (m, a: string, d: string) => (a.trim() === sel && propres.test(d) ? "" : m)).trim();
  s.css = [garde, decl ? `${sel}{${decl}}` : ""].filter(Boolean).join("\n") || undefined;
}
const COULEUR = /^#[0-9a-f]{6}$/i;
const encre = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.36 ? "#1A1A1A" : "#FFFFFF"; };

const placeEnClair = (t: CustomTheme, x: { place: string; page?: { label: string } }) => x.page?.label ?? (x.place === "en-tête" ? L("En-tête", "Header") : x.place === "pied de page" ? L("Pied de page", "Footer") : L("Tout le site", "Whole site"));
export function sectionVue(t: CustomTheme, uid: string): SectionVue | null {
  const x = findSection(t, uid);
  if (!x) return null;
  const s = x.s, h = sectionHtml(s), top = trouver(h, {});
  const cs = constructionsOf(s.id);
  return {
    uid, titre: titreDe(s), page: x.page?.key ?? null, place: placeEnClair(t, x), cachee: !!s.cachee,
    fixe: !x.page || x.index < 0, constructions: cs.length > 1 ? dispositionsNommees(cs) : [], construction: s.construction ?? cs[0]?.key ?? null,
    masques: [...(s.css ?? "").matchAll(/([^{}]+)\{display:none!important\}/g)].map((m) => m[1].trim().replace(`[data-ct="${uid}"] > `, "")).filter((p) => CHEMIN.test(p)),
    photos: top ? [...new Set([top, ...parcours(top)].map(image).filter((i): i is string => !!i))] : [], fond: regleDe(s.css, regle(uid, null)).background ?? null,
    rang: x.index, total: x.page?.sections.length ?? 0,
  };
}

/** Ce que porte l'élément désigné : ses textes un par un, son lien, sa photo, ses couleurs ; ou d'où vient ce qu'il montre. */
export function decrire(projectId: string, t: CustomTheme, uid: string, v: Vise): Element {
  const x = findSection(t, uid);
  if (!x) throw new HttpError(404, L("Cette section n'est plus dans votre site.", "This section is no longer on your site."));
  const h = sectionHtml(x.s), n = trouver(h, v);
  if (!n) return origine(projectId, v);
  const r = regleDe(x.s.css, regle(uid, v.path ?? null));
  if (!v.path) return { champs: [], lien: null, bouton: false, photo: null, couleur: null, fond: r.background ?? null };
  let lienDe: Noeud | null = n;
  while (lienDe && lienDe.tag !== "a" && lienDe.tag !== "button") lienDe = lienDe.parent;
  const lien = lienDe ? lienDe.attrs["data-go"] ?? (/^(https?:|tel:|mailto:)/.test(lienDe.attrs.href ?? "") ? lienDe.attrs.href : "") : null;
  const champs = morceaux(n).map((m, i) => ({ i, valeur: plat(h.slice(m.debut, m.fin)) })).filter((c) => c.valeur);
  return { champs, lien, bouton: !!lienDe && (lienDe === n || champs.length === 1), photo: image(n), couleur: r.color ?? null, fond: r.background ?? null };
}
function origine(projectId: string, v: Vise): Element {
  const texte = plat(v.text ?? ""), src = v.src ?? "";
  const produits = (() => { try { return listProducts(projectId); } catch { return []; } })();
  const duCatalogue = produits.some((p) => (texte && texte.includes(plat(p.data.title))) || p.data.images.some((i) => i.assetId && src.includes(i.assetId))) || /^\s*\d[\d\s.,]*\s?€/.test(texte);
  if (duCatalogue) return { origine: "catalogue", phrase: L("Ce que vous voyez ici vient de votre catalogue : changez-le sur le produit, il change partout sur le site.", "This comes from your catalogue: change it on the product and it changes everywhere on the site.") };
  const e = companyOf(projectId) as Record<string, unknown>, valeurs = Object.values(e).filter((x): x is string => typeof x === "string" && x.trim().length > 4).map(plat);
  const services = loadProject(projectId).services as { phone?: string; address?: string; hours?: string; area?: string } | null;
  const coordonnees = [...valeurs, services?.phone, services?.address, services?.hours, services?.area].filter((x): x is string => !!x && x.length > 4).some((x) => texte && (texte.includes(plat(x)) || plat(x).includes(texte)));
  if (coordonnees) return { origine: "coordonnees", phrase: L("Ce que vous voyez ici vient des informations de votre entreprise : changez-les une fois, elles changent partout.", "This comes from your business details: change them once and they change everywhere.") };
  return { origine: "site", phrase: L("Cette partie se remplit toute seule avec vos données (menu, produits, articles, prestations). Vous pouvez la masquer, ou demander un changement à SINA.", "This part fills itself from your data (menu, products, posts, services). You can hide it, or ask SINA for a change.") };
}

// ---------------------------------------------------------------- les sections que le client peut ajouter

/** Une section neuve arrive avec des repères à remplir, jamais avec les textes d'un autre : ce qui n'est pas écrit bloque la mise en ligne. */
export function sectionNeuve(id: string, marque?: string | null): CtSection {
  const lib = libSection(id);
  if (!lib) throw new HttpError(404, L("Section introuvable.", "Section not found."));
  const h = lib.html.replace(/Brindi/g, () => ecrire(marque?.trim() || L("votre entreprise", "your business"))), top = arbre(h).enfants[0];
  const repere = (n: Noeud | null): string => { for (let x = n; x; x = x.parent) { if (/^h[1-6]$/.test(x.tag)) return "titre"; if (/^(a|button)$/.test(x.tag)) return "bouton"; if (/^(blockquote)$/.test(x.tag)) return "phrase"; if (x.tag === "label" && x.enfants.some((y) => y.tag === "input" && y.attrs.type === "checkbox")) return "titre"; if (/^(label|option|legend|th|dt)$/.test(x.tag)) return ""; } return "texte"; };
  const coupes: { debut: number; fin: number; par: string }[] = [];
  // Seuls les textes à écrire deviennent des repères ; les parties remplies par les données du client gardent leur forme.
  const donnees = (n: Noeud | null) => { for (let x = n; x; x = x.parent) if (Object.keys(x.attrs).some((a) => /^data-tn-/.test(a) && a !== "data-tn-c")) return true; return false; };
  for (const n of top ? [top, ...parcours(top)] : []) if (!["svg", "style"].includes(n.tag) && !donnees(n)) {
    let premier = true;
    for (const m of n.textes) {
      const brut = h.slice(m.debut, m.fin), lu = plat(brut), quoi = repere(n);
      if (!lu || !quoi || /\[À compléter/.test(lu) || !/\p{L}{2}/u.test(lu)) continue;
      coupes.push({ ...m, par: premier ? `[À compléter : ${quoi}]` : "" });
      premier = false;
    }
  }
  let html = h;
  for (const c of coupes.sort((a, b) => b.debut - a.debut)) html = html.slice(0, c.debut) + c.par + html.slice(c.fin);
  const c = constructionsOf(id)[0]?.key;
  return { uid: newUid(), id, html: html.replace(/(<br\s*\/?>\s*)+(?=<\/)/g, ""), clientTexts: true, ...(c ? { construction: c } : {}) };
}
/** Les sections proposées pour ce site, rangées par famille, sans celles qui demandent ce que le client n'a pas. */
export function sectionsAjoutables(projectId: string): { id: string; titre: string; famille: string; quoi: string; constructions: number }[] {
  const services = loadProject(projectId).business === "services", faites = new Map(SECTION_GROUPS.map((g) => [g.id, g]));
  return TENUE_SECTIONS.filter((s) => !Object.values(SHELL_ROLES).includes(s.role as never) && s.role !== FEATURED_ROLE && !["panier", "compte", "légal", "404", "commande", "recherche"].includes(s.role) && !["partout", "bandeau"].includes(s.group ?? "")
    && (!s.pour || s.pour === (services ? "services" : "produits")) && !(services && (/^produits?$|^rayons$/.test(s.role) || /data-go="(product|shop|cart)/.test(s.html))) && !s.only && !authenticSection(s.id, services ? "services" : "products"))
    .map((s) => { const g = faites.get((s.group ?? sectionGroup(s))!); return { id: s.id, titre: s.title.replace(/ à la tenue de la marque/i, ""), famille: g?.label ?? "Autres", quoi: (s as { does?: string }).does ?? g?.does ?? "", constructions: s.constructions.length }; });
}

// ---------------------------------------------------------------- les gestes

const uid = z.string().regex(/^s[0-9a-f]{8}$/), cle = z.string().regex(/^[a-z0-9-]{1,60}$/), path = z.string().regex(CHEMIN);
const vise = { uid, path, tag: z.string().max(20).nullish(), text: z.string().max(400).nullish(), src: z.string().max(4000).nullish() };
const lienMenu = z.object({ label: z.string().trim().min(1).max(60), to: z.string().min(1).max(120) });
export const GESTE = z.discriminatedUnion("action", [
  z.object({ action: z.literal("textes"), ...vise, champs: z.array(z.object({ i: z.number().int().min(0).max(400), avant: z.string().max(4000), valeur: z.string().max(4000) })).min(1).max(60) }),
  z.object({ action: z.literal("lien"), ...vise, vers: z.string().trim().max(400) }),
  z.object({ action: z.literal("photo"), ...vise, path: path.nullish(), assetId: z.string().max(60) }),
  z.object({ action: z.literal("couleur"), ...vise, path: path.nullish(), couleur: z.string().regex(COULEUR).nullish(), fond: z.string().regex(COULEUR).nullish() }),
  z.object({ action: z.literal("masquer"), uid, path }), z.object({ action: z.literal("remontrer"), uid, path }),
  z.object({ action: z.literal("cacher"), uid, cachee: z.boolean() }),
  z.object({ action: z.literal("deplacer"), uid, sens: z.union([z.literal(-1), z.literal(1)]) }),
  z.object({ action: z.literal("retirer"), uid }), z.object({ action: z.literal("dupliquer"), uid }),
  z.object({ action: z.literal("disposition"), uid, construction: z.string().max(60) }),
  z.object({ action: z.literal("ajouter"), page: cle, section: z.string().max(80), apres: uid.nullish() }),
  z.object({ action: z.literal("page-ajouter"), label: z.string().trim().min(2).max(40) }),
  z.object({ action: z.literal("page-renommer"), page: cle, label: z.string().trim().min(2).max(40) }),
  z.object({ action: z.literal("page-retirer"), page: cle }),
  z.object({ action: z.literal("menu"), menu: z.array(lienMenu.extend({ grand: z.boolean().optional(), children: z.array(lienMenu.extend({ items: z.array(lienMenu).max(20).optional() })).max(20).optional() })).max(12) }),
  z.object({ action: z.literal("menu-calcule") }),
  z.object({ action: z.literal("annuler") }), z.object({ action: z.literal("retablir") }),
  // `rev` est, pour tous les gestes, la version affichée à l'écran : la version à remettre porte un autre nom (sinon le geste était toujours refusé).
  z.object({ action: z.literal("restaurer"), version: z.number().int() }),
]);
export type Geste = z.infer<typeof GESTE>;

const REFAIRE = "syna.custom_theme.refaire", PREPARE = "syna.custom_theme.prepare";
function garde<T>(projectId: string, key: string): T | null {
  try { const r = all<{ value: string }>("SELECT value FROM memory WHERE project_id=? AND kind='artifact' AND key=? AND state='active' ORDER BY created_at DESC LIMIT 1", projectId, key)[0]; return r ? JSON.parse(r.value) as T : null; } catch { return null; }
}
const noter = (projectId: string, key: string, value: unknown) => remember(projectId, { kind: "artifact", key, value: JSON.stringify(value), source: "local", origin: "system" });
/** Ce que « Rétablir » peut rendre : les versions annulées, tant que rien d'autre n'a changé depuis. */
const annulees = (projectId: string, rev: number) => { const r = garde<{ rev: number; pile: CustomTheme[] }>(projectId, REFAIRE); return r && r.rev === rev ? r.pile : []; };

function lePlan(t: CustomTheme, projectId: string) {
  const p = loadProject(projectId);
  return requiredPages({ business: p.business === "services" ? "services" : "products", products: menuProducts(projectId).length, platform: p.platform ?? undefined });
}
export const pageObligatoire = (t: CustomTheme, projectId: string, key: string) => {
  const r = lePlan(t, projectId).find((x) => x.keys.includes(key) || x.keys.some((k) => key.startsWith(`${k}-`)));
  return !!r && t.pages.filter((p) => r.keys.includes(p.key) || r.keys.some((k) => p.key.startsWith(`${k}-`))).length <= 1;
};

/** Applique UN geste du client et enregistre une version. `rev` : la version qu'il avait sous les yeux. */
export function modifierSonSite(projectId: string, g: Geste, rev: number): { rev: number; uid?: string; page?: string; dit: string } {
  const avant = siteDuClient(projectId);
  if (!avant) throw new HttpError(404, L("Aucun site à modifier pour l'instant.", "No site to edit yet."));
  if (avant.rev !== rev) throw new HttpError(409, L("Votre site vient de changer ailleurs. L'aperçu se recharge : refaites votre changement sur cette version.", "Your site just changed elsewhere. The preview is reloading: make your change again on this version."), "site_change");
  if (g.action === "annuler") {
    const pile = annulees(projectId, rev), t = undoCustomTheme(projectId);
    if (!t) throw new HttpError(409, L("Il n'y a rien à annuler.", "Nothing to undo."));
    noter(projectId, REFAIRE, { rev: t.rev, pile: [...pile, avant].slice(-10) });
    versionDefaite(projectId, avant, t);
    return { rev: t.rev, dit: L("Dernier changement annulé.", "Last change undone.") };
  }
  if (g.action === "retablir") {
    const pile = annulees(projectId, rev), t = pile.pop();
    if (!t) throw new HttpError(409, L("Il n'y a rien à rétablir.", "Nothing to redo."));
    const s = saveCustomTheme(projectId, t, { motif: t.motif });
    noter(projectId, REFAIRE, { rev: s.rev, pile });
    versionDefaite(projectId, avant, s);
    return { rev: s.rev, dit: L("Changement rétabli.", "Change restored.") };
  }
  if (g.action === "restaurer") {
    const v = customThemeHistory(projectId).find((x) => x.rev === g.version);
    if (!v) throw new HttpError(404, L("Cette version n'est plus gardée.", "This version is no longer kept."));
    const s = saveCustomTheme(projectId, v, { motif: L("Retour à une version d'avant", "Back to an earlier version") });
    versionDefaite(projectId, avant, s);
    return { rev: s.rev, dit: L("La version choisie est de retour. Celle d'avant reste dans vos versions.", "The chosen version is back. The previous one stays in your versions.") };
  }
  let t: CustomTheme = JSON.parse(JSON.stringify(avant)), dit = "", nouvelle: string | undefined, page: string | undefined;
  const section = (u: string) => { const x = findSection(t, u); if (!x) throw new HttpError(404, L("Cette section n'est plus dans votre site.", "This section is no longer on your site.")); return x; };
  const introuvable = (v: Vise) => { const o = origine(projectId, v); return new HttpError(409, "phrase" in o ? o.phrase : "", "donnees"); };
  const dansUnePage = (u: string) => { const x = section(u); if (!x.page || x.index < 0) throw new HttpError(409, L("L'en-tête et le pied de page restent en haut et en bas de toutes vos pages.", "The header and footer stay at the top and bottom of every page.")); return x as typeof x & { page: NonNullable<typeof x.page> }; };
  if (g.action === "textes" || g.action === "lien") {
    const x = section(g.uid), h = sectionHtml(x.s), n = trouver(h, g);
    if (!n) throw introuvable(g);
    if (g.action === "textes") {
      const ms = morceaux(n); let out = h;
      for (const c of [...g.champs].sort((a, b) => b.i - a.i)) {
        const m = ms[c.i], brut = m ? h.slice(m.debut, m.fin) : "";
        if (!m || plat(brut) !== plat(c.avant.replace(/&/g, "&amp;"))) throw new HttpError(409, L("Ce texte vient de changer. Cliquez de nouveau dessus.", "This text just changed. Click it again."), "site_change");
        if (!c.valeur.trim() && /^(a|button)$/.test(n.tag) && ms.filter((y) => plat(h.slice(y.debut, y.fin))).length === 1) throw new HttpError(400, L("Un bouton a besoin d'un texte. Pour l'enlever, choisissez « Masquer ».", "A button needs text. To remove it, choose “Hide”."));
        const [, deb, fin] = /^(\s*)[\s\S]*?(\s*)$/.exec(brut)!;
        out = out.slice(0, m.debut) + deb + ecrire(c.valeur.trim()) + fin + out.slice(m.fin);
      }
      x.s.html = out; delete x.s.links;
      dit = L("Texte modifié.", "Text changed.");
    } else {
      let a: Noeud | null = n;
      while (a && a.tag !== "a" && a.tag !== "button") a = a.parent;
      if (!a) throw new HttpError(409, L("Cet élément n'est pas un bouton ni un lien.", "This element isn't a button or a link."));
      const dehors = /^(https:\/\/[^\s"'<>]+|tel:\+?[\d .]+|mailto:[^\s"'<>]+@[^\s"'<>]+)$/.test(g.vers), interne = t.pages.some((p) => p.key === g.vers.split(":")[0]);
      if (!dehors && !interne) throw new HttpError(400, L("Choisissez une page de votre site, ou écrivez une adresse complète qui commence par https://.", "Pick a page of your site, or type a full address starting with https://."));
      if (dehors && a.tag === "button") throw new HttpError(409, L("Ce bouton ne peut mener qu'à une page de votre site.", "This button can only lead to a page of your site."));
      let o = h.slice(a.debut, a.finOuverture).replace(/\sdata-go="[^"]*"/, "").replace(/\s(?:href="[^"]*"|target="[^"]*"|rel="[^"]*"|onclick="return false")/g, "");
      const pose = dehors ? ` href="${ecrire(g.vers)}"${g.vers.startsWith("https") ? ` target="_blank" rel="noopener"` : ""}` : `${a.tag === "a" ? ` href="#" onclick="return false"` : ""} data-go="${ecrire(g.vers)}"`;
      o = o.replace(/^<[a-z]+/i, (m) => m + pose);
      x.s.html = h.slice(0, a.debut) + o + h.slice(a.finOuverture); delete x.s.links;
      dit = L("Lien modifié.", "Link changed.");
    }
  } else if (g.action === "photo") {
    const a = getAsset(g.assetId);
    if (!a || a.project_id !== projectId || a.deleted_at || !["image", "logo"].includes(a.kind)) throw new HttpError(404, L("Cette image n'est plus dans vos fichiers.", "This image is no longer in your files."));
    const x = section(g.uid), h = sectionHtml(x.s), top = arbre(h).enfants[0];
    const n = g.path ? trouver(h, g) : top ? [top, ...parcours(top)].find((y) => image(y) !== null && image(y) === g.src) ?? null : null;
    if (!n || image(n) === null) throw introuvable(g);
    const o = h.slice(n.debut, n.finOuverture), old = image(n)!;
    x.s.html = h.slice(0, n.debut) + o.replace(old, () => assetUrl({ id: a.id })) + h.slice(n.finOuverture);
    delete x.s.links;
    dit = L("Photo remplacée.", "Photo replaced.");
  } else if (g.action === "couleur") {
    const x = section(g.uid), sel = regle(g.uid, g.path ?? null), propres = /^(?:color|background|border-color)/;
    const fond = g.fond ?? null, couleur = g.couleur ?? (fond ? encre(fond) : null);
    const bouton = /^(a|button)$/.test(g.tag ?? "");
    poserRegle(x.s, sel, [fond && `background:${fond}!important`, fond && bouton && `border-color:${fond}!important`, couleur && `color:${couleur}!important`].filter(Boolean).join(";") || null, propres);
    // Un fond de section : ses titres et ses textes prennent l'encre qui se lit dessus, ses boutons gardent la leur.
    if (!g.path) poserRegle(x.s, `${sel} :is(h1,h2,h3,h4,p,li,small,blockquote,figcaption,label,summary,dt,dd)`, fond ? `color:${couleur}!important` : null, propres);
    dit = fond || couleur ? L("Couleur modifiée.", "Colour changed.") : L("Couleur d'origine remise.", "Original colour restored.");
  } else if (g.action === "masquer" || g.action === "remontrer") {
    const x = section(g.uid);
    poserRegle(x.s, regle(g.uid, g.path), g.action === "masquer" ? "display:none!important" : null, /^display:none!important$/);
    dit = g.action === "masquer" ? L("Élément masqué. Vous pouvez le remontrer depuis sa section.", "Element hidden. You can show it again from its section.") : L("Élément remontré.", "Element shown again.");
  } else if (g.action === "cacher") {
    const x = dansUnePage(g.uid);
    if (g.cachee && x.page.sections.filter((s) => !s.cachee && s.uid !== g.uid).length === 0) throw new HttpError(409, L("C'est la dernière section visible de cette page : ajoutez-en une autre d'abord, ou retirez la page.", "This is the page's last visible section: add another first, or remove the page."));
    if (g.cachee) x.s.cachee = true; else delete x.s.cachee;
    dit = g.cachee ? L("Section cachée : vos visiteurs ne la voient plus.", "Section hidden: visitors no longer see it.") : L("Section de nouveau visible.", "Section visible again.");
  } else if (g.action === "deplacer") {
    const x = dansUnePage(g.uid), a = x.index + g.sens;
    if (a < 0 || a >= x.page.sections.length) throw new HttpError(409, L("La section est déjà au bord de la page.", "The section is already at the edge of the page."));
    const [s] = x.page.sections.splice(x.index, 1); x.page.sections.splice(a, 0, s);
    dit = g.sens < 0 ? L("Section montée.", "Section moved up.") : L("Section descendue.", "Section moved down.");
  } else if (g.action === "retirer") {
    const x = dansUnePage(g.uid);
    if (x.page.sections.length === 1) throw new HttpError(409, L("C'est la seule section de cette page : retirez plutôt la page.", "This is the page's only section: remove the page instead."));
    x.page.sections.splice(x.index, 1);
    dit = L("Section retirée. « Annuler » la fait revenir.", "Section removed. “Undo” brings it back.");
  } else if (g.action === "dupliquer") {
    const x = dansUnePage(g.uid), u = newUid();
    x.page.sections.splice(x.index + 1, 0, { ...JSON.parse(JSON.stringify(x.s)), uid: u, ...(x.s.css ? { css: x.s.css.split(g.uid).join(u) } : {}) });
    nouvelle = u; dit = L("Section copiée juste en dessous : changez ses textes et sa photo.", "Section copied just below: change its text and photo.");
  } else if (g.action === "disposition") {
    section(g.uid);
    try { t = applyStructure(t, [{ op: "construction", uid: g.uid, construction: g.construction }]); } catch { throw new HttpError(400, L("Cette disposition n'existe pas pour cette section.", "This layout doesn't exist for this section.")); }
    dit = L("Disposition changée.", "Layout changed.");
  } else if (g.action === "ajouter") {
    const pg = t.pages.find((p) => p.key === g.page);
    if (!pg) throw new HttpError(404, L("Cette page n'est plus dans votre site.", "This page is no longer on your site."));
    if (!sectionsAjoutables(projectId).some((s) => s.id === g.section)) throw new HttpError(400, L("Cette section ne va pas à votre site.", "This section doesn't suit your site."));
    const s = sectionNeuve(g.section, loadProject(projectId).brand?.name), i = g.apres ? pg.sections.findIndex((y) => y.uid === g.apres) : pg.sections.length - 1;
    pg.sections.splice(i + 1, 0, s);
    nouvelle = s.uid; page = pg.key; dit = L("Section ajoutée : cliquez sur ses textes et sa photo pour les remplir.", "Section added: click its text and photo to fill them in.");
  } else if (g.action === "page-ajouter") {
    const base = g.label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "page";
    let key = base; for (let i = 2; t.pages.some((p) => p.key === key) || /^(product|shop|cart|404|compte|home|article|journal|commande|merci|arrivee)/.test(key); i++) key = `page-${base}${i > 2 ? `-${i}` : ""}`.slice(0, 50);
    const titre = sectionNeuve("tn-presentation"), texte = sectionNeuve("tn-texte-photo");
    titre.html = titre.html!.replace("[À compléter : titre]", () => ecrire(g.label));
    t.pages.push({ key, label: g.label, sections: [titre, texte] });
    t.menu = validMenu(t, [...(t.menu ?? proposeMenu(avant, menuProducts(projectId), loadProject(projectId).business === "services" ? "services" : "products")), { label: g.label, to: key }]).menu;
    page = key; dit = L("Page ajoutée, et son lien posé dans le menu.", "Page added, with its link in the menu.");
  } else if (g.action === "page-renommer") {
    const pg = t.pages.find((p) => p.key === g.page);
    if (!pg) throw new HttpError(404, L("Cette page n'est plus dans votre site.", "This page is no longer on your site."));
    const vieux = pg.label; pg.label = g.label; page = pg.key;
    const autres = new Set<string>(), suivre = (m: { label: string; to: string }) => { if (m.to === pg.key && m.label === vieux) m.label = g.label; else if (m.to === pg.key && m.label !== g.label) autres.add(m.label); };
    for (const m of t.menu ?? []) { suivre(m); for (const c of m.children ?? []) { suivre(c); (c.items ?? []).forEach(suivre); } }
    // Un lien que le client avait nommé autrement garde son nom : le dire, plutôt que d'annoncer un menu changé.
    dit = autres.size ? L(`Page renommée. Dans le menu, son lien garde le nom que vous lui aviez donné : « ${[...autres].join(" », « ")} ».`, `Page renamed. In the menu, its link keeps the name you gave it: “${[...autres].join("”, “")}”.`) : L("Page renommée, dans le menu aussi.", "Page renamed, in the menu too.");
  } else if (g.action === "page-retirer") {
    const pg = t.pages.find((p) => p.key === g.page);
    if (!pg) throw new HttpError(404, L("Cette page n'est plus dans votre site.", "This page is no longer on your site."));
    if (pg.suit) throw new HttpError(409, L(`« ${pg.label} » suit votre catalogue : elle part toute seule quand le produit n'y est plus.`, `“${pg.label}” follows your catalogue: it goes away by itself when the product is no longer in it.`));
    if (pageObligatoire(t, projectId, g.page)) throw new HttpError(409, L(`« ${pg.label} » est une page dont tout site a besoin. Vous pouvez la renommer, ou changer ce qu'elle contient.`, `Every site needs “${pg.label}”. You can rename it or change what it contains.`));
    t.pages = t.pages.filter((p) => p.key !== g.page);
    if (t.menu) t.menu = validMenu(t, t.menu).menu;
    dit = L("Page retirée, et son lien enlevé du menu. « Annuler » la fait revenir.", "Page removed, along with its menu link. “Undo” brings it back.");
  } else if (g.action === "menu") {
    const v = validMenu(t, g.menu as MenuItem[]);
    if (v.dropped.length) throw new HttpError(400, L(`Ces liens ne mènent à aucune page : ${v.dropped.join(", ")}.`, `These links lead nowhere: ${v.dropped.join(", ")}.`));
    if (!v.menu.length) throw new HttpError(400, L("Gardez au moins un lien dans le menu.", "Keep at least one link in the menu."));
    t.menu = v.menu; dit = L("Menu enregistré.", "Menu saved.");
  } else {
    t.menu = validMenu(t, proposeMenu(t, menuProducts(projectId), loadProject(projectId).business === "services" ? "services" : "products")).menu;
    dit = L("Menu refait d'après vos pages et votre catalogue.", "Menu rebuilt from your pages and catalogue.");
  }
  const s = saveCustomTheme(projectId, t, { motif: dit.split(/[.:]/)[0].trim() });
  return { rev: s.rev, dit, ...(nouvelle ? { uid: nouvelle } : {}), ...(page ? { page } : {}) };
}

// ---------------------------------------------------------------- l'atelier du client : ce que l'écran lit d'un coup

/**
 * Ce que le site contient aujourd'hui : ses sections ET ce qu'elles prennent dans le projet (téléphone, horaires, plats, prix, mentions
 * légales, agenda ouvert…). La version préparée fige tout cela : un numéro changé dans « Activité » la rend dépassée, même quand le site
 * lui-même n'a pas été retouché. Sans cette empreinte, la mise en ligne repartait avec l'ancienne information.
 */
export function empreintesDuSite(projectId: string): { empreinte: string; sienne: string } {
  const { spec: x } = customThemeExport(projectId), b = loadProject(projectId).brand, sha = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex");
  const autour = [x.groups, x.templates, x.settings, x.store.pages, (x.store as { collections?: unknown }).collections ?? null];
  // `sienne` : ce qui vient de lui seul (ses mots, ses photos, ses prix, ses couleurs). La feuille et les gestes communs, que le Studio améliore de
  // son côté, n'y sont pas : sinon chaque amélioration du Studio lui dirait « tes changements attendent », alors qu'il n'a rien changé.
  const sections = Object.entries(x.customSections).map(([cle, s]) => [cle, s.liquid.replace(FEUILLE_ET_GESTES, "")]);
  return { empreinte: sha([autour, x.customSections]), sienne: sha([autour, sections, b?.palette ?? null, b?.fonts ?? null, b?.logo?.assetId ?? null]) };
}
const FEUILLE_ET_GESTES = /\{%-?\s*(stylesheet|javascript)\s*-?%\}[\s\S]*?\{%-?\s*end\1\s*-?%\}|<(style|script)\b[^>]*>[\s\S]*?<\/\2>/g;
type Prepare = { rev: number; versionId: string; numero: number; empreinte?: string; sienne?: string };
/**
 * La version préparée dit-elle encore vrai ? `retouche` : le site a été retouché depuis ; sinon, c'est une information du projet qui a changé. Ou
 * `duStudio` : rien n'a changé chez lui, seul l'affichage commun a été amélioré ; il en profitera à sa prochaine mise en ligne.
 */
export function versionPreparee(projectId: string): (Prepare & { aJour: boolean; retouche: boolean; duStudio: boolean }) | null {
  const t = loadCustomTheme(projectId), prepare = t && garde<Prepare>(projectId, PREPARE);
  if (!t || !prepare) return null;
  const retouche = prepare.rev !== t.rev, ici = retouche ? null : empreintesDuSite(projectId), aJour = !!ici && prepare.empreinte === ici.empreinte;
  return { ...prepare, retouche, aJour, duStudio: !aJour && !!ici && !!prepare.sienne && prepare.sienne === ici.sienne };
}

export function etatDuSite(projectId: string) {
  const t = siteDuClient(projectId);
  if (!t) return null;
  const p = loadProject(projectId), prepare = versionPreparee(projectId), hist = customThemeHistory(projectId);
  return {
    rev: t.rev, services: p.business === "services", dessine: siteDessine(t),
    pages: t.pages.map((pg) => ({ key: pg.key, label: pg.label, obligatoire: !!pg.suit || pageObligatoire(t, projectId, pg.key), ...(pg.suit && pg.product ? { suit: true } : {}), sections: pg.sections.map((s) => sectionVue(t, s.uid)!) })),
    autour: allSections(t).filter((x) => !x.page).map((x) => sectionVue(t, x.s.uid)!),
    menu: t.menu ?? [], destinations: destinations(t, projectId),
    palette: [...new Set(Object.values(p.brand?.palette ?? {}).filter((c): c is string => typeof c === "string" && COULEUR.test(c)))],
    versions: hist.map((v) => ({ rev: v.rev, le: v.at, quoi: v.motif ?? null })).reverse(), annuler: hist.length > 0, retablir: annulees(projectId, t.rev).length > 0,
    actuelle: { le: t.at, quoi: t.motif ?? null }, prepare: prepare && { rev: prepare.rev, versionId: prepare.versionId, numero: prepare.numero, aJour: prepare.aJour, retouche: prepare.retouche },
  };
}
function destinations(t: CustomTheme, projectId: string): { vers: string; label: string }[] {
  const familles = [...new Set(menuProducts(projectId).flatMap((x) => x.categories.map((c) => c.trim()).filter(Boolean)))], shop = t.pages.find((p) => p.key === "shop");
  return [...t.pages.filter((p) => p.key !== "404" && p.key !== "article").map((p) => ({ vers: p.key, label: p.label })), ...(shop ? familles.map((f) => ({ vers: `shop:${f}`, label: `${shop.label} · ${f}` })) : [])];
}

/** Ce qui manque avant la mise en ligne, sans rien enregistrer. */
export function avantLaMiseEnLigne(projectId: string) {
  const x = customThemeExport(projectId), uniques = (n: "bloquant" | "à savoir") => [...new Set(x.problems.filter((p) => p.level === n).map((p) => p.text))];
  return { bloquants: uniques("bloquant"), aSavoir: uniques("à savoir") };
}
/** Le client dit « ce site est prêt » : il devient la version que le Studio met en ligne ou exporte. Rien ne part tout seul. */
export function preparerLaMiseEnLigne(projectId: string, rev: number, o: { /** Avec son accord : ce qu'il ne peut pas donner s'en va. */ sansLesManques?: boolean } = {}) {
  const t = loadCustomTheme(projectId);
  if (!t) throw new HttpError(404, L("Aucun site à préparer.", "No site to prepare."));
  if (t.rev !== rev) throw new HttpError(409, L("Votre site vient de changer. Regardez l'aperçu, puis recommencez.", "Your site just changed. Check the preview, then try again."), "site_change");
  const r = installCustomTheme(projectId, { activate: true, dropMissing: o.sansLesManques });
  if (!r.ok) return { ok: false as const, bloquants: [...new Set(r.blocking)], aSavoir: r.notes };
  // Relue après l'installation : le site prêt sert alors de base, comme il servira de base à la prochaine lecture.
  noter(projectId, PREPARE, { rev: t.rev, versionId: r.versionId, numero: r.number, ...empreintesDuSite(projectId) } satisfies Prepare);
  return { ok: true as const, versionId: r.versionId, numero: r.number, aSavoir: r.notes };
}
