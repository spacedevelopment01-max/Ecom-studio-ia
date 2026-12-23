/**
 * L'ADRESSE DU CODE À SCANNER (23 décembre 2026, engagement 14). Un code imprimé ne se corrige plus : il porte donc une adresse courte du
 * Studio, qui ne change jamais et renvoie vers le site du moment. Le site déménage, prend son propre nom : le code collé sur un camion
 * marche encore. Chaque passage est compté, par jour et par support, sans rien savoir de la personne (`sites/visites.ts`, même règle).
 *
 * Tant que rien n'est en ligne, ou que le Studio n'a pas d'adresse durable, aucun code ne s'imprime : l'écran dit pourquoi.
 */
import { randomInt } from "node:crypto";
import { HttpError } from "../auth";
import { all, now, one, run } from "../db";
import { studioCodespaceUrl } from "../codespace";
import { L } from "../i18n-server";
import { lienRdv } from "../agenda";
import { listStores } from "../products/sync";
import { isPublicAppUrl } from "../public-url";
import { appUrl } from "../settings";
import { adressePubliqueDuSite } from "../sites/store";
import { assistanteAllumee } from "../suivi/assistante";

/** Sans 0, 1, i, l ni o : une adresse courte se recopie aussi à la main. */
const SIGNES = "23456789abcdefghjkmnpqrstuvwxyz";
/** Une lettre par support dans l'adresse : le client voit lequel fait venir du monde. */
export const LETTRES = { carte: "c", etiquette: "e", affiche: "a", comptoir: "t", vehicule: "v", seul: "s" } as const;
export type SupportDuCode = keyof typeof LETTRES;

type Ligne = { project_id: string; code: string; adresse: string | null };
export function codeDuProjet(projectId: string): Ligne {
  for (let i = 0; i < 6; i++) {
    const l = one<Ligne>("SELECT project_id, code, adresse FROM codes_a_scanner WHERE project_id=?", projectId);
    if (l) return l;
    run("INSERT OR IGNORE INTO codes_a_scanner(project_id,code,created_at) VALUES(?,?,?)", projectId, Array.from({ length: 6 }, () => SIGNES[randomInt(SIGNES.length)]).join(""), now());
  }
  throw new Error("code à scanner : aucune adresse libre");
}
export const adresseDuCode = (projectId: string, support: SupportDuCode) => `${appUrl()}/q/${codeDuProjet(projectId).code}-${LETTRES[support]}`;

export type Cible = { adresse: string; /** D'où elle vient : son site chez nous, l'adresse qu'il a confirmée, sa page de rendez-vous. */ sorte: "site" | "donnee" | "rendez-vous"; assistante: boolean };
const essai = <T,>(f: () => T, sinon: T): T => { try { return f(); } catch { return sinon; } };
/** Où mène le code en ce moment ; null : rien de lui n'est en ligne. */
export function cibleDuCode(projectId: string): Cible | null {
  const donnee = codeDuProjet(projectId).adresse;
  if (donnee) return { adresse: donnee, sorte: "donnee", assistante: false };
  const site = essai(() => adressePubliqueDuSite(projectId), null);
  if (site) return { adresse: site, sorte: "site", assistante: assistanteAllumee(projectId) };
  const rdv = lienRdv(projectId);
  return rdv ? { adresse: rdv, sorte: "rendez-vous", assistante: false } : null;
}

/** L'adresse de sa boutique reliée : proposée, jamais prise d'office (une boutique reliée peut être encore fermée au public). */
export const adresseProposee = (projectId: string): string | null => {
  const s = essai(() => listStores(projectId).find((x) => x.status === "active"), undefined)?.url
    ?? essai(() => one<{ external_id: string }>("SELECT c.external_id FROM connections c JOIN project_connections pc ON pc.connection_id=c.id WHERE pc.project_id=? AND c.provider='shopify' AND c.status='active' ORDER BY c.updated_at DESC LIMIT 1", projectId), undefined)?.external_id;
  return s ? essai(() => adressePropre(s), null) : null;
};

