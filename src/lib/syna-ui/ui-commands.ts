/**
 * SINA lot 1 bis (#282) — commandes d'affichage en langage naturel, reconnues sur place, sans IA et sans coût.
 *
 * Frontière avec la future SINA multi-actions (B3, Codex) : ce module ne reconnaît QUE des réglages d'affichage du
 * Studio (mode, apparence, largeur de l'aperçu, panneau, densité, taille du texte). Il ne répond jamais à la place de
 * SINA, ne touche à aucune donnée du projet et ne lance rien. Une phrase qui n'est pas clairement une commande
 * d'affichage renvoie `null` : elle reste pour la conversation, et le doute va toujours à SINA. Une commande d'affichage incomplète (« change le
 * mode ») demande une précision au lieu de deviner.
 */
import { SYNA_CONVO_WIDTH, type SynaUiPrefs } from "./preferences";

export type SynaUiCommand =
  | { kind: "set"; patch: Partial<SynaUiPrefs>; say: [fr: string, en: string] }
  | { kind: "width"; delta: number; say: [fr: string, en: string] }
  | { kind: "reset"; say: [fr: string, en: string] }
  | { kind: "ask"; question: [fr: string, en: string]; options: { label: [fr: string, en: string]; command: string }[] };

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

const WIDTH_STEP = 80;

/**
 * Une commande d'affichage ne dit que cela : un seul mot d'ailleurs, et la phrase est pour SINA (24 décembre 2026 : « Un canapé confortable », « Je suis à côté de
 * Lyon », « J'ai une serre », « Sombre » en réponse à sa question changeaient l'écran, et ne lui arrivaient jamais).
 */
const MOTS = new Set((
  "a au en et d de du l la le les s il te vous plait stp svp merci moi toi je veux voudrais tu peux pourrais plus bien tout toute comme par sur cote defaut " +
  "passe passer mets mettre remets remettre reviens revenir retourne retourner change changer bascule basculer quitte quitter sors sortir active activer affiche afficher ouvre ouvrir ferme fermer replie replier cache cacher masque masquer epingle epingler garde garder agrandis agrandir elargis elargir reduis reduire retrecis retrecir rends rendre suis suivre reinitialise reinitialiser retablis retablir " +
  "mode theme apparence affichage presentation interface studio ecran cadre apercu conversation sina syna texte police caracteres densite reglages appareil systeme ordinateur telephone encre " +
  "plein grand grande large petit petite etroit etroite sombre nuit clair claire jour compact compacte dense serre serree aere aeree spacieux confortable normal normale autre ouvert ouverte repliee " +
  "the to into in please can you i want use make more set put turn go back switch toggle leave exit open close hide show collapse pin keep enlarge widen bigger larger wider grow shrink reduce smaller narrower reset restore follow like as default display settings layout appearance screen frame full preview text font size density device system dark light night day small roomy comfortable alongside ink other"
).split(" "));

