/**
 * Étape « La marque » du parcours SINA : les identités de marque (proposer, refaire des images, choisir, mélanger) et la
 * fin de la marque.
 *
 * La création passe par la CHAÎNE de `brand-chain.ts` (tâche de fond : étude du marché, idées, noms par équipes,
 * planches, directeur de création) et propose 2, 3 ou 4 identités selon le forfait. C'est la seule façon de faire :
 * l'ancienne création en un seul appel a été retirée le 16 novembre 2026. Le choix est gratuit et enregistre la marque
 * du projet (nom, slogan, promesse, palette, polices, ton).
 */
import { z } from "zod";
import { json as parseJson, one, run } from "../../db";
import { enqueue, getJob, pendingJob, retryJob } from "../../jobs";
import { L } from "../../i18n-server";
import { loadProject, remember, saveBrand } from "../../projects";
import { localBrand } from "../../engine/local";
import type { Brand } from "../../project-types";
import type { AgentTool, ToolContext } from "../types";
import { acquis, journeyOf, planchesCachees, planchesIncompletes, setStep, updateJourney, type Journey } from "../journey";
import { fontFamily, type Identity } from "../identities";
import { devisDeLaRecherche, devisDesFinalisations } from "../logo-graphistes";
import { lancerLesPlanches, LOGO_GRAPHISTES_JOB } from "../logo-graphistes-tache";
import { devisDesPlanchesDeMarque } from "../planche-de-marque-tache";
import { casesDemandees, devisDeLaPlancheEnVrai, devisDesImagesEnVrai, devisDesProduitsEnVrai, enVraiOuArretee, produitsImagines } from "../planche-en-vrai-tache";
import { libelleDeLElement } from "../planche-en-vrai-libelles";
import { photosDuProduitIds } from "../brand-images";
import { phraseDuMelangeRefuse, plancheEnVraiActive, type NomElement } from "../planche-en-vrai";
import { SINA_BRAND_JOB, boardImagesQuote, chainQuote, devisDesNomsVerifies, finishQuote, namesPreviewQuote, routeCountOfProject, type ChainQuote } from "../brand-chain";
import { borneDuStudio, probableDuStudio } from "../../ai/borne-du-studio";
import { CREATED_SLOTS, FINISH_SLOTS, finishSlotsForSite, PROPOSAL_SLOTS, type ImageSlot } from "../brand-images";
import { finishSlots } from "../brand-finish";
import { chosenRoute } from "../logos";
import { ROUTE_KEYS, routeKeys, type Route } from "../brand-routes";
import type { PaletteDuLogo } from "../couleurs-du-logo";
import { acquisMicro, RELANCE_JOURS, RefusInterne } from "../custom-theme/site-job";
import { jobSpentMicro } from "../budget";
import type { CostEstimate, ToolResult } from "../types";
import { project } from "./common";
import { dansLOrdre } from "../brand-routes";
import { relierLActivite } from "../relier-activite";
import { DIRE_LE_VIEUX_LOGO, logoAuVieuxNom, logoDeLaPlanche, nomPourLaPlanche, plancheAuVieuxLogo } from "../planche-qui-suit";
import { devisDePlanchesNeuves, etudeFaite, lotDeCote, mettreDeCote, remettre } from "../planches-de-cote";

const KEYS = ROUTE_KEYS;
type Key = (typeof KEYS)[number];

/** L'atelier de la proposition précédente (étude, idées, réserve de noms) peut-il resservir sans être repayé ? */
function workshopReady(j: Journey): boolean {
  const id = j.identities?.chainJobId;
  if (!id) return false;
  try { return !!parseJson<Record<string, unknown>>(getJob(id)?.checkpoint ?? "{}", {})["brand:strategy"]; } catch { return false; }
}

/**
 * L'atelier d'une proposition de moins d'un mois : l'étude du marché, les idées et les noms ne changent pas en quelques
 * jours ; une nouvelle proposition sans les mots du client les reprend sans les repayer (audit de la marque du
 * 22 novembre 2026, partie 3 : environ 1,60 € par nouvelle proposition).
 */
export const ATELIER_MAX_MS = 30 * 24 * 3600 * 1000;
export function atelierDuMois(j: Journey): boolean {
  const id = j.identities?.chainJobId, job = id ? getJob(id) : undefined;
  return !!job && Date.now() - job.created_at < ATELIER_MAX_MS && workshopReady(j);
}

/**
 * REPRENDRE UNE CRÉATION DE MARQUE COUPÉE, SANS REPAYER (21 novembre 2026). Reprise d'Aplomb arrêtée en route : 2,04 €
 * payés pour 13 images, rien de gardé, parce qu'une nouvelle création repartait de zéro. Comme pour le site et l'accueil
 * dessiné : la MÊME tâche repart (mêmes étapes, mêmes clés d'appel), donc tout ce qui est déjà fait et payé (l'étude, les
 * idées, les noms, les images) est repris tel quel ; seul l'appel coupé en plein milieu est renvoyé, une fois, avec
 * l'accord du client sur la carte. Une création arrêtée (en échec ou arrêtée par « Arrêter ») se relance pendant sept
 * jours, si au moins une étape est faite ; la carte montre le prix de ce qui reste.
 */
export function marqueCoupee(projectId: string): { id: string; payload: Record<string, any>; etapes: string[] } | null {
  const j = one<{ id: string; status: string; payload: string; finished_at: number | null; checkpoint: string | null }>("SELECT id, status, payload, finished_at, checkpoint FROM jobs WHERE project_id = ? AND type = ? ORDER BY created_at DESC, rowid DESC LIMIT 1", projectId, SINA_BRAND_JOB);
  if (!j || !["failed", "cancelled"].includes(j.status) || !j.finished_at || Date.now() - j.finished_at > RELANCE_JOURS * 86_400_000) return null;
  const etapes = (() => { try { return Object.keys(JSON.parse(j.checkpoint ?? "{}") ?? {}).filter((k) => k.startsWith("brand:")); } catch { return []; } })();
  if (!etapes.length) return null;
  try { return { id: j.id, payload: JSON.parse(j.payload) as Record<string, any>, etapes }; } catch { return null; }
}
/** Ce qui est déjà fait dans la création coupée, dit simplement (SINA le redit au client). */
export function marqueOuArretee(etapes: string[]): string {
  const images = etapes.filter((e) => e.startsWith("brand:image:")).length;
  const faites = [etapes.includes("brand:study") && "l'étude de ton marché", etapes.some((e) => e.startsWith("brand:strategy")) && "l'idée de ta marque", etapes.some((e) => e.startsWith("brand:team:")) && "les pistes de noms", etapes.some((e) => e.startsWith("brand:judge")) && "le tri des noms", images > 0 && `${images} image${images > 1 ? "s" : ""}`, ...enVraiOuArretee(etapes)].filter(Boolean);
  return faites.length ? `déjà fait et gardé : ${faites.join(", ")}` : "rien de gardé";
}
/**
 * Le prix de la reprise : SEULEMENT ce qui reste à faire, avec son prix probable puis « au plus » (23 novembre 2026,
 * essai réel de Nadia : la carte annonçait 17,21 € au plus, sans prix probable, l'ancien plafond moins ce qui était
 * payé, alors que l'étude, la stratégie, les quatre équipes, le premier jugement et trois équipes du second tour étaient
 * acquis). Les étapes enregistrées sont relues sans être repayées : la création de la marque est comptée étape par
 * étape (chainQuote avec `done`). La fin de la marque et l'aperçu des noms : leur devis, moins ce qui est payé et repris
 * (jamais moins d'un cinquième du probable : la fin du travail reste à faire).
 */
export function relanceMarqueQuote(c: { id: string; payload: Record<string, any>; etapes?: string[] }): CostEstimate {
  const p = c.payload, done = c.etapes ?? [], routes = (Array.isArray(p.redo) && p.redo.length) || Number(p.count) || 2;
  const slots = Array.isArray(p.slots) && p.slots.length ? (p.slots as ImageSlot[]) : undefined;
  const label = L("la suite de ta marque, là où sa création s'était arrêtée : ce qui était déjà fait est repris sans être repayé", "the rest of your brand, from where it stopped");
  // La recherche de noms coupée : seulement ce qui lui reste ; les logos et les planches gardent l'accord déjà donné.
  if (p.jusquAuxNoms) { const d = devisDesNomsVerifies({ fresh: !done.includes("brand:strategy"), autres: !!p.autresNoms }); return { probableMicro: d.probableMicro, maxMicro: d.maxMicro, label: L("la suite de la recherche de tes noms, là où elle s'était arrêtée : ce qui était déjà fait est repris sans être repayé", "the rest of your name search, from where it stopped") }; }
  // Une planche refaite, une image de sa planche en vrai, ses produits d'après ses photos : le devis de ce travail-là, moins ce qui est payé.
  const petit = p.enVraiCases?.length ? devisDesImagesEnVrai(p.enVraiCases as NomElement[]) : p.enVraiProduits ? devisDesProduitsEnVrai(3) : p.imagesOnly && (slots as string[] | undefined)?.includes("planche") ? devisDesImages(journeyOf(String(p.conversationId ?? "")), (p.redo as string[] | undefined) ?? ["A"], slots as string[]) : null;
  const q = petit || p.finish || p.namesPreview ? null : p.imagesOnly ? boardImagesQuote(routes, undefined, slots, done) : chainQuote({ routes, images: typeof p.images === "boolean" ? p.images : undefined, imposed: Array.isArray(p.names) && p.names.length > 0, done });
  if (q) { const probable = Math.min(q.maxMicro, q.probableMicro ?? q.maxMicro); return { probableMicro: probable, maxMicro: Math.max(probable, q.maxMicro), label }; }
  // Au plus : le plafond de la tâche, moins ce qui est payé et repris (jamais moins d'un cinquième) ; probable : son
  // devis habituel, moins ce qui est payé, jamais au-dessus.
  // La planche en vrai (25 novembre 2026) : seulement ce qui reste, ses points de reprise déjà payés ne sont pas recomptés.
  if (p.finish && p.enVrai) { const d = devisDeLaPlancheEnVrai(done, !!p.siteFirst); return { probableMicro: Math.min(d.maxMicro, d.probableMicro), maxMicro: Math.max(1, d.maxMicro), label }; }
  const full = petit ?? (p.finish ? finishQuote(slots ?? finishSlotsForSite(!!p.siteFirst)) : namesPreviewQuote()), acquis = acquisMicro(c.id), cap = Number(p.capMicro) || full.maxMicro;
  const maxMicro = Math.max(Math.round(cap * 0.2), cap - acquis), probable0 = full.probableMicro ?? full.maxMicro;
  return { probableMicro: Math.min(maxMicro, Math.max(Math.round(probable0 * 0.2), probable0 - acquis)), maxMicro, label };
}
function relanceMarque(ctx: ToolContext): ToolResult {
  const p = project(ctx);
  if (pendingJob(p.id, SINA_BRAND_JOB)) return { ok: false, summary: L("Ta marque est déjà en cours de création : attends-la.", "Your brand is already being created.") };
  const c = marqueCoupee(p.id);
  if (!c) return { ok: false, internal: true, summary: "Aucune création de marque arrêtée en route à relancer (elle a réussi, rien n'y était fait, ou elle date de plus de sept jours) : lance-la sans relancer." };
  const q = relanceMarqueQuote(c);
  const payload = { ...c.payload, conversationId: ctx.conversationId, relance: (Number(c.payload.relance) || 0) + 1, capMicro: jobSpentMicro(c.id) + q.maxMicro };
  run("UPDATE jobs SET payload = ? WHERE id = ? AND status IN ('failed','cancelled')", JSON.stringify(payload), c.id);
  retryJob(c.id);
  updateJourney(ctx.conversationId, (x) => setStep(x, c.payload.finish ? 2 : 1, "doing"));
  return { ok: true, jobs: [c.id], data: {},
    summary: L(`Création de ta marque relancée, là où elle s'était arrêtée (${marqueOuArretee(c.etapes)}) : ce qui était déjà fait est repris sans être repayé. Je reprends quand c'est prêt.`, "Your brand creation was restarted from where it stopped."),
    hint: "Dis-lui que ce qui était fait est repris sans être repayé. N'annonce jamais que sa marque est prête avant la fin de la tâche." };
}
const RELANCER_LIGNE = " relancer:true quand la création de sa marque s'est arrêtée en route (le Studio te le dit) : elle repart où elle s'était arrêtée, ce qui est fait et payé est repris sans être repayé ; la carte montre le prix du reste.";

