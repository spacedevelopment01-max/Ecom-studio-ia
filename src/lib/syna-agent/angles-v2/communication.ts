/**
 * UNE FOIS SON ANGLE CHOISI (méthode retenue le 28 novembre 2026, docs/studio/METHODE-ANGLES-RETENUE.md) : « toute la
 * communication est développée autour de lui (site, textes, publications, publicités, direction photo, e-mails). L'étude
 * et les angles sont gardés et réutilisés par toutes les étapes ; on ne refait pas la recherche. »
 *
 * Ce module lit, SANS AUCUN APPEL, la stratégie choisie par le client (le parcours) et l'étude vérifiée (la mémoire
 * `angles.v2.dossier`), et rend ce que lisent les consommateurs :
 *  - la consigne des textes : la stratégie mot pour mot, ses conditions et les règles du propriétaire en LIMITES, et les
 *    seules affirmations de l'étude au verdict « confirmé » (une affirmation simple, avec sa page) ; le reste de l'étude a
 *    servi à bâtir la stratégie et ne s'écrit jamais comme un fait ;
 *  - pour le contrôle des promesses par le code (`lintClaims`) : les chiffres de l'étude qui ne sont pas confirmés (avec
 *    leur unité), et le contrôle des scènes jouées.
 * Sans angle (son choix) ou avec une stratégie d'avant la méthode retenue : rien (aucun consommateur n'en parle).
 */
import { json, one } from "../../db";
import { loadProject } from "../../projects";
import { listProducts } from "../../products/catalog";
import type { Journey } from "../journey";
import type { SinaAngle } from "../angles";
import { chiffresAvecUnite } from "./affirmations-simples";
import { lireDossier, type DossierDesAngles, type LigneVerifiee, type StrategieV2 } from "./dossier";
import { commenceParUnOrdre, REGLES } from "./verification-strategies";

/** Les règles qui tiennent pour toute stratégie, en plus des conditions écrites par la vérification. */
export const LIMITES_DE_LA_METHODE = [
  "Rien n'est promis sans preuve : seuls les faits donnés par le client et les affirmations de l'étude au verdict « confirmé » s'écrivent comme des faits.",
  "Aucune personne dans une image sans photo fournie par le client ou son accord écrit.",
  "Une scène jouée (prénoms, voix ou paroles écrites par la marque) est annoncée comme telle, jamais présentée comme un vrai client.",
  "Jamais d'angle cadeau : la marque ne se vend pas comme un cadeau à offrir.",
  "Aucun ordre donné au lecteur dans les accroches.",
  "Aucune caractéristique du produit ou de l'entreprise inventée.",
] as const;

export type AffirmationConfirmee = { texte: string; url: string; portee: string };
export type CommunicationDeLaStrategie = {
  strategie: StrategieV2;
  /** Les seules affirmations de l'étude qui peuvent servir de preuve (verdict « confirmé »). */
  confirmees: AffirmationConfirmee[];
  /** Les conditions de la vérification, puis les règles de la méthode : des limites, jamais des idées. */
  limites: string[];
  /** Les chiffres de l'étude non confirmés (« 28|€ »), hors ceux du client : jamais écrits comme des faits. */
  etudeNonConfirmee: string[];
};

/** Le parcours du projet, lu dans sa conversation avec SINA (une conversation par projet). */
function parcoursDuProjet(projectId: string): Journey | null {
  try {
    const r = one<{ state_json: string | null }>("SELECT state_json FROM agent_conversations WHERE project_id=?", projectId);
    const p = r ? json<any>(r.state_json ?? "{}", {})?.parcours : null;
    return p && p.version === 1 ? (p as Journey) : null;
  } catch { return null; }
}

