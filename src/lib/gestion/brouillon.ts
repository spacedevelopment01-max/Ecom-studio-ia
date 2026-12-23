/**
 * UN DEVIS OU UNE FACTURE PRÉPARÉS PAR SINA (22 décembre 2026). « Fais un devis à Paul pour son tableau, 1 450 € » : elle écrit
 * le client, les lignes et les dates ; le professionnel relit, corrige et ÉMET LUI-MÊME dans Gestion. Tant qu'il ne l'a pas émis,
 * ce n'est qu'un brouillon : ni numéro, ni date, ni valeur. Les règles sont celles de Gestion (`store.ts`) : ce module appelle
 * les mêmes gestes et dit en clair ce qui manque. Un prix absent se demande, il ne se devine pas. Aucune IA.
 */
import { HttpError } from "../auth";
import { tradeOf, tradeText } from "../brain/trade";
import { id as nouvelId, tx } from "../db";
import { L } from "../i18n-server";
import { loadProject } from "../projects";
import type { Metier } from "../suivi/devis";
import { conseils } from "./conseils";
import { quantiteDite, uniteDevinee } from "./dire";
import { manquePourEmettre } from "./mentions";
import { action, aRelancer, calcul, decalage, nouveauClient, nouveauTravail, reglagesDocument, repartir, sansPrix, sansTva, somme, suivi, type Brouillon, type Client, type DocumentCommercial, type Fiche, type Gestion, type Ligne } from "./modele";
import { euros } from "./marges";
import { chiffres, lecture, modifier } from "./store";

/** Une ligne telle qu'on la dit : « deux heures à 55 € », « le tapis ». Prix en euros, toutes taxes comprises sauf `horsTaxe`. Prix absent : il manque, et se demande ; 0 : il l'offre. */
export type LigneDite = { libelle?: string; quantite?: number; unite?: string; prix?: number; horsTaxe?: boolean; tva?: number; remise?: number; /** Un produit ou une prestation du projet : son nom et son prix servent de départ. */ article?: string };
export type ClientDit = { id?: string; nom?: string; email?: string; telephone?: string; adresse?: string; pro?: boolean; siret?: string };
export type TravailDit = { metier?: Metier; tauxHoraire?: number; decompteTemps?: string; deplacement?: number; dechetsQuantite?: string; dechetsTri?: string; dechetsCollecte?: string; dechetsCout?: number };
export type DocumentDit = {
  id?: string; type?: "devis" | "facture"; demande?: string; client?: ClientDit; objet?: string; lignes?: LigneDite[];
  /** Validité du devis ou délai de paiement de la facture, en jours. */ jours?: number;
  execution?: string; lieu?: string; notes?: string; /** Acompte à la commande, en pour cent. */ acompte?: number;
  accord?: Brouillon["lieuAccord"]; travail?: TravailDit;
};

export type DocumentVu = {
  id: string; type: DocumentCommercial["type"]; numero: string; statut: ReturnType<typeof suivi>["statut"]; etat: string; client: string; objet: string; sansTva: boolean;
  lignes: { libelle: string; quantite: string; montant: number; /** Le prix n'a pas été donné. */ prixManquant?: true; offert?: true }[]; horsTaxe: number; tva: number; total: number; regle: number; reste: number;
  date: string; echeance: string; /** Brouillon : ce qu'il faut encore pour l'émettre. */ manque: string[]; conseils: string[];
  relances: number; derniereRelance: string | null; signature: string | null; paiementDes: string | null;
};
const ETATS: Record<string, [string, string]> = {
  brouillon: ["brouillon, pas encore émis", "draft, not issued yet"], ouvert: ["devis émis, en attente de réponse", "quote issued, awaiting an answer"], accepte: ["devis accepté, à facturer", "quote accepted, to be invoiced"],
  refuse: ["devis refusé", "quote declined"], expire: ["devis expiré", "quote expired"], converti: ["devis facturé", "quote invoiced"], attente: ["facture à payer", "invoice to be paid"], partiel: ["facture payée en partie", "invoice partly paid"],
  retard: ["facture en retard de paiement", "invoice overdue"], paye: ["facture payée", "invoice paid"], rembourser: ["trop-perçu à rembourser", "refund due"], credite: ["facture annulée par un avoir", "invoice credited"], avoir: ["avoir", "credit note"],
};

