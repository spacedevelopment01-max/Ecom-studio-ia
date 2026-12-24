/**
 * LA GESTION, AVEC LUI (22 décembre 2026). Le propriétaire : « vraiment être son assistant dans toute la partie e-commerce ». Les
 * devis, les factures, les règlements et le carnet existaient ; SINA ne les voyait pas.
 *  - gestion.lire : ce qui est encaissé, ce qui reste dû, ce qui est en retard, un document en entier, son carnet ;
 *  - gestion.preparer : un devis ou une facture en BROUILLON, depuis ses mots ou une demande reçue. Lui seul l'émet : le
 *    numéro, la date et les mentions se posent à ce moment-là et ne changent plus ;
 *  - gestion.noter : un règlement reçu, un devis accepté ou refusé, après son accord sur une carte ;
 *  - carnet.noter : ce qu'il dit d'une personne (elle a laissé un avis, elle ne veut plus de messages) et le lien de ses avis Google ;
 *  - prix.garder : un calcul de prix gardé dans ses marges.
 * Aucune IA, aucun coût, rien n'est envoyé à personne.
 */
import { avisInterdits } from "../../suivi/avis-interdits";
import { z } from "zod";
import { L } from "../../i18n-server";
import { euros } from "../../gestion/marges";
import { preparerUnDocument, voirLeDocument, vueDuDocument, type DocumentDit, type DocumentVu } from "../../gestion/brouillon";
import { action, bilan, modes, suivi, type Gestion } from "../../gestion/modele";
import { lecture, modifier } from "../../gestion/store";
import { appUrl } from "../../settings";
import { leBonMoment, raisonDe, type Occasion } from "../../suivi/bon-moment";
import { defautDuLienDAvis, ecarter, garderLeLienDAvis, leverLeRefus, lienDAvis, marquerAvisRecu, refuse } from "../../suivi/carnet";
import { histoireParId } from "../../suivi/histoire";
import { enPlat, entendu } from "../cerveau/paroles";
import { hypotheseDe, prixJuste, type DonneesDePrix } from "../prix-juste";
import { gestesQuiSuivent } from "../cerveau/gestes";
import type { AgentTool } from "../types";
import { project } from "./common";
import { prixArgs } from "./quotidien";

const cle = z.string().trim().min(1).max(100), montant = z.number().min(0).max(1_000_000), pct = z.number().min(0).max(100);
const mot = (n: number) => z.string().trim().min(1).max(n);
const jourFr = (ymd: string) => ymd.split("-").reverse().join("/");
const ecart = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const e = (centimes: number) => Math.round(centimes) / 100;
const lienDuDocument = (pid: string, id: string) => `/studio/${pid}/gestion?vue=documents&document=${id}`;

/** Ses lignes : le montant dit s'il est hors taxes, sinon elle annoncerait un prix que le client ne reconnaît pas. */
const lesLignesDites = (v: DocumentVu) => v.lignes.map((l) => ({ libelle: l.libelle, quantite: l.quantite, ...(l.prixManquant ? { prix: "pas donné : à lui demander" } : { [v.sansTva ? "montant" : "montantHorsTaxe"]: e(l.montant) }), ...(l.offert ? { offert: true } : {}) }));
/** Un document, écrit court : ce qui sert à en parler et à agir. */
const court = (v: DocumentVu, jour: string) => ({
  id: v.id, ...(v.numero ? { numero: v.numero } : {}), etat: v.etat, client: v.client, objet: v.objet, total: e(v.total),
  ...(v.reste > 0 ? { resteDu: e(v.reste), aPayerAvant: jourFr(v.echeance), ...(v.echeance < jour ? { joursDeRetard: ecart(v.echeance, jour) } : {}) } : {}),
  ...(v.statut === "ouvert" ? { valableJusquAu: jourFr(v.echeance), emisDepuisJours: ecart(v.date, jour) } : {}),
  ...(v.relances ? { relances: v.relances, derniereRelance: jourFr(v.derniereRelance!) } : {}), ...(v.manque.length ? { manquePourEmettre: v.manque } : {}),
});

