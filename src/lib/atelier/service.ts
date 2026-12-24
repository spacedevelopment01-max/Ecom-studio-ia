/**
 * L'ATELIER DE CRÉATION, CÔTÉ SERVEUR : ce que l'écran affiche (outils ouverts, prix de chaque geste en pourcentage du
 * budget du mois, plafond des vidéos, conditions, modèles prêts, « Mes créations »), et les garde-fous d'entrée
 * appliqués avant tout devis. Aucun appel payant ici : la modération d'OpenAI est gratuite, tout le reste est local.
 */
import { HttpError } from "../auth";
import { all, logError, now, one, run } from "../db";
import { L } from "../i18n-server";
import { assetData, assetMeta, getAsset } from "../library";
import { moderation } from "./moderation";
import { marquerVerifiee, PhotoDeCoteError, verificationDe } from "./verification-photos";
import { mediaModel } from "../ai/media-models";
import { mediaStatus, typicalCostMicro } from "../ai/media-routing";
import { priceFor, priceValid } from "../ai/config";
import { pctBaseFor } from "../ai/budget-pct";
import { formatPctShort, pctOfBudget } from "../budget-pct";
import { palette } from "../engine/images";
import { loadProject, type Project } from "../projects";
import { GESTES, LOT_MAX, gestePour } from "./gestes";
import { outil, outilsPour, type GesteId } from "./outils";
import { plafondTexte, prixTexte, SOUS_LE_PRIX } from "./prix";
import { demandeChiffree, prixDeLaDemande } from "../image-v2/native-edit-approval";
import { prixDUneScene } from "../image-v2/native-approval";
import { devisVideoGuidee } from "../video-v2/guided-quote";
import { accordValide, CONDITIONS, CONDITIONS_VERSION, controlePersonnes, modererEntree, PHRASE_ACCORD, type AccordPersonne } from "./garde-fous";
import { MODES, conseilOutil } from "./conseil";
import { modelesPour, pourUnMetier } from "./modeles-images";
import { GESTES_CAMERA, gesteAuMontage, gesteDuModele, modelesVideosPour, reglagesDuModele, type ModeleVideo } from "./modeles-videos";
import { safeCamera } from "../video-v2/melange";
import { mesCreations, nonServies, phraseNonServies } from "./journal";
import { plafondDuProjet } from "../videos-du-mois";
import { peopleAllowed } from "../people-policy";
import { vraisPixelsActifs } from "./scene";
import { photoQuiManqueALAtelier, photosDuCatalogue, photosDuMetier, photosDuProduit, produitsMontrables, vueDePhoto } from "./produits";
import { photoQuiManque } from "../video-v2/three-scenes";
import { getSetting } from "../settings";
import { raisonPourLeClient } from "../ai/phrase-pour-le-client";
import { ELEVENLABS_BRANCHE, ELEVENLABS_RAISON, musiqueAtelier, nomMusique } from "./musique";

const lang = (): "fr" | "en" => L("fr", "en") as "fr" | "en";

/** Un outil de l'atelier est-il ouvert (clé du fournisseur et accord de l'administration) ? */
export function outilOuvert(id: string): boolean {
  const o = outil(id), m = o ? mediaModel(o.provider, o.model) : null;
  if (!m) return false;
  try {
    const st = mediaStatus(m);
    return st.usable && st.enabled;
  } catch {
    return false;
  }
}

/** Un outil sans tarif connu ne s'ouvrira jamais (aucun prix à annoncer) : l'atelier ne le montre pas. */
const outilOuvrable = (id: string): boolean => { const o = outil(id), t = o ? priceFor(o.provider, o.model) : null; return !!t && priceValid(t); };
/** Les outils d'un geste, comme l'écran et SINA les montrent. Une vidéo n'en a pas : le client choisit un modèle de vidéo. */
export const outilsDuGeste = (geste: GesteId) => outilsPour(geste, outilOuvert, { ouvrable: outilOuvrable });