/** La stratégie de la méthode retenue choisie par le client (aucune quand il a choisi de ne pas en faire). */
export function strategieChoisie(j: Pick<Journey, "angleChoice" | "angles" | "sansAngle"> | null | undefined): StrategieV2 | null {
  if (!j?.angleChoice || j.angles?.methode !== "v2") return null;
  const id = j.angleChoice.ids?.[0] ?? j.angleChoice.id;
  const a: SinaAngle | undefined = j.angles.list.find((x) => x.id === id);
  return a?.strategie ?? null;
}

/** Les affirmations de l'étude au verdict « confirmé », et elles seules. */
export function affirmationsConfirmees(d: DossierDesAngles): AffirmationConfirmee[] {
  const v = d.verification;
  if (!v || v.nonFaite) return [];
  const vues = new Set<string>();
  return v.lignes.filter((l) => l.verdict === "confirme" && l.affirmation.trim()).flatMap((l) => {
    const k = `${l.affirmation}\u0000${l.url}`;
    if (vues.has(k)) return [];
    vues.add(k);
    return [{ texte: l.affirmation.replace(/\s+/g, " ").trim(), url: l.url, portee: (l.portee ?? "").trim() }];
  });
}

/** Les chiffres de l'étude qui ne sont pas confirmés, avec leur unité, moins ceux du client et ceux confirmés. */
export function chiffresNonConfirmes(d: DossierDesAngles, connus = ""): string[] {
  const lignes: LigneVerifiee[] = d.verification?.lignes ?? [];
  const nonConf = lignes.length && !d.verification?.nonFaite
    ? lignes.filter((l) => l.verdict !== "confirme").map((l) => l.affirmation)
    : (d.etude?.affirmations ?? []).map((a) => a.texte);
  const permis = new Set([...affirmationsConfirmees(d).flatMap((a) => chiffresAvecUnite(a.texte)), ...chiffresAvecUnite(connus)]);
  // Un nombre nu de moins de trois chiffres (« 13 ») se confond avec tout : seul celui qui porte son unité compte.
  const significatif = (x: string) => { const [n, u] = x.split("|"); return !!u || n.replace(/\D/g, "").length >= 3; };
  return [...new Set(nonConf.flatMap((t) => chiffresAvecUnite(t)))].filter((x) => significatif(x) && !permis.has(x));
}

/** La stratégie choisie du projet, lue dans son parcours (sans appel) ; null sans angle de la méthode retenue. */
export function strategieDuProjet(projectId: string | null | undefined): StrategieV2 | null {
  if (!projectId) return null;
  try { return strategieChoisie(parcoursDuProjet(projectId)); } catch { return null; }
}

/**
 * LA STRATÉGIE N'EST JAMAIS RECOPIÉE (29 novembre 2026, essai réel : le plan de l'accueil dessiné avait repris presque mot
 * pour mot le positionnement). Seules l'accroche et la signature peuvent être reprises telles quelles dans un texte pour le
 * visiteur ; les autres champs (positionnement, psychologie et motivation, pourquoi, clientèle, émotion, exemple de
 * campagne, et le nom de l'angle) guident les textes, jamais recopiés. Le contrôle : une suite de PLUS DE
 * `RECOPIE_MOTS_MAX` mots consécutifs reprise de l'un d'eux (casse, ponctuation, accents et apostrophes ignorés) est un défaut.
 */
