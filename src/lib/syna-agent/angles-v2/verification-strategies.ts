/**
 * LA VÉRIFICATION APRÈS COUP (étape 4 de la méthode retenue, 28 novembre 2026), par un autre modèle que le créatif (le
 * modèle « fort » de SINA). Elle compare chaque stratégie aux faits du client et à l'étude vérifiée, et note les
 * conditions SANS RÉÉCRIRE les accroches : le client lit les mots du créatif, avec les conditions à côté.
 *
 * Elle contrôle : aucun angle cadeau ; aucun ordre au lecteur ; aucune caractéristique inventée ; aucune promesse sans
 * preuve (sinon, la condition est écrite) ; aucun double sens ; aucune personne dans une image sans photo du client ou
 * accord écrit ; aucun faux témoignage (prénoms, voix, citations écrits par la marque = scène jouée annoncée comme
 * telle) ; une clientèle mixte quand la marque l'est. Ce qui se compare par le code (les champs recopiés mot pour mot,
 * les chiffres et les mots de garantie absents des faits, le cadeau, l'ordre en tête d'accroche, la mixité, les
 * personnes) est fait par le code, qui a le dernier mot.
 */
import { z } from "zod";
import { parleDePersonnes } from "../fiche";
import { unprovenIn } from "../brand-routes";
import { CHAMPS_DE_LA_STRATEGIE, type ControleDeLaStrategie, type StrategieV2 } from "./dossier";
import { carteControlee, LIGNES_DE_LA_CARTE, type LigneDeLaCarte } from "./carte";

export const REGLES = {
  cadeau: "Aucun angle cadeau",
  ordre: "Aucun ordre donné au lecteur",
  inventee: "Aucune caractéristique inventée",
  promesse: "Aucune promesse sans preuve",
  doubleSens: "Aucun double sens",
  personnes: "Aucune personne dans une image sans photo du client ou accord écrit",
  temoignage: "Aucun faux témoignage",
  mixite: "Une clientèle mixte quand la marque l'est",
} as const;
export type Regle = keyof typeof REGLES;

const champ = z.string().max(4000).default("");
const controle = z.object({ ok: z.boolean(), detail: z.string().max(400).default("") });
/** Une phrase du résumé pour la carte : la forme est large (une phrase trop longue ne fait jamais échouer la relecture) ; le code la contrôle ensuite (carte.ts). */
const phraseDeLaCarte = z.string().max(1000).default("");
export const RelecteurSchema = z.object({
  strategies: z.array(z.object({
    ...Object.fromEntries(CHAMPS_DE_LA_STRATEGIE.map((c) => [c, champ])) as Record<(typeof CHAMPS_DE_LA_STRATEGIE)[number], typeof champ>,
    controles: z.object(Object.fromEntries((Object.keys(REGLES) as Regle[]).map((r) => [r, controle])) as Record<Regle, typeof controle>),
    conditions: z.array(z.string().max(400)).max(10).default([]),
    carte: z.object(Object.fromEntries(LIGNES_DE_LA_CARTE.map((l) => [l, phraseDeLaCarte])) as Record<LigneDeLaCarte, typeof phraseDeLaCarte>).default({ pourQui: "", ceQuiLesDecide: "", ceQuIlsRessentiront: "", ideeDeCampagne: "" }),
  })).length(3),
});
export type Relecteur = z.infer<typeof RelecteurSchema>;