/** La photo sur laquelle le bouton donne son prix : la première photo de produit du client, sinon un portrait. */
function photoType(projectId: string): { w: number; h: number } {
  const a = one<{ width: number | null; height: number | null }>("SELECT width, height FROM assets WHERE project_id = ? AND deleted_at IS NULL AND kind = 'image' AND origin IN ('upload','site') AND role IN ('original','packshot','product') AND width > 0 AND height > 0 ORDER BY created_at LIMIT 1", projectId);
  return a?.width && a.height ? { w: a.width, h: a.height } : { w: 1080, h: 1350 };
}

/**
 * Le prix d'un geste sur son bouton, AVANT que le client ait choisi sa photo ou écrit son décor : le coût probable du devis
 * lui-même (même demande, même taille, même relecture), jamais une grille à part. La carte d'accord redonne ensuite celui de
 * sa photo. null : prix inconnu.
 */
export function prixDuGeste(userId: string, projectId: string, geste: GesteId, outilId: string, o: { nombre?: number } = {}): { totalMicro: number; texte: string } | null {
  const x = outil(outilId), m = x ? mediaModel(x.provider, x.model) : null;
  if (!x || !m || GESTES[geste].kind !== "image") return null;
  const route = { provider: x.provider, model: x.model };
  let unit: number | null = null;
  try {
    unit = (geste === "scene" ? prixDUneScene(loadProject(projectId)) : prixDeLaDemande(route, demandeChiffree({ geste: geste as Exclude<GesteId, "scene" | "video">, instruction: GESTES[geste].demande?.exemple[0] ?? "" }, photoType(projectId), route)))?.estimateMicro ?? null;
  } catch { /* tarifs à reconfirmer : le devis le dira ; le bouton garde l'ordre de grandeur du catalogue */ }
  unit ??= typicalCostMicro(m);
  if (unit == null) return null;
  const totalMicro = Math.round(unit * Math.max(1, Math.round(o.nombre ?? 1)));
  return { totalMicro, texte: prixTexte(totalMicro, pctBaseFor(userId, projectId), lang()) };
}

/**
 * Le prix d'un modèle de vidéo : le devis de la vidéo guidée qu'il ouvre (une seule façon de calculer, la même que la
 * page de réglage et que SINA). `prix` : le coût probable, seul chiffre montré ; `auPlus` : toujours vide depuis le
 * 26 novembre 2026 (« Il faut arrêter de montrer des plafond aussi haut ça va faire peur aux clients ») : la borne haute
 * reste en coulisses, dans `capMicro` ; `raison` : pourquoi il n'est pas ouvert. Le modèle gratuit (avant-après) n'a pas de devis.
 */
/** Pourquoi une vidéo n'est pas ouverte, dit par SINA : jamais une clé ni un nom de modèle (l'administrateur, lui, lit le détail). */
function raisonDeLAtelier(raison: string | null | undefined, userId: string, lg: "fr" | "en"): string | null {
  const u = one<{ role: string }>("SELECT role FROM users WHERE id = ?", userId);
  const dite = raisonPourLeClient(raison, u, "videos");
  if (!dite || dite === raison?.trim()) return dite;
  return lg === "fr" ? "Les vidéos créées par l'IA sont en pause au Studio. Rien n'est compté ; l'avant-après et les montages avec les images déjà là restent ouverts, gratuitement." : "AI-made videos are paused at the Studio. You're charged nothing; the before-after and edits from your images stay open, for free.";
}

