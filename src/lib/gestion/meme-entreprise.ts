/**
 * UNE SEULE ENTREPRISE (24 décembre 2026). Ses coordonnées se lisent à deux endroits : « Votre entreprise » (son site, ses mentions légales) et Gestion ›
 * Entreprise (ses devis, ses factures). Changée d'un côté, une coordonnée restait l'ancienne de l'autre ; vidée, elle revenait aussitôt.
 *  - Ce qui était pareil des deux côtés suit, d'où qu'il le change ; ce qu'il a voulu différent (un siège ailleurs) n'est jamais touché.
 *  - Une case vidée reste vide là où il l'a vidée, et ne vide pas l'autre côté : un téléphone retiré du site peut rester sur ses factures.
 */
import { memeEndroit } from "../adresse-montree";
import { json, now, one, run } from "../db";
import type { Company, CompanyField } from "../syna-agent/activity";

const CHAMPS = { nom: "legalName", adresse: "address", siret: "siret", email: "email", telephone: "phone", forme: "forme", tva: "tva", mediateur: "mediateur" } as const satisfies Record<string, CompanyField>;
export type Partage = keyof typeof CHAMPS;
export const PARTAGES = Object.keys(CHAMPS) as Partage[];
type Partagee = Record<Partage, string>;

/** « Votre entreprise », dite avec les champs de Gestion. Sa forme, son capital et son registre n'y font qu'une ligne. */
export const pourSesDocuments = (c: Company): Partagee => ({
  nom: c.legalName ?? "",
  adresse: c.address ?? "",
  siret: (c.siret ?? "").replace(/\D/g, "").slice(0, 14),
  email: c.email ?? "",
  telephone: c.phone ?? "",
  forme: [c.forme, c.capital && `capital ${c.capital}`, c.registre].filter(Boolean).join(", ").slice(0, 400),
  tva: (c.tva ?? "").slice(0, 40),
  mediateur: c.mediateur ?? "",
});
const nu = (k: Partage, v: string) => (k === "telephone" || k === "siret" ? v.replace(/\D/g, "").replace(/^33(?=\d{9}$)/, "0") : v.replace(/\s+/g, " ").trim().toLowerCase());
/** « 06 12 34 56 78 » et « 0612345678 » sont le même numéro ; « 12 rue des Lilas, Lyon » et « 12 rue des lilas, 69003 Lyon », le même endroit. */
export const pareil = (k: Partage, a: string | undefined, b: string | undefined) => nu(k, a ?? "") === nu(k, b ?? "") || (k === "adresse" && memeEndroit(a, b));

/** Une entreprise n'en a qu'un de chaque ; son adresse, son téléphone et son e-mail, eux, peuvent être voulus différents. */
const IDENTITE: readonly Partage[] = ["nom", "siret", "forme", "tva", "mediateur"];
/**
 * « Votre entreprise » vient de changer : sa fiche de Gestion suit, là où elle disait la même chose. Sans nom ni SIRET de ce côté, son site montrait ceux
 * de Gestion (`ficheLegale`) : les changer là, c'est aussi changer ceux-là. Une case qu'il n'y a jamais remplie se lit déjà là-bas (`societe`).
 */
export function suivreDansGestion(projectId: string, avant: Company, apres: Company) {
  // Un capital sans sa forme ne fait pas une forme : la ligne de Gestion, elle, la dit peut-être.
  const [a, b] = [avant, apres].map((c) => ({ ...pourSesDocuments(c), ...(c.forme ? {} : { forme: "" }) }));
  const change = PARTAGES.filter((k) => b[k] && a[k] !== b[k] && (a[k] || IDENTITE.includes(k)));
  if (!change.length) return;
  const r = (() => { try { return one<{ valeur: string }>("SELECT valeur FROM gestion_fiches WHERE project_id=? AND groupe='entreprise' AND id=?", projectId, projectId); } catch { return undefined; } })();
  const v = json<Partial<Partagee>>(r?.valeur, {}), suivent = change.filter((k) => v[k] && (!a[k] || pareil(k, v[k], a[k])));
  if (suivent.length) run("UPDATE gestion_fiches SET valeur=?, version=version+1, modifie=? WHERE project_id=? AND groupe='entreprise' AND id=?", JSON.stringify({ ...v, ...Object.fromEntries(suivent.map((k) => [k, b[k]])) }), now(), projectId, projectId);
}
/** Ce qu'il vient de changer dans Gestion et que « Votre entreprise » disait pareil. Ce qui n'y est pas ne s'y écrit pas : son site le lit déjà ici. */
export function aReporter(avant: Partagee, voulu: Partagee, c: Company): Partial<Record<CompanyField, string>> {
  const la = pourSesDocuments(c);
  return Object.fromEntries(PARTAGES.filter((k) => voulu[k].trim() && voulu[k] !== avant[k] && la[k] && voulu[k] !== la[k] && pareil(k, la[k], avant[k]) && !(k === "forme" && (c.capital || c.registre))).map((k) => [CHAMPS[k], voulu[k].trim()]));
}
