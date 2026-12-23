/**
 * LE PLAN DU MOIS (engagement 15) : trois à six actions concrètes, lues dans l'état réel de son projet, pour atteindre l'objectif
 * qu'il a fixé. Chacune a son geste (l'onglet à ouvrir, ou la demande prête pour SINA) et se coche toute seule quand ses vraies
 * données montrent qu'elle est faite. Une action que rien ne permettrait de vérifier n'y est pas, ni celle qui ne sert à rien pour
 * lui : un devis à relancer n'apparaît que s'il en a un qui dort.
 *
 * Le plan se fait une fois, quand il fixe ou change son objectif : il ne bouge plus d'un matin à l'autre. Ce qui a changé depuis
 * (une demande arrivée, un nouveau devis qui attend) se dit chaque jour dans « Le plus utile maintenant » (choses-a-faire.ts).
 * Aucun appel à l'IA.
 */
import { all, one } from "../db";
import { argentQuiDort } from "../gestion/brouillon";
import { suivi as suiviDuDocument, type DocumentCommercial } from "../gestion/modele";
import { chiffres as chiffresDeGestion } from "../gestion/store";
import { L } from "../i18n-server";
import { contenusDuProjet } from "../metier-du-projet";
import { projectPlan } from "../project-billing";
import { PLANS } from "../plans";
import { listProducts, type StudioProduct } from "../products/catalog";
import { manquePourVendre } from "../products/infos-obligatoires";
import { currentTheme, type Project } from "../projects";
import { siteEnLigneAJour } from "../sites/a-jour";
import { sitesDomain } from "../sites/host-match";
import { siteRequests } from "../sites/requests";
import { livePublication } from "../sites/store";
import { publicationsDatees, readCalendar } from "../syna-agent/calendar";
import { loadShopOffers } from "../syna-agent/product-features";
import { avisInterdits } from "./avis-interdits";
import { leBonMoment } from "./bon-moment";
import { carnet, peutRecevoir } from "./carnet";
import { messagesPrets } from "./messages";
import { bornesDuMois, dernierJour, jourDe, jourEnClair, moisDe, JOUR } from "./mois";
import type { But } from "./objectif";
import { suiviAllume } from "./reglages";

/** Ce qui est gardé d'une action : son repère au moment où elle est entrée dans le plan, et le jour où elle a été vue faite. */
export type ActionGardee = { cle: string; depuis: number; /** Ce qu'elle vise (devis, produits, personnes…), par identifiant. */ ids?: string[]; /** Combien il en faut ; pour des devis ou des factures, le montant en jeu ce jour-là, en centimes. */ n?: number; /** Publications : combien par semaine. */ semaine?: number; faitLe?: number };
export type ActionVue = {
  cle: string; texte: string; /** En deux mots, pour le point du mois. */ court: string; onglet: string | null; demande: string;
  /** passe : elle n'est plus d'actualité (un devis refusé, un produit retiré) ; elle ne compte ni pour ni contre lui. */
  etat: "a_faire" | "fait" | "passe"; /** « 1 sur 3 » */ suivi: string | null;
};

