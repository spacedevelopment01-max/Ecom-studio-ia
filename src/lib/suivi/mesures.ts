/**
 * LES VRAIS CHIFFRES DU CLIENT, LUS PAR LE CODE (22 novembre 2026, recherche 08, points 2 et 10). Une seule façon de
 * les lire, pour « ta journée est prête » et pour « le point du mois » :
 *  - les pages vues de son site hébergé par le Studio (compteur sans traceur, `sites/visites.ts`) ;
 *  - les demandes reçues par son site (`site_requests`) ;
 *  - ses commandes Shopify (application créée par lui, droit `read_orders`) ou WooCommerce (clé remise par le bouton
 *    d'autorisation), et les visites de sa boutique Shopify (droit `read_reports`).
 * Chaque chiffre porte sa source. Un chiffre que le Studio ne peut pas lire vaut `null` avec sa raison (« non
 * disponible : … ») : jamais estimé, jamais inventé. Une boutique qui ne répond pas le dit aussi.
 */
import { one } from "../db";
import { L } from "../i18n-server";
import type { Connection } from "../social/publish";
import { shopifyConnection } from "../integrations/shopify";
import { wooCredentials } from "../products/sync";
import { chiffres as chiffresDeGestion } from "../gestion/store";

export type Mesure = { cle: string; libelle: string; valeur: number | null; raison?: string; source?: string; /** La valeur telle qu'elle se lit (« 1 890 € ») quand le nombre seul ne suffit pas. */ texte?: string; /** Sa boutique reliée n'a pas répondu : le chiffre existe, il se relira plus tard. */ muette?: boolean };

/** Remplaçables par les essais (aucun appel réel). */
export const mesuresDeps: {
  shopify?: (userId: string, projectId: string) => Connection | undefined;
  woo?: (projectId: string) => { url: string; key: string; secret: string } | null;
  fetch?: typeof fetch;
} = {};

const nd = (pourquoi: string) => L(`non disponible : ${pourquoi}`, `not available: ${pourquoi}`);

/** Le site du client est-il hébergé par le Studio ? (sinon, le compteur ne voit rien) */
function siteHeberge(projectId: string): boolean {
  try { return !!one("SELECT 1 FROM site_publications WHERE project_id=? LIMIT 1", projectId); } catch { return false; }
}

/** Les demandes reçues par le site entre deux instants (millisecondes). */
export function demandesRecues(projectId: string, a: number, b: number): number | null {
  try { return one<{ n: number }>("SELECT COUNT(*) n FROM site_requests WHERE project_id=? AND created_at>=? AND created_at<?", projectId, a, b)?.n ?? 0; }
  catch { return null; }
}

/** Sa boutique reliée : son application Shopify d'abord, sinon la clé WooCommerce. Rien n'est appelé ici. */
function boutiqueDe(p: { id: string; userId: string }) {
  const conn = (mesuresDeps.shopify ?? shopifyConnection)(p.userId, p.id);
  const scopes = new Set(String(conn?.scopes ?? "").split(",").map((s) => s.trim()));
  return { conn, scopes, lit: !!conn && (scopes.has("read_orders") || scopes.has("write_orders")), woo: conn ? null : (mesuresDeps.woo ?? wooCredentials)(p.id) };
}
/** Ses commandes peuvent-elles se lire ? Rend ce qui l'empêche, ou null ; la boutique n'est pas appelée. */
export function commandesIllisibles(p: { id: string; userId: string }): string | null {
  const { conn, lit, woo } = boutiqueDe(p);
  return lit || woo ? null : conn ? L("le droit de lire les commandes (« read_orders ») manque dans l'application de ta boutique", "the read_orders permission is missing") : L("aucune boutique reliée", "no store linked");
}

/**
 * La boutique reliée dont les commandes se lisent ; null : aucune, ou il lui manque le droit. Shopify ne laisse relire que les
 * soixante derniers jours, sauf droit « read_all_orders » : au-delà, un zéro ne veut pas dire « aucune commande ».
 */
export function boutiqueLisible(p: { id: string; userId: string }): { nom: "Shopify" | "WooCommerce"; soixanteJours: boolean } | null {
  const { scopes, lit, woo } = boutiqueDe(p);
  return lit ? { nom: "Shopify", soixanteJours: !scopes.has("read_all_orders") } : woo ? { nom: "WooCommerce", soixanteJours: false } : null;
}
/** Les mêmes commandes, en nombres seulement ; null : sa boutique n'a pas répondu. */
export async function ventesLues(p: { id: string; userId: string }, du: string, au: string): Promise<{ commandes: number; total: number | null; devise: string | null; source: string } | null> {
  const { conn, lit, woo } = boutiqueDe(p);
  try {
    const { ventesShopify, ventesWoo } = await import("../integrations/ventes");
    return lit ? await ventesShopify(conn!, du, au) : await ventesWoo(woo!, du, au, mesuresDeps.fetch ?? fetch);
  } catch { return null; }
}

