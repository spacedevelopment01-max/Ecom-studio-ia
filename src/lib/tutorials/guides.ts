/**
 * LES GUIDES DES ÉCRANS (réécrits le 22 décembre 2026). Un guide court par onglet : ce qu'on y fait, dans l'ordre, et les deux ou trois
 * choses qui bloquent. Les anciens décrivaient un Studio qui n'existe plus (« Trois pistes de logo », « Mise en scène », « Pack CapCut »).
 *
 * Chaque bouton cité entre guillemets « … » (en anglais, entre "…") existe mot pour mot à l'écran : `tests/guides-des-onglets.test.ts` le
 * vérifie, un libellé changé dans un onglet casse l'essai tant que son guide n'a pas suivi. SINA lit les mêmes guides (`studio.guide`)
 * quand un client lui demande où cliquer.
 */
import type { Bi, TutorialDef } from "./types";

const b = (fr: string, en: string): Bi => ({ fr, en });
const q = (question: Bi, reponse: Bi) => ({ q: question, a: reponse });

export const gestion: TutorialDef = {
  title: b("Gestion", "Business"),
  summary: b("Vos demandes, vos clients, vos devis, vos factures et vos marges, au même endroit.", "Your requests, customers, quotes, invoices and margins, in one place."),
  steps: [
    b("« Entreprise » se remplit une seule fois : ces informations s'impriment sur tous vos devis et toutes vos factures.", "Fill in \"Business details\" once: this information is printed on all your quotes and invoices."),
    b("« Demandes » réunit ce que vos visiteurs vous écrivent depuis votre site, les urgences en premier. Une réponse est déjà prête : complétez-la et envoyez-la, ou faites-en un devis.", "\"Requests\" gathers what visitors write to you from your website, urgent ones first. A reply is already prepared: complete it and send it, or turn the request into a quote."),
    b("« Clients » se remplit tout seul : qui écrit, réserve, signe ou achète y est rangé, avec son histoire. « Le bon moment pour leur écrire » dit à qui demander un avis, et qui recontacter un an après.", "\"Customers\" fills itself: anyone who writes, books, signs or buys is added, with their history. \"The right time to write to them\" shows whom to ask for a review, and whom to contact a year on."),
    b("« Devis et factures » : « Nouveau devis », vos lignes, vos prix, et les totaux se calculent seuls. Le client dit oui : touchez « Il a accepté », la facture reprend le devis. Sans réponse, la relance est prête.", "\"Quotes & invoices\": \"New quote\", your lines, your prices, and the totals add up by themselves. When the customer says yes, tap \"Accepted\": the invoice picks up the quote. No answer? The follow-up is ready."),
    b("« Marges » vous dit ce qu'il vous reste vraiment sur une vente, et le prix en dessous duquel vous perdez de l'argent.", "\"Margins\" tells you what you really keep on a sale, and the price below which you lose money."),
    b("SINA lit tout cela. Demandez-lui par exemple qui vous doit de l'argent, ou de préparer un devis avec vous.", "SINA reads all of this. Ask her, for example, who owes you money, or to prepare a quote with you."),
  ],
  faq: [
    q(b("Pourquoi « Nouveau devis » est-il grisé ?", "Why is \"New quote\" greyed out?"), b("Il manque une information de votre entreprise, ou un premier client. L'encadré « Avant votre premier document » vous y mène.", "Something is missing in your business details, or you have no customer yet. The \"Before your first document\" box takes you there.")),
    q(b("Puis-je modifier une facture déjà émise ?", "Can I change an issued invoice?"), b("Non, la loi l'interdit. « Faire un avoir » rend tout ou partie de son montant, avec son propre numéro.", "No, the law forbids it. \"Issue a credit note\" gives back all or part of its amount, with its own number.")),
    q(b("Le Studio envoie-t-il mes factures à l'administration ?", "Does the Studio send my invoices to the tax office?"), b("Non. Il prépare la facture au bon format ; entre entreprises, elle passe par la plateforme agréée que vous avez choisie.", "No. It prepares the invoice in the right format; between businesses, it goes through the approved platform you chose.")),
  ],
};

export const produit: TutorialDef = {
  title: b("Produit", "Product"),
  summary: b("Ce que SINA sait de votre produit : tout le reste s'en sert.", "What SINA knows about your product: everything else builds on it."),
  steps: [
    b("Ce que vous écrivez ici sert à votre boutique, à vos images et à vos publications.", "What you write here feeds your store, your images and your posts."),
    b("« Changer le nom, le prix ou le stock » ouvre la fiche de vente du produit, dans Catalogue.", "\"Change name, price or stock\" opens the product's sales page, in Catalog."),
    b("« Ajouter une information » note un fait : une matière, une taille, un délai. Dites « C'est sûr » ou « À vérifier » : SINA n'affirme jamais ce qui reste à vérifier.", "\"Add information\" records a fact: a material, a size, a lead time. Choose \"Certain\" or \"Needs review\": SINA never states what still needs checking."),
    b("« Photos du produit » : une photo nette du produit seul, sur un fond uni. Le Studio en retire le fond pour s'en servir partout.", "\"Product photos\": a sharp photo of the product alone, on a plain background. The Studio removes the background so it can be used everywhere."),
    b("« Photos en situation » : votre produit chez vous, en main, à table. La première ouvre votre boutique.", "\"Photos in use\": your product at home, in hand, on the table. The first one opens your store."),
    b("« Tailles, couleurs, parfums » : un nom, les valeurs séparées par des virgules, puis « Enregistrer les variantes ».", "\"Sizes, colours, flavours\": a name, the values separated by commas, then \"Save variants\"."),
  ],
  faq: [
    q(b("J'ai changé une information : et ce qui existe déjà ?", "I changed something: what about what already exists?"), b("SINA s'en sert pour tout ce qu'elle crée ensuite. Pour le reste, demandez-lui de le corriger partout : elle vous montre chaque endroit avant.", "SINA uses it for everything she creates next. For the rest, ask her to correct it everywhere: she shows you each place first.")),
    q(b("Ma photo n'a pas été détourée.", "The background wasn't removed from my photo."), b("Reprenez-la sur un fond d'une seule couleur, avec de la lumière du jour, sans rien d'autre autour du produit.", "Take it again on a single-colour background, in daylight, with nothing else around the product.")),
  ],
};

