import { createHash } from "node:crypto";
import { all, id, now, one, run, tx } from "../db";
import { HttpError } from "../auth";
import { L } from "../i18n-server";
import { carnet, corriger, effacer, noter } from "../suivi/carnet";
import { creerLienSignature, preuve } from "../suivi/devis";
import { suiviAllume } from "../suivi/reglages";
import { companyOf } from "../syna-agent/activity";
import { listProducts } from "../products/catalog";
import {
  jour,
  suivi,
  type Action,
  type Client,
  type Gestion,
  type Entreprise,
  type Fiche,
  type DocumentCommercial,
} from "./modele";
import { controler, devis, verifier } from "./mentions";
import type { Hypothese } from "./marges";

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
    L("Cette fiche a changé. Actualise avant de continuer.", "This record has changed. Refresh before continuing."),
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
function societe(pid: string): Fiche<Entreprise> {
  const fiche = fiches<Entreprise>(pid, "entreprise", pid)[0];
  if (fiche) return fiche;
  const e = companyOf(pid);
  return {
    id: pid,
    version: 0,
    valeur: {
      nom: e.legalName ?? "",
      adresse: e.address ?? "",
      siret: (e.siret ?? "").replace(/\s/g, ""),
      email: e.email ?? "",
      telephone: e.phone ?? "",
      forme: "",
      conditions: "",
      tva: "",
      debits: false,
      penalites: "",
      exemption: "",
      escompte: "Aucun escompte pour paiement anticipé.",
    },
  };
}
function contacts(pid: string): Fiche<Client>[] {
  const c = carnet(pid);
  const infos = new Map(
    fiches<Pick<Client, "adresse" | "pro" | "facturation" | "siret" | "tva">>(pid, "client").map((x) => [x.id, x]),
  );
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
      },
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
      "Un brouillon utilise encore cette fiche.",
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
    "Indique un e-mail ou un téléphone valide.",
    "Enter a valid email address or phone number.",
  );
  verifier(
    !liste.some(
      (f) => f.id !== a.id && ((email && f.valeur.email === email.toLowerCase()) || (tel && f.valeur.telephone === tel)),
    ),
    "Ce téléphone ou cet e-mail existe déjà dans le carnet.",
    "This phone number or email is already in your contacts.",
  );
  let key = a.id;
  if (ancien) corriger(pid, key, { nom, email, telephone });
  else key = noter(pid, { nom, email, telephone, origine: "ajout" }).id;
  // Les coordonnées de facturation suivent les effacements et la purge du carnet.
  run(
    "CREATE TRIGGER IF NOT EXISTS gestion_purge_client AFTER DELETE ON carnet_clients BEGIN DELETE FROM gestion_fiches WHERE project_id=OLD.project_id AND groupe='client' AND id=OLD.id; END",
  );
  return enregistrer(pid, "client", key, a.version, prive);
}
function pieces(pid: string, key?: string) {
  const records = fiches<DocumentCommercial>(pid, "document", key);
  for (const { valeur: d } of records) {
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
export function lecture(pid: string): Gestion {
  ensure();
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
  return {
    jour: jour(),
    signature: suiviAllume("devis"),
    produits,
    entreprise: societe(pid),
    clients: contacts(pid),
    simulations: fiches<Hypothese>(pid, "marge"),
    documents: pieces(pid),
  };
}
export function chiffres(pid: string) {
  ensure();
  return { simulations: fiches<Hypothese>(pid, "marge"), documents: pieces(pid) };
}
export function obtenir(pid: string, key: string) {
  ensure();
  const f = key && pieces(pid, key)[0];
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
  return [serie, createHash("sha256").update(pid).digest("hex").slice(0, 10).toUpperCase(), String(n).padStart(6, "0")].join(
    "-",
  );
}
export function modifier(pid: string, a: Action) {
  ensure();
  return tx(() => {
    const auj = jour();
    if (a.op === "client" || a.op === "effacer-client") return changerClient(pid, a);
    if (a.op === "entreprise") {
      if (a.id !== pid || societe(pid).version !== a.version) conflit();
      return enregistrer(pid, "entreprise", pid, a.version, a.valeur);
    }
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
      verifier(c, "Choisis un client du projet.", "Choose a project contact.");
      const d: DocumentCommercial = {
        ...a.valeur,
        client: c.valeur,
        entreprise: societe(pid).valeur,
        numero: "",
        date: auj,
        paiements: [],
      };
      return enregistrer(pid, "document", a.id, a.version, d);
    }
    if (!f) conflit();
    const d = f.valeur;
    const sauver = () => enregistrer(pid, "document", a.id, a.version, d);
    if (a.op === "supprimer") {
      if (d.numero) conflit();
      return retirer(pid, "document", a.id, a.version);
    }
    if (a.op === "emettre") {
      if (d.numero) conflit();
      d.date = auj;
      controler(d);
      d.numero = numero(pid, d.type, auj);
      return sauver();
    }
    verifier(d.numero && !d.suite, "Vérifie l’état du document.", "Check the document status.");
    const s = suivi(d, auj);
    if (a.op === "lien") {
      verifier(
        s.statut === "ouvert" && suiviAllume("devis") && !d.signature,
        "Signature indisponible.",
        "Signature unavailable.",
      );
      d.signature = creerLienSignature(pid, devis(d), d.travail.metier, "copie");
      return sauver();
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
      return sauver();
    }
    if (a.op === "convertir" || a.op === "avoir") {
      const facture = a.op === "convertir";
      verifier(
        facture ? s.statut === "accepte" : d.type === "facture" && !s.regle,
        "Seul un devis accepté peut être facturé. Un avoir intégral nécessite une facture sans règlement actif.",
        "Only accepted quotes can be invoiced. Full credit requires an invoice with no active payments.",
      );
      const suivant: DocumentCommercial = {
        type: facture ? "facture" : "avoir",
        objet: d.objet,
        clientId: d.clientId,
        client: d.client,
        entreprise: d.entreprise,
        operation: d.operation,
        commande: d.commande,
        livraison: d.livraison,
        travail: d.travail,
        lignes: d.lignes,
        notes: d.notes,
        source: d.numero,
        numero: "",
        date: auj,
        paiements: [],
        ...(a.op === "convertir"
          ? { echeance: a.echeance, execution: a.execution }
          : { echeance: auj, execution: d.execution, motif: a.motif }),
      };
      controler(suivant);
      suivant.numero = numero(pid, suivant.type, auj);
      d.suite = suivant.numero;
      sauver();
      return enregistrer(pid, "document", id(), 0, suivant);
    }
    verifier(d.type === "facture", "Choisis une facture émise.", "Select an issued invoice.");
    if (a.op === "paiement") {
      verifier(
        a.date <= auj && a.date >= d.date,
        "Indique une date comprise entre l’émission et aujourd’hui.",
        "Use a date between issue and today.",
      );
      verifier(
        a.montant <= s.reste,
        "Le montant dépasse le solde de la facture.",
        "Amount exceeds the outstanding balance.",
      );
      d.paiements.push({
        id: id(),
        date: a.date,
        montant: a.montant,
        mode: a.mode,
        reference: a.reference,
        enregistre: now(),
      });
    } else {
      const p = d.paiements.find((x) => x.id === a.paiement);
      if (!p || p.annule) conflit();
      p.annule = a.motif;
      p.corrigeLe = now();
    }
    return sauver();
  });
}
