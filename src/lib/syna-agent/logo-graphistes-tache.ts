/**
 * La tâche de fond de la méthode des graphistes (`syna.logo.graphistes`) : une recherche (la première, ou « d'autres
 * pistes »), ou les finalisations des esquisses choisies. Chaque image est rangée dans la bibliothèque du client avec ce
 * qui a servi à la faire (le texte envoyé, le modèle, l'identifiant de requête, la consommation). Une esquisse refusée
 * n'y est jamais rangée comme une image montrable.
 *
 * La première recherche part d'identity.nom (ou d'identity.propose quand le client garde son nom) ; quand chaque esquisse
 * choisie a son logo relu, les planches partent (`lancerLesPlanches`), couvertes par l'accord de l'étape. Une fois les
 * planches faites (anciens projets compris), une recherche ou une finalisation vise UNE planche (`planche`) : le logo fini
 * y est posé tel quel (`poserSurLaPlanche`). `studio` : la planche n'a pas son logo, la finir est à la charge du Studio.
 */
import { z } from "zod";
import { PermanentError, UserFacingError, enqueue, pendingJob, type JobContext } from "../jobs";
import { routeCountOfProject, SINA_BRAND_JOB } from "./brand-chain";
import { L } from "../i18n-server";
import { loadProject } from "../projects";
import sharp from "sharp";
import { assetData, getAsset, saveAsset } from "../library";
import { lightLogo, logoDetoure, manqueDeLaPlanche } from "./brand-images";
import { nameKindsFor } from "./identities";
import { journeyOf, setStep, updateJourney } from "./journey";
import { planOfProject } from "../plan-gates";
import { retoucherLesCouleurs } from "./logo-finalisation";
import { couleursDuLogo } from "./couleurs-du-logo";
import { aLaChargeDuStudio } from "../billing";
import { phraseVoulue } from "./phrase-sous-le-nom";
import { nomPourLaPlanche, plancheAuVieuxLogo, plancheDuLogo } from "./planche-qui-suit";
import { ameliorerLesLogos, dejaFini } from "./logo-ameliore";
import { ESQUISSES_MONTREES, REMPLACEMENTS_MAX } from "./esquisses";
import { ecrireLeMetier, esquissesAChoisir, graphistesDeps, phraseDuLogoNonConstruit, uneFinalisation, uneRecherche, vraisAppels, type EtatGraphistes, type GraphistesAi, type LogoFini } from "./logo-graphistes";

export const LOGO_GRAPHISTES_JOB = "syna.logo.graphistes";

/**
 * La proposition des phrases, en une phrase et sans question (24 novembre 2026 au soir, le propriétaire : « si le client
 * veux le slogan de la 5 et le logo 1, sina doit pouvoir le faire »). Jamais une question sur le contenu du logo.
 */
export const PROPOSITION_DES_PHRASES = () => L(
  "Tu peux combiner librement : le logo d'une esquisse avec la phrase d'une autre, sans phrase, ou avec ta propre phrase, que je reprendrai mot pour mot.",
  "You can mix freely: the logo of one sketch with the line of another, no line, or your own line, which I will keep word for word.",
);

const Payload = z.object({
  projectId: z.string(), conversationId: z.string(),
  phase: z.enum(["recherche", "pistes", "finalisation", "couleurs", "amelioration"]),
  /** La retouche des couleurs : le logo fini (son numéro d'esquisse) et la demande du client, ses mots. */
  numero: z.number().int().min(1).optional(), demande: z.string().min(1).max(600).optional(),
  /** Un défaut constaté par SINA sur le logo à améliorer, dit à part des mots du client. */
  defaut: z.string().min(1).max(300).optional(),
  /** Le nom choisi par le client (point 0), pour la première recherche ; ou celui que porte sa marque, quand elle s'est rebaptisée depuis ses logos. */
  nom: z.string().min(1).max(60).optional(),
  numeros: z.array(z.number().int().min(1)).max(4).optional(),
  /** L'amélioration d'un logo aimé : le nombre d'essais différents par logo (`demande` : ses mots, `numeros` : lesquels). */
  versions: z.number().int().min(1).max(3).optional(),
  capMicro: z.number().min(0), studioCapMicro: z.number().min(0).optional(),
  /** La part de l'accord de l'étape « La marque » réservée aux finalisations (posée par identity.nom, point 0). */
  finalisationsAccordees: z.number().min(0).optional(),
  /** Une fois les planches faites : la planche qui reçoit le logo (sa recherche se fait pour son nom). */
  planche: z.enum(["A", "B", "C", "D"]).optional(),
  /** Sa planche refaite avec ce logo, comprise dans la même carte (`devisDesPlanchesDeMarque`) : elle part dès que le logo est posé. */
  plancheMicro: z.number().min(0).optional(), plancheStudioMicro: z.number().min(0).optional(),
  /** Une planche à qui il manque son logo : la finir est une reprise du travail de SINA, à la charge du Studio. */
  studio: z.boolean().optional(),
});
export type PayloadGraphistes = z.infer<typeof Payload>;

