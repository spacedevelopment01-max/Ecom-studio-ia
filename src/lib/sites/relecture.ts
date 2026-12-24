/**
 * LA RELECTURE DU SITE (23 décembre 2026, engagement 5 : « le site qui s'améliore »). Chaque mois, le site entier est relu PAR LE CODE : chaque page
 * est rendue comme un visiteur la reçoit, chaque lien suivi, chaque photo pesée, chaque texte destiné à Google mesuré, les visites lues. Aucune IA,
 * aucun appel à l'extérieur, et RIEN ne change : un constat porte la demande toute prête pour SINA, ou l'écran où il le règle lui-même. Un site
 * déjà bon le dit ; une amélioration est proposée quand même, tirée de ce qui existe chez lui. Ce que le code ne voit pas d'ici (un lien vers un
 * autre site, la vitesse chez le visiteur, la place dans Google) est dit, jamais supposé.
 */
import { formatInTimeZone } from "date-fns-tz";
import { Parser } from "htmlparser2";
import sharp from "sharp";
import { z } from "zod";
import { HttpError } from "../auth";
import { withContenus } from "../contenus";
import { withArticles } from "../contenus/articles";
import { hasCarte } from "../contenus/carte";
import { all, json, logError, now, one, run } from "../db";
import { L } from "../i18n-server";
import { metierDit } from "../imprimes/textes";
import { enqueue } from "../jobs";
import { projectPlan } from "../project-billing";
import { currentTheme, loadProject, notify, saveThemeVersion, type Project } from "../projects";
import { companyOf } from "../syna-agent/activity";
import { versionPreparee } from "../syna-agent/custom-theme/edition";
import { customThemeExport } from "../syna-agent/custom-theme/install";
import { renderCustomTheme } from "../syna-agent/custom-theme/render";
import type { controlerPages } from "../syna-agent/custom-theme/shots";
import { loadCustomTheme, saveCustomTheme, type CustomTheme } from "../syna-agent/custom-theme/theme";
import { pageName } from "../syna-agent/custom-theme/to-shopify";
import { journeyDuProjet } from "../syna-agent/fiche";
import { currentStep } from "../syna-agent/journey";
import { compileTheme, importedBinary, themeAssetBinary } from "../theme/compile";
import { libraryLoader } from "../theme/loader";
import { updatePage } from "../theme/pages";
import { renderPage } from "../theme/render";
import type { ThemeSpec } from "../theme/spec";
import { siteEnLigneAJour } from "./a-jour";
import { aCompleter, manifestOf, textePropose } from "./publish";
import { adressePubliqueDuSite, ensureSiteTables, livePublication } from "./store";

/** Un mégaoctet : près d'une seconde d'attente par photo sur un téléphone en 4G (pesée à la taille où la page la demande). */
export const LOURD = 1024 * 1024;
/** Google coupe un titre vers soixante signes et une description vers cent soixante : on ne chicane pas pour deux signes de trop. */
export const TITRE_COUPE = 65, DESCRIPTION_COUPE = 165;
const PAGES_MAX = 120, JOUR = 86_400_000;

export type Genre = "telephone" | "lien" | "manque" | "page" | "photo" | "google" | "en-ligne" | "produit" | "idee";
export type Point = { cle: string; genre: Genre; /** Dit par SINA, au tutoiement. */ dit: string; /** La demande prête à lui envoyer. */ demande: string; /** L'onglet où il le règle lui-même ; aucun quand c'est SINA qui s'en occupe. */ onglet: string | null };
export type TexteGoogle = { cle: string; nom: string; titre: string; description: string; mal: ("titre-absent" | "titre-long" | "description-absente" | "description-commune" | "description-longue")[]; /** Repris de ses propres phrases, jamais inventé ; vide quand la page n'en a pas. */ propose: { titre: string; description: string } };
export type Visites = { lues: false; pourquoi: string } | { lues: true; jours: number; vues: number; pages: { nom: string; vues: number }[]; jamais: string[] };
export type Relecture = {
  mois: string; le: number; marque: string;
  /** Ce que ses visiteurs voient, ce qui partira en ligne, ou ce qui part dans sa boutique. */
  vue: "en-ligne" | "a-mettre-en-ligne" | "boutique";
  pages: number; toutes: boolean; liens: number; dehors: number; photos: number; plusLourde: number;
  /** Les pages affichées sur un écran de téléphone ; absent : elles n'ont pas pu l'être, et la carte le dit. */
  telephone?: number;
  aCorriger: Point[]; idees: Point[]; google: TexteGoogle[]; /** Toutes les pages dont il choisit ce que Google montre. */ pagesGoogle: { cle: string; nom: string }[]; visites: Visites;
  /** Ce qui était à corriger à la relecture d'avant et ne l'est plus. */
  regle: string[];
};
export type VueRelecture = { etat: "rien" } | { etat: "a-lire"; dit: string } | ({ etat: "lue"; dit: string; /** Le site a changé depuis : une relecture dira ce qui est réglé. */ change: boolean } & Relecture);

// ---------------------------------------------------------------- lire une page comme un visiteur la reçoit

type Lien = { href: string; dit: string; zone: "haut" | "bas" | "page"; /** Un script s'en occupe (menu, cookies, tiroir) : une adresse vide y est normale. */ script: boolean };
export type PageLue = { titre: string; description: string; phrases: string[]; titres: string[]; texte: string; liens: Lien[]; photos: { nom: string; largeur: number }[]; reperes: Set<string>; formulaire: boolean };

