/**
 * L'HISTOIRE D'UN CLIENT (23 décembre 2026, engagement 11 : « avec ce qui s'est passé »). Tout ce qui s'est passé avec une personne, avec ses
 * dates, lu là où c'est déjà gardé : ses demandes, ses rendez-vous, ses devis, ses factures et leurs règlements, ses commandes, les messages
 * préparés et envoyés, son avis, son accord. Rien n'est recopié ni résumé : ce qui est effacé ailleurs disparaît aussi d'ici. Le plus récent
 * d'abord. La même lecture pour l'écran et pour SINA. Aucune IA.
 */
import { formatInTimeZone } from "date-fns-tz";
import { all, now } from "../db";
import { euros } from "../gestion/marges";
import { suivi, type DocumentCommercial } from "../gestion/modele";
import { chiffres } from "../gestion/store";
import { L } from "../i18n-server";
import { loadProject } from "../projects";
import { declarationsRecues } from "../sites/declarations";
import { ensureSiteTables } from "../sites/store";
import { achatsDe, carnet, numeroNu, type FicheCarnet } from "./carnet";
import { personneDeLaDemande, resumerDemande, trierDemande } from "./demandes";
import { messagesPrets, type Canal } from "./messages";
import { passagesDe, type Passage } from "./passages";

export type Sorte = "demande" | "rendez-vous" | "devis" | "facture" | "avoir" | "reglement" | "achat" | "message" | "avis" | "accord" | "refus" | "renonciation" | "ajout";
export type Fait = {
  /** Le jour, dans le fuseau du projet : « 2026-12-23 ». */ jour: string; /** « 10:30 », pour un rendez-vous. */ heure?: string; sorte: Sorte; texte: string;
  /** Où en est la chose aujourd'hui : « payée », « en retard », « à venir »… */ etat?: string; /** À venir, ou qui attend quelque chose : se voit au premier regard. */ vif?: boolean;
  /** L'endroit du projet où ça s'ouvre. */ ouvre?: string;
};
const PAR: Record<Canal, [string, string]> = { email: ["par e-mail", "by email"], sms: ["par SMS", "by text"], whatsapp: ["par WhatsApp", "by WhatsApp"], copie: ["", ""] };
const MODES: Record<string, [string, string]> = { virement: ["virement", "transfer"], carte: ["carte", "card"], especes: ["espèces", "cash"], cheque: ["chèque", "cheque"], autre: ["", ""] };
const argent = (c: number) => euros(c, L<"fr" | "en">("fr", "en"));
const quoi = (d: DocumentCommercial) => `« ${d.objet} », ${argent(suivi(d, d.date).total)}`;

/** Un rendez-vous tel qu'on en parle : « Coupe femme », « table pour 4 ». */
export const passageDit = (p: Pick<Passage, "prestation" | "personnes">) => (p.personnes ? L(`table pour ${p.personnes}`, `table for ${p.personnes}`) : p.prestation);

