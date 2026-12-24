/**
 * LE CARNET DE CLIENTS, QUI SÉPARE « RELATION » ET « OFFRE » (22 novembre 2026, recherche 08, point 9 ; engagements 11
 * et 12). Chaque fiche porte son origine (demande, achat, réservation, devis signé, chantier, ajout à la main), l'accord
 * daté pour recevoir des offres (avec d'où il vient), et sa fin : trois ans après le dernier contact (CNIL).
 *  - « relation » (demande d'avis, rappel de rendez-vous, suivi d'un devis) : à toute personne du carnet qui n'a pas
 *    refusé, avec un moyen simple de refuser ; pour la demande d'avis, seulement aux VRAIS clients, une seule fois, et
 *    jamais avec une offre dedans (règle de Google : rien en échange ; et la CNIL : une offre, c'est de la prospection) ;
 *  - « offre » (fête de l'an dernier, promotion, nouveauté) : seulement à qui a dit oui par écrit, ou à un vrai client
 *    pour des produits semblables à ceux qu'il a achetés.
 * Ce que la CNIL range à part de la prospection (enquêtes de satisfaction, gestion des avis) est notre lecture de son
 * référentiel, pas une position écrite d'elle : à confirmer par le propriétaire.
 * Le carnet se corrige et s'efface à la demande ; il s'efface seul trois ans après le dernier contact.
 * Toujours là dans Gestion (le réglage `suivi.carnet` n'est lu nulle part).
 *
 * IL SE REMPLIT TOUT SEUL (23 décembre 2026) : qui écrit depuis le site, réserve, signe un devis, règle une facture ou commande
 * dans sa boutique y est rangé à ce moment-là, avec la bonne origine (`noter`, `promouvoir`, `noterUnAchat`). Écrire ou réserver
 * ne vaut jamais un accord pour recevoir des offres. Il garde aussi, une fois pour toutes, le lien où l'on laisse un avis.
 */
import { HttpError } from "../auth";
import { all, id, now, one, run } from "../db";
import { L } from "../i18n-server";
import { personneDeLaDemande } from "./demandes";
import { OFFRE } from "./fiche-google";
import { numeroInternational } from "./liens-envoi";

export type Origine = "demande" | "achat" | "reservation" | "devis-signe" | "chantier" | "ajout";
export const VRAIS_CLIENTS: Origine[] = ["achat", "reservation", "devis-signe", "chantier"];
export const TROIS_ANS = 3 * 365 * 86_400_000;

export type FicheCarnet = {
  id: string; project_id: string; nom: string; email: string | null; telephone: string | null; origine: Origine;
  accord_offre_at: number | null; accord_source: string | null; refus_at: number | null; dernier_contact_at: number;
  avis_demande_at: number | null; /** « A laissé un avis », noté par lui. */ avis_recu_at?: number | null; note: string | null; created_at: number;
  /** Les moyens acceptés pour des offres, séparés par des virgules ; vide : un accord d'avant, pour l'écrit seulement. */
  accord_moyens?: string | null;
};
export type Moyen = "courriel" | "sms" | "telephone";
/** Un accord pour être démarché par téléphone vaut un an au plus. */
export const UN_AN = 365 * 86_400_000;

