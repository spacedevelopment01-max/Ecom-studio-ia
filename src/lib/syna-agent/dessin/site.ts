/**
 * LES DEUXIÈME ET TROISIÈME TEMPS DU SITE DESSINÉ (23 décembre 2026 ; voir `job.ts` pour l'ensemble) : toutes les autres pages dessinées
 * dans l'allure de l'accueil, les changements que le client demande sur ses dessins, puis le vrai site. Rien n'est montré sans avoir été
 * relu ; rien de fait n'est repayé (un point de reprise par étape) ; le site du client n'est touché qu'à la toute fin, une fois entier.
 */
import sharp from "sharp";
import { one } from "../../db";
import type { User } from "../../auth";
import { L } from "../../i18n-server";
import { UserFacingError, type JobContext } from "../../jobs";
import { notify, remember, type Project } from "../../projects";
import { assetData, assetUrl, getAsset, saveAsset } from "../../library";
import { aiSitePhoto, withQuotedImageRoute } from "../../ai/media-providers";
import { causePourLeClient } from "../../ai/phrase-pour-le-client";
import { CostCapReached, withTrace } from "../../ai/trace";
import { JUGE_ROUTING } from "../../orchestrator/policy";
import { recopieEnClair, strategieChoisie } from "../angles-v2/communication";
import { enMemeTemps, siteCopyModel, clientImages } from "../custom-theme/brand";
import { controleParImage, ligneControle } from "../custom-theme/controle-image";
import { customThemeExport } from "../custom-theme/install";
import { educated } from "../custom-theme/knowledge";
import { pageDeSecours } from "../custom-theme/pages-obligatoires";
import { lignePhotosAImporter } from "../custom-theme/photos-produits";
import { renderCustomTheme, menuProducts } from "../custom-theme/render";
import { controlerPages, type AirMesure, type DefautAffiche, type PageAffichee } from "../custom-theme/shots";
import { lignephotoDuClient, produitsSansPhoto, type SiteReport } from "../custom-theme/site-job";
import { asShown, siteFacts } from "../custom-theme/site-facts";
import { remplirAchat } from "../custom-theme/achat-vivant";
import { TenueSchema } from "../custom-theme/tenue";
import { allSections, checkCustomTheme, loadCustomTheme, missingPages, newUid, saveCustomTheme, type CtSection, type CustomTheme } from "../custom-theme/theme";
import { ordreContext, siteKind } from "../custom-theme/tools";
import { avecSonAir, estDessinee } from "../custom-theme/dessinees";
import { horsDuChemin, journeyOf, setStep, updateJourney, type Journey } from "../journey";
import { sinaModels } from "../models";
import { mockupImageRoute } from "../mockup-code/tools";
import { phraseDuLogoFini } from "../planche-de-marque";
import { deliveryBlocker } from "../site-checks";
import type { ToolContext } from "../types";
import { vouvoie } from "./voix";
import { avecSesMots, avecSesPhotos, cleDeFiche, CODE_ACCUEIL_SYSTEM, CODE_PAGE_SYSTEM, CodeAccueilSchema, CodePageSchema, CORRIGER_SYSTEM, demandeDeCode, demandeDesFiches, demandeDesMots, destinations, FICHES_ECRITES, FICHES_SYSTEM, fichesJugees, FichesSchema, lignesDuJuge, monterLeSite, motsDuSite, MOTS_SYSTEM, MotsSchema, partiePourUnAutre, phraseDuBloc, PHOTOS_PAR_FICHE, rangerLaPage, type Destination, textesDUnePartie, voixDuPlan, type FicheEcrite, type Montrer, type PageMontee, type PartieCodee, type PartieRangeeDuSite, type PhotoDuSite } from "./code";
import { CODE_OUTPUT_TOKENS, codeModel, DESSIN_COUTS, imageMaxMicro, jetonsDesFiches, jetonsDuCode, PHOTOS_ACCUEIL, PHOTOS_PAR_PLANCHE } from "./couts";
import { dossierDuDessin, identiteDe, plat, produitsDEssai, produitsDuDessin } from "./dossier";
import { faitsDuJour, type FaitsDuJour } from "./faits-du-jour";
import { garderSiteDessine, ongletDuSite, pagesVoulues, siteDessine, type DessinFait, type PageDessinee, type SiteDessine } from "./etat";
import { avecSesProduits, photosDesProduits, type DessinPayload } from "./job";
import { matiereDuSite, montreDeLaPiece, sesPhotos, sesPhotosDites, sesPhotosEnPetit, type Matiere, type ProduitDuSite } from "./matiere";
import { appliquerJugement, consignesDessins, coqueDuPlan, demandeDeRelecture, demandeImageDEssai, demandeImageDEssaiCorrigee, demandeRelectureImageDEssai, JUGE_SYSTEM, JugementSchema, nettoyerPlan, produitsDessinesALEssai, recopiesDuPlan, recopiesPourLeJuge, RELECTURE_IMAGE_D_ESSAI_SYSTEM, RelectureImageDEssaiSchema, ROLE_IMAGE_D_ESSAI, SECTIONS_ACCUEIL, slugMarque, type PlanPage, type RelectureImageDEssai, type SectionDuPlan } from "./methode";
import { demander, dessinRelu, logoDuProjet, logoSurFondSombre, petit, sonTour, type ReferenceDeDessin, type Tache } from "./outils-de-tache";
import { consigneDeLaPartie, pageDeLAjout, relectureDeLaPartie, type Voisines } from "./ajout";
import { accorderLesPages, appliquerRetouche, boutABout, consigneDeRetouche, consignesDeLaPage, demandeDeRelectureDePage, demandeDuMenu, demandeDeRetouche, demandeDuPlanDesPages, menuDessine, pageEnPlus, pagesDuSite, pagesPourLeJuge, pieceDe, PLAN_PAGES_SYSTEM, PlanDesPagesSchema, RETOUCHE_SYSTEM, RetoucheSchema, type PageADessiner, type PlanDUnePage } from "./pages";
import { defautsDeLaPhoto, demandeDeLaPlanche, demandeDeRelecturePhoto, demandeDuRegard, PLANCHE_SYSTEM, PlancheSchema, plancheDePhotos, pageEnColonnes, photoGardee, REGARD_SYSTEM, RegardSchema, RELECTURE_PHOTO_SYSTEM, RelecturePhotoSchema, type Regard, type RelecturePhoto } from "./regard";

/** Dessins, photos et pages faits en même temps (le prix ne change pas ; son site arrive plus tôt). */
export const ENSEMBLE = 3;
/** Le juge des faits, pour la fiche d'autres produits, déjà écrite dans la mise en page validée. */
export const JUGE_FICHES_SYSTEM = JUGE_SYSTEM.replace("le PLAN d'une page d'accueil contre le DOSSIER du projet, texte par texte, AVANT que la page soit dessinée et payée", "les FICHES de plusieurs produits contre le DOSSIER du projet et la ligne de CHAQUE produit, texte par texte, avant qu'elles soient posées sur le site").replace("Celui qui a fait le plan n'est pas toi.", "Celui qui les a écrites n'est pas toi. Le même texte sur la fiche de deux produits n'est pas un défaut quand il est vrai des deux.");
/** Le juge des faits, pour plusieurs pages à la fois. */
export const JUGE_PAGES_SYSTEM = JUGE_SYSTEM.replace("le PLAN d'une page d'accueil", "le PLAN de plusieurs pages d'un même site").replace("AVANT que la page soit dessinée et payée", "AVANT que les pages soient dessinées et payées");

export const journalDe = (id: string): Journey | null => { try { return journeyOf(id); } catch { return null; } };
export const ligneDuLogoDe = (j: Journey | null, logoId: string): readonly string[] | undefined => { try { return phraseDuLogoFini(j?.graphistes, logoId) ?? undefined; } catch { return undefined; } };
export const dessinDe = (l: readonly DessinFait[], nom: string) => l.find((d) => d.nom === nom);
/** Les pages dessinées de SON site : celles de son métier, et celles qu'il a demandées en plus. */
export const pagesDessinees = (m: Matiere["metier"], s: Pick<SiteDessine, "pages"> | null): PageADessiner[] => [...pagesDuSite(m).dessinees, ...(s?.pages?.liste ?? []).flatMap((x) => (x.enPlus ? [pageEnPlus(x.enPlus, x.sections.length)] : []))];
/** Le produit vedette : celui que l'accueil met le plus en avant, d'abord parmi ceux qui ont leur vraie photo. */
export function produitVedette(m: Pick<Matiere, "produits">, accueil: Pick<PlanPage, "sections">): ProduitDuSite | null {
  const tout = plat(JSON.stringify(accueil.sections)), fois = (x: ProduitDuSite) => tout.split(plat(x.titre)).length - 1;
  return [...m.produits].sort((a, b) => Number(!!b.photos.length) - Number(!!a.photos.length) || fois(b) - fois(a))[0] ?? null;
}

// ---------------------------------------------------------------- deuxième temps : les dessins de toutes les autres pages

/** Dessine une page (ses un ou deux dessins, l'un après l'autre), dans l'allure du haut de l'accueil validé ; ou une seule partie, à ajouter à une page qui existe. */
export async function dessinerLaPage(t: Tache, o: { page: PageADessiner; plan: PlanDUnePage; m: Matiere; id: ReturnType<typeof identiteDe>; logo: Buffer; ligneDuLogo?: readonly string[]; accueil: Buffer; vedette: ProduitDuSite | null; /** Seulement ces dessins, d'après le dessin d'avant et les mots du client. */ change?: { noms: readonly string[]; avant: readonly DessinFait[]; mots: string; compris: string } | null; produits: ReturnType<typeof produitsDuDessin>; /** Une partie seule : ses voisines sur la page. */ partie?: Voisines | null; fait?: () => void }): Promise<(DessinFait & { refait: boolean })[]> {
  const essai = produitsDessinesALEssai(), piece = pieceDe(o.page, o.plan.facon), montre = piece ? montreDeLaPiece(piece.id, o.m, o.vedette) : null;
  const aide = { produits: o.produits, essai, vivants: o.m.vivants, montre, ...(o.ligneDuLogo ? { ligneDuLogo: o.ligneDuLogo } : {}) };
  const avecPhoto = photosDesProduits(t.p), out: (DessinFait & { refait: boolean })[] = [];
  const consignes = o.partie ? [consigneDeLaPartie(o.page, o.plan, o.id, { ...aide, ...o.partie })] : consignesDeLaPage(o.page, o.plan, o.id, { ...aide, dejaDessines: o.change?.avant.filter((d) => d.appareil === "ordinateur").map((d) => d.sections) });
  for (const c of consignes) {
    // Gardé tel quel, sauf s'il devient le haut de la page (tout ce qui le précédait a été retiré) : il lui faut alors l'en-tête.
    if (o.change && !o.change.noms.includes(c.nom)) { const garde = dessinDe(o.change.avant, c.nom); if (garde && (o.partie || !c.entete || o.change.avant[0]?.nom === c.nom)) { out.push({ ...garde, refait: false }); continue; } }
    const suite = c.suite ? out.find((d) => d.nom === c.suite) : null, avant = o.change ? dessinDe(o.change.avant, c.nom) : null;
    const refs: ReferenceDeDessin[] = [{ role: "logo", data: o.logo }, { role: "accueil", data: o.accueil }, ...(suite ? [{ role: "suite" as const, data: assetData(getAsset(suite.image)!) }] : []), ...(avant ? [{ role: "depart:le dessin que le client a vu" as const, data: assetData(getAsset(avant.image)!) }] : [])];
    const texte = plat(JSON.stringify([...c.sections.map((n) => o.plan.sections[n - 1]), c.piece ? montre : ""])), nommes = avecPhoto.filter((x) => texte.includes(plat(x.titre)) || c.sections.some((n) => o.plan.sections[n - 1].vit === "produits") || (c.piece && piece?.id === "tn-catalogue"));
    const prompt = avecSesProduits(avant ? consigneDeRetouche(c.prompt, { mots: o.change!.mots, compris: o.change!.compris, image: refs.length }) : c.prompt, refs.length, nommes);
    const d = await dessinRelu(t, { nom: c.nom, prompt, refs: [...refs, ...nommes.map((x) => ({ role: "scene" as const, data: assetData(getAsset(x.photo)!) }))], aspect: o.partie ? "3:2" : "2:3", appareil: "ordinateur", sections: c.sections, fichier: `dessin-${c.nom}`, logo: o.logo, ensemble: true,
      relecture: o.partie ? relectureDeLaPartie(o.page, o.plan, aide) : demandeDeRelectureDePage(o.page, o.plan, c, aide), reprise: c.deja.length ? { deja: c.deja.map((n) => `${n} « ${o.plan.sections[n - 1].nom} »`).join(", "), premiere: c.sections[0] } : {} });
    out.push(avant ? { ...d, avant: [...(avant.avant ?? []), avant.image] } : d);
    o.fait?.();
  }
  return out;
}