export function prixModeleVideo(userId: string, p: Project, m: ModeleVideo): { estimateMicro: number; capMicro: number; prix: string | null; auPlus: string | null; outil: string | null; raison: string | null; planSur: string | null; dureeS: number; secondesFilmees: number } {
  const lg = lang();
  if (m.sansIa) return { estimateMicro: 0, capMicro: 0, prix: lg === "fr" ? "Gratuit" : "Free", auPlus: null, outil: null, raison: null, planSur: null, dureeS: m.dureeS, secondesFilmees: 0 };
  const reglages = reglagesDuModele(m);
  // Le premier produit qui a sa photo, comme sur la page de réglage : il ne ferme pas les vidéos d'une boutique parce qu'un autre n'en a pas.
  const produit = produitsMontrables(p)[0];
  let q: ReturnType<typeof devisVideoGuidee>;
  // Quoi qu'il arrive au devis de CETTE vidéo (un modèle arrêté, un tarif manquant), elle seule le dit : l'onglet reste ouvert.
  try { q = devisVideoGuidee(p, { ...reglages, subject: produit ? { kind: "product", key: produit.key } : null, request: m.scene }); }
  catch (e) {
    logError("atelier:devis-video", e as Error, { userId, projectId: p.id, details: { modele: m.id } });
    return { estimateMicro: 0, capMicro: 0, prix: null, auPlus: null, outil: null, raison: raisonDeLAtelier((e as Error).message, userId, lg) ?? L("Le prix de cette vidéo ne se calcule pas pour l'instant : rien n'est lancé. Le reste de l'atelier reste ouvert.", "This video's price can't be worked out right now: nothing is started. The rest of the workshop stays open."), planSur: null, dureeS: reglages.totalS, secondesFilmees: 0 };
  }
  // La durée montrée est celle du devis (ce qui est vraiment fait et compté), jamais le nombre écrit dans le modèle :
  // un seul plan filmé dure ce que l'outil filme (Veo 3.1 Lite : 6 s) ; plusieurs plans, ou le plan sûr sans modèle
  // vidéo (rien n'est filmé), durent ce que dure la vidéo montée.
  const secondesFilmees = q.generatedSeconds ?? 0;
  const dureeS = secondesFilmees > 0 && reglages.scenes === 1 ? secondesFilmees : reglages.totalS;
  if (!q.allowed) return { estimateMicro: 0, capMicro: 0, prix: null, auPlus: null, outil: null, raison: raisonDeLAtelier(q.reason, userId, lg), planSur: null, dureeS, secondesFilmees };
  const base = pctBaseFor(userId, p.id), route = q.routes?.clip;
  // Sans modèle vidéo utilisable : le plan sûr (vrai produit détouré, caméra au montage), dit au client en clair.
  return { estimateMicro: q.estimateMicro, capMicro: q.capMicro, prix: q.estimateMicro > 0 ? prixTexte(q.estimateMicro, base, lg) : lg === "fr" ? "Gratuit" : "Free", auPlus: null, outil: route ? `${route.provider}:${route.model}` : null, raison: null, planSur: q.planSur ?? null, dureeS, secondesFilmees };
}

export const conditionsAcceptees = (userId: string) => !!one("SELECT 1 FROM atelier_conditions WHERE user_id = ? AND version = ?", userId, CONDITIONS_VERSION);
export function accepterConditions(userId: string) {
  run("INSERT OR IGNORE INTO atelier_conditions (user_id, version, accepted_at) VALUES (?,?,?)", userId, CONDITIONS_VERSION, now());
}

/** Accord écrit de la personne montrée sur une photo du client, gardé avec la photo (preuve datée). */
export function accordPersonne(projectId: string, assetId: string, a: Omit<AccordPersonne, "at">): AccordPersonne {
  const asset = getAsset(assetId);
  if (!asset || asset.project_id !== projectId || asset.deleted_at || !["upload", "site"].includes(asset.origin)) throw new HttpError(404, L("Photo introuvable : l'accord se donne sur une photo importée dans le projet.", "Photo not found: consent is given on a photo you provided."));
  const accord = { ...a, nom: a.nom.trim().slice(0, 120), phrase: a.phrase.trim().slice(0, 300), at: now() };
  if (!accordValide(accord)) throw new HttpError(400, L(`L'accord doit porter le nom de la personne et la phrase recopiée : « ${PHRASE_ACCORD[0]} »`, `The consent must carry the person's name and the copied sentence: "${PHRASE_ACCORD[1]}"`));
  const meta = { ...assetMeta(asset), hasPerson: true, peopleConsent: true, peopleConsentProof: accord };
  run("UPDATE assets SET meta = ? WHERE id = ?", JSON.stringify(meta), assetId);
  return accord;
}

/** La photo porte-t-elle l'accord écrit de la personne montrée ? */
export function photoAvecAccord(projectId: string, assetId?: string | null): boolean {
  if (!assetId) return false;
  const a = getAsset(assetId);
  if (!a || a.project_id !== projectId) return false;
  return accordValide(assetMeta<{ peopleConsentProof?: AccordPersonne }>(a).peopleConsentProof);
}