export const activite: TutorialDef = {
  title: b("Activité", "Business"),
  summary: b("Vos prestations, votre zone, vos horaires et vos coordonnées, écrits une seule fois.", "Your services, area, hours and contact details, written once."),
  steps: [
    b("Votre métier, une ou deux phrases pour vous présenter, et ce qui fait la différence. SINA s'en sert partout.", "Your trade, one or two sentences to introduce yourself, and what makes the difference. SINA uses it everywhere."),
    b("« Prestations » : un nom et quelques mots suffisent. Le prix et la durée ne s'affichent que si vous les indiquez.", "\"Services\": a name and a few words are enough. Price and duration only show if you give them."),
    b("« Zone, horaires et contact » : votre site les reprend en haut, en bas et sur la page Contact.", "\"Area, hours and contact\": your website uses them at the top, at the bottom and on the Contact page."),
    b("Choisissez comment vos clients vous contactent : rendez-vous, devis, appel ou formulaire. C'est le bouton principal de votre site.", "Choose how customers reach you: booking, quote, call or form. It's the main button on your website."),
    b("« À compléter » liste ce que vos clients chercheront et qui manque encore.", "\"To complete\" lists what your customers will look for and what's still missing."),
    b("« Photos de l'activité » : vos vraies photos, même prises au téléphone. Elles rendent le site bien plus crédible.", "\"Business photos\": your real photos, even taken with a phone. They make the website far more credible."),
  ],
  faq: [
    q(b("J'ai changé mes horaires : mes visiteurs les voient-ils ?", "I changed my hours: do my visitors see them?"), b("L'aperçu change tout de suite. Si votre site est déjà en ligne, touchez « Mettre mon site à jour », en haut de cette page.", "The preview changes right away. If your site is already live, tap \"Update my live site\" at the top of this page.")),
    q(b("Je ne veux pas afficher mes prix.", "I don't want to show my prices."), b("Laissez le prix vide : rien ne s'affiche à la place. « Sur devis » apparaît si vous proposez des devis.", "Leave the price empty: nothing shows instead. \"On quote\" appears if you offer quotes.")),
  ],
};

export const strategie: TutorialDef = {
  title: b("Angles", "Angles"),
  summary: b("À qui vous parlez, et ce qui lui donne envie.", "Who you speak to, and what makes them want it."),
  steps: [
    b("Un angle, c'est une clientèle et la façon de lui parler. Votre marque et votre offre ne changent pas.", "An angle is a group of customers and the way to speak to them. Your brand and your offer don't change."),
    b("« Demander mes trois angles » : SINA vous en propose trois, pour trois clientèles différentes, et vous dit lequel elle prendrait.", "\"Ask for my three angles\": SINA suggests three, for three different groups of customers, and tells you which one she'd pick."),
    b("Vous en choisissez un. Votre site, vos publications et vos publicités parlent alors à la même clientèle.", "You choose one. Your website, posts and ads then speak to the same customers."),
    b("Aucun ne vous tente ? « En demander trois autres », ou « Continuer sans angle » : SINA avance avec votre marque seule.", "None appeals to you? \"Ask for three others\", or \"Continue without an angle\": SINA carries on with your brand alone."),
    b("Vous pouvez en changer plus tard avec « Suivre cet angle ». Ce qui est déjà créé est gardé.", "You can change later with \"Follow this angle\". What's already created is kept."),
  ],
  faq: [
    q(b("Pourquoi je ne peux pas encore les demander ?", "Why can't I ask for them yet?"), b("Les angles s'appuient sur votre marque : ils arrivent dès que vous l'avez validée.", "Angles build on your brand: they come as soon as you've approved it.")),
    q(b("Est-ce que cela coûte quelque chose ?", "Does it cost anything?"), b("Les créer utilise une part de votre budget d'IA du mois, que SINA vous annonce avant. En choisir un autre est gratuit.", "Creating them uses a share of your monthly AI budget, which SINA tells you first. Choosing another one is free.")),
  ],
};

export const marque: TutorialDef = {
  title: b("Marque", "Brand"),
  summary: b("Votre nom, votre logo, vos couleurs, vos polices et votre charte.", "Your name, logo, colours, fonts and brand guide."),
  steps: [
    b("Votre marque se crée avec SINA, dans la conversation : l'idée, le nom, le logo, puis vos planches. Vous choisissez.", "Your brand is created with SINA, in the conversation: the idea, the name, the logo, then your boards. You choose."),
    b("Cet écran la réunit ensuite : votre logo, vos couleurs, vos polices, vos images et votre charte.", "This screen then brings it all together: your logo, colours, fonts, images and brand guide."),
    b("« Copier » prend le code d'une couleur. « Télécharger » garde un fichier sur votre appareil, pour votre imprimeur par exemple.", "\"Copy\" takes a colour's code. \"Download\" saves a file to your device, for your printer for example."),
    b("Pour changer quelque chose, un bouton par demande : « Changer une couleur », « Changer le logo », « Changer la police ». SINA vous répond dans la conversation, avec le prix si c'est payant.", "To change something, one button per request: \"Change a colour\", \"Change the logo\", \"Change the font\". SINA answers in the conversation, with the price if there is one."),
    b("« Vos imprimés », en haut : votre carte, vos étiquettes, vos affiches et votre code à scanner, prêts pour l'imprimeur.", "\"Your prints\", at the top: your card, labels, posters and scan code, ready for the printer."),
    b("Un changement suit partout. S'il reste un endroit à l'ancienne façon, SINA vous le dit.", "A change follows everywhere. If one place still shows the old version, SINA tells you."),
  ],
  faq: [
    q(b("J'ai déjà un logo, je veux le garder.", "I already have a logo and want to keep it."), b("Joignez-le dans la conversation et dites-le à SINA : elle construit votre marque autour.", "Attach it in the conversation and tell SINA: she builds your brand around it.")),
    q(b("J'ai changé le nom, mais mon logo porte l'ancien.", "I changed the name, but my logo shows the old one."), b("Demandez à SINA de le refaire avec le nouveau nom. Elle refait aussi votre planche.", "Ask SINA to redo it with the new name. She redoes your board too.")),
  ],
};

