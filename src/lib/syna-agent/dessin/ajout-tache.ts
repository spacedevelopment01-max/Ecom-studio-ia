/**
 * LES DEUX TÂCHES D'UN AJOUT (23 décembre 2026 ; voir `ajout.ts`) : la page ou la partie de plus est pensée, relue et dessinée, puis montrée
 * au client ; quand il dit que ça lui va, elle seule est construite, regardée, corrigée et posée dans son site. Mêmes spécialistes, mêmes
 * règles et mêmes points de reprise que pour son site entier (`site.ts`) : rien de fait n'est repayé, et son site n'est touché qu'à la fin.
 */
import { L } from "../../i18n-server";
import { UserFacingError, type JobContext } from "../../jobs";
import { notify, remember, type Project } from "../../projects";
import { assetData, assetUrl, getAsset, saveAsset } from "../../library";
import { JUGE_ROUTING } from "../../orchestrator/policy";
import { siteCopyModel } from "../custom-theme/brand";
import { customThemeExport } from "../custom-theme/install";
import { educated } from "../custom-theme/knowledge";
import { proposeMenu } from "../custom-theme/menu";
import { menuProducts, renderCustomTheme } from "../custom-theme/render";
import { controlerPages } from "../custom-theme/shots";
import { siteDuClient } from "../custom-theme/site-du-client";
import { allSections, checkCustomTheme, saveCustomTheme, titreDe, type CustomTheme } from "../custom-theme/theme";
import { strategieChoisie } from "../angles-v2/communication";
import { accorderLAjout, AJOUT_SYSTEM, demandeDeLAjout, feuilleDuSite, ficheDUnProduit, ficheValidee, leSiteDessine, leSiteTelQuIlEst, nomDeSonDessin, pageDeLAjout, partiesDe, PlanDeLAjoutSchema, poserLAjout } from "./ajout";
import { destinations, FICHES_ECRITES, type PhotoDuSite } from "./code";
import { DESSIN_COUTS } from "./couts";
import { dossierDuDessin, identiteDe, produitsDuDessin } from "./dossier";
import { faitsDuJour } from "./faits-du-jour";
import { garderSiteDessine, nomDeLAjout, ongletDuSite, ouVaLAjout, siteDessine, type AjoutDessine, type PageDessinee } from "./etat";
import { matiereDuSite, sesPhotos, sesPhotosDites, sesPhotosEnPetit } from "./matiere";
import { appliquerJugement, JugementSchema, nettoyerPlan, recopiesDuPlan, recopiesPourLeJuge, slugMarque } from "./methode";
import { demander, logoDuProjet, type Tache } from "./outils-de-tache";
import { cleDUnePage, demandeDuMenu, menuDessine, pageEnPlus } from "./pages";
import { pageEnColonnes } from "./regard";
import { controlerEtReprendre, dessinDe, dessinerLaPage, ecrireLesFiches, journalDe, JUGE_PAGES_SYSTEM, lesOutilsDuCode, ligneDuLogoDe, pagesDessinees, photoRelue, photosDesPages, produitVedette, siteDessineDeps, type Chantier, type SiteFait } from "./site";
import type { DessinPayload } from "./job";

const PAGES_PRATIQUES = /^(?:cart|compte|legal|404)$/;
/** Ses photos qui ne sont encore nulle part sur son site : elles seules peuvent venir sur ce qu'il ajoute. */
const photosLibres = (l: ReturnType<typeof sesPhotos>, t: CustomTheme | null) => { const tout = t ? allSections(t).map((x) => x.s.html ?? "").join(" ") : ""; return l.filter((x) => !tout.includes(assetUrl({ id: x.id }))); };