/** Encaissé et facturé, mois par mois : le mois en cours et celui d'avant. */
function lesMois(g: Gestion) {
  const ceMois = g.jour.slice(0, 7), avant = new Date(Date.parse(`${ceMois}-01`) - 86_400_000).toISOString().slice(0, 7);
  const mois = (m: string) => ({
    encaisse: e(g.documents.flatMap((d) => d.valeur.paiements).filter((p) => !p.annule && p.date.startsWith(m)).reduce((s, p) => s + p.montant, 0)),
    facture: e(g.documents.filter((d) => d.valeur.numero && d.valeur.type === "facture" && d.valeur.date.startsWith(m)).reduce((s, d) => s + suivi(d.valeur, g.jour).total - suivi(d.valeur, g.jour).credite, 0)),
  });
  return { ceMois: mois(ceMois), leMoisDernier: mois(avant) };
}
/** Sans ces réponses, aucun document ne peut être émis : elles se donnent une fois. */
function manqueDansLaFiche(g: Gestion): string[] {
  const x = g.entreprise.valeur;
  return [
    !x.nom && "le nom de son entreprise", !x.adresse && "son adresse", !x.siret && "son numéro SIRET ou SIREN", !x.forme && "la forme de son entreprise (entreprise individuelle, SARL…)",
    x.factureTva === null && "s'il facture la TVA à ses clients", x.factureTva && !x.tva && "son numéro de TVA", !x.conditions && "ses conditions de paiement",
  ].filter((v): v is string => !!v);
}

