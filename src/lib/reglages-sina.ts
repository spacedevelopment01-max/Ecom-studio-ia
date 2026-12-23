/**
 * ADMINISTRATION › RÉGLAGES DE SINA (23 décembre 2026) : les réglages que le code lisait sans qu'aucun écran ne les montre
 * (le modèle et le niveau de réflexion de la conversation, de la marque, du site, des images, et la façon de faire les
 * angles). Chaque ligne dit ce qui sert aujourd'hui, ce que ça change et comment revenir au réglage du Studio. Lire n'écrit
 * rien, et aucune valeur de départ ne change ici : elles ont été validées par de vrais essais.
 *
 * On ne propose que ce que le code suit vraiment : un modèle qu'il ignorerait en silence n'est pas dans la liste, et un
 * réglage écrit dans la base qui ne sert pas est dit (`souci`).
 */
import { mediaModel, MEDIA_MODELS } from "./ai/media-models";
import { mediaStatus, routeDesImagesDeSina } from "./ai/media-routing";
import { DEFAULT_SOCIAL_IMAGE_MODEL, REQUIRED_SOCIAL_IMAGE_PROVIDER } from "./ai/social-image-policy";
import { modelStatus, textModel, TEXT_MODELS } from "./ai/text-models";
import { modelInfo } from "./orchestrator/capabilities";
import { getJsonSetting, getSetting, setJsonSetting, setSetting } from "./settings";
import { anglesV2Allume, REGLAGE_ANGLES_V2 } from "./syna-agent/angles-v2/reglage";
import { CERVEAU, CERVEAU_SETTING, cerveauChoisi, cerveauDeSina } from "./syna-agent/cerveau/reglage";
import { siteCopyModel } from "./syna-agent/custom-theme/brand";
import { codeModel } from "./syna-agent/dessin/job";
import { COPY_MODEL } from "./syna-agent/mockup-code/copy";
import { DEFAULT_MODELS, sinaModels } from "./syna-agent/models";

type Mots = readonly [string, string];
export const CHAMPS = ["modele", "reflexion", "methode"] as const;
export type Champ = (typeof CHAMPS)[number];
type Valeurs = Partial<Record<Champ, string>>;
type Reglage = {
  id: string; nom: Mots;
  /** Ce que ça change, en une phrase ou deux. */
  aide: Mots;
  /** Ce qui sert aujourd'hui, lu par les fonctions du code elles-mêmes. */
  lire: () => Valeurs;
  depart: Valeurs;
  choix: Partial<Record<Champ, readonly string[]>>;
  ecrit: () => boolean;
  regler: (champ: Champ, valeur: string) => void;
  revenir: () => void;
  /** Un réglage écrit qui ne sert pas : pourquoi, et ce qui sert à la place. */
  souci?: () => Mots | null;
};

