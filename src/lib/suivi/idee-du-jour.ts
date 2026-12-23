/**
 * L'IDÉE DU JOUR, POUR SON MÉTIER (engagement 6 : « une idée du jour pour son métier. Rien d'inventé, rien de vide »). Faite par le
 * code, sans IA. Un jour sur deux, elle part de ce qui est à lui (un produit, une prestation, un plat, un chantier que ses publications
 * ne montrent pas, une question reçue) ; l'autre jour, de son métier. Une seule par jour, la même toute la journée, jamais deux fois la
 * même dans la semaine. Elle se fait dans la journée, avec son téléphone, et ne coûte rien. Elle n'avance aucun chiffre et ne promet rien.
 * Santé, droit et funéraire : aucune idée, leur communication est encadrée (même règle que `saison/moments.ts`).
 */
import { formatInTimeZone } from "date-fns-tz";
import { all, json, now } from "../db";
import { L } from "../i18n-server";
import type { Project } from "../projects";
import { listProducts } from "../products/catalog";
import { metierDe, numeroDuJour, type Phrase } from "../saison/moments";
import { plat } from "../syna-agent/faits-a-montrer";
import { journeyDuProjet } from "../syna-agent/fiche";
import { activiteDe } from "../syna-agent/metiers";
import { listBiens } from "../biens";
import { hasCarte, listCarte } from "../contenus/carte";
import { hasRealisations, listRealisations } from "../contenus/realisations";

export type IdeeDuJour = { cle: string; /** Ce que SINA lui propose. */ texte: string; /** Ce qu'il envoie à SINA pour la faire avec elle. */ demande: string };

/** `jours` : seulement ces jours-là (1 : lundi … 7 : dimanche). `sauf` : ces métiers-là n'y ont pas droit. */
type Idee = { dit: Phrase; jours?: number[]; sauf?: string[] };
const i = (fr: string, en: string, o: Omit<Idee, "dit"> = {}): Idee => ({ dit: [fr, en], ...o });