// ------------------------------------------------------------------------------------------------ lire
const lireArgs = z.object({ quoi: z.enum(["resume", "documents", "clients"]).optional(), id: cle.optional(), etat: z.enum(["brouillons", "devis_ouverts", "devis_acceptes", "a_encaisser", "en_retard"]).optional() }).strict();
const GARDE: Record<string, (v: DocumentVu) => boolean> = {
  brouillons: (v) => v.statut === "brouillon", devis_ouverts: (v) => v.statut === "ouvert", devis_acceptes: (v) => v.statut === "accepte", a_encaisser: (v) => v.reste > 0, en_retard: (v) => v.statut === "retard",
};
const gestionLire: AgentTool<z.infer<typeof lireArgs>> = {
  name: "gestion.lire", module: "gestion", kind: "read", needsProject: true, natif: true,
  description: "Ses devis, factures, règlements, impayés et son carnet de clients. Sans rien : le résumé et ce qui attend un geste.",
  args: lireArgs,
  run: (ctx, a) => {
    const p = project(ctx), g = lecture(p.id);
    if (a.id) {
      const v = voirLeDocument(p.id, a.id, g);
      if (v) return { ok: true, summary: [v.numero, v.etat, v.client].filter(Boolean).join(" · "), data: { ...court(v, g.jour), horsTaxe: e(v.horsTaxe), tva: e(v.tva), dejaRegle: e(v.regle), lignes: lesLignesDites(v), aSavoir: v.conseils, lien: lienDuDocument(p.id, v.id), ...(v.signature ? { lienDeSignature: `${appUrl().replace(/\/$/, "")}/api/public/devis/${v.signature}` } : {}), ...(v.paiementDes ? { aucunPaiementAvant: jourFr(v.paiementDes) } : {}) } };
      const c = g.clients.find((x) => x.id === a.id);
      if (!c) return { ok: false, summary: L("Introuvable dans Gestion.", "Not found in Business.") };
      const docs = g.documents.filter((d) => d.valeur.clientId === c.id).map((d) => court(vueDuDocument(d, g.jour), g.jour));
      const histoire = histoireParId(p.id, c.id) ?? [];
      return { ok: true, summary: c.valeur.nom, data: { client: leClient(c), histoire: histoire.slice(0, 40).map((h) => ({ le: `${jourFr(h.jour)}${h.heure ? ` ${h.heure}` : ""}`, quoi: h.texte, ...(h.etat ? { etat: h.etat } : {}) })), ...(histoire.length > 40 ? { faitsPlusAnciens: histoire.length - 40 } : {}), documents: docs.slice(0, 30), lien: `/studio/${p.id}/gestion?vue=clients&client=${c.id}` }, ...gestesQuiSuivent(ctx, ["message.preparer", "carnet.noter"]) };
    }
    const vues = g.documents.map((d) => vueDuDocument(d, g.jour));
    if (a.quoi === "clients") return { ok: true, summary: L(`${g.clients.length} personne${g.clients.length > 1 ? "s" : ""} dans le carnet.`, `${g.clients.length} contact(s).`), data: { clients: g.clients.slice(0, 80).map(leClient), ...(g.clients.length > 80 ? { reste: g.clients.length - 80 } : {}) } };
    if (a.quoi === "documents" || a.etat) {
      const l = vues.filter(a.etat ? GARDE[a.etat] : () => true);
      return { ok: true, summary: l.length ? L(`${l.length} document${l.length > 1 ? "s" : ""}.`, `${l.length} document(s).`) : L("Aucun document de ce genre.", "No such document."), data: { documents: l.slice(0, 40).map((v) => court(v, g.jour)), ...(l.length > 40 ? { reste: l.length - 40 } : {}) } };
    }
    const { avis, relances } = leBonMoment(p.id), aEcrire = (l: Occasion[]) => l.slice(0, 8).map((o) => ({ id: o.ficheId, nom: o.nom, pourquoi: raisonDe(o) })), lienAvis = lienDAvis(p.id), sansAvis = avisInterdits(p.id);
    const b = bilan(g.documents, g.jour), fiche = manqueDansLaFiche(g), un = (k: string, n = 6) => vues.filter(GARDE[k]).slice(0, n).map((v) => court(v, g.jour));
    const attente = { enRetard: un("en_retard"), devisSansReponse: un("devis_ouverts"), devisAcceptesAFacturer: un("devis_acceptes"), brouillons: un("brouillons") };
    return {
      ok: true,
      summary: g.documents.length ? L(`${euros(b.reste)} à encaisser${b.retard ? `, dont ${euros(b.retard)} en retard` : ""}.`, `${euros(b.reste, "en")} outstanding${b.retard ? `, ${euros(b.retard, "en")} overdue` : ""}.`) : L("Aucun devis ni facture pour l'instant.", "No quotes or invoices yet."),
      data: { ...lesMois(g), aEncaisser: e(b.reste), dontEnRetard: e(b.retard), ...(b.aRendre ? { aRembourser: e(b.aRendre) } : {}), ...Object.fromEntries(Object.entries(attente).filter(([, v]) => v.length)), ...(fiche.length ? { ficheEntrepriseIncomplete: fiche } : {}), clients: g.clients.length, ...(avis.length ? { avisADemander: aEcrire(avis), lienOuLaisserUnAvis: lienAvis ?? "pas encore donné : demande-le-lui avant (sur sa fiche Google, « Voir les avis », « Partager », « Copier »), puis carnet.noter" } : {}), ...(sansAvis ? { pasDeDemandeDAvis: sansAvis } : {}), ...(relances.length ? { aReecrireUnAnApres: aEcrire(relances) } : {}), prixCalcules: g.simulations.slice(0, 12).map((s) => s.valeur.nom) },
      ...gestesQuiSuivent(ctx, ["gestion.preparer", "gestion.noter", "message.preparer", ...(avis.length || relances.length ? ["carnet.noter"] : [])]),
      hint: "Seuls les règlements notés dans Gestion sont comptés : dis-le si ça change ce qu'il va décider. Un impayé se relance avec message.preparer (pour:\"facture\", id du document).",
    };
  },
};
/** D'où elle vient, dit à SINA : « a écrit depuis le site » n'est pas encore un client. */
const VIENT: Record<Gestion["clients"][number]["origine"], string> = { demande: "a écrit, pas encore client", ajout: "ajoutée à la main", reservation: "a réservé", "devis-signe": "a accepté un devis", achat: "a acheté", chantier: "travail fait et réglé" };
const leClient = (c: Gestion["clients"][number]) => ({ id: c.id, nom: c.valeur.nom, origine: VIENT[c.origine], dernierContact: jourFr(c.dernier), ...(c.avisRecu ? { avis: `laissé (noté le ${jourFr(c.avisRecu)})` } : c.avisDemande ? { avis: `demandé le ${jourFr(c.avisDemande)}` } : {}), ...(c.valeur.email ? { email: c.valeur.email } : {}), ...(c.valeur.telephone ? { telephone: c.valeur.telephone } : {}), ...(c.valeur.adresse ? { adresse: c.valeur.adresse } : {}), ...(c.valeur.pro ? { professionnel: true } : {}), offres: c.refus ? "refuse d'être contacté" : (["courriel", "sms", "telephone"] as const).filter((m) => c.valeur.offres[m]).join(", ") || "pas d'accord écrit pour recevoir des offres" });

