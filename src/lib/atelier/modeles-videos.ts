/**
 * LES VIDÉOS POUR VENDRE (rapport 10, point 10 et partie 2) : huit modèles prêts et douze gestes de caméra nommés en
 * français. Une seule façon de faire : un modèle remplit la demande de la vidéo guidée du Studio (`video-v2/
 * three-scenes.ts`) — image fixe créée et relue d'abord, puis le mouvement, chaque plan filmé relu, musique composée par
 * le Studio, logo à la fin — avec le même devis et le même accord qu'aujourd'hui. Tant qu'aucun modèle vidéo n'est branché,
 * rien n'est filmé : le Studio anime les vraies photos, et chaque carte le dit avant le clic (`pourLInstant`).
 *
 * Garde-fous du propriétaire :
 *  - jamais de personne, jamais de mains : « Le déballage » se fait SANS MAINS, la boîte s'ouvre seule ;
 *  - « L'avant et l'après » n'invente jamais l'« après » : aucun modèle vidéo, seulement deux vraies photos du client
 *    montées par le Studio (gratuit) ;
 *  - « Le produit qui tourne » : le dos du produit n'existe pas sur une seule photo ; sans photo du dos, la caméra reste
 *    devant (l'IA n'invente pas ce qu'elle ne voit pas) ;
 *  - « L'offre du moment » : seulement une offre saisie par le client, aucune urgence inventée.
 * Module pur.
 */
import type { CameraMove } from "../video-v2/types";
import type { T2 } from "./outils";

export type GesteCamera = {
  id: string; nom: T2; /** Phrase du mouvement pour le modèle vidéo (anglais). */ consigne: string; camera: CameraMove;
  /** Le plan finit là où il a commencé : l'image de départ sert alors aussi d'image de fin, et le produit exact revient à l'arrivée. */
  revient?: true;
};

export const GESTES_CAMERA: GesteCamera[] = [
  { id: "tour", nom: ["Tour autour du produit", "Orbit around the product"], consigne: "slow full orbit around the product, ending exactly where it started", camera: "orbit", revient: true },
  { id: "demi-tour", nom: ["Demi-tour", "Half orbit"], consigne: "slow, short arc in front of the product, the photographed side always facing the camera", camera: "orbit" },
  { id: "rapprochement", nom: ["Rapprochement lent", "Slow push-in"], consigne: "slow push-in towards the product", camera: "push_in" },
  { id: "eloignement", nom: ["Éloignement qui révèle le décor", "Pull-out revealing the setting"], consigne: "slow pull-out that reveals the setting around the product", camera: "pull_out" },
  { id: "travelling", nom: ["Travelling latéral", "Lateral tracking"], consigne: "slow lateral tracking shot, the product staying fully in frame", camera: "pan_right" },
  { id: "plongee", nom: ["Plongée", "High angle"], consigne: "high-angle shot looking down on the product, slowly descending", camera: "tilt_up" },
  { id: "contre-plongee", nom: ["Contre-plongée", "Low angle"], consigne: "low-angle shot looking up at the product, slow rise", camera: "tilt_up" },
  { id: "detail", nom: ["Rapprochement très lent sur un détail", "Very slow push-in on a detail"], consigne: "macro shot, very slow push-in on a material detail of the product", camera: "push_in" },
  { id: "panoramique", nom: ["Panoramique", "Pan"], consigne: "slow pan across the scene, the product staying fully in frame", camera: "pan_left" },
  { id: "fixe", nom: ["Plan fixe qui respire", "Breathing still shot"], consigne: "locked-off shot, only the light gently shifts", camera: "static", revient: true },
  { id: "arret", nom: ["Arrêt sur image", "Freeze frame"], consigne: "slow push-in that settles and holds still on the product", camera: "push_in" },
  { id: "main-legere", nom: ["Caméra à la main légère", "Light handheld"], consigne: "subtle handheld camera, gentle natural sway around the same viewpoint", camera: "handheld", revient: true },
];
export const gesteCamera = (id: string) => GESTES_CAMERA.find((g) => g.id === id) ?? null;
/** Le geste dont voici le nom, tel qu'il se lit à l'écran (« Travelling latéral ») : sa consigne pour le modèle vidéo se retrouve au moment de filmer. */
export const gesteDit = (dit: string | null | undefined) => { const n = (dit ?? "").trim().toLowerCase(); return GESTES_CAMERA.find((g) => g.nom.some((x) => x.toLowerCase() === n)) ?? null; };

export type ModeleVideoId = "tourne" | "cadeau" | "deballage" | "vraie-vie" | "details" | "avant-apres" | "offre" | "pub-15";