function ensure() {
  run(`CREATE TABLE IF NOT EXISTS carnet_clients (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, nom TEXT NOT NULL, email TEXT, telephone TEXT,
    origine TEXT NOT NULL, accord_offre_at INTEGER, accord_source TEXT, refus_at INTEGER, dernier_contact_at INTEGER NOT NULL,
    avis_demande_at INTEGER, note TEXT, created_at INTEGER NOT NULL)`);
  const colonnes = new Set(all<{ name: string }>("PRAGMA table_info(carnet_clients)").map((c) => c.name));
  if (!colonnes.has("accord_moyens")) run("ALTER TABLE carnet_clients ADD COLUMN accord_moyens TEXT");
  if (!colonnes.has("avis_recu_at")) run("ALTER TABLE carnet_clients ADD COLUMN avis_recu_at INTEGER");
  run("CREATE INDEX IF NOT EXISTS carnet_clients_projet ON carnet_clients(project_id)");
  // Une ligne par projet : son lien d'avis, le rangement des personnes d'avant (une seule fois), et jusqu'où ses commandes ont été lues.
  run("CREATE TABLE IF NOT EXISTS carnet_etat (project_id TEXT PRIMARY KEY, lien_avis TEXT, repris_le INTEGER, achats_lus_le INTEGER, achats_jusqu_a INTEGER, achats_souci TEXT)");
  run("CREATE TABLE IF NOT EXISTS carnet_achats (project_id TEXT NOT NULL, fiche_id TEXT NOT NULL, source TEXT NOT NULL, ref TEXT NOT NULL, le INTEGER NOT NULL, fini_le INTEGER, montant INTEGER, devise TEXT, produits TEXT NOT NULL DEFAULT '[]', PRIMARY KEY (project_id, source, ref))");
  run("CREATE TABLE IF NOT EXISTS carnet_ecartees (project_id TEXT NOT NULL, fiche_id TEXT NOT NULL, quoi TEXT NOT NULL, le INTEGER NOT NULL, PRIMARY KEY (project_id, fiche_id, quoi))");
}
/** Du plus léger au plus sûr : écrire, réserver, signer, puis acheter ou voir son chantier fini. La plus sûre l'emporte. */
const RANG: Record<Origine, number> = { demande: 0, ajout: 0, reservation: 1, "devis-signe": 2, achat: 3, chantier: 3 };
const tel = (t?: string | null) => (t ? t.replace(/[^\d+]/g, "") || null : null);
/** « 06 12 34 56 78 » et « +33 6 12 34 56 78 » sont le même numéro. */
export const numeroNu = (t?: string | null): string | null => (t ? numeroInternational(t) ?? (t.replace(/\D/g, "") || null) : null);
/** La fiche de cette personne : par son e-mail d'abord, sinon par son téléphone. */
export function ficheDe(projectId: string, p: { email?: string | null; telephone?: string | null }): FicheCarnet | undefined {
  ensure();
  const email = p.email?.trim().toLowerCase(), n = numeroNu(p.telephone);
  return (email ? one<FicheCarnet>("SELECT * FROM carnet_clients WHERE project_id=? AND email=?", projectId, email) : undefined)
    ?? (n ? all<FicheCarnet>("SELECT * FROM carnet_clients WHERE project_id=? AND telephone IS NOT NULL", projectId).find((f) => numeroNu(f.telephone) === n) : undefined);
}

/** Ajoute une personne, ou met sa fiche à jour (même e-mail ou même téléphone) : l'origine la plus sûre l'emporte. */
export function noter(projectId: string, p: { nom: string; email?: string | null; telephone?: string | null; origine: Origine; at?: number; accordOffre?: { source: string } | null; note?: string }): FicheCarnet {
  ensure();
  const at = p.at ?? now(), email = p.email?.trim().toLowerCase() || null, t = tel(p.telephone);
  if (!email && !t) throw new Error(L("Il faut un e-mail ou un téléphone.", "An e-mail or phone is required."));
  const deja = ficheDe(projectId, { email, telephone: t });
  if (deja) {
    const origine = RANG[p.origine] > RANG[deja.origine] ? p.origine : deja.origine;
    // Un formulaire public ne renomme jamais une personne déjà connue : le nom ne se remplit que s'il manquait.
    const inconnu = ["sans nom", "no name", deja.email].includes(deja.nom) || (!!deja.telephone && numeroNu(deja.nom) === numeroNu(deja.telephone));
    run("UPDATE carnet_clients SET nom=?, email=COALESCE(email,?), telephone=COALESCE(telephone,?), origine=?, dernier_contact_at=MAX(dernier_contact_at,?), accord_offre_at=COALESCE(accord_offre_at,?), accord_source=COALESCE(accord_source,?), note=COALESCE(?,note) WHERE id=?",
      (inconnu && p.nom.trim()) || deja.nom, email, t, origine, at, p.accordOffre ? at : null, p.accordOffre?.source ?? null, p.note ?? null, deja.id);
    return one<FicheCarnet>("SELECT * FROM carnet_clients WHERE id=?", deja.id)!;
  }
  const fid = id();
  run("INSERT INTO carnet_clients(id,project_id,nom,email,telephone,origine,accord_offre_at,accord_source,dernier_contact_at,note,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
    fid, projectId, p.nom.trim() || L("sans nom", "no name"), email, t, p.origine, p.accordOffre ? at : null, p.accordOffre?.source ?? null, at, p.note ?? null, at);
  return one<FicheCarnet>("SELECT * FROM carnet_clients WHERE id=?", fid)!;
}

