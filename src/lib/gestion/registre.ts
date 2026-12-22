/**
 * LE REGISTRE DES ENCAISSEMENTS (22 décembre 2026, règles, écart 9). Chaque règlement, chaque remboursement et chaque
 * correction s'ajoute à la suite, avec l'empreinte de l'écriture d'avant : une ligne changée ou retirée casse la chaîne,
 * et l'écran le dit. Une archive par année se télécharge avec son empreinte.
 * Ce n'est PAS un logiciel de caisse avec attestation, et le Studio n'en délivre aucune.
 */
import { createHash } from "node:crypto";
import { all, now, one, run, tx } from "../db";
import type { DocumentCommercial, Fiche } from "./modele";

export type Ecriture = {
  rang: number;
  le: number;
  operation: "reglement" | "remboursement" | "correction" | "reprise";
  ecriture: string;
  numero: string;
  jour: string;
  montant: number;
  mode: string;
  reference: string;
  precedent: string;
  empreinte: string;
};
export const DEPART = "0".repeat(64);
let pret = false;
function ensure() {
  if (pret && one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='gestion_registre'")) return;
  run(
    "CREATE TABLE IF NOT EXISTS gestion_registre(project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,rang INTEGER NOT NULL,le INTEGER NOT NULL,operation TEXT NOT NULL,ecriture TEXT NOT NULL,numero TEXT NOT NULL,jour TEXT NOT NULL,montant INTEGER NOT NULL,mode TEXT NOT NULL,reference TEXT NOT NULL,precedent TEXT NOT NULL,empreinte TEXT NOT NULL,PRIMARY KEY(project_id,rang))",
  );
  run(
    "CREATE TRIGGER IF NOT EXISTS gestion_registre_fige BEFORE UPDATE ON gestion_registre BEGIN SELECT RAISE(ABORT,'Le registre des encaissements ne se modifie pas.'); END",
  );
  run(
    "CREATE TABLE IF NOT EXISTS gestion_registre_etat(project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,nombre INTEGER NOT NULL,empreinte TEXT NOT NULL)",
  );
  run(
    "CREATE TABLE IF NOT EXISTS gestion_archives(project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,annee TEXT NOT NULL,empreinte TEXT NOT NULL,le INTEGER NOT NULL,PRIMARY KEY(project_id,annee,empreinte))",
  );
  pret = true;
}
export function empreinteEcriture(e: Omit<Ecriture, "empreinte">) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        e.rang,
        e.le,
        e.operation,
        e.ecriture,
        e.numero,
        e.jour,
        e.montant,
        e.mode,
        e.reference,
        e.precedent,
      ]),
    )
    .digest("hex");
}
type Nouvelle = Pick<Ecriture, "operation" | "ecriture" | "numero" | "jour" | "montant" | "mode" | "reference">;
export function ajouterAuRegistre(pid: string, n: Nouvelle, le = now()) {
  ensure();
  const etat = one<{ nombre: number; empreinte: string }>(
    "SELECT nombre,empreinte FROM gestion_registre_etat WHERE project_id=?",
    pid,
  );
  const e = { ...n, le, rang: (etat?.nombre ?? 0) + 1, precedent: etat?.empreinte ?? DEPART };
  const empreinte = empreinteEcriture(e);
  run(
    "INSERT INTO gestion_registre(project_id,rang,le,operation,ecriture,numero,jour,montant,mode,reference,precedent,empreinte) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
    pid,
    e.rang,
    le,
    e.operation,
    e.ecriture,
    e.numero,
    e.jour,
    e.montant,
    e.mode,
    e.reference,
    e.precedent,
    empreinte,
  );
  run(
    "INSERT INTO gestion_registre_etat(project_id,nombre,empreinte) VALUES(?,?,?) ON CONFLICT(project_id) DO UPDATE SET nombre=excluded.nombre,empreinte=excluded.empreinte",
    pid,
    e.rang,
    empreinte,
  );
}
/** Les règlements notés avant le registre y entrent une seule fois, marqués « reprise ». */
export function reprendreLesReglements(pid: string, documents: () => Fiche<DocumentCommercial>[]) {
  ensure();
  if (one("SELECT 1 FROM gestion_registre_etat WHERE project_id=?", pid)) return;
  tx(() => {
    if (one("SELECT 1 FROM gestion_registre_etat WHERE project_id=?", pid)) return;
    run("INSERT INTO gestion_registre_etat(project_id,nombre,empreinte) VALUES(?,0,?)", pid, DEPART);
    const anciens = documents().flatMap(({ valeur: d }) => d.paiements.map((p) => ({ p, numero: d.numero })));
    for (const { p, numero } of anciens.sort((a, b) => a.p.enregistre - b.p.enregistre)) {
      const base = { ecriture: p.id, numero, mode: p.mode };
      ajouterAuRegistre(pid, { ...base, operation: "reprise", jour: p.date, montant: p.montant, reference: p.reference });
      if (p.annule)
        ajouterAuRegistre(pid, {
          ...base,
          operation: "correction",
          jour: new Date(p.corrigeLe ?? p.enregistre).toISOString().slice(0, 10),
          montant: -p.montant,
          reference: p.annule,
        });
    }
  });
}
export function registre(pid: string): Ecriture[] {
  ensure();
  return all<Ecriture>(
    "SELECT rang,le,operation,ecriture,numero,jour,montant,mode,reference,precedent,empreinte FROM gestion_registre WHERE project_id=? ORDER BY rang",
    pid,
  );
}
/** Relit toute la chaîne : une écriture changée, retirée ou déplacée la rend fausse. */
export function etatDuRegistre(pid: string) {
  const lignes = registre(pid);
  const etat = one<{ nombre: number; empreinte: string }>(
    "SELECT nombre,empreinte FROM gestion_registre_etat WHERE project_id=?",
    pid,
  );
  let precedent = DEPART,
    intact = true;
  lignes.forEach((l, i) => {
    if (l.rang !== i + 1 || l.precedent !== precedent || empreinteEcriture(l) !== l.empreinte) intact = false;
    precedent = l.empreinte;
  });
  if (etat && (etat.nombre !== lignes.length || etat.empreinte !== precedent)) intact = false;
  return { nombre: lignes.length, empreinte: precedent, intact };
}
/** Le total encaissé entre deux jours, remboursements et corrections déduits. */
export function encaisse(pid: string, du: string, au: string) {
  return registre(pid)
    .filter((l) => l.jour >= du && l.jour <= au)
    .reduce((s, l) => s + l.montant, 0);
}
export function archives(pid: string) {
  ensure();
  return all<{ annee: string; empreinte: string; le: number }>(
    "SELECT annee,empreinte,le FROM gestion_archives WHERE project_id=? ORDER BY le DESC LIMIT 20",
    pid,
  );
}
export function noterArchive(pid: string, annee: string, empreinte: string) {
  ensure();
  run("INSERT OR IGNORE INTO gestion_archives(project_id,annee,empreinte,le) VALUES(?,?,?,?)", pid, annee, empreinte, now());
}