/** PREMIER TEMPS : la page ou la partie de plus, pensée avec son site sous les yeux, relue, dessinée. Rien n'est construit. */
export async function runAjout(ctx: JobContext, a: DessinPayload, p: Project) {
  const t: Tache = { ctx, p, capMicro: a.capMicro }, j = journalDe(a.conversationId), s = siteDessine(p.id), d = a.ajout, site = s?.site ? siteDuClient(p.id) : null;
  if (!s || !d?.quoi.trim() || (d.genre === "partie" && !site)) throw new UserFacingError(L("Il faut d'abord le dessin de ton accueil : rien n'a été dépensé.", "Your home page drawings come first: nothing was spent."));
  const logo = logoDuProjet(p), m = matiereDuSite(p, site), siennes = photosLibres(sesPhotos(p.id, j), site), strategie = strategieChoisie(j), vedette = produitVedette(m, s.accueil.plan), dessinees = pagesDessinees(m.metier, s), dossier = dossierDuDessin(p, j, { consigne: s.accueil.consigne });
  const id = identiteDe(p, menuDessine(dessinees, m.metier.boutique), demandeDuMenu(dessinees, m.metier.boutique));
  const pages = site ? site.pages.filter((x) => !x.suit || !x.product || x.key === d.page).map((x) => ({ cle: x.key, nom: x.label })) : [{ cle: "home", nom: "Accueil" }, ...(s.pages?.liste ?? []).map((x) => ({ cle: x.cle, nom: x.nom }))];
  // Une partie : sa page, telle qu'elle est aujourd'hui.
  const hote = d.genre === "partie" ? pages.find((x) => x.cle === d.page) ?? null : null, parties = hote && site ? partiesDe(site, hote.cle) : [], montree = d.apres ? parties.findIndex((x) => x.uid === d.apres) + 1 || null : null;
  const ficheDe = hote && !d.toutes ? m.produits.find((x) => x.handle === site?.pages.find((y) => y.key === hote.cle)?.product) : undefined;
  if (d.genre === "partie" && !hote) throw new UserFacingError(L("Cette page n'est plus sur ton site : rien n'a été dépensé.", "This page is no longer on your site: nothing was spent."));

  // 1) Le plan, avec son site sous les yeux : ce qui est déjà dit ne revient pas.
  ctx.progress(0.05, L("Je relis ton site et je réfléchis à ce que tu veux y ajouter", "Reading your site and planning the addition"));
  const rendu = await ctx.step("plan-ajout", async () => demander(t, "dessin-plan-ajout", DESSIN_COUTS.planAjout.max, {
    task: "strategy", system: educated(AJOUT_SYSTEM, "dessinateur"), promptKey: "syna-dessin-ajout-1", maxTokens: 14_000, usageKey: `${ctx.job.id}:plan-ajout`, routing: { difficulty: "complex", prefer: siteCopyModel() }, images: await sesPhotosEnPetit(siennes),
    prompt: demandeDeLAjout({ dossier, site: site ? leSiteTelQuIlEst(site, hote?.cle) : leSiteDessine(s), mots: d.quoi, photosDites: sesPhotosDites(siennes), vivants: m.vivants,
      cible: hote ? { genre: "partie", cle: hote.cle, nom: hote.nom, parties: parties.map((x) => titreDe(x)), montree, ...(d.toutes ? { toutes: true } : ficheDe ? { produit: { titre: ficheDe.titre, dit: [ficheDe.prix, ficheDe.fiche].filter(Boolean).join(" ; ") || "seulement son nom et sa photo" } } : {}) } : { genre: "page", nom: d.nom, menu: pages.filter((x) => !PAGES_PRATIQUES.test(x.cle)) } }),
  }, PlanDeLAjoutSchema));
  const nom = (d.nom?.trim() || rendu.nom).slice(0, 40), cle = hote?.cle ?? await ctx.step("cle", async () => cleDUnePage(nom, pages.map((x) => x.cle))), accord = accorderLAjout(rendu, { genre: d.genre, cle, vivants: m.vivants, parties: parties.length, montree, toutes: d.toutes });

  // 2) Le juge des faits, avant le moindre dessin payé.
  ctx.progress(0.2, L("Je relis chaque texte contre ton dossier", "Checking every fact"));
  const jugement = await ctx.step("juge-ajout", () => demander(t, "dessin-juge-ajout", DESSIN_COUTS.juge.max, { task: "quality_control", system: educated(JUGE_PAGES_SYSTEM, "jugeDessin"), promptKey: "syna-dessin-juge-ajout-1", maxTokens: 14_000, usageKey: `${ctx.job.id}:juge-ajout`, routing: JUGE_ROUTING,
    prompt: `DOSSIER DU PROJET :\n${dossier}\n\nCE QUE LE CLIENT VIENT DE DEMANDER (ses mots, vrais) : « ${d.quoi.trim()} »${d.toutes ? "\n\nCETTE PARTIE ira sur la fiche de TOUS ses produits : une phrase qui n'est vraie que de l'un d'eux est un défaut." : ficheDe ? `\n\nCETTE PARTIE va sur la fiche de « ${ficheDe.titre} » : chaque phrase est vraie de ce produit-là.` : ""}\n\nPLAN À RELIRE :\n${accord.plan.sections.map((x, i) => `${i + 1}. « ${x.nom} » : ${x.textes.map((y) => `« ${y} »`).join(" ")}`).join("\n")}${recopiesPourLeJuge(recopiesDuPlan(accord.plan, strategie))}` }, JugementSchema));
  const juge = appliquerJugement(accord.plan, jugement), plan = nettoyerPlan(faitsDuJour(p, { dossier, mots: [d.quoi] }).plan(juge.plan)).plan;

  // 3) Son dessin, relu, dans l'allure de son accueil.
  const sous = d.genre === "page" && rendu.sous && pages.some((x) => x.cle === rendu.sous) ? rendu.sous : null, enPlus = { cle, nom, quoi: d.quoi.trim(), sous };
  const avant = accord.apres ? parties[accord.apres - 1] : null, suivante = hote ? parties[accord.apres ?? 0] : null;
  const dejaDessines = hote ? (hote.cle === "home" ? s.accueil.dessins : s.pages?.liste.find((x) => x.cle === hote.cle)?.dessins ?? []) : [];
  const voisines = hote ? { avant: avant ? titreDe(avant) : null, suivante: suivante ? titreDe(suivante) : null, dessin: nomDeSonDessin(hote.cle, dejaDessines) } : null;
  const page: PageDessinee = { ...plan, nom: hote?.nom ?? nom, dessins: [], ...(hote ? {} : { enPlus }) };
  const ajout: AjoutDessine = { genre: d.genre, mots: d.quoi.trim(), compris: rendu.compris, page, ...(hote ? { apres: avant?.uid ?? null, voisines: voisines!, ...(d.toutes ? { toutes: true } : {}) } : {}), tache: ctx.job.id, at: Date.now() };
  ctx.progress(0.35, hote ? L(`Je dessine ta nouvelle partie, pour ${d.toutes ? "toutes tes fiches produit" : `la page « ${hote.nom} »`}`, `Drawing your new section for "${hote.nom}"`) : L(`Je dessine ta page « ${nom} »`, `Drawing your "${nom}" page`));
  const accueil = assetData(getAsset(dessinDe(s.accueil.dessins, "1-haut")!.image)!), ligneDuLogo = ligneDuLogoDe(j, logo.id);
  const faits = await dessinerLaPage(t, { page: hote ? pageDeLAjout(ajout) : pageEnPlus(enPlus, plan.sections.length), plan, m, id, logo: logo.data, ...(ligneDuLogo ? { ligneDuLogo } : {}), accueil, vedette, produits: produitsDuDessin(p, a.conversationId), partie: voisines, fait: () => ctx.progress(0.8, L("Je relis le dessin", "Checking the drawing")) });
  page.dessins = faits.map(({ refait: _r, ...x }) => x);

  await ctx.step("garde", async () => {
    const x = siteDessine(p.id) ?? s;
    // Son vrai site n'est pas encore construit : la page rejoint celles qu'il regarde, et se construira avec elles.
    garderSiteDessine(p.id, site ? { ...x, ajout } : { ...x, pages: { ...x.pages!, liste: [...x.pages!.liste.filter((y) => y.cle !== cle), page] } });
    return true;
  });
  const commun = { compris: rendu.compris, dessins: page.dessins.map((x) => x.image), relecture: faits.map((x) => ({ nom: x.nom, refait: x.refait, defauts: x.defauts })), juge: { corrections: juge.appliquees, avis: jugement.avis } };
  const res = site ? { etape: "ajout" as const, genre: d.genre, nom: nomDeLAjout(ajout), ...commun } : { etape: "pages" as const, change: true as const, refaits: page.dessins.map((x) => x.nom), gardees: [], ...commun };
  remember(p.id, { kind: "artifact", key: `syna.dessin.${ctx.job.id}`, value: JSON.stringify(res), source: "local", origin: "system" as never });
  ctx.progress(1, L("Ton dessin est prêt", "Your drawing is ready"));
  return res;
}