export type ModeleVideo = {
  id: ModeleVideoId;
  nom: T2;
  /** Ce qui se passe, en une phrase. */
  quoi: T2;
  geste: string;
  /** Durée totale de la vidéo (secondes). */
  dureeS: number;
  /** Nombre de plans. */
  plans: number;
  /** Outil conseillé d'abord, puis le secours (« fournisseur:modèle »). */
  outils: string[];
  garde: T2;
  /** Ce que le client reçoit vraiment tant qu'aucun modèle vidéo n'est branché : sa photo animée, dite telle quelle avant le clic. */
  pourLInstant?: T2;
  /** La scène (ce que montre l'image fixe), en français pour la demande de la vidéo guidée. */
  scene: string;
  /** Ce qui bouge seul en plus de la caméra (anglais, pour le modèle vidéo) : le couvercle de la boîte. */
  bouge?: string;
  as: "post" | "ad";
  /** Aucun modèle vidéo : montage de deux vraies photos du client. */
  sansIa?: boolean;
  /** Ne se propose qu'avec une offre saisie par le client. */
  offre?: boolean;
};

export const MODELES_VIDEOS: ModeleVideo[] = [
  { id: "tourne", nom: ["Le produit qui tourne", "The spinning product"], quoi: ["Le produit seul, sur un socle : la caméra tourne doucement devant lui.", "Your product alone, on a stand: the camera turns gently in front of it."], pourLInstant: ["La vraie photo, la caméra s'approche. Le produit ne tourne pas encore.", "The real photo, the camera moves in. The product doesn't turn yet."], geste: "tour", dureeS: 5, plans: 1, outils: ["kling:kling-4.0", "alibaba:wan3.0-video"], garde: ["Le dos du produit ne se voit pas sur la photo : la caméra reste devant, rien n'est inventé.", "The back of the product can't be seen in the photo: the camera stays in front, nothing is invented."], scene: "le produit seul, posé sur un socle, fond uni aux couleurs de la marque", as: "post" },
  { id: "cadeau", nom: ["Le moment cadeau", "The gift moment"], quoi: ["Le produit emballé, un ruban, une carte écrite par la marque.", "Your product wrapped, a ribbon, a card written by your brand."], pourLInstant: ["La vraie photo, la caméra s'approche. Ni emballage ni ruban encore.", "The real photo, the camera moves in. No wrapping or ribbon yet."], geste: "rapprochement", dureeS: 8, plans: 1, outils: ["vertex:veo-3.1-fast-generate-001", "kling:kling-4.0"], garde: ["Aucune main. Le texte de la carte est posé par le Studio, jamais dessiné par l'IA.", "No hands. The card's text is set by the Studio, never drawn by the AI."], scene: "le produit emballé dans un papier de qualité, un ruban, une carte blanche posée à côté", as: "post" },
  { id: "deballage", nom: ["Le déballage", "The unboxing"], quoi: ["La boîte s'ouvre seule et le produit apparaît en entier.", "The box opens by itself and your whole product appears."], pourLInstant: ["La vraie photo, la caméra glisse. Aucune boîte ne s'ouvre encore.", "The real photo, the camera glides. No box opens yet."], geste: "plongee", dureeS: 8, plans: 1, outils: ["kling:kling-4.0", "vertex:veo-3.1-lite-generate-001"], garde: ["Sans mains : la boîte s'ouvre seule, jamais une personne.", "No hands: the box opens by itself, never a person."], scene: "une boîte posée sur une table, vue de haut, le couvercle entrouvert : le produit se voit déjà à l'intérieur ; aucune main, aucune personne", bouge: "the lid of the box lifts fully open by itself and uncovers the whole product inside", as: "post" },
  { id: "vraie-vie", nom: ["Le produit dans la vraie vie", "The product in real life"], quoi: ["Le produit à sa place : cuisine, salle de bains, atelier.", "Your product where it belongs: kitchen, bathroom, workshop."], pourLInstant: ["La vraie photo, la caméra glisse. Aucun décor créé encore.", "The real photo, the camera glides. No setting created yet."], geste: "travelling", dureeS: 8, plans: 1, outils: ["vertex:veo-3.1-lite-generate-001", "alibaba:wan3.0-video"], garde: ["Le décor est créé, le produit vient de la vraie photo.", "The setting is created, your product comes from your real photo."], scene: "le produit à sa place dans la pièce où il sert, lumière naturelle, aucune personne", as: "post" },
  { id: "details", nom: ["Les détails", "The details"], quoi: ["La matière, la couture, l'étiquette, de tout près.", "The material, the stitching, the label, up close."], pourLInstant: ["La vraie photo, la caméra s'en approche doucement.", "The real photo, the camera moves gently closer."], geste: "detail", dureeS: 5, plans: 1, outils: ["kling:kling-4.0", "vertex:veo-3.1-lite-generate-001"], garde: ["Une étiquette se déforme facilement quand l'IA filme : chaque plan filmé est relu avant d'être montré.", "Labels easily warp when the AI films: every filmed shot is reviewed before it is shown."], scene: "gros plan sur la matière et les finitions du produit, lumière rasante", as: "post" },
  { id: "avant-apres", nom: ["L'avant et l'après", "Before and after"], quoi: ["Deux vraies photos, l'avant puis l'après, qui se suivent.", "Two of your real photos, before then after, one after the other."], geste: "fixe", dureeS: 8, plans: 2, outils: [], garde: ["Jamais d'« après » inventé : seulement les deux vraies photos. Gratuit.", "Never an invented \"after\": only your two real photos. Free."], scene: "", as: "post", sansIa: true },
  { id: "offre", nom: ["L'offre du moment", "The current offer"], quoi: ["Le produit, l'offre écrite en grand, la date de fin.", "Your product, your offer written large, the end date."], pourLInstant: ["La vraie photo animée, l'offre écrite en grand et sa date de fin.", "The real photo animated, the offer written large and its end date."], geste: "arret", dureeS: 6, plans: 1, outils: ["kling:kling-4.0", "alibaba:wan3.0-video"], garde: ["Seulement l'offre saisie ; aucune urgence inventée. Le texte est posé par le Studio.", "Only the offer you entered; no invented urgency. The text is set by the Studio."], scene: "le produit en grand sur un fond calme aux couleurs de la marque, une place libre pour l'offre", as: "ad", offre: true },
  { id: "pub-15", nom: ["La publicité de 15 secondes", "The 15-second ad"], quoi: ["Trois plans, le texte à l'écran, une musique, le logo à la fin.", "Three shots, your text on screen, music, your logo at the end."], pourLInstant: ["La vraie photo animée en trois temps, le texte, la musique et le logo.", "The real photo animated in three beats, the text, the music and the logo."], geste: "rapprochement", dureeS: 15, plans: 3, outils: ["kling:kling-4.0", "alibaba:wan3.0-video"], garde: ["Chaque plan filmé est relu ; les sous-titres et le logo restent hors des boutons des réseaux.", "Every filmed shot is reviewed; subtitles and your logo stay clear of the networks' buttons."], scene: "trois moments du produit : une accroche, son usage, son résultat", as: "ad" },
];
/**
 * Un métier de services n'emballe rien et ne fait rien tourner sur un socle (23 décembre 2026) : les mêmes vidéos, avec ses mots et ses vraies
 * photos ; celles qui n'ont pas de sens pour lui ne lui sont pas proposées.
 */
