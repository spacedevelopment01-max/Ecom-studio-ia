/**
 * LES CHOSES LES PLUS UTILES À FAIRE (22 décembre 2026), trouvées par le code dans son vrai projet : aucun appel à l'IA, rien
 * d'inventé. Dans l'ordre de ce qui se perd si on attend : quelqu'un qui lui écrit, l'argent qu'on lui doit, une erreur que ses
 * clients lisent, une vitrine fermée ou vide, puis ce qui se prépare. Dites par SINA (elle le tutoie) ; chacune s'ouvre d'un
 * geste : le bon onglet, ou la demande déjà écrite pour elle.
 */
import { questionsSansReponse } from "../suivi/assistante";
import { formatInTimeZone } from "date-fns-tz";
import { now, one } from "../db";
import { euros } from "../gestion/marges";
import { argentQuiDort } from "../gestion/brouillon";
import { L } from "../i18n-server";
import { listProducts } from "../products/catalog";
import { manquePourVendre } from "../products/infos-obligatoires";
import { currentTheme, type Project } from "../projects";
import { declarationsARegler } from "../sites/declarations";
import { sitesDomain } from "../sites/host-match";
import { siteRequests } from "../sites/requests";
import { ferieADecider } from "../rendez-vous";
import { ferieDit } from "../jours-feries";
import { changementsGoogle } from "../suivi/ma-fiche-google";
import { livePublication } from "../sites/store";
import { leBonMoment } from "../suivi/bon-moment";
import { trierDemande } from "../suivi/demandes";
import { objectifAChoisir } from "../suivi/objectif";
import { suiviAllume } from "../suivi/reglages";
import { saisonDuProjet } from "../saison/campagnes";
import { publicationsDatees, readCalendar } from "./calendar";
import { datesQuiArrivent } from "./cerveau/moment";
import { aCorriger, resumeDesEndroits } from "./partout";

export type ChoseAFaire = { cle: string; texte: string; /** L'endroit où ça se règle (un onglet, et sa rubrique) ; aucun quand c'est SINA qui s'en occupe. */ onglet: string | null; /** La demande prête à envoyer à SINA. */ demande: string };
const leJour = (t: number, fuseau: string, lang: "fr" | "en" = "fr") => new Date(t).toLocaleDateString(lang === "en" ? "en-GB" : "fr-FR", { timeZone: fuseau, day: "numeric", month: "long" });
const sans = <T,>(f: () => T, sinon: T): T => { try { return f(); } catch { return sinon; } };
const des = (n: number, un: [string, string], plusieurs: [string, string]) => (n > 1 ? L(...plusieurs) : L(...un));

