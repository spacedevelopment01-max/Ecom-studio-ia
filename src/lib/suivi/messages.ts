/**
 * LES MESSAGES PRÊTS À ENVOYER (22 décembre 2026). SINA écrit une réponse, une relance, un mot à un client ; le professionnel
 * la relit, la retouche et l'envoie d'un geste depuis SA boîte, son téléphone ou WhatsApp. Le Studio n'envoie rien lui-même.
 * « C'est envoyé » le note : la demande du site passe en traitée, un avis n'est jamais demandé deux fois, et SINA se souvient
 * de ce qui a été dit, à qui et quand. Aucune IA ici.
 */
import { all, id, now, one, run } from "../db";
import { HttpError } from "../auth";
import { L } from "../i18n-server";
import { markRequestHandled, siteRequests } from "../sites/requests";
import { carnet, demandeAvis, marquerAvisDemande, peutRecevoir } from "./carnet";
import { OFFRE } from "./fiche-google";
import { emailValide } from "./liens-envoi";
import { action, jour } from "../gestion/modele";
import { chiffres, modifier, retirerLaRelance } from "../gestion/store";

export const CIBLES = ["demande", "client", "avis", "facture", "autre"] as const;
export type Cible = (typeof CIBLES)[number];
export const CANAUX = ["email", "sms", "whatsapp", "copie"] as const;
export type Canal = (typeof CANAUX)[number];
export type MessagePret = {
  id: string; pour: Cible; cibleId: string | null; nom: string; email: string | null; telephone: string | null;
  objet: string; texte: string; creeLe: number; envoyeLe: number | null; canal: Canal | null;
  /** Par quoi il peut partir : une offre suit l'accord de la personne (un oui pour l'e-mail ne vaut pas pour le téléphone). */
  moyens: Exclude<Canal, "copie">[];
};
type Row = { id: string; pour: Cible; cible_id: string | null; nom: string; email: string | null; telephone: string | null; objet: string; texte: string; cree_le: number; envoye_le: number | null; canal: Canal | null };

function ensure() {
  run(`CREATE TABLE IF NOT EXISTS messages_prets(id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, pour TEXT NOT NULL, cible_id TEXT,
    nom TEXT NOT NULL, email TEXT, telephone TEXT, objet TEXT NOT NULL, texte TEXT NOT NULL, cree_le INTEGER NOT NULL, envoye_le INTEGER, canal TEXT)`);
  run("CREATE INDEX IF NOT EXISTS messages_prets_projet ON messages_prets(project_id, cree_le)");
}
const PAR = { email: "courriel", sms: "sms", whatsapp: "sms" } as const;
/** Une offre ne part que par les moyens que la personne a acceptés ; un message sans offre, par tous. */
function moyensPermis(projectId: string, pour: Cible, cibleId: string | null, texte: string): MessagePret["moyens"] {
  const tous = Object.keys(PAR) as MessagePret["moyens"], c = pour === "client" && OFFRE.test(texte) ? carnet(projectId).find((x) => x.id === cibleId) : undefined;
  return c ? tous.filter((k) => peutRecevoir(c, "offre", { semblable: true, moyen: PAR[k] }).oui) : tous;
}
const lire = (projectId: string) => (r: Row): MessagePret => ({ moyens: moyensPermis(projectId, r.pour, r.cible_id, r.texte), id: r.id, pour: r.pour, cibleId: r.cible_id, nom: r.nom, email: r.email, telephone: r.telephone, objet: r.objet, texte: r.texte, creeLe: r.cree_le, envoyeLe: r.envoye_le, canal: r.canal });

/** Comme une demande de site : douze mois, puis effacés avec les coordonnées qu'ils portent. */
const GARDE_MS = 365 * 86_400_000;
export function messagesPrets(projectId: string, o: { limite?: number } = {}): MessagePret[] {
  ensure();
  return all<Row>("SELECT * FROM messages_prets WHERE project_id=? AND cree_le>=? ORDER BY cree_le DESC, rowid DESC LIMIT ?", projectId, now() - GARDE_MS, o.limite ?? 50).map(lire(projectId));
}
export function messagePret(projectId: string, messageId: string): MessagePret | null {
  ensure();
  const r = one<Row>("SELECT * FROM messages_prets WHERE project_id=? AND id=?", projectId, messageId);
  return r ? lire(projectId)(r) : null;
}