const activiteDu = (j: ReturnType<typeof journeyOf>, positionnement?: string) => (j.start.offer?.status === "answered" ? j.start.offer.value : "") || positionnement || "";

export async function runLogoGraphistesJob(ctx: JobContext) {
  const a = Payload.parse(ctx.payload);
  // Finir une planche à qui il manque son logo : toute la tâche à la charge du Studio, jamais au budget du client.
  return a.studio ? aLaChargeDuStudio(() => tacheDuLogo(ctx, a)) : tacheDuLogo(ctx, a);
}

async function tacheDuLogo(ctx: JobContext, a: PayloadGraphistes) {
  const p = loadProject(a.projectId);
  const who = { userId: p.userId, projectId: p.id };
  const ai: GraphistesAi = graphistesDeps.ai ? graphistesDeps.ai(ctx.job.id) : vraisAppels({ ...who, jobId: ctx.job.id, capMicro: a.capMicro, studioCapMicro: a.studioCapMicro ?? 0 });
  const j = journeyOf(a.conversationId);
  const accordPlanche = a.plancheMicro ? { capMicro: a.plancheMicro, ...(a.plancheStudioMicro != null ? { studioCapMicro: a.plancheStudioMicro } : {}) } : undefined;
  if (a.phase === "finalisation") return finaliserLesChoix(ai, who, a.conversationId, a.numeros ?? j.graphistes?.choix ?? [], a.planche ?? j.graphistes?.planche, accordPlanche);
  if (a.phase === "couleurs") return retoucherUnLogo(ai, who, a.conversationId, a.numero ?? 0, a.demande ?? "", accordPlanche);
  if (a.phase === "amelioration") return ameliorerLesLogos(ai, who, a.conversationId, { numeros: a.numeros ?? [], demande: a.demande ?? "", ...(a.defaut ? { defaut: a.defaut } : {}), versions: a.versions ?? 1, ...(a.nom ? { nom: a.nom } : {}) });
  const avant = j.graphistes;
  if (a.phase === "pistes" && !avant?.metier) throw new UserFacingError(L("Il n'y a pas encore d'esquisses : rien n'a été décompté.", "There are no sketches yet: nothing was charged."));
  const nom = avant?.nom ?? a.nom ?? p.brand?.name ?? "";
  if (!nom.trim()) throw new UserFacingError(L("Le nom de la marque n'est pas encore choisi : rien n'a été décompté.", "The brand name is not chosen yet: nothing was charged."));
  let metier = avant?.metier;
  if (!metier) {
    const m = await ecrireLeMetier(ai, { nom, activite: activiteDu(j, p.brand?.positioning), kind: nameKindsFor(j) });
    if (!m.ok) throw new UserFacingError(L(`Je n'ai pas réussi à écrire ton métier en mots simples (${m.raison}).`, "I could not write your trade in plain words."));
    metier = m.metier;
  }
  const recherche = (avant?.recherches ?? 0) + 1;
  const depart = (avant?.esquisses.at(-1)?.numero ?? 0) + 1;
  const eviter = [...new Set([...(j.pistesExaminees ?? []), ...(avant?.esquisses ?? []).map((e) => e.piste).filter(Boolean)])];
  const r = await uneRecherche(ai, { nom, metier, depart, eviter, recherche });
  // Jamais moins de 12 esquisses correctes montrées (25 novembre 2026, « jamais au grand jamais on propose une planche de
  // logo sans les 12 logos fait correctement ») : une recherche incomplète (borne des remplacements atteinte, panne,
  // plafond) s'arrête en erreur visible au Studio ; rien n'est enregistré ni montré au client.
  if (!r.complete) throw new PermanentError(`Recherche du logo incomplète : ${r.correctesDesLesPlanches} esquisse(s) correcte(s) sur ${ESQUISSES_MONTREES} au premier tour, ${r.tours} tour(s) de remplacement (borne : ${REMPLACEMENTS_MAX}) ; rien n'est montré au client. ${r.notes.slice(-3).join(" ; ")}`.slice(0, 900));
  // Les planches, rangées pour le diagnostic (jamais montrées) avec leur reçu ; les esquisses gardées, montrables.
  const planches = await Promise.all(r.planches.map(async (pl) => {
    const asset = await saveAsset({ ...who, data: pl.png, name: `recherche-${recherche}-${pl.modele}.png`, mime: "image/png", role: "logo-recherche", origin: "generated", status: "ready", meta: { graphistes: { recherche, modele: pl.modele, texteEnvoye: pl.texteEnvoye, requestId: pl.requestId, usage: pl.usage, coutMicro: pl.coutMicro } } });
    return { modele: pl.modele, recherche, tour: 1, assetId: asset.id, texteEnvoye: pl.texteEnvoye, requestId: pl.requestId, coutMicro: pl.coutMicro };
  }));
  const esquisses = await Promise.all(r.esquisses.map(async (e) => {
    const asset = await saveAsset({ ...who, data: e.png, name: `esquisse-${e.numero}.png`, mime: "image/png", role: "logo-esquisse", origin: "generated", status: "ready", meta: { graphistes: { numero: e.numero, modele: e.modele, piste: e.piste, recherche, tour: e.tour, requestId: e.requestId, ...(e.phrase ? { phrase: e.phrase } : {}) } } });
    // La phrase sous le nom reste avec l'esquisse (mot pour mot, et si elle est proposable telle quelle).
    return { numero: e.numero, assetId: asset.id, modele: e.modele, piste: e.piste, tour: e.tour, recherche, requestId: e.requestId, ...(e.phrase ? { phrase: e.phrase } : {}), ...(avant?.nomDuDepart ? { nom } : {}) };
  }));
  const toutes = [...(avant?.esquisses ?? []), ...esquisses];
  const contact = toutes.length ? await (await import("./esquisses")).plancheContact(toutes.map((e) => ({ numero: e.numero, png: assetData(getAsset(e.assetId)!) }))) : null;
  const contactAsset = contact ? await saveAsset({ ...who, data: contact, name: "esquisses-numerotees.png", mime: "image/png", role: "logo-esquisses", origin: "generated", status: "ready", meta: { graphistes: { contact: true } } } as never) : null;
  const planche = a.planche ?? avant?.planche;
  const etat: EtatGraphistes = {
    // Pour une seule planche, une seule esquisse se choisit (elle devient son logo).
    nom, ...(avant?.nomDuDepart ? { nomDuDepart: avant.nomDuDepart } : {}), metier, max: planche ? 1 : esquissesAChoisir(planOfProject(p.id)), ...(planche ? { planche } : {}), esquisses: toutes, refusees: (avant?.refusees ?? 0) + r.refusees.length,
    ...(contactAsset ? { contactAssetId: contactAsset.id } : {}),
    planches: [...(avant?.planches ?? []), ...planches, ...r.manquees.filter((m) => m.modele !== "relecture").map((m) => ({ modele: m.modele, recherche, tour: 1, texteEnvoye: "", requestId: null, coutMicro: null, manquee: m.raison }))],
    recherches: recherche, ...(avant?.choix ? { choix: avant.choix } : {}), ...(avant?.logos ? { logos: avant.logos } : {}), ...(avant?.phrases ? { phrases: avant.phrases } : {}),
    ...((avant?.finalisationsAccordees ?? a.finalisationsAccordees) != null ? { finalisationsAccordees: avant?.finalisationsAccordees ?? a.finalisationsAccordees } : {}),
    notes: [...(avant?.notes ?? []), ...r.notes].slice(-40), at: Date.now(),
  };
  updateJourney(a.conversationId, (x) => {
    x.graphistes = etat;
    x.pistesExaminees = [...new Set([...eviter, ...(r.pistesLues ?? []), ...esquisses.map((e) => e.piste).filter(Boolean)])];
  });
  const nouvelles = esquisses.length;
  return {
    esquisses: nouvelles, total: toutes.length, refusees: r.refusees.length, reprise: r.reprise, manquees: r.manquees.map((m) => m.modele),
    // Le vrai résultat de la recherche : combien des 12 étaient correctes dès les deux planches, combien remplacées.
    correctes: r.correctesDesLesPlanches, remplacees: r.remplacees.length,
    notice: nouvelles
      ? [L(`${nouvelles} esquisse${nouvelles > 1 ? "s" : ""} ${recherche > 1 ? "de plus " : ""}prête${nouvelles > 1 ? "s" : ""}, numérotée${nouvelles > 1 ? "s" : ""}.`, `${nouvelles} sketch(es) ready.`),
        // Les petites phrases sous le nom donnent des idées de slogan : SINA le propose en une phrase, sans question.
        ...(toutes.some((e) => e.phrase?.ok) ? [PROPOSITION_DES_PHRASES()] : [])].join(" ")
      : L("Aucune esquisse n'a passé ma relecture : rien ne t'est montré.", "No sketch passed my review."),
  };
}

