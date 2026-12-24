import { createHash } from "node:crypto";
import { all, id, now, one, run, tx } from "../db";
import { HttpError } from "../auth";
import { L } from "../i18n-server";
import { aReprendre, carnet, corriger, effacer, noter, noterAccord, promouvoir, rangerLaDemande, rangerLesDemandes, revenirALOrigine, type Origine as OrigineDuCarnet } from "../suivi/carnet";
import { creerLienSignature, preuve } from "../suivi/devis";
import { lesPassages, passagesParPersonne, rangerLesPassages } from "../suivi/passages";
import { suiviAllume } from "../suivi/reglages";
import { companyOf, corrigerCompany } from "../syna-agent/activity";
import { listProducts } from "../products/catalog";
import { loadProject } from "../projects";
import { markRequestRead, siteRequests } from "../sites/requests";
import { personneDeLaDemande, resumerDemande } from "../suivi/demandes";
import {
  aCrediter,
  aucuneOffre,
  calcul,
  decalage,
  jour,
  lignesAcompte,
  nouveauTravail,
  reglagesDocument,
  repartir,
  somme,
  suivi,
  type Action,
  type Client,
  type Gestion,
  type Entreprise,
  type Fiche,
  type DocumentCommercial,
  type Repartition,
} from "./modele";
import { objetDeLaDemande } from "./dire";
import { controler, devis, mentions, verifier } from "./mentions";
import { aReporter, PARTAGES, pourSesDocuments, type Partage } from "./meme-entreprise";
import { mentionsAnciennes } from "./mentions-anciennes";
import { ajouterAuRegistre, archives, etatDuRegistre, reprendreLesReglements } from "./registre";
import { mailConfigured } from "../mail";
import { appUrl } from "../settings";
import type { Hypothese } from "./marges";
import { PENALITES } from "./textes";

type Groupe = "entreprise" | "client" | "document" | "marge";
type Row = { id: string; version: number; valeur: string };
function ensure() {
  run(
    "CREATE TABLE IF NOT EXISTS gestion_fiches(project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,groupe TEXT NOT NULL,id TEXT NOT NULL,version INTEGER NOT NULL,valeur TEXT NOT NULL,modifie INTEGER NOT NULL,PRIMARY KEY(project_id,groupe,id))",
  );
  run(
    "CREATE TABLE IF NOT EXISTS gestion_series(project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, serie TEXT NOT NULL, dernier INTEGER NOT NULL, date TEXT NOT NULL, PRIMARY KEY(project_id,serie))",
  );
}
function fiches<T>(pid: string, groupe: Groupe, key?: string): Fiche<T>[] {
  return all<Row>(
    "SELECT id,version,valeur FROM gestion_fiches WHERE project_id=? AND groupe=?" +
      (key ? " AND id=?" : "") +
      " ORDER BY modifie DESC, rowid DESC",
    pid,
    groupe,
    ...(key ? [key] : []),
  ).map((r) => ({ ...r, valeur: JSON.parse(r.valeur) }));
}
function conflit(): never {
  throw new HttpError(
    409,
    L("Cette fiche a changé entre-temps. Actualisez avant de continuer.", "This record has changed. Refresh before continuing."),
    "version_conflict",
  );
}
function enregistrer<T>(pid: string, g: Groupe, key: string, v: number, value: T) {
  const n = run(
    "INSERT INTO gestion_fiches(project_id,groupe,id,version,valeur,modifie) VALUES(?,?,?,?,?,?) ON CONFLICT(project_id,groupe,id) DO UPDATE SET version=excluded.version,valeur=excluded.valeur,modifie=excluded.modifie WHERE gestion_fiches.version=?",
    pid,
    g,
    key,
    v + 1,
    JSON.stringify(value),
    now(),
    v,
  );
  if (!n.changes) conflit();
  return key;
}
function retirer(pid: string, g: Groupe, key: string, v: number) {
  if (!run("DELETE FROM gestion_fiches WHERE project_id=? AND groupe=? AND id=? AND version=?", pid, g, key, v).changes)
    conflit();
  return key;
}
/** `vides` : les cases qu'il a vidées lui-même ; elles restent vides, même si « Votre entreprise » les remplit. */
type FicheEntreprise = Partial<Entreprise> & { vides?: Partage[] };
const ficheEntreprise = (pid: string) => fiches<FicheEntreprise>(pid, "entreprise", pid)[0];
function societe(pid: string): Fiche<Entreprise> {
  const fiche = ficheEntreprise(pid);
  const base: Entreprise = {
    // Sa forme, son capital, son registre et sa TVA donnés pour ses mentions légales servent aussi ici : jamais demandés deux fois.
    ...pourSesDocuments(companyOf(pid)),
    conditions: "",
    debits: false,
    penalites: PENALITES,
    exemption: "",
    escompte: "Aucun escompte pour paiement anticipé.",
    factureTva: null,
    plateforme: "",
    iban: "",
    assurance: "",
    assureur: "",
    assureurContact: "",
    assureurZone: "",
    sapNumero: "",
    sapMode: "",
  };
  if (!fiche) return { id: pid, version: 0, valeur: base };
  // Une fiche d'avant garde tout ce qu'elle a ; les champs nouveaux prennent leur valeur de départ, et une case restée vide, ce qu'il a donné depuis à SINA.
  const { vides = [], ...garde } = fiche.valeur,
    aReprendre = (k: string) => !vides.includes(k as Partage) && (k === "tva" ? garde.factureTva !== false : PARTAGES.includes(k as Partage));
  return { ...fiche, valeur: { ...base, ...Object.fromEntries(Object.entries(garde).filter(([k, v]) => v !== "" || !aReprendre(k))) } };
}
/** Sa fiche enregistrée depuis Gestion : une case vidée le reste, et « Votre entreprise » suit là où elle disait la même chose. */
function changerEntreprise(pid: string, a: Extract<Action, { op: "entreprise" }>) {
  const avant = societe(pid);
  if (a.id !== pid || avant.version !== a.version) conflit();
  const deja = ficheEntreprise(pid)?.valeur.vides ?? [],
    vides = PARTAGES.filter((k) => !a.valeur[k].trim() && (avant.valeur[k] || deja.includes(k)));
  enregistrer(pid, "entreprise", pid, a.version, { ...a.valeur, vides });
  const reporte = aReporter(avant.valeur, a.valeur, companyOf(pid));
  if (Object.keys(reporte).length) corrigerCompany(pid, reporte);
  return pid;
}
/**
 * Son accord pour des offres se lit dans le carnet, le seul qui sache qu'elle l'a retiré (« Ne plus contacter ») ou donné depuis (une case cochée sur le
 * site). La copie gardée ici le remontrait après son retrait, et enregistrer la fiche pour une adresse le lui rendait ; ou effaçait celui du site.
 */
