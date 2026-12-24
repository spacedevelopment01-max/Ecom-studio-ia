/**
 * LES ACHETEURS DE SA BOUTIQUE, RANGÉS DANS SON CARNET (23 décembre 2026, engagement 11 : « chaque personne qui lui a écrit, acheté… »). Une fois
 * par jour, le Studio lit les commandes nouvelles ou changées de la boutique reliée à CE projet, avec la clé que le professionnel a donnée, sans
 * rien y écrire : l'acheteur devient un vrai client, avec ce qu'il a pris et quand il l'a reçu. Une commande annulée ou remboursée s'enlève ; une
 * personne effacée du carnet n'y revient pas. Acheter ne vaut jamais un accord écrit : les règles des offres restent celles de `carnet.ts`.
 * PrestaShop : ses commandes ne sont pas encore lues. Aucune IA.
 */
import { all, logError, now, one } from "../db";
import { L } from "../i18n-server";
import { boutiqueDuProjet } from "../integrations/boutique-du-projet";
import type { Commande, Lecture } from "../integrations/ventes";
import { projectPlan } from "../project-billing";
import { wooCredentials } from "../products/sync";
import type { Connection } from "../social/publish";
import { lectureDesAchats, noterLaLecture, noterUnAchat, retirerUnAchat } from "./carnet";

/** Remplaçables par les essais (aucun appel réel). */
export const acheteursDeps: { shopify?: (userId: string, projectId: string) => Connection | undefined; woo?: typeof wooCredentials; fetch?: typeof fetch; plan?: (projectId: string) => unknown } = {};
const JOUR = 86_400_000;
/** La première lecture remonte à treize mois : l'an dernier compte, pour les relances d'une année sur l'autre. */
const AU_DEPART = 400 * JOUR;

type Boutique = { source: "shopify" | "woocommerce"; lire: (depuis: number) => Promise<Lecture> };
async function laBoutique(p: { id: string; userId: string }): Promise<Boutique | null> {
  const { commandesShopify, commandesWoo } = await import("../integrations/ventes"), c = (acheteursDeps.shopify ?? boutiqueDuProjet)(p.userId, p.id);
  if (c && String(c.scopes ?? "").split(",").some((s) => /^(?:read|write)_orders$/.test(s.trim()))) return { source: "shopify", lire: (depuis) => commandesShopify(c, depuis) };
  const w = c ? null : (acheteursDeps.woo ?? wooCredentials)(p.id);
  return w ? { source: "woocommerce", lire: (depuis) => commandesWoo(w, depuis, acheteursDeps.fetch ?? fetch) } : null;
}
function ranger(projectId: string, source: Boutique["source"], c: Commande): boolean {
  if (c.etat === "annulee") { retirerUnAchat(projectId, source, c.ref); return false; }
  if (c.etat === "attente") return false;
  return !!noterUnAchat(projectId, { nom: c.qui.nom, email: c.qui.email, telephone: c.qui.telephone }, { source, ref: c.ref, le: c.le, fini_le: c.finie, montant: c.montant, devise: c.devise, produits: c.produits });
}

/** Lit ce qui a changé depuis la dernière fois. Rend le nombre de personnes rangées ; `null` : aucune boutique dont le Studio sait lire les commandes. */
export async function lireLesAcheteurs(p: { id: string; userId: string }, at = now()): Promise<{ lues: number; rangees: number; encore: boolean } | null> {
  const b = await laBoutique(p);
  if (!b) return null;
  const avant = lectureDesAchats(p.id).achats_jusqu_a, r = await b.lire(avant ?? at - AU_DEPART);
  let rangees = 0;
  for (const c of r.commandes) if (ranger(p.id, b.source, c)) rangees++;
  const jusquA = r.commandes.length ? Math.max(...r.commandes.map((c) => c.changee)) : null;
  // Tant qu'il en reste, la lecture n'est pas dite faite : elle reprend au passage suivant, à la dernière commande lue. Sans avancée possible, on s'arrête là.
  const encore = r.encore && jusquA !== null && jusquA > (avant ?? 0);
  noterLaLecture(p.id, encore ? null : at, jusquA, r.commandes.length && !rangees && !r.commandes.some((c) => c.qui.email || c.qui.telephone) ? "muette" : null);
  return { lues: r.commandes.length, rangees, encore };
}

let enCours = false;
/** Passé par la tâche de fond : chaque projet abonné qui a une boutique reliée, une fois par jour. Une boutique muette n'empêche pas les autres. */
export async function lireLesAcheteursDeTous(at = now()): Promise<number> {
  if (enCours) return 0;
  enCours = true;
  let n = 0;
  try {
    const table = (nom: string) => !!one("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", nom);
    const projets = all<{ id: string; user_id: string }>(`SELECT p.id, p.user_id FROM projects p WHERE p.archived=0 AND (EXISTS (SELECT 1 FROM project_connections pc JOIN connections c ON c.id=pc.connection_id WHERE pc.project_id=p.id AND c.provider='shopify' AND c.status='active')${table("platform_stores") ? " OR EXISTS (SELECT 1 FROM platform_stores s WHERE s.project_id=p.id AND s.platform='woocommerce' AND s.status='active')" : ""})`);
    for (const p of projets) {
      const lue = lectureDesAchats(p.id).achats_lus_le;
      if ((lue && at - lue < JOUR) || !(acheteursDeps.plan ?? projectPlan)(p.id)) continue;
      try { if (await lireLesAcheteurs({ id: p.id, userId: p.user_id }, at)) n++; }
      catch (e) { noterLaLecture(p.id, at, null, "panne"); logError("suivi:acheteurs", e, { projectId: p.id }); }
    }
  } finally { enCours = false; }
  return n;
}

/** Ce que l'écran des connexions en dit : la dernière lecture, et pourquoi elle n'a rien donné quand c'est le cas. */
export function etatDesAcheteurs(projectId: string): { lueLe: number | null; souci: string | null } {
  const e = lectureDesAchats(projectId);
  return { lueLe: e.achats_lus_le, souci: e.achats_souci === "panne" ? L("la boutique n'a pas répondu à la dernière lecture ; le Studio réessaie demain", "the store didn't answer last time; the Studio tries again tomorrow") : e.achats_souci === "muette" ? L("la boutique donne ses commandes sans le nom ni l'e-mail des acheteurs : personne ne peut être rangé", "the store gives its orders without the buyers' name or email: nobody can be added") : null };
}