export async function runPages(ctx: JobContext, a: DessinPayload, p: Project) {
  const t: Tache = { ctx, p, capMicro: a.capMicro }, j = journalDe(a.conversationId), deja = siteDessine(p.id);
  if (!deja) throw new UserFacingError(L("Il faut d'abord les dessins de ton accueil : rien n'a été dépensé.", "Your home page drawings come first: nothing was spent."));
  const logo = logoDuProjet(p), m = matiereDuSite(p), siennes = sesPhotos(p.id, j), strategie = strategieChoisie(j), enPlus = pagesVoulues(deja, a.enPlus), dessinees = [...pagesDuSite(m.metier).dessinees, ...enPlus.map((x) => pageEnPlus(x))], vedette = produitVedette(m, deja.accueil.plan);
  const dossier = dossierDuDessin(p, j, { consigne: a.consigne ?? deja.accueil.consigne, retouches: a.retouches }), id = identiteDe(p, menuDessine(dessinees, m.metier.boutique), demandeDuMenu(dessinees, m.metier.boutique));

  // 1) Toutes les pages pensées d'un coup : c'est ce qui évite qu'elles se répètent.
  ctx.progress(0.03, L("Je réfléchis à toutes tes autres pages", "Planning every other page"));
  const planifier = (cle: string, pages: readonly PageADessiner[]) => ctx.step(cle, async () => demander(t, `dessin-${cle}`, DESSIN_COUTS.planPages.max, {
    task: "strategy", system: educated(PLAN_PAGES_SYSTEM, "dessinateur"), promptKey: "syna-dessin-plan-pages-1", maxTokens: 30_000, usageKey: `${ctx.job.id}:${cle}`, routing: { difficulty: "complex", prefer: siteCopyModel() }, images: await sesPhotosEnPetit(siennes),
    prompt: demandeDuPlanDesPages({ dossier: `${dossier}\n${sesPhotosDites(siennes)}`, accueil: deja.accueil.plan, pages, vivants: m.vivants, produitVedette: vedette?.titre }),
  }, PlanDesPagesSchema));
  const rendu = await planifier("plan-pages", dessinees);
  let accord = accorderLesPages(rendu.pages, dessinees, m.vivants);
  // Une page oubliée se redemande seule, une fois : une page n'est jamais inventée par le code.
  if (accord.manquent.length) accord = accorderLesPages([...rendu.pages, ...(await planifier("plan-pages:suite", accord.manquent)).pages], dessinees, m.vivants);
  if (accord.manquent.length) throw new UserFacingError(L(`Je n'ai pas réussi à penser la page « ${accord.manquent[0].nom} ». Ce qui est fait est gardé : relance, je reprends là.`, "One page could not be planned. What is done is kept: try again."));

  // 2) Le juge des faits, sur toutes les pages à la fois, avant le moindre dessin payé.
  ctx.progress(0.15, L("Je relis chaque texte contre ton dossier", "Checking every fact"));
  const { plan: bout, remettre } = boutABout(accord.pages);
  const jugement = await ctx.step("juge-pages", () => demander(t, "dessin-juge-pages", DESSIN_COUTS.jugePages.max, {
    task: "quality_control", system: educated(JUGE_PAGES_SYSTEM, "jugeDessin"), promptKey: "syna-dessin-juge-pages-1", maxTokens: 20_000, usageKey: `${ctx.job.id}:juge-pages`, routing: JUGE_ROUTING,
    prompt: `DOSSIER DU PROJET :\n${dossier}\n\nPLAN À RELIRE (une numérotation d'un bout à l'autre) :\n${pagesPourLeJuge(accord.pages)}${recopiesPourLeJuge(recopiesDuPlan(bout, strategie))}`,
  }, JugementSchema));
  const juge = appliquerJugement(bout, jugement), jour = faitsDuJour(p, { dossier, mots: [a.consigne, ...enPlus.map((x) => x.quoi)] }), plans = remettre(nettoyerPlan(juge.plan).plan).map((x) => jour.plan(x));
  const recopies = recopiesDuPlan(boutABout(plans).plan, strategie).map((x) => `partie ${x.section} : ${x.recopies.map(recopieEnClair).join(" ; ")}`);

  // 3) Les dessins, plusieurs pages en même temps, chacun relu.
  const ligneDuLogo = ligneDuLogoDe(j, logo.id), accueil = assetData(getAsset(dessinDe(deja.accueil.dessins, "1-haut")!.image)!), produits = produitsDuDessin(p, a.conversationId), total = dessinees.reduce((n, x) => n + x.dessins, 0);
  let faits = 0;
  const liste: PageDessinee[] = [], refaits: { nom: string; refait: boolean; defauts: string[] }[] = [];
  await enMemeTemps(plans, ENSEMBLE, async (i, plan) => {
    const page = dessinees.find((x) => x.cle === plan.cle)!;
    const dessins = await dessinerLaPage(t, { page, plan, m, id, logo: logo.data, ...(ligneDuLogo ? { ligneDuLogo } : {}), accueil, vedette, produits, fait: () => { faits++; ctx.progress(0.2 + 0.78 * (faits / total), L(`Je dessine tes pages (${faits} dessins sur ${total})`, `Drawing your pages (${faits}/${total})`)); } });
    const voulue = enPlus.find((x) => x.cle === plan.cle);
    liste[i] = { ...plan, nom: page.nom, ...(voulue ? { enPlus: voulue } : {}), dessins: dessins.map(({ refait: _r, ...d }) => d) };
    refaits.push(...dessins.map((d) => ({ nom: d.nom, refait: d.refait, defauts: d.defauts })));
  });
  await ctx.step("garde", async () => { const s = siteDessine(p.id) ?? deja; garderSiteDessine(p.id, { ...s, pages: { liste, tache: ctx.job.id, at: Date.now() }, site: null }); return true; });
  const res = { etape: "pages" as const, pages: liste.map((x) => ({ cle: x.cle, nom: x.nom, idee: x.idee, parties: x.sections.map((s) => s.nom) })), juge: { corrections: juge.appliquees, avis: jugement.avis, ...(recopies.length ? { recopies } : {}) }, dessins: liste.flatMap((x) => x.dessins.map((d) => d.image)), relecture: refaits };
  remember(p.id, { kind: "artifact", key: `syna.dessin.${ctx.job.id}`, value: JSON.stringify(res), source: "local", origin: "system" as never });
  ctx.progress(1, L("Les dessins de toutes tes pages sont prêts", "All your page drawings are ready"));
  return res;
}

// ---------------------------------------------------------------- un changement demandé sur les dessins