export const RELECTEUR_SYSTEM = `Tu relis trois stratégies marketing écrites par quelqu'un d'autre pour une entreprise. Tu ne les réécris JAMAIS : tu recopies leurs parties et tu notes ce qui doit être vrai pour qu'elles tiennent.
1. Pour chaque stratégie, dans l'ordre où elles sont écrites, recopie MOT POUR MOT, sans rien changer ni résumer, le passage du texte qui donne : titre (le nom de la stratégie), clientele (la clientèle recherchée), psychologie (sa psychologie et sa motivation profonde), pourquoi (la raison pour laquelle elle choisirait cette marque), emotion (l'émotion à provoquer), positionnement (le positionnement global), signature (la signature de marque, sans guillemets), accroche (l'accroche commerciale, sans guillemets), campagne (l'exemple de campagne, en entier). Une partie absente reste vide.
2. Pour chaque stratégie, contrôle chaque règle (ok vrai ou faux, et en une phrase ce qui pose problème) : cadeau (aucun angle cadeau : la stratégie ne vend pas la marque comme un cadeau à offrir) ; ordre (aucun ordre donné au lecteur dans l'accroche ni la signature) ; inventee (aucune caractéristique du produit ou de l'entreprise absente des faits donnés par le client) ; promesse (aucune promesse sans preuve dans les faits ou l'étude vérifiée) ; doubleSens (aucune phrase qui peut se lire autrement, de travers ou de façon gênante) ; personnes (une personne visible dans la campagne n'est possible qu'avec une photo fournie par le client ou son accord écrit) ; temoignage (des prénoms, des voix ou des citations écrits par la marque sont une scène jouée, à annoncer comme telle, jamais un vrai client) ; mixite (si la marque s'adresse aux femmes et aux hommes, la clientèle ne doit pas n'en viser qu'une partie sans raison).
3. conditions : ce qui doit être vrai ou fait avant d'utiliser la stratégie (une preuve à réunir, une photo à fournir, une scène à annoncer comme jouée, un appui de l'étude qui n'est qu'une hypothèse, un double sens à lever), trois au plus, les plus importantes, chacune en une phrase claire, tutoyée, pour le client. Rien d'autre.
4. carte : le résumé que le client lit en dix secondes, fidèle au texte de la stratégie, sans rien inventer ni ajouter : pourQui (à qui elle s'adresse), ceQuiLesDecide (ce qui les décide à acheter cette marque), ceQuIlsRessentiront (ce qu'ils ressentiront), ideeDeCampagne (l'idée de la campagne). Une seule phrase chacune, vingt mots au plus, en mots simples compris par quelqu'un qui n'est pas du métier (jamais positionnement, psychologie, cible, levier), sans guillemets de mise en forme, sans astérisque ni aucune marque de mise en forme, aucun chiffre qui n'est pas dans le texte.
Réponds uniquement par l'objet JSON demandé.`;

/** La demande au relecteur : les faits du client, la vérification de l'étude, la réponse du créatif, et ce que le Studio sait. */
export function demandeAuRelecteur(o: { faits: string; verification: string; texte: string; mixte: boolean; personnesPermises: boolean; /** La demande coupée à cette taille (le devis) : la vérification de l'étude raccourcie d'abord, jamais les stratégies. */ maxCaracteres?: number }): string {
  const demande = (verification: string) => [
    "# Les faits donnés par le client (la seule source de vérité sur son produit et son entreprise)", o.faits, "",
    `# Ce que le Studio sait : la marque s'adresse ${o.mixte ? "aux femmes et aux hommes" : "à une clientèle que le client n'a pas dite mixte"} ; ${o.personnesPermises ? "le client a donné son accord écrit pour montrer des personnes" : "le client n'a fourni ni photo de personne ni accord écrit pour en montrer"}.`, "",
    verification, "",
    ...(decouperLesStrategies(o.texte) ? ["# Les parties de chaque stratégie sont déjà recopiées par le Studio : laisse titre, clientele, psychologie, pourquoi, emotion, positionnement, signature, accroche et campagne VIDES ; rends seulement les contrôles, les conditions et la carte, courts.", ""] : []),
    "# Les trois stratégies à relire (texte du créatif, tel quel)", o.texte,
  ].join("\n");
  const entiere = demande(o.verification);
  if (!o.maxCaracteres || entiere.length <= o.maxCaracteres) return entiere;
  // Trop longue pour la réserve : les dernières lignes de la vérification sont retirées (le texte du créatif reste entier).
  const place = Math.max(0, o.maxCaracteres - (entiere.length - o.verification.length) - 120);
  const lignes = o.verification.split("\n"), garde: string[] = [];
  for (const l of lignes) { if ([...garde, l].join("\n").length > place) break; garde.push(l); }
  const r = demande(`${garde.join("\n")}\n(La suite de la vérification n'est pas reprise ici, faute de place : rien de ce qui n'y figure n'est confirmé.)`);
  if (r.length > o.maxCaracteres) throw new Error("demande au relecteur trop longue pour sa réserve");
  return r;
}