export function vueDuDocument({ id, valeur: d }: Fiche<DocumentCommercial>, jour: string): DocumentVu {
  const s = suivi(d, jour), t = somme(repartir(d)), nette = sansTva(d);
  return {
    id, type: d.type, numero: d.numero, statut: s.statut, etat: ETATS[s.statut] ? L(...ETATS[s.statut]) : s.statut, client: d.client.nom, objet: d.objet, sansTva: nette,
    lignes: calcul(d.lignes).details.map((l, i) => ({ libelle: l.libelle, quantite: quantiteDite(l.quantite, l.unite, L<"fr" | "en">("fr", "en")), montant: l.totalHT, ...(!d.numero && sansPrix(d.lignes[i]) ? { prixManquant: true as const } : {}), ...(l.prixHT === 0 && d.lignes[i].offert ? { offert: true as const } : {}) })),
    horsTaxe: t.ht, tva: t.tva, total: t.ttc, regle: s.regle, reste: s.reste, date: d.date, echeance: d.echeance,
    manque: d.numero ? [] : manquePourEmettre(d), conseils: conseils(d).map((c) => L(c.fr, c.en)),
    relances: (d.relances ?? []).length, derniereRelance: d.relances?.at(-1)?.le ?? null, signature: d.signature ?? null, paiementDes: d.paiementDes ?? null,
  };
}
export function voirLeDocument(pid: string, id: string, g: Gestion = lecture(pid)): DocumentVu | null {
  const f = g.documents.find((x) => x.id === id);
  return f ? vueDuDocument(f, g.jour) : null;
}

/** Le genre de travail décide des mentions obligatoires (déchets d'un chantier, taux horaire d'un dépannage). Lu dans ses mots. */
export function travailDuProjet(pid: string): Metier {
  const p = loadProject(pid);
  if (p.business !== "services") return "autre";
  // Le métier reconnu d'abord (un artiste peintre n'a pas de déchets de chantier, un photographe de paysages ne taille pas de haies).
  const metiers = tradeOf(p).parts, a = (...ids: string[]) => metiers.some((m) => ids.includes(m));
  if (a("gardener")) return "jardinage";
  if (a("plasterer", "painter", "mason", "carpenter", "tiler", "roofer")) return "batiment";
  if (a("plumber", "electrician")) return "depannage";
  const t = ` ${tradeText(p).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()} `;
  if (/paysagis|jardin(?:ier|age)|elagag|elagu|espaces? verts?/.test(t)) return "jardinage";
  if (/\bmacon|platr|carrel|menuis|charpent|couvreur|toiture|\brenovation|\bbatiment|terrassement|isolation|ravalement|facade|piscin/.test(t)) return "batiment";
  if (/plomb|electric|serrur|chauffag|depann|vitrier|climati|reparation|reparateur/.test(t)) return "depannage";
  if (/menage a domicile|garde d.enfants?|aide a domicile|soutien scolaire|services? a la personne/.test(t)) return "services-personne";
  return "autre";
}

const numero = (t: string | undefined) => (t ?? "").replace(/[^\d+]/g, "");
const net = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
/** Toute écriture passe par le même contrôle que l'écran ; une donnée mal formée se dit en clair. */
function agir(pid: string, a: unknown): string {
  const r = action.safeParse(a);
  if (!r.success) throw new HttpError(400, L(`Une information ne va pas : ${r.error.issues.slice(0, 3).map((i) => `${i.path.slice(1).join(".") || "fiche"} (${i.message})`).join(", ")}.`, `Something is off: ${r.error.issues.slice(0, 3).map((i) => `${i.path.slice(1).join(".")} (${i.message})`).join(", ")}.`));
  return modifier(pid, r.data);
}

/** La personne déjà dans son carnet, complétée ; sinon une nouvelle fiche. Deux fiches pour la même personne n'existent pas. */
function leClient(pid: string, g: Gestion, c: ClientDit | undefined, courant: string): string {
  if (!c) return courant;
  const { id, ...dit } = c, donnes = Object.fromEntries(Object.entries(dit).filter(([, v]) => v !== undefined && v !== "")) as Partial<Client>;
  const memes = donnes.nom ? g.clients.filter((x) => net(x.valeur.nom) === net(donnes.nom!)) : [];
  const f = (id ? g.clients.find((x) => x.id === id) : undefined)
    ?? g.clients.find((x) => (donnes.email && x.valeur.email.toLowerCase() === donnes.email.toLowerCase()) || (numero(donnes.telephone).length >= 9 && numero(x.valeur.telephone) === numero(donnes.telephone)))
    ?? (memes.length === 1 && !donnes.email && !donnes.telephone ? memes[0] : undefined)
    ?? (courant ? g.clients.find((x) => x.id === courant) : undefined);
  if (id && !f) throw new HttpError(404, L("Cette personne n'est plus dans le carnet.", "This person is no longer in the contacts."));
  const valeur: Client = { ...nouveauClient, ...f?.valeur, ...donnes };
  if (f && (Object.keys(donnes) as (keyof Client)[]).every((k) => f.valeur[k] === valeur[k])) return f.id;
  if (!valeur.nom) throw new HttpError(400, L("Il faut le nom de la personne.", "The person's name is needed."));
  return agir(pid, { op: "client", id: f?.id ?? "nouveau", version: f?.version ?? 0, valeur });
}

