/**
 * UN CONTRAT D'ENTRETIEN, UNE CARTE CADEAU (23 décembre 2026, engagement 13) : deux façons de gagner de l'argent autrement, pour une entreprise de
 * services. Ce sont de VRAIES prestations : son nom, son prix, ses conditions, donnés par lui et recopiés mot pour mot ; elles rejoignent sa liste
 * (donc son site, sa fiche Google, ses devis), et une page de son site les explique et reçoit la demande. Rien n'est promis que le Studio ne fait
 * pas : il ne prélève rien, ne renouvelle rien, ne suit aucun solde ; son client demande, lui encaisse comme d'habitude. Tout se pose dans son site
 * d'aujourd'hui, jamais en ligne sans lui, et s'annule. Aucune IA.
 */
import { z } from "zod";
import { HttpError } from "../auth";
import { json, now, one, run } from "../db";
import { L } from "../i18n-server";
import { assetUrl, getAsset } from "../library";
import { currentTheme, langueDesClients, loadProject, saveServices, saveThemeVersion, type Project } from "../projects";
import { proposeMenu, validMenu } from "../syna-agent/custom-theme/menu";
import { menuProducts } from "../syna-agent/custom-theme/render";
import { allSections, loadCustomTheme, newUid, saveCustomTheme, sectionHtml, type CtSection, type CustomTheme, type MenuItem } from "../syna-agent/custom-theme/theme";
import { pageName } from "../syna-agent/custom-theme/to-shopify";
import { journeyDuProjet } from "../syna-agent/fiche";
import { activiteDe, fichesPour } from "../syna-agent/metiers";
import { etatDuSite, modifierSonSite } from "../syna-agent/custom-theme/edition";
import { addPage, removePage, setNavigation } from "../theme/pages";
import type { ThemeSpec } from "../theme/spec";