/** Les finalisations des esquisses choisies, dans l'ordre de leurs numéros. Un logo refusé deux fois n'est pas gardé. */
async function finaliserLesChoix(ai: GraphistesAi, who: { userId: string; projectId: string }, cid: string, numeros: number[], planche?: string, accordPlanche?: { capMicro: number; studioCapMicro?: number }) {
  const etat = journeyOf(cid).graphistes;
  if (!etat?.metier || !numeros.length) throw new UserFacingError(L("Aucune esquisse choisie : rien n'a été décompté.", "No sketch chosen: nothing was charged."));
  const logos: LogoFini[] = [...(etat.logos ?? [])];
  const dits: string[] = [];
  for (const numero of [...new Set(numeros)].sort((x, y) => x - y)) {
    const e = etat.esquisses.find((x) => x.numero === numero);
    const data = e ? assetData(getAsset(e.assetId)!) : null;
    if (!e || !data) { dits.push(L(`L'esquisse ${numero} n'est plus là.`, `Sketch ${numero} is gone.`)); continue; }
    // La phrase sous le nom choisie par le client pour ce logo (absente : la règle d'avant).
    const phrase = phraseVoulue(etat.phrases?.[String(numero)]);
    // Un logo amélioré à sa demande est déjà fini et relu : le choisir ne le refait pas et ne se repaie pas.
    if (dejaFini(logos.find((l) => l.numero === numero), phrase)) continue;
    const f = await uneFinalisation(ai, { nom: etat.nom, metier: etat.metier.metier, esquisse: data, numero, detourer: (png) => logoDetoure(png), ...(phrase ? { phrase } : {}) });
    const sans = logos.filter((l) => l.numero !== numero);
    if (!f.ok) {
      sans.push({ numero, ok: false, raison: f.raison, essais: f.essais.length });
      dits.push(phraseDuLogoNonConstruit(numero, etat.esquisses.map((x) => x.numero).filter((n) => !numeros.includes(n))));
      logos.splice(0, logos.length, ...sans);
      continue;
    }
    const recu = f.recus.at(-1) ?? null;
    const logo = await saveAsset({ ...who, data: f.logo, name: `logo-esquisse-${numero}.png`, mime: "image/png", role: "brand-board", origin: "generated", status: "ready", meta: { graphistes: { numero, texteEnvoye: f.texte, ideeCentrale: f.essais.at(-1)?.ideeCentrale, recu, essais: f.essais.length, palette: f.palette } } });
    const detoure = await saveAsset({ ...who, data: f.detoure, name: `logo-esquisse-${numero}-sans-fond.png`, mime: "image/png", role: "brand-board", origin: "generated", status: "ready", meta: { graphistes: { numero, sansFond: true, de: logo.id } } });
    sans.push({ numero, ok: true, assetId: logo.id, detoureAssetId: detoure.id, texte: f.texte, ideeCentrale: f.essais.at(-1)?.ideeCentrale, ...(f.palette ? { palette: f.palette } : {}), essais: f.essais.length });
    logos.splice(0, logos.length, ...sans);
  }
  const deja = new Set((etat.logos ?? []).filter((l) => l.ok).map((l) => l.numero)), neufs = logos.filter((l) => l.ok && !deja.has(l.numero)).length;
  updateJourney(cid, (x) => {
    if (x.graphistes) x.graphistes = { ...x.graphistes, logos, at: Date.now() };
    // Un logo fini sur l'accord de l'étape n'est couvert qu'une fois ; pour une seule planche, il a eu sa propre carte.
    if (x.accordGraphistes && !planche) x.accordGraphistes.logosFinis = (x.accordGraphistes.logosFinis ?? 0) + neufs;
  });
  const faits = logos.filter((l) => l.ok && numeros.includes(l.numero)).length;
  // Les planches sont déjà faites : le logo fini se pose sur la planche visée, tel quel.
  if (planche && journeyOf(cid).identities?.list.some((x) => x.key === planche)) {
    const l = logos.find((y) => y.ok && y.assetId && y.detoureAssetId && numeros.includes(y.numero));
    const { pose, job: refaite } = l ? await poserEtRefaire(who, cid, planche, l.assetId!, l.detoureAssetId!, accordPlanche) : { pose: null, job: null };
    return { logos: faits, ...(refaite ? { planchesJob: refaite } : {}), notice: [pose ? refaite ? L(`Le logo de « ${pose} » est fini et relu. Je refais maintenant ta planche avec lui.`, "The logo is finished and reviewed. Now redoing your board with it.") : L(`Le logo est posé sur la planche « ${pose} », relu.`, "The logo is on the board, reviewed.") : "", ...dits].filter(Boolean).join(" ") || L("Aucun logo n'a passé ma relecture.", "No logo passed my review.") };
  }
  const planches = lancerLesPlanches(who, cid);
  return { logos: faits, ...(planches ? { planchesJob: planches } : {}), notice: [L(`${faits} logo${faits > 1 ? "s" : ""} fini${faits > 1 ? "s" : ""}, relu${faits > 1 ? "s" : ""}.`, `${faits} finished logo(s).`), ...(planches ? [L("Je prépare maintenant tes identités, chacune avec son logo.", "Now preparing your identities, each with its logo.")] : []), ...dits].join(" ") };
}