const POUR_UN_METIER: Partial<Record<ModeleVideoId, Pick<ModeleVideo, "nom" | "quoi" | "pourLInstant" | "garde" | "scene"> & { geste?: string } | null>> = {
  tourne: null, cadeau: null, deballage: null,
  "vraie-vie": { nom: ["Le travail fini", "The finished work"], quoi: ["Une vraie réalisation ou le lieu, la caméra le parcourt doucement.", "A real project or the place, the camera moves gently through it."], pourLInstant: ["Une vraie photo, la caméra la parcourt doucement.", "A real photo, the camera glides across it."], garde: ["De vraies photos, telles quelles. Sans elles, une scène créée reste une illustration du métier, jamais présentée comme une réalisation.", "Real photos, as they are. Without them, a created scene stays an illustration of the trade, never shown as real work."], scene: "le travail fini ou le lieu, rangé, dans une belle lumière du matin" },
  details: { nom: ["Les détails", "The details"], quoi: ["La finition, la matière, l'outil, de tout près.", "The finish, the material, the tool, up close."], pourLInstant: ["Une vraie photo, la caméra s'en approche doucement.", "A real photo, the camera moves gently closer."], garde: ["De tout près, chaque défaut se voit : chaque plan filmé est relu avant d'être montré.", "Up close every flaw shows: every filmed shot is reviewed before it is shown."], scene: "un détail de la finition ou de l'outil, de tout près, lumière rasante" },
  offre: { nom: ["L'offre du moment", "The current offer"], quoi: ["L'offre écrite en grand sur une vraie photo, avec sa date de fin.", "Your offer written large on your photo, with its end date."], pourLInstant: ["Une vraie photo animée, l'offre écrite en grand et sa date de fin.", "A real photo animated, the offer written large and its end date."], garde: ["Seulement l'offre saisie ; aucune urgence inventée. Le texte est posé par le Studio.", "Only the offer you entered; no invented urgency. The text is added by the Studio."], scene: "le lieu ou le travail fini, une grande zone calme pour l'offre" },
  "pub-15": { nom: ["La publicité de 15 secondes", "The 15-second ad"], quoi: ["Trois plans du métier, le texte à l'écran, une musique, le logo à la fin.", "Three shots of your trade, your text on screen, music, your logo at the end."], pourLInstant: ["De vraies photos animées en trois temps, le texte, la musique et le logo.", "Real photos animated in three beats, the text, the music and the logo."], garde: ["Chaque plan filmé est relu ; les sous-titres et le logo restent hors des boutons des réseaux.", "Every filmed shot is reviewed; captions and logo stay clear of the networks' buttons."], scene: "le métier en trois plans : le lieu, un détail, le travail fini" },
};
export const modelesVideosPour = (services: boolean): ModeleVideo[] => (services ? MODELES_VIDEOS.flatMap((m) => (POUR_UN_METIER[m.id] === null ? [] : [{ ...m, ...POUR_UN_METIER[m.id] }])) : MODELES_VIDEOS);
export const modeleVideo = (id: string, services = false) => modelesVideosPour(services).find((m) => m.id === id) ?? null;

