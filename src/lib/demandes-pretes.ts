/**
 * LES DEMANDES PRÊTES (22 décembre 2026). L'onglet montrait 20 consignes de spécialiste par métier (« Direction créative »,
 * « Contrôles avant de valider ») : un client ne parle pas comme ça, et SINA n'en a pas besoin. Ce sont maintenant de vraies phrases
 * de client, rangées par ce qu'il veut faire, avec les noms de son projet, et chacune correspond à un geste que SINA a vraiment
 * (`gestes`, vérifié par tests/demandes-pretes.test.ts). Ce qui dépend d'une étape pas encore faite est montré après, et le dit.
 *
 * Dans les textes : {marque} et {vedette} sont remplis avec son projet ; [entre crochets] est à compléter par lui.
 * Module sans base de données : il sert à l'écran, au serveur et aux essais.
 */
import type { SpaceId } from "./studio-nav";

type Deux = readonly [fr: string, en: string];
export type GroupeDeDemandes = "point" | "offre" | "marque" | "site" | "images" | "publications" | "publicites" | "trouve" | "clients" | "argent";
export type Attente = "marque" | "site";
export type Demande = { id: string; groupe: GroupeDeDemandes; titre: string; texte: string; onglet: SpaceId; /** L'étape à finir d'abord, sinon null. */ attend: Attente | null };

export const GROUPES: readonly { id: GroupeDeDemandes; nom: Deux; nomServices?: Deux }[] = [
  { id: "point", nom: ["Faire le point", "Take stock"] },
  { id: "offre", nom: ["Mes produits", "My products"], nomServices: ["Mon activité", "My business"] },
  { id: "argent", nom: ["Mes prix et mes comptes", "My prices and accounts"] },
  { id: "clients", nom: ["Mes clients", "My customers"] },
  { id: "marque", nom: ["Ma marque", "My brand"] },
  { id: "site", nom: ["Ma boutique", "My store"], nomServices: ["Mon site", "My website"] },
  { id: "images", nom: ["Photos et vidéos", "Photos and videos"] },
  { id: "publications", nom: ["Mes publications", "My posts"] },
  { id: "publicites", nom: ["Mes publicités", "My ads"] },
  { id: "trouve", nom: ["Être trouvé", "Being found"] },
];

/** Pour qui : tout le monde, une boutique, une entreprise de services, ou un métier qui a ses propres contenus. */
type Pour = "tous" | "products" | "services" | "carte" | "biens" | "realisations" | "agenda";
type Ligne = { id: string; groupe: GroupeDeDemandes; onglet: SpaceId; pour?: Pour; faut?: Attente; gestes: readonly string[]; titre: Deux; texte: Deux };