/** La vérification gratuite d'OpenAI, remplaçable dans les essais (jamais d'appel réel dans les tests). */
export { appelModeration, remplacerModeration } from "./moderation";

/**
 * Les garde-fous d'entrée, avant tout devis de l'atelier : conditions acceptées, demande et photo vérifiées par la
 * modération, une personne seulement avec l'accord du client. Lève une erreur claire quand c'est refusé.
 * `personneExclue` : rien ne sera montré de la personne nommée (elle est à retirer, ou il a choisi « Faire sans personne »).
 */
export async function gardeFousAtelier(userId: string, projectId: string, o: { texte?: string | null; assetId?: string | null; personneAssetId?: string | null; personneExclue?: boolean }) {
  if (!conditionsAcceptees(userId)) throw new HttpError(409, L("Lisez et acceptez d'abord les règles de l'atelier, une seule fois.", "First read and accept the workshop rules, just once."), "atelier_conditions");
  // La règle du projet, la même que SINA (`people-policy.ts`) : le bouton « Autoriser des personnes », ou une photo de la personne.
  const personnes = o.personneExclue ? null : controlePersonnes(o.texte ?? "", peopleAllowed(projectId) || photoAvecAccord(projectId, o.personneAssetId ?? o.assetId ?? null), lang());
  if (personnes) throw new HttpError(400, personnes, "atelier_personne");
  const images: { mime: string; base64: string }[] = [];
  const a = o.assetId ? getAsset(o.assetId) : null;
  // Une photo refusée à son dépôt ne sert jamais ; une photo gardée de côté est revérifiée ici avec la demande.
  if (a) { const v = verificationDe(assetMeta(a)); if (v?.etat === "refusee") throw new PhotoDeCoteError(v); }
  // Seules les photos déposées par le client passent par la modération (les images créées l'ont déjà été).
  if (a && ["upload", "site", "link"].includes(a.origin) && /^image\//.test(a.mime)) {
    const sharp = (await import("sharp")).default;
    const small = await sharp(assetData(a)).rotate().resize(768, 768, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
    images.push({ mime: "image/jpeg", base64: small.toString("base64") });
  }
  const v = await modererEntree({ texte: o.texte ?? null, images }, moderation, lang());
  if (!v.ok) throw new HttpError(400, v.raison, "atelier_moderation");
  // La photo vient d'être vérifiée avec la demande : si elle était gardée de côté faute de vérification, elle sert.
  if (a && images.length) marquerVerifiee(a.id);
}

/** Ce que l'écran de l'atelier affiche (aucun appel payant). */
export function etatAtelier(userId: string, p: Project) {
  const lg = lang();
  const base = pctBaseFor(userId, p.id);
  const montrables = produitsMontrables(p), lot = photosDuCatalogue(p).length;
  const gestes = (Object.keys(GESTES) as GesteId[]).map((g) => {
    const montres = outilsDuGeste(g), outils = montres.map((o) => {
      // « Tout mon catalogue » : le prix de toutes ses photos, pas celui d'une seule.
      const prix = o.disponible ? prixDuGeste(userId, p.id, g, o.id, { nombre: g === "lot" ? lot : 1 }) : null;
      return { id: o.id, nom: o.nom, mieux: o.mieux, disponible: o.disponible, conseille: o.conseille, redessine: o.redessine, prixMicro: prix?.totalMicro ?? null, prix: prix?.texte ?? null, prixCourt: prix ? prixCourt(prix.totalMicro, base, lg) : null };
    });
    const services = p.business === "services", x = gestePour(g, services);
    return { id: g, nom: x.nom, aide: x.aide, kind: x.kind, demande: x.demande ?? null, outils, conseil: x.kind === "video" ? null : conseilOutil(g, montres, lg, services) };
  });
  const creations = mesCreations(p.id);
  const dorment = nonServies(creations);
  const plafond = plafondDuProjet(p.id);
  const pal = palette(p);
  const musique = musiqueAtelier(p as never);
  return {
    modes: MODES,
    conditions: { acceptees: conditionsAcceptees(userId), version: CONDITIONS_VERSION, texte: CONDITIONS },
    phraseAccord: PHRASE_ACCORD,
    sousLePrix: SOUS_LE_PRIX,
    baseConnue: !!base,
    gestes,
    lotMax: LOT_MAX,
    /** Combien de photos « tout mon catalogue » traiterait : son prix est celui de toutes. */
    lotPhotos: lot,
    plafondVideos: { ...plafond, phrase: plafondTexte(plafond, lg) },
    modelesImages: (p.business === "services" ? pourUnMetier : <T,>(x: T) => x)(modelesPour(new Date(), { offreSaisie: false }).map(({ date: _d, mois: _m, ...m }) => m)),
    modelesVideos: modelesVideosPour(p.business === "services").map((m) => {
      const d = prixModeleVideo(userId, p, m), camera = gesteDuModele(m, { photoDuDos: false });
      // Le mouvement montré est celui que la vidéo aura : rien de filmé, c'est celui que le Studio donne à la photo.
      return { ...m, geste: d.planSur ? gesteAuMontage(safeCamera(camera.camera)) : camera.id, dureeAffichee: d.dureeS, secondesFilmees: d.secondesFilmees, outil: d.outil, gratuit: !!m.sansIa, prix: d.prix, prixCourt: m.sansIa ? d.prix : d.prix && d.estimateMicro > 0 ? prixCourt(d.estimateMicro, base, lg) : d.prix, auPlus: d.auPlus, raison: d.raison, /** Fermé faute de photo du produit (et pas pour une autre raison, un forfait par exemple). */ photoManque: !!d.raison && d.raison === photoQuiManque(p), planSur: d.planSur, estimateMicro: d.estimateMicro, capMicro: d.capMicro };
    }),
    gestesCamera: GESTES_CAMERA.map(({ id, nom }) => ({ id, nom })),
    musique: { style: musique.style, nom: nomMusique(musique.style, lg), elevenlabs: ELEVENLABS_BRANCHE, raison: ELEVENLABS_RAISON },
    couleurs: [pal.primary, pal.accent, pal.dark],
    vraisPixels: vraisPixelsActifs(getSetting),
    creations: creations.map((c) => ({ ...c, outil: nomOutil(c.outil, lg), cout: c.costMicro > 0 ? prixTexte(c.costMicro, base, lg) : lg === "fr" ? "gratuit" : "free" })),
    nonServies: { n: dorment.length, phrase: phraseNonServies(dorment.length, lg) },
    // Pour la présentation seulement (aucun appel) : le nom du produit, ses vraies photos et les créations en cours.
    produit: { nom: nomDuProduit(p), services: p.business === "services" },
    // Un métier de services : les photos mêmes que ses vidéos animent (ses réalisations et son lieu, pas seulement un produit).
    photosProduit: p.business === "services" ? photosDuMetier(p.id, 8).flatMap((x) => { const a = getAsset(x); return a ? [vueDePhoto(a)] : []; }) : photosDuProduit(p.id),
    // Les produits à montrer, chacun avec sa photo (le premier est proposé), et ce qui manque quand aucun n'en a.
    produits: montrables.map((x) => ({ key: x.key, nom: x.nom, ...vueDePhoto(getAsset(x.photoId)!) })),
    photoManquante: photoQuiManqueALAtelier(p),
    enCours: creationsEnCours(p.id),
  };
}

/**
 * La forme courte d'un prix pour une étiquette (« ≈ 1,8 % »), tirée du MÊME coût que `prixTexte` ; null quand la base
 * du budget est inconnue (l'écran garde alors la phrase entière).
 */
export function prixCourt(micro: number, baseMicro: number | null | undefined, lg: "fr" | "en"): string | null {
  const pct = pctOfBudget(micro, baseMicro);
  return pct == null ? null : formatPctShort(pct, lg);
}

/** Le nom montré en grand : la marque d'un métier de services, le produit d'une boutique tel que le client l'a donné ou validé. Un nom long garde sa tête, jamais un mot coupé. */
export function nomDuProduit(p: Pick<Project, "product" | "brand" | "business">): string | null {
  if (p.business === "services") return p.brand?.name?.trim() || null;
  const n = (p.product?.name ?? "").replace(/\s+/g, " ").trim();
  if (!n || p.product?.nameStatus === "unknown") return null;
  if (n.length <= 48) return n;
  const tete = n.split(/\s*[,:;(|·–—]\s*/)[0].trim();
  if (tete.length >= 4 && tete.length <= 48) return tete;
  return tete.slice(0, 49).replace(/\s+\S*$/, "").replace(/(?:\s+(?:de|du|des|d'|la|le|les|l'|et|ou|à|au|aux|en|pour|avec|sans|sur))+$/i, "") || null;
}

/** Les vraies photos de produit du client et celles de son catalogue (jamais une image créée) : `produits.ts`. */
export { photosDuCatalogue, photosDuProduit } from "./produits";

/**
 * Les créations de l'atelier en cours (retouches, scènes, avant-après, vidéos et leur scénario) : l'avancement est celui de la
 * tâche, jamais un chiffre inventé ; `progress` est null tant que la tâche n'en a donné aucun. Une vidéo de la vidéo guidée n'est
 * de l'atelier que si elle vient d'un de ses modèles. L'image montrée derrière est la photo dont la création part : celle du produit choisi.
 */
export function creationsEnCours(projectId: string): { id: string; kind: "image" | "video"; scenario?: true; progress: number | null; sourceUrl: string | null }[] {
  const rows = all<{ id: string; type: string; progress: number; payload: string }>("SELECT id, type, progress, payload FROM jobs WHERE project_id = ? AND status IN ('queued','running') AND type IN ('image.edit','image.v2','atelier.avant-apres','video.scenes','video.scenario') ORDER BY created_at DESC LIMIT 12", projectId);
  return rows.flatMap((r) => {
    let pl: { assetId?: string; avant?: string; request?: { atelier?: { produit?: string }; modele?: string; subject?: { key?: string }; sceneImages?: ({ assetId?: string } | null)[] } } = {};
    try { pl = JSON.parse(r.payload || "{}"); } catch { /* charge illisible : on garde la tâche sans image */ }
    const video = r.type.startsWith("video."), kind = video || r.type === "atelier.avant-apres" ? "video" as const : "image" as const;
    if ((r.type === "image.v2" && !pl.request?.atelier) || (video && !pl.request?.modele)) return [];
    const produit = video ? pl.request?.subject?.key : pl.request?.atelier?.produit;
    const saPhoto = () => { const p = loadProject(projectId); if (p.business === "services") return video ? photosDuMetier(projectId, 1)[0] : undefined; const l = produitsMontrables(p); return (l.find((x) => x.key === produit || x.nom === produit) ?? l[0])?.photoId; };
    const src = r.type === "atelier.avant-apres" ? pl.avant : r.type === "image.edit" ? pl.assetId : pl.request?.sceneImages?.find((x) => x?.assetId)?.assetId ?? saPhoto();
    const a = src ? getAsset(src) : null;
    return [{ id: r.id, kind, ...(r.type === "video.scenario" ? { scenario: true as const } : {}), progress: r.progress > 0 && r.progress < 1 ? r.progress : null, sourceUrl: a && a.project_id === projectId && !a.deleted_at ? `/api/files/${a.id}` : null }];
  }).slice(0, 6);
}

/** Le nom de l'outil montré au client (jamais l'identifiant technique). */
export function nomOutil(id: string, lg: "fr" | "en"): string {
  const o = outil(id);
  if (o) return o.nom[lg === "fr" ? 0 : 1];
  if (id === "studio:photo-animee") return lg === "fr" ? "Photo animée par le Studio" : "Photo animated by the Studio";
  const provider = id.split(":")[0];
  const noms: Record<string, [string, string]> = { studio: ["Le Studio (montage gratuit)", "The Studio (free edit)"], "studio-video": ["Vidéo guidée du Studio", "Studio guided video"], openai: ["L'outil habituel de SINA", "SINA's usual tool"] };
  // Un outil hors de la liste (ancienne création) : un mot simple, jamais le nom d'une société.
  return (noms[provider] ?? ["Un autre outil", "Another tool"])[lg === "fr" ? 0 : 1];
}