/** Ce qu'un document ou une commande apprend d'une fiche qui existe déjà. Une fiche effacée ne revient jamais par ce chemin. */
export function promouvoir(projectId: string, ficheId: string, origine: Origine, at = now()): boolean {
  ensure();
  const f = one<FicheCarnet>("SELECT * FROM carnet_clients WHERE id=? AND project_id=?", ficheId, projectId);
  if (!f) return false;
  run("UPDATE carnet_clients SET origine=?, dernier_contact_at=MAX(dernier_contact_at,?) WHERE id=?", RANG[origine] > RANG[f.origine] ? origine : f.origine, at, f.id);
  return true;
}

/** Un accord noté par erreur est retiré : la personne redevient ce qu'elle était, sauf si autre chose en a fait un client depuis. */
export function revenirALOrigine(projectId: string, ficheId: string, de: Origine, avant: Origine): void {
  ensure();
  run("UPDATE carnet_clients SET origine=? WHERE id=? AND project_id=? AND origine=?", avant, ficheId, projectId, de);
}

/** Une personne qui vient d'écrire depuis le site, rangée avec l'origine « demande ». Sans e-mail ni téléphone, il n'y a personne à ranger. */
export function rangerLaDemande(projectId: string, r: { fields: Record<string, string>; email?: string | null; at?: number }): FicheCarnet | null {
  const p = personneDeLaDemande(r.fields, r.email);
  return p.email || p.telephone ? noter(projectId, { nom: p.nom || p.email || p.telephone, email: p.email, telephone: p.telephone, origine: "demande", at: r.at }) : null;
}
/** Les demandes déjà là, rangées dans le carnet sans doublon (une fois par projet : `aReprendre`). */
export function rangerLesDemandes(projectId: string): number {
  let n = 0;
  try {
    for (const r of all<{ fields: string; email: string | null; created_at: number }>("SELECT fields, email, created_at FROM site_requests WHERE project_id=? ORDER BY created_at", projectId))
      if (rangerLaDemande(projectId, { fields: JSON.parse(r.fields) as Record<string, string>, email: r.email, at: r.created_at })) n++;
  } catch { /* aucune demande */ }
  return n;
}
/** Vrai une seule fois par projet : le moment de ranger les personnes d'avant. Ensuite, une fiche effacée ne revient pas. */
export function aReprendre(projectId: string): boolean {
  ensure();
  return run("INSERT INTO carnet_etat(project_id, repris_le) VALUES(?,?) ON CONFLICT(project_id) DO UPDATE SET repris_le=excluded.repris_le WHERE carnet_etat.repris_le IS NULL", projectId, now()).changes > 0;
}
/**
 * Une demande vient d'être effacée (droit à l'effacement, ou message sans intérêt) : la fiche née de cette seule demande s'efface avec
 * elle. Elle reste s'il l'a complétée, s'il a noté un accord, ou si la personne a écrit autre chose.
 */
export function oublierSiRienDAutre(projectId: string, p: { email?: string | null; telephone?: string | null }): boolean {
  const f = ficheDe(projectId, p);
  if (!f || f.origine !== "demande" || f.accord_offre_at || f.refus_at || f.avis_demande_at) return false;
  const encore = all<{ fields: string; email: string | null }>("SELECT fields, email FROM site_requests WHERE project_id=?", projectId).some((r) => {
    const q = personneDeLaDemande(JSON.parse(r.fields) as Record<string, string>, r.email);
    return (!!q.email && q.email === f.email) || (!!numeroNu(q.telephone) && numeroNu(q.telephone) === numeroNu(f.telephone));
  });
  const completee = !!one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='gestion_fiches'") && !!one("SELECT 1 FROM gestion_fiches WHERE project_id=? AND ((groupe='client' AND id=?) OR (groupe='document' AND json_extract(valeur,'$.clientId')=?))", projectId, f.id, f.id);
  if (encore || completee) return false;
  effacer(projectId, f.id);
  return true;
}