const MUETTES = new Set(["script", "style", "template", "noscript", "svg", "dialog"]);
const PHOTO = /\/assets\/([A-Za-z0-9._%+@-]+\.(?:jpe?g|png|webp|gif|avif))(?:\?(?:[^"')\s]*&)?width=(\d+))?/i;
const net = (s: string) => s.replace(/[\u00ad\u200b]/g, "").replace(/\s+/g, " ").trim();

/** Ce qu'un visiteur lit, touche et télécharge ; ce qui est caché (fenêtre fermée, panier d'un site qui ne vend pas) n'existe pas pour lui. */
export function lireLaPage(html: string, boutique = false): PageLue {
  const r: PageLue = { titre: "", description: "", phrases: [], titres: [], texte: "", liens: [], photos: [], reperes: new Set(), formulaire: false };
  const pile: { tag: string; cache: boolean; zone: Lien["zone"]; corps: boolean }[] = [{ tag: "", cache: false, zone: "page", corps: false }];
  let lien: Lien | null = null, secours = "", bloc: { tag: string; texte: string } | null = null;
  const p = new Parser({
    onopentag(tag, a) {
      const sur = pile.at(-1)!, groupe = a["data-es-section"] ?? "";
      const cache = sur.cache || MUETTES.has(tag) || "hidden" in a || /display\s*:\s*none/i.test(a.style ?? "") || (!boutique && /cart-?drawer|panier-cote/i.test(`${tag} ${a.id ?? ""} ${a.class ?? ""}`));
      const zone = groupe.startsWith("group:header") || (tag === "header" && !sur.corps) ? "haut" : groupe.startsWith("group:footer") || (tag === "footer" && !sur.corps) ? "bas" : sur.zone;
      pile.push({ tag, cache, zone, corps: sur.corps || tag === "main" });
      if (a.id) r.reperes.add(a.id);
      if (a.name) r.reperes.add(a.name);
      if (tag === "meta" && a.name === "description") r.description = net(a.content ?? "");
      if (cache) return;
      const ph = PHOTO.exec(tag === "img" ? a.src ?? "" : a.style ?? "");
      if (ph) r.photos.push({ nom: decodeURIComponent(ph[1]), largeur: Number(ph[2] ?? 0) });
      if (tag === "form" && zone === "page") r.formulaire = true;
      if (tag === "a" && "href" in a) {
        const script = Object.keys(a).some((k) => (/^(data-|on|aria-(controls|expanded|haspopup)$)/.test(k) && k !== "data-go" && !(k === "onclick" && /^return false;?$/.test(a.onclick)))) || a.role === "button";
        lien = { href: a.href.trim(), dit: "", zone, script }; secours = net(a["aria-label"] ?? a.title ?? "");
      }
      if (tag === "img" && lien) secours ||= net(a.alt ?? "");
      if (/^(p|h[1-4]|summary)$/.test(tag)) bloc = { tag, texte: "" };
      if (tag === "br") { if (lien) lien.dit += " "; if (bloc) bloc.texte += " "; }
    },
    ontext(t) {
      const ici = pile.at(-1)!;
      if (ici.tag === "title" && !ici.cache) { r.titre += t; return; }
      if (ici.cache) return;
      if (lien) lien.dit += t;
      if (bloc) bloc.texte += t;
      r.texte += t;
    },
    onclosetag(tag) {
      const ici = pile.length > 1 ? pile.pop()! : pile[0];
      if (ici.cache) return;
      if (tag === "a" && lien) { r.liens.push({ ...lien, dit: net(lien.dit) || secours }); lien = null; }
      if (bloc && bloc.tag === tag) { const x = net(bloc.texte); if (x) { if (tag !== "p") r.titres.push(x); else if (ici.corps) r.phrases.push(x); } bloc = null; }
      if (/^(p|h\d|li|div|section|summary|td|br|a|span)$/.test(tag)) r.texte += " ";
    },
  }, { decodeEntities: true });
  p.write(html); p.end();
  return { ...r, titre: net(r.titre) };
}

// ---------------------------------------------------------------- le site tel qu'il est aujourd'hui

type Site = { spec: ThemeSpec; sien: CustomTheme | null; bloquants: string[] };
/** Son site est monté et validé (ou né d'un thème) : pendant que SINA le construit, il n'y a rien à relire. */
function siteFini(p: Project, sien: CustomTheme | null): boolean {
  if (!sien && !currentTheme(p.id)) return false;
  if (livePublication(p.id) || sien?.chosen || versionPreparee(p.id)) return true;
  const fil = journeyDuProjet(p.id);
  return !fil || !!fil.j.delivery || currentStep(fil.j) > 6;
}
/** Ce qui partirait en ligne maintenant : ses retouches, ses articles et ses contenus compris. */
function leSite(p: Project): Site | null {
  const sien = loadCustomTheme(p.id);
  if (!siteFini(p, sien)) return null;
  const x = sien ? customThemeExport(p.id) : null;
  return { spec: withContenus(withArticles(x ? x.spec : currentTheme(p.id)!.spec as ThemeSpec, p.id), p.id), sien, bloquants: [...new Set((x?.problems ?? []).filter((q) => q.level === "bloquant").map((q) => q.text))] };
}
/** De quoi savoir, sans rien rendre, si le site a bougé depuis la relecture. */
const marqueDuSite = (projectId: string): string => [loadCustomTheme(projectId)?.rev ?? "", currentTheme(projectId)?.version.id ?? "", livePublication(projectId)?.id ?? ""].join("/");

/** Pages d'une plateforme de vente : elles existent dans sa boutique, jamais sur un site de services hébergé par le Studio. */
const DE_LA_BOUTIQUE = /^\/(cart|account|checkout|search|password)(?:\/|$)/;
const JAMAIS_HEBERGE = /^\/(cart|account|checkout|search|password|contact$|collections\/all|products\/?)/;
const interne = (href: string): string | null => {
  if (!href.startsWith("/") || href.startsWith("//")) return null;
  const c = href.split(/[?#]/)[0]; let d = c;
  try { d = decodeURI(c); } catch { /* adresse mal écrite : gardée telle quelle */ }
  return d.replace(/\/+$/, "") || "/";
};

async function lirePages(s: Site, boutique: boolean, origine: string): Promise<{ pages: Map<string, PageLue & { manques: string[] }>; mortes: Set<string>; toutes: boolean }> {
  const opts = { spec: s.spec, base: "", files: compileTheme(s.spec), cart: [], publicOrigin: origine }, pages = new Map<string, PageLue & { manques: string[] }>(), mortes = new Set<string>(), vues = new Set<string>();
  const file = ["/", ...s.spec.store.pages.map((x) => `/pages/${x.handle}`), ...s.spec.store.policies.map((x) => `/policies/${x.handle}`), ...(s.spec.store.articles ?? []).map((a) => `/blogs/journal/${a.handle}`)];
  while (file.length) {
    const chemin = file.shift()!;
    if (vues.has(chemin) || /^\/(assets|__)/.test(chemin) || (boutique ? DE_LA_BOUTIQUE : JAMAIS_HEBERGE).test(chemin)) continue;
    if (pages.size >= PAGES_MAX) return { pages, mortes, toutes: false };
    vues.add(chemin);
    const r = await renderPage(opts, chemin, new URLSearchParams());
    if (r.status !== 200) { mortes.add(chemin); continue; }
    const lue = lireLaPage(r.html, boutique);
    pages.set(chemin, { ...lue, manques: aCompleter(r.html) });
    for (const l of lue.liens) { const c = interne(l.href); if (c && !vues.has(c)) file.push(c); }
  }
  return { pages, mortes, toutes: true };
}

/** Le nom d'une page tel qu'il le lit dans le Studio. */
function nommer(spec: ThemeSpec): (chemin: string) => string {
  const st = spec.store, noms = new Map<string, string>([["/", L("Accueil", "Home")], ["/collections/all", L("La boutique", "The shop")], ["/blogs/journal", L("Le journal", "The journal")]]);
  for (const x of st.pages) noms.set(`/pages/${x.handle}`, x.title);
  for (const x of st.policies) noms.set(`/policies/${x.handle}`, x.title);
  for (const x of st.collections ?? []) if (x.handle !== "all") noms.set(`/collections/${x.handle}`, x.title);
  for (const x of [st.product, ...(st.products ?? [])]) if (x) noms.set(`/products/${x.handle}`, x.title);
  for (const x of st.articles ?? []) noms.set(`/blogs/journal/${x.handle}`, x.title);
  for (const x of st.biens ?? []) noms.set(`/pages/bien/${x.handle}`, x.title);
  return (chemin) => net(noms.get(chemin) ?? chemin);
}
const g = (s: string) => L(`« ${s} »`, `“${s}”`);
const plier = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** « A », « B » et 3 autres. `total` : combien elles sont vraiment, quand deux portent le même nom. */
const liste = (noms: string[], max = 4, total = noms.length) => {
  const vus = noms.slice(0, max).map(g), reste = total - vus.length;
  return reste > 0 ? L(`${vus.join(", ")} et ${reste} autre${reste > 1 ? "s" : ""}`, `${vus.join(", ")} and ${reste} more`) : vus.length > 1 ? `${vus.slice(0, -1).join(", ")} ${L("et", "and")} ${vus.at(-1)}` : vus[0] ?? "";
};
const poidsDit = (o: number) => (o >= 1024 * 1024 ? L(`${(o / 1048576).toFixed(1).replace(".", ",")} Mo`, `${(o / 1048576).toFixed(1)} MB`) : L(`${Math.round(o / 1024)} Ko`, `${Math.round(o / 1024)} KB`));

// ---------------------------------------------------------------- les constats

const RESEAUX: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", pinterest: "Pinterest", linkedin: "LinkedIn", youtube: "YouTube", twitter: "X", x: "X" };
/** Le réseau social dont ce lien ouvre la page d'accueil, sans compte derrière ; sinon null. */
const reseauSansCompte = (href: string): string | null => { try { const u = new URL(href, "https://x.invalid"); return u.pathname.replace(/\/+$/, "") === "" && !u.search ? RESEAUX[u.hostname.replace(/^(?:www|m|fr|fr-fr)\./, "").split(".")[0]] ?? null : null; } catch { return null; } };
/** Pourquoi ce lien ne sert à rien, ou null s'il mène quelque part (ou si le Studio ne peut pas le savoir). */
function lienPerdu(l: Lien, page: PageLue, o: { mortes: Set<string>; boutique: boolean }): "vide" | "absente" | "reseau" | null {
  if (l.href === "" || l.href === "#") return l.script ? null : "vide";
  if (l.href.startsWith("#")) return l.script || page.reperes.has(decodeURIComponent(l.href.slice(1))) || /cookie|top|haut/i.test(l.href + l.dit) ? null : "vide";
  if (/^tel:/i.test(l.href)) return l.href.replace(/\D/g, "").length >= 6 ? null : "vide";
  if (/^mailto:/i.test(l.href)) return /@/.test(l.href) ? null : "vide";
  const c = interne(l.href);
  if (c) return o.mortes.has(c) || (!o.boutique && JAMAIS_HEBERGE.test(c)) ? "absente" : null;
  return reseauSansCompte(l.href) ? "reseau" : null;
}

function constatsDesLiens(pages: Map<string, PageLue>, mortes: Set<string>, boutique: boolean, nom: (c: string) => string): Point[] {
  const vus = new Map<string, { l: Lien; pourquoi: "vide" | "absente" | "reseau"; page: string; fois: number }>();
  for (const [chemin, page] of pages) for (const l of page.liens) {
    const pourquoi = lienPerdu(l, page, { mortes, boutique });
    if (!pourquoi) continue;
    const k = `${l.zone === "page" ? chemin : l.zone}|${l.dit}|${l.href}`, x = vus.get(k);
    if (x) x.fois += l.zone === "page" ? 1 : 0; else vus.set(k, { l, pourquoi, page: chemin, fois: 1 });
  }
  return [...vus].map(([cle, { l, pourquoi, page, fois }]) => {
    const quoi = l.dit ? g(l.dit.slice(0, 60)) : L("une image", "an image"), reseau = pourquoi === "reseau" ? reseauSansCompte(l.href)! : "", du = /^[AEIOUY]/.test(reseau) ? `d'${reseau}` : `de ${reseau}`;
    const ou = l.zone === "haut" ? [L("En haut de ton site", "At the top of your site"), L("En haut de mon site", "At the top of my site")] : l.zone === "bas" ? [L("En bas de ton site", "At the bottom of your site"), L("En bas de mon site", "At the bottom of my site")] : [L(`Sur ${g(nom(page))}`, `On ${g(nom(page))}`), L(`Sur ma page ${g(nom(page))}`, `On my page ${g(nom(page))}`)];
    if (reseau) return { cle: `lien:${cle}`, genre: "lien", onglet: "boutique", dit: L(`${ou[0]}, le lien ${reseau} ouvre l'accueil ${du}, pas ta page.`, `${ou[0]}, the ${reseau} link opens the ${reseau} home page, not yours.`), demande: L(`${ou[1]}, le lien ${reseau} doit mener à ma page : [ton adresse ${reseau}].`, `${ou[1]}, the ${reseau} link should lead to my page: [your ${reseau} address].`) } satisfies Point;
    const mene = pourquoi === "absente" ? L("mène à une page qui n'existe pas", "leads to a page that doesn't exist") : L("ne mène nulle part", "leads nowhere");
    return { cle: `lien:${cle}`, genre: "lien", onglet: "boutique", dit: `${ou[0]}, ${quoi} ${mene}${fois > 1 ? L(` (${fois} fois)`, ` (${fois} times)`) : ""}.`, demande: L(`${ou[1]}, ${quoi} ${mene} : fais-le mener au bon endroit.`, `${ou[1]}, ${quoi} ${mene}: make it lead to the right place.`) } satisfies Point;
  });
}

const JOURS = /^(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i;
/** Ce qui se remplit une fois, dans sa fiche d'entreprise, et vaut pour toutes ses pages légales. */
const DE_LA_FICHE = /m[ée]diateur|directeur de la publication|forme (?:de l'entreprise|juridique)|num[ée]ro (?:de )?si(?:ren|ret)|capital social|raison sociale/i;
/** Un manque, avec les mots de tous les jours : sept jours vides sont « tes horaires », une question sans réponse se dit comme telle. `a` : « mes » dans la demande qu'il envoie. */
function enMots(quoi: string[], marque: string, a: "ses" | "mes"): string[] {
  const jours = quoi.filter((x) => JOURS.test(x)).length, lui = a === "ses";
  const dits = [...new Set(quoi.map((x) => (jours > 1 && JOURS.test(x) ? L(lui ? "tes horaires" : "mes horaires", lui ? "your opening hours" : "my opening hours") : plier(x) === plier(marque) ? L(lui ? "ton adresse" : "mon adresse", lui ? "your address" : "my address") : x.endsWith("?") ? L(`la réponse à ${g(x)}`, `the answer to ${g(x)}`) : lui ? x : x.replace(/^ta /i, "ma ").replace(/^ton /i, "mon ").replace(/^tes /i, "mes "))).map((x) => (/^[A-ZÀ-Ý][a-zà-ÿ]/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x)))];
  // « zone d'intervention » et « zone d'intervention de l'entreprise » : la même chose, dite une fois.
  return dits.filter((x) => !dits.some((y) => y !== x && x.startsWith(`${y} `)));
}
/** Ce qui manque, dit une fois : une information absente partout (le pied de page) l'est « sur toutes tes pages » ; deux pages qui attendent la même chose se disent ensemble. */
function constatsDesManques(pages: Map<string, { manques: string[] }>, bloquants: string[], nom: (c: string) => string, marque: string): Point[] {
  const sur = new Map<string, string[]>(), out: Point[] = [];
  const pose = (cle: string, ou: [string, string], onglet: string, tout: string[]) => {
    const brut = tout.filter((x) => x !== textePropose());
    if (!brut.length) return out.push({ cle: `provisoire:${cle}`, genre: "manque", onglet, dit: L(`${ou[0]}, un texte provisoire attend ta relecture.`, `${ou[0]}, a placeholder text is waiting for your review.`), demande: L(`${ou[1]}, un texte provisoire est encore affiché : montre-le-moi et aide-moi à écrire le bon.`, `${ou[1]}, a placeholder text still shows: show it to me and help me write the right one.`) });
    const dits = (l: string[]) => `${l.slice(0, 5).join(" ; ")}${l.length > 5 ? L(` ; et ${l.length - 5} de plus`, `; and ${l.length - 5} more`) : ""}`;
    out.push({ cle: `manque:${cle}`, genre: "manque", onglet, dit: L(`${ou[0]}, il manque : ${dits(enMots(brut, marque, "ses"))}.`, `${ou[0]}, this is missing: ${dits(enMots(brut, marque, "ses"))}.`), demande: L(`${ou[1]}, il manque : ${dits(enMots(brut, marque, "mes"))}. Voici : [écris-le ici].`, `${ou[1]}, this is missing: ${dits(enMots(brut, marque, "mes"))}. Here it is: [write it here].`) });
  };
  for (const [c, x] of pages) for (const m of x.manques) sur.set(m, [...(sur.get(m) ?? []), c]);
  const fiche = [...sur.keys()].filter((m) => DE_LA_FICHE.test(m)), partout = pages.size > 3 ? [...sur].filter(([m, l]) => !fiche.includes(m) && l.length > pages.size * 0.6).map(([m]) => m) : [], groupes = new Map<string, { chemins: string[]; quoi: string[] }>();
  if (partout.length) pose("partout", [L("En bas de toutes tes pages", "At the bottom of all your pages"), L("En bas de toutes mes pages", "At the bottom of all my pages")], "boutique", partout);
  for (const [c, x] of pages) {
    const quoi = x.manques.filter((m) => !partout.includes(m) && !fiche.includes(m));
    if (!quoi.length) continue;
    const k = `${c.startsWith("/pages/bien/") ? "bien|" : ""}${quoi.join("|")}`, y = groupes.get(k);
    if (y) y.chemins.push(c); else groupes.set(k, { chemins: [c], quoi });
  }
  for (const { chemins, quoi } of groupes.values()) {
    const noms = [...new Set(chemins.map(nom))], n = chemins.length, biens = chemins[0].startsWith("/pages/bien/"), plusieurs = noms.length > 3, dits = plusieurs ? liste(noms, 3, n) : liste(noms, 3);
    const ou = plusieurs ? [L(`Sur ${n} ${biens ? "biens" : "pages"} (${dits})`, `On ${n} ${biens ? "properties" : "pages"} (${dits})`), L(`Sur ${n} ${biens ? "biens" : "pages"} de mon site (${dits})`, `On ${n} ${biens ? "properties" : "pages"} of my site (${dits})`)] : [L(`Sur ${dits}`, `On ${dits}`), L(`Sur ${noms.length > 1 ? "mes pages" : "ma page"} ${dits}`, `On my page${noms.length > 1 ? "s" : ""} ${dits}`)];
    pose(chemins[0], ou as [string, string], biens ? "biens" : "boutique", quoi);
  }
  // « Votre entreprise » a toutes ces cases ; la fiche de Gestion n'a ni directeur de la publication, ni capital à part.
  if (fiche.length) pose("fiche", [L("Dans tes informations légales", "In your legal information"), L("Dans mes informations légales", "In my legal information")], "boutique?entreprise=1", fiche);
  // Ce qui empêcherait son site de partir et qui ne se lit pas comme un manque : un texte d'exemple resté, une photo de produit à importer.
  const exemples = new Map<string, string[]>();
  for (const b of bloquants.filter((x) => !/à compléter/i.test(x))) {
    const m = /^(.+?) › (.+?) : (?:des textes|un texte) d'exemple/.exec(b);
    if (m) { exemples.set(m[1], [...(exemples.get(m[1]) ?? []), m[2].replace(/ à la tenue de la marque$/i, "")]); continue; }
    const photos = /^photos? de tes produits/i.test(b), court = photos ? b.replace(/\s*\([^)]*\)\s*$/, "") : b;
    out.push({ cle: `depart:${b.slice(0, 80)}`, genre: photos ? "produit" : "manque", onglet: photos ? "catalogue" : "boutique", dit: `${court.charAt(0).toUpperCase()}${court.slice(1)}${/[.!?]$/.test(court) ? "" : "."}`, demande: photos ? L("Voici les photos de mes produits.", "Here are the photos of my products.") : L(`Aide-moi à régler ceci sur mon site : ${court}`, `Help me fix this on my site: ${court}`) });
  }
  for (const [page, parties] of exemples) { const n = parties.length, ou = /pied de page/i.test(page) ? L("En bas de ton site", "At the bottom of your site") : /en-t[êe]te/i.test(page) ? L("En haut de ton site", "At the top of your site") : L(`Sur ${g(page)}`, `On ${g(page)}`); out.push({ cle: `exemple:${page}`, genre: "manque", onglet: "boutique", dit: n > 1 ? L(`${ou}, ${n} parties gardent un texte d'exemple (${liste(parties, 3)}).`, `${ou}, ${n} parts still have an example text (${liste(parties, 3)}).`) : L(`${ou}, ${g(parties[0])} garde un texte d'exemple.`, `${ou}, ${g(parties[0])} still has an example text.`), demande: L(`Remplace les textes d'exemple qui restent sur ${g(page)} (${liste(parties, 6)}) par les miens.`, `Replace the example texts left on ${g(page)} (${liste(parties, 6)}) with mine.`) }); }
  return out;
}

/** Les pages qu'un visiteur ou la loi attendent. La raison est vraie pour tout site professionnel en France ; ailleurs, elle reste un bon usage. */
function pagesQuiManquent(p: Project, pages: Map<string, PageLue>, nom: (c: string) => string): Point[] {
  const tout = [...pages].flatMap(([c, x]) => [c, nom(c), ...x.titres]).join("\n"), boutique = p.business !== "services", out: Point[] = [];
  const attendues: { cle: string; si: RegExp; nom: string; pourquoi: string }[] = [
    { cle: "contact", si: /contact|nous (?:écrire|joindre)|nous trouver/i, nom: L("Contact", "Contact"), pourquoi: L("c'est là qu'on cherche comment te joindre", "that's where people look for how to reach you") },
    { cle: "legal", si: /mentions l[ée]gales|informations l[ée]gales|legal/i, nom: L("Mentions légales", "Legal notice"), pourquoi: L("la loi la demande à tout site professionnel", "the law requires it on any professional site") },
    { cle: "confidentialite", si: /confidentialit|donn[ée]es personnelles|donn[ée]es et cookies|privacy/i, nom: L("Confidentialité", "Privacy"), pourquoi: L("la loi la demande dès qu'un formulaire garde un nom ou une adresse", "the law requires it as soon as a form keeps a name or an address") },
    ...(boutique ? [
      { cle: "cgv", si: /conditions (?:g[ée]n[ée]rales|de vente)|\bcgv\b|terms/i, nom: L("Conditions de vente", "Terms of sale"), pourquoi: L("la loi les demande avant toute vente", "the law requires them before any sale") },
      { cle: "retours", si: /retour|livraison|shipping|returns/i, nom: L("Livraison et retours", "Shipping and returns"), pourquoi: L("on la lit avant d'acheter", "people read it before buying") },
    ] : [{ cle: "offre", si: /prestation|service|tarif|\bcarte\b|\bmenu\b|\bbiens?\b|acheter|louer|soins?|ateliers?|formules?/i, nom: L("Prestations et tarifs", "Services and prices"), pourquoi: L("c'est ce qu'on vient chercher en premier", "it's what people come for first") }]),
  ];
  for (const x of attendues) if (!x.si.test(tout)) out.push({ cle: `page:${x.cle}`, genre: "page", onglet: null, dit: L(`Il manque une page ${g(x.nom)} : ${x.pourquoi}.`, `A ${g(x.nom)} page is missing: ${x.pourquoi}.`), demande: L(`Ajoute à mon site la page ${g(x.nom)}.`, `Add the ${g(x.nom)} page to my site.`) });
  return out;
}

const SANS_GOOGLE = /mentions|l[ée]gal|confidentialit|cookies|\bcgv\b|conditions|donnees-et|privacy|connexion|mon-compte|mot-de-passe|commande|confirmation|envoyee|merci|favoris|alertes|mon-espace|mes-adresses|informations-personnelles|retrouver|panier/i;
const phrasesDe = (x: string) => x.match(/[^.!?…]+(?:[.!?…]+(?=\s|$)|$)/g)?.map((y) => y.trim()).filter(Boolean) ?? [];
/** Une description faite de ses propres phrases, entières : jamais une phrase coupée ni inventée, jamais la même que celle d'une autre page (`prises`). */
const RETOUR_NOUS = /(?:retours?|renvoi|returns?)\b[^.!?]{0,60}?(?:à notre charge|à nos frais|at our (?:own )?(?:expense|cost))|\bretours? (?:est |sont )?(?:gratuits?|offerts?)\b|\bfree returns?\b/i;
const RETOUR_LUI = /(?:retours?|renvoi|returns?)\b[^.!?]{0,60}?(?:à (?:ta|votre) charge|à (?:tes|vos) frais|at your (?:own )?(?:expense|cost))/i;
/** Deux réponses sur les frais de retour : l'acheteur retient celle qui l'arrange, et il peut l'exiger. Une page qui dit les deux (« à votre charge, sauf défaut ») explique une règle : elle ne compte pas. */
export function retoursContraires(pages: Map<string, Pick<PageLue, "texte">>, nom: (cle: string) => string): Point[] {
  const lues = [...pages].map(([cle, x]) => ({ cle, nous: RETOUR_NOUS.test(x.texte), lui: RETOUR_LUI.test(x.texte) })), nous = lues.find((x) => x.nous && !x.lui), lui = lues.find((x) => x.lui && !x.nous);
  if (!nous || !lui) return [];
  return [{ cle: "retours:deux-reponses", genre: "manque", onglet: null, dit: L(`Ton site donne deux réponses sur les frais de retour : ${g(nom(nous.cle))} les prend à ta charge, ${g(nom(lui.cle))} les laisse à ton client. Il peut exiger la première.`, `Your site gives two answers about return costs: ${g(nom(nous.cle))} says you pay, ${g(nom(lui.cle))} says the customer pays. They can hold you to the first.`), demande: L("Mon site dit deux choses sur les frais de retour. Rappelle-moi ce que j'ai décidé, puis écris la même réponse partout.", "My site says two things about return costs. Remind me what I decided, then write the same answer everywhere.") }];
}

export function descriptionDepuis(page: Pick<PageLue, "phrases">, prises: ReadonlySet<string> = new Set()): string {
  const l = page.phrases.filter((x) => x.length >= 30 && !/\[|À compléter|\d{5}/i.test(x)).flatMap(phrasesDe);
  for (let debut = 0; debut < l.length; debut++) {
    let d = "";
    for (const ph of l.slice(debut)) { const suite = d ? `${d} ${ph}` : ph; if (suite.length > 155) { if (d) break; continue; } d = suite; if (d.length >= 90) break; }
    if (d.length >= 30 && !prises.has(d)) return d;
  }
  return "";
}
const sansLaMarque = (titre: string, marque: string) => (marque ? titre.replace(new RegExp(`\\s*[|–—·-]\\s*${marque.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}.*$`, "i"), "").trim() : titre);

/** Les pages que ses clients cherchent dans Google et dont il choisit le titre et la phrase (l'accueil et ses pages ; jamais ses mentions ni un panier). */
function pagesPourGoogle(p: Project, s: Site, pages: Map<string, PageLue>, nom: (c: string) => string): [string, PageLue][] {
  const siennes = new Set(["/", ...(s.sien ? s.sien.pages.map((x) => `/pages/${pageName(x.key)}`) : (currentTheme(p.id)!.spec as ThemeSpec).store.pages.map((x) => `/pages/${x.handle}`))]);
  return [...pages].filter(([c]) => siennes.has(c) && !SANS_GOOGLE.test(`${c} ${nom(c)}`));
}
/** Celles dont le titre ou la phrase a un défaut, avec ses propres phrases à mettre à la place. */
function textesGoogle(p: Project, s: Site, utiles: [string, PageLue][], nom: (c: string) => string): TexteGoogle[] {
  const marque = net(s.spec.store.shopName || p.brand?.name || p.name), compte = new Map<string, number>(), proposees = new Set<string>();
  for (const [, x] of utiles) if (x.description) compte.set(x.description, (compte.get(x.description) ?? 0) + 1);
  const metier = p.product?.category ? metierDit(p, 57 - marque.length) : "", ville = p.business === "services" ? net((p.services?.address ?? "").match(/\d{5}\s+([^,]+)/)?.[1] ?? "") || net(p.services?.area ?? "").split(/[,;/]/)[0].trim() : "";
  return utiles.flatMap(([c, x]) => {
    const mal: TexteGoogle["mal"] = [], titre = net(x.titre), nu = sansLaMarque(titre, marque);
    if (c === "/" && (!titre || titre.toLowerCase() === marque.toLowerCase())) mal.push("titre-absent");
    else if (nu.length > TITRE_COUPE) mal.push("titre-long");
    if (!x.description) mal.push("description-absente"); else if ((compte.get(x.description) ?? 0) > 1) mal.push("description-commune"); else if (x.description.length > DESCRIPTION_COUPE) mal.push("description-longue");
    if (!mal.length) return [];
    const prises = new Set([...compte.keys(), ...proposees]);
    const essais = [[marque, `${metier}${ville ? L(` à ${ville}`, ` in ${ville}`) : ""}`], [marque, metier]].map(([a, b]) => (b ? `${a} | ${b}` : a)), garder = !mal.some((m) => m.startsWith("titre")), description = mal.some((m) => m.startsWith("description")) ? descriptionDepuis(x, prises) : x.description;
    proposees.add(description);
    return [{ cle: c, nom: nom(c), titre, description: x.description, mal, propose: { titre: garder ? titre : c === "/" ? essais.find((t) => t.length <= 60 && t !== marque) ?? "" : `${nom(c)} | ${marque}`.slice(0, 60), description } }];
  });
}

function pointGoogle(t: TexteGoogle[]): Point[] {
  if (!t.length) return [];
  const sans = t.filter((x) => x.mal.some((m) => m === "description-absente" || m === "description-commune")), longs = t.filter((x) => x.mal.some((m) => m.endsWith("long") || m.endsWith("longue"))), accueil = t.some((x) => x.mal.includes("titre-absent"));
  const dits = [
    accueil ? L("ton accueil n'y dit que ton nom, pas ce que tu fais", "your home page only says your name there, not what you do") : "",
    sans.length ? (sans.length > 1 ? L(`${sans.length} pages n'ont pas leur phrase à elles (${liste(sans.map((x) => x.nom), 3)})`, `${sans.length} pages don't have a sentence of their own (${liste(sans.map((x) => x.nom), 3)})`) : L(`${g(sans[0].nom)} n'a pas sa phrase à elle`, `${g(sans[0].nom)} has no sentence of its own`)) : "",
    longs.length ? (longs.length > 1 ? L(`${longs.length} pages ont un texte trop long, que Google coupe`, `${longs.length} pages have a text that is too long, and Google cuts it`) : L(`le texte de ${g(longs[0].nom)} est trop long, Google le coupe`, `the text of ${g(longs[0].nom)} is too long, Google cuts it`)) : "",
  ].filter(Boolean);
  return [{ cle: "google", genre: "google", onglet: null, dit: L(`Dans Google : ${dits.join(" ; ")}.`, `In Google: ${dits.join("; ")}.`), demande: L(`Écris le titre et la phrase que Google montre pour ${t.length > 1 ? "ces pages" : "cette page"} de mon site : ${liste(t.map((x) => x.nom), 12)}.`, `Write the title and sentence Google shows for ${t.length > 1 ? "these pages" : "this page"} of my site: ${liste(t.map((x) => x.nom), 12)}.`) }];
}

/** Ce que chaque photo pèse, à la taille où la page la demande. Une photo introuvable vaut -1. */
async function peser(spec: ThemeSpec, pages: Map<string, PageLue>): Promise<{ nom: string; page: string; poids: number }[]> {
  const out = new Map<string, { nom: string; page: string; poids: number }>();
  for (const [chemin, page] of pages) for (const ph of page.photos) {
    const cle = `${ph.nom}?${ph.largeur}`;
    if (out.has(cle)) continue;
    const bin = (spec.files[ph.nom] ? await themeAssetBinary(spec, ph.nom, libraryLoader).catch(() => null) : null) ?? importedBinary(spec, ph.nom);
    let poids = bin?.data.length ?? -1;
    // Une photo demandée en petit part en petit (sites/serve.ts) : c'est ce poids-là que le visiteur reçoit.
    if (bin && poids > LOURD && ph.largeur && !/gif/.test(bin.mime)) poids = (await sharp(bin.data).resize({ width: ph.largeur, withoutEnlargement: true }).toBuffer().catch(() => bin.data)).length;
    out.set(cle, { nom: ph.nom, page: chemin, poids });
  }
  return [...out.values()];
}

// ---------------------------------------------------------------- ses visites

/** Une page de service (mentions, compte, confirmation) que personne n'ouvre n'apprend rien à personne. */
const SANS_VISITE = new RegExp(`${SANS_GOOGLE.source}|\\/policies\\/|\\/404`, "i");
/** Trente jours de visites, page par page, quand le Studio les compte lui-même ; sinon, pourquoi elles ne se lisent pas. */
function lesVisites(p: Project, pages: Map<string, PageLue>, nom: (c: string) => string, at: number): Visites & { chemins?: { page: string; vues: number }[]; seules?: string[] } {
  const live = livePublication(p.id);
  if (!live) return { lues: false, pourquoi: p.business === "services" ? L("Tes visites se compteront page par page dès que ton site sera en ligne.", "Your visits will be counted page by page as soon as your site is online.") : L("Ta boutique est chez sa plateforme : ses visites page par page se lisent là-bas.", "Your shop lives on its platform: its page-by-page visits are read there.") };
  const pubs = all<{ id: string; created_at: number }>("SELECT id, created_at FROM site_publications WHERE project_id=? ORDER BY created_at", p.id), depuis = Math.max(pubs[0]?.created_at ?? live.created_at, at - 30 * JOUR), jourDe = (t: number) => new Date(t).toISOString().slice(0, 10);
  const chemins = all<{ page: string; vues: number }>("SELECT page, SUM(vues) vues FROM visites WHERE project_id=? AND jour BETWEEN ? AND ? GROUP BY page ORDER BY vues DESC", p.id, jourDe(depuis), jourDe(at)).map((x) => ({ page: interne(x.page) ?? x.page, vues: x.vues })).filter((x) => pages.has(x.page));
  // « Jamais ouverte » ne se dit que d'une page que ses visiteurs ont eu le temps de voir : en ligne depuis deux semaines au moins.
  const anciennes = new Set(pubs.filter((x) => x.created_at <= at - 14 * JOUR).flatMap((x) => manifestOf(p.id, x.id)?.pages ?? [])), vues = new Set(chemins.map((x) => x.page));
  const seules = [...pages.keys()].filter((c) => anciennes.has(c) && !vues.has(c) && !SANS_VISITE.test(`${c} ${nom(c)}`));
  return { lues: true, jours: Math.max(1, Math.round((at - depuis) / JOUR)), vues: chemins.reduce((t, x) => t + x.vues, 0), pages: chemins.slice(0, 5).map((x) => ({ nom: nom(x.page), vues: x.vues })), jamais: seules.slice(0, 6).map(nom), chemins, seules };
}

// ---------------------------------------------------------------- l'amélioration du mois

const mots = (s: string) => plier(s).split(/[^a-z0-9]+/).filter((x) => x.length > 3);
/** De quoi aller plus loin, tiré de ce qui existe vraiment chez lui ; jamais vide. La première est celle qu'il n'a pas vue récemment. */
function idees(p: Project, spec: ThemeSpec, pages: Map<string, PageLue>, nom: (c: string) => string, v: ReturnType<typeof lesVisites>, at: number, dejaDites: string[]): Point[] {
  const out: Point[] = [], accueil = pages.get("/"), liees = new Set((accueil?.liens ?? []).filter((l) => l.zone === "page").map((l) => interne(l.href))), services = p.business === "services";
  const pose = (cle: string, dit: string, demande: string) => { out.push({ cle: `idee:${cle}`, genre: "idee", onglet: null, dit, demande }); };
  const seule = v.seules?.find((c) => !liees.has(c) && !c.startsWith("/pages/bien/"));
  if (v.lues && seule) pose(`lien:${seule}`, L(`Personne n'a ouvert ${g(nom(seule))} en ${v.jours} jours, et ton accueil n'y mène pas. Un lien bien placé la ferait lire.`, `Nobody opened ${g(nom(seule))} in ${v.jours} days, and your home page doesn't lead there. A well-placed link would get it read.`), L(`Ajoute sur ma page d'accueil un lien vers ${g(nom(seule))}, au bon endroit.`, `Add a link to ${g(nom(seule))} on my home page, in the right place.`));
  const lue = v.chemins?.find((x) => x.page !== "/" && x.vues >= 5 && !SANS_VISITE.test(`${x.page} ${nom(x.page)}`)), pg = lue && pages.get(lue.page);
  const agit = (x: PageLue) => x.formulaire || x.liens.some((l) => l.zone === "page" && (/^(tel|mailto):|\/(products|cart)\b|\/rdv\//i.test(l.href) || /contact|devis|rendez-vous|reserv|commande/i.test(plier(`${l.href} ${l.dit}`))));
  if (lue && pg && !agit(pg)) pose(`agir:${lue.page}`, L(`${g(nom(lue.page))} est ta page la plus lue après l'accueil (${lue.vues} fois en ${v.lues ? v.jours : 30} jours), et rien n'y invite à te contacter.`, `${g(nom(lue.page))} is your most read page after the home page (${lue.vues} times in ${v.lues ? v.jours : 30} days), and nothing on it invites people to contact you.`), L(`Ajoute sur ma page ${g(nom(lue.page))} un bouton pour me contacter.`, `Add a contact button to my ${g(nom(lue.page))} page.`));
  if (services && !hasCarte(p.id) && !spec.store.biens?.length) {
    // Une prestation « a sa page » dès qu'une page porte son premier mot : « Dépannage » répond pour « Dépannage électrique ».
    const noms = [...pages.keys()].map((c) => mots(nom(c))), sans = p.services.services.map((x) => net(x.name)).find((x) => { const m = mots(x)[0]; return m && !noms.some((n) => n.includes(m)); });
    if (sans) pose(`prestation:${plier(sans)}`, L(`${g(sans)} n'a pas sa page. Quand quelqu'un cherche exactement ça, une page qui dit ce que tu fais, ton prix et comment te joindre répond mieux qu'une liste.`, `${g(sans)} has no page of its own. When someone searches for exactly that, a page saying what you do, your price and how to reach you answers better than a list.`), L(`Crée une page pour ma prestation ${g(sans)} : ce que je fais, le prix, comment me joindre.`, `Create a page for my service ${g(sans)}: what I do, the price, how to reach me.`));
  }
  if (!services) {
    const cache = [spec.store.product, ...(spec.store.products ?? [])].find((x, i, l) => l.length > 1 && x && pages.has(`/products/${x.handle}`) && !liees.has(`/products/${x.handle}`));
    if (cache) pose(`produit:${cache.handle}`, L(`${g(cache.title)} n'apparaît pas sur ton accueil : on ne le trouve qu'en cherchant.`, `${g(cache.title)} doesn't appear on your home page: people only find it by searching.`), L(`Mets ${g(cache.title)} en avant sur ma page d'accueil.`, `Feature ${g(cache.title)} on my home page.`));
  }
  if (![...pages].some(([c, x]) => /question|faq|aide/i.test(`${c} ${nom(c)}`) || x.titres.some((t) => /question/i.test(t)))) pose("questions", L("Ton site ne répond d'avance à aucune question. Celles qu'on te pose toujours, écrites une fois, évitent à tes clients d'attendre ta réponse.", "Your site doesn't answer any question in advance. The ones you always get, written once, save your customers waiting for your reply."), L("Ajoute à mon site les questions qu'on me pose le plus souvent, avec mes réponses : [tes trois questions les plus fréquentes].", "Add the questions I get most often to my site, with my answers: [your three most frequent questions]."));
  const dernier = (spec.store.articles ?? []).reduce((m, x) => Math.max(m, x.publishedAt), 0);
  if (!dernier) { if (![...pages].some(([c]) => /journal|conseil|blog|actualit/i.test(`${c} ${nom(c)}`))) pose("article", L("Ton site n'a encore aucun article. Une question qu'on te pose souvent en fait un bon : tes clients la lisent, et Google comprend mieux ce que tu fais.", "Your site has no article yet. A question you often get makes a good one: your customers read it, and Google better understands what you do."), L("Propose-moi trois sujets d'article pour mon site, d'après ce que mes clients me demandent.", "Suggest three article topics for my site, based on what my customers ask me.")); }
  else if (at - dernier > 60 * JOUR) pose(`article:${dernier}`, L(`Ton dernier article a ${Math.round((at - dernier) / JOUR)} jours : un nouveau montre que ta maison est vivante.`, `Your last article is ${Math.round((at - dernier) / JOUR)} days old: a new one shows your business is alive.`), L("Propose-moi trois sujets pour mon prochain article.", "Suggest three topics for my next article."));
  // Seul l'affichage commun a été amélioré depuis sa mise en ligne : rien à corriger chez lui, un geste pour en profiter.
  if (livePublication(p.id) && versionPreparee(p.id)?.duStudio) pose("studio", L("Depuis ta dernière mise en ligne, le Studio a amélioré la façon dont les sites s'affichent. Remets le tien en ligne pour en profiter : rien d'autre n'y change.", "Since you last went online, the Studio has improved how sites display. Put yours online again to benefit: nothing else changes."), L("Remets mon site en ligne, avec les dernières améliorations du Studio.", "Put my site online again, with the Studio's latest improvements."));
  const [an, m] = formatInTimeZone(at, p.settings.timezone || "Europe/Paris", "yyyy-MM").split("-").map(Number), mois = (l: string) => new Intl.DateTimeFormat(l, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(an, m, 15)));
  pose(`saison:${an}-${m}`, L(`Ton accueil dit la même chose toute l'année. Quelques lignes pour ${mois("fr-FR")}, ce qu'on vient te demander à ce moment-là, donnent une raison de revenir.`, `Your home page says the same thing all year. A few lines for ${mois("en-GB")}, what people come to you for at that time, give a reason to come back.`), L(`Propose-moi un texte de saison pour ma page d'accueil, pour ${mois("fr-FR")}.`, `Suggest a seasonal text for my home page, for ${mois("en-GB")}.`));
  return [...out.filter((x) => !dejaDites.includes(x.cle)), ...out.filter((x) => dejaDites.includes(x.cle))].slice(0, 3);
}

// ---------------------------------------------------------------- ce qu'on voit sur un téléphone

/** Remplaçable par les essais (aucun navigateur). */
export const relectureDeps: { controler?: typeof controlerPages } = {};
/** Ce qui se mesure sur une page affichée, dit pour lui : jamais un avis, et rien qu'un autre constat dit déjà (une photo absente, un grand vide se jugent ailleurs). */
const VU_AU_TELEPHONE: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^« (.+) » sort de l'écran$/, (m) => L(`${g(m[1])} sort de l'écran`, `${g(m[1])} runs off the screen`)],
  [/^« (.+) » est coupé dans sa boîte$/, (m) => L(`${g(m[1])} est coupé`, `${g(m[1])} is cut off`)],
  [/^« (.+) » et « (.+) » se superposent$/, (m) => L(`${g(m[1])} et ${g(m[2])} se superposent`, `${g(m[1])} and ${g(m[2])} overlap`)],
  [/^« (.+) » est écrit trop petit/, (m) => L(`${g(m[1])} est écrit trop petit`, `${g(m[1])} is too small to read`)],
  [/^« (.+) » se lit mal sur son fond/, (m) => L(`${g(m[1])} se lit mal sur son fond`, `${g(m[1])} is hard to read on its background`)],
  [/^le bouton « (.+) » est trop bas pour un doigt/, (m) => L(`le bouton ${g(m[1])} est trop petit pour un doigt`, `the ${g(m[1])} button is too small for a finger`)],
  [/^la page dépasse l'écran/, () => L("la page est plus large que l'écran", "the page is wider than the screen")],
];
const PAGES_AU_TELEPHONE = 24;
/** Ses pages, affichées une par une sur un écran de téléphone. `null` : aucun navigateur ici, ou un site d'un ancien thème ; c'est dit, jamais pris pour un « tout va bien ». */
async function regarderAuTelephone(p: Project, sien: CustomTheme | null): Promise<{ pages: number; points: Point[] } | null> {
  if (!sien) return null;
  const pages = sien.pages.slice(0, PAGES_AU_TELEPHONE);
  try {
    const vu = await (relectureDeps.controler ?? (await import("../syna-agent/custom-theme/shots")).controlerPages)(renderCustomTheme(p, sien), pages.map((x) => x.key), { ecrans: ["téléphone"] });
    if (!vu) return null;
    return { pages: pages.length, points: pages.flatMap((pg): Point[] => {
      const dits = [...new Set(vu.defauts.filter((d) => d.page === pg.key && d.ecran === "téléphone").flatMap((d) => { for (const [re, dire] of VU_AU_TELEPHONE) { const m = re.exec(d.quoi); if (m) return [dire(m)]; } return []; }))];
      if (!dits.length) return [];
      const montres = dits.slice(0, 3).join(L(" ; ", "; ")), reste = dits.length - 3, tous = reste > 0 ? L(`${montres} ; et ${reste} autre${reste > 1 ? "s" : ""} chose${reste > 1 ? "s" : ""}`, `${montres}; and ${reste} more thing${reste > 1 ? "s" : ""}`) : montres;
      return [{ cle: `telephone:${pg.key}`, genre: "telephone", onglet: null, dit: L(`Sur un téléphone, page ${g(pg.label)} : ${tous}.`, `On a phone, page ${g(pg.label)}: ${tous}.`), demande: L(`Corrige l'affichage au téléphone de ma page ${g(pg.label)} : ${tous}.`, `Fix how my ${g(pg.label)} page looks on a phone: ${tous}.`) }];
    }) };
  } catch (e) { logError("relecture:telephone", e, { projectId: p.id }); return null; }
}

// ---------------------------------------------------------------- la relecture entière

const garder = (projectId: string, r: Relecture) => run("INSERT INTO relectures_du_site(project_id,mois,relue_at,relecture_json) VALUES(?,?,?,?) ON CONFLICT(project_id,mois) DO UPDATE SET relue_at=excluded.relue_at, relecture_json=excluded.relecture_json", projectId, r.mois, r.le, JSON.stringify(r));
const relectures = (projectId: string, n: number): Relecture[] => all<{ r: string }>("SELECT relecture_json r FROM relectures_du_site WHERE project_id=? ORDER BY mois DESC LIMIT ?", projectId, n).map((x) => json<Relecture | null>(x.r, null)).filter((x): x is Relecture => !!x);
export const derniereRelecture = (projectId: string): Relecture | null => relectures(projectId, 1)[0] ?? null;
const moisDe = (p: Project, at: number) => formatInTimeZone(at, p.settings.timezone || "Europe/Paris", "yyyy-MM");

async function relire(p: Project, at: number): Promise<Relecture | null> {
  const s = leSite(p);
  if (!s) return null;
  const boutique = p.business !== "services", live = livePublication(p.id), { pages, mortes, toutes } = await lirePages(s, boutique, adressePubliqueDuSite(p.id)?.replace(/\/$/, "") ?? "https://site.invalid"), nom = nommer(s.spec), aCorriger: Point[] = constatsDesLiens(pages, mortes, boutique, nom);
  // Son numéro écrit sans être un lien : sur un téléphone, il faudrait le recopier.
  const numeros = [companyOf(p.id).phone, p.services?.phone].map((x) => (x ?? "").replace(/\D/g, "").slice(-9)).filter((x) => x.length === 9), lues = [...pages.values()];
  if (lues.some((x) => { const ecrits = x.texte.replace(/\D/g, ""); return numeros.some((n) => ecrits.includes(n)); }) && !lues.some((x) => x.liens.some((l) => /^tel:/i.test(l.href)))) aCorriger.push({ cle: "lien:telephone", genre: "lien", onglet: null, dit: L("Ton numéro est écrit sur ton site, mais il ne s'appelle pas d'un doigt sur un téléphone.", "Your number is written on your site, but people can't tap it to call on a phone."), demande: L("Fais que mon numéro de téléphone s'appelle d'un doigt partout sur mon site.", "Make my phone number tappable everywhere on my site.") });
  aCorriger.push(...constatsDesManques(pages, s.bloquants, nom, net(s.spec.store.shopName || p.name)));
  aCorriger.push(...pagesQuiManquent(p, pages, nom));
  if (boutique) aCorriger.push(...retoursContraires(pages, nom));

  const photos = await peser(s.spec, pages), lourdes = photos.filter((x) => x.poids > LOURD).sort((a, b) => b.poids - a.poids), perdues = [...new Map(photos.filter((x) => x.poids < 0).map((x) => [x.nom, x])).values()];
  if (perdues.length) aCorriger.push({ cle: "photo:perdue", genre: "photo", onglet: "boutique", dit: perdues.length > 1 ? L(`${perdues.length} photos ne s'affichent plus (${liste([...new Set(perdues.map((x) => nom(x.page)))], 3)}).`, `${perdues.length} photos no longer show (${liste([...new Set(perdues.map((x) => nom(x.page)))], 3)}).`) : L(`Sur ${g(nom(perdues[0].page))}, une photo ne s'affiche plus.`, `On ${g(nom(perdues[0].page))}, a photo no longer shows.`), demande: L(`Remplace les photos qui ne s'affichent plus sur ${liste([...new Set(perdues.map((x) => nom(x.page)))], 5)}.`, `Replace the photos that no longer show on ${liste([...new Set(perdues.map((x) => nom(x.page)))], 5)}.`) });
  if (lourdes.length) aCorriger.push({ cle: "photo:lourde", genre: "photo", onglet: "boutique", dit: lourdes.length > 1 ? L(`${lourdes.length} photos sont trop lourdes pour un téléphone, jusqu'à ${poidsDit(lourdes[0].poids)} (${g(nom(lourdes[0].page))}) : la page se fait attendre.`, `${lourdes.length} photos are too heavy for a phone, up to ${poidsDit(lourdes[0].poids)} (${g(nom(lourdes[0].page))}): the page is slow to open.`) : L(`Une photo est trop lourde pour un téléphone : ${poidsDit(lourdes[0].poids)}, sur ${g(nom(lourdes[0].page))}. La page se fait attendre.`, `One photo is too heavy for a phone: ${poidsDit(lourdes[0].poids)}, on ${g(nom(lourdes[0].page))}. The page is slow to open.`), demande: L(`Fais une copie plus légère des photos trop lourdes de mon site (${liste([...new Set(lourdes.map((x) => nom(x.page)))], 5)}) et remplace-les.`, `Make a lighter copy of the heavy photos on my site (${liste([...new Set(lourdes.map((x) => nom(x.page)))], 5)}) and replace them.`) });

  // En ligne, ses visiteurs reçoivent la version d'avant : ce qu'il a changé, et parfois des photos bien plus lourdes que celles d'aujourd'hui.
  const etatEnLigne = live ? siteEnLigneAJour(p.id) : null;
  if (etatEnLigne && !etatEnLigne.aJour && !etatEnLigne.aValider) {
    const avant = Object.values(manifestOf(p.id, live!.id)?.files ?? {}).filter((f) => f.type.startsWith("image/") && !f.type.includes("svg") && f.bytes > LOURD);
    aCorriger.push({ cle: "en-ligne", genre: "en-ligne", onglet: "boutique", dit: avant.length && !lourdes.length ? L(`Tes visiteurs voient encore ton site d'avant, avec ${avant.length > 1 ? `${avant.length} photos très lourdes` : "une photo très lourde"} (jusqu'à ${poidsDit(Math.max(...avant.map((f) => f.bytes)))}). Celui d'aujourd'hui est allégé : il reste à le mettre en ligne.`, `Your visitors still see your previous site, with ${avant.length > 1 ? `${avant.length} very heavy photos` : "one very heavy photo"} (up to ${poidsDit(Math.max(...avant.map((f) => f.bytes)))}). Today's version is lighter: it just needs to go online.`) : L("Tes visiteurs voient encore ton site d'avant : tes derniers changements attendent d'être mis en ligne.", "Your visitors still see your previous site: your latest changes are waiting to go online."), demande: L("Mets en ligne les derniers changements de mon site.", "Put the latest changes of my site online.") });
  }
  const telephone = await regarderAuTelephone(p, s.sien);
  aCorriger.push(...(telephone?.points ?? []));
  const utiles = pagesPourGoogle(p, s, pages, nom), google = textesGoogle(p, s, utiles, nom);
  aCorriger.push(...pointGoogle(google));
  if (boutique) for (const x of [s.spec.store.product, ...(s.spec.store.products ?? [])].filter((x) => x && pages.has(`/products/${x.handle}`) && net(x.description_html.replace(/<[^>]+>/g, " ")).length < 40).slice(0, 5)) aCorriger.push({ cle: `produit:${x.handle}`, genre: "produit", onglet: "catalogue", dit: L(`${g(x.title)} n'a presque pas de description : ni tes clients ni Google n'ont de quoi lire.`, `${g(x.title)} has almost no description: neither your customers nor Google have anything to read.`), demande: L(`Écris la description de ${g(x.title)}, avec ce que tu sais de lui.`, `Write the description of ${g(x.title)}, with what you know about it.`) });

  const mois = moisDe(p, at), anciennes = relectures(p.id, 4), meme = anciennes.find((x) => x.mois === mois), avant = meme ?? anciennes[0], cles = new Set(aCorriger.map((x) => x.cle)), visites = lesVisites(p, pages, nom, at), ici = marqueDuSite(p.id);
  const regle = [...new Set([...(meme?.regle ?? []), ...(avant?.aCorriger ?? []).filter((x) => !cles.has(x.cle)).map((x) => x.dit)])].slice(-12);
  const dits = anciennes.filter((x) => x.mois !== mois).slice(0, 2).flatMap((x) => x.idees.slice(0, 1).map((y) => y.cle)), { chemins: _c, seules: _s, ...vis } = visites;
  const r: Relecture = {
    mois, le: at, marque: ici, vue: boutique ? "boutique" : live ? "en-ligne" : "a-mettre-en-ligne", pages: pages.size, toutes, liens: new Set([...pages].flatMap(([c, x]) => x.liens.map((l) => `${l.zone === "page" ? c : l.zone}|${l.dit}|${l.href}`))).size, dehors: new Set(lues.flatMap((x) => x.liens.filter((l) => /^https?:/i.test(l.href)).map((l) => l.href))).size,
    photos: new Set(photos.map((x) => x.nom)).size, plusLourde: Math.max(0, ...photos.map((x) => x.poids)), ...(telephone ? { telephone: telephone.pages } : {}), aCorriger, idees: idees(p, s.spec, pages, nom, visites, at, dits), google, pagesGoogle: utiles.map(([cle]) => ({ cle, nom: nom(cle) })), visites: vis as Visites, regle,
  };
  garder(p.id, r);
  return r;
}

const enCours = new Map<string, Promise<Relecture | null>>();
/** La relecture du mois : gardée si elle est déjà faite, refaite quand il le demande. Deux demandes à la fois n'en font qu'une. */
export async function relectureDuMois(p: Project, o: { at?: number; refaire?: boolean } = {}): Promise<Relecture | null> {
  const at = o.at ?? now(), deja = o.refaire ? null : relectures(p.id, 1).find((x) => x.mois === moisDe(p, at));
  if (deja) return deja;
  const faite = enCours.get(p.id) ?? relire(p, at).finally(() => enCours.delete(p.id));
  enCours.set(p.id, faite);
  return faite;
}

/** « 32 pages, 214 liens et 66 photos relus : 3 choses à corriger. » */
export function relectureDite(r: Relecture): string {
  const n = r.aCorriger.length, s = (x: number) => (x > 1 ? "s" : ""), vus = [L(`${r.pages} page${s(r.pages)}`, `${r.pages} page${s(r.pages)}`), L(`${r.liens} lien${s(r.liens)}`, `${r.liens} link${s(r.liens)}`), ...(r.photos ? [`${r.photos} photo${s(r.photos)}`] : [])];
  const lu = `${vus.slice(0, -1).join(", ")} ${L("et", "and")} ${vus.at(-1)} ${L("relus", "checked")}`;
  return n ? L(`${lu} : ${n} chose${s(n)} à corriger.`, `${lu}: ${n} thing${s(n)} to fix.`) : L(`${lu}. Rien à corriger : ton site est bon.`, `${lu}. Nothing to fix: your site is good.`);
}
/** Ce que le tableau de bord montre. */
export function vueDeLaRelecture(p: Project): VueRelecture {
  if (!siteFini(p, loadCustomTheme(p.id))) return { etat: "rien" };
  const r = relectures(p.id, 1)[0];
  if (!r) return { etat: "a-lire", dit: L("Je peux relire ton site en entier : chaque lien, chaque photo, ce qui manque et ce que Google en montre. C'est gratuit, et rien ne change sans ton accord. Ensuite, je le refais chaque mois.", "I can read through your whole site: every link, every photo, what's missing and what Google shows. It's free, and nothing changes without your agreement. After that, I do it every month.") };
  return { etat: "lue", dit: relectureDite(r), change: r.marque !== marqueDuSite(p.id), ...r };
}
/** Ce que le point du mois en garde : la phrase, et l'amélioration proposée. */
export type RelectureEnBref = { dit: string; aCorriger: number; idee: Point | null };
export const relectureEnBref = (r: Relecture | null): RelectureEnBref | null => (r ? { dit: relectureDite(r), aCorriger: r.aCorriger.length, idee: r.idees[0] ?? null } : null);

// ---------------------------------------------------------------- ce que Google montre : écrit par lui, ou par SINA à sa demande

export const TextesGoogleSchema = z.array(z.object({ cle: z.string().min(1).max(160), titre: z.string().trim().min(3).max(70), description: z.string().trim().min(20).max(170) })).min(1).max(40);
/** Enregistre le titre et la description de ses pages dans son site d'aujourd'hui (une seule version, qui s'annule). En ligne, rien ne bouge avant la prochaine mise en ligne. */
export function ecrirePourGoogle(p: Project, textes: z.infer<typeof TextesGoogleSchema>): string[] {
  const sien = loadCustomTheme(p.id), cur = currentTheme(p.id), motif = L("Ce que Google montre de ses pages", "What Google shows of the pages"), faites: string[] = [], seo = (x: { titre: string; description: string }) => ({ title: x.titre.trim(), description: x.description.trim() });
  const inconnue = (cle: string) => new HttpError(404, L(`La page ${g(cle)} n'est plus dans votre site : relisez-le.`, `The page ${g(cle)} is no longer on your site: read through it again.`));
  if (sien) {
    const t: CustomTheme = structuredClone(sien);
    for (const x of textes) { const pg = t.pages.find((y) => (x.cle === "/" ? y.key === "home" : `/pages/${pageName(y.key)}` === x.cle)); if (!pg) throw inconnue(x.cle); pg.seo = seo(x); faites.push(pg.label); }
    saveCustomTheme(p.id, t, { motif });
  } else {
    if (!cur) throw new HttpError(404, L("Aucun site à modifier pour l'instant.", "No site to edit yet."));
    let spec = structuredClone(cur.spec) as ThemeSpec;
    for (const x of textes) {
      if (x.cle === "/") { spec.store.seo = seo(x); faites.push(L("Accueil", "Home")); continue; }
      const pg = spec.store.pages.find((y) => `/pages/${y.handle}` === x.cle);
      if (!pg) throw inconnue(x.cle);
      const y = updatePage(spec, pg.handle, { seo: seo(x) }) as ThemeSpec | { spec: ThemeSpec };
      spec = "spec" in y ? y.spec : y; faites.push(pg.title);
    }
    saveThemeVersion(p.id, spec, motif, "user", undefined, cur.version.id);
  }
  return faites;
}

// ---------------------------------------------------------------- chaque mois, sans qu'il le demande

/** À partir du 1er du mois, 8 h chez lui : une relecture par projet abonné dont le site est monté. Une seule par mois. */
export function planifierRelectures(at = now(), deps: { enqueue?: (i: { userId: string; projectId: string; type: string; label: string; payload: unknown; idempotencyKey: string }) => unknown; plan?: (projectId: string) => unknown } = {}): number {
  ensureSiteTables();
  let n = 0;
  for (const r of all<{ id: string }>("SELECT p.id FROM projects p WHERE p.archived=0 AND (p.current_theme_version_id IS NOT NULL OR EXISTS (SELECT 1 FROM memory m WHERE m.project_id=p.id AND m.kind='artifact' AND m.key='syna.custom_theme' AND m.state='active'))")) {
    const p = loadProject(r.id), mois = moisDe(p, at);
    if (Number(formatInTimeZone(at, p.settings.timezone || "Europe/Paris", "H")) < 8 || one("SELECT 1 FROM relectures_du_site WHERE project_id=? AND mois=?", p.id, mois)) continue;
    if (!(deps.plan ?? projectPlan)(p.id) || !siteFini(p, loadCustomTheme(p.id))) continue;
    (deps.enqueue ?? enqueue)({ userId: p.userId, projectId: p.id, type: "site.relecture", label: L("Relecture de ton site", "Reading through your site"), payload: { mois }, idempotencyKey: `relecture:${p.id}:${mois}` });
    n++;
  }
  return n;
}
/** La tâche de fond : elle relit, et prévient, sauf si le point du mois (qui porte déjà cette relecture) arrive le même jour. */
export async function runRelectureJob(ctx: { job: { project_id: string | null } }): Promise<{ mois: string | null; aCorriger: number }> {
  if (!ctx.job.project_id) throw new Error("relecture du site : projet manquant");
  const p = loadProject(ctx.job.project_id), r = await relectureDuMois(p);
  if (r && !one("SELECT 1 FROM jobs WHERE project_id=? AND type='syna.point-du-mois' AND created_at>=?", p.id, r.le - 2 * JOUR)) notify(p.userId, p.id, L("Ton site est relu", "Your site has been read through"), [relectureDite(r), r.idees[0]?.dit].filter(Boolean).join("\n"), "info", `/studio/${p.id}/pilote#relecture`);
  return { mois: r?.mois ?? null, aCorriger: r?.aCorriger.length ?? 0 };
}