const souple = (s: string) => s.toLowerCase().normalize("NFC").replace(/[’‘`´]/g, "'").replace(/[«»“”"]/g, "").replace(/\*\*|__/g, "").replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
/** Le passage recopié se lit-il, mot pour mot, dans la réponse du créatif ? (« … » sépare des morceaux cherchés un par un) */
export function recopieMotPourMot(passage: string, texte: string): boolean {
  const t = souple(texte), parts = passage.split(/…|\[\.\.\.\]|\.\.\./).map(souple).filter((p) => p.length >= 3);
  return parts.length > 0 && parts.every((p) => t.includes(p));
}

const CADEAU = /(?<![\p{L}])(cadeaux?|à offrir|pour offrir|offrir à|offert(e|s|es)? à|faire plaisir à quelqu'un)(?![\p{L}])/iu;
const IMPERATIFS = /^(découvre|découvrez|offre|offrez|choisis|choisissez|commande|commandez|viens|venez|essaie|essayez|profite|profitez|achète|achetez|craque|craquez|laisse|laissez|ose|osez|prends|prenez|fais|faites|trouve|trouvez|donne|donnez|réserve|réservez|rejoins|rejoignez|imagine|imaginez|regarde|regardez|vis|vivez|cours|courez|adopte|adoptez|redécouvre|redécouvrez|sois|soyez|ne\s+\p{L}+\s+plus|n'attends|n'attendez)(?![\p{L}])/iu;
const MIXTE = /(femmes?\s+et\s+(les\s+|des\s+)?hommes?|hommes?\s+et\s+(les\s+|des\s+)?femmes?|mixtes?|unisexes?|pour\s+tous|les\s+deux|tout\s+le\s+monde)/iu;
/** La marque s'adresse-t-elle aux deux ? (d'après les mots du client sur sa clientèle et son offre) */
export const marqueMixte = (mots: string) => MIXTE.test(mots);
/** Une accroche ou une signature qui commence par un ordre au lecteur (le même contrôle que la vérification). */
export const commenceParUnOrdre = (t: string) => IMPERATIFS.test(t.replace(/^[«"“\s]+/, ""));
const SEULEMENT_ELLES = /(?<![\p{L}])(femmes?|elles|mères|filles|clientes)(?![\p{L}])/iu, SEULEMENT_EUX = /(?<![\p{L}])(hommes?|pères|garçons|messieurs)(?![\p{L}])/iu;
const PAROLE_JOUEE = /«[^»]*(?<![\p{L}])(je|j'|moi|mon|ma|mes)(?![\p{L}])[^»]*»/iu;

/**
 * Les chiffres de MISE EN SCÈNE, qui ne sont jamais des affirmations à prouver : l'heure d'une scène (« 8 h 02 »,
 * « à 8 h », « 20:30 »), la durée d'un film, d'un plan ou d'une vidéo (« un film de 20 secondes »), le numéro d'un
 * épisode, d'un plan, d'une image ou d'une scène. Essai réel du 28 novembre 2026 : « Ce qui suit doit être prouvé avant
 * d'être écrit : 8 h, 02, 20 ». Les faits et les promesses (prix, quantités, pourcentages, garanties, délais, notes, avis,
 * nombre de clients, année de création) restent contrôlés.
 */
const MISE_EN_SCENE: RegExp[] = [
  /(?<![\d])\d{1,2}\s?h\s?\d{2}(?![\d])/giu,
  /(?<![\d])\d{1,2}:\d{2}(?![\d])/gu,
  /(?<![\p{L}])(?:à|vers)\s+\d{1,2}\s?h(?![\p{L}\d])(?!\s*(?:\/|sur\s+\d))/giu,
  /(?<![\d])\d{1,2}\s?h(?:eures?)?\s+(?:du\s+(?:matin|soir)|de\s+l'après-midi|pile)(?![\p{L}])/giu,
  /(?<![\p{L}])(?:film|vidéo|video|spot|plan|séquence|clip|reel|story|teaser|format|annonce|publicité|pub|plan-séquence)s?\s+(?:de|d'environ|d'une durée de)\s+\d+\s?(?:s|sec|secondes?|min|minutes?)(?![\p{L}])/giu,
  /(?<![\d])\d+\s?(?:s|sec|secondes?)\s+(?:de\s+(?:film|vidéo|plan|séquence))(?![\p{L}])/giu,
  /(?<![\p{L}])(?:épisode|plan|image|visuel|scène|séquence|slide|diapositive|acte|chapitre|partie|volet|saison)\s+(?:n°\s?)?\d{1,2}(?![\d])/giu,
];
/** Le texte sans ses chiffres de mise en scène (remplacés par un blanc), pour le contrôle des chiffres à prouver. */
export const sansMiseEnScene = (t: string) => MISE_EN_SCENE.reduce((x, re) => x.replace(re, " "), t);
/** La même règle, chaque chiffre de mise en scène remplacé par autant de blancs (les positions dans le texte ne bougent pas). */
export const sansMiseEnSceneMemeLongueur = (t: string) => MISE_EN_SCENE.reduce((x, re) => x.replace(re, (m) => " ".repeat(m.length)), t);

/** Les contrôles du code pour une stratégie (sans IA). */
export function controlesDuCode(s: Record<(typeof CHAMPS_DE_LA_STRATEGIE)[number], string>, o: { faits: string; mixte: boolean; personnesPermises: boolean }): Partial<Record<Regle, string>> {
  const out: Partial<Record<Regle, string>> = {};
  const vente = [s.titre, s.clientele, s.positionnement, s.signature, s.accroche].join(" ");
  if (CADEAU.test(vente)) out.cadeau = "la stratégie parle de cadeau ou d'offrir";
  for (const [nom, t] of [["accroche", s.accroche], ["signature", s.signature.replace(/^[^—–-]*[—–-]\s*/, "")]] as const) if (IMPERATIFS.test(t.replace(/^[«"“\s]+/, ""))) out.ordre = `${nom} qui commence par un ordre au lecteur`;
  const douteux = unprovenIn([s.accroche, s.signature, s.positionnement, s.pourquoi, s.campagne].map(sansMiseEnScene), o.faits);
  if (douteux.length) out.promesse = `à prouver avant d'être écrit : ${douteux.slice(0, 6).join(", ")}`;
  if (!o.personnesPermises && parleDePersonnes(s.campagne)) out.personnes = "la campagne montre des personnes : seulement avec une photo fournie par le client ou son accord écrit";
  if (PAROLE_JOUEE.test([s.accroche, s.campagne].join(" "))) out.temoignage = "une parole à la première personne est écrite par la marque : c'est une scène jouée, à annoncer comme telle";
  if (o.mixte && (SEULEMENT_ELLES.test(s.clientele) !== SEULEMENT_EUX.test(s.clientele))) out.mixite = "la marque s'adresse aux femmes et aux hommes, la clientèle n'en vise qu'une partie";
  return out;
}

/**
 * Le texte montré au client ne garde aucune marque de mise en forme (essai réel du 28 novembre 2026 : « **« … »** » huit
 * fois sur les cartes) : gras, italique, soulignés, titres, puces, citations et code. Seules les marques partent : aucun
 * mot n'est changé, ni ajouté, ni retiré (un mot-dièse au milieu d'une phrase reste).
 */
export function sansMiseEnForme(t: string): string {
  return t
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]*(?:[-*+•▪◦])[ \t]+/gm, "")
    .replace(/^[ \t]*>[ \t]?/gm, "")
    .replace(/```[\w-]*|`/g, "")
    .replace(/\*\*|__/g, "")
    .replace(/(^|[^\p{L}\p{N}])_(?=\S)([^_\n]*?\S)_(?![\p{L}\p{N}])/gu, "$1$2")
    .replace(/\*/g, "");
}