/** Un trou dans un texte prêt à partir : « [date] », « XXX », « À compléter ». Il ne se montre pas : il se remplit ou se demande. */
export const TROU = /\[[^\]\n]{1,60}\]|\{\{?[^}\n]{1,60}\}?\}|\bX{2,}\b|_{3,}|à compléter|to be completed/i;

/** Le devis ou la facture dont parle le message (son identifiant ou son numéro). */
const leDocument = (projectId: string, x: string | null) => (x ? chiffres(projectId).documents.find((d) => d.id === x || d.valeur.numero === x) : undefined);
/** Le geste, tel que Gestion le note : un message écrit, ou un téléphone. */
const moyenDe = (canal: Canal | null): "courriel" | "telephone" => (canal === "sms" || canal === "whatsapp" ? "telephone" : "courriel");

export type Destinataire = { nom: string; email: string | null; telephone: string | null };
/** À qui l'on écrit, lu dans le Studio ; une adresse n'est jamais devinée. */
export function destinataire(projectId: string, pour: Cible, cibleId: string | null, donne: Partial<Destinataire>): Destinataire {
  const propre = (v?: string | null) => v?.trim() || null;
  const libre = { nom: propre(donne.nom) ?? "", email: propre(donne.email), telephone: propre(donne.telephone) };
  if (pour === "demande") {
    const r = siteRequests(projectId).find((x) => x.id === cibleId);
    if (!r) throw new HttpError(404, L("Cette demande n'existe plus.", "This request no longer exists."));
    const f = r.fields;
    return { nom: [f.prenom ?? f.first_name, f.nom ?? f.last_name ?? f.name].filter(Boolean).join(" ").trim(), email: r.email, telephone: propre(f.phone ?? f.telephone ?? f.tel ?? f.portable ?? f.mobile) };
  }
  const doc = pour === "facture" ? leDocument(projectId, cibleId) : undefined;
  if (doc) return { nom: doc.valeur.client.nom, email: propre(doc.valeur.client.email), telephone: propre(doc.valeur.client.telephone) };
  if (pour === "client" || pour === "avis" || (pour === "facture" && cibleId)) {
    const c = carnet(projectId).find((x) => x.id === cibleId);
    if (c) return { nom: c.nom, email: c.email, telephone: c.telephone };
    if (pour !== "facture") throw new HttpError(404, L("Cette personne n'est pas dans ton carnet.", "This person isn't in your contacts."));
  }
  return libre;
}

/** Ce qui empêche un message d'être montré comme prêt. Vide : il l'est. */
export function defautsDuMessage(projectId: string, m: { pour: Cible; cibleId: string | null; texte: string }): string[] {
  const d: string[] = [];
  const trou = TROU.exec(m.texte);
  if (trou) d.push(`le texte a un trou (« ${trou[0]} ») : remplis-le avec ce que tu sais, ou demande-lui ce qui manque avant`);
  if (m.pour === "client" || m.pour === "avis") {
    const c = carnet(projectId).find((x) => x.id === m.cibleId);
    if (c && m.pour === "avis") {
      const lien = /https:\/\/\S+/.exec(m.texte)?.[0] ?? "";
      const r = demandeAvis(c, { lienAvis: lien, prenomPro: "", message: m.texte });
      if (!r.ok) d.push(r.raison);
    } else if (c) {
      const offre = OFFRE.test(m.texte), r = peutRecevoir(c, offre ? "offre" : "relation", { semblable: true });
      if (!r.oui) d.push(r.raison);
      else if (offre) {
        const par = moyensPermis(projectId, m.pour, m.cibleId, m.texte);
        if (!(c.email && par.includes("email")) && !(c.telephone && par.includes("sms"))) d.push(par.length ? `son accord pour recevoir des offres vaut ${par.includes("email") ? "par e-mail, et son adresse n'est pas dans le carnet" : "par téléphone, et son numéro n'est pas dans le carnet"}` : "son accord pour recevoir des offres ne vaut pour aucun moyen que le Studio connaît");
      }
    }
  }
  return d;
}