/** SECOND TEMPS : ses photos, son code, le contrôle, une reprise, puis elle est posée dans son site ; le reste ne bouge pas. */
export async function runAjoutSite(ctx: JobContext, a: DessinPayload, p: Project): Promise<SiteFait> {
  const t: Tache = { ctx, p, capMicro: a.capMicro }, j = journalDe(a.conversationId), s = siteDessine(p.id), avant = siteDuClient(p.id);
  // Gardé dès le départ : une tâche reprise après la pose retrouve ce qu'elle construisait, jamais un site à refaire.
  const dessine = await ctx.step("ajout", async () => s?.site ? s.ajout ?? null : null) as AjoutDessine | null;
  if (!s?.site || !dessine || !avant) throw new UserFacingError(L("Il faut d'abord le dessin de ce que tu veux ajouter : rien n'a été dépensé.", "The drawing of what you want to add comes first: nothing was spent."));
  // Son dessin validé, avec les prix, les noms et les numéros d'aujourd'hui.
  const jour = faitsDuJour(p, { dossier: dossierDuDessin(p, j, { retouches: a.retouches }), mots: [a.retouches] }), ajout: AjoutDessine = { ...dessine, page: jour.plan(dessine.page) };
  const m = matiereDuSite(p, avant), id = identiteDe(p), partie = ajout.genre === "partie", nom = nomDeLAjout(ajout), aDire: string[] = [];
  const chantier: Chantier = { ...(partie ? { partie: true } : {}), cle: ajout.page.cle, nom: ajout.page.nom, idee: ajout.page.idee, sections: ajout.page.sections, ids: ajout.page.sections.flatMap((x, i) => (x.retiree ? [] : [i + 1])), dessins: ajout.page.dessins, google: ajout.page.google ?? null, piece: null, brut: [], rangees: [], absentes: [] };

  // 1) Ses photos : les siennes d'abord, les autres créées et relues une par une.
  const dejaSurLeSite = [s.accueil.plan, ...s.pages?.liste ?? []].flatMap((x) => x.sections.flatMap((y) => (y.photo ? [y.photo.replace(/\s+/g, " ").slice(0, 130)] : [])));
  const { photos, compte } = await photosDesPages(t, [chantier], { m, siennes: photosLibres(sesPhotos(p.id, j), avant), essais: [], marque: id.marque, couleurs: id.couleurs, aDire, dejaSurLeSite });

  // 2) Son code, avec le style commun de son site.
  const cles = [...avant.pages.map((x) => x.key), ...(partie ? [] : [chantier.cle])], ouAller = destinations(avant.pages.filter((x) => !/^(?:home|404|cart|compte|article|bien)$|^product-/.test(x.key)).map((x) => ({ cle: x.key, nom: x.label })), m.metier.boutique ? m.produits.map((x) => ({ handle: x.handle, title: x.titre })) : [], m.familles);
  const codeur = lesOutilsDuCode(t, { m, photos, ouAller, cles, vivants: [...m.valeurs, ...m.produits.flatMap((x) => [x.titre, x.prix ?? ""]).filter(Boolean)], retouches: a.retouches, jour });
  ctx.progress(0.38, partie ? L("J'écris le code de ta nouvelle partie", "Coding your new section") : L(`J'écris le code de ta page « ${chantier.nom} »`, `Coding your "${chantier.nom}" page`));
  const feuille = feuilleDuSite(s, avant), haut = assetData(getAsset(dessinDe(s.accueil.dessins, "1-haut")!.image)!);
  chantier.brut = await codeur.ecrire(chantier, feuille, haut);
  Object.assign(chantier, codeur.ranger(chantier, chantier.brut));

  // 3) Regardée à sa place, dans son site, puis reprise une fois.
  ctx.progress(0.6, L("Je la regarde sur téléphone, tablette et ordinateur", "Checking it on phone, tablet and desktop"));
  const menu = proposeMenu(avant, menuProducts(p.id), m.metier.boutique ? "products" : "services"), avecElle = (site: CustomTheme) => poserLAjout(site, ajout, chantier.rangees.map((x) => x.section), menu);
  const { vu, apres, regards, reprises } = await controlerEtReprendre(t, { chantiers: [chantier], codeur, feuille, aDire, afficher: (l, q) => (siteDessineDeps.controler ?? controlerPages)(renderCustomTheme(p, avecElle(avant).site), l, q) });
  if (!chantier.rangees.length) throw new UserFacingError(L("Je n'ai pas réussi à construire ce que tu ajoutes : ton site n'a pas changé. Relance, je reprends là où je me suis arrêtée.", "I could not build the addition: your site has not changed. Try again and I resume from there."));
  if (chantier.absentes.length) aDire.push(`il manque ${chantier.absentes.map((n) => `« ${chantier.sections[n - 1].nom} »`).join(", ")} sur ce que tu ajoutes`);

  // 4) Posée dans son site d'aujourd'hui (il a pu le retoucher pendant ce temps) ; « Annuler » le remet comme avant.
  ctx.progress(0.95, L("Je la pose dans ton site", "Adding it to your site"));
  const pose = await ctx.step("pose", async () => {
    const jour = siteDuClient(p.id) ?? avant, connus = new Set(checkCustomTheme(jour).filter((x) => x.level === "bloquant").map((x) => x.text)), { site, dansLeMenu } = avecElle(jour);
    saveCustomTheme(p.id, site, { motif: partie ? L(`Une partie ajoutée : ${chantier.sections[0].nom}`, `A section added: ${chantier.sections[0].nom}`) : L(`Une page ajoutée : ${chantier.nom}`, `A page added: ${chantier.nom}`) });
    return { dansLeMenu, neufs: checkCustomTheme(site).filter((x) => x.level === "bloquant" && !connus.has(x.text)).map((x) => x.text) };
  });
  aDire.push(...pose.neufs);
  if (!vu) aDire.push("je n'ai pas pu la regarder en image : à regarder ensemble");
  await ctx.step("garde", async () => {
    const x = siteDessine(p.id);
    if (!x) return true;
    const sections = ajout.page.sections, suivre = (deja: number) => ajout.page.dessins.map((d) => ({ ...d, sections: d.sections.map((n) => n + deja) }));
    const maison = partie && chantier.cle === "home" ? { ...x.accueil, plan: { ...x.accueil.plan, sections: [...x.accueil.plan.sections, ...sections] }, dessins: [...x.accueil.dessins, ...suivre(x.accueil.plan.sections.length)] } : x.accueil;
    const liste = !x.pages ? null : partie ? x.pages.liste.map((y) => (y.cle === chantier.cle ? { ...y, sections: [...y.sections, ...sections], dessins: [...y.dessins, ...suivre(y.sections.length)] } : y)) : [...x.pages.liste.filter((y) => y.cle !== chantier.cle), ajout.page];
    garderSiteDessine(p.id, { ...x, accueil: maison, pages: x.pages && liste ? { ...x.pages, liste } : x.pages, ajout: null });
    return true;
  });
  const onglet = ongletDuSite(p.business === "services");
  notify(p.userId, p.id, partie ? L("Ta nouvelle partie est sur ton site", "Your new section is on your site") : L(`Ta page « ${chantier.nom} » est sur ton site`, `Your "${chantier.nom}" page is on your site`), L(`Je te la montre dans la conversation et dans ${onglet}.`, `I show it to you in the conversation and in ${onglet}.`), "success", "boutique");
  ctx.progress(1, L("C'est posé dans ton site", "It is on your site"));
  const captures = await ctx.step("captures", async () => {
    const out: SiteFait["captures"] = [], l = (reprises.has(chantier.cle) && apres ? apres : vu)?.vues ?? [];
    for (const e of ["ordinateur", "téléphone"] as const) { const v = l.find((x) => x.page === chantier.cle && x.ecran === e), neufs = new Map(chantier.rangees.map((x) => [x.section.uid, String(x.n)])); if (v) out.push({ page: nom, appareil: e, assetId: (await saveAsset({ projectId: p.id, userId: p.userId, data: await pageEnColonnes(v, (uid) => (partie ? neufs.get(uid) ?? null : null)), name: `capture-${chantier.cle}-${slugMarque(e)}.jpg`, mime: "image/jpeg", role: "dessin-capture", origin: "generated", meta: { dessin: { jobId: ctx.job.id, page: chantier.cle, appareil: e } } })).id }); }
    return out;
  });
  const manque = (() => { try { return [...new Set(customThemeExport(p.id).problems.filter((x) => x.level === "bloquant").map((x) => x.text))]; } catch (e) { return [(e as Error).message.slice(0, 200)]; } })();
  return { etape: "site", ajout: { genre: ajout.genre, nom: partie ? chantier.sections[0].nom : chantier.nom, page: ouVaLAjout(ajout), dansLeMenu: pose.dansLeMenu, ...(ajout.toutes ? { toutes: true } : {}) }, captures, pages: [{ nom, parties: chantier.rangees.length, note: regards.get(chantier.cle)?.note ?? null }], photos: compte, regards: [...regards].map(([, r]) => ({ page: nom, note: r.note, avis: r.avis, repris: reprises.has(chantier.cle) })), reste: [...new Set([...aDire.map((x) => x.slice(0, 260)), ...manque.map((x) => x.slice(0, 200))])].slice(0, 12), ...(jour.dits().length ? { depuisLeDessin: jour.dits() } : {}), pret: !manque.length };
}