export async function runChangement(ctx: JobContext, a: DessinPayload, p: Project) {
  const t: Tache = { ctx, p, capMicro: a.capMicro }, j = journalDe(a.conversationId), s = siteDessine(p.id), mots = a.retouches?.trim() ?? "";
  // Son vrai site est fait : les seuls dessins qui comptent encore sont ceux de la page ou de la partie qu'il ajoute.
  const ajout = s?.site ? s.ajout ?? null : null;
  if (!s || !mots || (s.site && !ajout)) throw new UserFacingError(L("Aucun dessin à changer pour l'instant : rien n'a été dépensé.", "There is no drawing to change yet: nothing was spent."));
  const logo = logoDuProjet(p), m = matiereDuSite(p), dessinees = ajout ? [pageDeLAjout(ajout)] : pagesDessinees(m.metier, s), id = identiteDe(p, menuDessine(dessinees, m.metier.boutique), demandeDuMenu(dessinees, m.metier.boutique)), dossier = dossierDuDessin(p, j, { retouches: mots }), produits = produitsDuDessin(p, a.conversationId);
  const autresPages = ajout ? [ajout.page] : s.pages?.liste ?? [], tout: { cle: string; nom: string; plan: PlanPage | PageDessinee; dessins: DessinFait[] }[] = [...(ajout ? [] : [{ cle: "home", nom: "Accueil", plan: s.accueil.plan, dessins: s.accueil.dessins }]), ...autresPages.map((x) => ({ cle: x.cle, nom: x.nom, plan: x, dessins: x.dessins }))];

  // 1) Comprendre ce qu'il veut, ses dessins sous les yeux.
  ctx.progress(0.05, L("Je regarde ce que tu veux changer", "Looking at what you want changed"));
  const fort = sinaModels().strong;
  const r = await ctx.step("retouche", async () => demander(t, "dessin-retouche", DESSIN_COUTS.retouche.max, {
    task: "strategy", system: RETOUCHE_SYSTEM, promptKey: "syna-dessin-retouche-1", maxTokens: 12_000, usageKey: `${ctx.job.id}:retouche`, routing: { difficulty: "complex", prefer: { provider: fort.provider, model: fort.model, effort: "high" } },
    prompt: demandeDeRetouche({ dossier, mots, pages: tout }), images: await Promise.all(tout.flatMap((x) => x.dessins).slice(0, 14).map(async (d) => ({ data: await petit(assetData(getAsset(d.image)!), 1_100), label: d.nom }))),
  }, RetoucheSchema));

  // 2) Les textes neufs relus contre le dossier et ses mots (celui qui écrit n'est jamais celui qui juge).
  const neuves = [...r.changements.flatMap((c) => (c.nouvelle ? [{ ou: c as { nouvelle: SectionDuPlan | null }, section: c.nouvelle }] : [])), ...(r.ajouts ?? []).map((c) => ({ ou: c as { nouvelle: SectionDuPlan | null }, section: c.nouvelle }))];
  if (neuves.length) {
    const jugement = await ctx.step("juge-retouche", () => demander(t, "dessin-juge-retouche", DESSIN_COUTS.juge.max, { task: "quality_control", system: educated(JUGE_PAGES_SYSTEM, "jugeDessin"), promptKey: "syna-dessin-juge-retouche-1", maxTokens: 14_000, usageKey: `${ctx.job.id}:juge-retouche`, routing: JUGE_ROUTING,
      prompt: `DOSSIER DU PROJET :\n${dossier}\n\nCE QUE LE CLIENT VIENT DE DEMANDER (ses mots, vrais) : « ${mots} »\n\nSECTIONS RÉÉCRITES À RELIRE :\n${neuves.map((x, i) => `${i + 1}. « ${x.section.nom} » : ${x.section.textes.map((y) => `« ${y} »`).join(" ")}`).join("\n")}` }, JugementSchema));
    const net = nettoyerPlan(faitsDuJour(p, { dossier, mots: [mots] }).plan(appliquerJugement({ sections: neuves.map((x) => x.section) }, jugement).plan)).plan.sections;
    neuves.forEach((x, i) => { x.ou.nouvelle = net[i]; });
  }

  // 3) Les seuls dessins concernés sont refaits, à partir de celui qu'il a vu.
  const ligneDuLogo = ligneDuLogoDe(j, logo.id), essai = produitsDessinesALEssai(), vedette = produitVedette(m, s.accueil.plan), gardees: string[] = [], pleines: string[] = [], refaits: string[] = [], restes: { nom: string; defauts: string[] }[] = [];
  const maison = ajout ? null : appliquerRetouche("home", s.accueil.plan, r, s.accueil.dessins, SECTIONS_ACCUEIL.min);
  gardees.push(...maison?.gardees ?? []); pleines.push(...maison?.pleines ?? []);
  const accueil: SiteDessine["accueil"] = maison ? { ...s.accueil, plan: maison.plan, dessins: maison.dessins } : s.accueil;
  if (maison?.refaire.length) {
    const choix = coqueDuPlan(accueil.plan, m.coque), plan = { ...accueil.plan, entete: choix.entete.cle, pied: choix.pied.cle }, logoDuPied = await logoSurFondSombre(logo.data, p.brand?.palette?.light ?? "#FFF6E0", p.brand?.palette?.dark ?? "#111111"), avecPhoto = photosDesProduits(p);
    for (const c of consignesDessins(plan, id, { produits, essai, vivants: m.vivants, ...(ligneDuLogo ? { ligneDuLogo } : {}) })) {
      const avant = dessinDe(accueil.dessins, c.nom);
      if (!avant || !maison.refaire.includes(c.nom)) continue;
      ctx.progress(0.3, L("Je redessine ton accueil avec ton changement", "Redrawing your home page"));
      const refs: ReferenceDeDessin[] = [...c.refs.map((x) => ({ role: x.role, data: x.cle === "logo" ? logo.data : x.cle === "logo-clair" ? logoDuPied : assetData(getAsset(dessinDe(accueil.dessins, x.cle)!.image)!) })), { role: "depart:le dessin que le client a vu" as const, data: assetData(getAsset(avant.image)!) }];
      const nommes = c.appareil === "telephone" ? avecPhoto.filter((x) => c.sections.some((n) => plat(JSON.stringify(plan.sections[n - 1])).includes(plat(x.titre)))) : avecPhoto;
      const { refait: _r, ...d } = await dessinRelu(t, { nom: c.nom, prompt: avecSesProduits(consigneDeRetouche(c.prompt, { mots, compris: r.compris, image: refs.length }), refs.length, nommes), refs: [...refs, ...nommes.map((x) => ({ role: "scene" as const, data: assetData(getAsset(x.photo)!) }))], aspect: c.aspect, appareil: c.appareil, sections: c.sections, fichier: `dessin-accueil-${c.nom}`, logo: logo.data, relecture: demandeDeRelecture(plan, c, { produits, essai, vivants: m.vivants }), reprise: c.deja.length ? { deja: c.deja.map((n) => `${n} « ${plan.sections[n - 1].nom} »`).join(", "), premiere: c.sections[0] } : {} });
      accueil.dessins = accueil.dessins.map((x) => (x.nom === d.nom ? { ...d, avant: [...(avant.avant ?? []), avant.image] } : x));
      refaits.push(d.nom); if (d.defauts.length) restes.push({ nom: d.nom, defauts: d.defauts });
    }
  }
  const haut = assetData(getAsset(dessinDe(accueil.dessins, "1-haut")!.image)!), liste: PageDessinee[] = [];
  for (const x of autresPages) {
    const page = dessinees.find((y) => y.cle === x.cle);
    const { plan, dessins: suivis, refaire, gardees: g, pleines: f } = appliquerRetouche(x.cle, x, r, x.dessins, page?.parties.min ?? 1, page?.piece?.apres === 0 ? 0 : 1);
    gardees.push(...g); pleines.push(...f);
    if (!refaire.length || !page) { liste.push({ ...plan, dessins: suivis }); continue; }
    ctx.progress(0.6, L(`Je redessine la page « ${x.nom} »`, `Redrawing "${x.nom}"`));
    const dessins = await dessinerLaPage(t, { page, plan, m, id, logo: logo.data, ...(ligneDuLogo ? { ligneDuLogo } : {}), accueil: haut, vedette, produits, partie: ajout?.genre === "partie" ? ajout.voisines ?? {} : null, change: { noms: refaire, avant: suivis, mots, compris: r.compris } });
    refaits.push(...refaire); restes.push(...dessins.filter((d) => refaire.includes(d.nom) && d.defauts.length).map((d) => ({ nom: d.nom, defauts: d.defauts })));
    liste.push({ ...plan, dessins: dessins.map(({ refait: _r, ...d }) => d) });
  }
  const retouches = [...s.retouches, { mots, compris: r.compris, dessins: refaits, at: Date.now() }].slice(-20);
  await ctx.step("garde", async () => { garderSiteDessine(p.id, ajout ? { ...s, ajout: { ...ajout, page: liste[0], at: Date.now() }, retouches } : { ...s, accueil, pages: s.pages ? { ...s.pages, liste } : null, retouches }); return true; });
  const res = { etape: ajout ? "ajout" as const : s.pages ? "pages" as const : "dessins" as const, change: true as const, compris: r.compris, refaits, gardees, ...(pleines.length ? { pleines } : {}), restes };
  ctx.progress(1, L("Tes dessins sont à jour", "Your drawings are up to date"));
  return res;
}

// ---------------------------------------------------------------- troisième temps : les photos