export const imprimes: TutorialDef = {
  title: b("Imprimés", "Print"),
  summary: b("Votre code à scanner et cinq supports à votre marque, prêts pour l'imprimeur.", "Your scan code and five prints in your brand, ready for the printer."),
  steps: [
    b("En haut, votre code à scanner : il mène à votre site, et vous voyez combien de fois il a servi. Si votre site change d'adresse, les codes déjà imprimés suivent.", "At the top, your scan code: it leads to your site, and you see how many times it was used. If your site changes address, printed codes follow."),
    b("Dessous, votre carte, votre étiquette, votre affiche, votre affichette de comptoir et votre véhicule. Touchez-en un pour l'ouvrir.", "Below, your card, label, poster, counter sign and vehicle. Tap one to open it."),
    b("« La mise en page » en propose deux ou trois. Les mots viennent de votre fiche : changez-les, l'aperçu suit.", "\"The layout\" offers two or three. The words come from your details: change them, the preview follows."),
    b("« Changer la photo » ouvre vos photos. Touchez ensuite ce qui doit rester au milieu du cadre.", "\"Change the photo\" opens your photos. Then touch what should stay in the middle of the frame."),
    b("« Le fichier de l'imprimeur » est à la vraie taille, prêt à envoyer. « Une image à envoyer » sert pour un message ou pour imprimer chez vous.", "\"The printer's file\" is at true size, ready to send. \"An image to send\" is for a message or for printing at home."),
  ],
  faq: [
    q(b("Pourquoi n'y a-t-il pas de code sur mes imprimés ?", "Why is there no code on my prints?"), b("Votre site n'est pas encore en ligne : un code imprimé qui ne mène nulle part resterait faux pour toujours. Si votre site est ailleurs, donnez son adresse avec « Mon site est ailleurs ».", "Your site isn't online yet: a printed code leading nowhere would stay wrong forever. If your site is elsewhere, give its address with \"My site is elsewhere\".")),
    q(b("Le bouton de l'imprimeur est grisé.", "The printer button is greyed out."), b("Un texte ne tient pas, ou la photo est trop petite et sortirait floue. La phrase sous l'aperçu dit quoi changer.", "A text doesn't fit, or the photo is too small and would print blurry. The sentence under the preview says what to change.")),
    q(b("Est-ce que cela coûte quelque chose ?", "Does it cost anything?"), b("Non. Le Studio les compose lui-même. Vous ne payez que votre imprimeur.", "No. The Studio composes them itself. You only pay your printer.")),
  ],
};

const EDITION = {
  regarder: b("Au centre, votre site tel que vos visiteurs le verront. « Ordinateur », « Tablette » et « Téléphone » changent la taille de l'aperçu.", "In the middle, your site as visitors will see it. \"Desktop\", \"Tablet\" and \"Phone\" change the preview size."),
  cliquer: b("Avec « Modifier », cliquez sur un titre, un texte, une photo ou un bouton, et changez-le vous-même. Avec « Naviguer », les liens fonctionnent comme en vrai.", "With \"Edit\", click a heading, a text, a photo or a button, and change it yourself. With \"Browse\", links work as they will live."),
  sina: b("Vous préférez le dire ? « Ou demandez-le à SINA » : elle change l'endroit que vous avez touché, et lui seul.", "Rather say it? \"Or ask SINA\": she changes the spot you clicked, and nothing else."),
  organiser: b("« Sections », « Pages » et « Menu » servent à ajouter, déplacer, cacher ou renommer.", "\"Sections\", \"Pages\" and \"Menu\" let you add, move, hide or rename."),
  revenir: b("Chaque changement garde la version d'avant : « Annuler » revient d'un pas, « Vos versions » revient plus loin.", "Every change keeps the previous version: \"Undo\" goes back one step, \"Your versions\" goes back further."),
};

export const boutique: TutorialDef = {
  title: b("Boutique", "Store"),
  summary: b("Regarder votre boutique, la retoucher et la mettre en vente.", "Look at your store, edit it and open it for sale."),
  steps: [EDITION.regarder, EDITION.cliquer, EDITION.sina, EDITION.organiser, EDITION.revenir,
    b("« Mettre en boutique » relit chaque page et vous dit ce qui manque. Quand tout y est, le Studio prépare le fichier à installer et vous guide.", "\"Send to store\" checks every page and tells you what's missing. Once it's complete, the Studio prepares the file to install and guides you.")],
  faq: [
    q(b("Je lis « Ta photo ici » dans l'aperçu.", "I see “Ta photo ici” in the preview."), b("Il manque une vraie photo à cet endroit. Ajoutez-la à la fiche du produit, dans Catalogue : elle prend sa place toute seule.", "A real photo is missing there. Add it to the product page, in Catalog: it takes its place by itself.")),
    q(b("Je ne peux pas changer un prix en cliquant dessus.", "I can't change a price by clicking on it."), b("Un prix se change dans Catalogue, une seule fois : toute la boutique suit.", "A price is changed in Catalog, once: the whole store follows.")),
  ],
};

