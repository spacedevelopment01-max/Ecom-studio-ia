import { z } from "zod";
import { argent, hypothese, type Hypothese } from "./marges";
import { totaux } from "../suivi/totaux";
import type { Origine } from "../suivi/carnet";

const txt = (n = 240) => z.string().trim().max(n);
const requis = (n = 240) => txt(n).min(1);
const key = requis(80);
const identifiant = txt(14).regex(/^(?:\d{9}(?:\d{5})?)?$/);
export const jour = (at = Date.now()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(at);
export const decalage = (date: string, jours: number) =>
  new Date(Date.parse(date) + jours * 86400000).toISOString().slice(0, 10);
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((d) => Number.isFinite(Date.parse(d)) && decalage(d, 0) === d);
const coordonnees = z.object({
  nom: requis(),
  adresse: txt(600),
  siret: identifiant,
  tva: txt(40),
  email: z.union([z.literal(""), txt(254).email()]),
  telephone: txt(40).regex(/^(?:\+?[\d ()\-\.]{5,40})?$/),
});
const entreprise = coordonnees
  .extend({
    forme: txt(400),
    conditions: txt(1400),
    penalites: txt(360),
    escompte: txt(300),
    exemption: txt(360),
    debits: z.boolean(),
    /** « Facturez-vous la TVA à vos clients ? » ; null : la question n'a pas encore sa réponse, rien ne s'émet. */
    factureTva: z.boolean().nullable().default(null),
    plateforme: txt(160).default(""),
    mediateur: txt(400).default(""),
    iban: txt(60).default(""),
    /** « Avez-vous une assurance professionnelle obligatoire, comme la décennale ? » */
    assurance: z.enum(["", "oui", "non"]).default(""),
    assureur: txt().default(""),
    assureurContact: txt().default(""),
    assureurZone: txt().default(""),
    sapNumero: txt(60).default(""),
    sapMode: z.enum(["", "prestataire", "mandataire", "mise-a-disposition"]).default(""),
  })
  .strict();
/** L'accord écrit pour recevoir des offres, moyen par moyen, avec sa date et d'où il vient. */
const offres = z
  .object({
    courriel: z.boolean(),
    sms: z.boolean(),
    telephone: z.boolean(),
    le: z.union([date, z.literal("")]),
    source: txt(180),
  })
  .strict();
export const aucuneOffre: z.infer<typeof offres> = { courriel: false, sms: false, telephone: false, le: "", source: "" };
const client = coordonnees
  .extend({ pro: z.boolean(), facturation: txt(600), offres: offres.default(aucuneOffre) })
  .strict();
const ligne = z
  .object({
    libelle: requis(360),
    unite: requis(30),
    milli: z.number().int().min(1).max(10_000_000),
    prixHT: argent,
    tva: z.number().int().min(0).max(10000),
    remise: z.number().int().min(0).max(10000),
    /** « Offert » : 0 € voulu, et dit. Sans cette coche, une ligne à 0 € est une ligne dont le prix n'a pas été donné (`sansPrix`). */
    offert: z.boolean().optional(),
  })
  .strict()
  .refine((l) => l.prixHT * l.milli <= 100_000_000_000); // 1 M€ HT par ligne
const travail = z
  .object({
    metier: z.enum(["batiment", "jardinage", "depannage", "services-personne", "autre"]),
    tauxHoraireTTC: argent.nullable(),
    decompteTemps: txt(),
    deplacement: argent.nullable(),
    quantite: txt(),
    tri: txt(),
    collecte: txt(400),
    cout: argent.nullable(),
    assureur: txt(),
    coordonnees: txt(),
    couverture: txt(),
  })
  .strict();
const projetDocument = z
  .object({
    type: z.enum(["devis", "facture"]),
    clientId: key,
    objet: requis(),
    operation: z.enum(["biens", "services", "mixte"]),
    livraison: txt(600),
    commande: txt(120),
    execution: z.union([date, z.literal("")]),
    echeance: date,
    notes: txt(1800),
    lignes: z.array(ligne).min(1).max(60),
    travail,
    gratuit: z.boolean().default(true),
    prixDevis: argent.default(0),
    /** Une mention d'exonération propre à ce document (autoliquidation, par exemple) ; vide : celle de l'entreprise. */
    exemption: txt(360).default(""),
    /** Acompte demandé à la commande, en points de base du total. */
    acompte: z.number().int().min(0).max(9000).default(0),
    /** Où le particulier donne son accord : cela change son droit de renoncer. */
    lieuAccord: z.enum(["distance", "domicile", "urgence", "etablissement"]).default("distance"),
  })
  .strict();
export const modes = ["virement", "carte", "especes", "cheque", "autre"] as const;
const identite = { id: key, version: z.number().int().nonnegative() };
export const action = z.discriminatedUnion("op", [
  z.object({ op: z.literal("marge"), ...identite, valeur: hypothese }),
  z.object({ op: z.literal("supprimer-marge"), ...identite }),
  z.object({ op: z.literal("entreprise"), ...identite, valeur: entreprise }),
  z.object({ op: z.literal("client"), ...identite, valeur: client }),
  z.object({ op: z.literal("effacer-client"), ...identite }),
  z.object({ op: z.literal("brouillon"), ...identite, valeur: projetDocument }),
  z.object({ op: z.literal("supprimer"), ...identite }),
  /** Une demande reçue du site devient une fiche client, et un devis à compléter si on le veut. */
  z.object({ op: z.literal("demande"), ...identite, devis: z.boolean() }),
  z.object({ op: z.literal("emettre"), ...identite }),
  /** `null` : la réponse notée par erreur est retirée, le devis attend de nouveau. */
  z.object({ op: z.literal("decision"), ...identite, accord: z.boolean().nullable() }),
  z.object({ op: z.literal("lien"), ...identite }),
  z.object({ op: z.literal("convertir"), ...identite, execution: date, echeance: date }),
  z.object({
    op: z.literal("paiement"),
    ...identite,
    montant: z.number().int().min(1).max(12_000_000_000),
    date,
    mode: z.enum(modes),
    reference: txt(180),
  }),
  z.object({
    op: z.literal("remboursement"),
    ...identite,
    montant: z.number().int().min(1).max(12_000_000_000),
    date,
    mode: z.enum(modes),
    reference: txt(180),
  }),
  z.object({ op: z.literal("acompte"), ...identite, taux: z.number().int().min(100).max(9000), echeance: date }),
  z.object({ op: z.literal("relance"), ...identite, moyen: z.enum(["courriel", "telephone", "courrier"]) }),
  z.object({ op: z.literal("rectifier"), ...identite, paiement: key, motif: requis(180) }),
  z.object({
    op: z.literal("avoir"),
    ...identite,
    motif: requis(180),
    /** Avoir partiel : ce qui est rendu, toutes taxes comprises, taux par taux. Absent : tout ce qui reste. */
    montants: z
      .array(z.object({ taux: z.number().int().min(0).max(10000), ttc: argent.min(1) }).strict())
      .min(1)
      .max(20)
      .optional(),
  }),
]);
export type Action = z.infer<typeof action>;
export type Entreprise = z.infer<typeof entreprise>;
export type Client = z.infer<typeof client>;
export type Ligne = z.infer<typeof ligne>;
export type Brouillon = z.infer<typeof projetDocument>;
export type Fiche<T> = { id: string; version: number; valeur: T };
export type Paiement = {
  id: string;
  date: string;
  montant: number;
  mode: (typeof modes)[number];
  reference: string;
  annule?: string;
  corrigeLe?: number;
  enregistre: number;
};
/** Des montants par taux de TVA (en points de base), au centime. */
export type Repartition = { taux: number; ht: number; tva: number }[];
export type Mentions = {
  emetteur: string;
  destinataire: string;
  operation: string;
  conditions: string;
  formulaire?: string;
};
export type DocumentCommercial = Omit<Brouillon, "type"> & {
  type: Brouillon["type"] | "avoir";
  entreprise: Entreprise;
  client: Client;
  date: string;
  numero: string;
  decision?: "accepte" | "refuse";
  decideLe?: string;
  /** Ce que la personne était dans le carnet avant cet accord : rendu si l'accord était une erreur. */
  origineAvant?: string;
  signature?: string;
  signataire?: string;
  source?: string;
  suite?: string;
  motif?: string;
  paiements: Paiement[];
  nature?: "acompte" | "solde";
  /** Avoir partiel : les montants exacts rendus. */
  repartition?: Repartition;
  /** Facture de solde : les acomptes déjà facturés, déduits au centime. */
  acomptes?: { numero: string; date: string; repartition: Repartition }[];
  /** Les avoirs émis sur cette facture. */
  avoirs?: { numero: string; date: string; repartition: Repartition }[];
  /** La demande du site d'où vient ce devis : elle n'en crée jamais deux. */
  demande?: string;
  relances?: { le: string; moyen: "courriel" | "telephone" | "courrier" }[];
  /** Accord donné chez le client : aucun règlement avant cette date. */
  paiementDes?: string;
  /** Le texte des mentions, figé à l'émission : une facture émise ne change plus jamais. */
  mentions?: Mentions;
};
/** Un article ou une prestation qu'on peut reprendre d'un geste ; prix 0 : il n'est pas donné, on le saisit. */
export type Produit = { id: string; nom: string; prix: number; service?: boolean };
export type Gestion = {
  jour: string;
  signature: boolean;
  produits: Produit[];
  simulations: Fiche<Hypothese>[];
  entreprise: Fiche<Entreprise>;
  /** Chaque personne avec d'où elle vient, son dernier contact et où en est son avis (`suivi/carnet.ts`). */
  clients: (Fiche<Client> & { refus?: string; origine: Origine; /** Sa seule réservation est à venir, ou annulée : un avis se demande après. */ pasVenu?: true; dernier: string; avisDemande?: string; avisRecu?: string })[];
  documents: Fiche<DocumentCommercial>[];
  /** Le registre des encaissements : nombre d'écritures, dernière empreinte, chaîne intacte ou non. */
  registre: { nombre: number; empreinte: string; intact: boolean };
  archives: { annee: string; empreinte: string; le: number }[];
  courriel: boolean;
  /** Une entreprise de services : les devis d'abord, « un service » par défaut. */
  services: boolean;
  /** Les réponses de métier du dernier document, pour ne pas les ressaisir. */
  dernierTravail: Brouillon["travail"] | null;
};
export const nouveauClient: Client = {
  nom: "",
  adresse: "",
  siret: "",
  tva: "",
  email: "",
  telephone: "",
  pro: false,
  facturation: "",
  offres: aucuneOffre,
};
export const reglagesDocument = {
  gratuit: true,
  prixDevis: 0,
  exemption: "",
  acompte: 0,
  lieuAccord: "distance" as Brouillon["lieuAccord"],
};
export const nouveauTravail: Brouillon["travail"] = {
  metier: "autre",
  tauxHoraireTTC: null,
  decompteTemps: "",
  deplacement: null,
  quantite: "",
  tri: "",
  collecte: "",
  cout: null,
  assureur: "",
  coordonnees: "",
  couverture: "",
};
/** Son prix n'a pas été donné : la ligne se nomme et se demande, elle ne s'émet jamais à 0 € en silence. */
export const sansPrix = (l: Pick<Ligne, "prixHT" | "offert">) => l.prixHT === 0 && !l.offert;
export function calcul(lignes: Ligne[]) {
  const details = lignes.map((l, i) => {
    const brut = Math.round((l.prixHT * l.milli) / 1000);
    const reduction = Math.round((brut * l.remise) / 10000);
    return {
      cle: String(i + 1),
      libelle: l.libelle,
      unite: l.unite,
      quantite: l.milli / 1000,
      prixHT: l.prixHT,
      tva: l.tva / 100,
      totalHT: brut - reduction,
      reduction,
    };
  });
  return { details, ...totaux(details) };
}
/** Les montants par taux : lignes du document, moins les acomptes déjà facturés. */
export function repartir(d: Pick<DocumentCommercial, "lignes" | "repartition" | "acomptes">, net = true): Repartition {
  if (d.repartition) return d.repartition;
  const { details, tva } = calcul(d.lignes);
  const brut = tva.map((v) => ({
    taux: Math.round(v.taux * 100),
    ht: details.filter((l) => l.tva === v.taux).reduce((s, l) => s + l.totalHT, 0),
    tva: v.montant,
  }));
  return net ? soustraire(brut, (d.acomptes ?? []).flatMap((a) => a.repartition)) : brut;
}
export function soustraire(base: Repartition, moins: Repartition): Repartition {
  return base.map((b) =>
    moins
      .filter((m) => m.taux === b.taux)
      .reduce((s, m) => ({ taux: s.taux, ht: s.ht - m.ht, tva: s.tva - m.tva }), { ...b }),
  );
}
export function somme(r: Repartition) {
  const ht = r.reduce((s, x) => s + x.ht, 0),
    tva = r.reduce((s, x) => s + x.tva, 0);
  return { ht, tva, ttc: ht + tva };
}
/** Ce qui peut encore être rendu par un avoir, taux par taux. */
export function aCrediter(d: DocumentCommercial): Repartition {
  if (d.suite && !d.avoirs) return [];
  return soustraire(
    repartir(d),
    (d.avoirs ?? []).flatMap((a) => a.repartition),
  ).filter((x) => x.ht + x.tva > 0);
}
/** Un acompte : la même part de chaque taux, puis la TVA recalculée sur cette part. */
export function lignesAcompte(d: DocumentCommercial, taux: number): Ligne[] {
  const pct = String(taux / 100).replace(".", ",");
  return repartir(d)
    .map((r) => ({
      libelle: "Acompte de " + pct + " % sur le devis " + d.numero,
      unite: "forfait",
      milli: 1000,
      prixHT: Math.round((r.ht * taux) / 10000),
      tva: r.taux,
      remise: 0,
    }))
    .filter((l) => l.prixHT > 0);
}
/** Le client ne doit voir aucune TVA : l'entreprise a répondu qu'elle n'en facture pas. */
export const sansTva = (d: Pick<DocumentCommercial, "entreprise">) => d.entreprise.factureTva === false;
export function suivi(d: DocumentCommercial, auj: string) {
  const total = somme(repartir(d)).ttc;
  const regle = d.paiements.reduce((s, p) => s + (p.annule ? 0 : p.montant), 0);
  // Avant les avoirs partiels, une facture créditée portait seulement le numéro de son avoir intégral.
  const credite =
    d.type !== "facture"
      ? 0
      : d.avoirs
        ? d.avoirs.reduce((s, a) => s + somme(a.repartition).ttc, 0)
        : d.suite
          ? total
          : 0;
  const solde = d.numero && d.type === "facture" ? total - credite - regle : 0;
  const reste = Math.max(0, solde),
    aRendre = Math.max(0, -solde);
  const retard = reste > 0 && d.echeance < auj;
  const statut = !d.numero
    ? "brouillon"
    : d.type === "avoir"
      ? "avoir"
      : d.type === "devis"
        ? d.suite
          ? "converti"
          : (d.decision ?? (d.echeance < auj ? "expire" : "ouvert"))
        : aRendre
          ? "rembourser"
          : credite >= total && total > 0
            ? "credite"
            : !reste
              ? "paye"
              : retard
                ? "retard"
                : regle
                  ? "partiel"
                  : "attente";
  return { statut, total, regle, credite, reste, aRendre, retard } as const;
}
/** Une semaine : le temps laissé à une réponse avant d'écrire de nouveau, après l'envoi comme après une relance. */
export const RELANCER_APRES = 7;
export const joursEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
/**
 * Est-ce le moment de relancer ? Un devis sans réponse depuis une semaine, une facture dont la date de paiement est passée. Relancé, il laisse
 * passer une semaine de plus : la même règle pour l'écran, la journée et SINA.
 */
export function aRelancer(d: DocumentCommercial, auj: string): boolean {
  const s = suivi(d, auj), derniere = d.relances?.at(-1)?.le;
  if (s.statut !== "ouvert" && !s.retard) return false;
  return derniere ? joursEntre(derniere, auj) >= RELANCER_APRES : s.retard || joursEntre(d.date, auj) >= RELANCER_APRES;
}
export function bilan(documents: Gestion["documents"], date: string) {
  const b = { encaisse: 0, reste: 0, retard: 0, ouverts: 0, devis: 0, aRendre: 0 };
  for (const { valeur: d } of documents) {
    const s = suivi(d, date);
    b.encaisse += s.regle;
    b.reste += s.reste;
    b.aRendre += s.aRendre;
    if (s.retard) b.retard += s.reste;
    if (s.reste) b.ouverts++;
    if (s.statut === "ouvert") b.devis++;
  }
  return b;
}
