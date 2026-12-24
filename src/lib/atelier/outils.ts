/**
 * L'ATELIER DE CRÉATION : les outils que le client peut choisir (rapport 10 du 22 novembre 2026, point 8).
 *
 * Seulement les fournisseurs accordés par le propriétaire (référence, partie 16) : OpenAI, Google (API Gemini) et Black
 * Forest Labs (Flux) pour les images. fal ne sert que pendant la transition : aucun outil de l'atelier ne passe par lui.
 * Bria, Ideogram, MiniMax et Imagen Product Recontext ne sont pas accordés : ils ne sont jamais proposés (`OUTILS_ECARTES`).
 *
 * Aucun outil de VIDÉO ici : le client choisit un modèle de vidéo (`modeles-videos.ts`), jamais l'outil qui la filme ; celui-là
 * se règle dans Administration › Images & Vidéos. Six « caméras » étaient annoncées sans pouvoir être choisies nulle part, l'une
 * avec une durée que la vidéo guidée ne permet pas (retirées le 23 décembre 2026).
 *
 * Toutes les images de SINA sont faites par OpenAI : les autres outils ne servent qu'au choix du client (mode « Je
 * fais moi-même »). « Mets mon produit dans une scène » reste fait par OpenAI dans tous les modes : c'est le seul
 * parcours où le juge relit l'image et lit l'étiquette mot à mot ; le choix d'outil porte sur les retouches (fond,
 * objet retiré, story, carré). Chaque outil reste éteint tant que la clé du fournisseur manque ou que l'administration n'a pas
 * confirmé le modèle (le propriétaire saisit les clés dans Administration › Fournisseurs IA). Module pur : la
 * disponibilité est passée par l'appelant.
 */

export type T2 = readonly [fr: string, en: string];
export type GesteId = "scene" | "fond" | "story" | "carre" | "retirer" | "lot" | "video";

export type Outil = {
  /** « fournisseur:modèle », la même clé que le catalogue des modèles (`media-models.ts`). */
  id: string;
  provider: "openai" | "google" | "bfl";
  model: string;
  /** Le nom lu par le client : ce que l'outil fait, jamais sa société ni son modèle (22 décembre 2026). `id` garde le vrai nom. */
  nom: T2;
  kind: "image";
  /** Ce qu'il fait de mieux, en une ligne (montré au client). */
  mieux: T2;
  gestes: GesteId[];
  /** L'outil redessine le produit (l'étiquette peut changer) : SINA prévient avant. */
  redessine: boolean;
  /** Ordre de conseil par geste (le plus petit est conseillé d'abord). */
  rang: Partial<Record<GesteId, number>>;
};

export const OUTILS: Outil[] = [
  {
    id: "openai:gpt-image-2.6-flare", provider: "openai", model: "gpt-image-2.6-flare", kind: "image",
    nom: ["L'outil habituel de SINA", "SINA's usual tool"],
    mieux: ["Les plus belles scènes, la lumière et l'ombre justes ; l'outil de SINA.", "The most beautiful scenes, with accurate light and shadow; SINA's tool."],
    gestes: ["scene", "fond", "story", "carre", "retirer", "lot"], redessine: false,
    rang: { scene: 1, fond: 1, story: 1, carre: 1, retirer: 1, lot: 1 },
  },
  {
    id: "google:gemini-3.1-flash-image", provider: "google", model: "gemini-3.1-flash-image", kind: "image",
    nom: ["La retouche rapide", "The quick edit"],
    mieux: ["Une retouche rapide avec la photo du produit.", "A quick edit from your product photo."],
    gestes: ["fond", "retirer"], redessine: true,
    rang: { fond: 2, retirer: 3 },
  },
  {
    id: "bfl:flux-kontext-pro", provider: "bfl", model: "flux-kontext-pro", kind: "image",
    nom: ["La retouche précise", "The precise edit"],
    mieux: ["Change une chose précise sur la photo, le reste ne bouge pas.", "Changes one precise thing on your photo, the rest stays put."],
    gestes: ["fond", "retirer"], redessine: true,
    rang: { fond: 3, retirer: 2 },
  },
  {
    id: "bfl:flux-pro-1.0-expand", provider: "bfl", model: "flux-pro-1.0-expand", kind: "image",
    nom: ["L'agrandisseur", "The extender"],
    mieux: ["Agrandit le cadre pour faire le format vertical ou le carré, sans toucher à la photo.", "Extends the frame to make the story or the square, without touching your photo."],
    gestes: ["story", "carre"], redessine: false,
    rang: { story: 2, carre: 2 },
  },
];

/** Fournisseurs jamais proposés dans l'atelier, et pourquoi (vérifié par les tests). */
export const OUTILS_ECARTES: Record<string, T2> = {
  fal: ["Ne sert que pendant la transition : rien de neuf ne passe par lui.", "Only used during the transition: nothing new goes through it."],
  bria: ["Non accordé.", "Not approved."],
  ideogram: ["Écarté par le propriétaire.", "Ruled out by the owner."],
  minimax: ["Non accordé.", "Not approved."],
  "imagen-product-recontext": ["Sur le compte Vertex, mais l'accord ne vise que Veo 3.1 Fast et Lite.", "On the Vertex account, but the approval covers only Veo 3.1 Fast and Lite."],
};

/** Au plus cinq outils montrés pour un geste (« quatre ou cinq outils, pas cinquante »). */
export const OUTILS_MAX = 5;

/** L'outil que SINA prend pour toutes ses images : OpenAI (règle du propriétaire). */
export const OUTIL_DE_SINA = "openai:gpt-image-2.6-flare";

export const outil = (id: string): Outil | null => OUTILS.find((o) => o.id === id) ?? null;

export type OutilMontre = Outil & { disponible: boolean; conseille: boolean };

/**
 * Les outils proposés pour ce geste, dans l'ordre du conseil ; ceux qui n'ont pas encore leur clé ou leur accord
 * d'administration sont montrés fermés. Le premier disponible est marqué « conseillé ». En mode « SINA seule », seul
 * l'outil de SINA (OpenAI). `ouvrable` : un outil que rien ne peut ouvrir (aucun tarif connu) n'est pas montré.
 */
export function outilsPour(geste: GesteId, disponible: (id: string) => boolean, o: { mode?: "sina" | "ensemble" | "moi"; ouvrable?: (id: string) => boolean } = {}): OutilMontre[] {
  const rangOf = (x: Outil) => x.rang[geste] ?? 99, ouvrable = o.ouvrable ?? (() => true);
  let liste = OUTILS.filter((x) => x.gestes.includes(geste) && ouvrable(x.id)).sort((a, b) => rangOf(a) - rangOf(b));
  if (o.mode === "sina") liste = liste.filter((x) => x.id === OUTIL_DE_SINA);
  const montres = liste.slice(0, OUTILS_MAX).map((x) => ({ ...x, disponible: disponible(x.id), conseille: false }));
  const premier = montres.find((x) => x.disponible);
  if (premier) premier.conseille = true;
  return montres;
}

/** Un outil demandé par le client est-il permis pour ce geste (accordé, prévu pour ce geste, disponible) ? */
export function outilPermis(id: string, geste: GesteId, disponible: (id: string) => boolean, mode: "sina" | "ensemble" | "moi" = "moi"): boolean {
  return outilsPour(geste, disponible, { mode }).some((x) => x.id === id && x.disponible);
}