export function garderMessage(projectId: string, m: { pour: Cible; cibleId: string | null; objet: string; texte: string } & Destinataire): MessagePret {
  ensure();
  run("DELETE FROM messages_prets WHERE project_id=? AND cree_le<?", projectId, now() - GARDE_MS);
  const x = id();
  run("INSERT INTO messages_prets(id,project_id,pour,cible_id,nom,email,telephone,objet,texte,cree_le) VALUES(?,?,?,?,?,?,?,?,?,?)", x, projectId, m.pour, m.cibleId, m.nom.slice(0, 120), emailValide(m.email) ? m.email : null, m.telephone?.slice(0, 40) ?? null, m.objet.slice(0, 160), m.texte.slice(0, 4000), now());
  return messagePret(projectId, x)!;
}

/** Il l'a envoyé lui-même : le texte tel qu'il est parti, et ce que ça règle dans le Studio. */
export function messageEnvoye(projectId: string, messageId: string, o: { canal: Canal; texte?: string }): MessagePret {
  const m = messagePret(projectId, messageId);
  if (!m) throw new HttpError(404, L("Ce message n'existe plus.", "This message no longer exists."));
  run("UPDATE messages_prets SET envoye_le=COALESCE(envoye_le,?), canal=?, texte=? WHERE project_id=? AND id=?", now(), o.canal, (o.texte?.trim() || m.texte).slice(0, 4000), projectId, messageId);
  if (m.pour === "demande" && m.cibleId) { try { markRequestHandled(projectId, m.cibleId, true); } catch { /* demande effacée depuis */ } }
  if (m.pour === "avis" && m.cibleId) marquerAvisDemande(m.cibleId);
  // Une relance envoyée se lit sur la facture : la suivante saura qu'il y en a eu une.
  const doc = m.pour === "facture" && !m.envoyeLe ? leDocument(projectId, m.cibleId) : undefined;
  // Un document émis le jour même vient d'être envoyé, pas relancé.
  if (doc?.valeur.numero && doc.valeur.date < jour()) { try { modifier(projectId, action.parse({ op: "relance", id: doc.id, version: doc.version, moyen: moyenDe(o.canal) })); } catch { /* réglée ou refusée depuis */ } }
  return messagePret(projectId, messageId)!;
}
/** « Pas encore envoyé » : un geste de trop se reprend (la demande redevient à traiter). */
export function messagePasEnvoye(projectId: string, messageId: string): MessagePret {
  const m = messagePret(projectId, messageId);
  if (!m) throw new HttpError(404, L("Ce message n'existe plus.", "This message no longer exists."));
  run("UPDATE messages_prets SET envoye_le=NULL, canal=NULL WHERE project_id=? AND id=?", projectId, messageId);
  if (m.envoyeLe && m.pour === "demande" && m.cibleId) { try { markRequestHandled(projectId, m.cibleId, false); } catch { /* demande effacée depuis */ } }
  const doc = m.envoyeLe && m.pour === "facture" ? leDocument(projectId, m.cibleId) : undefined;
  if (doc) retirerLaRelance(projectId, doc.id, m.envoyeLe!, moyenDe(m.canal));
  return messagePret(projectId, messageId)!;
}

/** L'état du moment des messages montrés dans un fil (envoyé, retouché, effacé), pour que la carte dise toujours vrai. */
export function messagesDuFil(projectId: string, lignes: { content?: unknown }[]): Record<string, MessagePret> {
  const ids = [...new Set(lignes.map((l) => (l.content as { data?: { messagePret?: { id?: string } } } | null)?.data?.messagePret?.id).filter((x): x is string => typeof x === "string"))];
  return Object.fromEntries(ids.map((x) => [x, messagePret(projectId, x)]).filter((x): x is [string, MessagePret] => !!x[1]));
}