type Voulue = { page: string; nomPage: string; section: number; s: SectionDuPlan; dessin: string | null; /** Une partie ajoutée à une page qui existe. */ partie?: boolean };
/** L'ouverture de l'accueil : la grande photo pleine, son titre dessus. */
const estOuverture = (v: Pick<Voulue, "page" | "section" | "partie">) => v.page === "home" && v.section === 1 && !v.partie;
const cleDe = (v: Pick<Voulue, "page" | "section">) => `${v.page}:${v.section}`;
type PhotoFaite = { id: string; description: string } | null;
/** Ce qu'une photo du site doit savoir de sa marque : son nom, ses couleurs, les autres photos du site, et le vrai produit qu'elle met en scène. */
type Commande = { marque: string; couleurs: string; autres: readonly string[]; produit: { titre: string; photo: string; essai?: boolean } | null };
/** Le texte de la partie se pose sur sa photo : elle lui garde une zone calme. */
const texteDessus = (v: Pick<Voulue, "page" | "section" | "s" | "partie">) => /photo/i.test(v.s.fond) || estOuverture(v);
/** Une photo du site : créée pour sa partie, dans l'allure de son dessin ; un vrai produit mis en scène y est fidèle. */
async function creerPhoto(t: Tache, v: Voulue, o: Commande, reprise?: string): Promise<string> {
  const { ctx, p } = t, cle = `photo:${cleDe(v)}${reprise ? ":reprise" : ""}`;
  return ctx.step(cle, async () => {
    const refs: Parameters<typeof aiSitePhoto>[1]["references"] = [...(o.produit ? [{ role: "product" as const, data: assetData(getAsset(o.produit.photo)!) }] : []), ...(v.dessin ? [{ role: "style" as const, data: assetData(getAsset(v.dessin)!) }] : [])];
    const aspect = estOuverture(v) || v.s.format === "paysage" || !v.s.format ? "3:2" : v.s.format === "portrait" ? "2:3" : "1:1";
    const prompt = `${reprise ? `CETTE PHOTO EST REFAITE : le premier essai a été refusé (${reprise}). Ne refais pas ce défaut.\n` : ""}Photo de site pour la marque « ${o.marque} », page « ${v.nomPage} », section « ${v.s.nom} » : ${v.s.photo}. ${o.produit ? `Le produit « ${o.produit.titre} » est mis en scène : UN seul exemplaire, fidèle à ${o.produit.essai ? "son image jointe" : "sa vraie photo jointe"} (forme, matière, détails), dans EXACTEMENT la même couleur que sur sa photo (jamais une autre teinte), entier, jamais déformé.` : "Aucun produit de la marque n'apparaît dans cette photo (un produit ne s'invente jamais)."}${texteDessus(v) ? ` LE TEXTE DE CETTE SECTION SE POSE SUR LA PHOTO${v.dessin ? ", à l'endroit où la page dessinée jointe le montre" : ""} : cette zone reste calme et unie, sans objet ni contraste fort (un mur, un ciel, une ombre douce, un fond flou) ; le sujet est ailleurs dans l'image, entier et bien visible.` : ""}${o.autres.length ? ` LES AUTRES PHOTOS DU SITE (la tienne est NETTEMENT différente : un autre décor, une autre surface, un autre cadrage ou une autre distance, une autre lumière du jour) :\n${o.autres.map((x) => `- ${x}`).join("\n")}\n` : ""} La photo suit l'allure de la page dessinée jointe (lumière, couleurs, ambiance) mais n'en recopie ni la mise en page ni les textes. Couleurs : ${o.couleurs}. Lumière naturelle travaillée, niveau d'une campagne haut de gamme. Aucune personne, aucun visage, aucune main. Aucun texte, aucune lettre, aucun chiffre, aucun logo.`;
    const img = await withTrace({ jobId: ctx.job.id, projectId: p.id, step: `dessin-${cle}`, costCapMicro: t.capMicro }, () => sonTour(t, imageMaxMicro(), () => withQuotedImageRoute(mockupImageRoute(), () => aiSitePhoto({ userId: p.userId, projectId: p.id, jobId: ctx.job.id, usageKey: `${ctx.job.id}:${cle}` }, { prompt, references: refs, aspect })))) as Buffer;
    return (await saveAsset({ projectId: p.id, userId: p.userId, data: await sharp(img).webp({ quality: 88 }).toBuffer(), name: `${slugMarque(v.nomPage)}-${slugMarque(v.s.nom)}.webp`, mime: "image/webp", role: "site", origin: "generated", meta: { synaPhoto: { description: v.s.photo, ratio: aspect, product: !!o.produit }, dessin: { jobId: ctx.job.id, page: v.page, section: v.section, produit: o.produit?.titre ?? null } } })).id;
  }) as Promise<string>;
}
/** Relue SEULE, en grand, par le modèle le plus fort ; null si la relecture n'a pas pu se faire. */
async function relirePhoto(t: Tache, v: Voulue, o: Commande, id: string, reprise: boolean): Promise<RelecturePhoto | null> {
  const { ctx } = t, cle = `relecture-photo:${cleDe(v)}${reprise ? ":reprise" : ""}`, fort = sinaModels().strong;
  try {
    return await ctx.step(cle, async () => demander(t, `dessin-${cle}`, DESSIN_COUTS.relecturePhoto.max, { task: "quality_control", system: RELECTURE_PHOTO_SYSTEM, promptKey: "syna-dessin-photo-relecture-1", maxTokens: 4_000, usageKey: `${ctx.job.id}:${cle}`, routing: { difficulty: "complex", prefer: { provider: fort.provider, model: fort.model, effort: "high" } },
      prompt: demandeDeRelecturePhoto({ page: v.nomPage, partie: v.s.nom, disposition: v.s.disposition, voulue: v.s.photo ?? "", texteDessus: texteDessus(v), produit: o.produit }),
      images: [{ data: await petit(assetData(getAsset(id)!), 1_400), label: "photo créée" }, ...(o.produit ? [{ data: await petit(assetData(getAsset(o.produit.photo)!), 1_024), label: "le produit" }] : [])] }, RelecturePhotoSchema, { ensemble: true })) as RelecturePhoto;
  } catch (e) { if (e instanceof CostCapReached) throw e; return null; }
}
/** Une photo relue : celle qui est gardée (null : aucune des deux ne peut l'être), son avis, combien ont été créées, et ce qu'il faut en dire. */
type PhotoRelue = { id: string | null; vu: RelecturePhoto | null; creees: number; aDire: string | null };
/**
 * UNE PHOTO DU SITE, créée, relue seule, refaite UNE fois si le relecteur ne la note pas 8 sur 10. Refusée deux fois : la meilleure des deux
 * est posée et son défaut est dit ; jamais une photo grave (une personne, un texte, un objet faux, un produit qui n'est pas le sien).
 */
export async function photoRelue(t: Tache, v: Voulue, o: Commande): Promise<PhotoRelue> {
  const premiere = await creerPhoto(t, v, o), v1 = await relirePhoto(t, v, o, premiere, false);
  // Sans relecture : un produit non comparé à sa vraie photo n'est jamais montré ; une autre photo sera vue avec sa page, et c'est dit.
  if (!v1) return { id: o.produit ? null : premiere, vu: null, creees: 1, aDire: o.produit ? "je n'ai pas pu comparer le produit à sa vraie photo" : "je n'ai pas pu la relire seule" };
  if (photoGardee(v1)) return { id: premiere, vu: v1, creees: 1, aDire: null };
  return refaire(t, v, o, defautsDeLaPhoto(v1), { id: premiere, vu: v1 });
}
/** La seconde photo d'une partie, d'après ce qui n'allait pas dans la première. */
async function refaire(t: Tache, v: Voulue, o: Commande, defaut: string, avant: { id: string; vu: RelecturePhoto }): Promise<PhotoRelue> {
  let l = [avant], creees = 1;
  try {
    const id = await creerPhoto(t, v, o, defaut); creees = 2;
    const vu = await relirePhoto(t, v, o, id, true);
    if (vu && photoGardee(vu)) return { id, vu, creees, aDire: null };
    if (vu) l = [{ id, vu }, avant];
  } catch (e) { if (e instanceof CostCapReached) throw e; }
  const reste = l.filter((x) => !x.vu.grave && x.vu.fidele).sort((a, b) => b.vu.note - a.vu.note)[0];
  return { id: reste?.id ?? null, vu: reste?.vu ?? null, creees, aDire: defautsDeLaPhoto((reste ?? l[0]).vu) };
}

/**
 * LES IMAGES D'ESSAI DES PRODUITS (30 novembre 2026, studio d'essai SEULEMENT : « pour l'instant c'est du test donc oui il faut inventer
 * les produits pas le choix ») : chaque produit sans photo reçoit une image créée d'après sa fiche, relue contre elle, refaite une fois si
 * elle est refusée. Jamais une photo du client : rangée à part, elle ne va jamais sur la fiche du produit.
 */
async function imagesDEssai(t: Tache, produits: ReturnType<typeof produitsDuDessin>): Promise<{ titre: string; id: string | null; gardee: boolean; refait: boolean; defauts: string[] }[]> {
  const { ctx, p } = t, fort = sinaModels().strong, out: Awaited<ReturnType<typeof imagesDEssai>> = [], liste = produitsDEssai(produits);
  for (const [k, x] of liste.entries()) {
    const cle = `produit-essai:${k + 1}`, prompt = demandeImageDEssai(x);
    ctx.progress(0.03, L(`Je crée l'image d'essai de « ${x.titre} » (${k + 1} sur ${liste.length})`, `Creating the trial image of "${x.titre}"`));
    const creer = (c: string, texte: string) => ctx.step(c, async () => {
      const img = await withTrace({ jobId: ctx.job.id, projectId: p.id, step: `dessin-${c}`, costCapMicro: t.capMicro }, () => withQuotedImageRoute(mockupImageRoute(), () => aiSitePhoto({ userId: p.userId, projectId: p.id, jobId: ctx.job.id, usageKey: `${ctx.job.id}:${c}` }, { prompt: texte, references: [], aspect: "1:1" })));
      return (await saveAsset({ projectId: p.id, userId: p.userId, data: img as Buffer, name: `image-d-essai-${slugMarque(x.titre)}${c.endsWith(":reprise") ? "-reprise" : ""}.png`, mime: "image/png", role: ROLE_IMAGE_D_ESSAI, origin: "generated", meta: { imageDEssai: { jobId: ctx.job.id, produit: x.titre, reprise: c.endsWith(":reprise") } } })).id;
    }) as Promise<string>;
    const relire = (c: string, assetId: string) => ctx.step(c, async () => demander(t, `dessin-${c}`, DESSIN_COUTS.relecture.max, { task: "quality_control", system: RELECTURE_IMAGE_D_ESSAI_SYSTEM, promptKey: "syna-dessin-image-d-essai-relecture-1", prompt: demandeRelectureImageDEssai(x), images: [{ data: await petit(assetData(getAsset(assetId)!), 1024), label: "photo du produit" }], maxTokens: 4_000, usageKey: `${ctx.job.id}:${c}`, routing: { difficulty: "complex", prefer: { provider: fort.provider, model: fort.model, effort: "high" } } }, RelectureImageDEssaiSchema)) as Promise<RelectureImageDEssai>;
    try {
      const premiere = await creer(cle, prompt), v1 = await relire(`relecture-${cle}`, premiere);
      let final = premiere, v = v1;
      if (v1.defauts.length) { final = await creer(`${cle}:reprise`, demandeImageDEssaiCorrigee(prompt, v1)); v = await relire(`relecture-${cle}:reprise`, final); }
      out.push({ titre: x.titre, id: final, gardee: !v.defauts.length, refait: v1.defauts.length > 0, defauts: v.defauts.map((d) => d.detail) });
    } catch (e) { if (e instanceof CostCapReached) throw e; out.push({ titre: x.titre, id: null, gardee: false, refait: false, defauts: [`création ratée : ${causePourLeClient(e).slice(0, 120)}`] }); }
  }
  return out;
}

/** Une description de photo, courte : ce que les autres photos du site doivent éviter de refaire. */
const court = (x: string) => x.replace(/\s+/g, " ").slice(0, 130);
/** Les images d'essai des produits, quand le studio d'essai en a créé (sinon : aucune). */
type Essais = Awaited<ReturnType<typeof imagesDEssai>>;
/**
 * TOUTES LES PHOTOS DE CES PAGES : celles qui existent déjà vont à leur place, les autres sont créées pour leur partie, relues une par une,
 * puis regardées ensemble, et refaites une fois si elles sont refusées. Partagé par le site entier et par une page ou une partie de plus.
 */
export async function photosDesPages(t: Tache, chantiers: readonly Chantier[], o: { m: Matiere; siennes: ReturnType<typeof sesPhotos>; essais: Essais; marque: string; couleurs: string; aDire: string[]; /** Ce que montrent déjà les photos de son site, quand il est construit. */ dejaSurLeSite?: readonly string[] }): Promise<{ photos: PhotoDuSite[]; compte: SiteFait["photos"]; aCreer: Voulue[]; dejaLa: Set<string> }> {
  const { ctx } = t, { m, siennes, essais, aDire } = o, fort = sinaModels().strong, imageDe = (titre: string | null | undefined) => { const x = titre ? m.produits.find((y) => plat(y.titre) === plat(titre)) : null, e = titre ? essais.find((y) => y.gardee && y.id && plat(y.titre) === plat(titre)) : null; return x?.photos[0] ? { titre: x.titre, photo: x.photos[0] } : e ? { titre: e.titre, photo: e.id!, essai: true } : null; };
  const voulues: Voulue[] = chantiers.flatMap((c) => c.ids.flatMap((n) => { const s = c.sections[n - 1]; return s.photo || s.sienne ? [{ page: c.cle, nomPage: c.nom, section: n, s, dessin: c.dessins.find((d) => d.appareil === "ordinateur" && d.sections.includes(n))?.image ?? null, ...(c.partie ? { partie: true } : {}) }] : []; }));
  const posees = new Map<string, PhotoFaite>(), dejaLa = new Set<string>(), compte = { creees: 0, refaites: 0, dejaLa: 0, remplacees: 0 };
  for (const v of voulues) { const x = v.s.sienne ? siennes.find((y) => y.cle === v.s.sienne!.trim().toUpperCase()) : null; if (x && !dejaLa.has(x.id)) { dejaLa.add(x.id); posees.set(cleDe(v), { id: x.id, description: x.cle.startsWith("C") ? "une photo envoyée par le client" : x.nom }); compte.dejaLa++; } }
  let accueil = 0;
  const aCreer = voulues.filter((v) => !posees.has(cleDe(v)) && v.s.photo && (v.page !== "home" || accueil++ < PHOTOS_ACCUEIL));
  const autresQue = (v: Voulue) => aCreer.filter((x) => x !== v).map((x) => court(x.s.photo!)).slice(0, 14);
  const commande = (v: Voulue): Commande => ({ marque: o.marque, couleurs: o.couleurs, autres: [...autresQue(v), ...o.dejaSurLeSite ?? []].slice(0, 14), produit: imageDe(v.s.produit) }), relues = new Map<string, PhotoRelue>();
  const ouElleEst = (v: Voulue) => `${v.nomPage}, « ${v.s.nom} »`;
  let faites = 0;
  if (aCreer.length) ctx.progress(0.05, L(`Je crée les photos de ton site (0 sur ${aCreer.length})`, `Creating your photos (0/${aCreer.length})`));
  await enMemeTemps(aCreer, ENSEMBLE, async (_i, v) => {
    // Un plafond ou la dépense annoncée arrête la tâche (jamais en silence) ; une création ratée laisse la partie sans photo, et c'est dit.
    try { relues.set(cleDe(v), await photoRelue(t, v, commande(v))); }
    catch (e) { if (e instanceof CostCapReached) throw e; aDire.push(`une photo n'a pas pu être créée (${ouElleEst(v)})`); }
    faites++; ctx.progress(0.05 + 0.25 * (faites / Math.max(1, aCreer.length)), L(`Je crée les photos de ton site (${faites} sur ${aCreer.length})`, `Creating your photos (${faites}/${aCreer.length})`));
  });
  // Toutes ensemble : ce qu'une photo seule ne dit pas (deux fois la même, une qui jure). Une photo n'est jamais créée plus de deux fois.
  const gardees = aCreer.filter((v) => relues.get(cleDe(v))?.id);
  if (gardees.length > 1) {
    const refus: { v: Voulue; defaut: string }[] = [];
    for (let k = 0; k < gardees.length; k += PHOTOS_PAR_PLANCHE) {
      const lot = gardees.slice(k, k + PHOTOS_PAR_PLANCHE);
      if (lot.length < 2) continue;
      const v = await ctx.step(`planche:${k / PHOTOS_PAR_PLANCHE + 1}`, async () => demander(t, "dessin-planche", DESSIN_COUTS.planchePhotos.max, { task: "quality_control", system: PLANCHE_SYSTEM, promptKey: "syna-dessin-planche-1", maxTokens: 4_000, usageKey: `${ctx.job.id}:planche:${k}`, routing: { difficulty: "complex", prefer: { provider: fort.provider, model: fort.model, effort: "high" } },
        prompt: demandeDeLaPlanche(lot.map((x, i) => ({ cle: `P${i + 1}`, voulue: court(x.s.photo ?? "") }))), images: [{ data: await plancheDePhotos(await Promise.all(lot.map(async (x, i) => ({ cle: `P${i + 1}`, data: await petit(assetData(getAsset(relues.get(cleDe(x))!.id!)!), 640) })))), label: "planche" }] }, PlancheSchema));
      for (const r of v.refus) { const x = lot[Number(/\d+/.exec(r.photo)?.[0] ?? 0) - 1]; if (x && !refus.some((y) => y.v === x)) refus.push({ v: x, defaut: r.defaut }); }
    }
    if (refus.length) ctx.progress(0.32, L("Je refais les photos qui se ressemblent trop", "Redoing the photos that look too alike"));
    await enMemeTemps(refus, ENSEMBLE, async (_i, { v, defaut }) => {
      const avant = relues.get(cleDe(v))!, garde = { ...avant, aDire: defaut };
      if (avant.creees > 1 || !avant.vu) { relues.set(cleDe(v), garde); return; }
      const r = await refaire(t, v, commande(v), defaut, { id: avant.id!, vu: avant.vu });
      relues.set(cleDe(v), r.id && r.id !== avant.id ? r : { ...garde, creees: r.creees });
    });
  }
  for (const v of aCreer) {
    const r = relues.get(cleDe(v)), produit = imageDe(v.s.produit);
    if (!r) continue;
    compte.creees++; if (r.creees > 1) compte.refaites++;
    if (r.id) { posees.set(cleDe(v), { id: r.id, description: v.s.photo! }); if (r.aDire) aDire.push(`photo à regarder (${ouElleEst(v)}) : ${r.aDire}`); }
    // Aucune des deux ne peut être montrée : la vraie photo du produit prend la place, sinon la partie se compose sans photo.
    else if (produit) { posees.set(cleDe(v), { id: produit.photo, description: `la vraie photo de « ${produit.titre} »` }); compte.remplacees++; }
    else aDire.push(`photo retirée (${ouElleEst(v)}) : ${r.aDire}`);
  }
  let numero = 0;
  const photos: PhotoDuSite[] = voulues.flatMap((v) => { const x = posees.get(cleDe(v)), as = x ? getAsset(x.id) : null; return x && as ? [{ n: ++numero, page: v.page, section: v.section, description: x.description, src: assetUrl({ id: x.id }), assetId: x.id, width: as.width ?? 1536, height: as.height ?? 1024 }] : []; });
  return { photos, compte, aCreer, dejaLa };
}