const IDEES: Record<string, { metiers: string[]; idees: Idee[] }> = {
  table: { metiers: ["restaurant", "creperie", "cafe-lieu"], idees: [
    i("Photographie ton plat du jour près d'une fenêtre, avant le service : c'est en fin de matinée qu'on choisit où déjeuner.", "Photograph today's dish near a window, before service: late morning is when people choose where to have lunch."),
    i("Montre d'où vient un produit de ta carte : le maraîcher, le pêcheur, le fromager, et ce que tu en fais.", "Show where one of your ingredients comes from: the grower, the fisherman, the cheesemaker, and what you do with it."),
    i("Filme dix secondes en cuisine : un seul geste, sans parler.", "Film ten seconds in the kitchen: a single gesture, no talking."),
    i("Dis comment réserver pour ce week-end, et les services où il reste de la place.", "Say how to book for this weekend, and which services still have room.", { jours: [3, 4, 5] }),
    i("Raconte un plat de ta carte : d'où il vient, et pourquoi tu y tiens.", "Tell the story of one dish: where it comes from, and why it matters to you."),
    i("Montre la salle juste avant l'ouverture : la lumière, les tables dressées, le calme.", "Show the room just before opening: the light, the set tables, the quiet."),
    i("Réponds à une question qu'on te pose au téléphone : les allergies, les enfants, le stationnement, les chiens.", "Answer a question you get on the phone: allergies, children, parking, dogs."),
    i("Montre une assiette vue de très près : la sauce, la croûte, la vapeur.", "Show a plate from very close: the sauce, the crust, the steam."),
  ] },
  bouche: { metiers: ["boulangerie", "chocolat", "epicerie"], idees: [
    i("Montre ce qui sort du four, ou une boîte qu'on remplit : ce moment-là donne faim.", "Show what comes out of the oven, or a box being filled: that moment makes people hungry."),
    i("Dis à quelle heure est prêt ce que tes clients attendent le plus.", "Say what time the thing your customers wait for is ready."),
    i("Raconte un ingrédient : d'où il vient, et pourquoi celui-là plutôt qu'un autre.", "Tell the story of one ingredient: where it comes from, and why that one."),
    i("Explique comment conserver ce que tu vends, et combien de temps : on n'ose pas toujours le demander.", "Explain how to keep what you sell, and for how long: people don't always dare ask."),
    i("Propose un accord : avec quoi ça se mange, avec quoi ça se boit.", "Suggest a pairing: what to eat it with, what to drink with it."),
    i("Annonce ce qui sera prêt samedi, et comment le réserver.", "Announce what will be ready on Saturday, and how to reserve it.", { jours: [3, 4] }),
    i("Montre l'intérieur : une part coupée, une boîte ouverte. C'est là qu'on a envie de goûter.", "Show the inside: a cut slice, an open box. That's what makes people want a taste."),
    i("Filme un geste de la main : peser, façonner, emballer.", "Film a hand at work: weighing, shaping, wrapping."),
  ] },
  fleurs: { metiers: ["fleuriste", "jardin"], idees: [
    i("Montre ce qui est arrivé ce matin, et dis ce qui est de saison.", "Show what arrived this morning, and say what's in season."),
    i("Donne un conseil pour faire durer ce que tu vends : l'eau, la lumière, la taille.", "Give one tip to make what you sell last: water, light, pruning."),
    i("Filme une composition ou une plantation, sans parler : trente secondes suffisent.", "Film an arrangement or a planting, without talking: thirty seconds is enough."),
    i("Présente une fleur ou une plante que peu de gens connaissent.", "Introduce a flower or plant few people know."),
    i("Montre la même idée en trois tailles, avec ses trois prix : on se décide plus facilement.", "Show the same idea in three sizes, with its three prices: it's easier to choose."),
    i("Dis jusqu'à quelle heure on peut commander pour le jour même.", "Say until what time people can order for the same day."),
    i("Montre une couleur : tout ce que tu as aujourd'hui dans le même ton.", "Show one colour: everything you have today in the same shade."),
    i("Raconte à quoi ressemble ta journée quand personne n'est encore levé.", "Tell what your day looks like while everyone is still asleep."),
  ] },
  objet: { metiers: ["bijoux", "cuir", "fait-main", "maison", "livres-papeterie"], idees: [
    i("Montre une pièce posée dans une main : on comprend sa taille d'un coup d'œil.", "Show a piece resting in a hand: its size is clear at a glance."),
    i("Photographie la matière de très près, avec la lumière sur le côté.", "Photograph the material from very close, with the light coming from the side."),
    i("Montre une étape que personne ne voit : le dessin, la découpe, l'attente.", "Show a step nobody sees: the drawing, the cutting, the waiting."),
    i("Explique comment prendre soin de ce que tu vends : ça rassure avant d'acheter, et ça sert après.", "Explain how to care for what you sell: it reassures before buying, and helps after."),
    i("Montre comment tu emballes une commande : c'est la première chose que ton client touchera.", "Show how you wrap an order: it's the first thing your customer will touch."),
    i("Montre la même pièce dans deux décors différents.", "Show the same piece in two different settings."),
    i("Explique ce qu'il y a dans ton prix : le temps, la matière, ce que tu refuses de bâcler.", "Explain what's in your price: the time, the material, what you refuse to rush."),
    i("Raconte à qui on offre ce que tu fais, et pour quelle occasion.", "Tell who people give your work to, and for what occasion."),
  ] },
  soin: { metiers: ["cosmetique"], idees: [
    i("Montre la texture de très près : on imagine tout de suite la sensation.", "Show the texture from very close: people can imagine the feeling right away."),
    i("Montre comment on s'en sert, en trois gestes.", "Show how to use it, in three gestures."),
    i("Présente un ingrédient, et dis simplement ce qu'il fait dans ta recette.", "Introduce one ingredient, and simply say what it does in your recipe."),
    i("Dis à quel moment de la journée on s'en sert, et combien de temps dure le flacon.", "Say what time of day to use it, and how long the bottle lasts."),
    i("Explique comment choisir entre deux de tes produits.", "Explain how to choose between two of your products."),
    i("Montre le produit à sa place, dans une vraie salle de bain, le matin.", "Show the product where it lives, in a real bathroom, in the morning."),
    i("Dis comment le conserver une fois ouvert.", "Say how to keep it once opened."),
    i("Montre ce qu'on reçoit en ouvrant le colis.", "Show what people find when they open the parcel."),
  ] },
  boutique: { metiers: ["mode", "sport", "velo-boutique", "enfants", "animaux", "high-tech", "boutique"], idees: [
    i("Montre un produit en train de servir, chez toi, avec ton téléphone : c'est plus parlant que sur un fond blanc.", "Show a product in use, at home, with your phone: it says more than a white background."),
    i("Réponds à la question qu'on te pose le plus avant d'acheter.", "Answer the question you're asked most before buying."),
    i("Compare deux de tes produits : à qui va le premier, à qui va le second.", "Compare two of your products: who the first one suits, who the second one suits."),
    i("Montre ce qu'on trouve en ouvrant le colis.", "Show what people find when they open the parcel."),
    i("Rappelle ta livraison et tes retours, en deux phrases claires.", "Remind people about delivery and returns, in two clear sentences."),
    i("Raconte pourquoi tu as choisi de vendre ce produit-là.", "Tell why you chose to sell that product."),
    i("Regarde ta fiche produit sur ton téléphone : la première photo donne-t-elle envie de voir les autres ?", "Look at your product page on your phone: does the first photo make you want to see the others?"),
    i("Fais choisir ceux qui te suivent : ce modèle-ci, ou celui-là ?", "Let your followers choose: this one, or that one?"),
  ] },
  chantier: { metiers: ["plombier", "electricien", "exterieur", "serrurier", "batiment", "architecte", "reparation", "velo-atelier", "garage"], idees: [
    i("Prends une photo avant de commencer : sans elle, la photo d'après ne montrera rien.", "Take a photo before you start: without it, the after photo won't show anything."),
    i("Montre un détail bien fait que le client ne regardera jamais.", "Show one well-made detail the customer will never look at."),
    i("Explique comment se passe ta première visite : combien de temps, et ce qu'il faut préparer.", "Explain how your first visit goes: how long it takes, and what to have ready."),
    i("Donne un signe qui doit alerter, et ce qu'on peut faire en attendant ton passage.", "Give one warning sign, and what people can do while waiting for you."),
    i("Montre tes outils rangés, ce matin : on voit tout de suite comment tu travailles.", "Show your tools, tidy, this morning: people see right away how you work."),
    i("Tu finis un travail aujourd'hui ? Demande tout de suite à ton client s'il est d'accord pour une photo.", "Finishing a job today? Ask your customer right away if they agree to a photo.", { jours: [1, 2, 3, 4, 5, 6] }),
    i("Dis dans quelles communes tu passes cette semaine : ceux qui hésitent à appeler le feront plus facilement.", "Say which towns you're working in this week: those hesitating to call will find it easier.", { jours: [1, 2, 3] }),
    i("Explique ce qu'il y a dans ton prix : le déplacement, les pièces, le temps, le rangement.", "Explain what's in your price: travel, parts, time, tidying up."),
  ] },
  salon: { metiers: ["coiffure-beaute", "bien-etre", "soin-des-animaux"], idees: [
    i("Avec l'accord de la personne, montre un avant et un après, pris à la même lumière.", "With the person's consent, show a before and after, taken in the same light.", { sauf: ["bien-etre", "soin-des-animaux"] }),
    i("Avec l'accord de son maître, montre un animal au moment où il repart de chez toi.", "With the owner's consent, show an animal as it leaves your place.", { sauf: ["bien-etre", "coiffure-beaute"] }),
    i("Donne un conseil simple pour les jours qui suivent un rendez-vous.", "Give one simple tip for the days after an appointment."),
    i("Dis quels moments sont encore libres cette semaine.", "Say which times are still free this week.", { jours: [1, 2, 3, 4] }),
    i("Présente une prestation que peu de gens connaissent chez toi.", "Introduce a service few people know you offer."),
    i("Explique comment se passe une première fois : ce qu'on dit, ce qu'on choisit, combien de temps ça dure.", "Explain how a first visit goes: what's discussed, what's chosen, how long it takes."),
    i("Montre un produit ou un outil que tu utilises, et dis pourquoi celui-là.", "Show a product or tool you use, and say why that one."),
    i("Montre le lieu avant l'ouverture : la lumière, la place prête, le calme.", "Show the place before opening: the light, the ready seat, the quiet."),
    i("Dis comment déplacer ou annuler un rendez-vous, sans gêne : on réserve plus volontiers quand c'est simple.", "Say how to move or cancel an appointment, no hard feelings: people book more easily when it's simple."),
  ] },
  sejour: { metiers: ["hebergement"], idees: [
    i("Montre la vue du matin, telle qu'elle est aujourd'hui.", "Show the morning view, just as it is today."),
    i("Raconte un endroit que tu aimes, à dix minutes de chez toi.", "Tell about a place you love, ten minutes away."),
    i("Montre une chambre à la lumière du jour, le lit fait, la fenêtre ouverte.", "Show a room in daylight, bed made, window open."),
    i("Dis ce qui est déjà prêt quand on arrive : les draps, le café, le bois.", "Say what's ready on arrival: the sheets, the coffee, the firewood."),
    i("Donne tes prochaines dates libres.", "Share your next free dates."),
    i("Dis ce qu'on peut faire chez toi quand il pleut.", "Say what there is to do at your place when it rains."),
    i("Explique comment venir, et à quelle heure on peut arriver.", "Explain how to get there, and what time people can arrive."),
    i("Montre un détail qui fait qu'on se sent bien : un fauteuil, une lampe, une odeur de cuisine.", "Show one detail that makes people feel at ease: an armchair, a lamp, the smell of cooking."),
  ] },
  biens: { metiers: ["immobilier"], idees: [
    i("Montre d'un bien ce qu'on ne photographie jamais : l'entrée, la vue depuis la cuisine.", "Show what's never photographed in a property: the entrance, the view from the kitchen."),
    i("Raconte un quartier un samedi matin : le marché, l'école, le bruit, le calme.", "Describe a neighbourhood on a Saturday morning: the market, the school, the noise, the quiet."),
    i("Explique un mot de ton métier en deux phrases : compromis, honoraires, diagnostic.", "Explain one word of your trade in two sentences: preliminary agreement, fees, survey."),
    i("Dis quels papiers réunir avant de vendre : commencer tôt évite d'attendre ensuite.", "Say which papers to gather before selling: starting early avoids waiting later."),
    i("Dis ce qu'il faut regarder pendant une visite, et les questions à poser.", "Say what to look at during a viewing, and which questions to ask."),
    i("Montre un bien à deux heures de la journée : la lumière change tout.", "Show a property at two times of day: light changes everything."),
    i("Explique comment tu estimes un bien, étape par étape.", "Explain how you value a property, step by step."),
    i("Présente un commerçant du quartier que tu recommandes.", "Introduce a local shopkeeper you recommend."),
  ] },
  image: { metiers: ["photographe", "evenement"], idees: [
    i("Montre l'endroit vide, puis ce que tu en as fait.", "Show the empty place, then what you made of it."),
    i("Explique comment se passe le premier rendez-vous avec toi.", "Explain how a first meeting with you goes."),
    i("Montre un détail que personne n'avait remarqué, le jour même.", "Show a detail nobody had noticed on the day."),
    i("Dis pour quelles dates tu prends encore des réservations.", "Say which dates you're still taking bookings for."),
    i("Raconte un imprévu, et comment tu l'as réglé.", "Tell about something unexpected, and how you solved it."),
    i("Donne un conseil à ceux qui préparent leur grand jour.", "Give one tip to those preparing their big day."),
    i("Montre ce que tu emportes avec toi, et pourquoi.", "Show what you bring with you, and why."),
    i("Montre trois images qui vont ensemble, sans un mot.", "Show three images that go together, without a word."),
  ] },
  savoir: { metiers: ["cours", "conseil", "aide-a-domicile"], idees: [
    i("Explique un mot de ton métier en deux phrases, comme à un voisin.", "Explain one word of your trade in two sentences, as you would to a neighbour."),
    i("Donne un conseil qu'on peut suivre aujourd'hui, sans toi.", "Give one tip people can follow today, without you."),
    i("Raconte une erreur que tu vois souvent, et comment l'éviter.", "Tell about a mistake you often see, and how to avoid it."),
    i("Dis à qui tu conviens, et à qui tu ne conviens pas : on te fait confiance plus vite.", "Say who you're right for, and who you're not: people trust you faster."),
    i("Explique comment se passe le premier échange, et ce qu'il coûte.", "Explain how a first conversation goes, and what it costs."),
    i("Montre ton bureau, ta salle ou ton matériel, tel qu'il est ce matin.", "Show your desk, your room or your equipment, just as it is this morning."),
    i("Dis quelles places ou quels moments il te reste ce mois-ci.", "Say which places or times you have left this month."),
    i("Réponds à la question qu'on te pose au premier appel.", "Answer the question you're asked on the first call."),
  ] },
};
/** Vraies pour tous : elles alternent avec celles de son métier. */
const POUR_TOUS: Idee[] = [
  i("Relis le haut de ton site comme si tu ne te connaissais pas : comprend-on tout de suite ce que tu fais ?", "Read the top of your site as if you didn't know yourself: is it clear right away what you do?"),
  i("Présente-toi : qui répond au téléphone, qui fait le travail. Une photo de toi, choisie par toi.", "Introduce yourself: who answers the phone, who does the work. One photo of you, chosen by you."),
  i("Raconte pourquoi tu as commencé. On se souvient mieux d'une histoire que d'une promesse.", "Tell why you started. People remember a story better than a promise."),
  i("Remercie un client, sans le nommer, et dis ce que tu as aimé dans sa demande.", "Thank a customer, without naming them, and say what you liked about their request."),
  i("Prends cinq photos d'avance aujourd'hui, à la lumière du jour : elles te serviront la semaine où le temps te manquera.", "Take five photos in advance today, in daylight: they'll help you the week you're short of time."),
  i("Regarde ta fiche Google : tes horaires, ton téléphone et tes photos sont-ils à jour ?", "Look at your Google profile: are your hours, phone number and photos up to date?"),
  i("Montre ton lieu de travail tel qu'il est aujourd'hui, sans rien ranger de plus.", "Show your workplace just as it is today, without tidying up any more."),
  i("Vérifie que tes horaires sont les mêmes partout : ton site, ta fiche Google, ta porte.", "Check that your hours are the same everywhere: your site, your Google profile, your door."),
];