export const RECOPIE_MOTS_MAX = 5;
/** Les champs de la stratégie qui ne se recopient jamais (l'accroche et la signature, si). */
export const CHAMPS_JAMAIS_RECOPIES = ["positionnement", "psychologie", "pourquoi", "clientele", "emotion", "campagne", "titre"] as const;
/** La règle, dite à ceux qui écrivent et à ceux qui jugent (consigne commune, publications, publicités, plan de l'accueil). */
export const REGLE_DE_LA_RECOPIE = `La stratégie (clientèle, psychologie et motivation, pourquoi, émotion, positionnement, exemple de campagne) est une consigne pour toi, jamais un texte à recopier : aucune phrase pour le visiteur ne reprend plus de ${RECOPIE_MOTS_MAX} mots à la suite de l'un de ces champs ; seules l'accroche et la signature peuvent être reprises telles quelles.`;
export type RecopieDeLaStrategie = { suite: string; champ: (typeof CHAMPS_JAMAIS_RECOPIES)[number] };
const LIBELLE_RECOPIE: Record<RecopieDeLaStrategie["champ"], string> = { positionnement: "le positionnement", psychologie: "la psychologie de la clientèle", pourquoi: "le pourquoi", clientele: "la clientèle", emotion: "l'émotion", campagne: "l'exemple de campagne", titre: "le nom de l'angle" };
/** Les mots d'un texte, ramenés à leur forme simple (sans accents ni casse ; ponctuation et apostrophes séparent), avec leur place. */
function motsDe(t: string): { mot: string; debut: number; fin: number }[] {
  const out: { mot: string; debut: number; fin: number }[] = [];
  for (const m of String(t ?? "").matchAll(/[\p{L}\p{M}\p{N}]+/gu)) out.push({ mot: m[0].normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(), debut: m.index!, fin: m.index! + m[0].length });
  return out;
}
const suitesDe = (mots: string[], n: number) => { const out = new Set<string>(); for (let i = 0; i + n <= mots.length; i++) out.add(mots.slice(i, i + n).join(" ")); return out; };
/**
 * Les suites d'un texte pour le visiteur reprises de la stratégie (plus de `RECOPIE_MOTS_MAX` mots consécutifs d'un champ
 * qui ne se recopie jamais), telles qu'écrites dans le texte, avec le champ repris. Une suite qui tient dans l'accroche ou
 * la signature est permise. Sans IA ; rien sans stratégie.
 */
export function recopieDeLaStrategie(texte: string, s: StrategieV2 | null | undefined): RecopieDeLaStrategie[] {
  if (!s || !texte?.trim()) return [];
  const n = RECOPIE_MOTS_MAX + 1, mots = motsDe(texte);
  if (mots.length < n) return [];
  const permises = new Set([...suitesDe(motsDe(s.accroche ?? "").map((x) => x.mot), n), ...suitesDe(motsDe(s.signature ?? "").map((x) => x.mot), n)]);
  const champs = CHAMPS_JAMAIS_RECOPIES.map((c) => ({ champ: c, suites: suitesDe(motsDe(String(s[c] ?? "")).map((x) => x.mot), n) }));
  const out: RecopieDeLaStrategie[] = [];
  let i = 0;
  while (i + n <= mots.length) {
    const cle = mots.slice(i, i + n).map((x) => x.mot).join(" ");
    const c = permises.has(cle) ? undefined : champs.find((x) => x.suites.has(cle));
    if (!c) { i++; continue; }
    // La suite la plus longue reprise du même champ, à partir d'ici.
    let k = i + n;
    while (k < mots.length) { const suivante = mots.slice(k - n + 1, k + 1).map((x) => x.mot).join(" "); if (!c.suites.has(suivante) || permises.has(suivante)) break; k++; }
    out.push({ suite: texte.slice(mots[i].debut, mots[k - 1].fin), champ: c.champ });
    i = k;
  }
  return out;
}
/** Le champ repris, en mots simples (« le positionnement »). */
export const libelleDeLaRecopie = (r: RecopieDeLaStrategie) => LIBELLE_RECOPIE[r.champ];
/** Le défaut d'une recopie, en clair, pour celui qui réécrit : le champ repris, la suite, et ce qu'il faut faire. */
export const recopieEnClair = (r: RecopieDeLaStrategie) => `« ${r.suite} » recopie ${LIBELLE_RECOPIE[r.champ]} de la stratégie : garde l'idée, écris-la avec tes mots (plus de ${RECOPIE_MOTS_MAX} mots à la suite ne se reprennent jamais ; seules l'accroche et la signature peuvent l'être)`;