// ------------------------------------------------------------------------------------------------ préparer un brouillon
const preparerArgs = z.object({
  id: cle.optional(), type: z.enum(["devis", "facture"]).optional(), demande: cle.optional(),
  client: z.object({ id: cle.optional(), nom: mot(240).optional(), email: mot(254).optional(), telephone: mot(40).optional(), adresse: mot(600).optional(), pro: z.boolean().optional(), siret: mot(20).optional() }).strict().optional(),
  objet: mot(240).optional(),
  lignes: z.array(z.object({ libelle: mot(360).optional(), quantite: z.number().min(0.001).max(10_000).optional(), unite: mot(30).optional(), prix: montant.optional(), horsTaxe: z.boolean().optional(), tva: pct.optional(), remise: pct.optional(), article: cle.optional() }).strict()).min(1).max(60).optional(),
  jours: z.number().int().min(0).max(365).optional(), execution: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), lieu: mot(600).optional(), notes: mot(1800).optional(), acompte: z.number().min(0).max(90).optional(),
  accord: z.enum(["distance", "domicile", "urgence", "etablissement"]).optional(),
  travail: z.object({ metier: z.enum(["batiment", "jardinage", "depannage", "services-personne", "autre"]).optional(), tauxHoraire: montant.optional(), decompteTemps: mot(240).optional(), deplacement: montant.optional(), dechetsQuantite: mot(240).optional(), dechetsTri: mot(240).optional(), dechetsCollecte: mot(400).optional(), dechetsCout: montant.optional() }).strict().optional(),
}).strict();
const gestionPreparer: AgentTool<DocumentDit> = {
  name: "gestion.preparer", module: "gestion", kind: "write", needsProject: true, natif: true,
  description: "Écrit ou corrige un BROUILLON de devis ou de facture (client, lignes, dates). Il le relit et l'émet lui-même dans Gestion ; rien n'a de valeur avant.",
  args: preparerArgs,
  run: (ctx, a) => {
    const p = project(ctx), v = preparerUnDocument(p.id, a), g = lecture(p.id), tva = g.entreprise.valeur.factureTva;
    const nom = v.type === "devis" ? L("devis", "quote") : L("facture", "invoice"), sans = v.lignes.filter((l) => l.prixManquant).map((l) => l.libelle);
    return {
      ok: true,
      // Un prix qui manque se dit d'abord : un total à moitié compté tromperait.
      summary: sans.length ? L(`Brouillon de ${nom} pour ${v.client} : il manque le prix de ${sans.map((x) => `« ${x} »`).join(", ")}.`, `Draft ${nom} for ${v.client}: the price of ${sans.map((x) => `“${x}”`).join(", ")} is missing.`) : L(`Brouillon de ${nom} pour ${v.client} : ${euros(v.total)}.`, `Draft ${nom} for ${v.client}: ${euros(v.total, "en")}.`),
      data: { ...court(v, g.jour), lignes: lesLignesDites(v), aSavoir: v.conseils, documentPret: { id: v.id } },
      changes: [{ module: "gestion", object: `${nom} · ${v.client}`, summary: L("brouillon enregistré", "draft saved"), after: v.id, verified: true }],
      ...(v.manque.length ? gestesQuiSuivent(ctx, ["gestion.fiche"]) : {}),
      hint: `Le brouillon s'affiche sous ta réponse : ne recopie pas ses lignes. ${sans.length ? "Demande-lui le prix qui manque, tu ne le devines jamais ; prix:0 veut dire qu'il l'offre. " : ""}${v.manque.length ? "Pour qu'il puisse l'émettre, demande-lui en une fois ce qui manque, en mots simples ; ce qu'il répond sur son entreprise se note avec gestion.fiche, une fois pour toutes." : "Il peut l'émettre d'ici, dans Gestion."}${tva === null ? " Il n'a pas encore dit s'il facture la TVA : c'est la première chose à savoir, elle change tous les prix (le brouillon compte 20 % en attendant)." : ""}`,
    };
  },
};