/** Le même mélange pour un même projet, différent d'un projet à l'autre : deux clients du même métier n'ont pas la même idée le même matin. */
const depart = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Les idées de ce métier, métier et communes mêlées ; vide : son métier est encadré, ou le Studio ne le connaît pas et il n'a rien dit. */
export function ideesDuMetier(cle: string | null): Idee[] {
  if (cle === "reserve") return [];
  const siennes = (Object.values(IDEES).find((x) => x.metiers.includes(cle ?? ""))?.idees ?? []).filter((x) => !cle || !x.sauf?.includes(cle));
  const n = Math.max(siennes.length, POUR_TOUS.length);
  return Array.from({ length: n }, (_, k) => [siennes[k], POUR_TOUS[k]]).flat().filter((x): x is Idee => !!x);
}

const JOUR = 86_400_000;
type Sien = { cle: string; nom: string };
/** Ce qu'il vend ou montre, tel qu'il l'a mis dans ses onglets. */
function ceQuIlPropose(p: Project): Sien[] {
  const essayer = (f: () => Sien[]) => { try { return f(); } catch { return []; } };
  if (p.business !== "services") return essayer(() => listProducts(p.id).filter((x) => x.status === "active").map((x) => ({ cle: `produit:${x.id}`, nom: x.data.title })));
  return [
    ...essayer(() => (hasCarte(p.id) ? listCarte(p.id).items.filter((x) => x.status === "published" && x.available).map((x) => ({ cle: `plat:${x.id}`, nom: x.name })) : [])),
    ...essayer(() => (hasRealisations(p.id) ? listRealisations(p.id).filter((x) => x.status === "published" && x.photos.length).map((x) => ({ cle: `chantier:${x.id}`, nom: x.title })) : [])),
    ...essayer(() => listBiens(p.id).filter((x) => x.status === "published").map((x) => ({ cle: `bien:${x.id}`, nom: x.data.title }))),
    ...essayer(() => (p.services?.services ?? []).map((x) => ({ cle: `prestation:${plat(x.name)}`, nom: x.name }))),
  ].filter((x) => x.nom.trim().length > 2);
}
/** Ce que ses publications des deux derniers mois ne montrent pas. Sans aucune publication, rien : il n'y a rien à compléter. */
function jamaisMontres(p: Project, at: number): Sien[] {
  const textes = all<{ t: string }>("SELECT title || ' ' || caption AS t FROM posts WHERE project_id=? AND status IN ('approved','scheduled','published','review') AND COALESCE(published_at,scheduled_at,created_at)>=?", p.id, at - 60 * JOUR).map((x) => plat(x.t));
  return textes.length ? ceQuIlPropose(p).filter((x) => !textes.some((t) => t.includes(plat(x.nom)))) : [];
}
/** Une vraie question reçue ces deux dernières semaines. */
function questionRecue(p: Project, at: number): boolean {
  try { return all<{ fields: string }>("SELECT fields FROM site_requests WHERE project_id=? AND created_at>=? ORDER BY created_at DESC LIMIT 30", p.id, at - 14 * JOUR).some((x) => { const m = String(json<{ message?: unknown }>(x.fields, {}).message ?? "").trim(); return m.length > 15 && m.includes("?"); }); } catch { return false; }
}