function lesLignes(g: Gestion, dites: LigneDite[]): Ligne[] {
  const nette = g.entreprise.valeur.factureTva === false;
  return dites.map((l) => {
    // Repris par son identifiant, ou par son nom tel qu'on le dit (« Recherche et réparation de fuite »).
    const memes = l.article ? g.produits.filter((p) => net(p.nom) === net(l.article!)) : [];
    const art = l.article ? g.produits.find((p) => p.id === l.article || p.id === `service:${l.article}`) ?? (memes.length === 1 ? memes[0] : undefined) : undefined;
    if (l.article && !art) throw new HttpError(404, L(`« ${l.article} » n'est pas dans ses produits ni ses prestations${g.produits.length ? ` (${g.produits.slice(0, 12).map((p) => p.nom).join(", ")})` : ""}. Écris cette ligne avec son libellé et son prix.`, `“${l.article}” isn't in the products or services${g.produits.length ? ` (${g.produits.slice(0, 12).map((p) => p.nom).join(", ")})` : ""}. Write this line with its label and price.`));
    const tva = nette ? 0 : Math.round((l.tva ?? 20) * 100), dit = l.prix === undefined ? (art?.prix ?? 0) : Math.round(l.prix * 100);
    return {
      libelle: (l.libelle ?? art?.nom ?? "").trim(), unite: l.unite?.trim() || uniteDevinee(l.libelle ?? art?.nom ?? "", l.quantite ?? 1, g.services), milli: Math.round((l.quantite ?? 1) * 1000),
      prixHT: l.prix !== undefined && l.horsTaxe ? dit : Math.round((dit * 10_000) / (10_000 + tva)), tva, remise: Math.round((l.remise ?? 0) * 100), ...(l.prix === 0 ? { offert: true } : {}),
    };
  });
}

const CHAMPS = ["type", "clientId", "objet", "operation", "livraison", "commande", "execution", "echeance", "notes", "lignes", "travail", "gratuit", "prixDevis", "exemption", "acompte", "lieuAccord"] as const satisfies readonly (keyof Brouillon)[];

/** Écrit (ou corrige) le brouillon. Un document déjà émis ne se touche jamais. */
export function preparerUnDocument(pid: string, a: DocumentDit): DocumentVu {
  const cle = tx(() => {
    let id = a.id;
    if (!id && a.demande) id = agir(pid, { op: "demande", id: a.demande, version: 0, devis: true });
    const g = lecture(pid), f = id ? g.documents.find((x) => x.id === id) : undefined, d = f?.valeur;
    if (id && !d) throw new HttpError(404, L("Ce document n'existe plus.", "This document no longer exists."));
    if (d?.numero) throw new HttpError(409, L("Ce document est déjà émis : il ne change plus. Une facture se corrige par un avoir, un devis se refait.", "This document is already issued and can't change."));
    const clientId = leClient(pid, g, a.client, d?.clientId ?? "");
    if (!clientId) throw new HttpError(400, L("Pour qui ? Il faut son nom, et un e-mail ou un téléphone.", "For whom? A name, and an email or phone number, are needed."));
    const lignes = a.lignes ? lesLignes(g, a.lignes) : (d?.lignes ?? []);
    if (!lignes.length) throw new HttpError(400, L("Il faut au moins une ligne : ce qui est fait, et son prix.", "At least one line is needed: what is done, and its price."));
    const depart: Brouillon = d
      ? (Object.fromEntries(CHAMPS.map((k) => [k, d[k]])) as unknown as Brouillon)
      : { type: a.type ?? "devis", clientId, objet: "", operation: g.services ? "services" : "biens", livraison: "", commande: "", execution: "", echeance: decalage(g.jour, 30), notes: "", lignes, travail: g.dernierTravail ?? { ...nouveauTravail, metier: travailDuProjet(pid) }, ...reglagesDocument };
    const t = a.travail, sous = (v: number | undefined, sinon: number | null) => (v === undefined ? sinon : Math.round(v * 100)), w = depart.travail;
    const valeur: Brouillon = {
      ...depart, type: a.type ?? depart.type, clientId, lignes, objet: a.objet?.trim() || depart.objet || lignes[0].libelle.slice(0, 240),
      ...(a.jours === undefined ? {} : { echeance: decalage(g.jour, a.jours) }), ...(a.execution === undefined ? {} : { execution: a.execution }),
      ...(a.lieu === undefined ? {} : { livraison: a.lieu.trim() }), ...(a.notes === undefined ? {} : { notes: a.notes.trim() }),
      ...(a.acompte === undefined ? {} : { acompte: Math.round(a.acompte * 100) }), ...(a.accord === undefined ? {} : { lieuAccord: a.accord }),
      travail: t ? { ...w, metier: t.metier ?? w.metier, tauxHoraireTTC: sous(t.tauxHoraire, w.tauxHoraireTTC), decompteTemps: t.decompteTemps ?? w.decompteTemps, deplacement: sous(t.deplacement, w.deplacement), quantite: t.dechetsQuantite ?? w.quantite, tri: t.dechetsTri ?? w.tri, collecte: t.dechetsCollecte ?? w.collecte, cout: sous(t.dechetsCout, w.cout) } : w,
    };
    return agir(pid, { op: "brouillon", id: id ?? nouvelId(), version: f?.version ?? 0, valeur });
  });
  return voirLeDocument(pid, cle)!;
}