/** `avecSina` : elle est là pour répondre. Une demande sans l'affichage nommé (« texte plus grand », « plus compact ») parle alors du travail en cours, pas du Studio. */
export function parseSynaUiCommand(input: string, { avecSina = false }: { avecSina?: boolean } = {}): SynaUiCommand | null {
  const s = fold(input).replace(/\bun peu\b/g, " ").replace(/ +/g, " ").trim(), mots = s.split(" ");
  // Au-delà de 12 mots, ce n'est plus une simple commande. « Je suis… » parle du client.
  if (!s || mots.length > 12 || !mots.every((m) => MOTS.has(m)) || /\bje suis\b/.test(s)) return null;
  const has = (re: RegExp) => re.test(s);
  const nomme = !avecSina || has(/\b(mode|affichage|interface|ecran|apparence|densite|display|screen|appearance|layout|density)\b/);

  // Mode
  if (has(/\b(plein|grand) (cadre|ecran)\b|\bfull (frame|screen)\b/)) {
    if (has(/\b(quitte|quitter|sors|sortir|leave|exit)\b/)) return { kind: "set", patch: { mode: "encre" }, say: ["SINA à côté", "SINA alongside"] };
    return { kind: "set", patch: { mode: "plein" }, say: ["Grand écran", "Full screen"] };
  }
  if (has(/\b(s[iy]na|conversation|mode|affichage|reviens|revenir|retourne|retourner|switch|back|go)\b.*\b(a cote|encre|ink|alongside)\b|\bink mode\b/) || (!avecSina && has(/^(a cote|encre|ink|alongside)$/))) return { kind: "set", patch: { mode: "encre" }, say: ["SINA à côté", "SINA alongside"] };
  if (has(/^(change|changer|bascule|basculer|switch|toggle)( de| d| le| l| the)? (mode|affichage|presentation|layout|interface)$/) || has(/^(autre|other) (mode|affichage)$/)) {
    return { kind: "ask", question: ["Quel affichage veux-tu ?", "Which layout do you want?"], options: [{ label: ["SINA à côté", "SINA alongside"], command: "SINA à côté" }, { label: ["Grand écran", "Full screen"], command: "Grand écran" }] };
  }

  // Apparence
  if (nomme || has(/\bstudio\b.* en (sombre|nuit|clair|jour)$/)) {
    if (has(/\b(mode|theme|apparence|interface|affichage) (sombre|nuit)\b|\ben (sombre|nuit)\b|\bdark (mode|theme)\b|^(sombre|nuit|dark)$/)) return { kind: "set", patch: { appearance: "dark" }, say: ["Apparence sombre", "Dark appearance"] };
    if (has(/\b(mode|theme|apparence|interface|affichage) (claire?|jour)\b|\ben (clair|jour)\b|\blight (mode|theme)\b|^(clair|light)$/)) return { kind: "set", patch: { appearance: "light" }, say: ["Apparence claire", "Light appearance"] };
  }
  if (has(/\b(comme|suivre|suis) (l |le )?(appareil|systeme|ordinateur|telephone)\b|\b(system|device) (theme|appearance)\b/)) return { kind: "set", patch: { appearance: "auto" }, say: ["Apparence de l'appareil", "Device appearance"] };

  // Largeur de l'aperçu (la conversation prend l'inverse)
  const preview = /\b(apercu|preview)\b/, convo = /\b(conversation|s[iy]na)\b/;
  const grow = /\b(agrandi\w*|elargi\w*|plus (grande?|large)|bigger|larger|wider|widen|enlarge|grow)\b/;
  const shrink = /\b(redui\w*|retreci\w*|plus (petite?|etroite?)|smaller|narrower|shrink|reduce)\b/;
  if (has(preview) && has(grow)) return { kind: "width", delta: -WIDTH_STEP, say: ["Aperçu agrandi", "Preview enlarged"] };
  if (has(preview) && has(shrink)) return { kind: "width", delta: WIDTH_STEP, say: ["Aperçu réduit", "Preview reduced"] };
  if (has(convo) && !has(/\b(texte|police|caracteres|text|font)\b/) && has(grow)) return { kind: "width", delta: WIDTH_STEP, say: ["Conversation élargie", "Conversation widened"] };
  if (has(convo) && !has(/\b(texte|police|caracteres|text|font)\b/) && has(shrink)) return { kind: "width", delta: -WIDTH_STEP, say: ["Conversation réduite", "Conversation narrowed"] };
  if (!avecSina && has(/^(agrandis|agrandir|elargis|reduis|reduire|enlarge|shrink)$/)) {
    return { kind: "ask", question: ["Agrandir quoi ?", "Enlarge what?"], options: [{ label: ["L'aperçu", "The preview"], command: "Agrandis l'aperçu" }, { label: ["La conversation", "The conversation"], command: "Agrandis la conversation" }] };
  }

  // Panneau SINA épinglé / replié
  if (has(/\b(replie|replier|cache|cacher|masque|masquer|ferme|fermer)\b.*\b(s[iy]na|conversation)\b|\b(collapse|hide|close)\b.*\b(s[iy]na|conversation)\b/)) return { kind: "set", patch: { panel: "collapsed" }, say: ["SINA repliée, et repliée aussi à l'arrivée", "SINA collapsed, also on arrival"] };
  if (has(/\b(epingle|epingler|ouvre|ouvrir|affiche|afficher)\b.*\b(s[iy]na|conversation)\b|\b(s[iy]na|conversation) ouverte\b|\b(pin|open|show)\b.*\b(s[iy]na|conversation)\b/)) return { kind: "set", patch: { panel: "pinned" }, say: ["SINA ouverte, et ouverte aussi à l'arrivée", "SINA open, also on arrival"] };

  // Densité et taille du texte : jamais un mot seul (« confortable », « compact ») quand SINA peut l'attendre.
  const texte = has(/\b(texte|police|caracteres|text|font)\b/);
  if (nomme) {
    if (!texte && has(/\b(compacte?|dense|serree?)\b/)) return { kind: "set", patch: { density: "compact" }, say: ["Densité compacte", "Compact density"] };
    if (!texte && has(/\b(confortable|aeree?|spacieux|comfortable|roomy)\b/)) return { kind: "set", patch: { density: "comfortable" }, say: ["Densité confortable", "Comfortable density"] };
    if (texte && has(grow)) return { kind: "set", patch: { textSize: "large" }, say: ["Texte agrandi", "Larger text"] };
    if (texte && (has(shrink) || has(/\bnormale?\b/))) return { kind: "set", patch: { textSize: "normal" }, say: ["Texte normal", "Normal text"] };
  }

  // Réinitialisation
  if (has(/\b(reinitialise|reinitialiser|reset|restore|retablis|retablir|par defaut|default)\b/) && has(/\b(affichage|interface|reglages|apparence|display|settings|layout)\b/)) return { kind: "reset", say: ["Réglages par défaut rétablis", "Default settings restored"] };

  return null;
}

/** Applique une commande de largeur dans les bornes sûres (360 à 560 px). */
export function nextConvoWidth(current: number, delta: number): number {
  const { min, max, step } = SYNA_CONVO_WIDTH;
  return Math.min(max, Math.max(min, Math.round((current + delta) / step) * step));
}
