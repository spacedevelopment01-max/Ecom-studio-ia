/**
 * LES MODÈLES DONT LE STUDIO SE SERT, en une seule liste (23 décembre 2026). Elle lit les réglages et les constantes du code,
 * jamais une copie : un modèle changé quelque part se contrôle aussitôt ici. Elle sert deux fois dans l'administration :
 *  - le contrôle d'une clé (`provider-access.ts`) : la liste gratuite du fournisseur contre TOUS ces modèles, avec ce qui
 *    ne marchera pas. Avant, la clé d'Anthropic n'était essayée que sur un modèle qui ne sert plus, celle d'OpenAI sur un seul ;
 *  - l'alerte « Tarif manquant » : elle ne regardait que les tâches, jamais la conversation, les angles, les logos ni la voix.
 */
import { MODERATION_MODEL } from "../atelier/garde-fous";
import { TEXT_MODEL_BY_TIER } from "../orchestrator/policy";
import { cerveauDeSina } from "../syna-agent/cerveau/reglage";
import { ANGLES_V2_MODELS, SINA_AGENT, sinaModels, usesOpenAIAgents } from "../syna-agent/models";
import { OPENAI_VOICE_MODEL } from "../video-v2/openai-voice";
import { ASTRA_MODEL } from "./astra";
import { priceFor, priceValid, routeFor, TASKS, type TaskId } from "./config";
import { LOGO_MODELS, PERMISSION_DE_LA_PLANCHE } from "./logo-policy";
import { routeDesImagesDeSina } from "./media-routing";

type Mots = readonly [string, string];
/** `sert` : ce qui s'arrête sans ce modèle, avec des mots simples ; `gratuit` : il ne se paie pas, donc pas de tarif à avoir. */
export type ModeleDuStudio = { provider: string; model: string; sert: Mots[]; gratuit?: true };

export async function modelesDuStudio(): Promise<ModeleDuStudio[]> {
  // Deux réglages vivent au milieu des gros moteurs du site : chargés seulement quand l'administration regarde.
  const [{ siteCopyModel }, { codeModel }] = await Promise.all([import("../syna-agent/custom-theme/brand"), import("../syna-agent/dessin/job")]);
  const liste = new Map<string, ModeleDuStudio>();
  const ajouter = (m: { provider: string; model: string }, fr: string, en: string, gratuit = false) => {
    const cle = `${m.provider}:${m.model}`, x = liste.get(cle) ?? { provider: m.provider, model: m.model, sert: [], ...(gratuit ? { gratuit: true as const } : {}) };
    if (!x.sert.some(([a]) => a === fr)) x.sert.push([fr, en]);
    liste.set(cle, x);
  };
  const texte = (model: string) => ({ provider: "anthropic", model }), image = (model: string) => ({ provider: "openai", model });
  const { strong, craft } = sinaModels();
  if (usesOpenAIAgents()) ajouter(SINA_AGENT, "la conversation de SINA", "SINA's conversation");
  ajouter(texte(cerveauDeSina().model), "la conversation de SINA", "SINA's conversation");
  ajouter(texte(TEXT_MODEL_BY_TIER.strong), "les relectures d'images et de textes", "the image and text checks");
  ajouter(strong, "la marque", "the brand");
  ajouter(craft, "l'étude de marché", "the market study");
  ajouter(texte(TEXT_MODEL_BY_TIER.standard), "les textes courants et les recherches", "everyday copy and searches");
  ajouter(texte(TEXT_MODEL_BY_TIER.light), "les tris rapides", "quick sorting");
  ajouter(siteCopyModel(), "les textes du site", "the website's copy");
  ajouter(codeModel(), "le code du site", "the website's code");
  for (const m of Object.values(ANGLES_V2_MODELS)) ajouter(m, "les angles", "the angles");
  ajouter(routeDesImagesDeSina(), "les images du site, des publications et de l'atelier", "the website, post and workshop images");
  for (const m of LOGO_MODELS.recherche) ajouter(image(m), "les esquisses de logo", "the logo sketches");
  ajouter(image(LOGO_MODELS.finalisation), "le logo fini", "the finished logo");
  ajouter(image(ASTRA_MODEL), "la finition des logos", "logo finishing");
  ajouter(PERMISSION_DE_LA_PLANCHE, "la planche de marque", "the brand board");
  ajouter(image(OPENAI_VOICE_MODEL), "la voix des vidéos", "the videos' voice");
  ajouter(image(MODERATION_MODEL), "la vérification des demandes et des photos", "the check of requests and photos", true);
  // Un modèle choisi à la main pour une tâche (« Modèles et tarifs ») compte aussi.
  for (const t of Object.keys(TASKS) as TaskId[]) { const r = routeFor(t); if (!liste.has(`${r.provider}:${r.model}`)) ajouter(r, TASKS[t].label, TASKS[t].label); }
  return [...liste.values()];
}

/** Ceux dont le tarif manque ou n'est pas juste : ce qui s'en sert est refusé, pour protéger la marge. */
export const sansTarif = (l: readonly ModeleDuStudio[]): ModeleDuStudio[] => l.filter((m) => { const p = m.gratuit ? null : priceFor(m.provider, m.model); return !m.gratuit && !(p && priceValid(p)); });