export const site: TutorialDef = {
  title: b("Site", "Website"),
  summary: b("Regarder votre site, le retoucher et le mettre en ligne.", "Look at your website, edit it and put it online."),
  steps: [EDITION.regarder, EDITION.cliquer, EDITION.sina, EDITION.organiser, EDITION.revenir,
    b("« Mettre en ligne » relit chaque page et vous dit ce qui manque. Quand tout y est, vous choisissez l'adresse et vous publiez.", "\"Go live\" checks every page and tells you what's missing. Once it's complete, you choose the address and publish.")],
  faq: [
    q(b("J'ai changé quelque chose, mais mes visiteurs ne le voient pas.", "I changed something, but my visitors don't see it."), b("L'aperçu change tout de suite ; vos visiteurs voient vos changements quand vous les mettez en ligne. « Mettre mon site à jour » le fait depuis l'onglet où vous les avez faits.", "The preview changes right away; your visitors see your changes once you put them online. \"Update my live site\" does it from the tab where you made them.")),
    q(b("Où arrivent les messages de mes visiteurs ?", "Where do my visitors' messages arrive?"), b("Dans Gestion, rubrique « Demandes », et par e-mail à l'adresse que vous avez confirmée.", "In Business, under \"Requests\", and by email to the address you confirmed.")),
  ],
};

export const catalogue: TutorialDef = {
  title: b("Catalogue", "Catalog"),
  summary: b("Vos produits, écrits une seule fois : photos, prix, tailles, stock.", "Your products, written once: photos, prices, sizes, stock."),
  steps: [
    b("« Ajouter un produit » : un nom, un prix, une photo. Il reste en brouillon tant que vous n'avez pas touché « Mettre en vente ».", "\"Add a product\": a name, a price, a photo. It stays a draft until you tap \"Put on sale\"."),
    b("Tout ce que vous changez ici se voit aussitôt dans l'aperçu de votre boutique.", "Everything you change here shows right away in your store preview."),
    b("« Changer plusieurs prix » : augmentez ou baissez d'un pourcentage, relisez chaque nouveau prix, puis enregistrez.", "\"Change several prices\": raise or lower by a percentage, check each new price, then save."),
    b("« Importer ou exporter une liste » : votre tableur rentre d'un coup, et le Studio montre ce qui va changer avant de l'enregistrer.", "\"Import or export a list\": your spreadsheet goes in at once, and the Studio shows what will change before saving."),
    b("Vous ne vendez plus un produit ? Archivez-le : il quitte la boutique et reste gardé ici.", "No longer selling a product? Archive it: it leaves the store and stays here."),
    b("« Relier une boutique » envoie vos produits dans votre boutique, ou reprend les siens.", "\"Link a store\" sends your products to your store, or takes its own."),
  ],
  faq: [
    q(b("Que veut dire « Prix barré à confirmer » ?", "What does \"Crossed-out price to confirm\" mean?"), b("La loi demande d'indiquer le prix le plus bas des 30 jours avant une promotion. Écrivez-le dans la fiche, et le prix barré s'affiche.", "The law requires the lowest price of the 30 days before a promotion. Write it on the product page, and the crossed-out price shows.")),
    q(b("J'ai changé un prix : et mes publications ?", "I changed a price: what about my posts?"), b("Le Studio cherche où l'ancien prix est encore écrit et vous le montre. Vous corrigez tout d'un geste.", "The Studio looks for where the old price is still written and shows you. You correct everything in one tap.")),
  ],
};

export const biens: TutorialDef = {
  title: b("Biens", "Properties"),
  summary: b("Une fiche par bien, à vendre ou à louer ; votre site les affiche tout seul.", "One listing per property, for sale or rent; your website shows them by itself."),
  steps: [
    b("« Ajouter un bien » crée un brouillon, visible de vous seul.", "\"Add a property\" creates a draft that only you can see."),
    b("Remplissez la fiche. Le Studio vous dit ce qui manque, y compris ce que la loi demande dans une annonce : honoraires, diagnostic, copropriété.", "Fill in the listing. The Studio tells you what's missing, including what the law requires in an ad: fees, energy rating, co-ownership."),
    b("La première photo est celle de la couverture. Les flèches changent l'ordre.", "The first photo is the cover. The arrows change the order."),
    b("« Publier » le montre sur votre site. « C'est vendu » ou « C'est loué » le dit à vos visiteurs.", "\"Publish\" shows it on your website. \"It's sold\" or \"It's let\" tells your visitors."),
    b("Un bien archivé n'est plus montré nulle part et reste gardé ici.", "An archived property isn't shown anywhere any more and stays here."),
  ],
  faq: [
    q(b("Mon bien n'apparaît pas sur mon site en ligne.", "My property doesn't appear on my live site."), b("Votre site en ligne change quand vous le décidez : touchez « Mettre mon site à jour », en haut de cette page.", "Your live site changes when you decide: tap \"Update my live site\" at the top of this page.")),
    q(b("L'adresse exacte sera-t-elle affichée ?", "Will the exact address be shown?"), b("Seulement si vous le choisissez dans la fiche. Sinon, vos visiteurs lisent la ville et le secteur.", "Only if you choose so in the listing. Otherwise visitors read the town and the area.")),
  ],
};