/** Ce que la communication lit de la stratégie choisie ; null sans stratégie de la méthode retenue. */
export function communicationDuProjet(projectId: string, j?: Journey | null, connus = ""): CommunicationDeLaStrategie | null {
  const s = strategieChoisie(j ?? parcoursDuProjet(projectId));
  if (!s) return null;
  const d = lireDossier(projectId);
  return {
    strategie: s,
    confirmees: affirmationsConfirmees(d),
    limites: [...new Set([...s.conditions.map((c) => c.trim()).filter(Boolean), ...LIMITES_DE_LA_METHODE])],
    etudeNonConfirmee: chiffresNonConfirmes(d, connus),
  };
}

/**
 * L'accroche de la stratégie, quand elle peut se reprendre : jamais quand elle commence par un ordre au lecteur, ni quand
 * la vérification a relevé un ordre dans l'accroche ou la signature (règle du propriétaire : aucun ordre au lecteur).
 */
export function accrocheSansOrdre(s: StrategieV2): string {
  const t = s.accroche.trim();
  return !t || commenceParUnOrdre(t) || s.controles.some((c) => c.regle === REGLES.ordre && !c.ok) ? "" : t;
}
/** La signature, quand elle peut se reprendre mot pour mot (jamais un ordre au lecteur). */
export function signatureSansOrdre(s: StrategieV2): string {
  const t = s.signature.trim();
  return !t || commenceParUnOrdre(t.replace(/^[^—–-]*[—–-]\s*/, "")) || commenceParUnOrdre(t) ? "" : t;
}

const bref = (t: string, n: number) => { const c = t.replace(/\s+/g, " ").trim(); return c.length > n ? `${c.slice(0, n - 1)}…` : c; };
const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
/** Les affirmations confirmées gardées dans la consigne, au plus (la consigne reste courte : elle part à chaque écriture). */
export const CONFIRMEES_MAX = 12;

/**
 * La consigne des textes (site, textes, publications, e-mails) : la stratégie choisie, ses limites, et les seules
 * affirmations confirmées de l'étude. Bornée (environ 3 500 signes) : elle part avec chaque écriture.
 */
/** La consigne au plus (signes) : elle part avec chaque écriture du site et du plan des publications (plafonds remesurés le 29 novembre 2026). */
export const CONSIGNE_MAX_SIGNES = 4500;
export function consigneDeLaStrategie(c: CommunicationDeLaStrategie): string {
  const s = c.strategie;
  const champ = (libelle: string, v: string, n = 260) => (v.trim() ? `- ${libelle} : ${bref(v, n)}` : "");
  const tete = [
    "STRATÉGIE MARKETING CHOISIE PAR LE CLIENT (toute sa communication se construit autour d'elle : la même clientèle, la même émotion, le même positionnement, partout) :",
    champ("L'angle", s.titre, 160),
    champ("La clientèle recherchée", s.clientele),
    champ("Sa psychologie et sa motivation profonde", s.psychologie),
    champ("Pourquoi elle choisirait la marque", s.pourquoi),
    champ("L'émotion à provoquer", s.emotion, 200),
    champ("Le positionnement", s.positionnement),
    signatureSansOrdre(s) ? `- La signature (mot pour mot, quand elle sert) : « ${bref(s.signature, 160)} »` : "",
    accrocheSansOrdre(s) ? `- L'accroche (une piste, pas un texte à répéter partout) : « ${bref(s.accroche, 200)} »`
      : s.accroche.trim() ? "- L'accroche proposée donne un ordre au lecteur : elle ne se reprend jamais telle quelle ; l'idée reste, les mots changent, sans aucun ordre." : "",
    champ("Un exemple de campagne", s.campagne, 320),
    `- ${REGLE_DE_LA_RECOPIE}`,
    "LIMITES DE CETTE STRATÉGIE (à tenir dans chaque texte et chaque image, avant tout le reste) :",
    ...c.limites.map((l) => `- ${bref(l, 200)}`),
  ].filter(Boolean);
  const fin = "Le reste de l'étude a servi à bâtir cette stratégie : il donne le ton, jamais un fait écrit (aucun chiffre, aucun prix, aucune citation de l'étude hors de la liste ci-dessus).";
  const etude = (n: number) => n > 0
    ? `CE QUE L'ÉTUDE DU MARCHÉ CONFIRME (vérifié sur sa page ; les SEULES affirmations de l'étude qui peuvent servir de preuve, à reprendre exactement, jamais attribuées à la marque) :\n${c.confirmees.slice(0, n).map((a) => `- ${bref(a.texte, 200)}${a.portee ? ` (${bref(a.portee, 60)})` : ""}${host(a.url) ? ` [${host(a.url)}]` : ""}`).join("\n")}`
    : c.confirmees.length ? "CE QUE L'ÉTUDE DU MARCHÉ CONFIRME : rien qui tienne dans cette consigne ; aucune affirmation de l'étude ne s'écrit comme un fait." : "L'ÉTUDE DU MARCHÉ : aucune de ses affirmations n'est confirmée ; aucune ne s'écrit comme un fait.";
  // Bornée : les affirmations confirmées les dernières de la liste tombent d'abord (jamais une limite).
  for (let n = Math.min(CONFIRMEES_MAX, c.confirmees.length); ; n--) {
    const t = [...tete, etude(n), fin].join("\n");
    if (t.length <= CONSIGNE_MAX_SIGNES || n <= 0) return t;
  }
}

