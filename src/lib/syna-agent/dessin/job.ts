/**
 * LE SITE DESSINÉ, EN TROIS TEMPS (tâche de fond « syna.dessin »). Ses mots : « Il faut commencer par juste demander à sina qu'elle nous
 * fasse les images maquette de l'accueil » (29 novembre 2026), « créer des images du thème et toutes les pages et une fois validé, les
 * coder », « tous les nouveaux thèmes des clients seront montés grâce aux images et au codage » (23 décembre 2026).
 *  1) `dessins` : l'accueil. Le plan de toute la page, le juge des faits, trois dessins pour l'ordinateur et le premier écran du
 *     téléphone, chacun relu. Le client les regarde (ce fichier) ;
 *  2) `pages` : toutes les autres pages, dans l'allure de l'accueil validé. Le client les regarde (site.ts) ;
 *  3) `site` : les photos, le code de chaque page, les contrôles, et le vrai site posé dans son onglet Boutique (site.ts).
 * À tout moment des deux premiers temps, un changement demandé avec ses mots ne refait que les dessins concernés (`change`). Une fois son
 * site construit, une page ou une partie de plus suit le même chemin, seule : son dessin (`ajout`), sa réponse, puis `site` avec
 * `ajoutSeul` (ajout-tache.ts). Chaque étape a son point de reprise : rien de fait n'est repayé.
 */
import { L } from "../../i18n-server";
import type { JobContext } from "../../jobs";
import { loadProject, remember, type Project } from "../../projects";
import { listProducts } from "../../products/catalog";
import { assetData, getAsset } from "../../library";
import { JUGE_ROUTING } from "../../orchestrator/policy";
import { recopieEnClair, strategieChoisie } from "../angles-v2/communication";
import { siteCopyModel } from "../custom-theme/brand";
import { loadCustomTheme } from "../custom-theme/theme";
import { educated } from "../custom-theme/knowledge";
import { journeyOf } from "../journey";
import { phraseDuLogoFini } from "../planche-de-marque";
import { DESSIN_COUTS } from "./couts";
import { faitsDuJour } from "./faits-du-jour";
import { dossierDuDessin, identiteDe, plat, produitsDuDessin } from "./dossier";
import { garderSiteDessine, pagesARetrouver, siteDessine, type DessinFait } from "./etat";
import { dejaVus, matiereDuSite, sesPhotos, sesPhotosDites, sesPhotosEnPetit } from "./matiere";
import { appliquerJugement, consignesDessins, coqueDuPlan, coquesDites, coquesPossibles, demandeDeRelecture, JUGE_SYSTEM, JugementSchema, nettoyerPlan, PLAN_SYSTEM, PlanSchema, produitsDessinesALEssai, recopiesDuPlan, recopiesPourLeJuge, type PlanPage } from "./methode";
import { demander, dessinRelu, logoDuProjet, logoSurFondSombre, type ReferenceDeDessin, type Tache } from "./outils-de-tache";
import type { AjoutDemande } from "./ajout";
import { demandeDuMenu, menuDessine, pagesDuSite, type PageVoulue } from "./pages";

export * from "./couts";
export * from "./dossier";
export { logoClair, logoSurFondSombre } from "./outils-de-tache";

export const SINA_DESSIN_JOB = "syna.dessin";
export type DessinPhase = "dessins" | "pages" | "site" | /** Une page ou une partie de plus, dessinée. */ "ajout" | /** Le vrai site est posé ; il reste à le regarder. */ "regard";
export type DessinPayload = {
  projectId: string; userId: string; conversationId: string; runId: string; capMicro: number; consigne?: string | null;
  /** Numéro de la relance d'une création coupée (le Studio renvoie alors, une fois, l'appel coupé). */ relance?: number;
  phase?: DessinPhase;
  /** Il a vu les dessins de ce temps et veut changer quelque chose : seuls les dessins concernés sont refaits. */ change?: boolean;
  /** Phase « ajout » : ce qu'il veut ajouter à son site. */ ajout?: AjoutDemande;
  /** Phase « site » : son site est déjà construit, seule la page ou la partie dessinée s'y ajoute. */ ajoutSeul?: boolean;
  /** Phase « site » : son site est déjà construit, seules s'écrivent les fiches de ces produits (leurs repères), dans la mise en page validée. */ fiches?: string[];
  /** Phase « pages » : les pages qu'il a demandées en plus de celles de son métier. */ enPlus?: PageVoulue[];
  /** Ses mots : ce qu'il veut changer (`change`), ou ce qu'il a ajouté en validant ses dessins (phase « site »). */ retouches?: string | null;
  /** La borne du Studio : 0 depuis le 30 novembre 2026 (les dessins refaits sont comptés au client) ; une tâche plus ancienne garde la sienne. */ studioCapMicro?: number;
};