function accordDe(f: ReturnType<typeof carnet>[number], notees?: Client["offres"]): Client["offres"] {
  if (!f.accord_offre_at) return aucuneOffre;
  const dits = f.accord_moyens?.split(",") ?? (["courriel", "sms", "telephone"] as const).filter((m) => notees?.[m]),
    par = (m: "courriel" | "sms" | "telephone") => (dits.length ? dits.includes(m) : m === "courriel");
  return { courriel: par("courriel"), sms: par("sms"), telephone: par("telephone"), le: jour(f.accord_offre_at), source: f.accord_source ?? "" };
}
function contacts(pid: string): Gestion["clients"] {
  const c = carnet(pid);
  const infos = new Map(
    fiches<Partial<Client>>(pid, "client").map((x) => [x.id, x]),
  );
  const passages = c.some((f) => f.origine === "reservation") ? passagesParPersonne(lesPassages(pid)) : () => [];
  return c.map((f) => {
    const i = infos.get(f.id);
    return {
      id: f.id,
      version: i?.version ?? 0,
      valeur: {
        nom: f.nom,
        email: f.email ?? "",
        telephone: f.telephone ?? "",
        pro: false,
        adresse: "",
        siret: "",
        tva: "",
        facturation: "",
        ...i?.valeur,
        offres: accordDe(f, i?.valeur.offres),
      },
      ...(f.refus_at ? { refus: jour(f.refus_at) } : {}),
      origine: f.origine,
      ...(f.origine === "reservation" && !passages(f).some((p) => p.etat === "passe") ? { pasVenu: true as const } : {}),
      dernier: jour(f.dernier_contact_at),
      ...(f.avis_demande_at ? { avisDemande: jour(f.avis_demande_at) } : {}),
      ...(f.avis_recu_at ? { avisRecu: jour(f.avis_recu_at) } : {}),
    };
  });
}
function changerClient(pid: string, a: Extract<Action, { op: "client" | "effacer-client" }>) {
  const liste = contacts(pid),
    ancien = liste.find((c) => c.id === a.id);
  if ((ancien?.version ?? 0) !== a.version) conflit();
  if (a.op === "effacer-client") {
    if (!ancien) conflit();
    verifier(
      !pieces(pid).some((f) => !f.valeur.numero && f.valeur.clientId === a.id),
      "Un brouillon utilise encore cette fiche. Supprimez-le d’abord.",
      "A draft still uses this contact.",
    );
    effacer(pid, a.id);
    return a.id;
  }
  const { nom, email, telephone, ...prive } = a.valeur;
  if (!prive.pro) {
    prive.tva = "";
    prive.siret = "";
  }
  const tel = telephone.replace(/[^\d+]/g, "");
  verifier(
    (email || tel) && (!telephone || /^\+?\d{5,20}$/.test(tel)),
    "Indiquez un e-mail ou un téléphone valide.",
    "Enter a valid email address or phone number.",
  );
  verifier(
    !liste.some(
      (f) => f.id !== a.id && ((email && f.valeur.email === email.toLowerCase()) || (tel && f.valeur.telephone === tel)),
    ),
    "Ce téléphone ou cet e-mail existe déjà dans le carnet.",
    "This phone number or email is already in your contacts.",
  );
  const o = prive.offres,
    accepte = o.courriel || o.sms || o.telephone;
  verifier(
    !accepte || (o.le && o.le <= jour() && o.source),
    "Pour noter un accord, indiquez sa date et comment il a été donné par écrit.",
    "To record consent, enter its date and how it was given in writing.",
  );
  if (!accepte) prive.offres = aucuneOffre;
  let key = a.id;
  if (ancien) corriger(pid, key, { nom, email, telephone });
  else key = noter(pid, { nom, email, telephone, origine: "ajout" }).id;
  noterAccord(
    pid,
    key,
    accepte
      ? { le: Date.parse(o.le), source: o.source, moyens: (["courriel", "sms", "telephone"] as const).filter((m) => o[m]) }
      : null,
  );
  // Les coordonnées de facturation suivent les effacements et la purge du carnet.
  run(
    "CREATE TRIGGER IF NOT EXISTS gestion_purge_client AFTER DELETE ON carnet_clients BEGIN DELETE FROM gestion_fiches WHERE project_id=OLD.project_id AND groupe='client' AND id=OLD.id; END",
  );
  return enregistrer(pid, "client", key, a.version, prive);
}
function pieces(pid: string, key?: string) {
  const records = fiches<DocumentCommercial>(pid, "document", key);
  for (const f of records) {
    const d = (f.valeur = { ...reglagesDocument, ...f.valeur });
    // Documents émis avant que les mentions soient gardées avec eux : le texte d'alors est figé une fois pour toutes.
    if (d.numero && !d.mentions) {
      d.mentions = mentionsAnciennes(d);
      run(
        "UPDATE gestion_fiches SET valeur=json_set(valeur,'$.mentions',json(?)) WHERE project_id=? AND groupe='document' AND id=? AND json_extract(valeur,'$.mentions') IS NULL",
        JSON.stringify(d.mentions),
        pid,
        f.id,
      );
    }
    if (d.signature && !d.decision) {
      const p = preuve(d.signature);
      if (p?.signe_at) {
        d.decision = "accepte";
        d.decideLe = jour(p.signe_at);
        d.signataire = p.signe_nom ?? "";
      }
    }
  }
  return records;
}
/**
 * Ce qu'un document apprend de la personne : un devis accepté, une facture finale entièrement réglée. Elle devient un vrai client de son
 * carnet, avec la bonne origine (engagements 11 et 12). Une fiche effacée ne revient pas par ce chemin.
 */