/** Les commandes et leur montant, du et au en AAAA-MM-JJ (compris). Une boutique muette le dit : jamais un zéro à sa place. */
export async function ventesDuProjet(p: { id: string; userId: string }, du: string, au: string): Promise<[Mesure, Mesure]> {
  const libVentes = L("commandes", "orders"), libCA = L("montant des commandes", "order total");
  const rien = (r: string): [Mesure, Mesure] => [{ cle: "commandes", libelle: libVentes, valeur: null, raison: nd(r) }, { cle: "montant", libelle: libCA, valeur: null, raison: nd(r) }];
  const empeche = commandesIllisibles(p);
  if (empeche) return rien(empeche);
  const v = await ventesLues(p, du, au);
  if (!v) return rien(boutiqueLisible(p)?.nom === "Shopify" ? L("ta boutique Shopify n'a pas répondu", "your Shopify store didn't answer") : L("ta boutique WooCommerce n'a pas répondu", "your WooCommerce store didn't answer"));
  return [{ cle: "commandes", libelle: libVentes, valeur: v.commandes, source: v.source }, { cle: "montant", libelle: v.devise ? `${libCA} (${v.devise})` : libCA, valeur: v.total, source: v.source }];
}

/** Ses devis et ses factures émis (onglet Gestion) ; null : il n'en a encore émis aucun, il n'y a rien à compter. */
function documentsEmis(projectId: string) {
  const docs = (() => { try { return chiffresDeGestion(projectId).documents.map((d) => d.valeur).filter((d) => d.numero); } catch { return []; } })();
  return docs.length ? docs : null;
}
/** L'argent encaissé entre deux jours compris, en centimes : les règlements notés sur ses factures, remboursements déduits. */
export function encaisseEntre(projectId: string, du: string, au: string): number | null {
  return documentsEmis(projectId)?.reduce((s, d) => s + d.paiements.reduce((x, r) => x + (!r.annule && r.date >= du && r.date <= au ? r.montant : 0), 0), 0) ?? null;
}
/** Les devis acceptés entre deux jours compris (le jour où son client a dit oui). */
export function devisAcceptesEntre(projectId: string, du: string, au: string): number | null {
  return documentsEmis(projectId)?.filter((d) => { const le = d.decideLe ?? d.date; return d.type === "devis" && (d.decision === "accepte" || !!d.suite) && le >= du && le <= au; }).length ?? null;
}
/** Le premier jour où un document a été émis : avant, l'argent encaissé ne se comptait pas. */
export const premierDocument = (projectId: string): string | null => documentsEmis(projectId)?.map((d) => d.date).sort()[0] ?? null;

/**
 * Les mesures d'une période : du et au en AAAA-MM-JJ (compris), a et b les mêmes bornes en millisecondes (fuseau du
 * client). Rend toujours les quatre mêmes lignes, dans le même ordre.
 */
export async function mesuresDuProjet(p: { id: string; userId: string }, du: string, au: string, a: number, b: number): Promise<Mesure[]> {
  const out: Mesure[] = [];
  // Les demandes : seulement si un site du Studio a été publié (sinon aucune ne peut arriver).
  const heberge = siteHeberge(p.id);
  const dem = heberge ? demandesRecues(p.id, a, b) : null;
  out.push(dem == null
    ? { cle: "demandes", libelle: L("demandes reçues par ton site", "requests received by your site"), valeur: null, raison: nd(L("ton site n'est pas encore publié par le Studio", "your site isn't published by the Studio yet")) }
    : { cle: "demandes", libelle: L("demandes reçues par ton site", "requests received by your site"), valeur: dem, source: L("formulaires de ton site", "your site's forms") });

  // Les ventes : Shopify d'abord (son application), sinon WooCommerce.
  out.push(...(await ventesDuProjet(p, du, au)));
  out.push(await visitesDuProjet(p, du, au));
  return out;
}

/** Les visites entre deux jours compris : le compteur du Studio pour un site hébergé ; sinon celles de la boutique Shopify. */
export async function visitesDuProjet(p: { id: string; userId: string }, du: string, au: string): Promise<Mesure> {
  const { conn, scopes } = boutiqueDe(p), libVis = L("visites du site (pages vues)", "site visits (page views)");
  if (siteHeberge(p.id)) {
    const { visitesDe } = await import("../sites/visites");
    return { cle: "visites", libelle: libVis, valeur: visitesDe(p.id, du, au).vues, source: L("compteur du Studio, sans suivre personne", "Studio counter, tracking no one") };
  }
  if (!conn || !scopes.has("read_reports")) return { cle: "visites", libelle: libVis, valeur: null, raison: nd(L("ton site n'est pas hébergé par le Studio et aucune boutique ne donne ses visites", "your site isn't hosted by the Studio and no store gives its visits")) };
  try {
    const { visitesShopify } = await import("../integrations/ventes");
    const v = await visitesShopify(conn, du, au);
    return v.visites == null ? { cle: "visites", libelle: L("visites de ta boutique", "store visits"), valeur: null, raison: nd(L("Shopify n'a pas donné ce chiffre", "Shopify didn't give this figure")) } : { cle: "visites", libelle: L("visites de ta boutique", "store visits"), valeur: v.visites, source: v.source };
  } catch { return { cle: "visites", libelle: libVis, valeur: null, muette: true, raison: nd(L("ta boutique Shopify n'a pas répondu", "your Shopify store didn't answer")) }; }
}
