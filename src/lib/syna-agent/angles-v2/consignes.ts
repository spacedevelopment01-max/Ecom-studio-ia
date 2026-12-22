/**
 * Les deux consignes de la nouvelle chaîne des angles, telles que le propriétaire les a écrites (28 novembre 2026) :
 * `docs/sina-savoir/angles-demandes-du-proprietaire.md`, lues au caractère près.
 *
 *  - La recherche : la fiche du client écrite par le code (nom, offre, produits ou prestations, prix, faits donnés, ses
 *    mots sur sa clientèle, et RIEN d'autre), puis la demande libre du propriétaire.
 *  - La création : la demande créative du propriétaire MOT POUR MOT, puis les faits du client, puis l'étude et sa
 *    vérification. AUCUNE règle de plus (les essais ont montré qu'empiler les consignes rend le modèle prudent et scolaire).
 *
 * Ce que le client ne veut pas montrer n'est jamais écrit ni envoyé (faits-a-montrer.ts) : retiré de tout texte envoyé.
 */
import fs from "node:fs";
import path from "node:path";
import { brandKnowledgeDir } from "../brand-knowledge";
import { faitsDuProjet, faitsPermis, interditsDans, mentionsDites, nomEnCapitales, nomsDonnes, type MentionVraie } from "../faits-a-montrer";
import type { Journey } from "../journey";
import { chosenRoute } from "../logos";
import { loadProject } from "../../projects";

export const CAHIER_DES_DEMANDES = "angles-demandes-du-proprietaire.md";
export type DemandesDuProprietaire = { rechercheProduits: string; rechercheServices: string; creative: string };

let lues: { file: string; d: DemandesDuProprietaire } | null = null;
/** Les trois blocs du cahier, dans l'ordre (recherche produits, recherche services, création). Absent : erreur, rien n'est lancé. */
export function demandesDuProprietaire(): DemandesDuProprietaire {
  const file = path.join(brandKnowledgeDir(), CAHIER_DES_DEMANDES);
  if (lues?.file === file) return lues.d;
  let md: string;
  try { md = fs.readFileSync(file, "utf8"); } catch { throw new Error(`Cahier de métier introuvable : ${file}.`); }
  const blocs = [...md.matchAll(/```text\n([\s\S]*?)\n```/g)].map((m) => m[1]);
  if (blocs.length !== 3 || blocs.some((b) => b.trim().length < 400)) throw new Error(`Cahier de métier illisible : ${file} (trois demandes attendues).`);
  const d = { rechercheProduits: blocs[0], rechercheServices: blocs[1], creative: blocs[2] };
  lues = { file, d };
  return d;
}

/** Ce que les consignes savent du client : seulement ce qu'il a dit lui-même. */
export type FicheDesAngles = {
  nom: string; services: boolean; offre: string; produits: string[]; prix: string;
  /** Il a dit n'en vendre qu'un (« un seul modèle », « 1 produit »), même sans l'avoir encore nommé. */
  unSeul?: boolean;
  /** Les faits qu'il a donnés (« à montrer »), mot pour mot. */
  mentions: MentionVraie[];
  /** Ses mots sur sa clientèle. */
  clientele: string;
  /** Ce qu'il ne veut pas montrer : jamais écrit ni envoyé. */
  interdits: string[];
};

const repondu = (j: Journey, f: keyof Journey["start"]) => (j.start[f]?.status === "answered" ? String(j.start[f]!.value ?? "").trim() : "");

/** « Un seul modèle », « 1 produit », « une pièce unique » : il n'en vend qu'un. « Un seul modèle en trois tailles » aussi. */
export const unSeulProduit = (setup: string): boolean => /(?<![\p{L}\d])(?:une? seule?|1|une?)\s+(?:seule?\s+)?(?:produit|mod[èe]le|article|pi[èe]ce|r[ée]f[ée]rence)(?![\p{L}])/iu.test(setup) && !/\bplusieurs\b|\b(?:[2-9]|\d{2,})\s+(?:produits|mod[èe]les|articles|pi[èe]ces)/i.test(setup);

export function ficheDesAngles(j: Journey, projectId: string): FicheDesAngles {
  const p = (() => { try { return loadProject(projectId); } catch { return null; } })();
  const faits = (() => { try { return faitsDuProjet(projectId); } catch { return []; } })();
  const permis = faitsPermis(faits);
  const nom = (() => { try { return chosenRoute(j)?.name; } catch { return undefined; } })() || p?.brand?.name || p?.name || "";
  return {
    nom: nom.trim(), services: repondu(j, "business") === "services" || p?.business === "services",
    offre: repondu(j, "offer"), produits: nomsDonnes(faits), prix: repondu(j, "price"), mentions: permis.mentions, unSeul: unSeulProduit(repondu(j, "setup")),
    clientele: repondu(j, "audience"), interdits: permis.interdits,
  };
}