type Date_ = { at: number; f: Fait };
export function histoireDe(projectId: string, f: FicheCarnet, at = now()): Fait[] {
  const fuseau = loadProject(projectId).settings.timezone || "Europe/Paris", ymd = (t: number) => formatInTimeZone(t, fuseau, "yyyy-MM-dd"), out: Date_[] = [];
  const pose = (t: number, x: Omit<Fait, "jour">) => { out.push({ at: t, f: { jour: ymd(t), ...x } }); };
  // Un document porte une date sans heure : le rang remet dans l'ordre ce qui s'est passé le même jour (émis, relancé, accepté, facturé, réglé).
  const leJour = (jour: string, rang: number, x: Omit<Fait, "jour">) => { out.push({ at: Date.parse(`${jour}T10:00:00Z`) + rang, f: { jour, ...x } }); };
  const n = numeroNu(f.telephone), meme = (p: { email?: string | null; telephone?: string | null }) => (!!p.email && p.email.toLowerCase() === f.email) || (!!n && numeroNu(p.telephone) === n);

  ensureSiteTables();
  const demandes = all<{ id: string; fields: string; email: string | null; created_at: number; handled_at: number | null; kind: string | null }>("SELECT id, fields, email, created_at, handled_at, kind FROM site_requests WHERE project_id=?", projectId)
    .map((r) => ({ ...r, champs: JSON.parse(r.fields) as Record<string, string> })).filter((r) => meme(personneDeLaDemande(r.champs, r.email)));
  for (const r of demandes) {
    const sorte = trierDemande(r.champs, r.kind === "devis" ? "devis" : "contact").case, dit = resumerDemande(r.champs).quoi, vide = dit === L("non donné", "not given");
    const debut = sorte === "urgence" ? L("Urgence reçue du site", "Urgent request from the site") : sorte === "devis" ? L("Devis demandé depuis le site", "Quote requested from the site") : sorte === "rendez-vous" ? L("Rendez-vous demandé depuis le site", "Appointment requested from the site") : L("Message reçu du site", "Message from the site");
    pose(r.created_at, { sorte: "demande", texte: vide ? debut : `${debut} : « ${dit} »`, ...(r.handled_at ? {} : { etat: L("à traiter", "to handle"), vif: true }), ouvre: "gestion?vue=demandes" });
  }

  for (const p of passagesDe(projectId, f, at, fuseau)) {
    const venir = p.etat === "a-venir";
    out.push({ at: p.fin, f: { jour: p.date, heure: p.heure, sorte: "rendez-vous", texte: `${p.chez === "restaurant" ? L("Réservation", "Booking") : L("Rendez-vous", "Appointment")}${passageDit(p) ? ` : ${passageDit(p)}` : ""}`, ...(venir ? { etat: L("à venir", "upcoming"), vif: true } : p.etat === "annule" ? { etat: L("annulé", "cancelled") } : {}), ouvre: "rendez-vous" } });
  }

  const documents = chiffres(projectId).documents.filter((d) => d.valeur.clientId === f.id), messages = messagesPrets(projectId, { limite: 1000 }).filter((m) =>
    m.pour === "demande" ? demandes.some((r) => r.id === m.cibleId) : m.pour === "facture" ? (m.cibleId ? documents.some((d) => d.id === m.cibleId || d.valeur.numero === m.cibleId) : meme(m)) : m.pour === "autre" ? meme(m) : m.cibleId === f.id);
  for (const { id, valeur: d } of documents) {
    const s = suivi(d, ymd(at)), ouvre = `gestion?vue=documents&document=${id}`, devis = d.type === "devis";
    if (!d.numero) { leJour(d.date, 0, { sorte: devis ? "devis" : "facture", texte: `${devis ? L("Devis préparé", "Quote prepared") : L("Facture préparée", "Invoice prepared")} : ${quoi(d)}`, etat: L("brouillon", "draft"), vif: true, ouvre }); continue; }
    if (devis) {
      leJour(d.date, 1, { sorte: "devis", texte: `${L("Devis", "Quote")} ${d.numero} : ${quoi(d)}`, ...(s.statut === "ouvert" ? { etat: L("sans réponse", "no answer yet"), vif: true } : s.statut === "expire" ? { etat: L("expiré sans réponse", "expired, no answer") } : {}), ouvre });
      if (d.decision && d.decideLe) leJour(d.decideLe, 3, { sorte: "devis", texte: d.decision === "refuse" ? L(`Devis ${d.numero} refusé`, `Quote ${d.numero} declined`) : d.signataire ? L(`Devis ${d.numero} signé en ligne par ${d.signataire}`, `Quote ${d.numero} signed online by ${d.signataire}`) : L(`Devis ${d.numero} accepté`, `Quote ${d.numero} accepted`), ...(s.statut === "accepte" ? { etat: L("à facturer", "to invoice"), vif: true } : {}), ouvre });
    } else leJour(d.date, d.type === "avoir" ? 6 : 4, {
      sorte: d.type === "avoir" ? "avoir" : "facture", texte: `${d.type === "avoir" ? L("Avoir", "Credit note") : d.nature === "acompte" ? L("Facture d'acompte", "Deposit invoice") : L("Facture", "Invoice")} ${d.numero} : ${quoi(d)}`,
      ...(s.statut === "retard" ? { etat: L("en retard de paiement", "overdue"), vif: true } : s.reste > 0 ? { etat: L("à régler", "unpaid"), vif: true } : s.statut === "credite" ? { etat: L("annulée par un avoir", "credited") } : s.statut === "paye" ? { etat: L("réglée", "paid") } : {}), ouvre,
    });
    for (const p of d.paiements) if (!p.annule) leJour(p.date, p.montant < 0 ? 7 : 5, { sorte: "reglement", texte: `${p.montant < 0 ? L("Remboursement", "Refund") : L("Règlement reçu", "Payment received")} : ${argent(Math.abs(p.montant))}${MODES[p.mode]?.[0] ? ` (${L(...MODES[p.mode])})` : ""}`, ouvre });
    // Une relance envoyée depuis un message prêt est notée aux deux endroits : elle ne se lit qu'une fois.
    for (const r of d.relances ?? []) if (!messages.some((m) => m.envoyeLe && ymd(m.envoyeLe) === r.le && (m.cibleId === id || m.cibleId === d.numero))) leJour(r.le, 2, { sorte: "message", texte: devis ? L(`Relance pour le devis ${d.numero}`, `Follow-up on quote ${d.numero}`) : L(`Relance pour la facture ${d.numero}`, `Reminder for invoice ${d.numero}`), ouvre });
  }

  for (const a of achatsDe(projectId, f.id)) if (a.produits.length || a.montant !== null)
    pose(a.le, { sorte: "achat", texte: `${L("Commande", "Order")} ${a.ref}${a.produits.length ? ` : ${a.produits.map((p) => (p.nombre > 1 ? `${p.nom} (${p.nombre})` : p.nom)).join(", ")}` : ""}${a.montant !== null && (a.devise ?? "EUR") === "EUR" ? `, ${argent(a.montant)}` : ""}` });

  for (const m of messages) {
    const par = m.canal ? L(...PAR[m.canal]) : "", parti = !!m.envoyeLe;
    const nom = m.pour === "avis" ? L("Demande d'avis", "Review request") : m.pour === "relance" ? L("Mot pour reprendre contact", "Message to get back in touch") : m.pour === "demande" ? L("Réponse à sa demande", "Answer to their request") : L("Message", "Message");
    pose(m.envoyeLe ?? m.creeLe, { sorte: m.pour === "avis" ? "avis" : "message", texte: `${nom} : « ${m.objet} »`, etat: parti ? [L("envoyé", "sent"), par].filter(Boolean).join(" ") : L("prêt, pas encore envoyé", "ready, not sent yet"), ...(parti ? {} : { vif: true }) });
  }
  if (f.avis_demande_at && !messages.some((m) => m.pour === "avis" && m.envoyeLe)) pose(f.avis_demande_at, { sorte: "avis", texte: L("Avis demandé", "Review requested") });
  if (f.avis_recu_at) pose(f.avis_recu_at, { sorte: "avis", texte: L("A laissé un avis", "Left a review") });
  if (f.accord_offre_at) pose(f.accord_offre_at, { sorte: "accord", texte: L("Accepte de recevoir des offres", "Agreed to receive offers") + (f.accord_source ? ` (${f.accord_source})` : "") });
  if (f.refus_at) pose(f.refus_at, { sorte: "refus", texte: L("Ne souhaite plus recevoir de message", "No longer wants to be contacted") });
  for (const d of declarationsRecues(projectId)) if (meme(d)) pose(d.recueLe, { sorte: "renonciation", texte: d.sorte === "retractation" ? L(`Renonce à sa commande « ${d.objet} »`, `Withdrew from order “${d.objet}”`) : L(`Arrête « ${d.objet} »`, `Ended “${d.objet}”`), etat: d.regleeLe ? L("réglé", "settled") : L("à régler", "to settle"), ...(d.regleeLe ? {} : { vif: true }), ouvre: "gestion?vue=demandes" });
  if (f.origine === "ajout" || !out.length) pose(f.created_at, { sorte: "ajout", texte: f.origine === "ajout" ? L("Ajout au carnet, à la main", "Added to the contacts by hand") : L("Entrée dans le carnet", "Added to the contacts") });
  return out.sort((a, b) => b.at - a.at).map((x) => x.f);
}

/** L'histoire d'une personne par son identifiant ; `null` : elle n'est pas (ou plus) dans le carnet. */
export const histoireParId = (projectId: string, ficheId: string, at = now()): Fait[] | null => { const f = carnet(projectId).find((x) => x.id === ficheId); return f ? histoireDe(projectId, f, at) : null; };
