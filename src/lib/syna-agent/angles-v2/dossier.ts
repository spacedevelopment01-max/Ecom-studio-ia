/**
 * LA MÉMOIRE DES ANGLES (nouvelle chaîne, 28 novembre 2026) : l'étude, sa vérification et les stratégies sont gardées dans
 * la mémoire du projet et réutilisées par toutes les étapes (site, textes, publications, publicités, e-mails). On ne refait
 * jamais la recherche : une nouvelle proposition d'angles repart de l'étude gardée.
 */
import { all } from "../../db";
import { remember } from "../../projects";

export const CLE_DU_DOSSIER = "angles.v2.dossier";

export type VerdictDocumentaire = "confirme" | "partiel" | "absent" | "non_verifiable" | "faux";
export const VERDICT_LABEL: Record<VerdictDocumentaire, string> = { confirme: "Confirmé", partiel: "Partiel", absent: "Absent de la page", non_verifiable: "Non vérifiable", faux: "Faux" };

/** Une affirmation de l'étude, avec la page qui la porte (citée par le modèle de recherche). */
export type Affirmation = { id: string; texte: string; url: string; titre: string };
export type EtudeGardee = {
  texte: string; affirmations: Affirmation[];
  /** Recherches réellement faites (requêtes, pages ouvertes) et sources renvoyées par l'outil. */
  recherches: { type: string; requete: string | null; url: string | null }[]; sources: string[];
  reponseId: string; modele: string; at: number;
};
export type LigneVerifiee = {
  affirmation: string; url: string; verdict: VerdictDocumentaire;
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
    ...(v.nonFaite ? ["", `Le vérificateur n'a pas pu juger les pages lues (${v.nonFaite}) : rien de ce qui suit n'est confirmé.`] : []),
    "",
    "| Affirmation | Verdict | Date, population, pays |",
    "|---|---|---|",
    ...v.lignes.map((l) => `| ${cell(l.affirmation).slice(0, 300)} | ${VERDICT_LABEL[l.verdict]}${l.note ? ` (${cell(l.note).slice(0, 200)})` : ""} | ${cell(l.portee) || "—"} |`),
  ].join("\n");
}

/** Les stratégies du dernier tour (celles montrées au client). */
export const dernierTour = (d: DossierDesAngles): TourDesAngles | null => d.tours[d.tours.length - 1] ?? null;