export const GENRES = ["entretien", "cadeau"] as const;
export type Genre = (typeof GENRES)[number];
const court = (max: number) => z.string().trim().min(2).max(max), prix = (max: number) => court(max).refine((x) => /\d/.test(x), { message: "Écrivez votre prix en chiffres : c'est vous qui le fixez." });
/** Une photo à lui, de ses Fichiers, montrée en grand sur la page ; `null` : sans photo ; absente : celle d'avant reste. */
const photo = z.string().trim().min(1).max(100).nullable().optional();
export const EnPlusSchema = z.discriminatedUnion("genre", [
  z.object({ genre: z.literal("entretien"), nom: court(60), prix: prix(40), photo, phrase: z.string().trim().max(200).default(""), compris: z.array(court(120)).min(1).max(8), duree: court(160), fin: court(300) }).strict(),
  z.object({ genre: z.literal("cadeau"), nom: court(60), montants: z.array(court(40)).min(1).max(8), photo, phrase: z.string().trim().max(200).default(""), validite: court(120), reglement: court(200), remise: court(200) }).strict(),
]);
export type EnPlus = z.infer<typeof EnPlusSchema>;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const phrase = (s: string) => { const x = s.trim(); return x ? `${x.charAt(0).toUpperCase()}${x.slice(1)}${/[.!?…]$/.test(x) ? "" : "."}` : ""; };
/** « 45 €, 90 € ou une révision complète » : au milieu d'une phrase, un article perd sa majuscule. `max` : ce qui tient, en entier ; jamais un mot coupé. */
function montantsDits(l: string[], fr: boolean, max = Infinity): string {
  const dits = l.map((x, i) => (i ? x.replace(/^(?:Une?|Les?|La|Des?|Du|An?|The)\b|^L(?=['’])/, (m) => m.toLowerCase()) : x));
  const tout = `${dits.slice(0, -1).join(", ")}${dits.length > 1 ? (fr ? " ou " : " or ") : ""}${dits.at(-1)}`, reste = fr ? ", et d'autres" : ", and others";
  if (tout.length <= max) return tout;
  let n = dits.length - 1; while (n > 1 && dits.slice(0, n).join(", ").length + reste.length > max) n--;
  return `${dits.slice(0, n).join(", ")}${reste}`;
}
const prixDit = (d: EnPlus, fr: boolean) => (d.genre === "entretien" ? d.prix : montantsDits(d.montants, fr, 60));
/** « Valable un an » quand il a écrit une durée ; sa phrase telle quelle sinon (« Elle n'expire jamais »). */
const valable = (s: string, fr: boolean) => phrase(/^(?:\d|une?\b|deux|trois|six|douze|jusqu|pendant|one\b|an?\b|two|three|six|twelve|until|for\b)/i.test(s.trim()) ? `${fr ? "Valable" : "Valid"} ${s.trim().charAt(0).toLowerCase()}${s.trim().slice(1)}` : s);
const plier = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** Ce que la page dit, une seule fois, pour les deux sortes de site. `v` : son site vouvoie. Ses mots partout ; le reste ne décrit que ce que la page fait. */
function textes(d: EnPlus, v: boolean, fr: boolean) {
  const t = (vous: string, tu: string, en: string) => (fr ? (v ? vous : tu) : en);
  if (d.genre === "entretien") return {
    titre: d.nom, sous: d.prix, phrase: phrase(d.phrase), compris: { titre: t("Ce qui est compris.", "Ce qui est compris.", "What's included."), lignes: d.compris.map((x) => phrase(x).replace(/\.$/, "")) },
    etapes: { titre: t("Comment ça se passe.", "Comment ça se passe.", "How it works."), lignes: [
      [t("Vous demandez le contrat", "Tu demandes le contrat", "You ask for the plan"), t("Quelques lignes suffisent, juste en dessous.", "Quelques lignes suffisent, juste en dessous.", "A few lines are enough, just below.")],
      [t("On en parle", "On en parle", "We talk"), t("Un appel, pour convenir de la première visite.", "Un appel, pour convenir de la première visite.", "A call, to agree on the first visit.")],
      [t("Vous signez", "Tu signes", "You sign"), t("Le contrat écrit reprend ce qui est compris, le prix et la durée.", "Le contrat écrit reprend ce qui est compris, le prix et la durée.", "The written plan states what's included, the price and the duration.")]] },
    questions: { titre: t("Avant de signer.", "Avant de signer.", "Before you sign."), lignes: [[t("Combien de temps dure-t-il\u00a0?", "Combien de temps dure-t-il\u00a0?", "How long does it last?"), phrase(d.duree)], [t("Comment y mettre fin\u00a0?", "Comment y mettre fin\u00a0?", "How do I end it?"), phrase(d.fin)]] },
    demande: { titre: t("Demander<br>ce contrat.", "Demander<br>ce contrat.", "Ask for<br>this plan."), dit: t("Rien à payer ici : c'est une demande.", "Rien à payer ici : c'est une demande.", "Nothing to pay here: it's a request."), choix: t("La formule", "La formule", "The plan"), options: [`${d.nom}, ${d.prix}`], autre: [t("La ville", "La ville", "Your town"), "ville"], bouton: t("Demander ce contrat", "Demander ce contrat", "Ask for this plan") },
    google: `${d.nom}, ${d.prix} : ${d.compris.join(", ")}.`,
  };
  return {
    titre: d.nom, sous: d.montants.slice(0, 4).join(" · "), phrase: phrase(d.phrase), compris: null,
    etapes: { titre: t("Comment l'offrir.", "Comment l'offrir.", "How to give it."), lignes: [
      [t("Vous choisissez", "Tu choisis", "You choose"), phrase(montantsDits(d.montants, fr))], [t("Vous réglez", "Tu règles", "You pay"), phrase(d.reglement)], [t("Vous l'offrez", "Tu l'offres", "You give it"), phrase(d.remise)]] },
    questions: { titre: t("Bon à savoir.", "Bon à savoir.", "Good to know."), lignes: [[t("Combien de temps est-elle valable\u00a0?", "Combien de temps est-elle valable\u00a0?", "How long is it valid?"), phrase(d.validite)]] },
    demande: { titre: t("Demander<br>une carte.", "Demander<br>une carte.", "Ask for<br>a card."), dit: t("Rien à payer ici : c'est une demande.", "Rien à payer ici : c'est une demande.", "Nothing to pay here: it's a request."), choix: t("La carte", "La carte", "The card"), options: d.montants.map((m) => `${d.nom}, ${m}`), autre: [t("Pour qui, et pour quand", "Pour qui, et pour quand", "For whom, and when"), "pour"], bouton: t("Demander cette carte", "Demander cette carte", "Ask for this card") },
    google: `${d.nom} : ${montantsDits(d.montants.slice(0, 4), fr)}. ${phrase(d.phrase) || valable(d.validite, fr)}`,
  };
}
type Textes = ReturnType<typeof textes>;
const seo = (x: Textes, marque: string) => ({ title: `${x.titre} | ${marque}`.slice(0, 60), description: x.google.length > 155 ? `${x.google.slice(0, x.google.lastIndexOf(",", 153)).replace(/[,\s]+$/, "")}.` : x.google });

// ---------------------------------------------------------------- la page, dans son site monté par SINA

/** Une image à lui, de ce projet, toujours là : sinon la page se fait sans. */
const saPhoto = (projectId: string, id: string | null): string | null => { const a = id ? getAsset(id) : undefined; return a && a.project_id === projectId && a.kind === "image" && !a.deleted_at ? a.id : null; };

/** Une adresse à elle : « carte-cadeau » passerait pour la carte d'un restaurant (clé « carte », theme.ts). */
const PAGE: Record<Genre, string> = { entretien: "entretien", cadeau: "cadeau" };
/** Son site vouvoie-t-il ? Lu dans ses propres textes : la page nouvelle parle comme les autres. */
const vouvoie = (t: CustomTheme): boolean => { const h = allSections(t).map((x) => sectionHtml(x.s).replace(/<[^>]+>/g, " ")).join(" "), n = (r: RegExp) => h.match(r)?.length ?? 0; return n(/\b(?:vous|votre|vos)\b/gi) >= n(/\b(?:tu|ton|tes|toi)\b/gi); };

function piecesDeLaPage(t: CustomTheme, x: Textes, fr: boolean, v: boolean, image: string | null): CtSection[] {
  // Chaque pièce garde la disposition que son site lui donne déjà ailleurs : la page a l'air d'avoir toujours été là. Ce qui est compris, lui, est
  // toujours une liste sur toute la largeur : ses lignes peuvent être longues, deux colonnes les couperaient sur un téléphone.
  const deja = (id: string, sinon: string) => allSections(t).find((y) => y.s.id === id)?.s.construction ?? sinon;
  const piece = (id: string, construction: string, html: string): CtSection => ({ uid: newUid(), id, html, construction, clientTexts: true });
  const champ = (dit: string, reste: string) => `<label><span>${esc(dit)}</span><input ${reste} required></label>`, d = x.demande;
  return [
    piece("tn-presentation", deja("tn-presentation", "centre"), `<section class="tn tn-presentation"><small>${esc(x.sous)}</small><h1>${esc(x.titre)}</h1>${x.phrase ? `<p>${esc(x.phrase)}</p>` : ""}</section>`),
    // Sa photo, en grand sous le titre : la sienne, jamais une image inventée ; sans photo, la page se tient avec ses mots.
    ...(image ? [piece("tn-bande", "encadree", `<section class="tn tn-bande tn-bande-haute"><div class="tn-ph" style="background-image:url(${assetUrl({ id: image })})"></div></section>`)] : []),
    ...(x.compris ? [piece("tn-engagements", "liste", `<section class="tn tn-engagements"><h2>${esc(x.compris.titre)}</h2><ul class="tn-promesses">${x.compris.lignes.map((l) => `<li><b>${esc(l)}</b></li>`).join("")}</ul></section>`)] : []),
    piece("tn-deroule", deja("tn-deroule", "chiffres"), `<section class="tn tn-deroule"><h2>${esc(x.etapes.titre)}</h2><ol class="tn-etapes">${x.etapes.lignes.map(([a, b]) => `<li><b>${esc(a)}</b><p>${esc(b)}</p></li>`).join("")}</ol></section>`),
    piece("tn-questions", deja("tn-questions", "filets"), `<section class="tn tn-volets"><h2>${esc(x.questions.titre)}</h2><div class="tn-liste">${x.questions.lignes.map(([q, r], i) => `<details${i ? "" : " open"}><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join("")}</div></section>`),
    piece("tn-devis", "courte", `<section class="tn tn-devis"><h2>${d.titre}</h2><p>${esc(d.dit)}</p><form onsubmit="return false"><div class="tn-etape"><h3>${esc(d.choix)}</h3><label class="tn-choix"><span>${esc(d.choix)}</span><select name="formule">${d.options.map((o) => `<option>${esc(o)}</option>`).join("")}</select></label></div><div class="tn-etape"><h3>${esc(d.autre[0])}</h3>${champ(d.autre[0], `type="text" name="${d.autre[1]}"`)}</div><div class="tn-etape"><h3>${fr ? (v ? "Vos coordonnées" : "Tes coordonnées") : "Your details"}</h3>${champ(fr ? (v ? "Votre nom" : "Ton nom") : "Your name", `type="text" name="nom" autocomplete="name"`)}${champ(fr ? (v ? "Votre téléphone" : "Ton téléphone") : "Your phone", `type="tel" name="telephone" autocomplete="tel"`)}</div><button type="submit" class="tn-bt">${esc(d.bouton)}</button></form></section>`),
  ];
}
/** La page dans son menu : sous ses prestations quand il en a une entrée, sinon au bout. Un mot qui se déplie n'ouvre plus sa page : « Tout voir » la garde à portée. */
function dansLeMenu(t: CustomTheme, projectId: string, cle: string, label: string, fr: boolean): MenuItem[] {
  const menu = structuredClone(t.menu ?? proposeMenu(t, menuProducts(projectId), "services")), deja = (m: MenuItem) => m.to === cle || (m.children ?? []).some((c) => c.to === cle || (c.items ?? []).some((i) => i.to === cle));
  if (menu.some(deja)) return menu;
  const chez = menu.find((m) => m.to === "prestations" || m.to === "ateliers");
  if (chez) chez.children = [...(chez.children?.length ? chez.children : [{ label: fr ? "Tout voir" : "See all", to: chez.to }]), { label, to: cle }]; else menu.push({ label, to: cle });
  return menu;
}

function dansLeSiteDeSina(p: Project, t0: CustomTheme, d: EnPlus): { nom: string; adresse: string; cle: string } {
  const t = structuredClone(t0), cle = PAGE[d.genre], fr = langueDesClients(p.id) !== "en", v = vouvoie(t), x = textes(d, v, fr), page = { key: cle, label: d.nom, sections: piecesDeLaPage(t, x, fr, v, saPhoto(p.id, d.photo ?? null)), seo: seo(x, p.brand?.name || p.name) }, i = t.pages.findIndex((y) => y.key === cle);
  if (i >= 0) t.pages[i] = page; else { const fin = t.pages.findIndex((y) => ["legal", "404"].includes(y.key)); t.pages.splice(fin < 0 ? t.pages.length : fin, 0, page); }
  t.menu = validMenu(t, dansLeMenu(t, p.id, cle, d.nom, fr)).menu;
  saveCustomTheme(p.id, t, { motif: L(`Page « ${d.nom} »`, `“${d.nom}” page`) });
  return { nom: d.nom, adresse: `/pages/${pageName(cle)}`, cle };
}

// ---------------------------------------------------------------- la page, dans un site né d'un thème

function dansLeTheme(p: Project, d: EnPlus): { nom: string; adresse: string; cle: string } | null {
  const cur = currentTheme(p.id);
  if (!cur) return null;
  const fr = langueDesClients(p.id) !== "en", x = textes(d, true, fr), handle = d.genre === "entretien" ? "contrat-d-entretien" : "carte-cadeau", contact = (cur.spec as ThemeSpec).store.pages.find((y) => /devis|contact/.test(y.handle))?.handle;
  // Le bouton du thème, sans son ombre : le texte d'une page la couperait net sur ses bords.
  const liste = (l: string[][]) => l.map(([a, b]) => `<h3>${esc(a)}</h3><p>${esc(b)}</p>`).join(""), bouton = contact ? `<p><a class="es-button" style="box-shadow:none" href="/pages/${contact}">${esc(x.demande.bouton)}</a></p>` : "";
  const corps = `<p><strong>${esc(x.sous)}</strong></p>${x.phrase ? `<p>${esc(x.phrase)}</p>` : ""}${bouton}${x.compris ? `<h2>${esc(x.compris.titre)}</h2><ul>${x.compris.lignes.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}<h2>${esc(x.etapes.titre)}</h2>${liste(x.etapes.lignes)}<h2>${esc(x.questions.titre)}</h2>${liste(x.questions.lignes)}${bouton && `<p>${esc(x.demande.dit)}</p>${bouton}`}`;
  let spec = structuredClone(cur.spec) as ThemeSpec, page = spec.store.pages.find((y) => y.handle === handle);
  if (!page) {
    const neuve = addPage(spec, { title: d.nom, handle, template: { sections: { main: { type: "main-page", settings: {} } }, order: ["main"] }, model: "libre", inNav: true });
    spec = neuve.spec; page = spec.store.pages.find((y) => y.handle === neuve.handle)!;
  } else { page.title = d.nom; setNavigation(spec, page.handle, true); }
  // Certains thèmes ne montrent sur ordinateur que les premières entrées du menu : le pied de page la garde à portée.
  const pied = spec.store.menus.footer, url = `/pages/${page.handle}`, la = pied?.links.find((l) => l.url === url);
  if (la) la.title = d.nom; else pied?.links.push({ title: d.nom, url });
  page.body_html = corps.replace(/juste en dessous|just below/, fr ? "depuis la page de contact" : "from the contact page"); page.seo = seo(x, p.brand?.name || p.name);
  saveThemeVersion(p.id, spec, L(`Page « ${d.nom} »`, `“${d.nom}” page`), "user", undefined, cur.version.id);
  return { nom: d.nom, adresse: `/pages/${page.handle}`, cle: page.handle };
}

// ---------------------------------------------------------------- l'ajouter, et ce que l'écran en lit

/** Ajoute la prestation à sa liste (ou la met à jour) et pose sa page dans son site d'aujourd'hui. */
export function ajouterEnPlus(p: Project, brut: unknown): { nom: string; prix: string; page: { nom: string; adresse: string } | null; nouvelle: boolean } {
  if (p.business !== "services") throw new HttpError(409, L("Ces deux prestations sont faites pour une entreprise de services. Dans une boutique, une carte cadeau se crée comme un produit, chez votre plateforme.", "These two are made for a service business. In a shop, a gift card is created as a product, on your platform."));
  const r = EnPlusSchema.safeParse(brut);
  if (!r.success) throw new HttpError(400, r.error.issues.some((x) => x.message.startsWith("Écrivez votre prix")) ? L("Écrivez votre prix en chiffres : c'est vous qui le fixez.", "Write your price in figures: you set it.") : L("Il manque une réponse : le nom, le prix, ce qui est compris et les conditions viennent de vous.", "An answer is missing: the name, price, what's included and the terms come from you."), "incomplet");
  const { photo: dite, ...reste } = r.data, image = saPhoto(p.id, dite === undefined ? dejaRepondu(p, r.data.genre).photo ?? null : dite), d = { ...reste, ...(image ? { photo: image } : {}) } as EnPlus, fr = langueDesClients(p.id) !== "en", liste = p.services.services, i = liste.findIndex((x) => x.key === d.genre || plier(x.name) === plier(d.nom)), avant = i >= 0 ? liste[i] : null;
  if (i < 0 && liste.length >= 30) throw new HttpError(409, L("Votre liste de prestations est pleine : retirez-en une d'abord.", "Your list of services is full: remove one first."));
  const item = { ...avant, key: avant?.key ?? d.genre, name: d.nom, price: prixDit(d, fr), description: [phrase(d.phrase), d.genre === "entretien" ? phrase(`${fr ? "Compris" : "Included"} : ${d.compris.join(", ")}`) : valable(d.validite, fr)].filter(Boolean).join(" "), source: "client" as const };
  saveServices(p.id, { ...p.services, services: i >= 0 ? liste.map((x, k) => (k === i ? item : x)) : [...liste, item] }, p.servicesVersion);
  run("INSERT INTO prestations_en_plus(project_id,genre,reponses_json,updated_at) VALUES(?,?,?,?) ON CONFLICT(project_id,genre) DO UPDATE SET reponses_json=excluded.reponses_json, updated_at=excluded.updated_at", p.id, d.genre, JSON.stringify(d), now());
  // La liste d'abord : la page se pose dans le projet relu, avec la prestation déjà dedans.
  const q = loadProject(p.id), sien = loadCustomTheme(p.id), page = sien ? dansLeSiteDeSina(q, sien, d) : dansLeTheme(q, d);
  return { nom: d.nom, prix: item.price, page: page && { nom: page.nom, adresse: page.adresse }, nouvelle: i < 0 };
}

/**
 * Il a retiré la prestation de sa liste : sa page la proposait toujours, seule au menu. Elle ne part pas dans son dos ; l'écran le dit et l'offre d'un geste, qui
 * s'annule comme toute version de son site.
 */
export function retirerSaPage(p: Project, genre: Genre): void {
  if (laSienne(p, genre)) throw new HttpError(409, L("Cette prestation est encore dans votre liste : retirez-la d'abord.", "This service is still in your list: remove it first."));
  const un = vueEnPlus(p).genres.find((g) => g.genre === genre);
  if (!un?.page) return;
  const etat = etatDuSite(p.id);
  if (loadCustomTheme(p.id) && etat) { modifierSonSite(p.id, { action: "page-retirer", page: un.page }, etat.rev); return; }
  const cur = currentTheme(p.id)!;
  saveThemeVersion(p.id, removePage(cur.spec as ThemeSpec, un.page, true).spec, L("Page retirée", "Page removed"), "user", undefined, cur.version.id);
}

/** Le contrat ou la carte déjà dans sa liste : posé d'ici, sinon écrit de sa main. */
const laSienne = (p: Project, genre: Genre) => p.services.services.find((s) => s.key === genre) ?? p.services.services.find((s) => (genre === "entretien" ? /contrat d.entretien|maintenance plan/i : /carte cadeau|bon cadeau|gift card/i).test(s.name));
export type Reponses = Partial<{ nom: string; prix: string; photo: string | null; compris: string[]; duree: string; fin: string; montants: string[]; validite: string; reglement: string; remise: string; phrase: string }>;
/** Ce qu'il a déjà répondu : jamais redemandé. Un nom ou un prix changé depuis dans sa liste l'emporte. */
export function dejaRepondu(p: Project, genre: Genre): Reponses {
  const { genre: _genre, ...r } = json<Reponses & { genre?: string }>(one<{ r: string }>("SELECT reponses_json r FROM prestations_en_plus WHERE project_id=? AND genre=?", p.id, genre)?.r, {}), x = laSienne(p, genre), prix = x?.price?.trim();
  if (!x) return r;
  if (genre === "entretien") return { ...r, nom: x.name, ...(prix ? { prix } : {}) };
  return { ...r, nom: x.name, ...(prix && prix !== montantsDits(r.montants ?? [""], langueDesClients(p.id) !== "en", 60) ? { montants: prix.split(/,\s*|\s+(?:ou|or)\s+/).filter(Boolean) } : {}) };
}
export type VueEnPlus = { possible: boolean; genres: { genre: Genre; deja: { nom: string; prix: string } | null; page: string | null; reponses: Reponses }[] };
/** Ce qui va à son métier : le contrat puis la carte pour un artisan ; la carte seule pour un salon, une table, un coach ou un photographe, chez qui rien ne s'entretient (un contrat déjà posé reste à sa place). */
export function vueEnPlus(p: Project): VueEnPlus {
  const fiches = (() => { try { return fichesPour({ business: "services", activite: activiteDe(p, journeyDuProjet(p.id)?.j ?? null) }).map((f) => f.nom).join(" "); } catch { return ""; } })();
  if (p.business !== "services" || /Agence immobilière/.test(fiches)) return { possible: false, genres: [] };
  const sien = loadCustomTheme(p.id), pages = sien ? [] : (currentTheme(p.id)?.spec as ThemeSpec | undefined)?.store.pages ?? [];
  const un = (genre: Genre) => {
    const x = laSienne(p, genre), y = sien ? sien.pages.find((s) => s.key === PAGE[genre]) : pages.find((s) => s.handle === (genre === "entretien" ? "contrat-d-entretien" : "carte-cadeau"));
    return { genre, deja: x ? { nom: x.name, prix: x.price ?? "" } : null, page: y ? (sien ? PAGE[genre] : (y as { handle: string }).handle) : null, reponses: dejaRepondu(p, genre) };
  };
  const genres = (/Coiffure|Restaurant|Coach|Photographe/.test(fiches) && !/Bâtiment|Réparation/.test(fiches) ? ["cadeau", "entretien"] as const : GENRES).map(un);
  return { possible: true, genres: genres[0].genre === "cadeau" ? genres.filter((g) => g.genre === "cadeau" || g.deja || g.page) : genres };
}