/** L'idée de ce matin ; `null` : son métier est encadré, ou son activité n'est pas encore connue. */
export function ideeDuJour(p: Project, at = now()): IdeeDuJour | null {
  // Ce qu'il a dit de son activité, et ce qu'il vend vraiment : un catalogue rempli suffit à reconnaître son métier.
  const fil = journeyDuProjet(p.id), activite = [activiteDe(p, fil?.j ?? null), ...ceQuIlPropose(p).slice(0, 12).map((x) => x.nom)].filter(Boolean).join(" . ");
  if (!activite.trim()) return null;
  const metier = metierDe({ activite, business: p.business, secteur: p.row.sector ?? null });
  if (metier?.cle === "reserve") return null;
  const fuseau = p.settings.timezone || "Europe/Paris", ymd = formatInTimeZone(at, fuseau, "yyyy-MM-dd"), semaine = Number(formatInTimeZone(at, fuseau, "i")), n = numeroDuJour(ymd) + depart(p.id);
  const avec = (cle: string, texte: string, demande?: string): IdeeDuJour => ({ cle, texte, demande: demande ?? L(`On fait ton idée du jour : « ${texte} »`, `Let's do your idea of the day: “${texte}”`) });
  const siens = jamaisMontres(p, at), question = !siens.length && questionRecue(p, at), aLui = siens.length > 0 || question;
  if (aLui && n % 2 === 0) {
    if (question) return avec("question", L("On t'a posé une question ces jours-ci. Ta réponse fait une bonne publication : d'autres se la posent peut-être.", "Someone asked you a question recently. Your answer makes a good post: others may be wondering too."), L("Une question que j'ai reçue ferait une bonne publication : prépare-la avec moi.", "A question I received would make a good post: prepare it with me."));
    const x = siens[Math.floor(n / 2) % siens.length];
    return avec(x.cle, L(`« ${x.nom} » n'apparaît dans aucune de tes publications des deux derniers mois. Une photo et une phrase suffisent.`, `“${x.nom}” hasn't appeared in any of your posts for two months. One photo and one sentence are enough.`), L(`Prépare une publication sur « ${x.nom} ».`, `Prepare a post about “${x.nom}”.`));
  }
  // Chacune son tour. Un jour où elle n'a pas de sens (« ce week-end » un lundi), une autre, loin dans la liste, prend sa place.
  const liste = ideesDuMetier(metier?.cle ?? null), tour = aLui ? Math.floor(n / 2) : n, moitie = Math.floor(liste.length / 2);
  for (let k = 0; k < liste.length; k++) { const rang = (tour + (k ? moitie + k - 1 : 0)) % liste.length, x = liste[rang]; if (!x.jours || x.jours.includes(semaine)) return avec(`${metier?.cle ?? "tous"}:${rang}`, L(...x.dit)); }
  return null;
}