type ProposeArgs = { guidance?: string; redo?: Key[]; only?: "noms"; relancer?: boolean; /** Tout reprendre à zéro alors qu'il a déjà un nom ou des logos : seulement s'il le demande. */ recommencer?: boolean; /** « Remets celles d'avant » : ses planches rangées de côté, telles quelles, gratuitement. */ revenir?: boolean };
/** Travail demandé à la chaîne : combien d'identités à faire, et si l'atelier précédent ressert. */
function chainWork(ctx: ToolContext, a: ProposeArgs | undefined) {
  const count = ctx.projectId ? routeCountOfProject(ctx.projectId) : 2;
  const j = journeyOf(ctx.conversationId);
  const previous = j.identities?.list ?? [];
  const sameShape = previous.length === count && previous.every((x) => !!x.board);
  const redo = (a?.redo ?? []).filter((k) => routeKeys(count).includes(k));
  const partial = sameShape && redo.length > 0 && redo.length < count;
  const fresh = !(((redo.length || a?.only || a?.guidance) && workshopReady(j)) || atelierDuMois(j));
  return { j, count, previous, sameShape, redo, routes: partial ? redo.length : count, fresh };
}

/**
 * Devis montré au client pour ses identités : la création des planches, PLUS la fin de la marque de celle qu'il
 * choisira (un seul accord pour toute l'étape « La marque »). Une reprise après le choix ne recompte pas la fin.
 */
/**
 * MÉTHODE DES GRAPHISTES (point 0, « Oui » du propriétaire le 24 novembre 2026 : « Le client choisit d'abord son nom, puis
 * les logos »). Un seul accord pour toute l'étape « La marque », découpé en morceaux réservés : les noms vérifiés, la
 * recherche du logo, les N logos finis, puis les planches (avec leurs logos) ; la fin de la marque à part, comme avant.
 * La somme des morceaux ne dépasse jamais le « au plus » montré.
 */
export function accordGraphistes(count: number, fresh = true, siteFirst = false) {
  // Les textes de la chaîne seulement : les images des planches proposées sont remplacées par la planche de marque.
  const entier = chainQuote({ routes: count, fresh, images: false });
  // Les planches, une fois le nom choisi : l'étude et les idées sont reprises de la tâche des noms, jamais repayées.
  const textes = chainQuote({ routes: count, imposed: true, images: false, done: ["brand:study", "brand:strategy", "brand:strategy:2"] });
  // LA PLANCHE DE MARQUE PAR OPENAI (accord écrit du propriétaire du 24 novembre 2026) : une par logo choisi.
  const planches = devisDesPlanchesDeMarque(count);
  const recherche = devisDeLaRecherche(), finalisations = devisDesFinalisations(count);
  // La tâche des noms, jusqu'aux noms VÉRIFIÉS (décision du 26 novembre 2026) : la somme des maxima de tous ses appels,
  // seconds tours, reprises courtes, recherche sur le web des noms gardés et vérification compris. Avant, elle valait
  // « entier moins textes », qui retirait la vérification (comptée aussi par les planches, qui revérifient le nom
  // choisi) : le Studio comptait sur ce que les appels précédents n'avaient pas dépensé pour la payer.
  const noms = devisDesNomsVerifies({ fresh });
  // La vérification des noms gardés s'ajoute à celle des planches : la chaîne entière n'en comptait qu'une.
  const verification = noms.lignes.filter((l) => l.id === "recherche:verify" || l.id === "verify").reduce((t, l) => t + l.probableMicro, 0);
  return { count, nomsMicro: noms.maxMicro, rechercheMicro: recherche.maxMicro, finalisationsMicro: finalisations.maxMicro, planchesMicro: textes.maxMicro + planches.maxMicro,
    // La borne du Studio des planches : une reprise par planche et une réécriture des valeurs du métier.
    planchesStudioMicro: planches.studioMaxMicro,
    maxMicro: noms.maxMicro + textes.maxMicro + planches.maxMicro + recherche.maxMicro + finalisations.maxMicro + laFin(siteFirst).maxMicro,
    probableMicro: Math.ceil((entier.probableMicro ?? entier.maxMicro) + verification) + planches.probableMicro + recherche.probableMicro + finalisations.probableMicro + laFin(siteFirst).probableMicro };
}
/**
 * La marque finie d'un nouveau projet (planche de marque) : sa grande scène n'existe pas encore (la planche de marque a
 * remplacé celle des planches proposées). Elle est comptée dans l'accord unique de l'étape, et couverte à la fin de la
 * marque quand l'identité choisie a sa planche de marque (`finishEstimate`).
 */
export const FINISH_SLOTS_PLANCHE: ImageSlot[] = ["hero", ...FINISH_SLOTS];
/**
 * La marque finie dans l'accord unique : la grande scène de la fin (« sceneDeLaFin ») ; réglage de la planche en vrai allumé
 * (25 novembre 2026), la planche en vrai la remplace (« devisDeLaPlancheEnVrai »), avec la marque finie de `proposalQuote`.
 */
const laFin = (siteFirst = false): { maxMicro: number; probableMicro: number } => (plancheEnVraiActive() ? devisDeLaPlancheEnVrai([], siteFirst) : sceneDeLaFin(siteFirst));
export function sceneDeLaFin(siteFirst = false): { maxMicro: number; probableMicro: number } {
  const slots = finishSlotsForSite(siteFirst);
  const avec = finishQuote(["hero", ...slots]), sans = finishQuote(slots);
  return { maxMicro: Math.max(0, avec.maxMicro - sans.maxMicro), probableMicro: Math.max(0, (avec.probableMicro ?? 0) - (sans.probableMicro ?? 0)) };
}
/**
 * La méthode des graphistes, seule façon de faire un logo, s'applique à toute proposition entière (une nouvelle proposition
 * après le choix comprise). Une planche refaite seule garde son logo si elle garde son nom ; sinon son logo vient de
 * logo.pistes. Les noms seuls (only « noms ») ne touchent pas aux logos.
 *
 * Le client qui GARDE SON LOGO n'a aucun logo à chercher (24 novembre 2026, défaut accepté pour correction) : ni
 * recherche, ni finalisation, ni relecture de logo, et rien de cela dans le devis. Sa proposition passe par la chaîne
 * entière, comme avant la méthode, qui pose son logo tel quel sur chaque planche (`clientLogoOf`, brand-chain.ts) : avec
 * son nom gardé, chaque identité reprend ce nom ; sans son nom, la chaîne cherche les noms et chaque identité a le sien.
 */
export const logoGardeParLeClient = (j: Journey) => j.keep.includes("logo");
const parLesGraphistes = (w: ReturnType<typeof chainWork>) => !logoGardeParLeClient(w.j) && !w.redo.length && w.routes === w.count;

function proposalQuote(w: ReturnType<typeof chainWork>) {
  if (parLesGraphistes(w)) {
    // Planche en vrai : elle est déjà dans l'accord (`laFin`) et remplace la marque finie.
    const g = accordGraphistes(w.count, w.fresh, !!w.j.siteFirst), f = plancheEnVraiActive() ? { maxMicro: 0, probableMicro: 0 } : finishQuote(finishSlotsForSite(w.j.siteFirst));
    return { maxMicro: g.maxMicro + f.maxMicro, ...(f.probableMicro || plancheEnVraiActive() ? { probableMicro: g.probableMicro + (f.probableMicro ?? 0) } : {}) };
  }
  const q = chainQuote({ routes: w.routes, fresh: w.fresh });
  if (w.j.identityChoice) return q;
  const f = finishQuote(finishSlotsForSite(w.j.siteFirst));
  return { maxMicro: q.maxMicro + f.maxMicro, ...(q.probableMicro && f.probableMicro ? { probableMicro: q.probableMicro + f.probableMicro } : {}) };
}

/**
 * CE QU'IL A CHOISI RESTE (22 décembre 2026, conversation jouée). Le client : « bon on part sur le 13 et le 14 ». Ses deux
 * logos étaient finis, et cette création repartait de zéro : nouveaux noms, esquisses oubliées, 12 % de son budget annoncés
 * pour un travail qu'il n'avait pas demandé. Dès qu'il a gardé ses logos, elle continue avec eux ; s'il a seulement son nom
 * ou ses esquisses, elle dit quelle est la suite. Tout reprendre à zéro ne se fait que s'il le demande (`recommencer`).
 */
export function suiteDeSesChoix(j: Journey): { nom: string; choix: number[]; aFinir: number[] } | null {
  const g = j.graphistes;
  if (!g?.metier || g.planche || j.identities?.list.length || j.identityChoice || logoGardeParLeClient(j) || (g.choix?.length ?? 0) < 2) return null;
  const choix = [...g.choix!].sort((x, y) => x - y);
  return { nom: g.nom, choix, aFinir: choix.filter((n) => !g.logos?.some((l) => l.numero === n && l.ok && l.assetId)) };
}
/**
 * D'AUTRES NOMS (22 décembre 2026). « Aucun ne me plaît, montre-m'en d'autres » est la demande la plus courante devant une
 * liste de noms. Elle rouvrait un accord pour toute la marque et repayait l'étude du marché, et les mêmes noms pouvaient
 * revenir. Maintenant : une recherche de noms seulement, avec ses mots, à partir de la même étude ; ceux déjà vus sont
 * écartés, et restent à sa portée s'il change d'avis ; l'accord déjà donné pour la suite de l'étape ne bouge pas.
 */
export function autresNoms(j: Journey, a: ProposeArgs | undefined): { atelier: string; choisi?: string } | null {
  const n = j.nomsDeLaMarque;
  if (!n?.list.length || a?.recommencer || a?.relancer || a?.revenir || j.identityChoice || j.keep.includes("nom")) return null;
  // Ses planches portent son nom : d'autres noms se cherchent encore, et ce qu'il en fera refaire aura son prix (identity.nom).
  if (j.identities?.list.length) return a?.only === "noms" && surSesPlanches(j) ? { atelier: n.atelier, choisi: n.choisi ?? j.identities.list[0].name } : null;
  // Son nom déjà choisi, d'autres noms se demandent exprès (only « noms ») : sinon la création continue avec ce nom.
  return !a?.redo?.length && (a?.only === "noms" || !n.choisi) ? { atelier: n.atelier, ...(n.choisi ? { choisi: n.choisi } : {}) } : null;
}
/** Ses identités sont des planches de marque faites avec ses logos (la méthode d'aujourd'hui) : elles partagent son nom. */
const surSesPlanches = (j: Journey): boolean => !logoGardeParLeClient(j) && !!j.identities?.list.length && j.identities.list.every((x) => !!x.board?.planche && !!logoDeLaPlanche(x as Route));
/**
 * « REFAIS-MOI LA B, EN PLUS DOUX » (22 décembre 2026, parcours entier). Ses planches portent le nom qu'il a choisi et ses logos : la
 * reprise repartait chercher un autre nom, et la planche revenait sans son logo. Elle garde maintenant les deux, et change le reste
 * avec ses mots. Sans planche dite, toutes sont refaites ; tout reprendre à zéro ne se fait que s'il le demande.
 */