function vraiClient(pid: string, d: DocumentCommercial) {
  if (!d.numero || !d.clientId) return;
  if (d.type === "devis" && d.decision === "accepte") promouvoir(pid, d.clientId, "devis-signe", Date.parse(d.decideLe ?? d.date));
  if (d.type === "facture" && d.nature !== "acompte" && suivi(d, jour()).statut === "paye")
    promouvoir(pid, d.clientId, d.operation === "biens" ? "achat" : "chantier", Date.parse(d.paiements.filter((p) => !p.annule).map((p) => p.date).sort().at(-1) ?? d.date));
}
/** Un devis vient d'être signé en ligne : son auteur le devient tout de suite, sans attendre que Gestion soit ouverte. */
export function devisSigneEnLigne(token: string) {
  ensure();
  const r = one<{ project_id: string; id: string }>("SELECT project_id,id FROM gestion_fiches WHERE groupe='document' AND json_extract(valeur,'$.signature')=?", token);
  const f = r && pieces(r.project_id, r.id)[0];
  if (r && f) vraiClient(r.project_id, f.valeur);
}
/** Une seule fois par projet : les personnes d'avant ce rangement (demandes et réservations déjà reçues, devis acceptés, factures réglées). */
export function reprendreLeCarnet(pid: string) {
  tx(() => {
    if (!aReprendre(pid)) return;
    rangerLesDemandes(pid);
    rangerLesPassages(pid);
    ensure();
    for (const f of pieces(pid)) vraiClient(pid, f.valeur);
  });
}
/** Les calculs de marge, ceux d'avant le temps de travail compris. */
const simulations = (pid: string) => fiches<Hypothese>(pid, "marge").map((x) => ({ ...x, valeur: { ...x.valeur, minutes: x.valeur.minutes ?? 0, heure: x.valeur.heure ?? 0 } }));
export function lecture(pid: string): Gestion {
  ensure();
  reprendreLesReglements(pid, () => pieces(pid));
  reprendreLeCarnet(pid);
  const produits: Gestion["produits"] = [];
  for (const p of listProducts(pid)) {
    if (p.data.currency !== "EUR" || p.status !== "active") continue;
    if (p.data.price != null) produits.push({ id: p.id, nom: p.data.title, prix: p.data.price });
    for (const v of p.variants) {
      const prix = v.price ?? p.data.price;
      if (v.options.length === 0 && !v.sku && prix === p.data.price) continue;
      if (prix != null)
        produits.push({
          id: v.id,
          nom: [p.data.title, ...v.options, v.sku].filter(Boolean).join(" · ").slice(0, 240),
          prix,
        });
    }
  }
  // Les prestations décrites par le client : leur prix n'est repris que s'il est exact (« 45 € », jamais « dès 45 € »).
  for (const [i, x] of (loadProject(pid).services?.services ?? []).entries()) {
    if (!x.name?.trim()) continue;
    const m = /^\s*(\d[\d\s\u00a0\u202f]*)(?:[.,](\d{1,2}))?\s*€\s*(?:TTC)?\s*$/i.exec(x.price ?? "");
    const prix = m ? Number(m[1].replace(/\D/g, "")) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : 0;
    if (prix <= 100_000_000)
      produits.push({ id: "service:" + (x.key ?? i), nom: x.name.trim().slice(0, 240), prix, service: true });
  }
  const documents = aJour(pid, pieces(pid));
  return {
    jour: jour(),
    signature: suiviAllume("devis"),
    produits,
    entreprise: societe(pid),
    clients: contacts(pid),
    simulations: simulations(pid),
    documents,
    services: loadProject(pid).business === "services",
    dernierTravail: documents.find((x) => x.valeur.travail.metier !== "autre")?.valeur.travail ?? null,
    registre: etatDuRegistre(pid),
    archives: archives(pid),
    courriel: mailConfigured(),
  };
}
/** Un brouillon montre toujours les coordonnées du moment ; un document émis, celles du jour de son émission. */
function aJour(pid: string, liste: Fiche<DocumentCommercial>[]) {
  if (!liste.some((f) => !f.valeur.numero)) return liste;
  const clients = new Map(contacts(pid).map((c) => [c.id, c.valeur])),
    entreprise = societe(pid).valeur;
  for (const { valeur: d } of liste)
    if (!d.numero) {
      d.entreprise = entreprise;
      d.client = clients.get(d.clientId) ?? d.client;
    }
  return liste;
}
export function chiffres(pid: string) {
  ensure();
  return { simulations: simulations(pid), documents: pieces(pid) };
}
export function obtenir(pid: string, key: string) {
  ensure();
  const f = key && aJour(pid, pieces(pid, key))[0];
  if (!f) throw new HttpError(404, L("Document introuvable.", "Document not found."));
  return f.valeur;
}