// ------------------------------------------------------------------------------------------------ ce que ses documents demandent, une fois
const ficheArgs = z.object({
  factureTva: z.boolean().optional(), tva: mot(40).optional(), conditions: mot(1400).optional(), escompte: mot(300).optional(), forme: mot(400).optional(), exemption: mot(360).optional(),
  assurance: z.object({ aUne: z.boolean(), assureur: mot(240).optional(), contact: mot(240).optional(), zone: mot(240).optional() }).strict().optional(),
}).strict().refine((a) => Object.keys(a).length > 0, "Rien à noter.");
/** Avant, SINA demandait « factures-tu la TVA ? » sans pouvoir noter la réponse : il devait la remettre lui-même dans Gestion. */
const gestionFiche: AgentTool<z.infer<typeof ficheArgs>> = {
  name: "gestion.fiche", module: "gestion", kind: "write", needsProject: true, natif: true,
  description: "Note, une fois pour toutes, ce que ses devis et ses factures doivent dire de son entreprise : s'il facture la TVA et son numéro, ses conditions de paiement, son escompte, sa forme, son assurance professionnelle. Seulement ce qu'il a dit.",
  args: ficheArgs,
  run: (ctx, a) => {
    const p = project(ctx), f = lecture(p.id).entreprise, { assurance: x, ...dit } = a;
    const valeur = { ...f.valeur, ...dit, ...(a.tva && a.factureTva === undefined ? { factureTva: true } : {}), ...(x ? { assurance: x.aUne ? "oui" : "non", ...(x.assureur ? { assureur: x.assureur } : {}), ...(x.contact ? { assureurContact: x.contact } : {}), ...(x.zone ? { assureurZone: x.zone } : {}) } : {}) };
    modifier(p.id, action.parse({ op: "entreprise", id: p.id, version: f.version, valeur }));
    const g = lecture(p.id), manque = manqueDansLaFiche(g), apres = g.entreprise.valeur;
    const noms = [a.factureTva !== undefined && (apres.factureTva ? L("tu factures la TVA", "you charge VAT") : L("tu ne factures pas la TVA", "you don't charge VAT")), a.tva && L("ton numéro de TVA", "your VAT number"), a.conditions && L("tes conditions de paiement", "your payment terms"), a.escompte && L("ton escompte", "your early payment discount"), a.forme && L("la forme de ton entreprise", "your legal form"), a.exemption && L("ta mention d'exonération", "your exemption statement"), x && L("ton assurance", "your insurance")].filter(Boolean).join(", ");
    return {
      ok: true, summary: L(`Noté pour tes devis et tes factures : ${noms}.`, `Saved for your quotes and invoices: ${noms}.`), data: { ...(manque.length ? { manqueEncore: manque } : { ficheComplete: true }) },
      changes: [{ module: "gestion", object: L("ton entreprise", "your business"), summary: noms, verified: true }],
      hint: `${manque.length ? "Demande le reste en une fois, en mots simples ; s'il ne l'a pas sous la main, il le remplira dans Gestion, à « Entreprise »." : "Plus rien ne manque : ses brouillons peuvent être émis, par lui, dans Gestion."} Ses brouillons prennent ces réponses tout seuls${apres.factureTva === false ? " ; leurs lignes, elles, passent à 0 % de TVA quand tu les reprends avec gestion.preparer et leur id" : ""}. Son IBAN ne passe pas par la conversation : il l'écrit lui-même dans Gestion.`,
    };
  },
};