// ---------------------------------------------------------------- troisième temps : la fiche de chaque produit

/** La fiche validée du produit vedette, partie par partie, avec ses textes et leur place : ce que les fiches des autres reprennent. */
type FicheValidee = { fiche: Pick<Chantier, "rangees" | "sections" | "piece">; vedette: ProduitDuSite; autres: readonly ProduitDuSite[]; dossier: string; photos: readonly PhotoDuSite[]; aDire: string[]; creer: (v: Voulue, produit: { titre: string; photo: string }) => Promise<PhotoRelue> };
/** Quel produit montre cette partie : une photo du produit vedette devient la sienne, une photo d'ambiance vaut pour tous. */
const montreLeProduit = (plan: Pick<SectionDuPlan, "propre" | "produit">) => plan.propre !== false || !!plan.produit;
/**
 * LA FICHE D'AUTRES PRODUITS, dans la mise en page validée : leurs mots, relus par le juge des faits, et leur photo. Une partie sans rien de
 * vrai à dire sur eux, ou sans leur photo, ne s'y montre pas. À la construction du site (quatre produits), puis pour ceux qu'il ajoute.
 */
export async function ecrireLesFiches(t: Tache, o: FicheValidee): Promise<PageMontee[]> {
  const { ctx } = t, { fiche, vedette, autres } = o, parties = fiche.rangees.map((x) => ({ ...x, plan: fiche.sections[x.n - 1], textes: textesDUnePartie(x.n, x.section.html ?? "") }));
  const produitDit = (x: ProduitDuSite) => [x.prix, x.fiche, x.familles.join(", ")].filter(Boolean).join(" ; ") || "seulement son nom et sa photo";
  let rendues: FicheEcrite[] = [];
  try {
    rendues = (await ctx.step("fiches", async () => demander(t, "dessin-fiches", DESSIN_COUTS.fiches.max, { task: "strategy", system: FICHES_SYSTEM, promptKey: "syna-dessin-fiches-1", maxTokens: jetonsDesFiches(autres.length).ecrire, usageKey: `${ctx.job.id}:fiches`, routing: { difficulty: "complex", prefer: siteCopyModel() },
      prompt: demandeDesFiches({ dossier: o.dossier, vedette: vedette.titre, parties: parties.map((x) => ({ n: x.n, nom: x.plan.nom, textes: x.textes })), produits: autres.map((x) => ({ handle: x.handle, titre: x.titre, fiche: produitDit(x) })) }) }, FichesSchema))).fiches.filter((f) => autres.some((x) => x.handle === f.handle));
    // Celui qui écrit ne se relit pas : chaque phrase est contrôlée contre la fiche de CE produit-là, avant d'être posée.
    const lignes = lignesDuJuge(rendues, parties), nomDe = (h: string) => autres.find((x) => x.handle === h)?.titre ?? h;
    if (lignes.length) {
      const jugement = await ctx.step("juge-fiches", async () => demander(t, "dessin-juge-fiches", DESSIN_COUTS.jugeFiches.max, { task: "quality_control", system: educated(JUGE_FICHES_SYSTEM, "jugeDessin"), promptKey: "syna-dessin-juge-fiches-1", maxTokens: jetonsDesFiches(autres.length).juger, usageKey: `${ctx.job.id}:juge-fiches`, routing: JUGE_ROUTING,
        prompt: `DOSSIER DU PROJET :\n${o.dossier}\n\nCES PRODUITS (seule leur ligne dit ce qui est vrai d'eux ; ce que le dossier dit de « ${vedette.titre} » n'est vrai que de lui) :\n${autres.map((x) => `- « ${x.titre} » : ${produitDit(x)}`).join("\n")}\n\nPLAN À RELIRE :\n${lignes.map((l, i) => `${i + 1}. [fiche de « ${nomDe(l.handle)} »] ${l.partie === null ? "La phrase sous son nom et son prix" : `« ${parties.find((x) => x.n === l.partie)!.plan.nom} »`} : ${l.textes.map((x) => `« ${x.texte} »`).join(" ")}`).join("\n")}` }, JugementSchema));
      rendues = fichesJugees(rendues, lignes, jugement.corrections);
    }
  } catch (e) { if (e instanceof CostCapReached) throw e; rendues = []; o.aDire.push(autres.length > 1 ? "je n'ai pas pu écrire et relire les fiches de tes autres produits : elles montrent leurs photos, leur prix et leur description" : `je n'ai pas pu écrire et relire la fiche de « ${autres[0]?.titre ?? "ce produit"} » : elle montre ses photos, son prix et sa description`); }
  const ecrites: PageMontee[] = [], neuve = (s: CtSection): CtSection => { const { pourTous: _p, ...x } = s, uid = newUid(); return { ...x, uid, ...(s.css ? { css: s.css.split(`data-ct="${s.uid}"`).join(`data-ct="${uid}"`) } : {}) }; };
  for (const x of autres) {
    const f = rendues.find((y) => y.handle === x.handle), siennes = x.photos.slice(1), l: CtSection[] = [];
    let creees = 0;
    if (!f) continue;
    for (const r of parties) {
      if (f.retirer.includes(r.n)) continue;
      const ph = o.photos.find((y) => y.page === "product" && y.section === r.n);
      let photo: Parameters<typeof partiePourUnAutre>[3] = null;
      if (ph && montreLeProduit(r.plan)) {
        let id = siennes.shift() ?? null;
        if (!id && x.photos[0] && r.plan.photo && creees < PHOTOS_PAR_FICHE) {
          creees++;
          try { const c = await o.creer({ page: cleDeFiche(x.handle), nomPage: x.titre, section: r.n, s: { ...r.plan, produit: x.titre, photo: r.plan.photo.split(vedette.titre).join(x.titre) }, dessin: null }, { titre: x.titre, photo: x.photos[0] }); id = c.id; if (c.id && c.aDire) o.aDire.push(`photo à regarder (${x.titre}, « ${r.plan.nom} ») : ${c.aDire}`); } catch (e) { if (e instanceof CostCapReached) throw e; }
        }
        const as = id ? getAsset(id) : null;
        if (!as) continue;
        photo = { avant: ph.src, apres: { src: assetUrl({ id: as.id }), width: as.width ?? 1536, height: as.height ?? 1024 } };
      }
      const html = partiePourUnAutre(r.section.html ?? "", r.textes, f.textes, photo);
      if (html.trim()) l.push({ ...neuve(r.section), html });
    }
    if (l.length >= 2) ecrites.push({ cle: cleDeFiche(x.handle), nom: x.titre.slice(0, 40), idee: `La fiche de « ${x.titre} », dans la mise en page de la fiche validée.`, google: f.google, produit: x.handle, phrase: f.phrase, parties: l, piece: fiche.piece });
  }
  return ecrites;
}
/** À la construction : la fiche validée est celle du produit vedette ; au-delà des fiches écrites, les produits partagent une fiche commune, le bloc d'achat et les parties vraies pour toute la marque. */
async function fichesDesAutres(t: Tache, o: Omit<FicheValidee, "fiche" | "autres"> & { fiche: Chantier; phrase: string | null; m: Matiere }): Promise<PageMontee[]> {
  const { fiche, vedette } = o, tous = o.m.produits.filter((x) => x.handle !== vedette.handle), ecrites = await ecrireLesFiches(t, { ...o, autres: tous.slice(0, FICHES_ECRITES) }), parties = fiche.rangees.map((x) => x.section);
  const sienne: PageMontee = { cle: "product", nom: fiche.nom, idee: fiche.idee, google: fiche.google, produit: vedette.handle, phrase: o.phrase, parties, piece: fiche.piece };
  if (ecrites.length === tous.length) return [sienne, ...ecrites];
  const commune = (s: CtSection): CtSection => { const uid = newUid(); return { ...s, uid, ...(s.css ? { css: s.css.split(`data-ct="${s.uid}"`).join(`data-ct="${uid}"`) } : {}) }; };
  return [{ cle: "product", nom: fiche.nom, idee: "La fiche de tous les produits qui n'ont pas encore la leur.", google: null, parties: parties.filter((s) => s.pourTous).map(commune), piece: fiche.piece }, { ...sienne, cle: cleDeFiche(vedette.handle), nom: vedette.titre.slice(0, 40) }, ...ecrites];
}

// ---------------------------------------------------------------- troisième temps : le vrai site

/** Une page au travail : son plan, ses dessins, ce que le modèle de code a rendu, et ses parties rangées. `partie` : seulement une partie, à ajouter à cette page. */
export type Chantier = { partie?: boolean; cle: string; nom: string; idee: string; sections: SectionDuPlan[]; ids: number[]; dessins: DessinFait[]; piece: { id: string; construction: string | null; apres: number } | null; google?: { titre: string; description: string } | null; brut: PartieCodee[]; rangees: PartieRangeeDuSite[]; absentes: number[] };
/** Ce que rend le site fini : ce que SINA relit, et ce que l'onglet montre. `ajout` : seule cette page, ou cette partie, vient d'être posée. */
export type SiteFait = { etape: "site"; ajout?: { genre: "page" | "partie"; nom: string; page: string; dansLeMenu: boolean; /** Posée sur la fiche de tous ses produits. */ toutes?: boolean }; /** Seules ces fiches de produits viennent d'être écrites. */ fiches?: { cle: string; nom: string }[]; captures: { page: string; appareil: string; assetId: string }[]; pages: { nom: string; parties: number; note: number | null }[]; photos: { creees: number; refaites: number; dejaLa: number; remplacees: number }; regards: { page: string; note: number; avis: string; repris: boolean }[]; reste: string[]; /** Ce qui a changé entre le dessin et la construction : la valeur d'aujourd'hui est écrite. */ depuisLeDessin?: string[]; pret: boolean };

/** Remplaçables par les tests (aucun navigateur, aucun envoi). */
export const siteDessineDeps: { controler?: typeof controlerPages; image?: typeof controleParImage } = {};