/** `construit` faux : le projet est encore en train de se monter avec SINA ; seul ce qui presse vraiment se dit. `sauf` : déjà écrit ailleurs. */
export function chosesAFaire(p: Project, at = now(), o: { max?: number; construit?: boolean; sauf?: string[] } = {}): ChoseAFaire[] {
  const max = o.max ?? 3, construit = o.construit !== false;
  const fuseau = p.settings.timezone || "Europe/Paris", ymd = formatInTimeZone(at, fuseau, "yyyy-MM-dd"), out: ChoseAFaire[] = [];
  const pose = (cle: string, onglet: string | null, texte: string, demande: string) => { if (!o.sauf?.includes(cle)) out.push({ cle, onglet, texte, demande }); };

  const demandes = suiviAllume("demandes") ? sans(() => siteRequests(p.id).filter((r) => !r.handled_at), []) : [], urgences = demandes.filter((r) => trierDemande(r.fields, r.kind).case === "urgence").length;
  // Un acheteur qui renonce à sa commande : la loi donne quatorze jours pour le rembourser.
  const declarees = sans(() => declarationsARegler(p.id), []), premiere = declarees[0], rembourser = declarees.find((d) => d.avant);
  if (premiere) pose("declarations", "gestion?vue=demandes",
    declarees.length > 1
      ? L(`${declarees.length} acheteurs renoncent à une commande ou arrêtent un abonnement${rembourser ? ` ; le premier remboursement est dû au plus tard le ${leJour(rembourser.avant!, fuseau)}` : ""}.`, `${declarees.length} buyers are withdrawing from an order or ending a subscription${rembourser ? `; the first refund is due by ${leJour(rembourser.avant!, fuseau, "en")}` : ""}.`)
      : premiere.avant
        ? L(`${premiere.nom} renonce à sa commande « ${premiere.objet} » : à rembourser au plus tard le ${leJour(premiere.avant, fuseau)}.`, `${premiere.nom} is withdrawing from order “${premiere.objet}”: refund due by ${leJour(premiere.avant, fuseau, "en")}.`)
        : L(`${premiere.nom} met fin à « ${premiere.objet} » : écris-lui la date de fin.`, `${premiere.nom} is ending “${premiere.objet}”: write to them with the end date.`),
    L("Aide-moi à régler les commandes annulées et les résiliations de mes clients.", "Help me settle my customers' withdrawals and cancellations."));

  if (demandes.length) pose("demandes", "gestion?vue=demandes",
    des(demandes.length, ["Une personne qui t'a écrit depuis ton site attend ta réponse", "Someone who wrote from your site is waiting for your answer"], [`${demandes.length} personnes qui t'ont écrit depuis ton site attendent ta réponse`, `${demandes.length} people who wrote from your site are waiting for your answer`])
      + (urgences ? L(urgences > 1 ? `, dont ${urgences} urgences.` : demandes.length > 1 ? ", dont une urgence." : " : c'est une urgence.", urgences > 1 ? `, ${urgences} of them urgent.` : ", and it's urgent.") : "."),
    L("Prépare-moi une réponse pour chaque demande reçue par mon site.", "Prepare an answer to each request my site received."));

  // L'assistante de son site n'a pas su répondre : une phrase de lui suffit, pour tous les suivants.
  const muettes = sans(() => questionsSansReponse(p.id, at), []);
  if (muettes.length) pose("questions", "gestion?vue=demandes",
    des(muettes.length, [`On a demandé sur ton site : « ${muettes[0].question.slice(0, 90)} ». L'assistante ne savait pas : ta réponse servira à tous les suivants.`, `Someone asked on your site: “${muettes[0].question.slice(0, 90)}”. The assistant didn't know: your answer will serve everyone after.`], [`${muettes.length} questions posées sur ton site sont restées sans réponse : une phrase de toi, et l'assistante la redira à tous.`, `${muettes.length} questions asked on your site went unanswered: one sentence from you, and the assistant will repeat it to everyone.`]),
    L("Aide-moi à répondre aux questions que mon site n'a pas su traiter.", "Help me answer the questions my site couldn't handle."));

  const du = sans(() => argentQuiDort(p.id, ymd), { retard: [], dort: [], accepte: [] }), total = (l: { reste: number }[]) => euros(l.reduce((s, x) => s + x.reste, 0)), enJeu = (l: { total: number }[]) => euros(l.reduce((s, x) => s + x.total, 0));
  // Relancée il y a moins d'une semaine, une facture n'est pas à relancer aujourd'hui : elle reste visible dans Gestion.
  if (du.retard.some((x) => x.relancer)) pose("retard", "gestion?vue=documents",
    des(du.retard.length, [`Une facture est en retard de paiement : ${total(du.retard)} à récupérer.`, `One invoice is overdue: ${total(du.retard)} to collect.`], [`${du.retard.length} factures sont en retard de paiement : ${total(du.retard)} à récupérer.`, `${du.retard.length} invoices are overdue: ${total(du.retard)} to collect.`]),
    L("Prépare une relance pour mes factures en retard.", "Prepare a reminder for my overdue invoices."));
  if (du.accepte.length) pose("accepte", "gestion?vue=documents",
    des(du.accepte.length, ["Un devis accepté n'est pas encore facturé.", "An accepted quote hasn't been invoiced yet."], [`${du.accepte.length} devis acceptés ne sont pas encore facturés.`, `${du.accepte.length} accepted quotes haven't been invoiced yet.`]),
    L("Prépare la facture de mes devis acceptés.", "Prepare the invoice for my accepted quotes."));

  const ancien = sans(() => aCorriger(p.id).find((x) => x.endroits.length), undefined);
  if (ancien) pose("ancien", null,
    L(`${ancien.sujet} : l'ancienne information se lit encore sur ${resumeDesEndroits(ancien.endroits)}.`, `${ancien.sujet}: the old information still shows on ${resumeDesEndroits(ancien.endroits)}.`),
    L(`L'ancienne information est encore écrite (${ancien.sujet}) : montre-moi où, et corrige-la partout.`, `The old information is still written (${ancien.sujet}): show me where and fix it everywhere.`));

  // Sa fiche Google, d'après ce qu'il a dit y avoir collé (engagement 4) : un horaire faux y fait venir quelqu'un pour rien.
  const google = suiviAllume("ficheGoogle") ? sans(() => changementsGoogle(p), []) : [];
  if (google.length) pose("google", "publications#google",
    L(`Ta fiche Google n'est plus à jour : ${google.slice(0, 2).map((m) => m.nom.toLowerCase()).join(" et ")}${google.length > 2 ? " et d'autres choses" : ""}. Tout est prêt à recopier.`, `Your Google profile is out of date: ${google.slice(0, 2).map((m) => m.nom.toLowerCase()).join(" and ")}${google.length > 2 ? " and more" : ""}. Everything is ready to copy.`),
    L("Qu'est-ce que je dois changer sur ma fiche Google ?", "What should I change on my Google profile?"));

  const ferie = sans(() => ferieADecider(p.id, at), null);
  if (ferie) pose("ferie", "rendez-vous",
    L(`Le ${ferieDit(ferie)} est férié, et on peut encore réserver chez toi ce jour-là : tu travailles ?`, `${ferieDit(ferie, "en")} is a public holiday, and people can still book with you that day: are you working?`),
    L(`Le ${ferieDit(ferie)}, je ne travaille pas : ferme les réservations ce jour-là.`, `I'm not working on ${ferieDit(ferie, "en")}: close bookings that day.`));

  if (du.dort.length) pose("dort", "gestion?vue=documents",
    des(du.dort.length, [`Un devis attend une réponse depuis une semaine ou plus : ${enJeu(du.dort)} en jeu.`, `A quote has been waiting for an answer for a week or more: ${enJeu(du.dort)} at stake.`], [`${du.dort.length} devis attendent une réponse depuis une semaine ou plus : ${enJeu(du.dort)} en jeu.`, `${du.dort.length} quotes have been waiting for an answer for a week or more: ${enJeu(du.dort)} at stake.`]),
    L("Prépare une relance pour mes devis restés sans réponse.", "Prepare a reminder for my unanswered quotes."));

  // Une entreprise de services dont le Studio héberge le site : prêt, mais personne ne peut le voir.
  // Tant que l'hébergement des sites n'est pas ouvert sur le Studio, il ne pourrait pas : on ne le lui demande pas.
  if (construit && p.business === "services" && sitesDomain() && sans(() => !!currentTheme(p.id) && !livePublication(p.id), false)) pose("en-ligne", "boutique",
    L("Ton site est prêt, mais personne ne peut encore le voir : il reste à le mettre en ligne.", "Your site is ready, but nobody can see it yet: it still needs to go live."),
    L("Aide-moi à mettre mon site en ligne.", "Help me put my site online."));

  // Un mois qui commence sans objectif : il se choisit en un geste, et le plan suit.
  const mois = construit && sans(() => objectifAChoisir(p, at), null);
  if (mois) pose("objectif", "pilote#objectif-du-mois",
    L(`Pas encore d'objectif pour ${mois} : choisis un but simple, je te propose un nombre et le plan pour y arriver.`, `No goal yet for ${mois}: choose a simple one, I'll suggest a number and the plan to get there.`),
    L("Quel objectif me proposes-tu pour ce mois-ci ?", "What goal do you suggest for this month?"));

  const produits = !construit || p.business === "services" ? [] : sans(() => listProducts(p.id).filter((x) => x.status === "active"), []), incomplets = produits.filter((x) => sans(() => manquePourVendre(x.data).length > 0, false));
  if (incomplets.length) pose("produits", "catalogue",
    des(incomplets.length, [`Il manque à « ${incomplets[0].data.title} » les informations que la loi demande avant de vendre (qui l'a fabriqué, son adresse, son courriel).`, `“${incomplets[0].data.title}” lacks the details the law requires before selling (maker, address, email).`], [`Il manque à ${incomplets.length} produits les informations que la loi demande avant de vendre (qui les a fabriqués, son adresse, son courriel).`, `${incomplets.length} products lack the details the law requires before selling (maker, address, email).`]),
    L("Aide-moi à compléter les informations obligatoires de mes produits.", "Help me complete the required details of my products."));

  const cal = sans(() => readCalendar(p.id), null), datees = sans(() => publicationsDatees(p.id, fuseau), []);
  const cases = (cal?.entries ?? []).filter((e) => e.mode === "manuel" && e.status === "a_publier").map((e) => ({ ymd: e.ymd, unite: e.unit }));
  const prevues = [...cases, ...datees.map((x) => ({ ymd: x.ymd, unite: x.unite }))], passees = new Set(prevues.filter((x) => x.ymd < ymd).map((x) => x.unite)).size;
  if (passees) pose("passees", "calendrier",
    des(passees, ["Une publication d'un jour passé n'est pas cochée : si tu l'as postée, dis-le ; sinon, on lui trouve un autre jour.", "A post from a past day isn't ticked: if you posted it, say so; otherwise let's find it another day."], [`${passees} publications des jours passés ne sont pas cochées : si tu les as postées, dis-le ; sinon, on leur trouve un autre jour.`, `${passees} posts from past days aren't ticked: if you posted them, say so; otherwise let's find them another day.`]),
    L("Je n'ai pas encore posté les publications des jours passés : propose-moi de nouvelles dates.", "I haven't posted the posts from past days yet: suggest new dates."));
  else if (construit && !prevues.some((x) => x.ymd >= ymd) && (p.brand || one("SELECT 1 FROM posts WHERE project_id=? LIMIT 1", p.id))) pose("vide", "publications",
    L("Aucune publication n'est prévue dans les jours qui viennent : préparons les prochaines.", "No post is planned for the coming days: let's prepare the next ones."),
    L("Prépare mes prochaines publications avec moi.", "Prepare my next posts with me."));

  // L'entretien, l'événement ou la fête de l'an dernier ; puis un avis, une fois la chose finie : `suivi/bon-moment.ts` juge du moment et du droit d'écrire.
  const { avis, relances } = sans(() => leBonMoment(p.id, at), { avis: [], relances: [] });
  if (relances.length) { const noms = relances.slice(0, 3).map((r) => r.nom).join(", "); pose("relances", "gestion?vue=clients",
    des(relances.length, [`C'est le moment de réécrire à ${noms}, un an après : je prépare le mot, tu l'envoies.`, `It's time to write to ${noms} again, a year on: I prepare the message, you send it.`], [`C'est le moment de réécrire à ${relances.length} clients de l'an dernier (${noms}${relances.length > 3 ? "…" : ""}) : je prépare les mots, tu les envoies.`, `It's time to write to ${relances.length} of last year's customers again (${noms}${relances.length > 3 ? "…" : ""}): I prepare the messages, you send them.`]),
    L("Prépare un mot pour mes clients de l'an dernier à qui c'est le moment d'écrire.", "Prepare a message for last year's customers I should write to now.")); }
  if (avis.length) pose("avis", "gestion?vue=clients",
    des(avis.length, ["Un client récent pourrait te laisser un avis : je prépare le message, tu l'envoies.", "A recent customer could leave you a review: I prepare the message, you send it."], [`${avis.length} clients récents pourraient te laisser un avis : je prépare les messages, tu les envoies.`, `${avis.length} recent customers could leave you a review: I prepare the messages, you send them.`]),
    L("Prépare une demande d'avis pour mes derniers clients.", "Prepare a review request for my latest customers."));

  if (!construit) return out.slice(0, max);
  // Les moments de son métier ont leur propre carte et leur calendrier (saison/campagnes.ts) : la date de tout le monde ne se dit
  // qu'à celui dont le Studio ne reconnaît pas le métier, et qui n'a pas encore donné ses dates.
  const saison = sans(() => saisonDuProjet(p, at), null), date = saison && (saison.metier !== "inconnu" || saison.campagnes.length || saison.calendrier.length) ? undefined : sans(() => datesQuiArrivent(at, { france: true, fuseau, jours: 45 })[0], undefined);
  if (date && out.length < max) pose("date", "publications",
    L(`Bientôt : ${date.replace(/ ; .*$/, "").replace(/\)?$/, ")").replace(/\)\)$/, ")")}. Si cette date compte pour ton activité, c'est le bon moment pour la préparer.`, `Coming soon: ${date.replace(/ ; .*$/, "")}. If this date matters for your business, now is the time to prepare it.`),
    L("Qu'est-ce qu'on peut préparer pour la prochaine date qui compte dans mon métier ?", "What can we prepare for the next date that matters in my trade?"));
  if (out.length < max) pose("nouveau", null,
    L("Quelque chose a changé chez toi (un prix, une nouveauté, tes horaires) ? Dis-le-moi : je le mets à jour partout.", "Has anything changed on your side (a price, something new, your hours)? Tell me and I'll update it everywhere."),
    L("Voilà ce qui a changé chez moi : ", "Here is what changed on my side: "));
  return out.slice(0, max);
}
