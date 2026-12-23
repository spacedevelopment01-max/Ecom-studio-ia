/**
 * SINA agent (#492) : contrat commun des outils. Chaque outil enveloppe une fonction NATIVE du Studio (même moteur,
 * mêmes droits, mêmes versions) ; aucune règle par formulation. Le modèle choisit l'outil et ses arguments, le
 * serveur valide les arguments, applique les droits, le budget autorisé et les confirmations, puis vérifie l'effet.
 */
import type { z } from "zod";
import type { User } from "../auth";

export type ToolKind = "read" | "write" | "generate";

/** Un changement relu après l'action (avant/après) : seule preuve acceptée d'une action réussie. */
export type Change = {
  module: string;
  object: string;
  summary: string;
  before?: unknown;
  after?: unknown;
  /** true seulement si l'état APRÈS a été relu dans la base / les fichiers du projet. */
  verified: boolean;
};

export type ToolResult = {
  ok: boolean;
  /** Résumé court lisible par le modèle et le client. */
  summary: string;
  /** Données utiles à l'étape suivante (identifiants, listes…), tronquées avant l'envoi au modèle. */
  data?: unknown;
  changes?: Change[];
  /** Tâches natives lancées (images, vidéos, thème…) : SINA reprend quand elles sont terminées. */
  jobs?: string[];
  /** Consigne pour SINA seule (outils à rappeler, questions à poser…) : jamais montrée au client (essai réel du 7 novembre). */
  hint?: string;
  /** Erreur de SINA elle-même (argument mal formé) : le modèle la voit et se corrige, le client ne la voit jamais. */
  internal?: boolean;
  /** Ambiguïté : SINA doit demander au client (plusieurs produits correspondent…). */
  ambiguous?: { question: string; choices: string[] };
  /** Images que SINA regarde elle-même (rangées par `garderUneVue`, cerveau/fil.ts) : jointes au résultat qu'elle lit. */
  images?: { empreinte: string; label: string }[];
  /** Outils que ce geste fait venir (noms du registre) : leurs notices complètes arrivent à SINA (cerveau/outils.ts). */
  venus?: string[];
};

export type StudioReviewItem = {
  module: string;
  label: string;
  detail: string;
  swatches?: [string[], string[]];
  logos?: [(string | null), (string | null)];
  /** Une ligne pour lui dire ce que la carte ne change pas ; jamais comptée comme un changement. */
  note?: boolean;
};
export type ToolContext = {
  /** Empreinte de la carte acceptée, transmise par la boucle seule. */
  approvedState?: string;
  /** Le nouveau cerveau conduit la conversation (22 décembre 2026) : l'ordre des étapes est conseillé, plus imposé. */
  natif?: boolean;
  /** Ce que disait la carte qu'il vient d'accepter : SINA sait ce qu'il a lu avant de cliquer. */
  carte?: string;
  /** Nouveau cerveau : l'appel d'outil du modèle auquel ce résultat répond. */
  toolUseId?: string;
  user: User;
  projectId: string | null;
  conversationId: string;
  runId: string;
  /** Pièces jointes du fil (analyses comprises), par identifiant. */
  attachment: (id: string) => { id: string; kind: string; name: string; path: string; assetId: string | null; analysis: unknown } | null;
};

/** maxMicro : plafond (jamais dépassé) ; probableMicro : coût probable d'un essai, annoncé au client (règle du propriétaire). */
/** studio : une reprise du travail de SINA (une planche gardée de côté à finir), à la charge du Studio, jamais comptée au client. */
/** studioMaxMicro : borne des reprises à la charge du Studio (deux plafonds), pour l'administration ; jamais montrée au client. */
/** `seReprend` : une longue création gardée pas à pas ; elle se lance dès que son budget couvre son coût probable avec une marge, et reprend sans repayer si elle s'arrête. */
export type CostEstimate = { maxMicro: number; label: string; probableMicro?: number; seReprend?: boolean; studio?: boolean; studioMaxMicro?: number; studioProbableMicro?: number };

export type AgentTool<A = any> = {
  name: string;
  module: string;
  description: string;
  kind: ToolKind;
  args: z.ZodType<A>;
  /** Action sensible (publication, suppression, réservation client, domaine, paiement, modification en masse) : accord explicite. */
  sensitive?: boolean | ((args: A, ctx: ToolContext) => boolean);
  /** Projet requis (la plupart des outils). */
  needsProject?: boolean;
  /** Pour un outil qui peut refaire une partie validée (verrous.ts) : appelé ainsi, il n'y refait rien, il y ajoute (une page de plus à son site). Absent : l'appel la referait. */
  neRefaitRien?: (ctx: ToolContext, args: A) => boolean;
  /** Geste du nouveau cerveau seulement (22 décembre 2026) : absent du catalogue de l'ancien (registry.ts, `toolVisible`). */
  natif?: boolean;
  /** Coût maximal d'un outil payant, AVANT exécution (devis natif). */
  estimate?: (ctx: ToolContext, args: A) => Promise<CostEstimate> | CostEstimate;
  /** Il a un devis, mais il est gratuit d'ordinaire : le devis ne dit un prix que dans un cas particulier. */
  gratuitDOrdinaire?: boolean;
  /** Carte composée et signée sur la même lecture cohérente du projet. */
  review?: (ctx: ToolContext, args: A) => {stateHash: string; preview: string; items: StudioReviewItem[]};
  /** Empreinte de la cible à la présentation d'une carte. Comparée avant de la valider. */
  confirmationState?: (ctx: ToolContext, args: A) => string;
  /** Aperçu lisible d'une action à confirmer (ce qui va changer). */
  preview?: (ctx: ToolContext, args: A) => Promise<string> | string;
  /** Ce qui se mesure avant d'écrire (regarder une image, par exemple) : fait hors de la transaction d'une mission, puis donné à `run`, qui écrit d'un seul trait. */
  prepare?: (ctx: ToolContext, args: A) => Promise<unknown>;
  run: (ctx: ToolContext, args: A, pret?: unknown) => Promise<ToolResult> | ToolResult;
  /**
   * Ce qui suit une écriture déjà enregistrée et prouvée (refaire un visuel, sur place et sans IA) : hors de la transaction,
   * un échec ici ne l'annule jamais. Rend le résultat complété, ou null quand il n'y a rien à ajouter.
   */
  apres?: (ctx: ToolContext, args: A, res: ToolResult) => Promise<ToolResult | null>;
};