/** Une page à regarder à côté de ses dessins : son plan, et le numéro de chaque partie affichée. */
export type PageARegarder = Pick<Chantier, "cle" | "nom" | "idee" | "sections" | "ids" | "dessins" | "partie"> & { numero: (uid: string) => string | null };
const mesuresDe = (l: readonly DefautAffiche[], c: Pick<PageARegarder, "cle" | "numero">) => l.filter((d) => d.page === c.cle).map((d) => ({ n: d.uid ? Number(c.numero(d.uid) ?? 0) : 0, quoi: `${d.quoi} (${d.ecran})` }));
const montageDe = async (vues: readonly PageAffichee[], c: Pick<PageARegarder, "cle" | "numero">) => (await Promise.all((["ordinateur", "téléphone"] as const).map(async (e) => { const v = vues.find((x) => x.page === c.cle && x.ecran === e); return v ? [{ data: await pageEnColonnes(v, c.numero), label: e }] : []; }))).flat();
/** Chaque page affichée est regardée à côté des dessins qu'il a validés, par le modèle le plus fort (qui ne l'a pas écrite). */
export async function regarderLesPages(t: Tache, pages: readonly PageARegarder[], vu: { defauts: readonly DefautAffiche[]; vues: readonly PageAffichee[] }, o: { aDire: string[]; fait?: (n: number) => void }): Promise<Map<string, Regard>> {
  const { ctx } = t, fort = sinaModels().strong, regards = new Map<string, Regard>();
  let n = 0;
  await enMemeTemps([...pages], ENSEMBLE, async (_i, c) => {
    const ordi = c.dessins.filter((d) => d.appareil === "ordinateur");
    try {
      const r = await ctx.step(`regard:${c.cle}`, async () => demander(t, `dessin-regard-${c.cle}`, DESSIN_COUTS.regard.max, { task: "quality_control", system: REGARD_SYSTEM, promptKey: "syna-dessin-regard-1", maxTokens: 6_000, usageKey: `${ctx.job.id}:regard:${c.cle}`, routing: { difficulty: "complex", prefer: { provider: fort.provider, model: fort.model, effort: "high" } },
        prompt: demandeDuRegard({ nom: c.nom, idee: c.idee, dessins: ordi.length, ...(c.partie ? { partie: true } : {}), parties: c.ids.map((k) => ({ n: k, nom: c.sections[k - 1].nom, disposition: c.sections[k - 1].disposition, fond: c.sections[k - 1].fond })), mesures: mesuresDe(vu.defauts, c).map((x) => `partie ${x.n} : ${x.quoi}`) }), images: [...await Promise.all(ordi.map(async (d) => ({ data: await petit(assetData(getAsset(d.image)!), 1_400), label: d.nom }))), ...await montageDe(vu.vues, c)] }, RegardSchema, { ensemble: true }));
      regards.set(c.cle, r);
    } catch (e) { if (e instanceof CostCapReached) throw e; o.aDire.push(`je n'ai pas pu regarder la page « ${c.nom} » en entier`); }
    o.fait?.(++n);
  });
  return regards;
}

/**
 * LE REGARD SEUL : son vrai site est posé, mais rien n'avait pu l'afficher pour le regarder avant la livraison. On le regarde tel qu'il est
 * aujourd'hui, ses retouches comprises ; rien n'est recréé ni changé dans son dos. Ce qui ne va pas est dit à SINA, qui le règle avec lui.
 */
export async function runRegard(ctx: JobContext, a: DessinPayload, p: Project): Promise<SiteFait> {
  const t: Tache = { ctx, p, capMicro: a.capMicro }, dessine = siteDessine(p.id), site = loadCustomTheme(p.id), avant = journalDe(a.conversationId)?.site?.report;
  if (!dessine?.site || !site || !avant) throw new UserFacingError(L("Ton vrai site n'est pas encore construit : rien n'a été dépensé.", "Your real site is not built yet: nothing was spent."));
  const plans = [{ cle: "home", nom: "Accueil", idee: dessine.accueil.plan.idee, sections: dessine.accueil.plan.sections, dessins: dessine.accueil.dessins }, ...(dessine.pages?.liste ?? [])];
  const pages: PageARegarder[] = plans.flatMap((x) => {
    const parties = site.pages.find((y) => y.key === x.cle)?.sections.filter(estDessinee) ?? [], numeros = new Map(parties.map((s, i) => [s.uid, x.sections.findIndex((y) => y.nom === s.nom) + 1 || i + 1]));
    return parties.length ? [{ cle: x.cle, nom: x.nom, idee: x.idee, sections: x.sections, ids: [...new Set(numeros.values())].filter((n) => n <= x.sections.length), dessins: x.dessins, numero: (uid) => String(numeros.get(uid) ?? "") || null }] : [];
  });
  ctx.progress(0.1, L("Je regarde ton site sur téléphone, tablette et ordinateur", "Checking your site on phone, tablet and desktop"));
  const vu = await (async () => { try { return await (siteDessineDeps.controler ?? controlerPages)(renderCustomTheme(p, site), pages.map((x) => x.cle), { images: true }); } catch { return null; } })();
  if (!vu) throw new UserFacingError(L("Je n'arrive pas encore à afficher ton site pour le regarder. Rien n'a été dépensé : réessaie dans un moment.", "I still cannot display your site to look at it. Nothing was spent: try again in a while."));
  const aDire: string[] = [], regards = await regarderLesPages(t, pages, vu, { aDire, fait: (n) => ctx.progress(0.2 + 0.75 * (n / pages.length), L(`Je regarde chaque page (${n} sur ${pages.length})`, `Looking at each page (${n}/${pages.length})`)) });
  for (const c of pages) aDire.push(...mesuresDe(vu.defauts, c).map((x) => `${c.nom} : ${x.quoi}`), ...(regards.get(c.cle)?.defauts ?? []).map((d) => `${c.nom} : ${d.quoi} (${d.corriger})`));
  const { siteNonRegarde: _s, ...reste } = avant, report: SiteReport = { ...reste, aRevoir: [...new Set(aDire)].slice(0, 12).map((x) => x.slice(0, 260)), montage: { ...avant.montage, regardNonFait: undefined, regards: { pages: [...regards.keys()] } } }, blocage = deliveryBlocker(report);
  try { updateJourney(a.conversationId, (x) => { x.siteReviewPending = blocage ?? undefined; if (x.site) x.site = { ...x.site, report, at: Date.now() }; }); } catch { /* fil supprimé */ }
  notify(p.userId, p.id, L("Ton site est vérifié", "Your site is checked"), L("Je te dis ce que j'ai vu dans la conversation.", "I tell you what I saw in the conversation."), blocage ? "warning" : "success", "boutique");
  ctx.progress(1, L("Ton site est vérifié", "Your site is checked"));
  return { etape: "site", captures: [], pages: pages.map((c) => ({ nom: c.nom, parties: c.ids.length, note: regards.get(c.cle)?.note ?? null })), photos: { creees: 0, refaites: 0, dejaLa: 0, remplacees: 0 }, regards: [...regards].map(([cle, r]) => ({ page: pages.find((c) => c.cle === cle)!.nom, note: r.note, avis: r.avis, repris: false })), reste: [...report.aRevoir, ...report.aCompleter], pret: report.pret };
}

/**
 * CODER UNE PAGE DE CE SITE d'après ses dessins : ce que le modèle de code reçoit, et ce que le Studio range de sa réponse. Partagé par le
 * site entier et par une page ou une partie de plus (`ajout-tache.ts`).
 */
export function lesOutilsDuCode(t: Tache, o: { m: Matiere; photos: readonly PhotoDuSite[]; ouAller: readonly Destination[]; cles: readonly string[]; vivants: readonly string[]; retouches?: string | null; /** Un prix, un nom ou un numéro changé depuis le dessin : le nouveau, même recopié du dessin. */ jour: FaitsDuJour }) {
  const { ctx } = t, { m, photos, ouAller, cles, vivants } = o;
  const planche = async (cle: string) => { const l = photos.filter((x) => x.page === cle); return l.length ? [{ data: await plancheDePhotos(await Promise.all(l.map(async (x) => ({ cle: `P${x.n}`, data: await petit(assetData(getAsset(x.assetId)!), 640) })))), label: "photos" }] : []; };
  const dessinsDe = (c: Chantier) => c.dessins.map((d) => ({ data: assetData(getAsset(d.image)!), label: d.nom })), avecH1 = (c: Chantier) => !c.partie && !(c.piece && c.piece.apres === 0);
  const demande = (c: Chantier, ids: number[], images: string, feuille?: string | null) => demandeDeCode({ page: { cle: c.cle, nom: c.nom, idee: c.idee }, sections: c.sections, ids, photos, destinations: ouAller, vivants: m.vivants, produits: m.produits.map((x) => x.titre), infos: m.infos, piece: c.piece, feuille, titrePris: !avecH1(c), ...(c.partie ? { partie: true } : {}), images, retouches: o.retouches });
  const reglages = { task: "strategy" as const, arrierePlan: true, maxTokens: CODE_OUTPUT_TOKENS, routing: { difficulty: "complex" as const, prefer: codeModel() } };
  const legende = (c: Chantier) => { const o = c.dessins.filter((d) => d.appareil === "ordinateur").length, tel = c.dessins.length > o; return `${c.partie ? "1 = cette partie seule, sur ordinateur (ce dessin-ci est large de 1 536 pixels : ses mesures valent à peu près celles de l'écran)" : o > 1 ? `1 à ${o} = la page sur ordinateur, de haut en bas` : "1 = la page sur ordinateur"}${tel ? ` ; ${o + 1} = le premier écran sur téléphone (il donne l'allure et la taille des textes, tout le reste s'empile en une colonne)` : ""}${photos.some((x) => x.page === c.cle) ? ` ; la dernière = les photos de cette page, avec leurs numéros` : ""}.`; };
  const ranger = (c: Chantier, brut: readonly PartieCodee[], uids?: Record<number, string>) => rangerLaPage(brut.map((x) => ({ ...x, html: o.jour.html(x.html) })), { cle: c.cle, sections: c.sections, ids: c.ids, pages: cles, photos, h1: avecH1(c), enTete: !c.partie && (!c.piece || c.piece.apres > 0), vivants, uids });
  /** Le code d'une page autre que l'accueil, avec le style commun du site. */
  const ecrire = async (c: Chantier, feuille: string, haut: Buffer): Promise<PartieCodee[]> => (await ctx.step(`code:${c.cle}`, async () => demander(t, `dessin-code-${c.cle}`, DESSIN_COUTS.codePage.max, { ...reglages, maxTokens: jetonsDuCode(c.ids.length), system: educated(CODE_PAGE_SYSTEM, "codeur"), promptKey: "syna-dessin-code-page-1", usageKey: `${ctx.job.id}:code:${c.cle}`, prompt: demande(c, c.ids, `${legende(c)} L'avant-dernière ou la dernière image montre aussi le haut de l'accueil, pour l'allure.`, feuille), images: [...dessinsDe(c), ...await planche(c.cle), { data: haut, label: "accueil" }] }, CodePageSchema, { ensemble: true }))).parties;
  return { planche, dessinsDe, demande, legende, reglages, ranger, ecrire };
}

/**
 * LE CONTRÔLE : ce qui se mesure (sans IA), puis un regard de directeur de création sur chaque page, et UNE reprise de ce qui ne va pas.
 * `afficher` montre le site tel qu'il serait avec les parties d'aujourd'hui.
 */