export const LIGNES: readonly Ligne[] = [
  // ------------------------------------------------------------------ faire le point
  { id: "priorites", groupe: "point", onglet: "pilote", gestes: ["studio.inspect", "studio.performance", "calendar.read"], titre: ["Mes trois priorités", "My three priorities"],
    texte: ["Qu'est-ce que je dois faire en premier cette semaine pour {marque} ? Donne-moi trois choses, pas plus, et commence toi-même par celles que tu peux faire.", "What should I do first this week for {marque}? Give me three things, no more, and start on the ones you can do yourself."] },
  { id: "ou-j-en-suis", groupe: "point", onglet: "pilote", gestes: ["studio.inspect"], titre: ["Où j'en suis", "Where I stand"],
    texte: ["Où en est mon projet ? Dis-moi ce qui est fini, ce qui attend une réponse de ma part et ce que tu proposes ensuite.", "Where does my project stand? Tell me what's done, what's waiting for my answer and what you suggest next."] },
  { id: "bilan-du-mois", groupe: "point", onglet: "gestion", gestes: ["studio.performance", "gestion.lire"], titre: ["Le bilan du mois", "How the month went"],
    texte: ["Comment s'est passé mon mois ? Avec mes vrais chiffres : ce qui a marché, ce qui n'a pas marché, et ce qu'on change.", "How did my month go? With my real numbers: what worked, what didn't, and what we change."] },
  { id: "prochaines-dates", groupe: "point", onglet: "calendrier", gestes: ["saison.campagne", "calendar.read", "web.chercher"], titre: ["Les dates à préparer", "Dates to prepare for"],
    texte: ["Quelles sont les prochaines dates importantes pour mon activité ? Dis-moi ce qu'on prépare pour chacune, et à partir de quand.", "Which dates matter next for my business? Tell me what we prepare for each one, and from when."] },
  { id: "contredis-moi", groupe: "point", onglet: "pilote", gestes: ["web.chercher"], titre: ["Ton avis franc sur mon idée", "Your honest view on my idea"],
    texte: ["Voici mon idée : [mon idée]. Dis-moi franchement si elle est bonne, ce qui peut rater, et ce que tu ferais à ma place.", "Here's my idea: [my idea]. Tell me honestly whether it's good, what could go wrong, and what you'd do in my place."] },

  // ------------------------------------------------------------------ son offre
  { id: "ce-qui-manque", groupe: "offre", onglet: "produit", gestes: ["studio.inspect", "activity.plan"], titre: ["Ce qui manque pour donner envie", "What's missing to make people want it"],
    texte: ["Relis tout ce que tu sais de {marque}, comme quelqu'un qui ne me connaît pas. Dis-moi ce qui manque pour lui donner envie, du plus important au moins important.", "Read everything you know about {marque} as someone who doesn't know me. Tell me what's missing to win them over, from most to least important."] },
  { id: "fiche-qui-donne-envie", groupe: "offre", onglet: "catalogue", pour: "products", gestes: ["catalogue.list", "catalogue.update"], titre: ["Une fiche qui donne envie", "A product page people want"],
    texte: ["Réécris la description de {vedette} : ce qu'on ressent en l'utilisant, ce qui le rend différent, et les réponses aux questions qu'on se pose avant d'acheter. N'invente rien, demande-moi ce qui manque.", "Rewrite the description of {vedette}: how it feels to use it, what makes it different, and answers to the questions people ask before buying. Don't make anything up, ask me what's missing."] },
  { id: "ajouter-un-produit", groupe: "offre", onglet: "catalogue", pour: "products", gestes: ["photo.preparer", "catalogue.create"], titre: ["Ajouter un produit", "Add a product"],
    texte: ["J'ajoute un produit : [son nom], à [son prix] €. Je te joins sa photo. Écris sa fiche et mets-le dans ma boutique.", "I'm adding a product: [its name], at €[its price]. I'm attaching its photo. Write its page and put it in my store."] },
  { id: "liste-de-produits", groupe: "offre", onglet: "catalogue", pour: "products", gestes: ["catalogue.liste"], titre: ["Toute une liste de produits", "A whole list of products"],
    texte: ["Je te joins un tableau avec mes produits. Ajoute-les à mon catalogue et dis-moi ce qui manque pour les vendre.", "I'm attaching a spreadsheet with my products. Add them to my catalogue and tell me what's missing to sell them."] },
  { id: "rupture", groupe: "offre", onglet: "catalogue", pour: "products", gestes: ["catalogue.stock", "calendar.read", "calendar.move"], titre: ["Un produit en rupture", "A product out of stock"],
    texte: ["{vedette} est en rupture jusqu'au [date]. Mets son stock à zéro et dis-moi quelles publications et quelles publicités il vaut mieux décaler.", "{vedette} is out of stock until [date]. Set its stock to zero and tell me which posts and ads we should move."] },
  { id: "un-lot", groupe: "offre", onglet: "catalogue", pour: "products", gestes: ["shop.offers", "prix.calculer"], titre: ["Un lot qui donne envie d'en prendre plus", "A bundle that makes people take more"],
    texte: ["Propose-moi un lot avec {vedette} qui donne envie d'en prendre plus, avec son prix et ce qu'il me reste à chaque vente.", "Suggest a bundle with {vedette} that makes people want more, with its price and what I keep on each sale."] },
  { id: "ajouter-une-prestation", groupe: "offre", onglet: "produit", pour: "services", gestes: ["services.profile"], titre: ["Ajouter une prestation", "Add a service"],
    texte: ["J'ajoute une prestation : [son nom], à partir de [son prix] €. Écris-la avec des mots simples et ajoute-la à mon activité et à mon site.", "I'm adding a service: [its name], from €[its price]. Write it in plain words and add it to my business and my website."] },
  { id: "mieux-presenter", groupe: "offre", onglet: "produit", pour: "services", gestes: ["services.profile", "studio.apply"], titre: ["Mieux présenter une prestation", "Present a service better"],
    texte: ["Réécris la présentation de {vedette} pour quelqu'un qui n'y connaît rien : ce que je fais, comment ça se passe, ce que ça change pour lui.", "Rewrite the description of {vedette} for someone who knows nothing about it: what I do, how it goes, what it changes for them."] },
  { id: "horaires", groupe: "offre", onglet: "produit", pour: "services", gestes: ["services.profile", "partout.chercher"], titre: ["Mes horaires changent", "My opening hours change"],
    texte: ["Mes horaires changent : [mes nouveaux horaires]. Mets-les à jour partout où ils sont écrits.", "My opening hours change: [my new hours]. Update them everywhere they're written."] },
  { id: "conges", groupe: "offre", onglet: "rendez-vous", pour: "agenda", gestes: ["bookings.configure", "publications.gerer"], titre: ["Je ferme quelques jours", "I'm closing for a few days"],
    texte: ["Je ferme du [date] au [date]. Ferme mon agenda sur ces jours et prépare la publication qui l'annonce.", "I'm closing from [date] to [date]. Close my calendar on those days and prepare the post that announces it."] },
  { id: "carte", groupe: "offre", onglet: "carte", pour: "carte", gestes: ["contenus.lire", "studio.apply"], titre: ["Changer ma carte", "Change my menu"],
    texte: ["Sur ma carte, [ce plat] passe à [prix] € et j'ajoute [un nouveau plat] à [prix] €. Écris-le pour donner faim, sans rien inventer.", "On my menu, [this dish] goes to €[price] and I'm adding [a new dish] at €[price]. Make it sound delicious without making anything up."] },
  { id: "bien", groupe: "offre", onglet: "biens", pour: "biens", gestes: ["contenus.lire", "studio.apply"], titre: ["Un nouveau bien", "A new property"],
    texte: ["J'ai un nouveau bien : [type, ville, surface, prix, classe énergie]. Je te joins les photos. Prépare son annonce et dis-moi ce que la loi demande encore.", "I have a new property: [type, town, area, price, energy rating]. I'm attaching the photos. Prepare its listing and tell me what the law still requires."] },
  { id: "chantier", groupe: "offre", onglet: "realisations", pour: "realisations", gestes: ["photo.preparer", "contenus.lire"], titre: ["Montrer un travail terminé", "Show a finished job"],
    texte: ["Voici les photos d'un travail terminé à [ville] : [ce qu'on m'a demandé, ce que j'ai fait]. Ajoute-le à mes réalisations et prépare une publication pour le montrer.", "Here are the photos of a job finished in [town]: [what I was asked, what I did]. Add it to my projects and prepare a post to show it."] },

  // ------------------------------------------------------------------ ses prix et ses comptes
  { id: "bon-prix", groupe: "argent", onglet: "gestion", gestes: ["prix.calculer"], titre: ["Mon prix me fait-il gagner ma vie ?", "Does my price earn me a living?"],
    texte: ["Est-ce que le prix de {vedette} me fait vraiment gagner ma vie ? Dis-moi ce qu'il me reste à chaque vente et le prix à ne pas descendre.", "Does the price of {vedette} really earn me a living? Tell me what I keep on each sale and the price I shouldn't go below."] },
  { id: "changer-un-prix", groupe: "argent", onglet: "gestion", gestes: ["project.impact", "partout.chercher", "studio.apply"], titre: ["Changer un prix partout", "Change a price everywhere"],
    texte: ["Le prix de {vedette} passe à [nouveau prix] €. Change-le partout où il est écrit : site, publications, publicités, vidéos.", "The price of {vedette} goes to €[new price]. Change it everywhere it's written: website, posts, ads, videos."] },
  { id: "promotion", groupe: "argent", onglet: "gestion", gestes: ["prix.calculer", "shop.offers"], pour: "products", titre: ["Une promotion sans y perdre", "A promotion without losing money"],
    texte: ["Je voudrais faire une promotion sur {vedette}. Quelle remise puis-je me permettre sans y perdre, et comment l'annoncer ?", "I'd like to run a promotion on {vedette}. What discount can I afford without losing money, and how do I announce it?"] },
  { id: "devis", groupe: "argent", onglet: "gestion", pour: "services", gestes: ["gestion.preparer"], titre: ["Préparer un devis", "Prepare a quote"],
    texte: ["Prépare un devis pour [le client] : [ce qu'il demande, avec mes prix]. Je le relis avant de l'envoyer.", "Prepare a quote for [the customer]: [what they're asking for, with my prices]. I'll read it before sending it."] },
  { id: "on-me-doit", groupe: "argent", onglet: "gestion", gestes: ["gestion.lire", "message.preparer"], titre: ["Qui me doit de l'argent ?", "Who owes me money?"],
    texte: ["Qui me doit de l'argent, combien, et depuis quand ? Prépare un message de relance poli pour chacun.", "Who owes me money, how much, and since when? Prepare a polite reminder for each of them."] },
  { id: "question-de-droit", groupe: "argent", onglet: "gestion", gestes: ["droit.informer"], titre: ["Une question de droit ou d'impôts", "A legal or tax question"],
    texte: ["J'ai une question : [ma question sur la TVA, une étiquette, mes conditions de vente…]. Trouve la règle officielle et dis-moi simplement quoi faire.", "I have a question: [my question about VAT, a label, my terms of sale…]. Find the official rule and tell me simply what to do."] },

  // ------------------------------------------------------------------ ses clients
  { id: "repondre", groupe: "clients", onglet: "gestion", gestes: ["demandes.lire", "message.preparer"], faut: "site", titre: ["Répondre à mes demandes", "Reply to my requests"],
    texte: ["Lis les dernières demandes reçues sur mon site et prépare une réponse pour chacune, les plus urgentes d'abord.", "Read the latest requests received on my website and prepare a reply for each one, most urgent first."] },
  { id: "repondre-a-un-avis", groupe: "clients", onglet: "gestion", gestes: ["google.avis"], titre: ["Répondre à un avis", "Reply to a review"],
    texte: ["J'ai reçu cet avis, avec [sa note] étoiles : « [l'avis] ». Écris ma réponse, courte et sincère.", "I received this review, with [its rating] stars: “[the review]”. Write my reply, short and sincere."] },
  { id: "client-mecontent", groupe: "clients", onglet: "gestion", gestes: ["message.preparer"], titre: ["Un client mécontent", "An unhappy customer"],
    texte: ["Un client est mécontent : [ce qui s'est passé]. Aide-moi à trouver une solution juste, et écris ma réponse sans que ça s'envenime.", "A customer is unhappy: [what happened]. Help me find a fair solution, and write my reply without making things worse."] },
  { id: "demander-un-avis", groupe: "clients", onglet: "gestion", gestes: ["message.preparer", "gestion.lire"], titre: ["Demander un avis", "Ask for a review"],
    texte: ["Écris le message que j'envoie à mes clients pour leur demander un avis, simple et sans insister. Dis-moi à qui l'envoyer.", "Write the message I send my customers to ask for a review, simple and without pushing. Tell me who to send it to."] },
  { id: "petit-mot", groupe: "clients", onglet: "gestion", pour: "products", gestes: ["message.preparer"], titre: ["Le petit mot dans mes colis", "The little note in my parcels"],
    texte: ["Écris le petit mot que je glisse dans mes colis : un merci qui fait plaisir, et une raison de revenir.", "Write the little note I slip into my parcels: a thank-you that feels good, and a reason to come back."] },

  // ------------------------------------------------------------------ sa marque
  { id: "ma-phrase", groupe: "marque", onglet: "marque", gestes: ["brand.save"], titre: ["Ma phrase", "My sentence"],
    texte: ["Trouve la phrase qui dit clairement ce que fait {marque}, pour qui, et pourquoi me choisir. Propose-m'en trois et dis-moi laquelle tu prendrais.", "Find the sentence that clearly says what {marque} does, for whom, and why choose me. Give me three and tell me which one you'd pick."] },
  { id: "mon-histoire", groupe: "marque", onglet: "marque", gestes: ["memory.search", "studio.apply"], titre: ["Mon histoire", "My story"],
    texte: ["Écris l'histoire de {marque} en dix lignes, à partir de ce que je t'ai dit. Pose-moi d'abord les questions qui te manquent.", "Write the story of {marque} in ten lines, from what I told you. First ask me the questions you're missing."] },
  { id: "mes-mots", groupe: "marque", onglet: "marque", gestes: ["client.wording", "partout.chercher", "studio.apply"], titre: ["Mes mots à moi", "My own words"],
    texte: ["Ne dis plus « [ce mot] », dis « [celui-ci] ». Corrige-le partout où il est écrit.", "Don't say “[this word]” any more, say “[this one]”. Correct it everywhere it's written."] },
  { id: "changer-une-couleur", groupe: "marque", onglet: "marque", faut: "marque", gestes: ["project.impact", "brand.save"], titre: ["Changer une couleur", "Change a colour"],
    texte: ["Je voudrais une couleur plus [douce, vive, sombre…]. Dis-moi ce que ça change sur mon site et mes publications avant de le faire.", "I'd like a [softer, brighter, darker…] colour. Tell me what it changes on my website and posts before doing it."] },
  { id: "ameliorer-mon-logo", groupe: "marque", onglet: "marque", faut: "marque", gestes: ["logo.ameliorer"], titre: ["Améliorer mon logo", "Improve my logo"],
    texte: ["J'aime l'idée de mon logo, mais [ce qui me gêne]. Améliore-le en gardant son idée.", "I like the idea of my logo, but [what bothers me]. Improve it while keeping its idea."] },
  { id: "tout-se-ressemble", groupe: "marque", onglet: "marque", faut: "site", gestes: ["studio.inspect", "images.regarder", "partout.chercher"], titre: ["Vérifier que tout se tient", "Check that everything fits together"],
    texte: ["Vérifie que mon site, mes publications et mes publicités portent les mêmes mots, les mêmes couleurs, les bons prix et le bon logo. Dis-moi ce qui détonne.", "Check that my website, posts and ads carry the same words, the same colours, the right prices and the right logo. Tell me what stands out."] },

  // ------------------------------------------------------------------ son site
  { id: "oeil-neuf", groupe: "site", onglet: "boutique", faut: "site", gestes: ["custom.show", "custom.section"], titre: ["Mon site avec un œil neuf", "My website with fresh eyes"],
    texte: ["Regarde mon site comme quelqu'un qui ne me connaît pas : qu'est-ce qui l'arrête, qu'est-ce qui lui manque ? Donne-moi tes trois corrections les plus utiles.", "Look at my website as someone who doesn't know me: what stops them, what's missing? Give me your three most useful fixes."] },
  { id: "grande-photo", groupe: "site", onglet: "boutique", faut: "site", gestes: ["custom.photo"], titre: ["Changer la grande photo", "Change the main photo"],
    texte: ["Change la grande photo en haut de mon site : je voudrais [ce que j'imagine].", "Change the main photo at the top of my website: I'd like [what I have in mind]."] },
  { id: "titre-plus-fort", groupe: "site", onglet: "boutique", faut: "site", gestes: ["custom.section", "custom.edit"], titre: ["Un titre plus fort", "A stronger headline"],
    texte: ["Propose-moi trois titres pour le haut de mon site, plus clairs et qui donnent plus envie. Tu mettras celui que je choisis.", "Suggest three headlines for the top of my website, clearer and more appealing. You'll use the one I choose."] },
  { id: "ajouter-une-partie", groupe: "site", onglet: "boutique", faut: "site", gestes: ["custom.sections", "custom.structure"], titre: ["Ajouter une partie", "Add a section"],
    texte: ["Ajoute à mon site une partie sur [mes engagements, mon atelier, la livraison…]. Montre-moi où tu la mettrais.", "Add a section to my website about [my commitments, my workshop, delivery…]. Show me where you'd put it."] },
  { id: "questions-des-clients", groupe: "site", onglet: "boutique", faut: "site", gestes: ["custom.sections", "custom.structure"], titre: ["Les questions qu'on me pose", "The questions people ask me"],
    texte: ["Écris les questions qu'on se pose avant de me choisir, avec des réponses honnêtes, et ajoute-les à mon site. Demande-moi ce que tu ne sais pas.", "Write the questions people have before choosing me, with honest answers, and add them to my website. Ask me what you don't know."] },
  { id: "temps-fort", groupe: "site", onglet: "boutique", faut: "site", gestes: ["saison.campagne", "custom.edit", "custom.photo"], titre: ["Préparer mon site pour une fête", "Get my website ready for a holiday"],
    texte: ["Prépare mon site pour [Noël, la fête des Mères, les soldes…]. Dis-moi d'abord ce que tu changerais, et remets-le comme avant après.", "Get my website ready for [Christmas, Mother's Day, the sales…]. First tell me what you'd change, and put it back afterwards."] },
  { id: "relire-mon-site", groupe: "site", onglet: "boutique", faut: "site", gestes: ["site.relecture"], titre: ["Relire mon site en entier", "Read through my whole website"],
    texte: ["Relis mon site en entier : les liens, ce qui manque, ce que Google en montre. Dis-moi ce qui est à corriger, puis une seule amélioration, la plus utile.", "Read through my whole website: the links, what's missing, what Google shows. Tell me what needs fixing, then one improvement only, the most useful."] },
  { id: "mettre-en-ligne", groupe: "site", onglet: "boutique", pour: "services", faut: "site", gestes: ["site.enligne"], titre: ["Mettre mon site en ligne", "Put my website online"],
    texte: ["Qu'est-ce qui manque pour mettre mon site en ligne ? Dis-le-moi dans l'ordre et fais tout ce que tu peux faire toi-même.", "What's missing to put my website online? Tell me in order and do everything you can do yourself."] },
  { id: "ouvrir-ma-boutique", groupe: "site", onglet: "boutique", pour: "products", faut: "site", gestes: ["custom.install"], titre: ["Ouvrir ma boutique", "Open my store"],
    texte: ["Qu'est-ce qui manque pour ouvrir ma boutique ? Dis-le-moi dans l'ordre, fais ce que tu peux faire toi-même, puis guide-moi pour l'installer.", "What's missing to open my store? Tell me in order, do what you can yourself, then guide me through installing it."] },

  { id: "mes-imprimes", groupe: "marque", onglet: "imprimes", faut: "marque", gestes: ["imprimes.preparer"], titre: ["Ma carte de visite et mes affiches", "My business card and posters"],
    texte: ["Prépare ma carte de visite et une affiche pour [ma vitrine, mon étal, un marché]. Je veux les envoyer à mon imprimeur.", "Prepare my business card and a poster for [my window, my stall, a market]. I want to send them to my printer."] },

  // ------------------------------------------------------------------ photos et vidéos
  { id: "mes-photos", groupe: "images", onglet: "images", gestes: ["files.list", "images.regarder"], titre: ["Mes photos sont-elles assez bonnes ?", "Are my photos good enough?"],
    texte: ["Regarde mes photos et dis-moi lesquelles sont assez belles pour mon site. Pour les autres, explique-moi comment les refaire avec mon téléphone.", "Look at my photos and tell me which ones are good enough for my website. For the others, explain how to redo them with my phone."] },
  { id: "belle-scene", groupe: "images", onglet: "atelier", pour: "products", gestes: ["atelier.etat", "atelier.creer"], titre: ["Mon produit dans une belle scène", "My product in a beautiful scene"],
    texte: ["Mets {vedette} dans [une cuisine au petit matin, un salon en hiver…], avec une belle lumière. Garde mon produit exactement comme il est.", "Put {vedette} in [a kitchen at dawn, a living room in winter…], with beautiful light. Keep my product exactly as it is."] },
  { id: "fond-blanc", groupe: "images", onglet: "images", pour: "products", gestes: ["images.retoucher"], titre: ["Retirer un fond", "Remove a background"],
    texte: ["Retire le fond de la photo de {vedette}, pour que je puisse la mettre partout.", "Remove the background from the photo of {vedette}, so I can use it everywhere."] },
  { id: "video-gratuite", groupe: "images", onglet: "videos", gestes: ["video.montage"], titre: ["Une petite vidéo avec mes photos", "A short video with my photos"],
    texte: ["Monte une petite vidéo avec mes plus belles photos, une musique douce et une phrase de fin. Elle est pour [Instagram, TikTok…].", "Make a short video with my best photos, soft music and a closing line. It's for [Instagram, TikTok…]."] },
  { id: "avant-apres", groupe: "images", onglet: "videos", pour: "realisations", gestes: ["video.montage"], titre: ["Un avant et un après", "A before and after"],
    texte: ["Je te joins une photo d'avant et une photo d'après. Monte-les en une petite vidéo qui montre la différence.", "I'm attaching a before photo and an after photo. Turn them into a short video that shows the difference."] },
  { id: "quoi-filmer", groupe: "images", onglet: "videos", gestes: ["web.chercher"], titre: ["Quoi filmer avec mon téléphone", "What to film with my phone"],
    texte: ["Donne-moi cinq petites scènes à filmer avec mon téléphone cette semaine, avec ce que je montre et ce que je dis.", "Give me five little scenes to film with my phone this week, with what I show and what I say."] },

  // ------------------------------------------------------------------ ses publications
  { id: "aujourd-hui", groupe: "publications", onglet: "calendrier", gestes: ["calendar.read"], titre: ["Que publier aujourd'hui ?", "What should I post today?"],
    texte: ["Qu'est-ce que je publie aujourd'hui ? Donne-moi le texte et l'image, prêts à poster.", "What do I post today? Give me the text and the image, ready to post."] },
  { id: "prochaines-publications", groupe: "publications", onglet: "publications", faut: "marque", gestes: ["posts.plan", "posts.create", "calendar.plan"], titre: ["Mes prochaines publications", "My next posts"],
    texte: ["Prépare mes prochaines publications, toutes différentes, avec leur image et leur texte, puis range-les dans mon calendrier.", "Prepare my next posts, all different, with their image and text, then put them in my calendar."] },
  { id: "une-photo", groupe: "publications", onglet: "publications", faut: "marque", gestes: ["photo.preparer"], titre: ["Une photo, et tu fais le reste", "One photo, and you do the rest"],
    texte: ["Je te joins une photo : [ce qu'on y voit]. Prépare la fiche, la publication et la story, et montre-moi le tout avant de le mettre en ligne.", "I'm attaching a photo: [what it shows]. Prepare the page, the post and the story, and show me everything before it goes live."] },
  { id: "coulisses", groupe: "publications", onglet: "publications", gestes: ["photo.preparer", "publications.gerer"], titre: ["Raconter ma semaine", "Tell my week"],
    texte: ["Cette semaine, [ce que j'ai fait]. Je te joins une photo. Écris une publication qui le raconte comme je parle, sans en faire trop.", "This week, [what I did]. I'm attaching a photo. Write a post that tells it the way I speak, without overdoing it."] },
  { id: "nouveaute", groupe: "publications", onglet: "publications", gestes: ["publications.gerer"], titre: ["Annoncer une nouveauté", "Announce something new"],
    texte: ["J'ai une nouveauté : [laquelle]. Prépare la publication qui l'annonce, pour chacun de mes réseaux.", "I have something new: [what it is]. Prepare the post that announces it, for each of my networks."] },
  { id: "relire-mes-brouillons", groupe: "publications", onglet: "publications", gestes: ["posts.list", "posts.corriger"], titre: ["Relire mes brouillons", "Review my drafts"],
    texte: ["Relis mes brouillons de publications et dis-moi franchement lesquels arrêtent le regard. Corrige les autres.", "Review my draft posts and tell me honestly which ones catch the eye. Fix the others."] },
  { id: "decaler", groupe: "publications", onglet: "calendrier", gestes: ["calendar.read", "calendar.move"], titre: ["Décaler mes publications", "Move my posts"],
    texte: ["Je n'aurai pas le temps cette semaine : décale mes publications à la semaine prochaine.", "I won't have time this week: move my posts to next week."] },
  { id: "mes-profils", groupe: "publications", onglet: "publications", gestes: ["posts.profiles"], titre: ["La présentation de mes comptes", "My account bios"],
    texte: ["Réécris la présentation de mes comptes sur les réseaux : ce que je fais, pour qui, et comment me joindre.", "Rewrite the bios of my social accounts: what I do, for whom, and how to reach me."] },

  // ------------------------------------------------------------------ ses publicités
  { id: "premiere-publicite", groupe: "publicites", onglet: "publicites", gestes: ["prix.calculer", "web.chercher"], titre: ["Ma première publicité", "My first ad"],
    texte: ["Je n'ai jamais fait de publicité. J'ai [budget] € par mois : dis-moi par quoi commencer, sur quel réseau, et ce que je peux en attendre honnêtement.", "I've never run an ad. I have €[budget] a month: tell me where to start, on which network, and what I can honestly expect."] },
  { id: "creer-des-publicites", groupe: "publicites", onglet: "publicites", faut: "marque", gestes: ["ads.create"], titre: ["Créer mes publicités", "Create my ads"],
    texte: ["Prépare des publicités pour {vedette}, chacune avec sa propre idée, pour des clients différents.", "Prepare ads for {vedette}, each with its own idea, for different customers."] },
  { id: "combien-depenser", groupe: "publicites", onglet: "publicites", gestes: ["prix.calculer"], titre: ["Combien je peux dépenser", "How much I can spend"],
    texte: ["Combien puis-je dépenser en publicité pour vendre {vedette} une fois, sans perdre d'argent ?", "How much can I spend on ads to sell {vedette} once, without losing money?"] },
  { id: "lancer-pas-a-pas", groupe: "publicites", onglet: "publicites", gestes: ["ads.list", "ads.pack"], titre: ["Lancer ma publicité, pas à pas", "Launch my ad, step by step"],
    texte: ["Guide-moi pas à pas pour lancer ma publicité sur [Facebook, Instagram, Google…] : où cliquer, quoi choisir, quel budget.", "Guide me step by step to launch my ad on [Facebook, Instagram, Google…]: where to click, what to choose, what budget."] },
  { id: "corriger-une-publicite", groupe: "publicites", onglet: "publicites", gestes: ["ads.list", "ads.edit"], titre: ["Corriger une publicité", "Fix an ad"],
    texte: ["Dans ma publicité [laquelle], change [le texte, la photo, la couleur…].", "In my ad [which one], change [the text, the photo, the colour…]."] },

  // ------------------------------------------------------------------ être trouvé
  { id: "fiche-google", groupe: "trouve", onglet: "gestion", gestes: ["google.fiche"], titre: ["Ma fiche Google", "My Google profile"],
    texte: ["Aide-moi à tenir ma fiche Google : ce que j'écris, quelles photos je mets, et les publications du mois.", "Help me keep my Google profile up to date: what I write, which photos I add, and this month's posts."] },
  { id: "sujets-d-articles", groupe: "trouve", onglet: "blog", gestes: ["blog.topics", "blog.write"], titre: ["Un article que mes clients cherchent", "An article my customers look for"],
    texte: ["Propose-moi trois sujets d'articles que mes clients cherchent vraiment sur Google, puis écris celui que je choisis.", "Suggest three article topics my customers really search for on Google, then write the one I choose."] },
  { id: "mots-des-clients", groupe: "trouve", onglet: "boutique", faut: "site", gestes: ["web.chercher", "custom.show"], titre: ["Les mots que tapent mes clients", "The words my customers type"],
    texte: ["Quels mots tapent les gens qui cherchent ce que je vends ? Vérifie que mon site les emploie, sans en faire trop.", "What words do people type when they look for what I sell? Check that my website uses them, without overdoing it."] },
  { id: "concurrents", groupe: "trouve", onglet: "pilote", gestes: ["web.chercher", "web.lire"], titre: ["Ce que font mes concurrents", "What my competitors do"],
    texte: ["Regarde trois concurrents de {marque} : ce qu'ils font bien, ce qu'ils oublient, et ce que je peux faire de mieux qu'eux.", "Look at three competitors of {marque}: what they do well, what they miss, and what I can do better than them."] },
];

