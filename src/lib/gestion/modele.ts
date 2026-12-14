import { z } from "zod";
import { argent, hypothese, type Hypothese } from "./marges";
import { totaux } from "../suivi/totaux";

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
  })
  .strict();
const client = coordonnees.extend({ pro: z.boolean(), facturation: txt(600) }).strict();
const ligne = z
  .object({
    libelle: requis(360),
    unite: requis(30),
    milli: z.number().int().min(1).max(10_000_000),
    prixHT: argent,
    tva: z.number().int().min(0).max(10000),
    remise: z.number().int().min(0).max(10000),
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
  z.object({ op: z.literal("emettre"), ...identite }),
  z.object({ op: z.literal("decision"), ...identite, accord: z.boolean() }),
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
  z.object({ op: z.literal("rectifier"), ...identite, paiement: key, motif: requis(180) }),
  z.object({ op: z.literal("avoir"), ...identite, motif: requis(180) }),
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
export type DocumentCommercial = Omit<Brouillon, "type"> & {
  type: Brouillon["type"] | "avoir";
  entreprise: Entreprise;
  client: Client;
  date: string;
  numero: string;
  decision?: "accepte" | "refuse";
  decideLe?: string;
  signature?: string;
  signataire?: string;
  source?: string;
  suite?: string;
  motif?: string;
  paiements: Paiement[];
};
export type Produit = { id: string; nom: string; prix: number };
export type Gestion = {
  jour: string;
  signature: boolean;
  produits: Produit[];
  simulations: Fiche<Hypothese>[];
  entreprise: Fiche<Entreprise>;
  clients: Fiche<Client>[];
  documents: Fiche<DocumentCommercial>[];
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
export function suivi(d: DocumentCommercial, auj: string) {
  const total = calcul(d.lignes).ttc;
  const regle = d.paiements.reduce((s, p) => s + (p.annule ? 0 : p.montant), 0);
  const reste = d.numero && d.type === "facture" && !d.suite ? total - regle : 0;
  const retard = reste > 0 && d.echeance < auj;
  const statut = !d.numero
    ? "brouillon"
    : d.type === "avoir"
      ? "avoir"
      : d.type === "devis"
        ? d.suite
          ? "converti"
          : (d.decision ?? (d.echeance < auj ? "expire" : "ouvert"))
        : d.suite
          ? "credite"
          : !reste
            ? "paye"
            : retard
              ? "retard"
              : regle
                ? "partiel"
                : "attente";
  return { statut, total, regle, reste, retard } as const;
}
export function bilan(documents: Gestion["documents"], date: string) {
  const b = { encaisse: 0, reste: 0, retard: 0, ouverts: 0, devis: 0 };
  for (const { valeur: d } of documents) {
    const s = suivi(d, date);
    b.encaisse += s.regle;
    b.reste += s.reste;
    if (s.retard) b.retard += s.reste;
    if (s.reste) b.ouverts++;
    if (s.statut === "ouvert") b.devis++;
  }
  return b;
}