export async function runDessinJob(ctx: JobContext) {
  const a = ctx.payload as DessinPayload, p = loadProject(a.projectId);
  const { runChangement, runPages, runRegard, runSite } = await import("./site");
  if (a.fiches?.length) { const { runFiches } = await import("./ajout-tache"); return runFiches(ctx, a, p); }
  if (!a.change && (a.phase === "ajout" || a.ajoutSeul)) { const { runAjout, runAjoutSite } = await import("./ajout-tache"); return a.ajoutSeul ? runAjoutSite(ctx, a, p) : runAjout(ctx, a, p); }
  return a.phase === "regard" ? runRegard(ctx, a, p) : a.change ? runChangement(ctx, a, p) : a.phase === "pages" ? runPages(ctx, a, p) : a.phase === "site" ? runSite(ctx, a, p) : runAccueil(ctx, a, p);
}

/** LE PREMIER TEMPS : son accueil réfléchi, relu, dessiné. Rien n'est codé, aucune photo du site n'est créée. */
async function runAccueil(ctx: JobContext, a: DessinPayload, p: Project) {
  const t: Tache = { ctx, p, capMicro: a.capMicro }, j = (() => { try { return journeyOf(a.conversationId); } catch { return null; } })();
  const logo = logoDuProjet(p), m = matiereDuSite(p), siennes = sesPhotos(p.id, j), dossier = dossierDuDessin(p, j, { consigne: a.consigne });
  const { dessinees } = pagesDuSite(m.metier), id = identiteDe(p, menuDessine(dessinees, m.metier.boutique), demandeDuMenu(dessinees, m.metier.boutique));
  // La stratégie choisie (méthode retenue) : elle guide les textes, jamais recopiée (hors accroche et signature).
  const strategie = strategieChoisie(j);

  // 1) Le plan de toute la page (le dessinateur choisit seul les 8 à 10 sections, l'en-tête, le pied et l'allure du site).
  ctx.progress(0.03, L("Je réfléchis à ton accueil, section par section", "Planning your home page"));
  const plan0 = await ctx.step("plan", async () => demander(t, "dessin-plan", DESSIN_COUTS.plan.max, {
    task: "strategy", system: educated(PLAN_SYSTEM, "dessinateur"), promptKey: "syna-dessin-plan-1", maxTokens: 14_000, usageKey: `${ctx.job.id}:plan`,
    prompt: [dossier, coquesDites(coquesPossibles(m.coque)), sesPhotosDites(siennes), dejaVus(p.id)].filter(Boolean).join("\n\n"),
    images: await sesPhotosEnPetit(siennes), routing: { difficulty: "complex", prefer: siteCopyModel() },
  }, PlanSchema)) as PlanPage;
  // 2) Le juge des faits, avant le moindre dessin payé.
  ctx.progress(0.12, L("Je relis chaque texte contre ton dossier", "Checking every fact"));
  const jugement = await ctx.step("juge", () => demander(t, "dessin-juge", DESSIN_COUTS.juge.max, {
    task: "quality_control", system: educated(JUGE_SYSTEM, "jugeDessin"), promptKey: "syna-dessin-juge-1", maxTokens: 14_000, usageKey: `${ctx.job.id}:juge`, routing: JUGE_ROUTING,
    prompt: `DOSSIER DU PROJET :\n${dossier}\n\nPLAN À RELIRE :\n${plan0.sections.map((s, i) => `${i + 1}. « ${s.nom} » : ${s.textes.map((x) => `« ${x} »`).join(" ")}`).join("\n")}${recopiesPourLeJuge(recopiesDuPlan(plan0, strategie))}`,
  }, JugementSchema));
  const juge = appliquerJugement(plan0, jugement), net = nettoyerPlan(faitsDuJour(p, { dossier, mots: [a.consigne] }).plan(juge.plan)), choix = coqueDuPlan(net.plan, m.coque);
  const plan: PlanPage = { ...net.plan, entete: choix.entete.cle, pied: choix.pied.cle };
  // La stratégie jamais recopiée : ce que le juge n'a pas réécrit est signalé dans le compte rendu, jamais laissé en silence.
  const recopies = recopiesDuPlan(plan, strategie).map((x) => `section ${x.section} : ${x.recopies.map(recopieEnClair).join(" ; ")}`);

  // 3) Les dessins : trois pour l'ordinateur, le premier écran du téléphone, chacun relu avant d'être montré.
  const avecPhoto = photosDesProduits(p), produits = produitsDuDessin(p, a.conversationId);
  // Le studio privé d'essai seulement, avec son réglage explicite : un produit sans photo y est dessiné d'après sa fiche.
  const essai = produitsDessinesALEssai();
  // Les lignes écrites sous le nom dans le logo (sa phrase choisie, méthode des graphistes), dites au dessinateur.
  const ligneDuLogo = (() => { try { return phraseDuLogoFini(j?.graphistes, logo.id); } catch { return undefined; } })();
  const consignes = consignesDessins(plan, id, { produits, essai, vivants: m.vivants, ...(ligneDuLogo ? { ligneDuLogo } : {}) });
  // Le logo du pied de page : déjà clair, posé sur le fond sombre de la marque (fait par le code, sans IA).
  const logoDuPied = await logoSurFondSombre(logo.data, p.brand?.palette?.light ?? "#FFF6E0", p.brand?.palette?.dark ?? "#111111");
  const dessins: (DessinFait & { refait: boolean })[] = [];
  for (const [i, c] of consignes.entries()) {
    ctx.progress(0.18 + 0.8 * (i / consignes.length), L(`Je dessine ton accueil : ${c.appareil === "ordinateur" ? "ordinateur" : `téléphone, écran ${c.ecran?.n ?? 1}`} (${i + 1} sur ${consignes.length})`, `Drawing (${i + 1}/${consignes.length})`));
    const refs: ReferenceDeDessin[] = c.refs.map((r) => ({ role: r.role, data: r.cle === "logo" ? logo.data : r.cle === "logo-clair" ? logoDuPied : assetData(getAsset(dessins.find((d) => d.nom === r.cle)!.image)!) }));
    // Les vraies photos des produits, pour que les produits dessinés soient les vrais (essai réel du 19 novembre 2026 : les sacs dessinés
    // étaient inventés). Un écran du téléphone ne reçoit que celles des produits que ses sections nomment.
    const nommes = c.appareil === "telephone" ? avecPhoto.filter((x) => c.sections.some((n) => { const s = plan.sections[n - 1]; return s.produit === x.titre || s.textes.some((y) => plat(y).includes(plat(x.titre))); })) : avecPhoto;
    dessins.push(await dessinRelu(t, {
      nom: c.nom, prompt: avecSesProduits(c.prompt, refs.length, nommes), refs: [...refs, ...nommes.map((x) => ({ role: "scene" as const, data: assetData(getAsset(x.photo)!) }))], aspect: c.aspect, appareil: c.appareil, sections: c.sections, fichier: `dessin-accueil-${c.nom}`, logo: logo.data,
      relecture: demandeDeRelecture(plan, c, { produits, essai, vivants: m.vivants }), reprise: c.deja.length ? { deja: c.deja.map((n) => `${n} « ${plan.sections[n - 1].nom} »`).join(", "), premiere: c.sections[0] } : {},
    }));
  }

  // Fin du premier temps : les dessins sont montrés au client ; rien d'autre ne part sans sa réponse.
  const relecture = dessins.map((d) => ({ nom: d.nom, refait: d.refait, defauts: d.defauts }));
  const res = { etape: "dessins" as const, plan: { idee: plan.idee, sections: plan.sections.map((s) => s.nom) }, juge: { corrections: juge.appliquees, ignorees: juge.ignorees, avis: jugement.avis, prixACompleter: net.prix.length, ...(recopies.length ? { recopies } : {}) }, dessins: dessins.map((d) => d.image), relecture };
  await ctx.step("garde", async () => {
    const voulues = pagesARetrouver(siteDessine(p.id), loadCustomTheme(p.id)?.pages.map((x) => x.key) ?? []);
    garderSiteDessine(p.id, { version: 1, accueil: { plan, dessins: dessins.map(({ refait: _r, ...d }) => d), tache: ctx.job.id, at: Date.now(), consigne: a.consigne ?? null }, pages: null, site: null, retouches: [], ...(voulues.length ? { voulues } : {}) });
    return true;
  });
  remember(p.id, { kind: "artifact", key: `syna.dessin.${ctx.job.id}`, value: JSON.stringify(res), source: "local", origin: "system" as never });
  ctx.progress(1, L("Les dessins de ton accueil sont prêts", "Your home page drawings are ready"));
  return res;
}

/** Les vraies photos de ses produits, jointes aux dessins (quatre au plus). */
export const photosDesProduits = (p: Project): { titre: string; photo: string }[] => (p.business === "services" ? [] : listProducts(p.id).flatMap((x) => { const ph = x.data.images.find((im) => im.assetId)?.assetId; return ph ? [{ titre: x.data.title, photo: ph }] : []; }).slice(0, 4));
/** La consigne d'un dessin, avec les vraies photos des produits jointes à la suite des autres images. */
export const avecSesProduits = (prompt: string, avant: number, l: readonly { titre: string }[]): string => (l.length ? `${prompt}\nLES PRODUITS : les images ${avant + 1} à ${avant + l.length} sont les VRAIES photos des produits (${l.map((x) => `« ${x.titre} »`).join(", ")}, dans cet ordre). Chaque produit dessiné est EXACTEMENT l'un d'eux : même forme, même couleur, mêmes détails ; jamais un produit inventé.` : prompt);