/** En une ligne, pour un regard qui ne lit pas tout le dossier (le second regard sur la conception du site). */
export function strategieEnBref(s: StrategieV2): string {
  return `« ${bref(s.titre, 120)} » — pour : ${bref(s.clientele, 200)} ; émotion : ${bref(s.emotion, 120)} ; positionnement : ${bref(s.positionnement, 160)}`;
}

/** La direction photo de la stratégie (photos du site et des publications) : sa clientèle, son émotion, sa campagne, ses limites d'image. */
export function directionPhotoDeLaStrategie(c: CommunicationDeLaStrategie): string {
  const s = c.strategie;
  return `Stratégie choisie par le client, à faire ressentir dans chaque photo : « ${bref(s.titre, 120)} », pour ${bref(s.clientele, 200)} ; émotion : ${bref(s.emotion, 160)} ; idée de campagne : ${bref(s.campagne, 300)}. Limites d'image : aucune personne sans photo fournie par le client ou son accord écrit ; une scène jouée est annoncée comme telle ; jamais une mise en scène de cadeau.`;
}

/**
 * Un témoignage écrit par la marque, présenté comme un vrai client : une citation suivie d'un prénom (« … » — Claire), ou
 * un prénom qui « témoigne », sans que le texte dise que la scène est jouée. Contrôlé par le code (condition de la
 * vérification : « des prénoms, des voix ou des citations écrits par la marque sont une scène jouée »).
 */