/** « ma-boutique.fr » ou « https://ma-boutique.fr/ » : la même adresse, sûre et complète. */
export function adressePropre(tapee: string): string {
  const refus = (fr: string, en: string) => new HttpError(400, L(fr, en), "adresse");
  let u: URL;
  try { u = new URL(/^[a-z][a-z\d+.-]*:/i.test(tapee.trim()) ? tapee.trim() : `https://${tapee.trim()}`); } catch { throw refus("Cette adresse n'est pas complète. Exemple : ma-boutique.fr", "This address isn't complete. Example: my-shop.com"); }
  if (u.protocol === "http:") u.protocol = "https:";
  if (u.protocol !== "https:" || u.username || u.password || !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(u.hostname) || /(^|\.)(localhost|local|internal)$/i.test(u.hostname)) throw refus("Il faut l'adresse de votre site ou de votre boutique, telle que vos clients la tapent.", "Enter the address of your site or store, as your customers type it.");
  if (essai(() => new URL(appUrl()).hostname === u.hostname, false)) throw refus("C'est l'adresse du Studio. Donnez celle de votre site.", "This is the Studio's address. Enter your site's address.");
  u.hash = "";
  return u.toString();
}
/** Son site est ailleurs : l'adresse qu'il confirme. Vide : le code revient à ce que le Studio met en ligne pour lui. */
export function donnerLAdresse(projectId: string, tapee: string): void {
  codeDuProjet(projectId);
  run("UPDATE codes_a_scanner SET adresse=? WHERE project_id=?", tapee.trim() ? adressePropre(tapee) : null, projectId);
}
/** Une adresse comme on la lit sur un papier : « souple.fr », sans rien de plus. */
export const adresseLue = (adresse: string): string => { const u = new URL(adresse); return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}`; };

/** Un code imprimé se garde des années : une adresse d'essai (ordinateur, port privé) n'en est pas une. */
export const adresseDurable = () => isPublicAppUrl() && !studioCodespaceUrl();

export type Passages = { total: number; mois: number; parSupport: { support: SupportDuCode; n: number }[]; depuis: string | null };
export function passagesDuCode(projectId: string, at = now()): Passages {
  const l = all<{ support: SupportDuCode; n: number }>("SELECT support, SUM(n) n FROM passages_du_code WHERE project_id=? GROUP BY support ORDER BY n DESC", projectId);
  const mois = one<{ n: number | null }>("SELECT SUM(n) n FROM passages_du_code WHERE project_id=? AND jour>=?", projectId, new Date(at - 30 * 86_400_000).toISOString().slice(0, 10))?.n ?? 0;
  return { total: l.reduce((s, x) => s + x.n, 0), mois, parSupport: l, depuis: one<{ j: string | null }>("SELECT MIN(jour) j FROM passages_du_code WHERE project_id=?", projectId)?.j ?? null };
}
export function compterPassage(projectId: string, support: SupportDuCode, at = now()): void {
  run("INSERT INTO passages_du_code(project_id,jour,support,n) VALUES(?,?,?,1) ON CONFLICT(project_id,jour,support) DO UPDATE SET n=n+1", projectId, new Date(at).toISOString().slice(0, 10), support);
}

export type EtatDuCode = { code: string; adresse: string; cible: Cible | null; /** « souple.fr » : ce qui s'écrit sur le papier. */ lue: string | null; pret: boolean; /** Ce qui empêche d'imprimer un vrai code. */ raison: "studio" | "rien-en-ligne" | null; proposee: string | null; passages: Passages };
export function etatDuCode(projectId: string): EtatDuCode {
  const l = codeDuProjet(projectId), cible = cibleDuCode(projectId), raison = !adresseDurable() ? "studio" : !cible ? "rien-en-ligne" : null;
  return { code: l.code, adresse: adresseDuCode(projectId, "seul"), cible, lue: cible && cible.sorte !== "rendez-vous" ? adresseLue(cible.adresse) : null, pret: !raison, raison, proposee: cible ? null : adresseProposee(projectId), passages: passagesDuCode(projectId) };
}

/** Le projet d'un code scanné, et le support d'où il vient ; null : ce code n'existe pas. */
export function projetDuCode(segment: string): { projectId: string; support: SupportDuCode } | null {
  const m = /^([2-9a-z]{6})(?:-([a-z]))?$/.exec(segment.toLowerCase()), l = m && one<{ project_id: string }>("SELECT project_id FROM codes_a_scanner WHERE code=?", m[1]);
  return l ? { projectId: l.project_id, support: (Object.keys(LETTRES) as SupportDuCode[]).find((k) => LETTRES[k] === m![2]) ?? "seul" } : null;
}