// ------------------------------------------------------------------------------------------------ ce qu'elle a acheté dans sa boutique
export type Achat = { source: string; ref: string; le: number; /** Livrée ou terminée le : une demande d'avis vient après. */ fini_le: number | null; montant: number | null; devise: string | null; produits: { nom: string; nombre: number }[] };
/** Une commande lue dans la boutique : l'acheteur devient un vrai client, avec ce qu'il a pris. Relue, elle se met à jour sans doublon. */
export function noterUnAchat(projectId: string, qui: { nom: string; email?: string | null; telephone?: string | null }, a: Achat): FicheCarnet | null {
  ensure();
  if (!qui.email?.trim() && !tel(qui.telephone)) return null;
  const deja = one<{ fiche_id: string }>("SELECT fiche_id FROM carnet_achats WHERE project_id=? AND source=? AND ref=?", projectId, a.source, a.ref);
  // Relue après l'effacement de la personne : elle ne revient pas dans le carnet.
  if (deja && !one("SELECT 1 FROM carnet_clients WHERE id=?", deja.fiche_id)) return null;
  const f = noter(projectId, { ...qui, origine: "achat", at: a.le });
  run("INSERT INTO carnet_achats(project_id,fiche_id,source,ref,le,fini_le,montant,devise,produits) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(project_id,source,ref) DO UPDATE SET fini_le=excluded.fini_le, montant=excluded.montant, devise=excluded.devise, produits=excluded.produits",
    projectId, f.id, a.source, a.ref, a.le, a.fini_le, a.montant, a.devise, JSON.stringify(a.produits));
  return f;
}
/** Une commande annulée ou remboursée n'est plus un achat. */
export function retirerUnAchat(projectId: string, source: string, ref: string) { ensure(); run("DELETE FROM carnet_achats WHERE project_id=? AND source=? AND ref=?", projectId, source, ref); }
export function achatsDe(projectId: string, ficheId?: string): (Achat & { fiche_id: string })[] {
  ensure();
  return all<Omit<Achat, "produits"> & { fiche_id: string; produits: string }>(`SELECT * FROM carnet_achats WHERE project_id=?${ficheId ? " AND fiche_id=?" : ""} ORDER BY le DESC`, projectId, ...(ficheId ? [ficheId] : []))
    .map((r) => ({ ...r, produits: JSON.parse(r.produits) as Achat["produits"] }));
}
/** Jusqu'où les commandes de sa boutique ont été lues, quand, et ce qui n'a pas marché (`suivi/acheteurs.ts`). */
export const lectureDesAchats = (projectId: string) => (ensure(), one<{ achats_lus_le: number | null; achats_jusqu_a: number | null; achats_souci: string | null }>("SELECT achats_lus_le, achats_jusqu_a, achats_souci FROM carnet_etat WHERE project_id=?", projectId) ?? { achats_lus_le: null, achats_jusqu_a: null, achats_souci: null });
/** `le` vide : il en reste à lire, la lecture reprend au passage suivant. */
export function noterLaLecture(projectId: string, le: number | null, jusquA: number | null, souci: "panne" | "muette" | null = null) {
  ensure();
  run("INSERT INTO carnet_etat(project_id,achats_lus_le,achats_jusqu_a,achats_souci) VALUES(?,?,?,?) ON CONFLICT(project_id) DO UPDATE SET achats_lus_le=excluded.achats_lus_le, achats_jusqu_a=COALESCE(excluded.achats_jusqu_a,achats_jusqu_a), achats_souci=excluded.achats_souci", projectId, le, jusquA, souci);
}

export type Sorte = "relation" | "offre";
/** Peut-on lui écrire ? Avec la raison, dite en clair au client. */
export function peutRecevoir(f: FicheCarnet, sorte: Sorte, o: { semblable?: boolean; at?: number; moyen?: Moyen; /** Faux : son seul rendez-vous est à venir, ou annulé. Il n'a encore rien pris. */ venu?: boolean } = {}): { oui: boolean; raison: string } {
  const at = o.at ?? now();
  if (f.refus_at) return { oui: false, raison: L("cette personne a demandé à ne plus être contactée", "this person asked not to be contacted") };
  if (at - f.dernier_contact_at > TROIS_ANS) return { oui: false, raison: L("dernier contact il y a plus de trois ans", "last contact over three years ago") };
  if (sorte === "relation") return { oui: true, raison: L("message de suivi, sans offre", "follow-up message, no offer") };
  if (o.moyen === "telephone") {
    // Appeler pour vendre demande un accord écrit qui nomme le téléphone, de moins d'un an.
    if (!f.accord_offre_at || !(f.accord_moyens ?? "").split(",").includes("telephone")) return { oui: false, raison: L("pas d'accord écrit pour être appelé", "no written consent for calls") };
    if (at - f.accord_offre_at > UN_AN) return { oui: false, raison: L("l'accord pour l'appeler a plus d'un an", "consent for calls is over a year old") };
  } else if (o.moyen && f.accord_offre_at && f.accord_moyens && !f.accord_moyens.split(",").includes(o.moyen)) return { oui: false, raison: L("l'accord ne porte pas sur ce moyen de contact", "consent does not cover this channel") };
  if (f.accord_offre_at) return { oui: true, raison: L(`accord donné le ${new Date(f.accord_offre_at).toISOString().slice(0, 10)} (${f.accord_source ?? "écrit"})`, `consent given on ${new Date(f.accord_offre_at).toISOString().slice(0, 10)}`) };
  if (VRAIS_CLIENTS.includes(f.origine) && o.semblable && !(f.origine === "reservation" && o.venu === false)) return { oui: true, raison: L("vrai client, pour des produits semblables à ceux qu'il a déjà pris", "real customer, for similar products") };
  return { oui: false, raison: L("pas d'accord écrit pour recevoir des offres", "no written consent for offers") };
}