function planchesAReprendre(j: Journey, a: ProposeArgs | undefined): { cles: Key[]; noms: string[]; logos: { assetId: string; palette?: PaletteDuLogo }[]; toutes: boolean } | null {
  if (!surSesPlanches(j) || a?.only || a?.recommencer || a?.relancer || a?.revenir || !(a?.redo?.length || a?.guidance)) return null;
  const list = j.identities!.list, cles = dansLOrdre(a.redo?.length ? a.redo : list.map((x) => x.key)).filter((k) => list.some((x) => x.key === k)) as Key[];
  if (!cles.length) return null;
  return {
    cles, toutes: cles.length === list.length, noms: cles.map((k) => nomPourLaPlanche(j, k) ?? list.find((x) => x.key === k)!.name),
    logos: list.map((x) => { const assetId = logoDeLaPlanche(x as Route)!, palette = j.graphistes?.logos?.find((l) => l.assetId === assetId)?.palette; return { assetId, ...(palette ? { palette } : {}) }; }),
  };
}
/** Sa marque était déjà finie : elle se finira de nouveau avec la planche qu'il prendra, et cela aussi a un prix. */
const apresLeChoix = (j: Journey): string => (j.identityChoice ? ". Ta marque se finira ensuite avec celle que tu choisiras, à un prix que je te dirai" : "");
const devisDeLaReprise = (j: Journey, n: number) => { const d = devisDePlanchesNeuves(n, j.identities?.chainJobId); return { maxMicro: d.planchesMicro, probableMicro: d.probableMicro, studioMaxMicro: d.planchesStudioMicro }; };
function reprendreLesPlanches(ctx: ToolContext, j: Journey, a: ProposeArgs, r: NonNullable<ReturnType<typeof planchesAReprendre>>): ToolResult {
  const p = project(ctx), d = devisDeLaReprise(j, r.cles.length), nom = r.noms[0];
  if (pendingJob(p.id, SINA_BRAND_JOB) || pendingJob(p.id, LOGO_GRAPHISTES_JOB)) return { ok: false, summary: L("Ta marque est déjà en cours de création : attends-la.", "Your brand is already being created.") };
  const vieux = j.identityChoice && r.cles.includes(j.identityChoice.key as Key) ? nomAReecrire(ctx) : null;
  if (vieux) return { ok: false, internal: true, summary: `Sa planche se refait après son logo. ${DIRE_LE_VIEUX_LOGO(vieux)}` };
  const job = enqueue({
    userId: ctx.user.id, projectId: p.id, type: SINA_BRAND_JOB, label: r.toutes ? L("Tes planches refaites avec tes mots (SINA)", "Your boards redone (SINA)") : L(`Ta planche ${r.cles.join(" et ")} refaite avec tes mots (SINA)`, "Your board redone (SINA)"),
    payload: { projectId: p.id, conversationId: ctx.conversationId, capMicro: d.maxMicro, studioCapMicro: d.studioMaxMicro, count: j.identities!.list.length, ...(a.guidance ? { guidance: a.guidance } : {}), redo: r.cles, ...(j.keep.includes("nom") ? {} : { names: r.noms }), logosGraphistes: r.logos, plancheDeMarque: true },
    maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:brand:reprise:${(j.identities!.round ?? 0) + 1}:${r.cles.join("")}`,
  });
  updateJourney(ctx.conversationId, (x) => { mettreDeCote(x, true); setStep(x, 1, "doing"); });
  return { ok: true, jobs: [job.id], data: { planches: r.cles }, summary: r.toutes ? L(`Je refais tes planches pour « ${nom} » avec tes mots : ton nom et tes logos ne bougent pas. Celles d'aujourd'hui sont rangées de côté.`, "Redoing your boards with your words.") : L(`Je refais ta planche ${r.cles.join(" et ")} avec tes mots : ton nom et ${r.cles.length > 1 ? "leurs logos" : "son logo"} ne bougent pas, et ${j.identities!.list.length - r.cles.length > 1 ? "les autres restent telles quelles" : "l'autre reste telle quelle"}.`, "Redoing your board with your words.") };
}
/** Ses esquisses sont déjà dessinées pour l'ancien nom : celles du nouveau, et leurs planches, auront leur prix quand il l'aura choisi. */
function devisDesAutresNoms(j: Journey, atelier: string): { nomsMicro: number; maxMicro: number; probableMicro: number; dejaFait: "planches" | "logos" | null } {
  const noms = etudeFaite(atelier) ? devisDesNomsVerifies({ fresh: false, autres: true }) : devisDesNomsVerifies();
  return { nomsMicro: noms.maxMicro, maxMicro: noms.maxMicro, probableMicro: noms.probableMicro, dejaFait: j.identities?.list.length ? "planches" : j.graphistes?.esquisses.length ? "logos" : null };
}
function chercherDAutresNoms(ctx: ToolContext, j: Journey, a: ProposeArgs, o: { atelier: string }): ToolResult {
  const p = project(ctx), d = devisDesAutresNoms(j, o.atelier), reprise = etudeFaite(o.atelier);
  if (pendingJob(p.id, SINA_BRAND_JOB)) return { ok: false, summary: L("Une recherche est déjà en cours : attends-la.", "A search is already running.") };
  const job = enqueue({
    userId: ctx.user.id, projectId: p.id, type: SINA_BRAND_JOB, label: L("D'autres noms pour ta marque (SINA)", "More names for your brand (SINA)"),
    payload: { projectId: p.id, conversationId: ctx.conversationId, capMicro: d.nomsMicro, count: j.nomsDeLaMarque!.count, jusquAuxNoms: true, ...(reprise ? { autresNoms: true, atelier: o.atelier } : {}), ...(a.guidance ? { guidance: a.guidance } : {}) },
    maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:brand:autres-noms:${(j.nomsMontres ?? []).length}`,
  });
  return { ok: true, jobs: [job.id], summary: L("Je repars chercher des noms, avec tes mots. Ceux que tu as déjà vus ne reviendront pas, et tu peux toujours en choisir un.", "Searching for other names with your words.") };
}