/**
 * Quand chaque esquisse choisie a son logo fini et relu : les planches partent, couvertes par l'accord de l'étape « La
 * marque ». Ses 2, 3 ou 4 identités partagent le nom choisi, chacune avec son propre logo, dans l'ordre des numéros.
 * Rien ne part s'il manque un logo (SINA propose une autre esquisse) ou sans accord enregistré.
 */
export function lancerLesPlanches(who: { userId: string; projectId: string }, cid: string): string | null {
  const j = journeyOf(cid), acc = j.accordGraphistes, e = j.graphistes;
  const choix = [...(e?.choix ?? [])].sort((x, y) => x - y);
  if (!acc || acc.planchesLancees || !e || choix.length < 2 || j.identities?.list.length || pendingJob(who.projectId, SINA_BRAND_JOB)) return null;
  const logos = choix.map((n) => e.logos?.find((l) => l.numero === n && l.ok && l.assetId));
  if (logos.some((l) => !l)) return null;
  const garde = j.keep.includes("nom");
  const job = enqueue({
    userId: who.userId, projectId: who.projectId, type: SINA_BRAND_JOB, label: L(`${choix.length} identités de marque (SINA)`, `${choix.length} brand identities (SINA)`),
    payload: { projectId: who.projectId, conversationId: cid, capMicro: acc.planchesMicro, ...(acc.planchesStudioMicro != null ? { studioCapMicro: acc.planchesStudioMicro } : {}), count: choix.length, ...(garde ? {} : { names: choix.map(() => e.nom) }), logosGraphistes: logos.map((l) => ({ assetId: l!.assetId!, ...(l!.palette ? { palette: l!.palette } : {}) })), plancheDeMarque: true, ...(j.nomsDeLaMarque?.atelier ? { atelier: j.nomsDeLaMarque.atelier } : {}) },
    maxAttempts: 1, idempotencyKey: `syna:${cid}:planches:${choix.join("-")}:${logos.map((l) => l!.assetId).join("-")}`,
  });
  updateJourney(cid, (x) => { if (x.accordGraphistes) x.accordGraphistes.planchesLancees = job.id; });
  return job.id;
}