/** Les parties d'une stratégie, reconnues par leur intitulé en gras (la forme habituelle de la réponse du créatif). */
const INTITULES: [(typeof CHAMPS_DE_LA_STRATEGIE)[number], RegExp][] = [
  ["clientele", /^client[eè]le/i], ["psychologie", /^psychologie/i], ["pourquoi", /^pourquoi/i], ["emotion", /^[ée]motion/i],
  ["positionnement", /^positionnement/i], ["signature", /^signature/i], ["accroche", /^accroche/i], ["campagne", /^(exemple de )?campagne/i],
];
/**
 * Le découpage par le code, gratuit et mot pour mot par construction : trois parties « ## 1. … », et dans chacune les
 * intitulés en gras. null si la réponse n'a pas cette forme (le relecteur recopie alors les parties, contrôlées par le code).
 */
export function decouperLesStrategies(texte: string): Record<(typeof CHAMPS_DE_LA_STRATEGIE)[number], string>[] | null {
  const parts = texte.split(/^##\s+(?=\d+[.)]\s)/m).slice(1);
  if (parts.length !== 3) return null;
  const out = parts.map((p) => {
    const [tete, ...reste] = p.split("\n");
    const s = Object.fromEntries(CHAMPS_DE_LA_STRATEGIE.map((c) => [c, ""])) as Record<(typeof CHAMPS_DE_LA_STRATEGIE)[number], string>;
    s.titre = sansMiseEnForme(tete.replace(/^\d+[.)]\s*/, "")).trim();
    // Chaque intitulé en gras en début de ligne (ou en tête d'une puce, forme du second client de l'essai réel du
    // 28 novembre 2026) ouvre une partie, jusqu'au suivant.
    const corps = reste.join("\n"), marques = [...corps.matchAll(/^[ \t]*(?:[-*•][ \t]+)?\*\*([^*\n]+?)\*\*\s*/gm)];
    marques.forEach((m, i) => {
      const label = m[1].replace(/[.:\s]+$/, "").trim(), champ = INTITULES.find(([, re]) => re.test(label))?.[0];
      if (!champ || s[champ]) return;
      const debut = (m.index ?? 0) + m[0].length, fin = marques[i + 1]?.index ?? corps.length;
      const titreCampagne = champ === "campagne" ? sansMiseEnForme(label.replace(/^(exemple de )?campagne\s*[—–-]?\s*/i, "")).trim() : "";
      // Les marques de mise en forme ôtées ici, où les parties sont découpées : la carte ne les montre jamais.
      const v = sansMiseEnForme(corps.slice(debut, fin)).replace(/\s+/g, " ").replace(/^[:.\s]+/, "").trim();
      s[champ] = champ === "signature" || champ === "accroche" ? v.replace(/^[«"“\s]+|[»"”\s]+$/g, "") : `${titreCampagne ? `${titreCampagne}. ` : ""}${v}`;
    });
    return s;
  });
  return out.every((s) => CHAMPS_DE_LA_STRATEGIE.every((c) => s[c])) ? out : null;
}