/** La demande d'avis : vrais clients seulement, une seule fois, jamais d'offre dedans. Rend le message, ou la raison du refus. */
export function demandeAvis(f: FicheCarnet, a: { lienAvis: string; prenomPro: string; message?: string; at?: number; /** Faux : son rendez-vous n'est pas encore passé. */ venu?: boolean }): { ok: true; message: string } | { ok: false; raison: string } {
  const at = a.at ?? now();
  if (!VRAIS_CLIENTS.includes(f.origine)) return { ok: false, raison: L("ce n'est pas encore un client (seulement une demande)", "not a customer yet") };
  if (f.origine === "reservation" && a.venu === false) return { ok: false, raison: L("son rendez-vous n'est pas encore passé : un avis se demande après", "their appointment hasn't taken place yet: ask afterwards") };
  if (f.avis_recu_at) return { ok: false, raison: L("cette personne a déjà laissé un avis", "this person already left a review") };
  if (f.avis_demande_at) return { ok: false, raison: L("un avis lui a déjà été demandé : jamais deux fois", "already asked once") };
  const r = peutRecevoir(f, "relation", { at });
  if (!r.oui) return { ok: false, raison: r.raison };
  if (!adresseDAvis(a.lienAvis)) return { ok: false, raison: a.lienAvis ? L("ce n'est pas l'adresse où l'on laisse un avis sur la fiche Google", "this isn't the address where people leave a Google review") : L("le lien de la fiche Google où l'on laisse un avis manque", "the Google review link is missing") };
  // Le mot part chez son client à lui : il le vouvoie, comme dans ses autres messages.
  const message = (a.message ?? L(`Bonjour ${f.nom}, merci encore de votre confiance. Si vous avez deux minutes, votre avis sur Google aiderait beaucoup : ${a.lienAvis} — ${a.prenomPro}`, `Hello ${f.nom}, thanks again for your trust. If you have two minutes, your Google review would help a lot: ${a.lienAvis} — ${a.prenomPro}`)).trim();
  if (OFFRE.test(message)) return { ok: false, raison: L("une demande d'avis ne contient jamais d'offre ni de cadeau", "a review request never contains an offer") };
  return { ok: true, message };
}
export function marquerAvisDemande(ficheId: string, at = now()) { ensure(); run("UPDATE carnet_clients SET avis_demande_at=? WHERE id=? AND avis_demande_at IS NULL", at, ficheId); }
/** « Pas encore envoyé » : la demande notée par erreur s'annule, elle pourra être faite. */
export function annulerAvisDemande(projectId: string, ficheId: string) { ensure(); return run("UPDATE carnet_clients SET avis_demande_at=NULL WHERE id=? AND project_id=?", ficheId, projectId).changes > 0; }
/** « A laissé un avis » : noté par lui, et repris s'il s'est trompé de personne. */
export function marquerAvisRecu(projectId: string, ficheId: string, recu: boolean, at = now()): boolean {
  ensure();
  return run("UPDATE carnet_clients SET avis_recu_at=? WHERE id=? AND project_id=?", recu ? at : null, ficheId, projectId).changes > 0;
}