/**
 * Le logo fini posé sur une planche déjà faite (ancien projet, ou « un autre logo » une fois les planches faites) : il
 * devient son logo, avec sa version sans fond et sa version claire (gratuites, sans IA). Ce qui porte l'ancien logo (le
 * haut du site) est noté à refaire ; après le choix, la marque finie refait ce qui le porte (brand.finish). Rend le nom de
 * la planche, ou null.
 */
export async function poserSurLaPlanche(who: { userId: string; projectId: string }, cid: string, key: string, logoId: string, detoureId: string): Promise<string | null> {
  const x = journeyOf(cid).identities?.list.find((y) => y.key === key);
  const logo = getAsset(logoId), detoure = getAsset(detoureId);
  if (!x || !logo || !detoure) return null;
  const dims = async (id: string) => { const m = await sharp(assetData(getAsset(id)!)).metadata().catch(() => ({ width: 1024, height: 1024 })); return { id, w: m.width ?? 1024, h: m.height ?? 1024 }; };
  const clair = await saveAsset({ ...who, data: await lightLogo(assetData(detoure)), name: `logo-${key}-clair.png`, mime: "image/png", role: "brand-board", origin: "generated", status: "ready", meta: { synaBoard: { key, slot: "markDark", name: x.name, from: logoId } } });
  const images = { logo: await dims(logoId), mark: await dims(detoureId), markDark: await dims(clair.id) };
  updateJourney(cid, (y) => {
    const id = y.identities;
    if (!id) return;
    id.list = id.list.map((o) => (o.key === key && o.board ? { ...o, board: { ...o.board, images: { ...(o.board.images ?? {}), ...images } } } : o)) as typeof id.list;
    // Le haut du site montre encore l'ancien logo (ou aucun) : il est refait avec celui-ci.
    if (id.list.find((o) => o.key === key)?.board?.images?.site) id.siteAncienLogo = [...new Set([...(id.siteAncienLogo ?? []), key])];
    const inc = (id.incompletes ?? []).map((z) => (z.key === key ? { ...z, manque: manqueDeLaPlanche(id.list.find((o) => o.key === key)!, y.keep.includes("logo")) as string[] } : z)).filter((z) => z.manque.length);
    if (inc.length) id.incompletes = inc; else delete id.incompletes;
    id.at = Date.now();
    // Après le choix : la marque finie prend ce logo, et ce qui le porte est refait avec lui (brand.finish).
    const c = y.identityChoice;
    if (c && (c.mix?.logo ?? c.key) === key) {
      if (y.brandFinish?.images) y.brandFinish.images = { ...y.brandFinish.images, ...images };
      if (y.brandFinish?.manque?.includes("logo")) { delete y.brandFinish.manque; y.brandFinish.studio = true; }
      if (y.steps[3]?.status === "done" || y.steps[3]?.status === "review") setStep(y, 3, "todo"); // datée : son verrou ne la retient plus (verrous.ts)
    }
  });
  // Le nom d'aujourd'hui : sa marque a pu en changer depuis cette planche.
  return nomPourLaPlanche(journeyOf(cid), key) ?? x.name;
}