const sans = <T,>(f: () => T, sinon: T): T => { try { return f(); } catch { return sinon; } };
/** Ce que les actions lisent, une seule fois par passage. */
function contexte(p: Project, at: number) {
  const tz = p.settings.timezone || "Europe/Paris", month = moisDe(at, tz), une = <T,>(f: () => T) => { let vu = false, v: T; return () => { if (!vu) { v = f(); vu = true; } return v; }; };
  return {
    p, at, tz, month, ymd: jourDe(at, tz), fin: dernierJour(month), services: p.business === "services", forfait: (() => { const x = projectPlan(p.id); return x ? PLANS[x] : null; })(),
    enLigne: une(() => sans(() => !!livePublication(p.id), false)),
    docs: une(() => sans(() => new Map(chiffresDeGestion(p.id).documents.map((d) => [d.id, d.valeur] as const)), new Map<string, DocumentCommercial>())),
    dort: une(() => sans(() => argentQuiDort(p.id, jourDe(at, tz)), { retard: [], dort: [], accepte: [] } as ReturnType<typeof argentQuiDort>)),
    demandes: une(() => (suiviAllume("demandes") ? sans(() => siteRequests(p.id), []) : [])),
    gens: une(() => sans(() => carnet(p.id), [])),
    avis: une(() => sans(() => leBonMoment(p.id, at).avis, [])),
    produits: une(() => (p.business === "services" ? [] : sans(() => listProducts(p.id), []))),
    metier: une(() => sans(() => contenusDuProjet(p, sans(() => currentTheme(p.id)?.spec.direction ?? null, null)), { biens: false, carte: false, realisations: false })),
  };
}
type C = ReturnType<typeof contexte>;
type Repere = Pick<ActionGardee, "ids" | "n" | "semaine">;
type Etat = { etat: ActionVue["etat"]; fait?: number; sur?: number; suivi?: string | null };
type Action = {
  cle: string;
  /** Pour quels buts elle sert, et son rang (le plus petit passe devant). */
  sert: Partial<Record<But, number>>;
  /** `large` : il faut encore une action pour en avoir trois ; ce qui a déjà été fait ce mois-ci peut se refaire. */
  trouver: (c: C, but: But, large: boolean) => Repere | null;
  dire: (c: C, a: ActionGardee) => { texte: string; court: string; onglet: string | null; demande: string };
  lire: (c: C, a: ActionGardee) => Etat;
};

