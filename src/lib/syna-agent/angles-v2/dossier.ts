/**
 * LA MÉMOIRE DES ANGLES (nouvelle chaîne, 28 novembre 2026) : l'étude, sa vérification et les stratégies sont gardées dans
 * la mémoire du projet et réutilisées par toutes les étapes (site, textes, publications, publicités, e-mails). On ne refait
 * jamais la recherche : une nouvelle proposition d'angles repart de l'étude gardée.
 */
import { all } from "../../db";
import { remember } from "../../projects";
import type { CarteDeLaStrategie } from "./carte";

export const CLE_DU_DOSSIER = "angles.v2.dossier";

export type VerdictDocumentaire = "confirme" | "partiel" | "absent" | "non_verifiable" | "faux";
export const VERDICT_LABEL: Record<VerdictDocumentaire, string> = { confirme: "Confirmé", partiel: "Partiel", absent: "Absent de la page", non_verifiable: "Non vérifiable", faux: "Faux" };

/**
 * Une affirmation de l'étude, avec la page qui la porte (citée par le modèle de recherche). Depuis le découpage en
 * affirmations simples (affirmations-simples.ts) : un seul chiffre, un seul prix ou un seul fait (`genre`), les chiffres
 * que le code cherche sur la page (`chiffres`), la phrase entière de l'étude (`phrase`) ; `url` vide : aucune page à elle.
 */
export type Affirmation = { id: string; texte: string; url: string; titre: string; genre?: "chiffre" | "prix" | "fait"; chiffres?: string[]; phrase?: string };
export type EtudeGardee = {
  texte: string; affirmations: Affirmation[];
  /** Les citations de la réponse (annotations), à leur place dans le texte : le découpage en affirmations simples les relit. */
  citations?: { url: string; titre: string; debut: number; fin: number }[];
  /** Recherches réellement faites (requêtes, pages ouvertes) et sources renvoyées par l'outil. */
  recherches: { type: string; requete: string | null; url: string | null }[]; sources: string[];
  reponseId: string; modele: string; at: number;
};
export type LigneVerifiee = {
  affirmation: string; url: string; verdict: VerdictDocumentaire;
  /** L'affirmation simple vérifiée (son identifiant et son genre), quand l'étude a été découpée. */
  id?: string; genre?: "chiffre" | "prix" | "fait";
  /** La phrase de l'étude qui la porte, quand l'affirmation n'en est qu'un morceau. */
  phrase?: string;
  /** Date, population, pays de la donnée (« mars 2025, 2 000 Français, France »), quand la page le dit. */
  portee: string; note: string;
  /** Décidé par le code (page illisible, plateforme fermée à la lecture, chiffre absent de la page). */
  parLeCode: boolean;
};
export type VerificationDeLEtude = { lignes: LigneVerifiee[]; at: number; nonFaite?: string };

/** Les champs d'une stratégie, recopiés MOT POUR MOT de la réponse du créatif (le code vérifie qu'ils y sont). */
export const CHAMPS_DE_LA_STRATEGIE = ["titre", "clientele", "psychologie", "pourquoi", "emotion", "positionnement", "signature", "accroche", "campagne"] as const;
export type ChampDeLaStrategie = (typeof CHAMPS_DE_LA_STRATEGIE)[number];
export const LIBELLE_DU_CHAMP: Record<ChampDeLaStrategie, { fr: string; en: string }> = {
  titre: { fr: "L'angle", en: "The angle" }, clientele: { fr: "La clientèle recherchée", en: "The customers sought" }, psychologie: { fr: "Sa psychologie et sa motivation profonde", en: "Their psychology and deep motivation" },
  pourquoi: { fr: "Pourquoi elle choisirait ta marque", en: "Why they would choose your brand" }, emotion: { fr: "L'émotion à provoquer", en: "The emotion to create" },
  positionnement: { fr: "Le positionnement de ta marque", en: "Your brand's positioning" }, signature: { fr: "La signature", en: "The signature" }, accroche: { fr: "L'accroche", en: "The hook" },
  campagne: { fr: "Un exemple de campagne", en: "A campaign example" },
};
export type ControleDeLaStrategie = { regle: string; ok: boolean; detail: string; parLeCode: boolean };
export type StrategieV2 = Record<ChampDeLaStrategie, string> & {
  id: string;
  /** Les conditions écrites par la vérification (jamais une accroche réécrite). */
  conditions: string[];
  controles: ControleDeLaStrategie[];
  /** Le résumé pour la carte, écrit par la vérification après coup et contrôlé par le code (carte.ts) ; absent : premières phrases. */
  carte?: Partial<CarteDeLaStrategie>;
};
export type TourDesAngles = { round: number; texte: string; reponseId: string; strategies: StrategieV2[]; issues: string[]; at: number; demandeDuClient?: string };
export type DossierDesAngles = { version: 1; etude?: EtudeGardee; verification?: VerificationDeLEtude; tours: TourDesAngles[] };