/** Sa planche est une image : le logo posé, elle se refait avec lui sous la même carte. Jamais deux logos différents sur la même marque. */
async function poserEtRefaire(who: { userId: string; projectId: string }, cid: string, planche: string, logoId: string, detoureId: string, accord?: { capMicro: number; studioCapMicro?: number }): Promise<{ pose: string | null; job: string | null }> {
  const pose = await poserSurLaPlanche(who, cid, planche, logoId, detoureId);
  if (!pose || !accord || !plancheAuVieuxLogo(journeyOf(cid).identities!.list.find((x) => x.key === planche) as never) || pendingJob(who.projectId, SINA_BRAND_JOB)) return { pose, job: null };
  return { pose, job: enqueue({
    userId: who.userId, projectId: who.projectId, type: SINA_BRAND_JOB, label: L("Ta planche refaite avec ton logo (SINA)", "Your board redone with your logo (SINA)"),
    payload: { projectId: who.projectId, conversationId: cid, ...accord, count: routeCountOfProject(who.projectId), imagesOnly: true, images: true, redo: [planche], slots: ["planche"] },
    maxAttempts: 1, idempotencyKey: `syna:${cid}:planche-refaite:${planche}:${logoId}`,
  }).id };
}

/** La retouche des couleurs d'un logo fini, sur la demande du client (sur son budget). Déjà posé sur une planche, il l'y remplace. */
async function retoucherUnLogo(ai: GraphistesAi, who: { userId: string; projectId: string }, cid: string, numero: number, demande: string, accordPlanche?: { capMicro: number; studioCapMicro?: number }) {
  const etat = journeyOf(cid).graphistes, l = etat?.logos?.find((x) => x.numero === numero && x.ok && x.assetId);
  const surLaPlanche = plancheDuLogo(journeyOf(cid), numero);
  if (!etat?.metier || !l?.assetId || !demande.trim()) throw new UserFacingError(L("Ce logo n'est pas encore fini : rien n'a été décompté.", "This logo is not finished yet: nothing was charged."));
  const data = assetData(getAsset(l.assetId)!);
  // La phrase choisie par le client pour ce logo : la retouche ne la dit jamais « inventée ».
  const phrase = phraseVoulue(etat.phrases?.[String(numero)]);
  const f = await retoucherLesCouleurs({
    rediger: async () => { throw new Error("aucun texte à écrire pour une retouche"); },
    finaliser: async (logo, t, tour) => (await ai.finaliser(logo, t, `e${numero}-couleurs-${tour}-${Date.now()}`)).png,
    relire: (logo, avant, d, tour) => ai.relireLogo(logo, avant, d, `e${numero}-couleurs-relecture-${tour}`),
    detourer: (png) => logoDetoure(png),
  }, { nom: etat.nom, metier: etat.metier.metier, logo: data, demande, ...(phrase ? { phrase } : {}) });
  if (!f.ok) return { logos: 0, notice: L(`Je n'ai pas réussi à changer les couleurs de ce logo sans l'abîmer (${f.raison}) : je garde celui d'avant.`, "I could not recolour this logo cleanly: I keep the previous one.") };
  const palette = (await couleursDuLogo(f.detoure).catch(() => null))?.palette;
  const logo = await saveAsset({ ...who, data: f.logo, name: `logo-esquisse-${numero}-couleurs.png`, mime: "image/png", role: "brand-board", origin: "generated", status: "ready", meta: { graphistes: { numero, texteEnvoye: f.texte, retouche: demande, palette } } });
  const detoure = await saveAsset({ ...who, data: f.detoure, name: `logo-esquisse-${numero}-couleurs-sans-fond.png`, mime: "image/png", role: "brand-board", origin: "generated", status: "ready", meta: { graphistes: { numero, sansFond: true, de: logo.id } } });
  updateJourney(cid, (x) => { if (x.graphistes?.logos) x.graphistes.logos = x.graphistes.logos.map((y) => (y.numero === numero ? { ...y, assetId: logo.id, detoureAssetId: detoure.id, texte: f.texte, ...(palette ? { palette } : {}) } : y)); });
  const { pose, job } = surLaPlanche ? await poserEtRefaire(who, cid, surLaPlanche, logo.id, detoure.id, accordPlanche) : { pose: null, job: null };
  return { logos: 1, ...(job ? { planchesJob: job } : {}), notice: job ? L(`Les couleurs du logo de « ${pose} » sont changées, relues. Je refais maintenant ta planche avec lui.`, "Your logo colours are changed, reviewed. Now redoing your board with it.") : L("Les couleurs de ton logo sont changées, relues.", "Your logo colours are changed, reviewed.") };
}