const n = (a: ActionGardee) => a.ids?.length ?? 0;
const euros = (centimes: number) => new Intl.NumberFormat(L("fr-FR", "en-IE"), { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(centimes / 100);
const compte = (fait: number, sur: number): Etat => ({ etat: fait >= sur ? "fait" : "a_faire", fait, sur });
const depuis = (table: string, ou: string, ...x: unknown[]) => sans(() => one<{ n: number }>(`SELECT COUNT(*) n FROM ${table} WHERE ${ou}`, ...x)?.n ?? 0, 0);
const existe = (t: string) => !!one("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", t);
/** Des documents à régler : ceux qui ne demandent plus rien, et ceux qui ne le demanderont plus jamais. */
function documents(c: C, a: ActionGardee, regle: (d: DocumentCommercial) => boolean, perdu: (d: DocumentCommercial) => boolean = () => false): Etat {
  const l = (a.ids ?? []).map((x) => c.docs().get(x)), ok = l.filter((d) => d && regle(d)).length, partis = l.filter((d) => !d || (!regle(d) && perdu(d))).length;
  return ok + partis < l.length ? { etat: "a_faire", fait: ok, sur: l.length } : { etat: ok ? "fait" : "passe", fait: ok, sur: l.length };
}
/** Ce qui est en jeu se retient le jour où l'action entre dans le plan : une facture payée ne vaut pas « 0 € à récupérer ». */
const lesDocuments = (l: { id: string; reste: number; total: number }[], quoi: "reste" | "total"): Repere | null => (l.length ? { ids: l.map((d) => d.id), n: l.reduce((s, d) => s + d[quoi], 0) } : null);
const relanceDepuis = (c: C, d: DocumentCommercial, at: number) => (d.relances ?? []).some((r) => r.le >= jourDe(at, c.tz));
const epuise = (x: StudioProduct) => x.status === "active" && x.variants.length > 0 && x.variants.every((v) => v.stock != null && v.stock <= 0 && v.stockPolicy === "deny");
const incomplet = (x: StudioProduct) => x.status === "active" && sans(() => manquePourVendre(x.data).length > 0, false);
/** Les publications parues ce mois-ci : la même déclinée sur deux réseaux n'en est qu'une. */
const parues = (c: C, a: number, b: number) => sans(() => one<{ n: number }>("SELECT COUNT(DISTINCT COALESCE(group_id,id)) n FROM posts WHERE project_id=? AND status='published' AND published_at>=? AND published_at<?", c.p.id, a, b)?.n ?? 0, 0);
/** Celles qui ont déjà leur jour d'ici la fin du mois, dans le calendrier de SINA ou datées par lui. */
function prevues(c: C): number {
  const cases = (sans(() => readCalendar(c.p.id), null)?.entries ?? []).filter((e) => e.kind === "publication" && e.status === "a_publier").map((e) => ({ ymd: e.ymd, unite: e.unit }));
  const siennes = sans(() => publicationsDatees(c.p.id, c.tz, undefined, c.at), []).map((x) => ({ ymd: x.ymd, unite: x.unite }));
  return new Set([...cases, ...siennes].filter((x) => x.ymd >= c.ymd && x.ymd <= c.fin).map((x) => x.unite)).size;
}
/** Trois par semaine, ou son rythme du dernier mois s'il fait déjà mieux ; jamais plus que ce que son forfait permet. */
export const parSemaine = (parues28: number, parJour: number) => Math.min(7 * Math.max(1, parJour), Math.max(3, Math.round(parues28 / 4)));

const ACTIONS: Action[] = [
  {
    cle: "en-ligne", sert: { demandes: 1, "rendez-vous": 1, argent: 5 },
    trouver: (c) => (c.services && sitesDomain() && !c.enLigne() && sans(() => !!currentTheme(c.p.id), false) ? {} : null),
    dire: () => ({ texte: L("Mets ton site en ligne : tant qu'il ne l'est pas, personne ne peut t'écrire ni réserver.", "Put your site online: until it is, nobody can write to you or book."), court: L("le site mis en ligne", "putting the site online"), onglet: "boutique", demande: L("Aide-moi à mettre mon site en ligne.", "Help me put my site online.") }),
    lire: (c) => ({ etat: c.enLigne() ? "fait" : "a_faire" }),
  },
  {
    cle: "retard", sert: { argent: 1 },
    trouver: (c) => lesDocuments(c.dort().retard, "reste"),
    dire: (_c, a) => ({ texte: n(a) > 1 ? L(`Récupère ce qu'on te doit déjà : ${n(a)} factures en retard, ${euros(a.n ?? 0)}.`, `Collect what you're already owed: ${n(a)} overdue invoices, ${euros(a.n ?? 0)}.`) : L(`Récupère ce qu'on te doit déjà : une facture en retard, ${euros(a.n ?? 0)}.`, `Collect what you're already owed: one overdue invoice, ${euros(a.n ?? 0)}.`), court: L("les factures en retard encaissées", "collecting overdue invoices"), onglet: "gestion?vue=documents", demande: L("Prépare une relance pour mes factures en retard.", "Prepare a reminder for my overdue invoices.") }),
    lire: (c, a) => documents(c, a, (d) => suiviDuDocument(d, c.ymd).reste === 0),
  },
  {
    cle: "accepte", sert: { argent: 2 },
    trouver: (c) => lesDocuments(c.dort().accepte, "total"),
    dire: (_c, a) => ({ texte: n(a) > 1 ? L(`Envoie la facture de tes ${n(a)} devis acceptés : ${euros(a.n ?? 0)}.`, `Send the invoice for your ${n(a)} accepted quotes: ${euros(a.n ?? 0)}.`) : L(`Envoie la facture de ton devis accepté : ${euros(a.n ?? 0)}.`, `Send the invoice for your accepted quote: ${euros(a.n ?? 0)}.`), court: L("les devis acceptés facturés", "invoicing accepted quotes"), onglet: "gestion?vue=documents", demande: L("Prépare la facture de mes devis acceptés.", "Prepare the invoice for my accepted quotes.") }),
    lire: (c, a) => documents(c, a, (d) => !!d.suite),
  },
  {
    cle: "dort", sert: { argent: 3, "rendez-vous": 9 },
    trouver: (c) => lesDocuments(c.dort().dort, "total"),
    dire: (_c, a) => ({ texte: n(a) > 1 ? L(`Relance tes ${n(a)} devis restés sans réponse : ${euros(a.n ?? 0)} en jeu.`, `Follow up on your ${n(a)} unanswered quotes: ${euros(a.n ?? 0)} at stake.`) : L(`Relance ton devis resté sans réponse : ${euros(a.n ?? 0)} en jeu.`, `Follow up on your unanswered quote: ${euros(a.n ?? 0)} at stake.`), court: L("les devis sans réponse relancés", "following up on unanswered quotes"), onglet: "gestion?vue=documents", demande: L("Prépare une relance pour mes devis restés sans réponse.", "Prepare a reminder for my unanswered quotes.") }),
    lire: (c, a) => documents(c, a, (d) => !["ouvert", "expire"].includes(suiviDuDocument(d, c.ymd).statut) || relanceDepuis(c, d, a.depuis), (d) => suiviDuDocument(d, c.ymd).statut === "expire"),
  },
  {
    cle: "repondre", sert: { "rendez-vous": 2, commandes: 4, argent: 4 },
    trouver: (c) => { const l = c.demandes().filter((r) => !r.handled_at).slice(0, 12); return l.length ? { ids: l.map((r) => r.id) } : null; },
    dire: (_c, a) => ({ texte: n(a) > 1 ? L(`Réponds aux ${n(a)} personnes qui t'ont écrit : ce sont tes ventes les plus proches.`, `Answer the ${n(a)} people who wrote to you: they're your closest sales.`) : L("Réponds à la personne qui t'a écrit : c'est ta vente la plus proche.", "Answer the person who wrote to you: they're your closest sale."), court: L("les demandes reçues traitées", "answering requests"), onglet: "gestion?vue=demandes", demande: L("Prépare-moi une réponse pour chaque demande reçue par mon site.", "Prepare an answer to each request my site received.") }),
    lire: (c, a) => compte((a.ids ?? []).filter((x) => { const r = c.demandes().find((y) => y.id === x); return !r || !!r.handled_at; }).length, n(a)),
  },
  {
    cle: "publications", sert: { commandes: 1, demandes: 2, "rendez-vous": 3, argent: 6 },
    trouver: (c) => {
      const semaine = parSemaine(parues(c, c.at - 28 * JOUR, c.at), c.forfait?.postsPerDay ?? 1), jours = Number(c.fin.slice(8)) - Number(c.ymd.slice(8)) + 1, reste = Math.min(jours, Math.ceil((semaine * jours) / 7));
      return { semaine, n: parues(c, ...bornesDuMois(c.month, c.tz)) + reste };
    },
    dire: (c, a) => ({
      texte: L(`Publie ${a.semaine} fois par semaine jusqu'au ${jourEnClair(c.fin)}, soit ${a.n} publication(s) dans le mois.`, `Post ${a.semaine} times a week until ${jourEnClair(c.fin)}, i.e. ${a.n} post(s) in the month.`), court: L(`${a.n} publication(s) dans le mois`, `${a.n} post(s) in the month`), onglet: "calendrier",
      demande: L(`Prépare mes publications jusqu'au ${jourEnClair(c.fin)} : ${a.semaine} par semaine, pour atteindre mon objectif du mois.`, `Prepare my posts until ${jourEnClair(c.fin)}: ${a.semaine} a week, to reach my monthly goal.`),
    }),
    lire: (c, a) => {
      const faites = parues(c, ...bornesDuMois(c.month, c.tz)), pretes = prevues(c), sur = a.n ?? 1;
      return { ...compte(faites, sur), suivi: faites >= sur ? null : pretes ? L(`${faites} parue(s), ${pretes} prête(s) dans le calendrier`, `${faites} posted, ${pretes} ready in the calendar`) : L(`${faites} parue(s) sur ${sur}`, `${faites} of ${sur} posted`) };
    },
  },
  {
    cle: "offre", sert: { commandes: 2, argent: 7 },
    trouver: (c) => (!c.services && c.produits().some((x) => x.status === "active") && !offrePosee(c) ? {} : null),
    dire: () => ({ texte: L("Mets une offre en avant : un lot, un petit plus, ou la livraison offerte à partir d'un montant.", "Put an offer forward: a bundle, a little extra, or free delivery from a certain amount."), court: L("une offre mise en avant", "putting an offer forward"), onglet: null, demande: L("Propose-moi une offre qui donne envie d'en prendre plus, sans que j'y perde de l'argent.", "Suggest an offer that makes people want more, without me losing money.") }),
    lire: (c) => ({ etat: offrePosee(c) ? "fait" : "a_faire" }),
  },
  {
    cle: "fiches", sert: { commandes: 3 },
    trouver: (c) => { const l = c.produits().filter(incomplet); return l.length ? { ids: l.map((x) => x.id) } : null; },
    dire: (c, a) => ({ texte: n(a) > 1 ? L(`Complète les informations obligatoires de ${n(a)} produits : la loi les demande avant de vendre.`, `Complete the required details of ${n(a)} products: the law asks for them before selling.`) : L(`Complète les informations obligatoires de « ${nomDe(c, a.ids![0])} » : la loi les demande avant de vendre.`, `Complete the required details of “${nomDe(c, a.ids![0])}”: the law asks for them before selling.`), court: L("les informations obligatoires des produits", "completing required product details"), onglet: "catalogue", demande: L("Aide-moi à compléter les informations obligatoires de mes produits.", "Help me complete the required details of my products.") }),
    lire: (c, a) => compte((a.ids ?? []).filter((x) => { const y = c.produits().find((z) => z.id === x); return !y || !incomplet(y); }).length, n(a)),
  },
  {
    cle: "stock", sert: { commandes: 3.5 },
    trouver: (c) => { const l = c.produits().filter(epuise); return l.length ? { ids: l.map((x) => x.id) } : null; },
    dire: (c, a) => ({ texte: n(a) > 1 ? L(`${n(a)} produits sont en rupture : remets-les en stock, ou retire-les de la vente en attendant.`, `${n(a)} products are out of stock: restock them, or take them off sale meanwhile.`) : L(`« ${nomDe(c, a.ids![0])} » est en rupture : remets-le en stock, ou retire-le de la vente en attendant.`, `“${nomDe(c, a.ids![0])}” is out of stock: restock it, or take it off sale meanwhile.`), court: L("les ruptures de stock réglées", "fixing out-of-stock products"), onglet: "catalogue", demande: L("J'ai des produits en rupture : aide-moi à décider quoi remettre en stock et quoi retirer.", "Some products are out of stock: help me decide what to restock and what to take off sale.") }),
    lire: (c, a) => compte((a.ids ?? []).filter((x) => { const y = c.produits().find((z) => z.id === x); return !y || !epuise(y); }).length, n(a)),
  },
  {
    cle: "biens", sert: { demandes: 3 },
    trouver: (c) => { const l = c.metier().biens ? sans(() => all<{ id: string }>("SELECT id FROM biens WHERE project_id=? AND status='draft' ORDER BY position LIMIT 12", c.p.id), []) : []; return l.length ? { ids: l.map((x) => x.id) } : null; },
    dire: (_c, a) => ({ texte: n(a) > 1 ? L(`Publie tes ${n(a)} biens encore en brouillon : personne ne peut les demander.`, `Publish your ${n(a)} properties still in draft: nobody can ask about them.`) : L("Publie ton bien encore en brouillon : personne ne peut le demander.", "Publish your property still in draft: nobody can ask about it."), court: L("les biens en brouillon publiés", "publishing draft properties"), onglet: "biens", demande: L("Dis-moi ce qui manque à mes biens en brouillon pour les publier.", "Tell me what my draft properties still need before they can be published.") }),
    lire: (c, a) => compte(n(a) - sans(() => all<{ id: string }>("SELECT id FROM biens WHERE project_id=? AND status='draft'", c.p.id).filter((x) => a.ids!.includes(x.id)).length, 0), n(a)),
  },
  {
    cle: "realisation", sert: { demandes: 4, "rendez-vous": 7 },
    trouver: (c) => (c.metier().realisations && !(existe("realisations") && depuis("realisations", "project_id=? AND published_at>=?", c.p.id, c.at - 30 * JOUR)) ? {} : null),
    dire: () => ({ texte: L("Montre un travail terminé sur ton site : deux photos et une phrase, je mets le reste en forme.", "Show a finished job on your site: two photos and a sentence, I'll shape the rest."), court: L("un travail terminé montré sur le site", "showing a finished job on the site"), onglet: "realisations", demande: L("J'ai terminé un travail : je t'envoie les photos et ce qu'on m'avait demandé. Ajoute-le à mes réalisations.", "I finished a job: I'm sending you the photos and what I was asked for. Add it to my projects.") }),
    lire: (c, a) => ({ etat: existe("realisations") && depuis("realisations", "project_id=? AND published_at>=?", c.p.id, a.depuis) ? "fait" : "a_faire" }),
  },
  {
    cle: "avis", sert: { demandes: 5, commandes: 5, "rendez-vous": 5, argent: 8 },
    // Les mêmes personnes que dans son carnet : servies, pas encore sollicitées, jamais dans un métier où un avis ne se demande pas.
    trouver: (c) => { const l = c.avis().slice(0, 5); return l.length ? { ids: l.map((o) => o.ficheId) } : null; },
    dire: (_c, a) => ({ texte: n(a) > 1 ? L(`Demande un avis à tes ${n(a)} derniers clients : les suivants les liront avant de te choisir.`, `Ask your last ${n(a)} customers for a review: the next ones will read them before choosing you.`) : L("Demande un avis à ton dernier client : les suivants le liront avant de te choisir.", "Ask your latest customer for a review: the next ones will read it before choosing you."), court: L("les avis demandés", "asking for reviews"), onglet: "gestion?vue=clients", demande: L("Prépare une demande d'avis pour mes derniers clients.", "Prepare a review request for my latest customers.") }),
    lire: (c, a) => (avisInterdits(c.p.id) ? { etat: "passe" } : compte((a.ids ?? []).filter((x) => { const f = c.gens().find((y) => y.id === x); return !f || !!f.avis_demande_at || !!f.avis_recu_at || !!f.refus_at; }).length, n(a))),
  },
  {
    cle: "nouvelles", sert: { "rendez-vous": 4, commandes: 6, argent: 9, demandes: 8 },
    trouver: (c) => { const l = c.gens().filter((f) => c.at - f.dernier_contact_at > 30 * JOUR && peutRecevoir(f, "offre", { semblable: true, at: c.at }).oui).slice(0, 5); return l.length ? { ids: l.map((f) => f.id) } : null; },
    dire: (_c, a) => ({ texte: n(a) > 1 ? L(`Donne de tes nouvelles à ${n(a)} anciens clients : je prépare le message, tu l'envoies.`, `Get back in touch with ${n(a)} past customers: I prepare the message, you send it.`) : L("Donne de tes nouvelles à un ancien client : je prépare le message, tu l'envoies.", "Get back in touch with a past customer: I prepare the message, you send it."), court: L("les anciens clients recontactés", "getting back in touch with past customers"), onglet: "gestion?vue=clients", demande: L("Prépare un message pour donner de mes nouvelles à mes anciens clients.", "Prepare a message to get back in touch with my past customers.") }),
    lire: (c, a) => compte(new Set(ecrits(c, a.depuis).filter((m) => m.cibleId && a.ids!.includes(m.cibleId)).map((m) => m.cibleId)).size, n(a)),
  },
  {
    cle: "a-jour", sert: { demandes: 6, "rendez-vous": 6 },
    // Un site refait qui attend son avis ne se « met pas à jour » : il se valide d'abord.
    trouver: (c) => (c.enLigne() && sans(() => { const e = siteEnLigneAJour(c.p.id); return !e.aJour && !e.aValider; }, false) ? {} : null),
    dire: () => ({ texte: L("Mets tes derniers changements en ligne : tes visiteurs voient encore l'ancienne version de ton site.", "Put your latest changes online: your visitors still see the old version of your site."), court: L("les derniers changements mis en ligne", "putting the latest changes online"), onglet: "boutique", demande: L("Mets mon site en ligne à jour.", "Update my live site.") }),
    lire: (c) => ({ etat: sans(() => siteEnLigneAJour(c.p.id).aJour, false) ? "fait" : "a_faire" }),
  },
  {
    cle: "article", sert: { demandes: 7, commandes: 8, "rendez-vous": 8, argent: 11 },
    trouver: (c, _but, large) => (c.forfait?.blog && (large || !depuis("blog_articles", "project_id=? AND deleted_at IS NULL AND status!='draft' AND created_at>=?", c.p.id, c.at - 30 * JOUR)) ? { ids: articles(c) } : null),
    dire: () => ({ texte: L("Publie un article sur une question que tes clients posent, pour être trouvé sur Google.", "Publish an article on a question your customers ask, to be found on Google."), court: L("un article publié", "publishing an article"), onglet: "blog", demande: L("Propose-moi trois sujets d'articles pour être trouvé sur Google.", "Suggest three article topics to be found on Google.") }),
    lire: (c, a) => ({ etat: articles(c).some((x) => !a.ids?.includes(x)) ? "fait" : "a_faire" }),
  },
  {
    cle: "photos", sert: { demandes: 9, commandes: 7, "rendez-vous": 10, argent: 12 },
    trouver: (c, _but, large) => (large || depuis("assets", PHOTOS, c.p.id, c.at - 30 * JOUR) < 3 ? { n: 3 } : null),
    dire: (c) => ({ texte: c.services ? L("Envoie-moi trois nouvelles photos de ton travail : elles nourrissent tes publications et ton site.", "Send me three new photos of your work: they feed your posts and your site.") : L("Envoie-moi trois nouvelles photos de tes produits : elles nourrissent tes publications et ta boutique.", "Send me three new photos of your products: they feed your posts and your store."), court: L("trois nouvelles photos envoyées", "sending three new photos"), onglet: "images", demande: L("Je t'envoie de nouvelles photos : dis-moi ce qu'on peut en faire.", "I'm sending you new photos: tell me what we can do with them.") }),
    lire: (c, a) => compte(depuis("assets", PHOTOS, c.p.id, a.depuis), a.n ?? 3),
  },
  {
    cle: "annonce", sert: { demandes: 10, commandes: 10, "rendez-vous": 11, argent: 13 },
    trouver: (c, _but, large) => (large || !ecrits(c, c.at - 60 * JOUR).length ? {} : null),
    dire: (c) => ({ texte: c.enLigne() ? L("Annonce ton site autour de toi : un message à tes proches et à ceux qui te connaissent déjà.", "Tell people around you about your site: a message to your friends, family and those who already know you.") : c.services ? L("Dis autour de toi que tu prends de nouveaux clients : un message à tes proches et à ceux qui te connaissent déjà.", "Tell people around you that you're taking on new customers: a message to your friends, family and those who already know you.") : L("Parle de ta boutique autour de toi : un message à tes proches et à ceux qui te connaissent déjà.", "Tell people around you about your store: a message to your friends, family and those who already know you."), court: L("un message à ceux qui te connaissent", "a message to those who know you"), onglet: null, demande: L("Écris-moi un petit message pour parler de ce que je fais à mes proches et à ceux qui me connaissent.", "Write me a short message to tell friends, family and people who know me about what I do.") }),
    lire: (c, a) => ({ etat: ecrits(c, a.depuis).length ? "fait" : "a_faire" }),
  },
  {
    cle: "video", sert: { demandes: 11, commandes: 9, "rendez-vous": 12, argent: 14 },
    trouver: (c) => (!depuis("assets", VIDEOS, c.p.id, c.at - 30 * JOUR) && depuis("assets", PHOTOS, c.p.id, 0) >= 3 ? {} : null),
    dire: () => ({ texte: L("Monte une petite vidéo avec tes photos : c'est gratuit, et ça change d'une image fixe.", "Make a short video with your photos: it's free, and a change from a still picture."), court: L("une petite vidéo montée", "making a short video"), onglet: "videos", demande: L("Monte une petite vidéo avec mes photos.", "Make a short video with my photos.") }),
    lire: (c, a) => ({ etat: depuis("assets", VIDEOS, c.p.id, a.depuis) ? "fait" : "a_faire" }),
  },
];
const PHOTOS = "project_id=? AND kind='image' AND origin='upload' AND deleted_at IS NULL AND created_at>=?", VIDEOS = "project_id=? AND kind='video' AND deleted_at IS NULL AND created_at>=?";
const nomDe = (c: C, id: string) => c.produits().find((x) => x.id === id)?.data.title ?? "";
const articles = (c: C) => sans(() => all<{ id: string }>("SELECT id FROM blog_articles WHERE project_id=? AND deleted_at IS NULL AND status!='draft'", c.p.id).map((x) => x.id), []);
/** Les messages qu'il a lui-même envoyés à des clients ou à ses proches depuis ce moment-là. */
const ecrits = (c: C, at: number) => sans(() => messagesPrets(c.p.id).filter((m) => (m.pour === "client" || m.pour === "autre") && (m.envoyeLe ?? 0) >= at), []);
/** Une offre que ses acheteurs voient : lot, pack, cadeau, ou une promotion encore en cours. */
function offrePosee(c: C): boolean {
  const o = sans(() => loadShopOffers(c.p.id), null);
  return !!o && !!(o.quantity || o.bundle || o.gifts?.length || o.packs?.length || (o.promo && o.promo.endsAt > c.at));
}

/**
 * Ce que « Le plus utile maintenant » dirait aussi (choses-a-faire.ts) : écrit une seule fois à l'écran, dans son plan. Une personne
 * qui attend sa réponse et l'argent qu'on lui doit restent toujours dans la journée : leur compte peut avoir changé.
 */
export const DANS_LA_JOURNEE: Record<string, string> = { "en-ligne": "en-ligne", publications: "vide", fiches: "produits", avis: "avis" };

export const MAX_ACTIONS = 6, ACTIONS_PAR_MOIS = 5, MIN_ACTIONS = 3;
const ACTION = new Map(ACTIONS.map((a) => [a.cle, a]));
/**
 * Le plan pour ce but : ce qui est déjà fait dans le plan d'avant y reste, coché ; puis les actions qui ont un sens aujourd'hui, les
 * plus utiles d'abord. Cinq d'ordinaire, six au plus.
 */
export function planDuMois(p: Project, but: But, at: number, avant: ActionGardee[] = []): ActionGardee[] {
  const c = contexte(p, at), faites = avant.filter((a) => a.faitLe && ACTION.get(a.cle)?.sert[but]).slice(0, MAX_ACTIONS - 1), deja = new Set(faites.map((a) => a.cle));
  const choix = ACTIONS.filter((a) => a.sert[but] !== undefined && !deja.has(a.cle)).sort((a, b) => a.sert[but]! - b.sert[but]!);
  const neuves: ActionGardee[] = [], place = Math.min(MAX_ACTIONS - faites.length, Math.max(ACTIONS_PAR_MOIS - faites.length, MIN_ACTIONS));
  for (const a of choix) {
    if (neuves.length >= place) break;
    const repere = sans(() => a.trouver(c, but, false), null);
    if (repere) neuves.push({ cle: a.cle, depuis: avant.find((x) => x.cle === a.cle)?.depuis ?? at, ...repere });
  }
  // Tout est déjà en ordre chez lui : un plan a quand même trois actions, prises dans ce qui peut toujours se refaire.
  for (const a of choix) {
    if (faites.length + neuves.length >= MIN_ACTIONS) break;
    const repere = neuves.some((x) => x.cle === a.cle) ? null : sans(() => a.trouver(c, but, true), null);
    if (repere) neuves.push({ cle: a.cle, depuis: at, ...repere });
  }
  return [...faites, ...neuves];
}

/** Le plan relu aujourd'hui : ce que chaque action demande, où elle en est, et le plan à garder (une action vue faite le reste). */
export function lirePlan(p: Project, plan: ActionGardee[], at: number): { vues: ActionVue[]; plan: ActionGardee[] } {
  const c = contexte(p, at), vues: ActionVue[] = [], garde: ActionGardee[] = [];
  for (const a of plan) {
    const def = ACTION.get(a.cle);
    if (!def) continue;
    const e: Etat = a.faitLe ? { etat: "fait" } : sans(() => def.lire(c, a), { etat: "a_faire" } as Etat), dit = sans(() => def.dire(c, a), null);
    if (!dit) continue;
    garde.push(e.etat === "fait" && !a.faitLe ? { ...a, faitLe: at } : a);
    vues.push({ cle: a.cle, ...dit, etat: e.etat, suivi: e.etat !== "a_faire" ? null : e.suivi !== undefined ? e.suivi : e.sur && e.sur > 1 ? L(`${e.fait} sur ${e.sur}`, `${e.fait} of ${e.sur}`) : null });
  }
  return { vues, plan: garde };
}