// Séries distinctes par projet et nature du document, réservées dans la transaction d'émission.
function numero(pid: string, type: DocumentCommercial["type"], date: string) {
  const serie = { devis: "D", facture: "F", avoir: "A" }[type];
  const r = one<{ dernier: number; date: string }>(
    "SELECT dernier,date FROM gestion_series WHERE project_id=? AND serie=?",
    pid,
    serie,
  );
  verifier(
    !r || date >= r.date,
    "La date précède le dernier numéro émis.",
    "The issue date precedes the last assigned number.",
  );
  const n = (r?.dernier ?? 0) + 1;
  run(
    "INSERT INTO gestion_series(project_id,serie,dernier,date) VALUES(?,?,?,?) ON CONFLICT(project_id,serie) DO UPDATE SET dernier=excluded.dernier,date=excluded.date",
    pid,
    serie,
    n,
    date,
  );
  // Un numéro court pour les projets qui commencent ; ceux qui ont déjà émis gardent leur série, sans rupture.
  if (!r && !one("SELECT 1 FROM gestion_series WHERE project_id=? AND serie<>?", pid, serie))
    run("INSERT INTO gestion_series(project_id,serie,dernier,date) VALUES(?,'court',0,?)", pid, date);
  const taille = one("SELECT 1 FROM gestion_series WHERE project_id=? AND serie='court'", pid) ? 4 : 10;
  return [serie, createHash("sha256").update(pid).digest("hex").slice(0, taille).toUpperCase(), String(n).padStart(6, "0")].join(
    "-",
  );
}
export function modifier(pid: string, a: Action) {
  ensure();
  reprendreLesReglements(pid, () => pieces(pid));
  return tx(() => {
    const auj = jour();
    if (a.op === "client" || a.op === "effacer-client") return changerClient(pid, a);
    if (a.op === "entreprise") return changerEntreprise(pid, a);
    if (a.op === "demande") return depuisUneDemande(pid, a.id, a.devis);
    if (a.op === "supprimer-marge") return retirer(pid, "marge", a.id, a.version);
    if (a.op === "marge") {
      if ((fiches(pid, "marge", a.id)[0]?.version ?? 0) !== a.version) conflit();
      return enregistrer(pid, "marge", a.id, a.version, a.valeur);
    }
    const f = pieces(pid, a.id)[0];
    if ((f?.version ?? 0) !== a.version) conflit();
    if (a.op === "brouillon") {
      if (f?.valeur.numero) conflit();
      const c = contacts(pid).find((x) => x.id === a.valeur.clientId);
      verifier(c, "Choisissez un client du projet.", "Choose a project contact.");
      const e = societe(pid).valeur;
      const d: DocumentCommercial = {
        ...a.valeur,
        // Sans TVA, le taux ne se choisit pas : il vaut zéro.
        ...(e.factureTva === false ? { lignes: a.valeur.lignes.map((l) => ({ ...l, tva: 0 })) } : {}),
        client: c.valeur,
        entreprise: e,
        numero: "",
        date: auj,
        paiements: [],
        // Corrigé autant de fois qu'on veut, il reste le devis de cette demande-là : elle n'en crée jamais deux.
        ...(f?.valeur.demande ? { demande: f.valeur.demande } : {}),
      };
      return enregistrer(pid, "document", a.id, a.version, d);
    }
    if (!f) conflit();
    const d = f.valeur;
    const sauver = () => enregistrer(pid, "document", a.id, a.version, d);
    /** Numéro et mentions sont posés ensemble : à partir d'ici, plus rien du document ne change. */
    const figer = (x: DocumentCommercial, cle = a.id, version = a.version) => {
      x.numero = numero(pid, x.type, auj);
      delete x.mentions;
      x.mentions = mentions({ ...x, mentions: undefined });
      return enregistrer(pid, "document", cle, version, x);
    };
    if (a.op === "supprimer") {
      if (d.numero) conflit();
      return retirer(pid, "document", a.id, a.version);
    }
    if (a.op === "emettre") {
      if (d.numero) conflit();
      d.date = auj;
      aJour(pid, [f]);
      controler(d);
      return figer(d);
    }
    verifier(d.numero, "Émettez d’abord ce document.", "Issue this document first.");
    const s = suivi(d, auj);
    if (a.op === "lien") {
      verifier(
        s.statut === "ouvert" && suiviAllume("devis") && !d.signature,
        "La signature en ligne n’est pas disponible pour ce devis.",
        "Signature unavailable.",
      );
      d.signature = creerLienSignature(pid, devis(d), d.travail.metier, "copie");
      return sauver();
    }
    if (a.op === "decision" && a.accord === null) {
      verifier(d.type === "devis" && d.decision && !d.signataire, "Un devis signé en ligne par votre client ne se reprend pas.", "A quote signed online by your customer can’t be undone.");
      verifier(!d.suite && !pieces(pid).some((x) => x.valeur.source === d.numero), "Une facture est déjà partie de ce devis : sa réponse reste comme elle est.", "An invoice already came from this quote: its answer stays as it is.");
      const avant = d.origineAvant as OrigineDuCarnet | undefined;
      delete d.decision;
      delete d.decideLe;
      delete d.origineAvant;
      const cle = sauver();
      if (avant && !pieces(pid).some((x) => x.valeur.clientId === d.clientId && x.valeur.type === "devis" && x.valeur.decision === "accepte")) revenirALOrigine(pid, d.clientId, "devis-signe", avant);
      return cle;
    }
    if (a.op === "decision") {
      verifier(s.statut === "ouvert", "Ce devis n’est plus ouvert.", "This quote is no longer open.");
      if (d.signature) {
        if (
          !run("DELETE FROM devis_signatures WHERE project_id=? AND token=? AND signe_at IS NULL", pid, d.signature).changes
        )
          conflit();
        delete d.signature;
      }
      d.decision = a.accord ? "accepte" : "refuse";
      d.decideLe = auj;
      const origine = a.accord ? carnet(pid).find((x) => x.id === d.clientId)?.origine : undefined;
      if (origine) d.origineAvant = origine;
      vraiClient(pid, d);
      return sauver();
    }
    if (a.op === "relance") {
      verifier(
        s.reste > 0 || s.statut === "ouvert",
        "Il n’y a plus rien à relancer sur ce document.",
        "There is nothing left to follow up on this document.",
      );
      d.relances = [...(d.relances ?? []), { le: auj, moyen: a.moyen }];
      return sauver();
    }
    if (a.op === "convertir" || a.op === "acompte") {
      verifier(
        d.type === "devis" && s.statut === "accepte",
        "Seul un devis accepté, pas encore facturé, peut donner une facture.",
        "Only an accepted quote that has not been invoiced can become an invoice.",
      );
      // Les acomptes déjà facturés sur ce devis, moins ce qui en a été rendu par avoir.
      const acomptes = pieces(pid)
        .map((x) => x.valeur)
        .filter((x) => x.nature === "acompte" && x.source === d.numero)
        .sort((x, y) => x.numero.localeCompare(y.numero))
        .map((x) => ({ numero: x.numero, date: x.date, repartition: aCrediter(x) }))
        .filter((x) => x.repartition.length);
      const commun = {
        objet: d.objet,
        clientId: d.clientId,
        client: d.client,
        entreprise: entrepriseDuDevis(pid, d),
        operation: d.operation,
        commande: d.commande,
        livraison: d.livraison,
        travail: d.travail,
        notes: d.notes,
        ...reglagesDocument,
        exemption: d.exemption,
        lieuAccord: d.lieuAccord,
        type: "facture" as const,
        source: d.numero,
        numero: "",
        date: auj,
        paiements: [],
        echeance: a.echeance,
        ...(!d.client.pro && d.lieuAccord === "domicile" && d.decideLe ? { paiementDes: decalage(d.decideLe, 7) } : {}),
      };
      let suivant: DocumentCommercial;
      if (a.op === "acompte") {
        const lignes = lignesAcompte(d, a.taux);
        suivant = { ...commun, nature: "acompte", execution: "", lignes };
        verifier(lignes.length, "Cet acompte est trop petit.", "This deposit is too small.");
        const deja = acomptes.reduce((t, x) => t + somme(x.repartition).ttc, 0);
        verifier(
          deja + calcul(lignes).ttc < s.total,
          "Les acomptes atteindraient le total du devis : créez plutôt la facture finale.",
          "Deposits would reach the quote total: create the final invoice instead.",
        );
      } else {
        suivant = { ...commun, execution: a.execution, lignes: d.lignes };
        if (acomptes.length) Object.assign(suivant, { nature: "solde", acomptes });
      }
      controler(suivant);
      const cle = figer(suivant, id(), 0);
      if (a.op === "convertir") d.suite = suivant.numero;
      sauver();
      return cle;
    }
    verifier(d.type === "facture", "Choisissez une facture émise.", "Select an issued invoice.");
    if (a.op === "avoir") {
      const possible = aCrediter(d);
      verifier(possible.length, "Cette facture a déjà été entièrement annulée.", "This invoice is already fully credited.");
      // Après un règlement, rien ne se rend « en bloc » : les montants rendus sont dits, taux par taux.
      verifier(
        a.montants || !s.regle,
        "Cette facture a déjà un règlement : précisez les montants à rendre, taux par taux.",
        "This invoice already has a payment: state the amounts to credit, rate by rate.",
      );
      const repartition: Repartition = !a.montants
        ? possible
        : a.montants.map((m) => {
            const p = possible.find((x) => x.taux === m.taux);
            verifier(
              p && m.ttc <= p.ht + p.tva && a.montants!.filter((x) => x.taux === m.taux).length === 1,
              "Le montant de l’avoir dépasse ce qui reste sur la facture pour ce taux de TVA.",
              "The credit exceeds what is left on the invoice at this VAT rate.",
            );
            if (m.ttc === p.ht + p.tva) return p;
            const ht = Math.min(p.ht, Math.round((m.ttc * 10000) / (10000 + m.taux)));
            return { taux: m.taux, ht, tva: m.ttc - ht };
          });
      const integral = !a.montants && !d.avoirs?.length && !d.acomptes?.length;
      const avoir: DocumentCommercial = {
        ...reglagesDocument,
        type: "avoir",
        objet: d.objet,
        clientId: d.clientId,
        client: d.client,
        entreprise: entrepriseDuDevis(pid, d),
        operation: d.operation,
        commande: d.commande,
        livraison: d.livraison,
        travail: d.travail,
        exemption: d.exemption,
        execution: d.execution,
        echeance: auj,
        motif: a.motif,
        notes: "",
        source: d.numero,
        numero: "",
        date: auj,
        paiements: [],
        lignes: integral
          ? d.lignes
          : repartition.map((x) => ({
              libelle: "Avoir sur la facture " + d.numero,
              unite: "forfait",
              milli: 1000,
              prixHT: x.ht,
              tva: x.taux,
              remise: 0,
            })),
        ...(integral ? {} : { repartition }),
      };
      controler(avoir);
      const cle = figer(avoir, id(), 0);
      d.avoirs = [...(d.avoirs ?? []), { numero: avoir.numero, date: auj, repartition }];
      sauver();
      return cle;
    }
    if (a.op === "paiement" || a.op === "remboursement") {
      const recu = a.op === "paiement";
      verifier(
        a.date <= auj && a.date >= d.date,
        "Indiquez une date comprise entre l’émission de la facture et aujourd’hui.",
        "Use a date between issue and today.",
      );
      verifier(
        !recu || !d.paiementDes || a.date >= d.paiementDes,
        "Le devis a été signé chez le client : la loi interdit tout paiement avant 7 jours.",
        "The quote was signed at the customer’s home: the law forbids any payment for 7 days.",
      );
      verifier(
        a.montant <= (recu ? s.reste : s.aRendre),
        recu ? "Le montant dépasse ce qui reste à payer sur la facture." : "Le montant dépasse ce que vous devez rendre.",
        recu ? "Amount exceeds the outstanding balance." : "Amount exceeds what you owe the customer.",
      );
      const p = {
        id: id(),
        date: a.date,
        montant: recu ? a.montant : -a.montant,
        mode: a.mode,
        reference: a.reference,
        enregistre: now(),
      };
      d.paiements.push(p);
      ajouterAuRegistre(pid, {
        operation: recu ? "reglement" : "remboursement",
        ecriture: p.id,
        numero: d.numero,
        jour: p.date,
        montant: p.montant,
        mode: p.mode,
        reference: p.reference,
      });
      vraiClient(pid, d);
    } else if (a.op === "rectifier") {
      const p = d.paiements.find((x) => x.id === a.paiement);
      if (!p || p.annule) conflit();
      p.annule = a.motif;
      p.corrigeLe = now();
      ajouterAuRegistre(pid, {
        operation: "correction",
        ecriture: p.id,
        numero: d.numero,
        jour: auj,
        montant: -p.montant,
        mode: p.mode,
        reference: a.motif,
      });
    }
    return sauver();
  });
}
/** L'entreprise telle que le client l'a acceptée ; les réponses que l'ancienne fiche n'avait pas viennent d'aujourd'hui. */
function entrepriseDuDevis(pid: string, d: DocumentCommercial): Entreprise {
  const e = societe(pid).valeur;
  return { ...e, ...d.entreprise, factureTva: d.entreprise.factureTva ?? e.factureTva };
}
/** La demande devient une fiche client et, d'un même geste, un devis à compléter. Relancée, elle rouvre le même devis. */
function depuisUneDemande(pid: string, demande: string, devis: boolean) {
  const r = siteRequests(pid).find((x) => x.id === demande);
  if (!r) throw new HttpError(404, L("Demande introuvable.", "Request not found."));
  const deja = pieces(pid).find((x) => x.valeur.demande === demande);
  if (devis && deja) return deja.id;
  const de = (re: RegExp) =>
    Object.entries(r.fields)
      .filter(([k, v]) => re.test(k) && v.trim())
      .map(([, v]) => v.trim());
  // Déjà rangée à l'arrivée de sa demande ; effacée depuis, elle revient ici parce qu'il le demande.
  const { adresse } = personneDeLaDemande(r.fields, r.email),
    client = rangerLaDemande(pid, { fields: r.fields, email: r.email, at: r.created_at });
  verifier(client, "Cette personne n’a laissé ni e-mail ni téléphone.", "This person left no email or phone number.");
  const fiche = contacts(pid).find((c) => c.id === client.id)!;
  if (adresse && !fiche.valeur.adresse) {
    const { nom: _n, email: _e, telephone: _t, ...prive } = fiche.valeur;
    enregistrer(pid, "client", client.id, fiche.version, { ...prive, adresse });
    fiche.valeur.adresse = adresse;
  }
  markRequestRead(pid, demande);
  if (!devis) return client.id;
  const resume = resumerDemande(r.fields),
    message = de(/^(body|message|demande|projet|details?|besoin)$/i).join(" "),
    e = societe(pid).valeur;
  // « Bonjour, j'aimerais… » : la politesse du message n'est pas l'objet du devis.
  const objet = (de(/^(prestation|service|sujet|subject|objet)$/i)[0] ?? objetDeLaDemande(message)).trim().slice(0, 120);
  const d: DocumentCommercial = {
    ...reglagesDocument,
    type: "devis",
    demande,
    clientId: client.id,
    client: fiche.valeur,
    entreprise: e,
    objet: objet || L("Demande reçue du site", "Request from the website"),
    operation: loadProject(pid).business === "services" ? "services" : "biens",
    commande: "",
    livraison: adresse,
    execution: "",
    echeance: decalage(jour(), 30),
    date: jour(),
    numero: "",
    paiements: [],
    notes: "",
    travail: nouveauTravail,
    lignes: [
      {
        libelle: (objet || resume.quoi).slice(0, 360),
        unite: "forfait",
        milli: 1000,
        prixHT: 0,
        tva: e.factureTva === false ? 0 : 2000,
        remise: 0,
      },
    ],
  };
  return enregistrer(pid, "document", id(), 0, d);
}
/**
 * Le lien où ce client lit et signe ce devis, pour le message qui l'accompagne ; créé s'il n'y en a pas encore. `null` : ce n'est pas un devis qui
 * attend une réponse, ou la signature en ligne est fermée.
 */
export function lienDeSignature(pid: string, key: string): string | null {
  ensure();
  const f = pieces(pid, key)[0];
  if (!f || f.valeur.type !== "devis" || !suiviAllume("devis") || suivi(f.valeur, jour()).statut !== "ouvert") return null;
  if (!f.valeur.signature) modifier(pid, { op: "lien", id: f.id, version: f.version });
  return `${appUrl()}/api/public/devis/${f.valeur.signature ?? pieces(pid, key)[0].valeur.signature}`;
}
/** « Pas encore envoyé » : la relance notée par erreur se retire du document (elle n'est écrite sur aucune facture). */
export function retirerLaRelance(pid: string, key: string, at: number, moyen: "courriel" | "telephone") {
  const f = pieces(pid, key)[0], le = jour(at), l = f?.valeur.relances ?? [], i = l.findLastIndex((r) => r.le === le && r.moyen === moyen);
  if (!f || i < 0) return;
  enregistrer(pid, "document", key, f.version, { ...f.valeur, relances: l.filter((_, k) => k !== i) });
}