// ------------------------------------------------------------------------------------------------ le lien où l'on laisse un avis
/**
 * L'adresse où l'on écrit un avis sur une fiche Google, remise droite ; `null` : ce n'en est pas une. Trois formes, celles que Google donne
 * lui-même : le lien court de « Partager » (g.page/r/…/review), sa forme longue (writereview?placeid=…), et la page qu'ils ouvrent (…!12e1).
 */
export function adresseDAvis(saisie: string | null | undefined): string | null {
  const brut = (saisie ?? "").trim();
  if (!brut || /\s/.test(brut) || brut.length > 600) return null;
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(brut) ? brut : `https://${brut}`); } catch { return null; }
  const hote = u.hostname.toLowerCase().replace(/^www\./, ""), chemin = u.pathname.replace(/\/+$/, "");
  const court = /^\/(r\/[\w-]{3,}|[\w.-]{3,})(?:\/review)?$/.exec(chemin);
  if (hote === "g.page" && court) return `https://g.page/${court[1]}/review`;
  const lieu = u.searchParams.get("placeid") ?? "";
  if (hote === "search.google.com" && chemin === "/local/writereview" && /^[\w-]{10,}$/.test(lieu)) return `https://search.google.com/local/writereview?placeid=${lieu}`;
  if (/^google\.[a-z.]{2,7}$/.test(hote) && /^\/maps\/place\/.*!12e1\b/.test(u.pathname)) return `https://www.${hote}${u.pathname}`;
  return null;
}
/** Pourquoi ce lien ne va pas, et comment avoir le bon. */
export function defautDuLienDAvis(saisie: string): string | null {
  if (adresseDAvis(saisie)) return null;
  const fiche = /(?:maps\.app\.goo\.gl|goo\.gl\/maps|google\.[a-z.]+\/(?:maps|search))/i.test(saisie);
  return fiche
    ? L("Ce lien ouvre votre fiche, pas la page où l'on écrit un avis. Dans Google, sur votre fiche : « Voir les avis », puis « Partager », puis « Copier ».", "This link opens your profile, not the page where people write a review. On Google, in your profile: “Read reviews”, then “Share”, then “Copy”.")
    : L("Ce n'est pas un lien d'avis Google. Le bon commence par https://g.page/r/ et finit par /review : sur votre fiche, « Voir les avis », « Partager », « Copier ».", "This isn't a Google review link. The right one starts with https://g.page/r/ and ends with /review: in your profile, “Read reviews”, “Share”, “Copy”.");
}
/** Le lien d'avis de ce projet, donné une seule fois. Le seul endroit où il se garde : messages, carnet, SINA et supports le lisent ici. */
export const lienDAvis = (projectId: string): string | null => (ensure(), one<{ lien_avis: string | null }>("SELECT lien_avis FROM carnet_etat WHERE project_id=?", projectId)?.lien_avis ?? null);
/** L'enregistre s'il est bon ; vide, il se retire. Rend le lien gardé. */
export function garderLeLienDAvis(projectId: string, saisie: string): string | null {
  ensure();
  const lien = saisie.trim() ? adresseDAvis(saisie) : null;
  if (saisie.trim() && !lien) throw new HttpError(400, defautDuLienDAvis(saisie)!);
  run("INSERT INTO carnet_etat(project_id,lien_avis) VALUES(?,?) ON CONFLICT(project_id) DO UPDATE SET lien_avis=excluded.lien_avis", projectId, lien);
  return lien;
}

// ------------------------------------------------------------------------------------------------ « pas cette fois »
export type AEcarter = "avis" | "relance";
/** Il ne veut pas écrire à cette personne pour cette raison : la proposition ne revient pas (une relance d'une année, pas avant l'an prochain). */
export function ecarter(projectId: string, ficheId: string, quoi: AEcarter, at = now()) { ensure(); run("INSERT INTO carnet_ecartees(project_id,fiche_id,quoi,le) VALUES(?,?,?,?) ON CONFLICT(project_id,fiche_id,quoi) DO UPDATE SET le=excluded.le", projectId, ficheId, quoi, at); }
/** Un geste de trop : la proposition revient. */
export function nePlusEcarter(projectId: string, ficheId: string, quoi: AEcarter) { ensure(); run("DELETE FROM carnet_ecartees WHERE project_id=? AND fiche_id=? AND quoi=?", projectId, ficheId, quoi); }
export const ecartees = (projectId: string, quoi: AEcarter): Map<string, number> => (ensure(), new Map(all<{ fiche_id: string; le: number }>("SELECT fiche_id, le FROM carnet_ecartees WHERE project_id=? AND quoi=?", projectId, quoi).map((x) => [x.fiche_id, x.le])));