export const carte: TutorialDef = {
  title: b("Carte", "Menu"),
  summary: b("Vos plats, leurs prix et leurs allergènes ; votre site les affiche tout seul.", "Your dishes, their prices and allergens; your website shows them by itself."),
  steps: [
    b("Commencez par vos rubriques : entrées, plats, desserts. « Ajouter la rubrique » en crée une.", "Start with your categories: starters, mains, desserts. \"Add category\" creates one."),
    b("« Ajouter un plat » : son nom, ce qu'il y a dedans, son prix, et ses allergènes à cocher.", "\"Add a dish\": its name, what's in it, its price, and its allergens to tick."),
    b("« C'est épuisé » le retire de la commande sans l'effacer. « De nouveau disponible » le remet.", "\"Sold out\" takes it off ordering without deleting it. \"Available again\" puts it back."),
    b("« Mettre en avant sur le site » montre un plat en grand, avec sa photo.", "\"Feature on the site\" shows a dish large, with its photo."),
    b("Votre site est déjà en ligne ? « Mettre mon site à jour » montre la nouvelle carte à vos clients.", "Is your site already live? \"Update my live site\" shows the new menu to your customers."),
  ],
  faq: [
    q(b("Pourquoi cocher les allergènes ?", "Why tick the allergens?"), b("C'est obligatoire : quatorze allergènes doivent être annoncés à vos clients. Cochez « Aucun des 14 » si le plat n'en contient pas.", "It's mandatory: fourteen allergens must be announced to your customers. Tick \"None of the 14\" if the dish has none.")),
    q(b("Mon prix change tous les jours.", "My price changes every day."), b("Laissez le prix vide et écrivez une mention à la place, par exemple « selon arrivage ».", "Leave the price empty and write a note instead, for example \"market price\".")),
  ],
};

export const realisations: TutorialDef = {
  title: b("Réalisations", "Projects"),
  summary: b("Ce que vous avez déjà fait : c'est ce qu'un futur client regarde en premier.", "What you've already done: it's what a future customer looks at first."),
  steps: [
    b("« Ajouter une réalisation » : deux ou trois photos et une phrase suffisent.", "\"Add a project\": two or three photos and one sentence are enough."),
    b("Dites ce qu'on vous a demandé et ce que vous avez fait, avec vos mots.", "Say what you were asked and what you did, in your own words."),
    b("Vous avez une photo d'avant ? Ajoutez-la : votre site montre l'avant et l'après.", "Do you have a before photo? Add it: your website shows the before and after."),
    b("« Publier » la montre sur votre site. « Retirer » l'enlève, et elle reste gardée ici.", "\"Publish\" shows it on your website. \"Remove\" takes it down, and it stays here."),
    b("Une belle réalisation fait aussi une belle publication : demandez-la à SINA.", "A fine project also makes a fine post: ask SINA for it."),
  ],
  faq: [
    q(b("Puis-je montrer la maison d'un client ?", "Can I show a customer's home?"), b("Demandez-lui son accord, et n'écrivez jamais son nom ni son adresse.", "Ask for their consent, and never write their name or address.")),
  ],
};

export const rendezvous: TutorialDef = {
  title: b("Rendez-vous", "Bookings"),
  summary: b("Vos prestations à réserver, vos horaires et votre agenda.", "Your bookable services, your hours and your calendar."),
  steps: [
    b("« Régler prestations et horaires » : ce qu'on peut réserver, combien de temps, qui reçoit, et quand.", "\"Set services and hours\": what can be booked, how long, who receives, and when."),
    b("« Ouvrir les réservations » met votre page de réservation en ligne. « Copier le lien » sert à la partager.", "\"Open bookings\" puts your booking page online. \"Copy link\" lets you share it."),
    b("Vos clients réservent seuls. La confirmation part par e-mail, et un rappel la veille.", "Your customers book by themselves. The confirmation goes out by email, and a reminder the day before."),
    b("« Ajouter un rendez-vous » note celui qu'on vous a demandé au téléphone.", "\"Add an appointment\" records one requested by phone."),
    b("« Déplacer » change le jour ou l'heure. Si votre client a laissé son e-mail, un message le prévient.", "\"Move\" changes the day or time. If your customer left an email, a message tells them."),
    b("« Fermetures exceptionnelles » : vos vacances, un jour férié. Personne ne peut réserver ces jours-là.", "\"Exceptional closures\": your holidays, a public holiday. Nobody can book on those days."),
    b("Un jour férié arrive et vos réservations sont ouvertes : le Studio vous demande si vous travaillez. Il ne ferme jamais à votre place.", "A public holiday is coming and your bookings are open: the Studio asks whether you're working. It never closes for you."),
  ],
  faq: [
    q(b("Mon site ne montre pas encore le bouton pour réserver.", "My website doesn't show the booking button yet."), b("S'il est déjà en ligne, touchez « Mettre mon site à jour » après avoir ouvert les réservations.", "If it's already live, tap \"Update my live site\" after opening bookings.")),
  ],
};