export async function controlerEtReprendre(t: Tache, o: { chantiers: Chantier[]; codeur: ReturnType<typeof lesOutilsDuCode>; feuille: string; aDire: string[]; afficher: (pages: readonly string[], q: Parameters<typeof controlerPages>[2]) => ReturnType<typeof controlerPages> }) {
  const { ctx } = t, { chantiers, codeur, aDire } = o, controler = async (l: readonly string[], q: Parameters<typeof controlerPages>[2] = { images: true }) => { try { return await o.afficher(l, q); } catch { return null; } };
  // D'abord la couleur et l'espace de chaque partie : deux voisines de même couleur n'en gardent qu'un (sans IA ; dessinees.ts, `unSeulEspace`).
  const mesurerLAir = (airs: readonly AirMesure[] | undefined, l: readonly Chantier[]) => { for (const c of airs ? l : []) for (const x of c.rangees) { const a = airs!.filter((y) => y.page === c.cle && y.uid === x.section.uid), fond = a.length > 1 && a.every((y) => y.fond === a[0].fond) ? a[0].fond : null; x.section = avecSonAir(x.section, { fond, fin: a.every((y) => y.fin) }); } };
  mesurerLAir((await controler(chantiers.map((c) => c.cle), { ecrans: ["téléphone", "ordinateur"] }))?.airs, chantiers);
  const vu = await controler(chantiers.map((c) => c.cle)), numeroDe = (c: Chantier) => (uid: string) => { const x = c.rangees.find((y) => y.section.uid === uid); return x ? String(x.n) : null; };
  const mesures = (l: readonly DefautAffiche[], c: Chantier) => mesuresDe(l, { cle: c.cle, numero: numeroDe(c) }), montage = (vues: readonly PageAffichee[], c: Chantier) => montageDe(vues, { cle: c.cle, numero: numeroDe(c) });
  const regards = vu ? await regarderLesPages(t, chantiers.map((c) => ({ ...c, numero: numeroDe(c) })), vu, { aDire, fait: (n) => ctx.progress(0.72 + 0.1 * (n / chantiers.length), L(`Je regarde chaque page (${n} sur ${chantiers.length})`, `Looking at each page (${n}/${chantiers.length})`)) }) : new Map<string, Regard>();
  /** Tout ce qui ne va pas sur une page, partie par partie. */
  const aReprendre = (c: Chantier) => {
    const par = new Map<number, string[]>(), noter = (n: number, x: string) => { if (c.ids.includes(n)) par.set(n, [...(par.get(n) ?? []), x]); };
    for (const x of c.rangees) for (const d of x.defauts) noter(x.n, d);
    for (const n of c.absentes) noter(n, "cette partie n'a pas été écrite : écris-la en entier");
    if (vu) for (const x of mesures(vu.defauts, c)) noter(x.n, x.quoi);
    for (const d of regards.get(c.cle)?.defauts ?? []) noter(d.partie || c.ids[0], `${d.quoi} → ${d.corriger}${d.ecran === "les deux" ? "" : ` (${d.ecran === "telephone" ? "téléphone" : "ordinateur"})`}`);
    return par;
  };
  const reprises = new Set<string>(), aCorriger = chantiers.filter((c) => aReprendre(c).size);
  let corrigees = 0;
  await enMemeTemps(aCorriger, ENSEMBLE, async (_i, c) => {
    const defauts = aReprendre(c), ids = [...defauts.keys()].sort((x, y) => x - y);
    try {
      const r = await ctx.step(`corriger:${c.cle}`, async () => demander(t, `dessin-corriger-${c.cle}`, DESSIN_COUTS.corriger.max, { ...codeur.reglages, maxTokens: jetonsDuCode(ids.length), system: educated(CORRIGER_SYSTEM, "codeur"), promptKey: "syna-dessin-corriger-1", usageKey: `${ctx.job.id}:corriger:${c.cle}`,
        prompt: `${codeur.demande(c, ids, `${codeur.legende(c)}${vu ? " Les deux dernières = la page telle qu'elle s'affiche aujourd'hui, sur ordinateur puis sur téléphone." : ""}`, o.feuille)}\n\nCE QUI NE VA PAS :\n${ids.map((n) => `Partie ${n} : ${defauts.get(n)!.slice(0, 8).join(" ; ")}`).join("\n")}\n\nLE CODE ACTUEL DE CES PARTIES :\n${ids.map((n) => { const b = c.brut.find((x) => x.section === n); return b ? `Partie ${n}\nhtml : ${b.html}\ncss : ${b.css}` : `Partie ${n} : pas encore écrite`; }).join("\n\n")}`,
        images: [...codeur.dessinsDe(c), ...await codeur.planche(c.cle), ...(vu ? await montage(vu.vues, c) : [])] }, CodePageSchema, { ensemble: true }));
      const uids = Object.fromEntries(c.rangees.map((x) => [x.n, x.section.uid])), brut = [...c.brut.filter((x) => !r.parties.some((y) => y.section === x.section && ids.includes(y.section))), ...r.parties.filter((x) => ids.includes(x.section))], neuf = codeur.ranger(c, brut, uids);
      // Une partie reprise ne remplace l'ancienne que si elle n'a pas plus de défauts qu'elle : jamais une correction qui casse.
      const garder = new Map(c.rangees.map((x) => [x.n, x])), avant = { brut: c.brut, rangees: c.rangees, absentes: c.absentes };
      c.rangees = c.ids.flatMap((n) => { const x = neuf.rangees.find((y) => y.n === n), w = garder.get(n); return !x ? (w ? [w] : []) : !w || !ids.includes(n) || x.defauts.length <= w.defauts.length ? [x] : [w]; });
      c.brut = brut; c.absentes = c.ids.filter((n) => !c.rangees.some((x) => x.n === n));
      (c as Chantier & { avant?: typeof avant }).avant = avant; reprises.add(c.cle);
    } catch (e) { if (e instanceof CostCapReached) throw e; aDire.push(`la reprise de la page « ${c.nom} » n'a pas pu se faire`); }
    corrigees++; ctx.progress(0.83 + 0.08 * (corrigees / aCorriger.length), L(`Je corrige ce qui ne me plaît pas (${corrigees} sur ${aCorriger.length})`, `Fixing what falls short (${corrigees}/${aCorriger.length})`));
  });
  // Mesuré de nouveau : une page que la reprise a abîmée revient à sa version d'avant.
  if (reprises.size) mesurerLAir((await controler([...reprises], { ecrans: ["téléphone", "ordinateur"] }))?.airs, chantiers.filter((c) => reprises.has(c.cle)));
  const apres = reprises.size ? await controler([...reprises]) : null;
  if (vu && apres) for (const c of chantiers.filter((x) => reprises.has(x.cle))) { const av = vu.defauts.filter((d) => d.page === c.cle).length, ap = apres.defauts.filter((d) => d.page === c.cle).length, w = (c as Chantier & { avant?: Pick<Chantier, "brut" | "rangees" | "absentes"> }).avant; if (w && ap > av + 1 && !w.absentes.length) { Object.assign(c, w); reprises.delete(c.cle); } }
  return { vu, apres, regards, reprises };
}