/**
 * LA FICHE D'UN PRODUIT AJOUTÉ DEPUIS (23 décembre 2026) : écrite pour lui, dans la mise en page de celle que le client a validée ; ses mots
 * relus par le juge des faits, sa photo relue comme les autres. Aucun nouveau dessin, et rien d'autre ne bouge sur son site.
 */
export async function runFiches(ctx: JobContext, a: DessinPayload, p: Project): Promise<SiteFait> {
  const t: Tache = { ctx, p, capMicro: a.capMicro }, j = journalDe(a.conversationId), s = siteDessine(p.id), avant = siteDuClient(p.id), m = matiereDuSite(p, avant), validee = avant && s ? ficheValidee(avant, s) : null;
  const vedette = m.produits.find((x) => x.handle === validee?.page.product), autres = m.produits.filter((x) => a.fiches!.includes(x.handle) && x.handle !== vedette?.handle).slice(0, FICHES_ECRITES), aDire: string[] = [];
  if (!s?.site || !avant || !validee || !vedette || !autres.length) throw new UserFacingError(L("Je n'ai pas trouvé la fiche de ton site à suivre, ou ces produits ne sont plus en vente : rien n'a été dépensé.", "I could not find the product page to follow, or these products are no longer on sale: nothing was spent."));
  ctx.progress(0.1, autres.length > 1 ? L("J'écris la fiche de tes produits", "Writing your products' pages") : L(`J'écris la fiche de « ${autres[0].titre} »`, `Writing the page of "${autres[0].titre}"`));

  // 1) Leurs mots, relus, et leur photo : la même façon de faire que pour les fiches écrites avec le site.
  const id = identiteDe(p), photos: PhotoDuSite[] = validee.rangees.flatMap((r) => { const image = /\/api\/files\/([\w-]+)/.exec(r.section.html ?? "")?.[1], as = image ? getAsset(image) : null; return as ? [{ n: r.n, page: "product", section: r.n, description: validee.sections[r.n - 1].photo ?? "", src: assetUrl({ id: as.id }), assetId: as.id, width: as.width ?? 1536, height: as.height ?? 1024 }] : []; });
  const deja = validee.sections.flatMap((x) => (x.photo ? [x.photo.replace(/\s+/g, " ").slice(0, 130)] : [])).slice(0, 10);
  const ecrites = await ecrireLesFiches(t, { fiche: { rangees: validee.rangees, sections: validee.sections, piece: null }, vedette, autres, dossier: dossierDuDessin(p, j, { consigne: s.accueil.consigne }), photos, aDire, creer: (v, produit) => photoRelue(t, v, { marque: id.marque, couleurs: id.couleurs, autres: deja, produit }) });
  if (!ecrites.length) throw new UserFacingError(L("Je n'ai pas réussi à écrire cette fiche : ton site n'a pas changé, et ce produit garde sa fiche simple. Relance, je reprends là où je me suis arrêtée.", "I could not write this page: your site has not changed. Try again and I resume from there."));

  // 2) Posées dans son site d'aujourd'hui ; « Annuler » le remet comme avant.
  ctx.progress(0.85, L("Je les pose dans ton site", "Adding them to your site"));
  const noms = ecrites.map((e) => e.nom), cles = await ctx.step("pose", async () => {
    const jour = siteDuClient(p.id) ?? avant, page = ficheValidee(jour, s)?.page ?? validee.page, site: CustomTheme = JSON.parse(JSON.stringify(jour)), faites: string[] = [];
    for (const e of ecrites) {
      const i = site.pages.findIndex((x) => x.product === e.produit), neuve = ficheDUnProduit(page, { cle: i >= 0 ? site.pages[i].key : e.cle, nom: i >= 0 ? site.pages[i].label : e.nom, handle: e.produit!, idee: e.idee, phrase: e.phrase, google: e.google, parties: e.parties });
      if (i >= 0) site.pages[i] = neuve; else site.pages.splice(site.pages.reduce((n, x, k) => (/^product/.test(x.key) ? k : n), 0) + 1, 0, neuve);
      faites.push(neuve.key);
    }
    saveCustomTheme(p.id, site, { motif: ecrites.length > 1 ? L(`Fiches écrites : ${noms.join(", ")}`, `Product pages written: ${noms.join(", ")}`) : L(`Fiche écrite : ${noms[0]}`, `Product page written: ${noms[0]}`) });
    return faites;
  });

  // 3) Regardées telles que ses visiteurs les verront : ce qui se mesure est dit, et SINA les a sous les yeux.
  ctx.progress(0.92, L("Je les regarde sur téléphone et sur ordinateur", "Checking them on phone and desktop"));
  const site = siteDuClient(p.id)!, vu = await (async () => { try { return await (siteDessineDeps.controler ?? controlerPages)(renderCustomTheme(p, site), cles, { images: true }); } catch { return null; } })();
  if (!vu) aDire.push("je n'ai pas pu les regarder en image : à regarder ensemble");
  for (const d of vu?.defauts ?? []) aDire.push(`${site.pages.find((x) => x.key === d.page)?.label ?? d.page} : ${d.quoi} (${d.ecran})`);
  const captures = await ctx.step("captures", async () => {
    const out: SiteFait["captures"] = [];
    for (const cle of cles.slice(0, 2)) for (const e of ["ordinateur", "téléphone"] as const) { const v = vu?.vues.find((x) => x.page === cle && x.ecran === e), nom = site.pages.find((x) => x.key === cle)?.label ?? cle; if (v) out.push({ page: nom, appareil: e, assetId: (await saveAsset({ projectId: p.id, userId: p.userId, data: await pageEnColonnes(v, () => null), name: `capture-${cle}-${slugMarque(e)}.jpg`, mime: "image/jpeg", role: "dessin-capture", origin: "generated", meta: { dessin: { jobId: ctx.job.id, page: cle, appareil: e } } })).id }); }
    return out;
  });
  const onglet = ongletDuSite(p.business === "services");
  notify(p.userId, p.id, ecrites.length > 1 ? L("Tes fiches sont écrites", "Your product pages are written") : L(`La fiche de « ${noms[0]} » est écrite`, `The page of "${noms[0]}" is written`), L(`Je te les montre dans la conversation et dans ${onglet}.`, `I show them to you in the conversation and in ${onglet}.`), "success", "boutique");
  ctx.progress(1, L("C'est posé dans ton site", "It is on your site"));
  const manque = (() => { try { return [...new Set(customThemeExport(p.id).problems.filter((x) => x.level === "bloquant").map((x) => x.text))]; } catch (e) { return [(e as Error).message.slice(0, 200)]; } })();
  return { etape: "site", fiches: cles.map((cle, i) => ({ cle, nom: noms[i] })), captures, pages: ecrites.map((e) => ({ nom: e.nom, parties: e.parties.length, note: null })), photos: { creees: 0, refaites: 0, dejaLa: 0, remplacees: 0 }, regards: [], reste: [...new Set([...aDire.map((x) => x.slice(0, 260)), ...manque.map((x) => x.slice(0, 200))])].slice(0, 12), pret: !manque.length };
}