const ATTRIBUTION = /[»”"]\s*[—–-]\s*\p{Lu}\p{Ll}+(?:\s+\p{Lu}\.?)?(?:\s*,\s*\p{Lu}\p{Ll}+|\s+\d{2}\s+ans)?(?![\p{L}])|(?<![\p{L}])\p{Lu}\p{Ll}+(?:,\s+\d{2}\s+ans,?)?\s+(?:témoigne|raconte|nous confie|nous dit)(?![\p{L}])/u;
const ANNONCEE = /sc[èe]ne jou[ée]e|mise en sc[èe]ne|sc[èe]ne imagin[ée]e|personnage|t[ée]moignage imagin[ée]|histoire imagin[ée]e|fiction/iu;
export function temoignageNonAnnonce(texte: string): string | null {
  if (!texte || ANNONCEE.test(texte)) return null;
  const m = texte.match(ATTRIBUTION);
  return m ? m[0].trim() : null;
}

/**
 * Le contrôle des limites par le code, posé dans le contrôle des promesses (`lintClaims`, champ `limites`) : un chiffre de
 * l'étude qui n'est pas confirmé, écrit comme un fait ; un témoignage écrit par la marque qui n'est pas annoncé comme une
 * scène jouée ; une suite de mots recopiée de la stratégie (`recopieDeLaStrategie`). Rend une fonction pure (aucune lecture), appelée sur chaque texte.
 */
export type ControleDesLimites = (texte: string) => { term: string; label: string }[];
/** Le libellé d'une recopie de la stratégie dans le contrôle des promesses (les publications et les publicités le disent à part). */
export const RECOPIE_LABEL = "phrase recopiée de la stratégie : l'idée reste, à écrire avec d'autres mots";
export function controleDesLimites(c: CommunicationDeLaStrategie): ControleDesLimites {
  const interdits = new Set(c.etudeNonConfirmee);
  return (texte) => {
    const out: { term: string; label: string }[] = [];
    for (const x of chiffresAvecUnite(texte)) if (interdits.has(x)) { const [n, u] = x.split("|"); out.push({ term: `${n.replace(".", ",")}${u ? ` ${u}` : ""}`, label: "chiffre de l'étude non confirmé" }); }
    const t = temoignageNonAnnonce(texte);
    if (t) out.push({ term: t, label: "témoignage écrit par la marque, non annoncé comme une scène jouée" });
    // La stratégie n'est jamais recopiée (seules l'accroche et la signature) : le contrôle commun du site et des réseaux.
    for (const r of recopieDeLaStrategie(texte, c.strategie)) out.push({ term: r.suite, label: RECOPIE_LABEL });
    return out;
  };
}

/** Le contrôle des limites du projet, pour `lintClaims` ; rien sans stratégie de la méthode retenue. */
export function limitesDuProjet(projectId: string | null | undefined, connus = ""): { limites?: ControleDesLimites } {
  if (!projectId) return {};
  try { const c = communicationDuProjet(projectId, null, [connus, chiffresDuClient(projectId)].join("\n")); return c ? { limites: controleDesLimites(c) } : {}; } catch { return {}; }
}

/** Ce que le client a donné et qui porte des chiffres (fiche, prestations, catalogue) : jamais un chiffre « de l'étude ». */
function chiffresDuClient(projectId: string): string {
  const out: string[] = [];
  try {
    const p = loadProject(projectId);
    out.push(...p.product.facts.map((f) => `${f.label} ${f.value}`), ...p.product.questions.map((q) => q.answer ?? ""));
    if (p.product.price?.amount != null) out.push(`${(p.product.price.amount / 100).toFixed(2).replace(".", ",")} €`);
    for (const x of p.services?.services ?? []) out.push([x.name, x.description, x.price, x.duration].filter(Boolean).join(" "));
  } catch { /* projet illisible */ }
  try { for (const x of listProducts(projectId)) for (const c of [x.data.price, x.data.compareAt, ...x.variants.flatMap((v) => [v.price, v.compareAt])]) if (typeof c === "number") out.push(`${(c / 100).toFixed(2).replace(".", ",")} €`); } catch { /* catalogue indisponible */ }
  return out.join("\n");
}

/**
 * Le dossier du second regard sur la conception du site (sa fenêtre de 6 000 signes) : sans la consigne de la stratégie,
 * qui y prendrait la place des faits ; il lit la stratégie en une ligne (`strategieEnBref`).
 */
export function dossierSansLaConsigne(brief: string, projectId: string, j?: Journey | null): string {
  try { const c = communicationDuProjet(projectId, j); if (!c) return brief; const k = consigneDeLaStrategie(c); return brief.split(k).join("").replace(/\n{2,}/g, "\n").replace(/^\n/, ""); } catch { return brief; }
}