export const atelier: TutorialDef = {
  title: b("Atelier", "Workshop"),
  summary: b("De belles images et des vidéos qui donnent envie, avec votre vrai produit ou votre vrai métier.", "Beautiful images and videos that make people want it, with your real product or your real trade."),
  steps: [
    b("Choisissez « Image » ou « Vidéo », puis écrivez ce que vous voulez voir, avec vos mots.", "Choose \"Image\" or \"Video\", then write what you want to see, in your own words."),
    b("« Améliorer avec SINA (gratuit) » complète votre demande. Vous la relisez avant de créer.", "\"Improve with SINA (free)\" completes your request. You read it over before creating."),
    b("« Retoucher une image » : changer le fond, retirer un détail, agrandir le cadre, montrer l'avant et l'après.", "\"Edit an image\": change the background, remove a detail, enlarge the frame, show the before and after."),
    b("« Pour l'affiche et l'étal », gratuit : votre photo prend la forme de la feuille, votre produit reste entier, et le Studio vous dit si elle est assez grande.", "\"For posters and the stall\", free: your photo takes the shape of the sheet, your product stays whole, and the Studio tells you if it's large enough."),
    b("« Des vidéos pour vendre » : choisissez un modèle, vos photos, et lisez le prix avant d'accepter.", "\"Videos that sell\": pick a model, your photos, and read the price before accepting."),
    b("« Mes créations » garde tout. « Mettre dans une publication », « En faire une publicité » ou « Mettre sur mon site » s'en sert tout de suite.", "\"My creations\" keeps everything. \"Put in a post\", \"Make it an ad\" or \"Put on my site\" uses it right away."),
  ],
  faq: [
    q(b("Est-ce que cela coûte quelque chose ?", "Does it cost anything?"), b("Le prix est écrit sur chaque bouton, en part de votre budget d'IA du mois. Rien ne part sans votre accord.", "The price is written on each button, as a share of your monthly AI budget. Nothing starts without your consent.")),
    q(b("Mon produit a changé sur l'image.", "My product changed in the image."), b("Ne vous en servez pas : le Studio garde à part une création où votre produit n'est plus le même. Refaites-la depuis une photo plus nette.", "Don't use it: the Studio sets aside a creation where your product is no longer the same. Redo it from a sharper photo.")),
  ],
};

export const images: TutorialDef = {
  title: b("Images", "Images"),
  summary: b("Votre banque d'images, sans texte : votre site, vos publications et vos publicités y puisent.", "Your image bank, without text: your website, posts and ads draw from it."),
  steps: [
    b("« Importer » ajoute vos photos. Ce sont les plus précieuses : elles montrent ce que vous faites vraiment.", "\"Upload\" adds your photos. They're the most valuable: they show what you really do."),
    b("« Chercher des photos libres » : gratuites, pour une ambiance. Elles ne passent jamais pour les vôtres.", "\"Find royalty-free photos\": free, for a mood. They're never passed off as yours."),
    b("« Créer une image » : décrivez la scène ; le prix s'affiche avant de lancer.", "\"Create an image\": describe the scene; the price shows before you start."),
    b("Touchez une image pour la voir en grand. « Recadrer » et « Retirer le fond » sont gratuits, et l'image de départ ne bouge pas.", "Tap an image to see it large. \"Crop\" and \"Remove the background\" are free, and the original doesn't change."),
    b("De là, elle va dans une publication, une publicité ou à un endroit de votre site.", "From there it goes into a post, an ad or a spot on your website."),
    b("Une image supprimée attend dans « Supprimées » : « Restaurer » la remet en place.", "A deleted image waits in \"Deleted\": \"Restore\" puts it back."),
  ],
  faq: [
    q(b("Pourquoi l'image n'a-t-elle pas de texte ?", "Why does the image have no text?"), b("Elle sert ainsi partout. Le texte s'ajoute au moment de la publication ou de la publicité, et se corrige mot par mot.", "That way it works everywhere. Text is added when you make the post or ad, and is corrected word by word.")),
  ],
};

export const videos: TutorialDef = {
  title: b("Vidéos", "Videos"),
  summary: b("Votre banque de vidéos, et un montage gratuit avec vos photos.", "Your video bank, and a free edit made from your photos."),
  steps: [
    b("« Monter mes images » : vos photos, quelques mots, une musique, et la vidéo est prête. C'est gratuit.", "\"Edit my images\": your photos, a few words, some music, and the video is ready. It's free."),
    b("« Importer » ajoute ce que vous avez filmé avec votre téléphone.", "\"Upload\" adds what you filmed with your phone."),
    b("« Chercher des plans libres » : des plans gratuits, pour une ambiance.", "\"Find royalty-free clips\": free clips, for a mood."),
    b("« Créer un plan avec l'IA » part d'une de vos images. Le prix s'affiche avant de lancer.", "\"Create a clip with AI\" starts from one of your images. The price shows before you start."),
    b("Touchez une vidéo pour la regarder, la télécharger ou la mettre dans une publication.", "Tap a video to watch it, download it or put it in a post."),
  ],
  faq: [
    q(b("Ma vidéo n'apparaît pas tout de suite.", "My video doesn't appear right away."), b("Elle se prépare : vous pouvez quitter la page, elle arrive ici dès qu'elle est prête.", "It's being prepared: you can leave the page, it arrives here as soon as it's ready.")),
  ],
};