export type MonProjet = {
  business: "products" | "services";
  marque: string;
  /** Son produit ou sa prestation principale, si on le connaît. */
  vedette?: string | null;
  carte?: boolean; biens?: boolean; realisations?: boolean; agenda?: boolean;
  marquePrete: boolean; sitePret: boolean;
};

const pourLui = (l: Ligne, p: MonProjet): boolean => {
  const q = l.pour ?? "tous";
  if (q === "tous") return true;
  if (q === "products" || q === "services") return p.business === q;
  return !!p[q];
};
/** Un nom au milieu d'une phrase, sans la ponctuation qu'il aurait gardée. */
const net = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").replace(/[\s.,;:]+$/, "").trim();
const avecMajuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Les demandes de ce client, avec les noms de son projet ; celles qu'il peut faire maintenant d'abord, dans chaque groupe. */
export function demandesPour(p: MonProjet, lang: "fr" | "en" = "fr"): Demande[] {
  const i = lang === "en" ? 1 : 0, svc = p.business === "services";
  // Entre guillemets : « Bougie Figue » se lit bien au milieu de n'importe quelle phrase, sans article à deviner.
  const nom = net(p.vedette), vedette = nom ? (i ? `“${nom}”` : `« ${nom} »`) : (svc ? (["[ma prestation]", "[my service]"] as Deux) : (["[mon produit]", "[my product]"] as Deux))[i];
  const marque = net(p.marque) || (["mon entreprise", "my business"] as Deux)[i];
  const remplir = (t: string) => avecMajuscule(t.replaceAll("{marque}", marque).replaceAll("{vedette}", vedette));
  const rang = (g: GroupeDeDemandes) => GROUPES.findIndex((x) => x.id === g);
  return LIGNES.filter((l) => pourLui(l, p))
    .map((l) => ({ id: l.id, groupe: l.groupe, titre: l.titre[i], texte: remplir(l.texte[i]), onglet: l.onglet, attend: l.faut === "marque" && !p.marquePrete ? ("marque" as const) : l.faut === "site" && !p.sitePret ? ("site" as const) : null }))
    .sort((a, b) => rang(a.groupe) - rang(b.groupe) || Number(!!a.attend) - Number(!!b.attend));
}

export const nomDuGroupe = (id: GroupeDeDemandes, business: "products" | "services" | undefined, lang: "fr" | "en" = "fr"): string => {
  const g = GROUPES.find((x) => x.id === id);
  return g ? (business === "services" && g.nomServices ? g.nomServices : g.nom)[lang === "en" ? 1 : 0] : "";
};