/** Retire de tout texte envoyé ce que le client ne veut pas montrer (règle des faits à montrer). */
export function sansInterdits(texte: string, interdits: readonly string[]): string {
  let t = texte;
  for (const x of interditsDans(texte, { mentions: [], interdits: [...interdits] })) t = t.split(x).join("");
  return t;
}

/** La fiche du client, en tête de la demande de recherche (à la première personne, comme dans les essais). */
export function ficheEnTete(f: FicheDesAngles): string {
  const lignes = [
    f.nom ? `Mon entreprise s'appelle ${f.nom}.` : "",
    f.offre ? `${f.services ? "Ce que je propose" : "Ce que je vends"}, avec mes mots : « ${f.offre} ».` : "",
    f.produits.length ? `${f.services ? "Mes prestations" : "Mes produits"} : ${f.produits.join(" ; ")}.` : "",
    f.prix ? `Mes prix : « ${f.prix} ».` : "",
    f.mentions.length ? `Ce que je sais de ${f.services ? "mon offre" : "mes produits"}, donné par moi : ${mentionsDites({ mentions: f.mentions, interdits: [] }, 4000)}.` : "",
    f.clientele ? `Ma clientèle, telle que je la vois : « ${f.clientele} ».` : "",
  ].filter(Boolean);
  return lignes.join("\n");
}

/** LA demande de recherche : la fiche du client, puis la demande libre du propriétaire (produits ou services). */
export function consigneDeRecherche(f: FicheDesAngles, d = demandesDuProprietaire()): string {
  return sansInterdits(`${ficheEnTete(f)}\n\n${f.services ? d.rechercheServices : d.rechercheProduits}\n`, f.interdits);
}

/** Les faits du client sous la demande créative : ce qu'il a dit, rien d'autre. */
export function faitsPourLaCreation(f: FicheDesAngles): string {
  const parts = [
    f.offre ? `Ce que fait l'entreprise, avec les mots de son fondateur : « ${f.offre} »` : "",
    f.produits.length ? `${f.services ? "Prestations" : "Produits"} : ${f.produits.join(" ; ")}` : "",
    f.prix ? `Prix donnés : « ${f.prix} »` : "",
    f.mentions.length ? `Faits donnés : ${mentionsDites({ mentions: f.mentions, interdits: [] }, 4000)}` : "",
  ].filter(Boolean);
  return `${parts.join(". ")}${parts.length ? ". " : ""}Aucune autre caractéristique n'est connue.`;
}

/**
 * Les faits que reçoivent la vérification des stratégies et les contrôles du code : le NOM de la marque (choisi par le
 * client), puis les mêmes faits que la création (offre, produits ou prestations, prix, faits donnés). Sans le nom, le
 * vérificateur de l'essai réel du 28 novembre 2026 a pris le nom de la marque pour une caractéristique inventée et a fait
 * écrire sur chaque carte « Confirme que … est bien le nom de ta marque ».
 */
export function faitsPourLaVerification(f: FicheDesAngles): string {
  const nom = f.nom ? `Nom de la marque, choisi et validé par le client : « ${f.nom} » (c'est un nom, jamais une caractéristique à prouver). ` : "";
  return `${nom}${faitsPourLaCreation(f)}`;
}

/**
 * LA demande créative : la demande du propriétaire mot pour mot, puis les faits du client, puis l'étude et sa
 * vérification. `demandeDuClient` : seulement pour une nouvelle proposition qu'il demande, ses mots (jamais une règle).
 */
export function consigneCreative(o: { fiche: FicheDesAngles; etude: string; verification: string; demandeDuClient?: string }, d = demandesDuProprietaire()): string {
  const f = o.fiche;
  const texte = [
    d.creative, "",
    `=== CE QUE L'ON SAIT DE ${nomEnCapitales(f.nom || "cette entreprise")} (donné par ${f.services ? "l'entreprise" : "la marque"}) ===`, "",
    faitsPourLaCreation(f), "",
    "=== DOSSIER DOCUMENTAIRE ===", "",
    "--- ÉTUDE DE MARCHÉ ---", "",
    o.etude.trim(), "",
    "--- VÉRIFICATION DE L'ÉTUDE ---", "",
    o.verification.trim(),
    ...(o.demandeDuClient?.trim() ? ["", "=== CE QUE LE CLIENT DEMANDE POUR CETTE NOUVELLE PROPOSITION (ses mots) ===", "", o.demandeDuClient.trim()] : []),
  ].join("\n");
  return sansInterdits(`${texte}\n`, f.interdits);
}