export const publications: TutorialDef = {
  title: b("Publications", "Posts"),
  summary: b("Écrire, relire et publier vos publications, d'un geste.", "Write, review and publish your posts, in one tap."),
  steps: [
    b("La vue d'ensemble montre ce qu'il y a à faire : les publications à publier, puis celles à relire.", "The overview shows what there is to do: the posts to publish, then those to review."),
    b("« Écrire ma publication » : vos photos, vos mots, vos réseaux. C'est gratuit, sans IA.", "\"Write my post\": your photos, your words, your networks. It is free, without AI."),
    b("Choisissez « Tout de suite », ou un jour et une heure : la publication va au calendrier.", "Choose \"Right now\", or a day and a time: the post goes to the calendar."),
    b("Le moment venu, touchez « Publier » : enregistrez l'image, copiez le texte, ouvrez le réseau, collez.", "When the time comes, tap \"Publish\": save the image, copy the text, open the network, paste."),
    b("Revenez et touchez « C'est publié ». Un geste de trop ? Annulez : elle revient à publier.", "Come back and tap \"It's posted\". One tap too many? Undo it: the post goes back to publish."),
    b("« À valider et suivre » range vos publications : à relire, à publier, prêtes, publiées. Cochez-en plusieurs pour les valider ensemble.", "\"Review and track\" sorts your posts: to review, to publish, ready, published. Tick several to approve them together."),
    b("Ouvrez une publication pour la corriger ou la copier pour un autre réseau.", "Open a post to correct it or copy it for another network."),
  ],
  faq: [
    q(b("Pourquoi une publication est-elle à corriger ?", "Why does a post need correcting?"), b("Ouvrez-la : la raison est écrite en haut, par exemple un prix qui a changé, avec le bouton pour la corriger.", "Open it: the reason is written at the top, for example a price that changed, with the button to correct it.")),
    q(b("J'ai supprimé une publication par erreur.", "I deleted a post by mistake."), b("Annulez dans la bande qui apparaît en bas de l'écran.", "Undo it in the bar that appears at the bottom of the screen.")),
    q(b("Et sur ma fiche Google ?", "What about my Google profile?"), b("« Fiche Google » a tout prêt à coller : votre description, vos horaires, vos prestations, et vos publications à venir. Quand quelque chose change chez vous, elle le signale.", "\"Google profile\" has everything ready to paste: your description, hours, services, and upcoming posts. When something changes on your side, it tells you.")),
    q(b("Le Studio publie-t-il à ma place ?", "Does the Studio publish for me?"), b("Non : il prépare l'image et le texte, et vous publiez dans votre réseau.", "No: it prepares the image and the text, and you publish in your network.")),
  ],
};

export const calendrier: TutorialDef = {
  title: b("Calendrier", "Calendar"),
  summary: b("Voir vos publications jour par jour et les déplacer.", "See your posts day by day and move them."),
  steps: [
    b("Chaque publication est à son jour, avec son heure. La couleur dit où elle en est : à relire, prête, à publier, publiée, à corriger.", "Each post sits on its day, with its time. The color says where it stands: to review, ready, to publish, published, to correct."),
    b("Passez du mois à la semaine, au jour ou à la liste avec les boutons du haut.", "Switch between month, week, day and list with the buttons at the top."),
    b("À la souris, glissez une publication sur un autre jour. Au doigt, tirez-la par ses six points. Elle garde son heure.", "With a mouse, drag a post to another day. With a finger, pull it by its six dots. It keeps its time."),
    b("Un jour vide ? Touchez le + pour y écrire une publication.", "An empty day? Tap the + to write a post there."),
    b("« Modifier le calendrier en une phrase » : dites par exemple que vous ne voulez rien le week-end. Vous voyez le résultat avant d'accepter.", "\"Edit the calendar in one sentence\": say, for example, that you want nothing on weekends. You see the result before accepting."),
  ],
  faq: [
    q(b("Je ne peux pas déplacer une publication sur un jour.", "I can't move a post to a day."), b("Ce jour est passé, ou il a déjà le nombre de publications prévu par votre forfait. Une phrase vous dit lequel des deux.", "That day is past, or it already has the number of posts included in your plan. A sentence tells you which.")),
    q(b("Je me suis trompé de jour.", "I picked the wrong day."), b("Annulez dans la bande qui apparaît en bas : la publication reprend sa place.", "Undo it in the bar at the bottom: the post goes back to its place.")),
  ],
};

export const publicites: TutorialDef = {
  title: b("Publicités", "Ads"),
  summary: b("Préparer vos publicités, puis les lancer vous-même, avec votre budget.", "Prepare your ads, then launch them yourself, with your budget."),
  steps: [
    b("« Créer une image » : votre vrai produit ou votre vrai métier, votre logo, vos couleurs. Chaque mot se change ensuite.", "\"Create an image\": your real product or trade, your logo, your colours. Every word can be changed afterwards."),
    b("« Préparer une campagne » : à qui vous parlez, ce que vous dites, sur quels réseaux.", "\"Prepare a campaign\": who you speak to, what you say, on which networks."),
    b("« Proposer les annonces dans cette langue » écrit des textes à relire. Rien n'est gardé sans vous.", "\"Draft ads in this language\" writes texts for you to review. Nothing is kept without you."),
    b("« Préparer le lancement » dit ce qui manque. « Télécharger le pack » réunit les images et les textes, réseau par réseau, avec le mode d'emploi.", "\"Prepare the launch\" says what's missing. \"Download the pack\" gathers images and texts, network by network, with instructions."),
    b("Vous lancez la publicité dans votre compte, avec votre budget. Le Studio ne dépense jamais rien à votre place.", "You launch the ad in your own account, with your budget. The Studio never spends anything for you."),
  ],
  faq: [
    q(b("Combien dépenser au début ?", "How much should I spend at first?"), b("Un petit montant que vous pouvez perdre sans regret, pendant quelques jours, sur une seule idée. SINA calcule avec vous ce que vous pouvez vous permettre par vente.", "A small amount you can lose without regret, for a few days, on a single idea. SINA works out with you what you can afford per sale.")),
    q(b("Pourquoi ma publicité n'est-elle pas diffusée ?", "Why isn't my ad running?"), b("Le Studio la prépare ; c'est vous qui la lancez, dans votre compte sur le réseau.", "The Studio prepares it; you're the one who launches it, in your account on the network.")),
  ],
};

