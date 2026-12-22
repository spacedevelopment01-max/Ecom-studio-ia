/**
 * Les fichiers à télécharger. Le PDF d'une facture ou d'un avoir est fait une seule fois, à l'émission, puis gardé tel
 * quel avec son empreinte : changer de logo ou de couleurs ne le change pas. Un devis ou un brouillon se refait.
 */
import { createHash } from "node:crypto";
import { strToU8, zipSync } from "fflate";
import { all, now, one, run } from "../db";
import { getAsset, assetData } from "../library";
import { loadProject } from "../projects";
import { contenu } from "./contenu";
import { csv, lignesJournal, lignesRegistre } from "./export";
import { facturx, NOM_FACTURX, PROFIL_FACTURX } from "./facturx";
import type { DocumentCommercial } from "./modele";
import { lecture, obtenir } from "./store";
import { noterArchive, registre } from "./registre";
import { pdf, type Habillage } from "./pdf";

function ensure() {
  run(
    "CREATE TABLE IF NOT EXISTS gestion_pdf(project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,document TEXT NOT NULL,octets BLOB NOT NULL,empreinte TEXT NOT NULL,cree INTEGER NOT NULL,PRIMARY KEY(project_id,document))",
  );
}
export const sha = (b: Uint8Array | string) => createHash("sha256").update(b).digest("hex");
async function habillage(pid: string): Promise<Habillage> {
  try {
    const b = loadProject(pid).brand;
    const a = b?.logo?.assetId ? getAsset(b.logo.assetId) : null;
    return { couleur: b?.palette?.primary, logo: a ? await assetData(a) : null };
  } catch {
    return {};
  }
}
export const nomDuFichier = (d: DocumentCommercial) =>
  (d.numero || "brouillon") + "-" +
  d.client.nom
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
export async function pdfDuDocument(pid: string, cle: string): Promise<{ octets: Buffer; d: DocumentCommercial }> {
  ensure();
  const d = obtenir(pid, cle),
    fige = !!d.numero && d.type !== "devis";
  if (fige) {
    const garde = one<{ octets: Buffer }>("SELECT octets FROM gestion_pdf WHERE project_id=? AND document=?", pid, cle);
    if (garde) return { octets: garde.octets, d };
  }
  const donnees = facturx(d);
  const octets = await pdf(contenu(d), {
    habillage: await habillage(pid),
    joint: donnees && { nom: NOM_FACTURX, octets: donnees, profil: PROFIL_FACTURX },
  });
  if (fige) {
    run(
      "INSERT OR IGNORE INTO gestion_pdf(project_id,document,octets,empreinte,cree) VALUES(?,?,?,?,?)",
      pid,
      cle,
      octets,
      sha(octets),
      now(),
    );
    // Deux demandes au même instant : la première enregistrée fait foi pour les deux.
    return {
      octets: one<{ octets: Buffer }>("SELECT octets FROM gestion_pdf WHERE project_id=? AND document=?", pid, cle)!.octets,
      d,
    };
  }
  return { octets, d };
}
export const empreintesPdf = (pid: string) => (
  ensure(),
  all<{ document: string; empreinte: string }>("SELECT document,empreinte FROM gestion_pdf WHERE project_id=?", pid)
);
/** Tout ce qu'il faut garder dix ans, en un fichier : factures, avoirs, journal, registre, et l'empreinte de chacun. */
export async function archive(pid: string, annee = "") {
  const g = lecture(pid),
    fichiers: Record<string, Uint8Array> = {};
  const pris = g.documents
    .filter((f) => f.valeur.numero && f.valeur.date.startsWith(annee) && (!annee || f.valeur.type !== "devis"))
    .sort((a, b) => a.valeur.numero.localeCompare(b.valeur.numero));
  for (const f of pris) {
    const { octets, d } = await pdfDuDocument(pid, f.id);
    const dossier = { devis: "devis/", facture: "factures/", avoir: "avoirs/" }[d.type];
    fichiers[dossier + nomDuFichier(d) + ".pdf"] = octets;
    const x = facturx(d);
    if (x) fichiers["donnees-electroniques/" + d.numero + ".xml"] = x;
  }
  fichiers["journal-des-factures.csv"] = strToU8(csv(lignesJournal(g.documents, g.jour, annee)));
  fichiers["registre-des-encaissements.csv"] = strToU8(
    csv(lignesRegistre(registre(pid).filter((e) => e.jour.startsWith(annee)))),
  );
  if (!annee)
    fichiers["clients.csv"] = strToU8(
      csv([
        ["Nom", "E-mail", "Téléphone", "Adresse"],
        ...g.clients.map((c) =>
          [c.valeur.nom, c.valeur.email, c.valeur.telephone, c.valeur.adresse].map((x) => champSur(x)),
        ),
      ]),
    );
  const liste = Object.keys(fichiers)
    .sort()
    .map((n) => sha(fichiers[n]) + "  " + n)
    .join("\n");
  const empreinte = sha(liste);
  fichiers["EMPREINTES.txt"] = strToU8(
    "Empreinte SHA-256 de chaque fichier, puis de cette liste.\n\n" + liste + "\n\nEmpreinte de l'archive : " + empreinte + "\n",
  );
  if (annee && pris.length) noterArchive(pid, annee, empreinte);
  return { zip: Buffer.from(zipSync(fichiers, { level: 6 })), empreinte, nombre: pris.length };
}
const champSur = (s: string) =>
  '"' + ((/^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" : "") + s).replaceAll('"', '""').replace(/[\r\n]+/g, ", ") + '"';