export async function runSite(ctx: JobContext, a: DessinPayload, p: Project): Promise<SiteFait> {
  const t: Tache = { ctx, p, capMicro: a.capMicro }, j = journalDe(a.conversationId), valide = siteDessine(p.id), user = one<User>("SELECT * FROM users WHERE id=?", a.userId);
  if (!valide?.pages || !user) throw new UserFacingError(L("Il faut d'abord les dessins de toutes tes pages : rien n'a été dépensé.", "The drawings of all your pages come first: nothing was spent."));
  const tc: ToolContext = { user, projectId: p.id, conversationId: a.conversationId, runId: a.runId, attachment: () => null };
  // Ses dessins validés, avec les prix, les noms et les numéros d'aujourd'hui : il a pu en changer depuis.
  const dossier = dossierDuDessin(p, j, { consigne: a.consigne ?? valide.accueil.consigne, retouches: a.retouches }), jour = faitsDuJour(p, { dossier, mots: [a.consigne, a.retouches] });
  const dessine = { ...valide, accueil: { ...valide.accueil, plan: jour.plan(valide.accueil.plan) }, pages: { ...valide.pages, liste: valide.pages.liste.map((x) => jour.plan(x)) } };
  const m = matiereDuSite(p), siennes = sesPhotos(p.id, j), vedette = produitVedette(m, dessine.accueil.plan), fort = sinaModels().strong, { dessinees, pretes } = pagesDuSite(m.metier), id = identiteDe(p, menuDessine(dessinees, m.metier.boutique), demandeDuMenu(dessinees, m.metier.boutique));
  const plans = [{ cle: "home", nom: "Accueil", idee: dessine.accueil.plan.idee, sections: dessine.accueil.plan.sections, facon: null as string | null, google: dessine.accueil.plan.google ?? null, dessins: dessine.accueil.dessins, enPlus: null as PageDessinee["enPlus"] | null }, ...dessine.pages.liste.map((x) => ({ cle: x.cle, nom: x.nom, idee: x.idee, sections: x.sections, facon: x.facon ?? null, google: x.google ?? null, dessins: x.dessins, enPlus: x.enPlus ?? null }))];
  const chantiers: Chantier[] = plans.map((x) => { const page = dessinees.find((y) => y.cle === x.cle), piece = page ? pieceDe(page, x.facon) : null; return { cle: x.cle, nom: x.nom, idee: x.idee, sections: x.sections, ids: x.sections.flatMap((s, i) => (s.retiree ? [] : [i + 1])), dessins: x.dessins, google: x.google, piece: piece ? { id: piece.id, construction: piece.construction, apres: page!.piece!.apres } : null, brut: [], rangees: [], absentes: [] }; });

  // 1) LES PHOTOS (« sina doit forcément faire toutes les images du site en dehors de celle du produit »).
  const essais = await imagesDEssai(t, produitsDuDessin(p, a.conversationId)), aDire: string[] = [];
  const { photos, compte, aCreer, dejaLa } = await photosDesPages(t, chantiers, { m, siennes, essais, marque: id.marque, couleurs: id.couleurs, aDire });
  // Studio d'essai : l'image gardée d'un produit tient aussi sa place sur sa carte et sur sa fiche, jamais parmi ses photos.
  const essaisPoses = Object.fromEntries(essais.filter((e) => e.gardee && e.id).flatMap((e) => { const x = m.produits.find((y) => plat(y.titre) === plat(e.titre)); return x && !x.photos.length ? [[x.handle, e.id!]] : []; }));

  // 2) LE CODE : l'accueil d'abord (il écrit aussi le style commun), puis toutes les autres pages en même temps.
  const familles = m.familles, toutes = [...plans.slice(1).map((x) => ({ cle: x.cle, nom: x.nom })), ...pretes.filter((x) => x.cle === "legal").map((x) => ({ cle: x.cle, nom: x.nom }))], ouAller = destinations(toutes, m.metier.boutique ? m.produits.map((x) => ({ handle: x.handle, title: x.titre })) : [], familles), cles = ["home", ...plans.slice(1).map((x) => x.cle), ...pretes.map((x) => x.cle)];
  const vivants = [...m.valeurs, ...m.produits.flatMap((x) => [x.titre, x.prix ?? ""]).filter(Boolean)], codeur = lesOutilsDuCode(t, { m, photos, ouAller, cles, vivants, retouches: a.retouches, jour });
  ctx.progress(0.38, L("J'écris le code de ton accueil", "Coding your home page"));
  const maison = chantiers[0];
  const code0 = await ctx.step("code:home", async () => demander(t, "dessin-code-accueil", DESSIN_COUTS.code.max, { ...codeur.reglages, system: educated(CODE_ACCUEIL_SYSTEM, "codeur"), promptKey: "syna-dessin-code-accueil-1", usageKey: `${ctx.job.id}:code:home`, prompt: codeur.demande(maison, maison.ids, codeur.legende(maison)), images: [...codeur.dessinsDe(maison), ...await codeur.planche("home")] }, CodeAccueilSchema));
  maison.brut = code0.parties;
  const autres = chantiers.slice(1), haut = assetData(getAsset(dessinDe(dessine.accueil.dessins, "1-haut")!.image)!);
  let ecrites = 0;
  const vous = vouvoie(dessine.accueil.plan.sections.flatMap((x) => x.textes), !m.metier.boutique);
  // Ce que ses visiteurs verront dans chaque pièce, ses vraies données posées : seul ce qui y reste écrit est à dire avec sa voix.
  const faits = siteFacts(p, monterLeSite({ pages: [], pretes: [], coque: coqueDuPlan(dessine.accueil.plan, m.coque), tenue: TenueSchema.parse({}), feuille: "", dessins: {}, tache: ctx.job.id, boutique: m.metier.boutique, produits: [] })), montrer: Montrer = (html, page) => asShown(/data-dz-nom/.test(html) ? remplirAchat(html, { nom: vedette?.titre }) : html, faits, page);
  const mots = ctx.step("mots", async () => {
    const vide = monterLeSite({ pages: chantiers.map((c): PageMontee => ({ cle: c.cle, nom: c.nom, idee: c.idee, parties: [], piece: c.piece })), pretes, coque: coqueDuPlan(dessine.accueil.plan, m.coque), tenue: TenueSchema.parse({}), feuille: code0.feuille, dessins: {}, tache: ctx.job.id, boutique: m.metier.boutique, vous, produits: menuProducts(p.id) });
    const l = motsDuSite(vide, id.marque, montrer, vedette?.titre);
    if (!l.length) return [];
    try { return (await demander(t, "dessin-mots", DESSIN_COUTS.mots.max, { task: "strategy", system: MOTS_SYSTEM, promptKey: "syna-dessin-mots-1", maxTokens: 14_000, usageKey: `${ctx.job.id}:mots`, routing: { difficulty: "standard", prefer: siteCopyModel() }, prompt: demandeDesMots({ dossier, accueil: voixDuPlan(dessine.accueil.plan.sections), mots: l, ouvertures: chantiers.flatMap((c) => (c.piece?.apres && c.ids.length ? [{ page: c.cle, textes: c.sections[c.ids[0] - 1].textes }] : [])) }) }, MotsSchema, { ensemble: true })).mots; }
    catch (e) { if (e instanceof CostCapReached) throw e; aDire.push("les petits textes d'usage (panier, formulaires) sont restés ceux du Studio"); return []; }
  });
  await enMemeTemps(autres, ENSEMBLE, async (_i, c) => {
    c.brut = await codeur.ecrire(c, code0.feuille, haut);
    ecrites++; ctx.progress(0.45 + 0.2 * (ecrites / Math.max(1, autres.length)), L(`J'écris le code de tes pages (${ecrites} sur ${autres.length})`, `Coding your pages (${ecrites}/${autres.length})`));
  });
  for (const c of chantiers) Object.assign(c, codeur.ranger(c, c.brut));

  // 3) LE SITE MONTÉ, avec ses pièces, ses mots et ses vraies données.
  const motsRendus = (await mots).map((x) => ({ ...x, texte: jour.texte(x.texte) })), coque = coqueDuPlan(dessine.accueil.plan, m.coque), allure = dessine.accueil.plan.allure, tenue = TenueSchema.parse(allure ? { titres: allure.titres, bouton: allure.bouton, cadre: allure.cadre } : {});
  const phrase = motsRendus.find((x) => x.id === phraseDuBloc("product"))?.texte.trim() || null;
  const metier = (() => { try { return ordreContext(tc, siteKind(tc), familles.length).metier; } catch { return null; } })();
  const dessinsRanges = Object.fromEntries(plans.map((x) => [x.cle, { idee: x.idee, dessins: x.dessins.map((d) => d.image) }])), fiches: PageMontee[] = [];
  const monter = (): CustomTheme => {
    const pages = chantiers.map((c): PageMontee => ({ cle: c.cle, nom: c.nom, idee: c.idee, google: c.google, parties: c.rangees.map((x) => x.section), piece: c.piece, enPlus: plans.find((x) => x.cle === c.cle)?.enPlus, ...(c.cle === "product" && vedette ? { produit: vedette.handle, phrase } : {}) }));
    const k = pages.findIndex((x) => x.cle === "product"), avecFiches = k >= 0 && fiches.length ? [...pages.slice(0, k), ...fiches, ...pages.slice(k + 1)] : pages;
    const habiller = (t: CustomTheme) => avecSesMots(avecSesPhotos(t, siennes.filter((x) => !dejaLa.has(x.id)).map((x) => ({ cle: x.cle, src: assetUrl({ id: x.id }) }))), id.marque, motsRendus, montrer);
    const site = habiller(monterLeSite({ pages: avecFiches, pretes, coque, tenue, feuille: code0.feuille, dessins: dessinsRanges, tache: ctx.job.id, imagesDEssai: essaisPoses, boutique: m.metier.boutique, vous, produits: menuProducts(p.id), metier, concept: dessine.accueil.plan.idee }));
    // Une page que son métier demande et qui n'a pas été dessinée (un produit ajouté depuis, par exemple) se fait avec les pièces du Studio.
    const manque = missingPages(site, siteKind(tc)).flatMap((r) => { const x = pageDeSecours(r.keys, p, { biens: m.metier.biens > 0, carte: m.metier.plats > 0 }); return x ? [{ cle: x.key, nom: x.label, pieces: x.sections }] : []; });
    return manque.length ? habiller(monterLeSite({ pages: avecFiches, pretes: [...pretes, ...manque], coque, tenue, feuille: code0.feuille, dessins: dessinsRanges, tache: ctx.job.id, imagesDEssai: essaisPoses, boutique: m.metier.boutique, vous, produits: menuProducts(p.id), metier, concept: dessine.accueil.plan.idee })) : site;
  };

  // 4) LE CONTRÔLE : ce qui se mesure (sans IA), puis un regard de directeur de création sur chaque page, et UNE reprise.
  ctx.progress(0.7, L("Je regarde ton site sur téléphone, tablette et ordinateur", "Checking your site on phone, tablet and desktop"));
  const { vu, apres, regards, reprises } = await controlerEtReprendre(t, { chantiers, codeur, feuille: code0.feuille, aDire, afficher: (l, o) => (siteDessineDeps.controler ?? controlerPages)(renderCustomTheme(p, monter()), l, o) });
  for (const c of chantiers) if (c.absentes.length) aDire.push(`il manque ${c.absentes.length} partie(s) sur la page « ${c.nom} » : ${c.absentes.map((n) => c.sections[n - 1].nom).join(", ")}`);

  // 5) UNE FICHE PAR PRODUIT, dans la mise en page validée pour le produit vedette.
  const fiche = chantiers.find((c) => c.cle === "product");
  if (fiche && vedette && m.produits.length > 1) { ctx.progress(0.92, L("J'écris la fiche de tes autres produits", "Writing your other product pages")); fiches.push(...await fichesDesAutres(t, { fiche, vedette, phrase, m, dossier, photos, aDire, creer: (x, produit) => photoRelue(t, x, { marque: id.marque, couleurs: id.couleurs, autres: aCreer.map((y) => court(y.s.photo!)).slice(0, 10), produit }) })); }

  // 6) LE SITE EST RANGÉ : il devient celui du client, à regarder ensemble. La version d'avant, s'il y en avait une, se retrouve dans l'historique.
  ctx.progress(0.97, L("Dernières vérifications", "Final checks"));
  const final = monter(), bloquants = checkCustomTheme(final, siteKind(tc)).filter((x) => x.level === "bloquant").map((x) => x.text);
  aDire.push(...bloquants);
  await ctx.step("pose", async () => { saveCustomTheme(p.id, final); return true; });
  const image = await ctx.step("ressemblance", async () => { try { return await (siteDessineDeps.image ?? controleParImage)(p.id, siteKind(tc), { families: familles.length }); } catch (e) { return { statut: "non-fait" as const, avant: null, note: null, seuil: 0, compares: 0, nonCompares: 0, changements: [], raison: causePourLeClient(e).slice(0, 160) }; } });
  if (image.statut === "trop-proche") aDire.push(L("Son accueil ressemble beaucoup à un autre site du Studio : dis-le-lui et propose-lui une autre ouverture, dessinée d'abord", "The home page looks a lot like another site from the Studio: say it and offer another opening"));
  const reste = await (async () => { try { return [...new Set(customThemeExport(p.id).problems.filter((x) => x.level === "bloquant").map((x) => x.text))]; } catch (e) { return [(e as Error).message.slice(0, 200)]; } })(), sansPhoto = produitsSansPhoto(p.id, p.business), ts = loadCustomTheme(p.id)!;
  const report: SiteReport = {
    ...(vu ? {} : { siteNonRegarde: L("je n'ai pas pu regarder ton site en image : à dire au client en premier, et à lui proposer de le regarder ensemble sur son téléphone", "I could not look at the site as an image: tell the client first") }),
    controleImage: ligneControle(image), pages: ts.pages.map((pg) => `${pg.label} (${pg.sections.length})`), concept: dessine.accueil.plan.idee.slice(0, 400), signe: null, aRevoir: [...new Set(aDire)].slice(0, 10).map((x) => x.slice(0, 260)),
    montage: { sections: allSections(ts).length, relecture: { pages: regards.size, reprises: reprises.size }, regards: { pages: [...regards.keys()] }, photosMade: compte.creees, photosReprises: compte.refaites, photosClient: compte.dejaLa, photosReal: compte.remplacees },
    pret: !reste.length, aCompleter: reste.slice(0, 30).map((x) => x.slice(0, 200)), photosPagesLimitees: null,
    ...(sansPhoto.length ? { photosProduitsAImporter: lignePhotosAImporter(sansPhoto) } : {}),
    ...((): { photoDuClientADemander?: string } => { const l = lignephotoDuClient({ imagesDuClient: clientImages(p.id).length, posees: [] }); return l ? { photoDuClientADemander: l } : {}; })(),
  };
  const blocage = deliveryBlocker(report);
  try { updateJourney(a.conversationId, (x) => { if (x.siteFirst && !x.delivery) x.siteReviewPending = blocage ?? undefined; x.site = { report, at: Date.now(), comparaison: false, jobId: ctx.job.id, dessine: true }; if (!horsDuChemin(x) || x.steps[6]) setStep(x, 6, "review", L("site créé d'après ses dessins, à regarder avec le client", "site built from the drawings")); }); } catch { /* fil supprimé */ }
  await ctx.step("garde", async () => { const s = siteDessine(p.id); if (s) garderSiteDessine(p.id, { ...s, site: { tache: ctx.job.id, at: Date.now(), feuille: code0.feuille } }); return true; });
  notify(p.userId, p.id, L("Ton site est créé", "Your site is created"), L(`Je te le montre dans la conversation et dans ${ongletDuSite(p.business === "services")}.`, `I show it to you in the conversation and in ${ongletDuSite(p.business === "services")}.`), blocage ? "warning" : "success", "boutique");
  ctx.progress(1, L("Ton site est prêt à regarder", "Your site is ready to look at"));
  // Ce que SINA garde sous les yeux pour en parler : son accueil et sa page qui vend, tels que ses visiteurs les verront.
  const captures = await ctx.step("captures", async () => {
    const out: SiteFait["captures"] = [];
    for (const c of chantiers.slice(0, 2)) for (const e of ["ordinateur", "téléphone"] as const) { const v = (reprises.has(c.cle) && apres ? apres : vu)?.vues.find((x) => x.page === c.cle && x.ecran === e); if (v) out.push({ page: c.nom, appareil: e, assetId: (await saveAsset({ projectId: p.id, userId: p.userId, data: await pageEnColonnes(v, () => null), name: `capture-${c.cle}-${slugMarque(e)}.jpg`, mime: "image/jpeg", role: "dessin-capture", origin: "generated", meta: { dessin: { jobId: ctx.job.id, page: c.cle, appareil: e } } })).id }); }
    return out;
  });
  return { etape: "site", captures, pages: chantiers.map((c) => ({ nom: c.nom, parties: c.rangees.length, note: regards.get(c.cle)?.note ?? null })), photos: compte, regards: [...regards].map(([cle, r]) => ({ page: chantiers.find((c) => c.cle === cle)!.nom, note: r.note, avis: r.avis, repris: reprises.has(cle) })), reste: report.aCompleter, ...(jour.dits().length ? { depuisLeDessin: jour.dits() } : {}), pret: report.pret };
}