export const blog: TutorialDef = {
  title: b("Blog", "Blog"),
  summary: b("Des articles qui répondent à ce que vos clients cherchent sur Google.", "Articles that answer what your customers search for on Google."),
  steps: [
    b("Un bon article répond à une seule question, celle qu'on vous pose souvent.", "A good article answers a single question, one you're often asked."),
    b("« Écrire moi-même » est gratuit. « Demander à SINA » : elle propose des sujets, vous choisissez, elle écrit.", "\"Write it myself\" is free. \"Ask SINA\": she suggests topics, you choose, she writes."),
    b("Relisez toujours. Ce qu'elle ne sait pas est marqué, à compléter par vous.", "Always read it over. What she doesn't know is marked for you to fill in."),
    b("« Publier sur mon site » le montre à vos visiteurs. « Retirer de mon site » l'enlève, et il reste gardé ici.", "\"Publish on my site\" shows it to your visitors. \"Remove from my site\" takes it down, and it stays here."),
    b("Un article met quelques semaines à être trouvé. Mieux vaut un article utile par mois que dix vides.", "An article takes a few weeks to be found. One useful article a month beats ten empty ones."),
  ],
  faq: [
    q(b("J'ai une boutique Shopify.", "I have a Shopify store."), b("Reliez-la dans Connexions : « Publier sur Shopify » envoie l'article dans son blog.", "Link it in Connections: \"Publish on Shopify\" sends the article to its blog.")),
  ],
};

export const prompts: TutorialDef = {
  title: b("Demandes prêtes", "Ready requests"),
  summary: b("Des phrases déjà écrites pour demander quelque chose à SINA.", "Sentences already written to ask SINA for something."),
  steps: [
    b("Les phrases sont rangées par ce que vous voulez faire, avec le nom de votre marque déjà dedans.", "The sentences are sorted by what you want to do, with your brand name already in them."),
    b("Touchez-en une : elle s'écrit dans la conversation avec SINA.", "Tap one: it's written into the conversation with SINA."),
    b("Remplacez ce qui est entre crochets, puis envoyez. Rien ne part tout seul.", "Replace what's in brackets, then send. Nothing is sent by itself."),
    b("Le cœur garde une phrase dans « Mes favorites ». Le crayon vous laisse l'écrire à votre façon, et « Garder ma version » la range avec vos demandes.", "The heart keeps a sentence in \"My favorites\". The pencil lets you write it your way, and \"Keep my version\" files it with your requests."),
  ],
  faq: [
    q(b("Je ne trouve pas ce que je cherche.", "I can't find what I'm looking for."), b("Écrivez-le à SINA avec vos mots : elle comprend. Ces phrases ne sont que des exemples.", "Write it to SINA in your own words: she understands. These sentences are only examples.")),
  ],
};

export const fichiers: TutorialDef = {
  title: b("Fichiers", "Files"),
  summary: b("Importer, retrouver et ranger vos photos, vidéos et documents.", "Upload, find and organize your photos, videos and documents."),
  steps: [
    b("Tous les fichiers du projet sont ici, rangés par dossier. Touchez un dossier pour l'ouvrir.", "All the project's files are here, sorted by folder. Tap a folder to open it."),
    b("« Importer » ajoute vos photos, vidéos et documents dans le dossier ouvert. Vous pouvez aussi les glisser dans la page.", "\"Upload\" adds your photos, videos and documents to the open folder. You can also drag them onto the page."),
    b("Un fichier trop lourd ou refusé ? Le Studio vous dit lequel, et pourquoi. Les autres sont bien importés.", "A file is too heavy or refused? The Studio tells you which one, and why. The others are uploaded."),
    b("Touchez un fichier pour le voir en grand, le renommer, le ranger, le télécharger ou en faire une publication.", "Tap a file to see it large, rename it, file it, download it or turn it into a post."),
    b("Cochez plusieurs fichiers pour les ranger ou les supprimer ensemble.", "Tick several files to file or delete them together."),
    b("Un fichier supprimé attend dans la corbeille : touchez « Remettre » pour le retrouver.", "A deleted file waits in the trash: tap \"Put back\" to get it back."),
    b("S'il sert encore dans une publication ou sur votre site, le Studio vous prévient avant.", "If it is still used in a post or on your site, the Studio warns you first."),
  ],
  faq: [
    q(b("Je ne retrouve pas une image.", "I can't find an image."), b("Tapez une partie de son nom dans « Chercher un fichier » : la recherche couvre tous les dossiers. Regardez aussi dans la corbeille.", "Type part of its name in \"Search for a file\": the search covers every folder. Also check the trash.")),
    q(b("Je n'arrive pas à supprimer un dossier.", "I can't delete a folder."), b("Un dossier doit être vide pour être supprimé. Les dossiers créés par le Studio restent.", "A folder must be empty to be deleted. Folders created by the Studio stay.")),
  ],
};

export const connexions: TutorialDef = {
  title: b("Connexions", "Connections"),
  summary: b("Relier votre boutique Shopify, WooCommerce ou PrestaShop.", "Link your Shopify, WooCommerce or PrestaShop store."),
  steps: [
    b("Vous avez déjà une boutique en ligne ? Touchez « Relier » à côté de son nom.", "You already have an online store? Tap \"Link\" next to its name."),
    b("La fenêtre vous dit, étape par étape, où trouver l'accès dans votre boutique. Le Studio ne demande jamais votre mot de passe.", "The window tells you, step by step, where to find the access in your store. The Studio never asks for your password."),
    b("Une fois reliée, votre boutique apparaît ici avec son état. « Ne plus relier » retire l'accès quand vous voulez.", "Once linked, your store appears here with its status. \"Unlink\" removes the access whenever you want."),
    b("Pour vos réseaux sociaux, rien à relier : le Studio prépare, et vous publiez d'un geste.", "For your social networks, nothing to link: the Studio prepares, and you publish in one tap."),
  ],
  faq: [
    q(b("Ma boutique refuse l'accès.", "My store refuses the access."), b("Recopiez l'adresse et les accès sans espace, puis vérifiez que tous les droits demandés sont donnés.", "Copy the address and the access keys again without spaces, then check that all requested permissions are granted.")),
  ],
};