/** Corriger une fiche, noter un refus, l'effacer (à la demande de la personne). */
export function corriger(projectId: string, ficheId: string, c: { nom?: string; email?: string | null; telephone?: string | null }) {
  ensure();
  run("UPDATE carnet_clients SET nom=COALESCE(?,nom), email=?, telephone=? WHERE id=? AND project_id=?", c.nom?.trim() || null, c.email === undefined ? one<{ email: string | null }>("SELECT email FROM carnet_clients WHERE id=?", ficheId)?.email ?? null : c.email?.trim().toLowerCase() || null, c.telephone === undefined ? one<{ telephone: string | null }>("SELECT telephone FROM carnet_clients WHERE id=?", ficheId)?.telephone ?? null : tel(c.telephone), ficheId, projectId);
}
export function refuse(projectId: string, ficheId: string, at = now()) { ensure(); return run("UPDATE carnet_clients SET refus_at=?, accord_offre_at=NULL WHERE id=? AND project_id=?", at, ficheId, projectId).changes > 0; }
/** Le refus était une erreur, ou la personne a changé d'avis : on peut lui répondre de nouveau. Ses offres demandent toujours un accord écrit. */
export function leverLeRefus(projectId: string, ficheId: string) { ensure(); return run("UPDATE carnet_clients SET refus_at=NULL WHERE id=? AND project_id=?", ficheId, projectId).changes > 0; }
/** L'accord écrit pour des offres, moyen par moyen, ou son retrait. */
export function noterAccord(projectId: string, ficheId: string, a: { le: number; source: string; moyens: Moyen[] } | null) {
  ensure();
  run("UPDATE carnet_clients SET accord_offre_at=?, accord_source=?, accord_moyens=? WHERE id=? AND project_id=? AND (refus_at IS NULL OR ? IS NULL)", a?.le ?? null, a?.source ?? null, a?.moyens.join(",") ?? null, ficheId, projectId, a?.le ?? null);
}
/**
 * La personne coche ou décoche elle-même « recevoir les nouvelles », en réservant ou dans son espace : son accord par e-mail suit. Il était gardé avec le
 * rendez-vous et le professionnel ne le voyait nulle part (24 décembre 2026). Ce qu'il a noté pour ses autres moyens ne bouge pas.
 */
export function accordParLaPersonne(projectId: string, p: { email?: string | null; telephone?: string | null }, oui: boolean, source: string, at = now()) {
  const f = ficheDe(projectId, p), moyens = (f?.accord_offre_at ? (f.accord_moyens?.split(",") ?? ["courriel"]) : []) as Moyen[];
  if (!f || f.refus_at || moyens.includes("courriel") === oui) return;
  const reste = oui ? [...moyens, "courriel" as const] : moyens.filter((m) => m !== "courriel");
  noterAccord(projectId, f.id, reste.length ? { le: oui ? at : f.accord_offre_at!, source: oui ? source : f.accord_source ?? source, moyens: reste } : null);
}
export function effacer(projectId: string, ficheId: string) {
  ensure();
  run("DELETE FROM carnet_clients WHERE id=? AND project_id=?", ficheId, projectId);
  // Ses commandes gardent leur numéro (jamais relues) sans plus rien dire de la personne ; les messages préparés pour elle partent avec elle.
  run("UPDATE carnet_achats SET montant=NULL, produits='[]' WHERE fiche_id=? AND project_id=?", ficheId, projectId);
  run("DELETE FROM carnet_ecartees WHERE fiche_id=? AND project_id=?", ficheId, projectId);
  if (one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='messages_prets'")) run("DELETE FROM messages_prets WHERE project_id=? AND cible_id=? AND pour IN ('client','avis','relance')", projectId, ficheId);
}
export function purgerCarnet(at = now()) {
  ensure();
  for (const f of all<{ id: string; project_id: string }>("SELECT id, project_id FROM carnet_clients WHERE dernier_contact_at < ?", at - TROIS_ANS)) effacer(f.project_id, f.id);
}
export const carnet = (projectId: string) => (ensure(), all<FicheCarnet>("SELECT * FROM carnet_clients WHERE project_id=? ORDER BY dernier_contact_at DESC", projectId));