/**
 * Ce qui est dû et ce qui attend une réponse, en une ligne chacun : l'argent qu'on oublie d'aller chercher. Vide : rien ne dort. `relancer` : c'est
 * le moment (`aRelancer`) ; un devis relancé avant-hier ne se redit pas.
 */
export function argentQuiDort(pid: string, jour: string) {
  const docs = chiffres(pid).documents.map((d) => ({ ...vueDuDocument(d, jour), relancer: aRelancer(d.valeur, jour) }));
  return { retard: docs.filter((v) => v.statut === "retard").sort((a, b) => a.echeance.localeCompare(b.echeance)), dort: docs.filter((v) => v.statut === "ouvert" && v.relancer), accepte: docs.filter((v) => v.statut === "accepte") };
}
/** La même chose dite à SINA, une ligne par sujet. */
export function lArgentQuiDort(pid: string, jour: string): string[] {
  const { retard, dort, accepte } = argentQuiDort(pid, jour);
  const total = (l: DocumentVu[], k: "reste" | "total") => euros(l.reduce((s, v) => s + v[k], 0)), un = (l: DocumentVu[]) => l.slice(0, 3).map((v) => `${v.client}, ${euros(v.reste || v.total)}`).join(" ; ");
  return [
    ...(retard.length ? [`${retard.length > 1 ? `${retard.length} factures sont` : "Une facture est"} en retard de paiement, ${total(retard, "reste")} à récupérer (${un(retard)}). ${retard.some((v) => v.relancer) ? "Une relance se prépare avec message.preparer." : "Déjà relancé il y a moins d'une semaine : laisse-lui le temps de répondre."}`] : []),
    ...(dort.length ? [`${dort.length > 1 ? `${dort.length} devis attendent` : "Un devis attend"} une réponse depuis une semaine ou plus, ${total(dort, "total")} en jeu (${un(dort)}). C'est le moment d'une relance.`] : []),
    ...(accepte.length ? [`${accepte.length > 1 ? `${accepte.length} devis acceptés ne sont` : "Un devis accepté n'est"} pas encore facturé${accepte.length > 1 ? "s" : ""} (${un(accepte)}).`] : []),
  ];
}

/** Les documents montrés dans un fil, dans leur état du moment ; un brouillon supprimé n'y est plus. */
export function documentsDuFil(pid: string, lignes: { content?: unknown }[]): Record<string, DocumentVu> {
  const ids = [...new Set(lignes.map((l) => (l.content as { data?: { documentPret?: { id?: string } } } | null)?.data?.documentPret?.id).filter((x): x is string => typeof x === "string"))];
  if (!ids.length) return {};
  const g = lecture(pid);
  return Object.fromEntries(ids.map((x) => [x, voirLeDocument(pid, x, g)]).filter((x): x is [string, DocumentVu] => !!x[1]));
}