// ------------------------------------------------------------------------------------------------ noter ce qui s'est passé
const noterArgs = z.object({ document: cle, quoi: z.enum(["paiement", "accepte", "refuse", "sans-reponse"]), montant: z.number().min(0.01).max(1_000_000).optional(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), mode: z.enum(modes).optional(), reference: mot(180).optional() }).strict();
const MODES: Record<(typeof modes)[number], [string, string]> = { virement: ["par virement", "by transfer"], carte: ["par carte", "by card"], especes: ["en espèces", "in cash"], cheque: ["par chèque", "by cheque"], autre: ["", ""] };
type Note = z.infer<typeof noterArgs>;
/** La même lecture pour la carte et pour l'écriture : ce qu'il accepte est ce qui s'enregistre. */
function aNoter(pid: string, a: Note) {
  const g = lecture(pid), f = g.documents.find((x) => x.id === a.document || x.valeur.numero === a.document);
  if (!f?.valeur.numero) throw new Error(L("Ce document n'est pas émis : il n'y a rien à noter dessus.", "This document isn't issued: nothing to record."));
  const v = vueDuDocument(f, g.jour), qui = `${v.numero} (${v.client})`;
  if (a.quoi === "sans-reponse") return { f, v, dit: L(`Retirer la réponse notée par erreur sur le devis ${qui} : il attend de nouveau`, `Remove the answer recorded by mistake on quote ${qui}: it's waiting again`), agir: { op: "decision", id: f.id, version: f.version, accord: null } };
  if (a.quoi !== "paiement") return { f, v, dit: a.quoi === "accepte" ? L(`Noter que le devis ${qui} est accepté`, `Record quote ${qui} as accepted`) : L(`Noter que le devis ${qui} est refusé`, `Record quote ${qui} as declined`), agir: { op: "decision", id: f.id, version: f.version, accord: a.quoi === "accepte" } };
  const centimes = a.montant === undefined ? v.reste : Math.round(a.montant * 100), date = a.date ?? g.jour, mode = a.mode ?? "virement";
  return { f, v, dit: L(`Noter ${euros(centimes)} reçus ${MODES[mode][0]} le ${jourFr(date)} sur la facture ${qui}`, `Record ${euros(centimes, "en")} received ${MODES[mode][1]} on ${jourFr(date)} for invoice ${qui}`).replace(/\s+/g, " "), agir: { op: "paiement", id: f.id, version: f.version, montant: centimes, date, mode, reference: a.reference ?? "" } };
}
const gestionNoter: AgentTool<Note> = {
  name: "gestion.noter", module: "gestion", kind: "write", needsProject: true, natif: true, sensitive: true,
  description: "Note dans Gestion un règlement reçu, ou un devis accepté ou refusé ; quoi:\"sans-reponse\" retire une réponse notée par erreur (jamais un devis signé en ligne, ni déjà facturé). Une carte lui montre la phrase exacte avant. Un règlement noté ne s'efface pas, il se corrige dans Gestion.",
  args: noterArgs,
  confirmationState: (ctx, a) => { const x = aNoter(project(ctx).id, a); return `${x.f.id}:${x.f.version}:${JSON.stringify(x.agir)}`; },
  preview: (ctx, a) => aNoter(project(ctx).id, a).dit,
  run: (ctx, a) => {
    const p = project(ctx), x = aNoter(p.id, a), id = modifier(p.id, action.parse(x.agir)), v = voirLeDocument(p.id, id)!, g = lecture(p.id);
    return { ok: true, summary: `${x.dit}.`, data: court(v, g.jour), changes: [{ module: "gestion", object: x.v.numero, summary: x.dit, after: v.etat, verified: true }], hint: a.quoi === "accepte" ? "Pour la suite : un acompte ou la facture se crée dans Gestion, sur ce devis. Propose-lui de caler la date du travail." : undefined };
  },
};

// ------------------------------------------------------------------------------------------------ ce qu'il dit d'une personne
const carnetArgs = z.object({ id: cle.optional(), avisRecu: z.boolean().optional(), nePlusContacter: z.boolean().optional(), pasCetteFois: z.enum(["avis", "relance"]).optional(), lienAvis: mot(600).optional() }).strict()
  .refine((a) => a.lienAvis || (a.id && (a.avisRecu !== undefined || a.nePlusContacter !== undefined || a.pasCetteFois)), "Il faut l'id d'une personne et ce qu'il en dit, ou le lien de ses avis.");