/** Le geste de caméra réellement employé : le tour complet seulement avec une photo du dos. */
export function gesteDuModele(m: ModeleVideo, o: { photoDuDos: boolean }): GesteCamera {
  if (m.id === "tourne" && !o.photoDuDos) return gesteCamera("demi-tour")!;
  return gesteCamera(m.geste)!;
}

/** Tant que rien n'est filmé, l'aperçu et la fenêtre du modèle montrent le mouvement que le Studio donne vraiment à la photo. */
const GESTE_AU_MONTAGE: Partial<Record<CameraMove, string>> = { push_in: "rapprochement", pull_out: "eloignement", pan_right: "travelling", pan_left: "panoramique", tilt_up: "plongee" };
export const gesteAuMontage = (camera: CameraMove) => GESTE_AU_MONTAGE[camera] ?? "rapprochement";

/** « L'offre du moment » : la phrase écrite en grand (un titre de vidéo : 40 signes) et sa date de fin, avec les mots du client. */
export const OFFRE_MAX = 40;
/** Une offre ne s'invente pas : sans elle, ce modèle ne part pas (dit à l'écran et refusé par le serveur). */
export function offreQuiManque(m: Pick<ModeleVideo, "offre"> | null, offre: string | null | undefined, lang: "fr" | "en"): string | null {
  if (!m?.offre || offre?.trim()) return null;
  return lang === "fr" ? "Il manque l'offre (le prix ou la remise) : elle n'est jamais inventée." : "The offer is missing (the price or the discount): it is never made up.";
}

/**
 * Les réglages de la vidéo guidée ouverte par un modèle (créer d'abord l'image fixe, format vertical, avec musique) :
 * la MÊME demande donne le prix du modèle dans l'atelier, sur la page de réglage et chez SINA.
 */
export function reglagesDuModele(m: ModeleVideo) {
  return { as: m.as, generation: "staged" as const, aspect: "9:16" as const, scenes: Math.max(1, Math.min(6, m.plans)), totalS: Math.max(6, Math.min(60, m.dureeS)), music: true, modele: m.id as Exclude<ModeleVideoId, "avant-apres"> };
}

/**
 * L'adresse de la vidéo guidée déjà remplie par un modèle : la même pour l'écran de l'atelier et pour SINA dans sa
 * conversation (une seule façon de faire ; le devis et l'accord sont ceux de la vidéo guidée). `produit` : celui choisi
 * dans l'atelier ; sans lui, la vidéo guidée prend le premier qui a sa photo.
 */
export function lienVideoGuidee(projectId: string, m: ModeleVideo, lang: "fr" | "en", produit?: string | null): string {
  const q = new URLSearchParams({ atelierModele: m.id, atelierAs: m.as, atelierNom: m.nom[lang === "fr" ? 0 : 1], atelierPlans: String(reglagesDuModele(m).scenes), atelierDuree: String(reglagesDuModele(m).totalS), atelierDemande: `${m.scene}. ${lang === "fr" ? "Aucune personne, aucune main." : "No people, no hands."}`, ...(produit ? { atelierProduit: produit } : {}) });
  return m.as === "ad" ? `/studio/${projectId}/publicites?${q}#video` : `/studio/${projectId}/publications?${q}#video`;
}