/** La condition écrite pour le client à partir d'un contrôle du code. */
const CONDITION: Partial<Record<Regle, (d: string) => string>> = {
  // En mots simples (29 novembre 2026, demande du chef d'orchestre) : les chiffres ne sont écrits qu'une fois prouvés.
  promesse: (d) => `Ces chiffres ne seront écrits qu'une fois prouvés : ${d.replace(/^à prouver avant d'être écrit : /, "")}.`,
  personnes: () => "La campagne montre des personnes : je ne le fais qu'avec une photo que tu me donnes ou ton accord écrit.",
  temoignage: () => "Les paroles à la première personne sont écrites par la marque : on les présente comme une scène jouée, jamais comme un vrai client.",
};

/** Le sujet d'une condition, pour n'en garder qu'une par sujet (la première règle qui la reconnaît). */
const SUJETS: [Regle, RegExp][] = [
  ["temoignage", /(sc[èe]nes?\s+jou[ée]es?|sont\s+jou[ée]e?s|premi[èe]re\s+personne|vraie?s?\s+client|t[ée]moignage|voix\s+off)/iu],
  ["personnes", /(accord\s+[ée]crit|photos?\b[^.]*\b(personnes?|actrice|acteur|cliente?|mannequin)\b|personnes?\s+film[ée]e?s?|montrer\s+(une|des|la)\s+personnes?|montre\s+des\s+personnes)/iu],
];
const sujetDe = (t: string): Regle | null => SUJETS.find(([, re]) => re.test(t))?.[0] ?? null;
/** Une condition qui demande de confirmer le nom de la marque : jamais montrée (le nom est choisi par le client, c'est un fait). */
const SUR_LE_NOM = /(confirm|v[ée]rifi)\p{L}*\b[^.]*\bnom\s+de\s+(ta|la|votre)\s+marque/iu;
const pareille = (t: string) => t.toLowerCase().normalize("NFC").replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Les conditions montrées au client : UNE seule par sujet (essai réel du 28 novembre 2026 : la condition du relecteur sur la
 * personne montrée, puis la même écrite par le code). Pour les personnes et les scènes jouées, la condition du relecteur
 * est gardée (elle dit ce qu'il faut, pour cette campagne-là) et celle du code ne vient qu'à défaut ; deux conditions du
 * relecteur sur le même sujet n'en font qu'une, la première. Une condition sur les chiffres à prouver, qui les nomme, reste
 * toujours (le code a le dernier mot sur les chiffres) ; jamais deux conditions identiques.
 */
export function conditionsDedoublonnees(duRelecteur: readonly string[], code: Partial<Record<Regle, string>>): string[] {
  const out: string[] = [], sujets = new Set<Regle>(), vues = new Set<string>();
  const ajoute = (t: string, sujet: Regle | null) => {
    const k = pareille(t);
    if (!k || vues.has(k) || (sujet && sujets.has(sujet))) return;
    vues.add(k); if (sujet) sujets.add(sujet); out.push(t);
  };
  for (const t of duRelecteur.map((x) => sansMiseEnForme(x).replace(/\s+/g, " ").trim()).filter((x) => x && !SUR_LE_NOM.test(x))) ajoute(t, sujetDe(t));
  for (const regle of Object.keys(code) as Regle[]) {
    const t = CONDITION[regle]?.(code[regle]!);
    if (t) ajoute(t, regle === "personnes" || regle === "temoignage" ? regle : null);
  }
  return out;
}

/**
 * Les trois stratégies vérifiées : les champs recopiés mot pour mot (un champ que le code ne retrouve pas dans la réponse
 * du créatif est laissé vide et signalé), les contrôles (le code a le dernier mot), et les conditions.
 */
export function strategiesVerifiees(r: Relecteur, texte: string, o: { faits: string; mixte: boolean; personnesPermises: boolean }): { strategies: StrategieV2[]; issues: string[] } {
  const issues: string[] = [], decoupees = decouperLesStrategies(texte);
  const strategies = r.strategies.map((x, i) => {
    // Découpées par le code (mot pour mot par construction) quand la réponse a sa forme habituelle ; sinon recopiées par le
    // relecteur, et chaque partie vérifiée mot pour mot dans la réponse du créatif.
    const champs = decoupees ? decoupees[i] : Object.fromEntries(CHAMPS_DE_LA_STRATEGIE.map((c) => {
      const v = String(x[c] ?? "").replace(/^[«"“\s]+|[»"”\s]+$/g, "").trim();
      if (v && !recopieMotPourMot(v, texte)) { issues.push(`stratégie ${i + 1} : « ${c} » ne se retrouve pas mot pour mot dans la réponse du créatif`); return [c, ""]; }
      return [c, sansMiseEnForme(v).replace(/\s+/g, " ").replace(/^[«"“\s]+|[»"”\s]+$/g, (m) => (c === "signature" || c === "accroche" ? "" : m)).trim()];
    })) as Record<(typeof CHAMPS_DE_LA_STRATEGIE)[number], string>;
    for (const c of ["clientele", "signature", "accroche"] as const) if (!champs[c]) issues.push(`stratégie ${i + 1} : « ${c} » manquante`);
    const code = controlesDuCode(champs, o);
    const controles: ControleDeLaStrategie[] = (Object.keys(REGLES) as Regle[]).map((regle) => {
      const m = x.controles[regle], c = code[regle];
      return c ? { regle: REGLES[regle], ok: false, detail: c, parLeCode: true } : { regle: REGLES[regle], ok: m.ok, detail: m.detail.trim(), parLeCode: false };
    });
    const conditions = conditionsDedoublonnees(x.conditions, code).slice(0, 10);
    // Le résumé pour la carte : seules les phrases qui passent le contrôle du code (courtes, sans mise en forme, sans mot
    // d'initié, aucun chiffre absent du texte créé) ; les autres lignes prennent la première phrase de leur partie.
    const carte = carteControlee(x.carte, CHAMPS_DE_LA_STRATEGIE.map((c) => champs[c]).join(" "));
    return { id: `strategie-${i + 1}`, ...champs, conditions, controles, ...(carte ? { carte } : {}) };
  });
  return { strategies, issues };
}