const carnetNoter: AgentTool<z.infer<typeof carnetArgs>> = {
  name: "carnet.noter", module: "gestion", kind: "write", needsProject: true, natif: true,
  description: "Note dans son carnet ce qu'il dit d'une personne : elle a laissé un avis, elle ne veut plus de messages, ne pas lui écrire cette fois. Garde aussi le lien où l'on laisse un avis sur sa fiche Google. Se reprend.",
  args: carnetArgs,
  run: (ctx, a) => {
    const p = project(ctx), dit: string[] = [];
    const sansAvis = a.lienAvis ? avisInterdits(p.id) : null;
    if (sansAvis) return { ok: false, internal: true, summary: `Pas de demande d'avis pour lui : ${sansAvis}.`, hint: "Dis-le-lui simplement. Répondre aux avis qu'il reçoit reste possible (google.avis), sans jamais confirmer que la personne est venue." };
    if (a.lienAvis) {
      // Un lien d'avis inventé enverrait ses clients chez un autre : il vient de lui, à la lettre.
      if (!entendu(ctx.conversationId)?.texte.includes(enPlat(a.lienAvis.replace(/^https?:\/\//i, "").trim()))) return { ok: false, internal: true, summary: "Ce lien n'est pas écrit dans ses messages : il vient de lui, jamais de toi.", hint: "Demande-le-lui : sur sa fiche Google, « Voir les avis », « Partager », « Copier », puis il le colle ici." };
      const defaut = defautDuLienDAvis(a.lienAvis);
      if (defaut) return { ok: false, internal: true, summary: `Lien refusé : ${defaut}`, hint: "Dis-lui en une phrase où trouver le bon." };
      garderLeLienDAvis(p.id, a.lienAvis);
      dit.push(L("Le lien où l'on te laisse un avis est gardé.", "The link to leave you a review is saved."));
    }
    const c = a.id ? lecture(p.id).clients.find((x) => x.id === a.id) : undefined;
    if (a.id && !c) return { ok: false, summary: L("Cette personne n'est pas dans ton carnet.", "This person isn't in your contacts."), hint: "Relis gestion.lire (quoi:\"clients\") pour avoir le bon identifiant." };
    if (c && a.avisRecu !== undefined) { marquerAvisRecu(p.id, c.id, a.avisRecu); dit.push(a.avisRecu ? L(`${c.valeur.nom} a laissé un avis : noté.`, `${c.valeur.nom} left a review: noted.`) : L(`${c.valeur.nom} : avis pas encore reçu.`, `${c.valeur.nom}: review not received yet.`)); }
    if (c && a.nePlusContacter !== undefined) { (a.nePlusContacter ? refuse : leverLeRefus)(p.id, c.id); dit.push(a.nePlusContacter ? L(`${c.valeur.nom} ne recevra plus de messages.`, `${c.valeur.nom} won't be contacted any more.`) : L(`On peut de nouveau écrire à ${c.valeur.nom}.`, `${c.valeur.nom} can be contacted again.`)); }
    if (c && a.pasCetteFois) { ecarter(p.id, c.id, a.pasCetteFois); dit.push(L(`${c.valeur.nom} : pas cette fois.`, `${c.valeur.nom}: not this time.`)); }
    return { ok: true, summary: dit.join(" "), data: { ...(c ? { client: leClient(lecture(p.id).clients.find((x) => x.id === c.id)!) } : {}), ...(a.lienAvis ? { lienAvis: lienDAvis(p.id) } : {}) }, changes: [{ module: "gestion", object: c?.valeur.nom ?? L("tes avis Google", "your Google reviews"), summary: dit.join(" "), verified: true }] };
  },
};

// ------------------------------------------------------------------------------------------------ garder un calcul de prix
const prixGarder: AgentTool<DonneesDePrix> = {
  name: "prix.garder", module: "gestion", kind: "write", needsProject: true, natif: true,
  description: "Garde un calcul de prix dans ses marges (Gestion) : ses coûts n'auront plus à être redits. Mêmes informations que prix.calculer.",
  args: prixArgs,
  run: (ctx, a) => {
    const p = project(ctx), h = hypotheseDe(p, a);
    if (h.prix === undefined) return { ok: false, summary: L("Il manque le prix de vente : sans lui, il n'y a rien à garder.", "The selling price is missing."), hint: "Demande-lui le prix qu'il pratique ou qu'il imagine." };
    modifier(p.id, action.parse({ op: "marge", id: h.fiche?.id ?? crypto.randomUUID(), version: h.fiche?.version ?? 0, valeur: { ...h.valeur, nom: h.valeur.nom.slice(0, 240) } }));
    const r = prixJuste(p, a);
    return { ok: true, summary: L(`Calcul gardé pour « ${r.nom} ».`, `Calculation saved for “${r.nom}”.`), data: r, changes: [{ module: "gestion", object: r.nom, summary: L("calcul de prix gardé", "price calculation saved"), after: r.parVente?.reste ?? null, verified: true }], hint: "Il le retrouve dans Gestion, à « Marges », où il peut changer chaque chiffre." };
  },
};

export const gestionTools: AgentTool[] = [gestionLire, gestionPreparer, gestionFiche as AgentTool, gestionNoter, carnetNoter as AgentTool, prixGarder];
export { lienDuDocument };