const CHAINE = "sina.brand_chain", TEXTES = "site.copy_model", CODE = "site.code_model", NIVEAU_DU_CODE = "site.code_effort", IMAGES = "syna.mockup.image_route";
const NIVEAUX = ["low", "medium", "high"] as const;
const cle = (m: { provider: string; model: string }) => `${m.provider}:${m.model}`;
const deCle = (v: string) => { const [provider, ...reste] = v.split(":"); return { provider, model: reste.join(":") }; };
const objet = (k: string) => { const v = getJsonSetting<unknown>(k, {}); return (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>; };

/** Un modèle de texte que l'appel suivrait aujourd'hui (le routeur connaît ceux d'Anthropic ; les autres demandent leur clé et leur tarif). */
const texteSuivi = (v: string) => { const m = deCle(v), t = textModel(m.provider, m.model); return m.provider === "anthropic" ? !!modelInfo(m.provider, m.model) : !!t && modelStatus(t).usable; };
const imageSuivie = (v: string) => { const m = deCle(v), x = mediaModel(m.provider, m.model); return m.provider === REQUIRED_SOCIAL_IMAGE_PROVIDER && !!x && mediaStatus(x).usable; };
/** Jamais le niveau léger : ce qui se règle ici décide, écrit ou juge. */
const TEXTES_PROPOSES = TEXT_MODELS.filter((m) => m.verified && m.tier !== "light" && (m.provider === "anthropic" ? !!modelInfo(m.provider, m.model) : m.provider === "openai")).map(cle);
/** La conversation a son propre chemin : tous les modèles forts d'Anthropic y répondent, même ceux que le routeur ne prend pas ailleurs. */
const DE_LA_CONVERSATION = TEXT_MODELS.filter((m) => m.provider === "anthropic" && m.tier === "strong").map(cle);
/** Seule cette génération dessine directement les tailles que le Studio demande (1824 × 1024, 1152 × 2048, 1088 × 1360). */
const DES_IMAGES = MEDIA_MODELS.filter((m) => m.provider === REQUIRED_SOCIAL_IMAGE_PROVIDER && /^gpt-image-2\.6/.test(m.model)).map(cle);

export const nomDuModele = (v: string): string => { const m = deCle(v); return textModel(m.provider, m.model)?.label ?? mediaModel(m.provider, m.model)?.label ?? v; };
/** Un modèle qui ne servirait pas aujourd'hui. Un choix écrit est dit comme tel ; le réglage du Studio, lui, n'attend que sa clé ou son tarif. */
const neSertPas = (v: string, ecrit: boolean, fr: string, en: string): Mots => ecrit
  ? [`« ${nomDuModele(v)} » est écrit, mais ne sert pas (modèle inconnu ici, clé ou tarif manquant) : ${fr}`, `"${nomDuModele(v)}" is written but isn't used (unknown model here, missing key or price): ${en}`]
  : [`${nomDuModele(v)} ne peut pas servir aujourd'hui (sa clé ou son tarif manque) : ${fr}`, `${nomDuModele(v)} can't be used today (its key or price is missing): ${en}`];

const partDeLaMarque = (part: "strong" | "craft"): Omit<Reglage, "id" | "nom" | "aide"> => ({
  lire: () => { const m = sinaModels()[part]; return { modele: cle(m), reflexion: m.effort }; },
  depart: { modele: cle(DEFAULT_MODELS[part]), reflexion: DEFAULT_MODELS[part].effort },
  choix: { modele: TEXTES_PROPOSES.filter((k) => k.startsWith("anthropic:")), reflexion: NIVEAUX },
  ecrit: () => !!objet(CHAINE)[part],
  regler: (champ, valeur) => {
    const tout = objet(CHAINE), avant = (tout[part] ?? {}) as Record<string, unknown>;
    setJsonSetting(CHAINE, { ...tout, [part]: { ...avant, ...(champ === "modele" ? deCle(valeur) : { effort: valeur }) } });
  },
  // L'autre moitié du réglage (et le nombre d'équipes) reste comme elle est.
  revenir: () => { const { [part]: _retiree, ...reste } = objet(CHAINE); if (Object.keys(reste).length) setJsonSetting(CHAINE, reste); else setSetting(CHAINE, null); },
  souci: () => { const v = cle(sinaModels()[part]); return texteSuivi(v) ? null : neSertPas(v, !!objet(CHAINE)[part], "le Studio prend le modèle habituel de chaque tâche.", "the Studio uses each task's usual model."); },
});

export const REGLAGES: readonly Reglage[] = [
  {
    id: "conversation", nom: ["La conversation de SINA", "SINA's conversation"],
    aide: ["Le modèle avec lequel SINA comprend, décide et répond, le même pour tous les forfaits. Après un changement, elle relit chaque conversation en cours : un peu plus cher, une seule fois.", "The model SINA uses to understand, decide and reply, the same for every plan. After a change, she re-reads each ongoing conversation: slightly more expensive, only once."],
    lire: () => { const c = cerveauDeSina(); return { modele: `anthropic:${c.model}`, reflexion: c.effort }; },
    depart: { modele: `anthropic:${CERVEAU.model}`, reflexion: CERVEAU.effort },
    choix: { modele: DE_LA_CONVERSATION, reflexion: [...NIVEAUX, "xhigh", "max"] },
    ecrit: () => getSetting(CERVEAU_SETTING) != null,
    regler: (champ, valeur) => setJsonSetting(CERVEAU_SETTING, { ...objet(CERVEAU_SETTING), ...(champ === "modele" ? { model: deCle(valeur).model } : { effort: valeur }) }),
    revenir: () => setSetting(CERVEAU_SETTING, null),
    souci: () => {
      const c = cerveauChoisi();
      if (c === "agents") return ["OpenAI mène la conversation (voir Fournisseurs IA) : ce réglage ne sert pas.", "OpenAI runs the conversation (see AI providers): this setting isn't used."];
      return c === "natif" ? null : ["L'ancienne conversation est remise en secours : elle suit la ligne « La marque : ce que SINA décide ».", "The former conversation is back as a fallback: it follows the line \"The brand: what SINA decides\"."];
    },
  },
  {
    id: "marque-fort", nom: ["La marque : ce que SINA décide", "The brand: what SINA decides"],
    aide: ["Les idées, le choix des noms, la direction artistique et leur relecture ; la vérification des angles aussi. Les logos et les planches gardent leurs propres modèles.", "Ideas, name choice, art direction and their review; the check of the angles too. Logos and boards keep their own models."],
    ...partDeLaMarque("strong"),
  },
  {
    id: "marque-metier", nom: ["La marque : les études", "The brand: the studies"],
    aide: ["L'étude du marché, les listes de noms et la vérification des sources : le travail de fond, fait par un modèle moins cher.", "The market study, the name lists and the source checks: the groundwork, done by a cheaper model."],
    ...partDeLaMarque("craft"),
  },
  {
    id: "angles", nom: ["La façon de faire les angles", "How the angles are made"],
    aide: ["La méthode retenue : une recherche sur Internet, puis trois stratégies créées et vérifiées, avec ses propres modèles. L'ancienne ne sert que de secours, avec ceux de la marque.", "The chosen method: a web search, then three strategies created and checked, with its own models. The former one is only a fallback, with the brand's models."],
    lire: () => ({ methode: anglesV2Allume() ? "retenue" : "ancienne" }), depart: { methode: "retenue" }, choix: { methode: ["retenue", "ancienne"] },
    ecrit: () => getSetting(REGLAGE_ANGLES_V2) != null,
    regler: (_champ, valeur) => setJsonSetting(REGLAGE_ANGLES_V2, valeur === "retenue"),
    revenir: () => setSetting(REGLAGE_ANGLES_V2, null),
  },
  {
    id: "textes-site", nom: ["Les textes du site", "The website's copy"],
    aide: ["La conception du site, ses textes, leur relecture et le choix des photos. Le contrôle des images créées garde le modèle le plus fort.", "The website's plan, its copy, their review and the choice of photos. The check of created images keeps the strongest model."],
    lire: () => ({ modele: cle(siteCopyModel()) }), depart: { modele: cle(COPY_MODEL) }, choix: { modele: TEXTES_PROPOSES },
    ecrit: () => getSetting(TEXTES) != null,
    regler: (_champ, valeur) => setSetting(TEXTES, valeur),
    revenir: () => setSetting(TEXTES, null),
    souci: () => { const v = getSetting(TEXTES)?.trim(); return !v || (v === cle(siteCopyModel()) && texteSuivi(v)) ? null : neSertPas(v, true, "le Studio prend le modèle habituel des textes.", "the Studio uses the usual copy model."); },
  },
  {
    id: "code-site", nom: ["Le code du site", "The website's code"],
    aide: ["Le modèle qui transforme les dessins validés en vrai site. Le niveau élevé a été choisi après essai : c'est lui qui ne laisse rien déborder sur téléphone et tablette.", "The model that turns the approved drawings into a real website. The high level was chosen after a trial: it is the one that lets nothing overflow on phones and tablets."],
    lire: () => { const m = codeModel(); return { modele: cle(m), reflexion: m.effort ?? "high" }; }, depart: { modele: "openai:gpt-6.2-sol", reflexion: "high" }, choix: { modele: TEXTES_PROPOSES, reflexion: NIVEAUX },
    ecrit: () => getSetting(CODE) != null || getSetting(NIVEAU_DU_CODE) != null,
    regler: (champ, valeur) => setSetting(champ === "modele" ? CODE : NIVEAU_DU_CODE, valeur),
    revenir: () => { setSetting(CODE, null); setSetting(NIVEAU_DU_CODE, null); },
    souci: () => { const v = cle(codeModel()); return texteSuivi(v) ? null : neSertPas(v, getSetting(CODE) != null, "le Studio prend le modèle le plus fort d'Anthropic.", "the Studio uses Anthropic's strongest model."); },
  },
  {
    id: "images", nom: ["Les images de SINA", "SINA's images"],
    aide: ["Les photos du site, les images de la marque, les publications et l'atelier. Toujours OpenAI : un autre fournisseur est ignoré. Les logos et la planche gardent leurs propres modèles.", "The website photos, brand images, posts and the workshop. Always OpenAI: another provider is ignored. Logos and the board keep their own models."],
    lire: () => ({ modele: cle(routeDesImagesDeSina()) }), depart: { modele: `${REQUIRED_SOCIAL_IMAGE_PROVIDER}:${DEFAULT_SOCIAL_IMAGE_MODEL}` }, choix: { modele: DES_IMAGES },
    ecrit: () => getSetting(IMAGES) != null,
    regler: (_champ, valeur) => setJsonSetting(IMAGES, valeur),
    revenir: () => setSetting(IMAGES, null),
    souci: () => { const v = getJsonSetting<unknown>(IMAGES, null); return typeof v !== "string" || (v === cle(routeDesImagesDeSina()) && imageSuivie(v)) ? null : neSertPas(v, true, `le Studio prend ${nomDuModele(cle(routeDesImagesDeSina()))}, s'il a sa clé.`, `the Studio uses ${nomDuModele(cle(routeDesImagesDeSina()))}, if its key is set.`); },
  },
];

const NOMS: Record<string, Mots> = { low: ["Faible", "Low"], medium: ["Moyen", "Medium"], high: ["Élevé", "High"], xhigh: ["Très élevé", "Very high"], max: ["Maximal", "Maximum"], retenue: ["La méthode retenue", "The chosen method"], ancienne: ["L'ancienne méthode", "The former method"] };
const nomDe = (v: string): Mots => NOMS[v] ?? [nomDuModele(v), nomDuModele(v)];
/** Ce modèle ne répondrait pas aujourd'hui : la raison, dans la langue de l'écran (null : il peut servir). */
function pourquoiFerme(id: string, champ: Champ, v: string): string | null {
  if (champ !== "modele") return null;
  const m = deCle(v), t = textModel(m.provider, m.model), i = id === "images" ? mediaModel(m.provider, m.model) : null;
  return (i ? mediaStatus(i).reasons[0] : t ? modelStatus(t).reasons[0] : null) ?? null;
}

/** Ce que l'écran montre : la valeur d'aujourd'hui, celle du Studio et les choix, champ par champ. */
export const reglagesDeSina = () => REGLAGES.map((r) => {
  const v = r.lire();
  return {
    id: r.id, nom: r.nom, aide: r.aide, ecrit: r.ecrit(), souci: r.souci?.() ?? null,
    champs: (Object.keys(r.choix) as Champ[]).map((champ) => ({
      champ, valeur: v[champ]!, depart: r.depart[champ]!, nomDuDepart: nomDe(r.depart[champ]!),
      options: [...new Set([...r.choix[champ]!, v[champ]!])].map((x) => ({ valeur: x, nom: nomDe(x), ferme: pourquoiFerme(r.id, champ, x) })),
    })),
  };
});

/** Écrit un choix de la liste (null : c'est fait ; sinon pourquoi rien n'a changé). */
export function reglerSina(id: string, champ: Champ, valeur: string): "inconnu" | { ferme: string } | null {
  const r = REGLAGES.find((x) => x.id === id);
  if (!r?.choix[champ]?.includes(valeur)) return "inconnu";
  const ferme = pourquoiFerme(id, champ, valeur);
  if (ferme) return { ferme };
  r.regler(champ, valeur);
  return null;
}
/** Efface ce qui est écrit : le réglage du Studio, celui du code, reprend. */
export function revenirAuReglageDuStudio(id: string): boolean { const r = REGLAGES.find((x) => x.id === id); r?.revenir(); return !!r; }