/** Le nom ou les esquisses sont là, sans planche encore : ce qu'il faut faire au lieu de repartir de zéro. `null` : rien n'est commencé. */
function dejaCommence(j: Journey): string | null {
  const g = j.graphistes, nom = j.nomsDeLaMarque?.choisi ?? (g?.esquisses.length ? g.nom : null);
  if (surSesPlanches(j) && !j.identityChoice) return `Ses planches sont faites et affichées : ${j.identities!.list.map((x) => `${x.key} « ${x.name} »`).join(", ")}. La suite, c'est son choix (identity.choose). Une planche à revoir : redo (sa lettre) et guidance (ses mots), son nom et son logo restent ; d'autres noms : only « noms » ; tout reprendre à zéro : recommencer:true, seulement s'il le demande.`;
  if (!nom || j.identities?.list.length || j.identityChoice) return null;
  const suite = g?.esquisses.length
    ? `Il a son nom, « ${nom} », et ${g.esquisses.length} esquisses de logo sous les yeux : la suite, c'est son choix (logo.choisir avec les numéros qu'il garde, deux au moins)${g.choix?.length === 1 ? ` ; il n'en a gardé qu'une, le ${g.choix[0]} : il en faut une deuxième pour comparer` : ""}. D'autres esquisses : logo.pistes.`
    : `Il a choisi son nom, « ${nom} » : ses esquisses de logo viennent ensuite (elles partent seules après son choix ; si elles n'arrivent pas, logo.pistes).`;
  return `${suite} Ceci repartirait de zéro, avec d'autres noms et d'autres logos : seulement s'il le demande, avec recommencer:true, en le lui disant sur la carte.`;
}
/** Le prix de la suite : ses logos qui restent à finir, ses planches (une par logo), et la fin de la marque choisie. */
function devisDeLaSuite(j: Journey, s: NonNullable<ReturnType<typeof suiteDeSesChoix>>) {
  const count = s.choix.length, planches = devisDePlanchesNeuves(count, j.nomsDeLaMarque?.atelier), logos = s.aFinir.length ? devisDesFinalisations(s.aFinir.length) : { maxMicro: 0, probableMicro: 0 };
  const enVrai = plancheEnVraiActive(), siteFirst = !!j.siteFirst, fin = enVrai ? { maxMicro: 0, probableMicro: 0 } : finishQuote(finishSlotsForSite(siteFirst)), scene = laFin(siteFirst);
  return {
    planchesMicro: planches.planchesMicro, planchesStudioMicro: planches.planchesStudioMicro, finalisationsMicro: logos.maxMicro, finMicro: enVrai ? scene.maxMicro : fin.maxMicro,
    maxMicro: planches.planchesMicro + logos.maxMicro + fin.maxMicro + scene.maxMicro,
    probableMicro: Math.ceil(planches.probableMicro + logos.probableMicro + (fin.probableMicro ?? fin.maxMicro) + scene.probableMicro),
  };
}
const numeros = (l: number[]) => l.map(String).reduce((a, x, i) => (i === 0 ? x : i === l.length - 1 ? `${a} et ${x}` : `${a}, ${x}`), "");
function continuerAvecSesLogos(ctx: ToolContext, j: Journey, s: NonNullable<ReturnType<typeof suiteDeSesChoix>>): ToolResult {
  const p = project(ctx), d = devisDeLaSuite(j, s), who = { userId: ctx.user.id, projectId: p.id };
  if (pendingJob(p.id, SINA_BRAND_JOB) || pendingJob(p.id, LOGO_GRAPHISTES_JOB)) return { ok: false, summary: L("Ta marque est déjà en cours de création : attends-la.", "Your brand is already being created.") };
  updateJourney(ctx.conversationId, (x) => {
    x.accordGraphistes = { count: s.choix.length, nomsMicro: 0, rechercheMicro: 0, finalisationsMicro: d.finalisationsMicro, planchesMicro: d.planchesMicro, planchesStudioMicro: d.planchesStudioMicro, at: Date.now() };
    x.brandFinish = { prepaidMicro: d.finMicro };
    if (x.graphistes) x.graphistes.finalisationsAccordees = d.finalisationsMicro;
    setStep(x, 1, "doing");
  });
  const job = s.aFinir.length
    ? enqueue({ ...who, type: LOGO_GRAPHISTES_JOB, label: L("Logos finis (SINA)", "Finished logos (SINA)"), payload: { projectId: p.id, conversationId: ctx.conversationId, phase: "finalisation", numeros: s.aFinir, capMicro: d.finalisationsMicro, studioCapMicro: devisDesFinalisations(s.aFinir.length).studioMaxMicro }, maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:logo:finalisation:${s.aFinir.join("-")}` }).id
    : lancerLesPlanches(who, ctx.conversationId);
  if (!job) return { ok: false, summary: L("Tes planches n'ont pas pu partir : un de tes logos n'est pas fini.", "Your boards could not start.") };
  return { ok: true, jobs: [job], data: { nom: s.nom, logos: s.choix },
    summary: L(`C'est parti : ${s.choix.length} identités de marque pour « ${s.nom} », une avec chacun de tes logos (${numeros(s.choix)}). Quelques minutes.`, "Starting your brand identities with your logos.") };
}

/** Création par la chaîne : tâche de fond de plusieurs minutes ; SINA reprend quand les planches sont prêtes. */
function proposeByChain(ctx: ToolContext, a: ProposeArgs) {
  const p = project(ctx);
  const w = chainWork(ctx, a);
  if ((a.redo?.length || a.only) && !w.sameShape) return { ok: false, summary: L("Aucune proposition à refaire pour l'instant.", "Nothing to redo yet."), hint: "Lance d'abord une proposition complète (identity.propose sans redo ni only)." };
  // Une seule création à la fois (jamais deux chaînes payées en parallèle).
  if (pendingJob(p.id, SINA_BRAND_JOB)) return { ok: false, summary: L("Tes identités sont déjà en cours de création : attends-les.", "Your identities are already being created.") };
  if (parLesGraphistes(w) && !a.only) return proposeParLesGraphistes(ctx, w, a);
  const quote = chainQuote({ routes: w.routes, fresh: w.fresh });
  const round = (w.j.identities?.round ?? 0) + 1;
  // L'accord du client couvre aussi la fin de sa marque (devis affiché : `estimate`) : elle partira dès son choix.
  if (!w.j.identityChoice) updateJourney(ctx.conversationId, (x) => { x.brandFinish = { prepaidMicro: finishQuote(finishSlotsForSite(w.j.siteFirst)).maxMicro }; });
  const job = enqueue({
    userId: ctx.user.id, projectId: p.id, type: SINA_BRAND_JOB, label: L(`${w.count} identités de marque (SINA)`, `${w.count} brand identities (SINA)`),
    payload: { projectId: p.id, conversationId: ctx.conversationId, capMicro: quote.maxMicro, count: w.count, ...(a.guidance ? { guidance: a.guidance } : {}), ...(w.redo.length ? { redo: w.redo } : {}), ...(a.only === "noms" ? { namesOnly: true } : {}) },
    maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:brand:${round}`,
  });
  updateJourney(ctx.conversationId, (x) => setStep(x, 1, "doing"));
  return {
    ok: true, jobs: [job.id], data: { identites: w.count },
    summary: L(`Création de ${w.routes === w.count ? `tes ${w.count} identités de marque` : `${w.routes} identité${w.routes > 1 ? "s" : ""}`} lancée (plusieurs minutes : ${w.fresh ? "j'étudie ton marché, je cherche l'idée et les noms, puis " : ""}je prépare les planches et je relis tout). Je reprends quand c'est prêt.`, "Creating your brand identities (several minutes)."),
  };
}

/**
 * La proposition par la méthode des graphistes : la chaîne s'arrête après les noms vérifiés (le client choisit son nom
 * avec identity.nom) ; s'il garde son nom, la recherche de son logo part tout de suite. Tout est couvert par l'accord
 * montré sur la carte (devis : `accordGraphistes`).
 */
function proposeParLesGraphistes(ctx: ToolContext, w: ReturnType<typeof chainWork>, a: ProposeArgs) {
  const p = project(ctx), g = accordGraphistes(w.count, w.fresh, !!w.j.siteFirst);
  // Ses planches d'avant se rangent de côté : restées en place, elles empêchaient les nouvelles d'arriver (22 décembre 2026).
  updateJourney(ctx.conversationId, (x) => { mettreDeCote(x); x.accordGraphistes = { count: g.count, nomsMicro: g.nomsMicro, rechercheMicro: g.rechercheMicro, finalisationsMicro: g.finalisationsMicro, planchesMicro: g.planchesMicro, planchesStudioMicro: g.planchesStudioMicro, at: Date.now() }; x.brandFinish = { prepaidMicro: plancheEnVraiActive() ? devisDeLaPlancheEnVrai([], !!w.j.siteFirst).maxMicro : finishQuote(finishSlotsForSite(w.j.siteFirst)).maxMicro }; x.graphistes = undefined; x.nomsVerifies = undefined; x.nomsMontres = [...new Set([...(x.nomsMontres ?? []), ...(x.nomsDeLaMarque?.avant ?? []), ...(x.nomsDeLaMarque?.list ?? []).map((n) => n.name)])].slice(-80); x.nomsDeLaMarque = undefined; setStep(x, 1, "doing"); });
  const garde = w.j.keep.includes("nom") ? (w.j.keptValues?.name || w.j.imported[0]?.name || p.brand?.name || "").trim() : "";
  if (garde) {
    const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: LOGO_GRAPHISTES_JOB, label: L("Recherche de ton logo (SINA)", "Your logo research (SINA)"), payload: { projectId: p.id, conversationId: ctx.conversationId, phase: "recherche", nom: garde, capMicro: g.rechercheMicro, studioCapMicro: g.rechercheMicro, finalisationsAccordees: g.finalisationsMicro }, maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:logo:recherche:garde` });
    return { ok: true, jobs: [job.id], summary: L(`Tu gardes ton nom « ${garde} » : je cherche d'abord les pistes de ton logo, puis je te montre les esquisses numérotées pour que tu choisisses.`, "You keep your name: I am looking for your logo directions first.") };
  }
  const job = enqueue({
    userId: ctx.user.id, projectId: p.id, type: SINA_BRAND_JOB, label: L("Les noms de ta marque (SINA)", "Your brand names (SINA)"),
    payload: { projectId: p.id, conversationId: ctx.conversationId, capMicro: g.nomsMicro, count: w.count, jusquAuxNoms: true, ...(a.guidance ? { guidance: a.guidance } : {}) },
    maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:brand:noms`,
  });
  return { ok: true, jobs: [job.id], data: { identites: w.count },
    summary: L("C'est parti : j'étudie ton marché, je cherche l'idée et les noms, puis je vérifie qu'ils sont libres. Tu choisis ensuite ton nom, puis les pistes de ton logo.", "Starting: market study, idea and names, then you choose your name and logo directions.") };
}

/** Vue courte d'une identité (lue par SINA et montrée dans le fil). */
export const identityView = (x: Identity) => ({
  cle: x.key, nom: x.name, slogan: x.slogan, promesse: x.promise, territoire: x.territory,
  fond: x.ground, ...(x.gradient ? { degrade: x.gradient } : {}), couleurs: x.palette, polices: { titres: fontFamily(x.fonts.heading), textes: fontFamily(x.fonts.body) },
  ton: x.tone.adjectives.join(", "), pourquoi: x.why,
  ...(x.board ? { idee: x.board.idea.belief, resteAProuver: x.board.toProve } : {}),
});

/** Une proposition entière : ni une planche à refaire, ni les noms seuls, ni une reprise à zéro demandée par lui. */
const entiere = (a: ProposeArgs | undefined) => !a?.redo?.length && !a?.only && !a?.recommencer;
const ETAPE_0_OUVERTE = "Sa fiche de départ n'est pas encore validée : fais ton résumé, puis start.confirm à son oui (avancer = ses mots s'il ne veut plus de questions). Sa marque part juste après.";
const proposeTool: AgentTool<ProposeArgs> = {
  name: "identity.propose", module: "marque", kind: "generate", needsProject: true,
  description: "Étape 1 : identités de marque VRAIMENT différentes, 2, 3 ou 4 selon son forfait. Tu étudies son marché (paroles réelles de clients avec leur page), cherches l'idée et les noms, vérifies qu'ils sont libres (tâche de fond). Il choisit son nom (identity.nom), puis ses esquisses de logo (logo.choisir) ; chaque identité est une PLANCHE qui partage ce nom, avec son logo. Payant : le Studio montre le devis, un seul accord. guidance = ses mots ; redo = à refaire (les autres restent identiques) ; only « noms » = noms et phrases seuls." + RELANCER_LIGNE,
  args: z.object({ guidance: z.string().max(1500).optional(), redo: z.array(z.enum(KEYS)).min(1).max(4).optional(), only: z.enum(["noms"]).optional(), relancer: z.boolean().optional(), recommencer: z.boolean().optional(), revenir: z.boolean().optional() }).strict(),
  estimate: (ctx, a) => {
    const j0 = journeyOf(ctx.conversationId), suite = entiere(a) ? suiteDeSesChoix(j0) : null;
    if (a?.revenir) return { maxMicro: 0, label: L("remettre tes planches d'avant", "bring back your previous boards") };
    const autres = autresNoms(j0, a);
    if (autres) { const d = devisDesAutresNoms(j0, autres.atelier); return { maxMicro: d.maxMicro, probableMicro: d.probableMicro, label: d.dejaFait ? L(`d'autres noms pour ta marque. Rien d'autre ne bouge pour l'instant ; si tu en prends un, tes logos${d.dejaFait === "planches" ? " et tes planches" : ""} se refont avec lui, et je te dis leur prix à ce moment-là`, "other names; if you pick one, your logos are redone and priced then") : L("d'autres noms pour ta marque ; la suite de l'étape reste comprise dans ton premier accord", "other names for your brand; the rest of the step stays covered") }; }
    const reprise = planchesAReprendre(j0, a);
    if (reprise) { const d = devisDeLaReprise(j0, reprise.cles.length); return { maxMicro: d.maxMicro, probableMicro: d.probableMicro, label: reprise.toutes ? L(`refaire tes planches pour « ${reprise.noms[0]} » avec tes mots : ton nom et tes logos ne bougent pas, et celles d'aujourd'hui restent à ta portée${apresLeChoix(j0)}`, "redo your boards with your words; your name and logos stay") : L(`refaire ta planche ${reprise.cles.join(" et ")} avec tes mots : ton nom et ${reprise.cles.length > 1 ? "leurs logos" : "son logo"} ne bougent pas${apresLeChoix(j0)}`, "redo this board with your words; your name and its logo stay") }; }
    if (a?.relancer) { const c = marqueCoupee(project(ctx).id); if (!c) throw new RefusInterne(`Aucune création de marque arrêtée en route à relancer${suite ? " : lance-la sans relancer, elle continue avec ses logos" : ""}.`); return relanceMarqueQuote(c); }
    // Ce qu'il a choisi reste : la création continue avec ses logos, ou dit quelle est la suite.
    if (suite) { const d = devisDeLaSuite(j0, suite); return { maxMicro: d.maxMicro, probableMicro: d.probableMicro, label: L(`${suite.choix.length} identités de marque pour « ${suite.nom} », une avec chacun de tes logos (${numeros(suite.choix)})`, `${suite.choix.length} brand identities with your logos`) }; }
    const commence = entiere(a) ? dejaCommence(j0) : null;
    if (commence) throw new RefusInterne(commence);
    // Vérifié avant la carte : un accord donné ne doit jamais être refusé après coup (22 décembre 2026).
    if (!acquis(j0, 0)) throw new RefusInterne(ETAPE_0_OUVERTE);
    const w = chainWork(ctx, a);
    return { ...proposalQuote(w), label: a?.recommencer ? L(`tout reprendre à zéro : ${w.count} identités de marque, avec d'autres noms et d'autres logos`, "starting over with new names and logos") : w.routes === w.count ? `${w.count} identités de marque` : `${w.routes} identité${w.routes > 1 ? "s" : ""} de marque à refaire` };
  },
  run: (ctx, a) => {
    project(ctx);
    if (a.relancer) return relanceMarque(ctx);
    const j = journeyOf(ctx.conversationId);
    if (!acquis(j, 0)) return { ok: false, summary: L("L'étape 0 (questions de départ) n'est pas encore validée : termine-la d'abord.", "Step 0 is not validated yet.") };
    if (a.revenir) {
      const lot = lotDeCote(j);
      if (!lot) return { ok: false, internal: true, summary: "Aucune planche d'avant n'est rangée de côté : rien à remettre." };
      if (pendingJob(project(ctx).id, SINA_BRAND_JOB)) return { ok: false, summary: L("Ta marque est en cours de création : attends-la, puis je te les remets.", "Your brand is being created.") };
      updateJourney(ctx.conversationId, (x) => remettre(x, lot));
      return { ok: true, data: { remis: "planches" }, summary: L(`Tes planches d'avant pour « ${lot.nom} » sont revenues, telles quelles. Celles que tu regardais sont rangées de côté à leur place.`, "Your previous boards are back.") };
    }
    const autres = autresNoms(j, a);
    if (autres) return chercherDAutresNoms(ctx, j, a, autres);
    const reprise = planchesAReprendre(j, a);
    if (reprise) return reprendreLesPlanches(ctx, j, a, reprise);
    const suite = entiere(a) ? suiteDeSesChoix(j) : null, commence = entiere(a) && !suite ? dejaCommence(j) : null;
    if (suite) return continuerAvecSesLogos(ctx, j, suite);
    if (commence) return { ok: false, internal: true, summary: commence };
    // Après le choix, une nouvelle proposition seulement si le client la demande avec ses mots (guidance).
    if (j.steps[1]?.status === "done" && !a.guidance) return { ok: false, summary: L("L'identité est déjà choisie.", "The identity is already chosen."), hint: "Pour en changer, le client choisit une autre identité (identity.choose), ou demande avec ses mots une nouvelle proposition (identity.propose avec guidance = ses mots)." };
    return proposeByChain(ctx, a);
  },
};

const PARTS = ["name", "slogan", "palette", "fonts", "tone", "logo"] as const;
type Part = (typeof PARTS)[number];

/** Quelles images de la planche ne sont plus vraies après un mélange ou une retouche : « toutes », « nom » (toutes sauf la grande scène) ou rien. */
export function imagesAJeter(mix: Partial<Record<Part, Key>>, key: Key, edits: { name?: string; slogan?: string } = {}): "toutes" | "nom" | null {
  const ailleurs = (part: Part) => !!mix[part] && mix[part] !== key;
  if (ailleurs("palette") || ailleurs("fonts")) return "toutes";
  if (edits.name || ailleurs("name")) return "nom";
  return null;
}

/** Identité retenue : une base, des éléments pris aux autres (mélange), des retouches du client mot pour mot. */
export function mixIdentity(list: Identity[], key: Key, mix: Partial<Record<Part, Key>> = {}, edits: { name?: string; slogan?: string } = {}): Identity {
  const pick = (k?: Key) => list.find((x) => x.key === (k ?? key))!;
  const base = pick(key);
  const out: Identity = {
    ...base,
    name: edits.name?.trim() || pick(mix.name).name,
    nameWhy: edits.name ? "" : pick(mix.name).nameWhy,
    nameAnchor: edits.name ? "" : pick(mix.name).nameAnchor,
    nameExpression: edits.name ? "" : pick(mix.name).nameExpression,
    slogan: edits.slogan?.trim() || pick(mix.slogan).slogan,
    palette: pick(mix.palette).palette, paletteFamily: pick(mix.palette).paletteFamily, ground: pick(mix.palette).ground, gradient: pick(mix.palette).gradient,
    fonts: pick(mix.fonts).fonts, fontStyle: pick(mix.fonts).fontStyle,
    tone: pick(mix.tone).tone,
    logoStyle: pick(mix.logo).logoStyle, logoIdea: pick(mix.logo).logoIdea,
    // Le « pourquoi » d'une identité parle de SES couleurs, polices et ton : il n'est plus vrai après un mélange de ces
    // éléments (essai réel : « fond en dégradé, vert basilic » affiché sur un fond blanc au bouton bleu).
    why: (["palette", "fonts", "tone"] as const).some((part) => mix[part] && mix[part] !== key) ? "" : base.why,
    // Les images d'une planche portent SON nom, SES couleurs et SES polices ; aucune ne porte la signature (22 novembre
    // 2026, audit de la marque : une retouche d'un mot jetait le logo choisi, la grande scène et le téléphone, et
    // affichait une seconde carte). Couleurs ou polices changées : toutes refaites ; nom changé : toutes sauf la grande
    // scène, qui n'a aucun texte ; signature seule : rien n'est refait.
    ...(base.board?.images && imagesAJeter(mix, key, edits) ? { board: { ...base.board, images: imagesAJeter(mix, key, edits) === "toutes" ? undefined : (({ hero }) => (hero ? { hero } : undefined))(base.board.images as Record<string, unknown>) } as typeof base.board } : {}),
  };
  // Le logo (méthode des graphistes) ne se redessine jamais : celui de l'identité dont il est pris (ou de la base) reste,
  // avec ses déclinaisons, même quand les autres images ne sont plus vraies ; ce qui le porte est refait à la fin de la marque.
  const duLogo = (pick(mix.logo).board?.images ?? {}) as Record<string, unknown>;
  if (out.board && duLogo.logo) out.board = { ...out.board, images: { ...((out.board.images ?? {}) as Record<string, unknown>), logo: duLogo.logo, ...(duLogo.mark ? { mark: duLogo.mark } : {}), ...(duLogo.markDark ? { markDark: duLogo.markDark } : {}) } } as typeof out.board;
  if (out.board && "images" in out.board && out.board.images === undefined) out.board = (({ images: _gone, ...rest }) => rest)(out.board) as typeof out.board;
  // Le nom de domaine a été contrôlé pour LE nom de la planche : nom retouché ou pris ailleurs, il n'est plus vrai.
  if (out.board?.domains && (edits.name || (mix.name && mix.name !== key))) out.board = (({ domains: _old, ...rest }) => rest)(out.board) as typeof out.board;
  return out;
}

/** Marque du projet construite à partir de l'identité retenue (les champs non couverts gardent la valeur existante). */
export function brandFromIdentity(p: ReturnType<typeof loadProject>, x: Identity, j: Journey, others: Identity[], logoAssetId?: string): Brand {
  const base: Brand = p.brand ? structuredClone(p.brand) : localBrand(p.product, x.name, p as any).brand;
  const keptName = j.keep.includes("nom");
  return {
    ...base,
    name: x.name,
    nameStatus: keptName ? "provided" : "validated",
    alternatives: keptName ? [] : others.map((o) => o.name).filter((n) => n !== x.name),
    tagline: x.slogan,
    // Jamais les slogans des AUTRES identités dans la charte (écrits pour un autre nom, un autre territoire).
    taglineAlternatives: [],
    positioning: x.promise,
    audience: j.start.audience?.status === "answered" ? j.start.audience.value : base.audience,
    personality: x.tone.adjectives,
    tone: { voice: x.tone.adjectives.join(", "), do: base.tone?.do ?? [], dont: x.tone.avoid },
    palette: x.palette,
    ground: x.ground,
    // Dégradé gardé seulement pour un fond en dégradé (les autres fonds n'en ont pas).
    ...(x.ground === "degrade" && x.gradient ? { gradient: x.gradient } : {}),
    paletteRoles: "sina-2026",
    paletteMode: j.keep.includes("couleurs") ? "client" : "direction",
    ...(j.keep.includes("couleurs") ? { clientPalette: x.palette } : {}),
    fonts: x.fonts,
    logo: logoAssetId
      ? { ...base.logo, assetId: logoAssetId, status: "provided", concept: x.logoIdea }
      : { concept: "", status: "proposed" }, // le logo vient de la planche choisie
    // Le « pourquoi » s'adresse au client (tutoiement) : ce n'est pas l'histoire de la marque (la charte affiche « [À
    // écrire à partir de faits réels…] » tant qu'elle n'est pas donnée).
    story: base.story,
    // Choix du client : nom, palette et polices verrouillés (aucun traitement automatique ne les change, ex. couleurs
    // tirées d'un logo) ; le slogan n'est pas verrouillé ici pour ne pas l'écrire dans les logos.
    validated: [...new Set([...(base.validated ?? []), "identity", "name", "palette", "fonts"])],
    generatedBy: "ai",
  };
}

/**
 * La revérification gratuite du domaine d'une planche de marque, au moment du choix (RDAP, sans IA). Rend la phrase à dire
 * au client (« libre aujourd'hui, seule la réservation le garantit » ou ce qui a changé), ou null sans planche de marque.
 */
async function revoirLeDomaine(cid: string, x: Identity | undefined): Promise<string | null> {
  const pl = x?.board?.planche;
  if (!x || !pl?.domaine) return null;
  const { domainStatus } = await import("../brand-domains");
  const st = await domainStatus(pl.domaine).catch(() => "inconnu" as const);
  const statut = st === "libre" ? "disponible" as const : st === "pris" ? "adresse_a_choisir" as const : "a_verifier" as const;
  updateJourney(cid, (y) => { const id = y.identities; if (!id) return; id.list = id.list.map((o) => (o.key === x.key && o.board?.planche ? { ...o, board: { ...o.board, planche: { ...o.board.planche, revu: { statut, at: Date.now() } } } } : o)) as typeof id.list; });
  return statut === "disponible" ? L(`${pl.domaine} est toujours libre aujourd'hui : seule la réservation le garantit.`, `${pl.domaine} is still free today: only booking guarantees it.`)
    : statut === "adresse_a_choisir" ? L(`${pl.domaine} vient d'être pris : il faudra choisir une autre adresse.`, `${pl.domaine} has just been taken: another address is needed.`)
      : L(`Je n'ai pas pu revérifier ${pl.domaine} aujourd'hui.`, `I could not recheck ${pl.domaine} today.`);
}

const choiceKey = z.enum(KEYS);
const chooseTool: AgentTool<{ key: Key; mix?: Partial<Record<Part, Key>>; name?: string; slogan?: string }> = {
  name: "identity.choose", module: "marque", kind: "write", needsProject: true,
  description: "Étape 1 : enregistre l'identité choisie PAR LE CLIENT (jamais à sa place) comme marque du projet et valide l'étape 1. key = identité de base (A, B, C ou D, parmi celles affichées). mix = éléments pris à une autre identité s'il mélange (le nom de A avec les couleurs de C : key « A », mix {palette: « C »}) ; parties : name, slogan, palette, fonts, tone, logo. name / slogan = sa retouche, reprise mot pour mot. Gratuit.",
  args: z.object({ key: choiceKey, mix: z.object({ name: choiceKey, slogan: choiceKey, palette: choiceKey, fonts: choiceKey, tone: choiceKey, logo: choiceKey }).partial().strict().optional(), name: z.string().min(1).max(60).optional(), slogan: z.string().min(1).max(120).optional() }).strict(),
  run: async (ctx, a) => {
    const p = project(ctx);
    const j = journeyOf(ctx.conversationId);
    const list = j.identities?.list;
    if (!list?.length) return { ok: false, summary: L("Aucune identité proposée pour l'instant.", "No identity proposed yet."), hint: "Lance d'abord identity.propose." };
    // Planches de marque (nouveaux projets) : s'il reste moins de deux planches montrées, le choix attend (accord écrit du
    // propriétaire du 24 novembre 2026 : refusée deux fois, une planche n'est pas montrée et SINA propose de la finir à sa charge).
    const montrees = list.filter((x) => !planchesCachees(j).has(x.key));
    if (list.some((x) => x.board?.planche) && montrees.length < 2) return { ok: false, summary: L("Il reste moins de deux planches montrées : le choix attend. Propose-lui de finir les autres à ta charge (identity.images, images « planche »).", "Fewer than two boards are shown: the choice waits."), hint: "identity.images avec keys = les planches non montrées et images = [« planche »] : à ta charge." };
    if (j.keep.includes("nom") && a.name) return { ok: false, summary: L("Le client garde son nom tel quel : il ne peut pas être changé ici.", "The name is kept as is.") };
    if (j.keep.includes("slogan") && a.slogan) return { ok: false, summary: L("Le client garde son slogan tel quel : il ne peut pas être changé ici.", "The tagline is kept as is.") };
    // Une planche gardée de côté (une image y manque) n'est pas montrée : elle ne se choisit pas (règle du propriétaire :
    // « Jamais une planche incomplète »).
    const cachees = planchesCachees(j);
    const keysShown = list.map((x) => x.key).filter((k) => !cachees.has(k));
    if ([a.key, ...Object.values(a.mix ?? {})].some((k) => k && cachees.has(k))) return { ok: false, summary: L("Cette planche n'est pas encore montrée au client : il lui manque une image. Propose-lui de la finir, avec une carte (son logo : logo.pistes avec planche = cette planche ; la grande scène ou le haut du site : identity.images), ou laisse-le choisir parmi celles qui sont montrées.", "This board is not shown yet: an image is missing."), hint: "Ce qui manque est écrit dans ton contexte : le logo par logo.pistes (planche = cette planche), le reste par identity.images." };
    if (!keysShown.includes(a.key) || Object.values(a.mix ?? {}).some((k) => k && !keysShown.includes(k))) return { ok: false, summary: L(`Cette identité n'est pas dans la proposition affichée (${keysShown.join(", ")}).`, "This identity is not in the displayed proposal.") };
    // Planche en vrai (25 novembre 2026) : une fois la planche de marque faite, le mélange de deux identités n'est plus
    // proposé ; demandé, il est refusé proprement (la planche choisie est refaite telle quelle, à l'identique).
    if (plancheEnVraiActive() && list.some((x) => x.board?.planche?.image) && Object.entries(a.mix ?? {}).some(([, k]) => k && k !== a.key)) return { ok: false, summary: phraseDuMelangeRefuse(), hint: "Le client choisit une planche telle qu'elle est (identity.choose sans mix) ; une retouche de sa marque se fait ensuite avec ses mots." };
    const chosen = mixIdentity(list, a.key, a.mix, { name: a.name, slogan: a.slogan });
    // La planche de marque montre un domaine vérifié avant son dessin : il est revérifié gratuitement au moment du choix.
    const revu = await revoirLeDomaine(ctx.conversationId, list.find((x) => x.key === a.key));
    const others = list.filter((x) => x.key !== a.key);
    const logo = j.keep.includes("logo") ? one<{ id: string }>("SELECT id FROM assets WHERE project_id=? AND role='logo' AND origin='upload' AND deleted_at IS NULL ORDER BY created_at DESC", p.id)?.id : undefined;
    const before = p.brand ? { name: p.brand.name, tagline: p.brand.tagline } : null;
    const brand = brandFromIdentity(p, chosen, j, others, logo);
    saveBrand(p.id, brand);
    const after = loadProject(p.id).brand;
    const verified = !!after && after.name === chosen.name && after.tagline === chosen.slogan && after.palette.primary === chosen.palette.primary;
    const mixed = Object.entries(a.mix ?? {}).filter(([, k]) => k !== a.key).map(([part, k]) => `${part} de ${k}`);
    remember(p.id, { kind: "decision", key: "syna.identite", value: JSON.stringify({ base: a.key, mix: a.mix ?? {}, retouches: { name: a.name, slogan: a.slogan }, identite: chosen }), source: "user" } as any);
    const logoKept = j.keep.includes("logo");
    // Identité réellement changée après les logos ou l'image de marque (audit du 10 novembre 2026) : les logos dessinés
    // avec l'ancien nom, le logo choisi et l'image de marque ne valent plus ; tout repart de l'étape 2.
    const prev = j.identityChoice ? mixIdentity(list, j.identityChoice.key, j.identityChoice.mix as any, j.identityChoice.edits ?? {}) : null;
    const changed = !!prev && (prev.name !== chosen.name || prev.slogan !== chosen.slogan || prev.palette.primary !== chosen.palette.primary || prev.fonts.heading !== chosen.fonts.heading);
    updateJourney(ctx.conversationId, (x) => {
      x.identityChoice = { key: a.key, mix: a.mix ?? {}, ...(a.name || a.slogan ? { edits: { ...(a.name ? { name: a.name } : {}), ...(a.slogan ? { slogan: a.slogan } : {}) } } : {}), at: Date.now() };
      if (!verified) return; // étape validée seulement si la marque est bien relue
      setStep(x, 1, "done");
      if (changed) { x.logos = undefined; x.logoChoice = undefined; x.brandKit = undefined; x.brandFinish = { prepaidMicro: 0 }; }
      // Logo gardé tel quel : pas de nouveaux logos (étape 2 sans objet).
      setStep(x, 2, logoKept ? "skipped" : "todo", logoKept ? "logo gardé par le client" : undefined);
      setStep(x, 3, "todo");
    });
    // Le métier, dit en clair par la marque choisie, remplit aussi son onglet « Activité » s'il est encore vide.
    if (verified) relierLActivite(p.id, ctx.conversationId);
    if (verified && changed && !logoKept) {
      const b2 = loadProject(p.id).brand;
      if (b2) saveBrand(p.id, { ...b2, validated: (b2.validated ?? []).filter((v) => v !== "logo") });
    }
    // La fin de la marque part tout de suite quand l'accord donné pour les identités la couvre déjà ; sinon SINA
    // appelle brand.finish, qui montre son prix.
    // Un nom à lui sur une planche déjà dessinée : son logo porte l'autre nom, il se refait d'abord (sinon la marque finie l'écrirait partout).
    const vieux = verified ? nomAReecrire(ctx) : null;
    const finish = verified && !vieux && !!chosenRoute(journeyOf(ctx.conversationId)) && finishEstimate(journeyOf(ctx.conversationId)).maxMicro === 0 ? startFinish(ctx, {}) : null;
    return {
      ok: verified,
      summary: verified
        ? L(`Identité ${a.key}${mixed.length ? ` (avec ${mixed.join(", ")})` : ""} enregistrée comme marque du projet : « ${chosen.name} » — « ${chosen.slogan} ». ${finish?.jobs ? (enVraiPour(journeyOf(ctx.conversationId)) ? "Je refais maintenant ta planche en vrai, à l'identique : ses images en haute définition, tes logos, tes couleurs et tes polices, puis ta charte ; quelques minutes, déjà compris dans ton accord." : j.siteFirst ? "Je termine ta marque et sa charte. C’est déjà compris dans ton accord." : "Je finis maintenant ta marque (ton logo, l'objet qui le porte, les signes, trois publications, ta charte) : quelques minutes, déjà compris dans ton accord.") : vieux ? L(`Ton logo porte encore « ${vieux.ecrit} » : il se refait avec ton nom avant de finir ta marque.`, "Your logo still carries the previous name: it is redone first.") : "Reste à finir ta marque : appelle brand.finish."}${revu ? ` ${revu}` : ""}`, "Identity saved.")
        : L("La marque n'a pas pu être relue après l'enregistrement.", "Brand could not be verified."),
      ...(finish?.jobs ? { jobs: finish.jobs } : vieux ? { hint: DIRE_LE_VIEUX_LOGO(vieux) } : verified ? { hint: "Appelle maintenant brand.finish (sans argument) : le Studio montre son prix au client s'il n'est pas déjà couvert par son accord." } : {}),
      data: { identite: identityView(chosen), etapeSuivante: logoKept ? 3 : 2 },
      changes: [{ module: "marque", object: "identité de marque", summary: `${chosen.name} — ${chosen.slogan}`, before, after: after ? { name: after.name, tagline: after.tagline, palette: after.palette, fonts: after.fonts } : null, verified }],
    };
  },
};

/**
 * Les images d'une planche que SINA peut refaire : la grande scène et le haut du site. Le logo ne se redessine jamais ici
 * (méthode des graphistes, seule façon de faire) : « un autre logo » passe par logo.autre ou logo.pistes.
 */
const REDO_IMAGES = [...PROPOSAL_SLOTS, "planche"] as unknown as [string, ...string[]];
type ImagesArgs = { keys: Key[]; images: string[]; guidance?: string };
/**
 * Refaire SEULEMENT certaines images d'une ou plusieurs planches (retour du propriétaire du 14 novembre 2026, sur
 * l'essai de la toiletteuse : « c'est à SINA d'y faire, pas à toi ») : la planche, son nom, ses textes et ses autres
 * images ne bougent pas. Le camion ou l'objet qui porte le logo est refait avec le logo gardé ; sans logo gardé, il ne
 * l'est pas. Devis par image refaite, accord du client avant.
 */
/**
 * Seulement les images demandées (propriétaire, 20 novembre 2026 : « j'ai juste demandé de refaire les logos ») : un logo
 * refait seul laisse la maquette du site de sa planche avec l'ancien logo ; elle est refaite pour l'identité choisie, à
 * la fin de la marque (jamais l'ancien logo sur la marque finie : retour du 16 novembre 2026, « c'est pas les bons logos »).
 */
export const redoImages = <T extends string>(images: readonly T[]): T[] => [...new Set(images)];
/**
 * Finir des planches gardées de côté (une image y manque encore après les reprises) : chaque planche demandée l'est, et
 * seules les images qui lui manquent sont refaites. C'est une reprise du travail de SINA, comptée au client avec une
 * carte, comme toute reprise (30 novembre 2026, « c'est sur le compte des clients ») ; la carte dit « finir ta planche ».
 */
export function finirPlanchesGardees(j: Journey, keys: readonly string[], images: readonly string[]): boolean {
  // Lu sur le contenu réel des planches (jamais sur un drapeau posé à leur création : planches d'avant la correction).
  const inc = planchesIncompletes(j);
  return keys.length > 0 && keys.every((k) => { const h = inc.find((x) => x.key === k); return !!h && images.every((s) => h.manque.includes(s)); });
}
const imagesTool: AgentTool<ImagesArgs> = {
  name: "identity.images", module: "marque", kind: "generate", needsProject: true,
  description: "Avant le choix : refait SEULEMENT la grande scène (« hero ») ou le haut du site (« site ») de planches montrées, sans toucher au nom, aux textes ni au logo (logo.autre, logo.pistes). Ses mots dans guidance. Après le choix : brand.finish.",
  args: z.object({ keys: z.array(z.enum(KEYS)).min(1).max(4), images: z.array(z.enum(REDO_IMAGES)).min(1).max(2), guidance: z.string().max(1500).optional() }).strict(),
  estimate: (ctx, a) => {
    const n = redoImages(a.images).length;
    const d = devisDesImages(journeyOf(ctx.conversationId), a.keys, redoImages(a.images));
    const names = (ks: string[]) => ks.map((k) => `« ${journeyOf(ctx.conversationId).identities?.list?.find((x) => x.key === k)?.name ?? k} »`).join(" et ");
    // Tout au compte du client depuis le 30 novembre 2026, une planche à finir comprise ; la borne du Studio ne couvre plus
    // que les pannes techniques.
    const autres = a.keys.filter((k) => !d.aFinir.includes(k));
    const label = !autres.length ? L(`finir ${a.keys.length > 1 ? "tes planches" : "ta planche"} : ${n} image${n > 1 ? "s" : ""} qui manque${n > 1 ? "nt" : ""}`, "finish your board: missing images")
      : d.aFinir.length ? L(`${n} image${n > 1 ? "s" : ""} à refaire sur ${names(autres)} ; ${names(d.aFinir)} finie${d.aFinir.length > 1 ? "s" : ""} aussi`, "images to redo; unfinished boards finished too")
      // La planche de marque se refait d'un bloc : « 1 image à refaire sur 1 planche » ne disait pas que tout y change.
      : redoImages(a.images).includes("planche" as never) ? L(`${a.keys.length > 1 ? "les planches" : "la planche"} ${names([...a.keys])} refaite${a.keys.length > 1 ? "s" : ""} en entier, avec ${a.keys.length > 1 ? "leur nom et leur logo" : "son nom et son logo"}`, `the ${names([...a.keys])} board redone in full`)
      : L(`${n} image${n > 1 ? "s" : ""} à refaire sur ${a.keys.length} planche${a.keys.length > 1 ? "s" : ""}`, `${n} image${n > 1 ? "s" : ""} to redo on ${a.keys.length} board${a.keys.length > 1 ? "s" : ""}`);
    return { maxMicro: d.maxMicro, ...(d.probableMicro ? { probableMicro: d.probableMicro } : {}), studioMaxMicro: d.studioMaxMicro, studioProbableMicro: d.studioProbableMicro, label };
  },
  run: (ctx, a) => {
    const p = project(ctx);
    const j = journeyOf(ctx.conversationId);
    const list = j.identities?.list ?? [];
    // Toujours dans l'ordre des identités (A, B, C), quel que soit l'ordre donné par SINA.
    const keys = dansLOrdre(a.keys).filter((k) => list.some((x) => x.key === k && !!x.board));
    if (!keys.length) return { ok: false, summary: L("Il n'y a pas encore de planche à reprendre.", "There is no board to redo yet."), hint: "Les images se refont sur des planches déjà montrées (identity.propose d'abord)." };
    if (pendingJob(p.id, SINA_BRAND_JOB)) return { ok: false, summary: L("Une création de marque est déjà en cours : attends-la.", "A brand job is already running.") };
    const vieux = j.identityChoice && a.images.includes("planche") && keys.includes(j.identityChoice.key) ? nomAReecrire(ctx) : null;
    if (vieux) return { ok: false, internal: true, summary: `Sa planche se refait après son logo. ${DIRE_LE_VIEUX_LOGO(vieux)}` };
    const images = redoImages(a.images);
    const d = devisDesImages(j, keys, images);
    const job = enqueue({
      userId: ctx.user.id, projectId: p.id, type: SINA_BRAND_JOB, label: L(`Images refaites sur ${keys.length} planche${keys.length > 1 ? "s" : ""} (SINA)`, `Board images redone (SINA)`),
      payload: { projectId: p.id, conversationId: ctx.conversationId, capMicro: d.maxMicro, studioCapMicro: d.studioMaxMicro, count: routeCountOfProject(p.id), imagesOnly: true, images: true, redo: keys, slots: images, ...(a.guidance ? { guidance: a.guidance } : {}) },
      maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:brand-images:${keys.join("")}:${images.join("+")}`,
    });
    return {
      ok: true, jobs: [job.id], data: { planches: keys, images },
      summary: L(`Je refais ${images.length} image${images.length > 1 ? "s" : ""} sur ${keys.map((k) => `« ${list.find((x) => x.key === k)?.name ?? k} »`).join(" et ")} (quelques minutes) ; le reste des planches ne bouge pas.`, "Redoing the board images."),
    };
  },
};

/**
 * Le devis d'une reprise d'images de planches. Depuis le 30 novembre 2026 (« c'est sur le compte des clients »), tout est
 * compté au client, une planche à finir (une image y manque) comprise, reprises comprises (`reprises-comptees.ts`) ;
 * `studio` vaut toujours faux. `aFinir` : les planches à finir, pour la carte (« finir ta planche ») ; `client` : toutes.
 */
export function devisDesImages(j: Journey, keys: readonly string[], images: readonly string[]): { maxMicro: number; probableMicro?: number; studioMaxMicro: number; studioProbableMicro: number; studio: boolean; client: string[]; aFinir: string[] } {
  // La planche de marque (nouveaux projets) se refait entière, avec son propre devis (les valeurs du métier sont reprises).
  const quote = (n: number): ChainQuote => {
    // Sans autre image que la planche, rien d'autre à compter : une liste vide se lisait « toutes les images » (2 € annoncés pour 0,40 €).
    const autres = images.filter((s) => s !== "planche"), q: ChainQuote = autres.length ? boardImagesQuote(n, undefined, autres as never, []) : { maxMicro: 0, probableMicro: 0, repriseMicro: 0, repriseProbableMicro: 0 };
    if (!images.includes("planche") || !n) return q;
    const d = devisDesPlanchesDeMarque(n);
    return { maxMicro: q.maxMicro + d.maxMicro, probableMicro: (q.probableMicro ?? 0) + d.probableMicro, repriseMicro: (q.repriseMicro ?? 0) + d.repriseMicro, repriseProbableMicro: (q.repriseProbableMicro ?? 0) + d.repriseProbableMicro };
  };
  const aFinir = keys.filter((k) => finirPlanchesGardees(j, [k], images));
  const q = quote(keys.length), pc = deuxPlafonds(q, false);
  return { maxMicro: q.maxMicro, ...(q.probableMicro ? { probableMicro: q.probableMicro } : {}), ...pc, studio: false, client: [...keys], aFinir };
}

/**
 * Les deux plafonds d'un devis de la marque (23 novembre 2026) : la borne du Studio (deux essais de chaque image avec sa
 * relecture ; plus le premier passage entier pour une ancienne tâche entièrement à sa charge), et son coût probable.
 * Depuis le 30 novembre 2026, les reprises de qualité sont comptées au client, dans son prix (`reprises-comptees.ts`) :
 * la borne ne couvre plus que les pannes techniques. Jamais montrés au client : il ne voit que son prix.
 */
export function deuxPlafonds(q: ChainQuote, studio: boolean): { studioMaxMicro: number; studioProbableMicro: number } {
  return { studioMaxMicro: borneDuStudio(q.maxMicro, studio, q.repriseMicro), studioProbableMicro: probableDuStudio(q.probableMicro ?? q.maxMicro, studio, q.repriseProbableMicro) };
}

/** Images de la marque finie que le client peut faire refaire. */
const FINISH_REDO = [...CREATED_SLOTS, "produits", ...[1, 2, 3].map((n) => `produit-${n}`), ...[1, 2, 3, 4, 5, 6].map((n) => `reference-${n}`)] as unknown as [string, ...string[]];
type FinishArgs = { relancer?: boolean; redo?: string[]; guidance?: string };

/**
 * Devis de la fin de marque : gratuit quand l'accord donné pour les identités la couvre déjà (premier choix, identité
 * prise telle quelle) ; sinon le prix des images à créer, moins ce qui était déjà couvert.
 */
export function finishEstimate(j: Journey, a: FinishArgs = {}): { maxMicro: number; probableMicro?: number; slots: ImageSlot[] } {
  // La planche en vrai : son devis, moins ce que l'accord de l'étape couvre déjà.
  if (enVraiPour(j) && !a.redo?.length) {
    const d = avecSaPlanche(j, devisDeLaPlancheEnVrai([], !!j.siteFirst)), prepaid = j.brandFinish?.prepaidMicro ?? 0;
    return prepaid >= d.maxMicro ? { maxMicro: 0, slots: [] } : { maxMicro: d.maxMicro - prepaid, probableMicro: Math.max(1, d.probableMicro - prepaid), slots: [] };
  }
  const slots = finishSlots(j, a.redo as ImageSlot[] | undefined);
  if (!slots.length && (a.redo?.length || !plancheAuVieuxLogo(chosenRoute(j)))) return { maxMicro: 0, slots };
  // Planche de marque : la grande scène de la fin est déjà comptée dans l'accord de l'étape (`sceneDeLaFin`).
  const scene = !a.redo?.length && slots.includes("hero") && !!chosenRoute(j)?.board.planche ? sceneDeLaFin(!!j.siteFirst).maxMicro : 0;
  const q = a.redo?.length ? finishQuote(slots, undefined) : avecSaPlanche(j, slots.length ? { ...RIEN_A_PAYER, ...finishQuote(slots, undefined) } : RIEN_A_PAYER), prepaid = a.redo?.length ? 0 : (j.brandFinish?.prepaidMicro ?? 0) + scene;
  if (prepaid >= q.maxMicro) return { maxMicro: 0, slots };
  return { maxMicro: q.maxMicro - prepaid, ...(q.probableMicro ? { probableMicro: Math.max(1, q.probableMicro - prepaid) } : {}), slots };
}

/** Un autre logo posé depuis sa planche : elle se refait d'abord avec lui, comprise dans le même prix. */
type Somme = { maxMicro: number; probableMicro: number; repriseMicro: number; repriseProbableMicro: number; studioMaxMicro: number };
const RIEN_A_PAYER: Somme = { maxMicro: 0, probableMicro: 0, repriseMicro: 0, repriseProbableMicro: 0, studioMaxMicro: 0 };
function avecSaPlanche<T extends Somme>(j: Journey, d: T): T {
  if (!plancheAuVieuxLogo(chosenRoute(j))) return d;
  const p = devisDesPlanchesDeMarque(1);
  return { ...d, maxMicro: d.maxMicro + p.maxMicro, probableMicro: d.probableMicro + p.probableMicro, repriseMicro: d.repriseMicro + p.repriseMicro, repriseProbableMicro: d.repriseProbableMicro + p.repriseProbableMicro, studioMaxMicro: d.studioMaxMicro + p.studioMaxMicro };
}
/** Le logo de l'identité choisie porte un autre nom que sa marque : finir la marque l'écrirait partout. */
const nomAReecrire = (ctx: ToolContext) => { const p = project(ctx); return logoAuVieuxNom(p.id, journeyOf(ctx.conversationId), p.brand); };

/** La fin de marque passe-t-elle par la planche en vrai ? Réglage allumé, planche de marque choisie, logo du Studio. */
export const enVraiPour = (j: Journey): boolean => plancheEnVraiActive() && !j.keep.includes("logo") && !!chosenRoute(j)?.board.planche?.image;
/** Le nombre de produits imaginés de la planche en vrai à refaire avec ses photos (0 sans planche en vrai ou sans photo). */
export const produitsEnVraiARefaire = (j: Journey, projectId: string): number => (photosDuProduitIds(projectId, 1).length ? produitsImagines(j.plancheEnVrai).length : 0);
/**
 * SEULEMENT CES IMAGES de sa planche en vrai (23 décembre 2026) : « refais la grande image » annonçait le prix d'une image, puis refaisait
 * la planche entière. null : la demande n'est pas celle-là (rien à refaire, ses photos de produits, ou une marque d'avant la planche en vrai).
 */
function imagesDeSaPlanche(j: Journey, a: FinishArgs): { cases: NomElement[] } | { refus: string } | null {
  if (!a.redo?.length || a.redo.includes("produits") || !enVraiPour(j)) return null;
  if (!j.plancheEnVrai?.inventaire) return { refus: "Sa planche n'est pas encore faite en haute définition : finis-la d'abord (brand.finish sans redo), ses images se refont ensuite une par une." };
  const cases = casesDemandees(a.redo, j.plancheEnVrai);
  return cases.length ? { cases } : { refus: `Rien de ce nom sur sa planche. Ses images : ${j.plancheEnVrai.elements.map((e) => `${e.element} (${libelleDeLElement(e.element)})`).join(", ")}. Son logo se change avec logo.ameliorer, logo.autre ou logo.couleurs.` };
}
/** Leurs noms, comme dans l'onglet de sa marque, sans les dimensions (« Ouverture du site »). */
const nomsDesImages = (l: readonly NomElement[]) => l.map((n) => `« ${libelleDeLElement(n).replace(/ \([^)]*\)$/, "")} »`).join(", ").replace(/, (?=[^,]*$)/, ` ${L("et", "and")} `);
/** Met en file la fin de marque (une seule à la fois). */
function startFinish(ctx: ToolContext, a: FinishArgs): { jobs?: string[]; refused?: string } {
  const p = project(ctx), j = journeyOf(ctx.conversationId);
  if (pendingJob(p.id, SINA_BRAND_JOB)) return { refused: L("Ta marque est déjà en cours de création : attends-la.", "Your brand is already being created.") };
  if (j.siteFirst && a.redo?.some((s) => s.startsWith("post"))) return { refused: L("Les publications se créent dans l’Atelier, à ta demande.", "Create social posts in the Atelier on request.") };
  // Les produits de la planche en vrai refaits avec ses photos : leur propre carte, sur son budget.
  if (a.redo?.includes("produits")) {
    const n = produitsEnVraiARefaire(j, p.id);
    if (!n) return { refused: L("Je n'ai aucun produit imaginé à refaire avec tes photos.", "No imagined product to redo with your photos.") };
    const d = devisDesProduitsEnVrai(n);
    const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_BRAND_JOB, label: L("Tes produits refaits avec tes photos (SINA)", "Your products redone with your photos (SINA)"),
      payload: { projectId: p.id, conversationId: ctx.conversationId, capMicro: d.maxMicro, studioCapMicro: d.studioMaxMicro, count: routeCountOfProject(p.id), finish: true, enVraiProduits: true },
      maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:brand-envrai-produits:${j.plancheEnVrai?.at ?? 0}` });
    return { jobs: [job.id] };
  }
  const seules = imagesDeSaPlanche(j, a);
  if (seules && "refus" in seules) return { refused: seules.refus };
  if (seules) {
    const d = devisDesImagesEnVrai(seules.cases);
    const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_BRAND_JOB, label: L(`Ta planche : ${nomsDesImages(seules.cases)} (SINA)`, `Your board: ${nomsDesImages(seules.cases)} (SINA)`),
      payload: { projectId: p.id, conversationId: ctx.conversationId, capMicro: d.maxMicro, studioCapMicro: d.studioMaxMicro, count: routeCountOfProject(p.id), finish: true, enVraiCases: seules.cases, ...(a.guidance ? { guidance: a.guidance } : {}) },
      maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:brand-envrai-cases:${seules.cases.join("+")}:${j.plancheEnVrai?.at ?? 0}` });
    return { jobs: [job.id] };
  }
  // Ce qui porte un logo qui manquait (posé depuis par la méthode des graphistes) : une reprise, comptée au client avec
  // sa carte depuis le 30 novembre 2026 (seules les images qui portent le logo sont refaites).
  const logoPose = !!j.brandFinish?.studio && !a.redo?.length && !a.relancer;
  const slots = finishSlots(j, a.redo as ImageSlot[] | undefined);
  const enVrai = enVraiPour(j) && !a.redo?.length, dv = enVrai ? avecSaPlanche(j, devisDeLaPlancheEnVrai([], !!j.siteFirst)) : null;
  const fq = dv ? { maxMicro: dv.maxMicro, probableMicro: dv.probableMicro, repriseMicro: dv.repriseMicro, repriseProbableMicro: dv.repriseProbableMicro } : a.redo?.length ? finishQuote(slots, undefined) : slots.length || plancheAuVieuxLogo(chosenRoute(j)) ? avecSaPlanche(j, slots.length ? { ...RIEN_A_PAYER, ...finishQuote(slots, undefined) } : RIEN_A_PAYER) : null;
  const cap = Math.max(1, fq ? fq.maxMicro : 1);
  const job = enqueue({
    userId: ctx.user.id, projectId: p.id, type: SINA_BRAND_JOB, label: L("Ta marque complète (SINA)", "Your complete brand (SINA)"),
    payload: { projectId: p.id, conversationId: ctx.conversationId, capMicro: cap, studioCapMicro: dv ? dv.studioMaxMicro : deuxPlafonds(fq ?? { maxMicro: cap }, false).studioMaxMicro, count: routeCountOfProject(p.id), finish: true, siteFirst: !!j.siteFirst, ...(enVrai ? { enVrai: true } : {}), ...(a.redo?.length || logoPose ? { slots } : {}), ...(a.guidance ? { guidance: a.guidance } : {}) },
    maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:brand-finish:${(a.redo ?? []).join("+")}:${j.identityChoice?.at ?? 0}${logoPose ? `:logo:${j.brandFinish?.images?.logo?.id ?? ""}` : ""}`,
  });
  updateJourney(ctx.conversationId, (x) => { if (x.brandFinish) x.brandFinish.prepaidMicro = 0; if (x.steps[2]?.status !== "skipped") setStep(x, 2, "doing"); });
  return { jobs: [job.id] };
}

const finishTool: AgentTool<FinishArgs> = {
  name: "brand.finish", module: "marque", kind: "generate", needsProject: true,
  description: "Après le choix de l'identité : finit la marque du client, ou en refait une image. Sans argument : crée ce qui manque (l'objet qui porte le logo, les signes et ce qui porte un logo changé), adopte son logo (fond retiré, déclinaisons), prépare sa charte ; compris dans son accord s'il a pris une identité telle quelle. Un autre logo : logo.autre ou logo.pistes, jamais ici. redo : seulement ces images de sa planche, refaites avec ses mots (guidance), rien d'autre ne bouge : « hero » (la grande), « site », « object » (l'emballage), un produit, une référence ; « produits » : tous, d'après ses photos. Ses publications se font à part. Payant quand ce n'est pas déjà couvert : le Studio montre le prix avant." + RELANCER_LIGNE,
  args: z.object({ redo: z.array(z.enum(FINISH_REDO)).min(1).max(7).optional(), guidance: z.string().max(1500).optional(), relancer: z.boolean().optional() }).strict(),
  estimate: (ctx, a) => {
    if (a?.relancer) { const c = marqueCoupee(project(ctx).id); if (!c) throw new RefusInterne("Aucune création de marque arrêtée en route à relancer : lance-la sans relancer."); return relanceMarqueQuote(c); }
    const j = journeyOf(ctx.conversationId);
    // La planche en vrai : ses produits imaginés refaits avec les photos qu'il vient d'envoyer, sur son budget.
    if (a?.redo?.includes("produits")) { const n = produitsEnVraiARefaire(j, project(ctx).id); if (!n) throw new RefusInterne("Aucun produit imaginé à refaire avec ses photos (il faut sa planche en vrai et au moins une photo de son produit)."); const d = devisDesProduitsEnVrai(n); return { maxMicro: d.maxMicro, probableMicro: d.probableMicro, label: L(`refaire ${n} produit${n > 1 ? "s" : ""} de ta planche avec tes photos`, "redo your board's products with your photos") }; }
    const seules = imagesDeSaPlanche(j, a ?? {});
    if (seules && "refus" in seules) throw new RefusInterne(seules.refus);
    if (seules) { const d = devisDesImagesEnVrai(seules.cases); return { maxMicro: d.maxMicro, probableMicro: d.probableMicro, studioMaxMicro: d.studioMaxMicro, label: L(`${nomsDesImages(seules.cases)} à refaire sur ta planche ; le reste ne bouge pas`, `redo ${nomsDesImages(seules.cases)} on your board; the rest stays`) }; }
    const e = finishEstimate(j, a);
    // Le logo manque à la marque finie : il se fait par la méthode des graphistes (logo.pistes), jamais ici.
    if (j.brandFinish?.manque?.includes("logo")) throw new RefusInterne("Il manque son logo : il se fait par la méthode des graphistes, avec une carte (logo.pistes avec planche = son identité, puis logo.autre avec l'esquisse qu'il choisit) ; ensuite brand.finish refait ce qui le porte.");
    const vieux = a.redo?.length ? null : nomAReecrire(ctx);
    if (vieux) throw new RefusInterne(`${DIRE_LE_VIEUX_LOGO(vieux)} Ensuite logo.autre pose le logo refait, puis brand.finish finit la marque.`);
    if (j.brandFinish?.studio && !a.redo?.length) { const fq = finishQuote(e.slots, undefined); return { maxMicro: e.maxMicro, ...(e.probableMicro ? { probableMicro: e.probableMicro } : {}), ...deuxPlafonds(fq, false), label: L("finir ta marque : ce qui porte ton logo, refait avec lui", "finish your brand: what carries your logo") }; }
    return { maxMicro: e.maxMicro, ...(e.probableMicro ? { probableMicro: e.probableMicro } : {}), label: a.redo?.length ? L(`${e.slots.length} image${e.slots.length > 1 ? "s" : ""} de ta marque à refaire`, "brand images to redo") : L("ta marque complète", "your complete brand") };
  },
  run: (ctx, a) => {
    if (a.relancer) return relanceMarque(ctx);
    const j = journeyOf(ctx.conversationId);
    if (j.steps[1]?.status !== "done" || !j.identityChoice) return { ok: false, summary: L("L'identité doit être choisie avant de finir la marque.", "Choose the identity first."), hint: "Le client choisit d'abord une identité (identity.choose)." };
    if (j.steps[3]?.status === "done" && !a.redo?.length) return { ok: false, summary: L("La marque est déjà validée.", "The brand is already validated.") };
    const r = startFinish(ctx, a);
    if (!r.jobs) return { ok: false, summary: r.refused! };
    return { ok: true, jobs: r.jobs, summary: a.redo?.length ? L("Je refais ce que tu m'as demandé (quelques minutes) ; le reste de ta marque ne bouge pas.", "Redoing what you asked.") : L(j.siteFirst ? "Je termine ton logo, ses déclinaisons et ta charte. Cela prend quelques minutes." : "Je finis ta marque (quelques minutes) : ton logo, l'objet qui le porte, les signes, trois publications et ta charte.", "Finishing your brand.") };
  },
};

export const identityTools: AgentTool[] = [proposeTool, chooseTool, imagesTool, finishTool];