export function lireDossier(projectId: string): DossierDesAngles {
  try {
    const r = all<{ value: string }>("SELECT value FROM memory WHERE project_id=? AND kind='artifact' AND key=? ORDER BY updated_at DESC LIMIT 1", projectId, CLE_DU_DOSSIER)[0];
    const d = r ? (JSON.parse(r.value) as DossierDesAngles) : null;
    if (d?.version === 1 && Array.isArray(d.tours)) return d;
  } catch { /* dossier illisible : un dossier vide */ }
  return { version: 1, tours: [] };
}

export function ecrireDossier(projectId: string, change: (d: DossierDesAngles) => void): DossierDesAngles {
  const d = lireDossier(projectId);
  change(d);
  remember(projectId, { kind: "artifact", key: CLE_DU_DOSSIER, value: JSON.stringify(d), source: "ai", origin: "system" });
  return d;
}

/** La vérification de l'étude, écrite en clair (tableau), telle que le créatif la lit sous l'étude. */
export function verificationEnClair(v: VerificationDeLEtude | undefined): string {
  if (!v || !v.lignes.length) return `# Vérification de l'étude\n\nLa vérification de l'étude n'a pas pu être faite${v?.nonFaite ? ` (${v.nonFaite})` : ""} : aucun chiffre, prix ni citation de l'étude n'est confirmé.`;
  const cell = (t: string) => t.replace(/\|/g, "/").replace(/\s+/g, " ").trim();
  return [
    "# Vérification de l'étude",
    "",
    "Chaque chiffre, prix et citation utile a été relu sur sa page par un vérificateur à part. Reddit et Etsy refusent la lecture automatique : ce qui ne repose que sur eux reste « non vérifiable ».",
    ...(v.lignes.some((l) => l.phrase) ? ["L'étude a été découpée en affirmations simples (un chiffre, un prix ou un fait, chacun avec sa page) : quand une phrase en porte plusieurs, chacune a son verdict."] : []),
    ...(v.nonFaite ? ["", `Le vérificateur n'a pas pu juger les pages lues (${v.nonFaite}) : rien de ce qui suit n'est confirmé.`] : []),
    "",
    "| Affirmation | Verdict | Date, population, pays |",
    "|---|---|---|",
    ...lignesEnClair(v.lignes, cell),
  ].join("\n");
}

/**
 * Les lignes du tableau : une ligne par affirmation ; les affirmations simples d'une même phrase (et d'une même page) sont
 * réunies sous leur phrase, chacune avec son verdict (« « 13 € pour l'ourlet piqué » : Confirmé ; « 15 € … » : Absent »).
 */
function lignesEnClair(lignes: LigneVerifiee[], cell: (t: string) => string): string[] {
  const groupes: LigneVerifiee[][] = [];
  for (const l of lignes) {
    const g = groupes[groupes.length - 1];
    if (g && l.phrase && g[0].phrase === l.phrase && g[0].url === l.url) g.push(l); else groupes.push([l]);
  }
  const verdict = (l: LigneVerifiee) => `${VERDICT_LABEL[l.verdict]}${l.note ? ` (${cell(l.note).slice(0, 200)})` : ""}`;
  return groupes.map((g) => {
    const portee = [...new Set(g.map((l) => cell(l.portee)).filter(Boolean))].join(" ; ") || "—";
    if (g.length === 1 && (!g[0].phrase || g[0].phrase === g[0].affirmation)) return `| ${cell(g[0].affirmation).slice(0, 300)} | ${verdict(g[0])} | ${portee} |`;
    // Le même verdict pour toutes les affirmations de la phrase : dit une fois.
    if (new Set(g.map(verdict)).size === 1) return `| ${cell(g[0].phrase ?? g[0].affirmation).slice(0, 400)} | ${verdict(g[0])} | ${portee} |`;
    const court = (t: string) => { const c = cell(t); return c.length > 90 ? `${c.slice(0, 89)}…` : c; };
    return `| ${cell(g[0].phrase!).slice(0, 400)} | ${g.map((l) => `« ${court(l.affirmation)} » : ${verdict(l)}`).join(" ; ")} | ${portee} |`;
  });
}

/** Les stratégies du dernier tour (celles montrées au client). */
export const dernierTour = (d: DossierDesAngles): TourDesAngles | null => d.tours[d.tours.length - 1] ?? null;
