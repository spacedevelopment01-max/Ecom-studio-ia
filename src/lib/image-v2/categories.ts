/**
 * Image & Search Engine V2 (phase 5A) — compréhension des catégories de PRODUITS.
 *
 * Distinct du registre métier (services, `brain/trade.ts`) mais de même forme et compatible avec le Project Brain :
 * quelques catégories canoniques (alias FR/EN), un repli par secteur, puis un repli générique construit à partir du
 * libellé saisi. Pas de catalogue géant : une catégorie inconnue fonctionne toujours.
 *
 * Ce module dit OÙ et COMMENT un produit de cette famille se photographie (environnements, scènes d'usage, lumière),
 * ce qui est hors sujet, et quelles directions artistiques lui conviennent. Il ne dit rien du produit précis : son
 * identité réelle vient de `productIdentity` (faits confirmés, analyse des photos), jamais d'une supposition.
 */
import { auDebut, motsNus } from "../mots";
import type { Project } from "../projects";
import type { SectorId } from "../project-types";
import type { ArtDirectionId } from "./types";

export type CategorySource = "core" | "sector" | "generic";

export type ProductCategoryProfile = {
  id: string;
  labels: { fr: string; en: string };
  source: CategorySource;
  /** Lieux crédibles d'usage ou de présentation (anglais : vocabulaire des banques d'images et des modèles). */
  environments: string[];
  /** Scènes d'usage (sans le produit précis : les banques d'images n'ont pas le vôtre). */
  usage: string[];
  /** Les mêmes usages rédigés en français (textes des publicités : jamais le vocabulaire anglais des banques). */
  usageFr: string[];
  /** Univers du produit pour les photos libres : matière, lieu, geste — jamais le produit lui-même. */
  universeQueries: string[];
  /** Concepts hors sujet pour cette famille. */
  negative: string[];
  /** Directions artistiques adaptées, de la plus naturelle à la plus forte. */
  directions: ArtDirectionId[];
  /** Points de fidélité les plus fragiles pour cette famille (contrôle produit). */
  fidelityRisks: string[];
};

type CoreCategory = Omit<ProductCategoryProfile, "source" | "labels"> & {
  fr: string;
  en: string;
  match: RegExp;
  /** Alias sur le texte AVEC accents, quand l'accent distingue le mot (« thé » ≠ l'article anglais « the »). */
  matchAccented?: RegExp;
  sectors: SectorId[];
};

const COMMON_NEGATIVE = ["competitor brand logo", "unrelated product", "cartoon illustration", "watermark"];

const CORE: CoreCategory[] = [
  {
    id: "cosmetics",
    fr: "cosmétique",
    en: "cosmetics / skincare",
    match: /cosmet|serums?\b|cremes?\b(?! (?:brulee|de marrons?|anglaise|fraiche))|creams?\b|soins? (?:du|de la|des|pour|visage|peau|corps|cheveux|anti)|laits? (?:corps|corporel|hydratant|solaire|auto-?bronzant)|skincare|lotions?|baumes?|balms?\b|huiles? (?:visage|corps|de soin|seches?)|face oil|gommages?|exfoliants?|masques? (?:visage|cheveux|capillaires?)|demaquillants?|deodorants?|dentifrices?|vernis a ongles|mascaras?|rouges? a levres|lipsticks?|maquillages?|make-?up|parfums?\b|perfumes?|fragrances?|eaux? (?:de (?:toilette|parfum)|micellaires?)|colognes?|sels? de bain|bombes? de bain|gels? douche|shampo|savons?|soaps?\b/,
    sectors: ["beaute"],
    environments: ["bathroom shelf in natural light", "vanity table", "spa-like washbasin", "minimal stone surface"],
    usage: ["hands applying cream", "morning skincare routine", "texture swatch on skin"],
    usageFr: ["une routine du matin en quelques gestes", "la texture appliquée sur la peau", "un moment de soin chez soi"],
    universeQueries: ["skincare routine natural light bathroom", "botanical ingredients close up", "spa towel stone washbasin"],
    negative: ["medical syringe", "hospital", "before after skin", "heavy glitter"],
    directions: ["premium_photo", "minimal_studio", "natural_lifestyle", "editorial"],
    fidelityRisks: ["label text", "cap and pump shape", "liquid colour", "bottle proportions"],
  },
  {
    id: "beauty_tools",
    fr: "accessoire beauté",
    en: "beauty tool",
    match: /brosses?(?! (?:de|a) (?:wc|toilettes?|vaisselle))|brush(?:es)?\b|peignes?|combs?\b|seche[- ]cheveux|hair ?dryers?|lisseurs?|straighteners?|gua ?sha|rouleaux? de jade|jade rollers?|miroirs? (?:de poche|grossissants?|a main|lumineux|de maquillage)|rasoirs?|razors?\b|blaireaux?|epilateurs?|pinces? a epiler|limes? a ongles/,
    sectors: ["beaute"],
    environments: ["dressing table", "bright bathroom"],
    usage: ["hair styling at home", "self care moment"],
    usageFr: ["un coiffage réussi à la maison", "un moment pour soi"],
    universeQueries: ["self care routine bathroom mirror", "hair styling at home natural light"],
    negative: ["salon advertisement poster"],
    directions: ["natural_lifestyle", "minimal_studio", "premium_photo"],
    fidelityRisks: ["bristles and handle shape", "colour", "cable and buttons"],
  },
  {
    id: "tech",
    fr: "high-tech",
    en: "consumer electronics",
    match: /high[- ]?tech|electroni|gadgets?|casques?(?! (?:de |d'|a |anti)?(?:velo|moto|ski|chantier|equitation|cheval|protection|soudure|bruit))|headphones?|ecouteurs?|earbuds?|enceintes?(?! \w*grossesse)|speakers?|haut-?parleurs?|chargeurs?|chargers?|batteries? externes?|power ?banks?|claviers?|keyboards?|souris\b|tapis de souris|mouse\b|cameras?|appareils? photos?|drones?|montres? connectees?|bracelets? connectes?|smartwatch|tablettes?(?! de (?:chocolat|savon|cire))|tablets?\b|smartphones?|telephones?|coques? (?:de |pour )?(?:telephone|iphone|smartphone)|ordinateurs?|laptops?|supports? pour ordinateur|consoles? (?:de )?jeux|manettes?|projecteurs?|projectors?|videoprojecteurs?|imprimantes? 3d|cables?\b|usb\b|bluetooth|led\b|gps\b|objets? connectes?/,
    sectors: ["hightech"],
    environments: ["clean modern desk", "dark studio with controlled rim light", "contemporary living room", "urban commute"],
    usage: ["person using the device at a desk", "device on the go", "close-up of ports and buttons"],
    usageFr: ["au bureau, prêt à l'emploi", "partout avec vous", "chaque détail pensé pour l'usage"],
    universeQueries: ["modern minimal desk setup", "creative workspace night city light", "commute headphones city"],
    negative: ["circuit board cliché", "hologram", "matrix code", "neon glow overload"],
    directions: ["tech_universe", "minimal_studio", "product_demo", "premium_ad"],
    fidelityRisks: ["ports and buttons", "screen content", "logo position", "finish (matte or glossy)"],
  },
  {
    id: "home_decor",
    fr: "décoration",
    en: "home decor",
    match: /decorat|decors?\b|deco\b|vases?\b|bougies?|bougeoirs?|photophores?|candles?|coussins?|cushions?|plaids?|throws?\b|tapis|rugs?\b|cadres?\b|frames?\b|luminaires?|lampes?|lampadaires?|suspensions?\b|appliques?\b|guirlandes?|lamps?\b|miroirs?|mirrors?|wall art|affiches?|posters?|tableaux?\b(?! (?:de bord|blancs?|electriques?|d'affichage|excel|de donnees))|toiles?\b|sculptures?|statuettes?|plantes? artificielles?|cache-?pots?|pots? de fleurs?|linge de (?:lit|maison|table)|parures? de lit|housses? de couette|couettes?|draps?\b|taies?\b|rideaux?|voilages?|nappes?\b|serviettes?(?! hygien)|torchons?|edredons?|horloges?|paniers?\b|corbeilles?|duvets?\b|bedding|curtains?|towels?/,
    sectors: ["maison"],
    environments: ["sunlit living room", "scandinavian interior", "bedroom with linen", "architectural interior with clean lines"],
    usage: ["styled shelf", "cosy evening at home"],
    usageFr: ["une étagère qui a du caractère", "une soirée douce à la maison"],
    universeQueries: ["sunlit living room interior design", "scandinavian bedroom linen morning", "architectural interior soft light"],
    negative: ["messy room", "construction site", "empty white room"],
    directions: ["architectural", "warm_universe", "natural_lifestyle", "editorial"],
    fidelityRisks: ["material texture", "colour", "proportions in the room"],
  },
  {
    id: "kitchen",
    fr: "cuisine",
    en: "kitchenware",
    match: /ustensiles?|utensils?|cuisine\b|kitchen|poeles?|pans?\b|casseroles?|marmites?|cocottes?|faitouts?|cooking pots?|couteaux?|knife|knives|couverts?\b|planches? a decouper|cutting boards?|mugs?\b|tasses?|cups?\b|assiettes?|plates?\b|plats?\b|saladiers?|bols?\b|bowls?\b|verres?\b|carafes?|gobelets?|theieres?|cafetieres?|teapots?|coffee makers?|tabliers?|vaisselle|arts? de la table|boites? (?:a lunch|repas|a gouter)|lunch ?box/,
    sectors: ["maison", "alimentation"],
    environments: ["home kitchen worktop in daylight", "wooden table set for a meal", "open kitchen"],
    usage: ["cooking a family meal", "morning coffee", "serving food at the table"],
    usageFr: ["un repas en famille", "le café du matin", "le service à table"],
    universeQueries: ["home cooking kitchen daylight", "family dinner table wooden", "morning coffee kitchen counter"],
    negative: ["industrial restaurant kitchen", "fast food", "dirty dishes"],
    directions: ["warm_universe", "natural_lifestyle", "product_demo", "editorial"],
    fidelityRisks: ["handle and lid shape", "material finish", "size against hands"],
  },
  {
    id: "food",
    fr: "alimentation",
    en: "food & drink",
    matchAccented: /thés?(?!\p{L})/u,
    match: /teas?\b|cafes?\b|coffee|chocolats?|chocolates?|tablettes? de chocolat|cacao|epices?|spices?|miels?\b|honey|confitures?|jams?\b|biscuits?|cookies?|gateaux?|patisseries?|macarons?|bonbons?|confiseries?|vins?\b|wines?\b|champagnes?|bieres?|beers?\b|cidres?|rhums?|whisk(?:y|ey)s?|spiritueux|liqueurs?|jus\b|juices?\b|sirops?|limonades?|boissons?|huiles? d'olives?|olive oil|vinaigres?|moutardes?|sauces?|condiments?|terrines?|fromages?|charcuteries?|saucissons?|pates? (?:fraiches|artisanales|alimentaires)|riz\b|farines?|pains?\b|snacks?|granolas?|mueslis?|cereales?|fruits? secs|noix\b|infusions?|tisanes?|truffes?|caviar|foie gras|conserves?\b|plats? (?:prepares?|cuisines?)/,
    sectors: ["alimentation"],
    environments: ["rustic table in natural light", "kitchen counter", "picnic outdoors", "café table"],
    usage: ["pouring", "tasting", "breakfast table", "sharing with friends"],
    usageFr: ["à verser, à goûter", "la dégustation", "un petit-déjeuner qui change", "à partager entre amis"],
    universeQueries: ["breakfast table natural light", "tea ceremony cup steam", "farm ingredients harvest"],
    negative: ["fast food", "plastic packaging pile", "rotten"],
    directions: ["warm_universe", "editorial", "natural_lifestyle", "premium_photo"],
    fidelityRisks: ["packaging label", "product colour", "portion realism"],
  },
  {
    id: "fashion",
    fr: "mode",
    en: "fashion",
    match: /vetements?|clothing|apparel|cardigans?|knitwear|robes?\b|dress(?:es)?\b|t-?shirts?|tee-?shirts?|polos?\b|chemis(?:e|es|ier|iers)\b|shirts?\b|pulls?\b|pull-?overs?|sweat|hoodies?|vestes?|blousons?|blazers?|jackets?|manteaux?|parkas?|coats?\b|pantalons?|trousers|shorts?\b|bermudas?|leggings?|jeans?\b(?!-)|jupes?|skirts?|combinaisons?|chauss(?:ure|on|ette)s?|shoes?\b|baskets?\b|sneakers?|bottes?\b|bottines?|boots?\b|sandales?|espadrilles?|mocassins?|escarpins?|lingerie|soutiens?-?gorge|culottes?|boxers?\b|pyjamas?|maillots?|bikinis?|collants?|sous-?vetements?|mode\b|fashion|pret-?a-?porter/,
    sectors: ["mode"],
    environments: ["city street", "minimal studio backdrop", "natural outdoor light", "concept store"],
    usage: ["person wearing the garment", "outfit detail", "walking in the city"],
    usageFr: ["porté au quotidien", "le détail de la tenue", "en ville, à votre rythme"],
    universeQueries: ["street style city walk", "fashion editorial natural light", "minimal concept store interior"],
    negative: ["runway crowd", "mannequin", "shopping mall cliché"],
    directions: ["editorial", "natural_lifestyle", "minimal_studio", "premium_ad"],
    fidelityRisks: ["cut and fit", "fabric colour and pattern", "logo and labels", "stitching details"],
  },
  {
    id: "accessories",
    fr: "accessoires",
    en: "accessories",
    match: /sacs?\b|sacoches?|bags?\b|besaces?|cabas\b|tote ?bags?|pochettes?|valises?|bagages?|trousses?|portefeuilles?|wallets?|porte-?(?:cles|monnaie|cartes|documents?|passeports?)|maroquinerie|ceintures?|belts?\b|lunettes?|sunglasses|chapeaux?|hats?\b|bonnets?|casquettes?|caps?\b|bobs?\b|berets?|echarpes?|scar(?:f|ves)|foulards?|gants?\b|cravates?|bijoux?|jewel|colliers?(?! pour (?:chien|chat))|necklaces?|pendentifs?|bagues?\b|rings?\b|alliances?|bracelets?|joncs?\b|boucles? d'oreilles?|earrings?|montres?\b|watch(?:es)?\b|parapluies?|umbrellas?|barrettes?|chouchous?|headbands?/,
    sectors: ["mode", "bijoux"],
    environments: ["marble or wood surface with soft light", "worn in the city", "travel moment"],
    usage: ["accessory worn in daily life", "detail on hand or wrist"],
    usageFr: ["porté chaque jour", "le détail qui se remarque"],
    universeQueries: ["minimal flat lay leather texture", "city travel lifestyle detail", "soft light wrist detail"],
    negative: ["counterfeit luxury logos", "pawn shop"],
    directions: ["premium_photo", "editorial", "minimal_studio", "natural_lifestyle"],
    fidelityRisks: ["metal colour", "stone and engraving", "hardware shape", "logo"],
  },
  {
    id: "sport",
    fr: "sport",
    en: "sports & outdoors",
    match: /sports?\b|sportswear|fitness|yoga|tapis de yoga|pilates|halteres?|kettlebells?|dumbbells?|musculation|velos?\b|casques? (?:de |a )?(?:velo|ski|equitation)|bikes?\b|cycling|trottinettes?|skateboards?|skates?\b|rollers?\b|surfs?\b|paddles?\b|skis?\b|snowboards?|running|course a pied|randonnees?|hiking|camping|bivouac|tentes?\b|tents?\b|sacs? de couchage|gourdes?|water bottles?|raquettes?|rackets?|ballons?\b|balls?\b|gants? de boxe|cannes? a peche|peche (?:a la|au|en)|escalade|natation|plongee|golf\b|tennis|football|rugby|petanque/,
    sectors: ["sport"],
    environments: ["outdoor trail", "home workout corner", "gym with natural light", "mountain landscape"],
    usage: ["training session", "outdoor adventure", "post-workout recovery"],
    usageFr: ["l'entraînement", "l'aventure en plein air", "la récupération après l'effort"],
    universeQueries: ["trail running morning mountain", "home workout natural light", "outdoor hiking adventure"],
    negative: ["bodybuilding competition", "injury", "stadium crowd"],
    directions: ["natural_lifestyle", "product_demo", "editorial", "premium_ad"],
    fidelityRisks: ["shape and size", "colourway", "logo"],
  },
  {
    id: "pets",
    fr: "animaux",
    en: "pet supplies",
    match: /chiens?\b|dogs?\b|chats?\b|cats?\b|chatons?|chiots?|pupp(?:y|ies)|kittens?|animaux|animal|pets?\b|croquettes?|litieres?|litter\b|laisses?\b|leash|colliers? pour (?:chien|chat)|griffoirs?|arbres? a chat|scratch|aquariums?|niches?\b|gamelles?|oiseaux?\b|chevaux|cheval\b|selles? d'equitation/,
    sectors: ["animaux"],
    environments: ["cosy living room", "garden", "park walk"],
    usage: ["pet playing", "owner caring for the pet", "pet resting"],
    usageFr: ["le jeu", "les soins du quotidien", "le repos bien mérité"],
    universeQueries: ["dog walk park morning", "cat resting cosy living room", "pet owner playing at home"],
    negative: ["stray animal", "veterinary surgery", "wild animal"],
    directions: ["warm_universe", "natural_lifestyle", "product_demo"],
    fidelityRisks: ["size relative to the animal", "colour", "materials"],
  },
  {
    id: "toys",
    fr: "jouets",
    en: "toys & kids",
    match: /jouets?|toys?\b|jeux? (?:de (?:societe|construction|cartes|plateau)|educatifs?|d'eveil|en bois)|board games?|puzzles?|peluches?|doudous?|plush|poupees?|dolls?\b|legos?\b|figurines?|hochets?|eveil|briques? de construction|enfants?\b|bebes?\b|bab(?:y|ies)\b|kids?\b|children|deguisements?/,
    sectors: ["enfants"],
    environments: ["bright playroom", "family living room floor", "kindergarten-like table"],
    usage: ["child playing", "family game time"],
    usageFr: ["le jeu des enfants", "les moments en famille"],
    universeQueries: ["family playing together living room", "bright playroom natural light", "child hands building blocks"],
    negative: ["scary", "dangerous small parts close to mouth", "messy chaos"],
    directions: ["warm_universe", "natural_lifestyle", "graphic"],
    fidelityRisks: ["colours", "number of pieces shown", "safety markings"],
  },
  {
    id: "tools",
    fr: "outillage",
    en: "tools & DIY",
    match: /outils?\b|outillages?|tools?\b|perceuses?|drills?\b|visseuses?|tournevis|screwdrivers?|scies?\b|saws?\b|marteaux?|hammers?|cles? (?:a (?:molette|pipe|chocs)|plates?|dynamometriques?)|wrench|niveaux? laser|laser level|etablis?\b|workbench|bricolage|diy\b|jardinage|garden tools?|secateurs?|tondeuses? a gazon|tronconneuses?|ponceuses?|boites? a outils|quincaillerie/,
    sectors: ["maison", "artisanat"],
    environments: ["workshop bench", "renovation in progress", "garden shed"],
    usage: ["hands using the tool on a real task", "close-up of the work result"],
    usageFr: ["sur un vrai chantier", "un résultat net"],
    universeQueries: ["workshop bench tools natural light", "home renovation hands at work", "garden shed tools"],
    negative: ["injury", "industrial factory line"],
    directions: ["product_demo", "natural_lifestyle", "tech_universe"],
    fidelityRisks: ["body colour", "battery and chuck shape", "logo"],
  },
  {
    id: "wellness",
    fr: "bien-être",
    en: "wellness",
    match: /bien[- ]etre|wellness|massages?|relaxation|meditation|aromath|diffuseurs?|diffusers?|huiles? essentielles?|essential oils?|oreillers?|pillows?|sommeil|sleep|bouillottes?|complements?(?: alimentaires?|\b)|supplements?|vitamines?|cbd\b|encens|lithotherapie|acupression/,
    sectors: ["beaute", "maison"],
    environments: ["calm bedroom at dawn", "yoga corner", "bath with candles"],
    usage: ["relaxing evening ritual", "breathing and meditation", "restful sleep"],
    usageFr: ["un rituel du soir", "respirer, souffler", "un sommeil réparateur"],
    universeQueries: ["calm bedroom morning light", "meditation corner natural light", "relaxing bath ritual"],
    negative: ["medical claims", "pills pile", "hospital"],
    directions: ["warm_universe", "natural_lifestyle", "minimal_studio"],
    fidelityRisks: ["shape and fabric", "colour", "label"],
  },
  {
    id: "furniture",
    fr: "mobilier",
    en: "furniture",
    match: /mobilier|meubles?|furniture|fauteuils?|chaises?|chairs?\b|canapes?|sofas?|couch(?:es)?\b|tables?\b(?! de cuisson)|etageres?|shel(?:f|ves)\b|bibliotheques?|bookcases?|bureaux?\b|desks?\b|lits?\b|beds?\b|matelas|mattress|sommiers?|commodes?|buffets?|armoires?|tabourets?|bancs?\b|consoles?\b|chevets?|poufs?\b/,
    sectors: ["maison"],
    environments: ["sunlit living room", "reading corner by a window", "calm bedroom with natural light", "architectural interior with clean lines"],
    usage: ["a favourite reading corner", "a family gathered in the living room"],
    usageFr: ["un coin à soi pour lire", "le salon où l'on se retrouve"],
    universeQueries: ["sunlit living room interior design", "reading corner window armchair", "architectural interior soft light"],
    negative: ["messy room", "construction site", "furniture store aisle"],
    directions: ["architectural", "warm_universe", "natural_lifestyle", "editorial"],
    fidelityRisks: ["silhouette and proportions", "fabric or wood texture", "leg shape", "stitching details"],
  },
  {
    id: "baby",
    fr: "puériculture",
    en: "baby care",
    match: /poussettes?|strollers?|biberons?|tetines?|pacifiers?|porte-?bebes?|landaus?|turbulettes?|gigoteuses?|couches lavables|lits? bebe|puericulture|babyphones?|chaises? hautes?|layette|baby (?:carriers?|bottles?|monitors?)|bavoirs?|langes?\b/,
    sectors: ["enfants"],
    environments: ["bright nursery", "family living room floor", "park walk"],
    usage: ["a parent caring for a baby", "a walk with the baby"],
    usageFr: ["les premiers mois en douceur", "la promenade avec bébé"],
    universeQueries: ["bright nursery natural light", "family living room morning light"],
    negative: ["medical setting", "messy chaos"],
    directions: ["warm_universe", "natural_lifestyle", "minimal_studio"],
    fidelityRisks: ["straps and buckles", "fabric colour and pattern", "safety markings"],
  },
  {
    id: "plants",
    fr: "plantes & jardin",
    en: "plants & garden",
    match: /plantes?\b(?! artificielle)|plants?\b|graines?|seeds?\b|bulbes?\b|semences?|terreaux?|jardinieres?|cactus|succulentes?|bonsais?|bouquets?|fleurs?\b|flowers?\b|potagers?/,
    sectors: ["maison"],
    environments: ["sunlit windowsill", "green balcony", "garden shed"],
    usage: ["repotting a plant", "watering in the morning"],
    usageFr: ["un rempotage le dimanche", "du vert à la maison"],
    universeQueries: ["plants sunlit windowsill", "green balcony morning light", "potting table garden"],
    negative: ["wilted plant", "artificial flowers"],
    directions: ["natural_lifestyle", "warm_universe", "editorial"],
    fidelityRisks: ["plant species", "pot shape", "leaf colour"],
  },
  {
    id: "appliances",
    fr: "électroménager",
    en: "home appliances",
    match: /electromenager|aspirateurs?|vacuums?\b|purificateurs?|air (?:purifiers?|fryers?)|ventilateurs?|climatiseurs?|machines? a (?:cafe|laver|coudre|pain|glacons|pates)|coffee machines?|bouilloires?|kettles?|grille-?pain|toasters?|fers? a repasser|radiateurs?|humidificateurs?|deshumidificateurs?|friteuses?|blenders?|mixeurs?|robots? (?:aspirateurs?|de cuisine|patissiers?|cuiseurs?|menagers?|tondeuses?)|fours?\b|micro-?ondes|refrigerateurs?|tables? de cuisson/,
    sectors: ["maison"],
    environments: ["home kitchen worktop in daylight", "contemporary living room", "tidy laundry corner"],
    usage: ["the appliance at work in a real home", "close-up of the controls"],
    usageFr: ["la maison qui tourne toute seule", "un geste, et c'est fait"],
    universeQueries: ["modern kitchen worktop daylight", "contemporary living room clean"],
    negative: ["appliance store aisle", "dirty dishes"],
    directions: ["product_demo", "minimal_studio", "natural_lifestyle"],
    fidelityRisks: ["ports and buttons", "body colour", "logo", "size in the room"],
  },
  {
    id: "books",
    fr: "livres",
    en: "books",
    match: /livres?\b|books?\b|romans?\b|novels?\b|bandes? dessinees?|bd\b|mangas?|magazines?\b/,
    sectors: ["artisanat"],
    environments: ["reading corner by a window", "wooden desk with daylight", "cosy café table"],
    usage: ["reading by the window", "browsing the pages"],
    usageFr: ["une soirée de lecture", "quelques pages, au calme"],
    universeQueries: ["reading corner window light", "open book wooden table"],
    negative: ["bookstore crowd"],
    directions: ["editorial", "warm_universe", "minimal_studio"],
    fidelityRisks: ["cover artwork", "title text", "thickness"],
  },
  {
    id: "music",
    fr: "instruments de musique",
    en: "musical instruments",
    match: /instruments? de musique|musical instruments?|guitares?|guitars?\b|pianos?\b|violons?|violins?\b|ukuleles?|flutes? (?:a bec|traversieres?)|batteries? (?:acoustiques?|electroniques?)|percussions?|saxophones?|trompettes?|partitions?|drums?\b|accordeons?/,
    sectors: [],
    environments: ["quiet rehearsal room", "home music corner", "small stage with warm light"],
    usage: ["practising at home", "playing for friends"],
    usageFr: ["les premières notes à la maison", "un morceau entre amis"],
    universeQueries: ["home music corner warm light", "rehearsal room instruments"],
    negative: ["concert crowd", "broken instrument"],
    directions: ["warm_universe", "editorial", "premium_photo"],
    fidelityRisks: ["strings and keys", "wood finish", "logo"],
  },
  {
    id: "auto",
    fr: "auto & moto",
    en: "car & motorcycle",
    match: /(?:pieces?(?: detachees?)?|accessoires?|entretien|equipements?) (?:pour )?(?:auto|moto|voiture)s?\b|housses? (?:de |pour )?(?:siege|voiture|moto)|tapis (?:de |pour )?voiture|voitures?\b|autos?\b(?!-)|motos?\b|casques? (?:de |a )?moto|jantes?|pneus?|retroviseurs?|car accessor|motorcycle|tyres?\b|tires?\b/,
    sectors: [],
    environments: ["clean garage with natural light", "car interior in daylight", "open road at sunset"],
    usage: ["fitting the part", "on the road"],
    usageFr: ["posé en quelques minutes", "sur la route, tranquille"],
    universeQueries: ["open road sunset car", "clean garage natural light"],
    negative: ["car crash", "junkyard"],
    directions: ["product_demo", "premium_ad", "tech_universe"],
    fidelityRisks: ["fit and shape", "material finish", "logo"],
  },
  {
    id: "stationery",
    fr: "papeterie & artisanat",
    en: "stationery & crafts",
    match: /papeteries?|stationery|carnets?|notebooks?|cahiers?|stylos?|pens?\b|crayons?|agendas?|planners?|calendriers?|cartes?\b|cards?\b|enveloppes?\b|faire-?parts?|stickers?|autocollants?|ceramiques?|ceramics?|poteries?|pottery|fait[- ]main|handmade|tricots?|laines? a tricoter|pelotes?|knit|couture|sewing|tissus? au metre|mercerie|broderies?|peintures? (?:a l'huile|acrylique|aquarelle|pour artistes?)|pinceaux?|aquarelles?|loisirs? creatifs?|scrapbooking/,
    sectors: ["artisanat"],
    environments: ["wooden desk with daylight", "maker workshop", "cosy café table"],
    usage: ["writing by hand", "maker at work", "gift wrapping"],
    usageFr: ["écrire à la main", "créer de ses mains", "un cadeau bien emballé"],
    universeQueries: ["handwriting notebook wooden desk", "maker workshop hands crafting", "gift wrapping natural light"],
    negative: ["office supply store aisle"],
    directions: ["warm_universe", "editorial", "natural_lifestyle"],
    fidelityRisks: ["paper and cover texture", "colour", "printed pattern"],
  },
  {
    id: "digital",
    fr: "produit numérique",
    en: "digital product",
    match: /logiciels?|software|saas\b|applications?\b|apps?\b|e-?books?|formations? en ligne|online courses?|templates?\b|modeles? (?:numeriques?|canva|notion|excel)|plugins?|abonnements? en ligne|digital|fichiers? numeriques?|presets?/,
    sectors: ["artisanat", "hightech"],
    environments: ["clean desk with laptop", "focused work session", "editorial graphic layout"],
    usage: ["person working on a laptop", "team collaboration", "learning online"],
    usageFr: ["travailler plus simplement", "à plusieurs, au même endroit", "apprendre en ligne"],
    universeQueries: ["focused work laptop clean desk", "team collaboration bright office", "online learning at home"],
    negative: ["matrix code", "hacker hoodie", "fake dashboard numbers"],
    directions: ["graphic", "editorial", "tech_universe"],
    fidelityRisks: ["interface screenshots must be real", "no invented figures on screens"],
  },
];

/** Repli par secteur : quand le libellé ne correspond à aucune catégorie canonique. */
const SECTOR_FALLBACK: Partial<Record<SectorId, string>> = {
  beaute: "cosmetics",
  mode: "fashion",
  bijoux: "accessories",
  maison: "home_decor",
  hightech: "tech",
  sport: "sport",
  alimentation: "food",
  enfants: "toys",
  animaux: "pets",
  artisanat: "stationery",
};

const LUES = CORE.map((c) => ({ c, sans: auDebut(c.match), avec: c.matchAccented ? auDebut(c.matchAccented) : null }));
/** À qui l'objet s'adresse l'emporte sur ce qu'il est : une brosse « pour chien » n'a rien à faire sur une coiffeuse. */
const POUR_ANIMAUX = /\bpour (?:l[ea]s? |votre |mon |son |petits? |grands? )*(?:chiens?|chats?|chiots?|chatons?|animaux|animal|lapins?|oiseaux|poules?|chevaux|cheval|rongeurs?)\b|\bfor (?:dogs?|cats?|pets?|horses?)\b/;

/** Toutes les familles reconnues dans un texte : la première citée d'abord ; à égalité, l'expression la plus précise (« tapis de yoga »). */
function reconnues(texte: string): CoreCategory[] {
  const t = motsNus(texte), brut = texte.toLowerCase().replace(/[’`]/g, "'");
  if (POUR_ANIMAUX.test(t)) return [CORE.find((c) => c.id === "pets")!];
  return LUES.map(({ c, sans, avec }) => {
    const a = sans.exec(t), b = avec?.exec(brut) ?? null, m = a && b ? (a.index <= b.index ? a : b) : (a ?? b);
    return m ? { c, at: m.index, long: m[0].trim().length } : null;
  }).filter((x) => !!x).sort((x, y) => x.at - y.at || y.long - x.long).map((x) => x.c);
}

/** Le secteur d'un produit, lu dans ses mots ; null quand rien n'est sûr (jamais une devinette). */
export function secteurDuProduit(texte: string): SectorId | null {
  const c = reconnues(texte)[0];
  if (!c) return null;
  if (c.id === "accessories") return /\b(?:bijoux?|jewel\w*|colliers?|necklaces?|bagues?|rings?|alliances?|bracelets?|joncs?|boucles? d'oreilles?|earrings?|montres?|watch(?:es)?|pendentifs?)\b/.test(motsNus(texte)) ? "bijoux" : "mode";
  return c.sectors[0] ?? null;
}


const fromCore = (c: CoreCategory, source: CategorySource, label?: string): ProductCategoryProfile => ({
  id: c.id,
  labels: { fr: label || c.fr, en: c.en },
  source,
  environments: c.environments,
  usage: c.usage,
  usageFr: c.usageFr,
  universeQueries: c.universeQueries,
  negative: [...c.negative, ...COMMON_NEGATIVE],
  directions: c.directions,
  fidelityRisks: c.fidelityRisks,
});

/**
 * Catégorie d'un produit (déterministe, sans IA). La catégorie saisie et le nom priment sur le résumé (« crème » dans
 * un résumé de bougie ne fait pas une bougie un cosmétique). Ne renvoie jamais « rien » : secteur, puis générique.
 */
export function resolveProductCategory(input: { category?: string | null; name?: string | null; summary?: string | null; sector?: SectorId | null }): ProductCategoryProfile {
  for (const text of [input.category, input.name, input.summary]) {
    const c = text?.trim() ? reconnues(text)[0] : undefined;
    if (c) return fromCore(c, "core");
  }
  const label = (input.category || input.name || "").trim().slice(0, 80);
  const fb = input.sector ? SECTOR_FALLBACK[input.sector] : undefined;
  if (fb) return fromCore(CORE.find((c) => c.id === fb)!, "sector", label || undefined);
  // Générique : le libellé du client garde la précision ; scènes sûres (usage réel, lumière naturelle).
  return {
    id: "generic",
    labels: { fr: label, en: label },
    source: "generic",
    environments: ["clean neutral surface in natural light", "real home interior"],
    usage: label ? [`person using ${label} in daily life`] : ["person using the product in daily life"],
    usageFr: label ? [`${label}, au quotidien`] : ["au quotidien"],
    universeQueries: label ? [`${label} in daily life natural light`] : [],
    negative: COMMON_NEGATIVE,
    directions: ["minimal_studio", "natural_lifestyle", "product_demo"],
    fidelityRisks: ["shape", "colour", "logo and label"],
  };
}

export const coreCategoryIds = () => CORE.map((c) => c.id);

/** Identité RÉELLE d'un produit : seulement ce qui est confirmé ou vu sur ses photos ; le reste ne s'invente pas. */
export type ProductIdentity = {
  name: string;
  category: ProductCategoryProfile;
  shape: string | null;
  colors: string[];
  materials: string[];
  /** Dimensions connues (fait confirmé), sinon null. */
  dimensions: string | null;
  /** Caractéristiques confirmées par le client. */
  features: string[];
  labelText: string[];
  hasLogo: boolean;
  /** Ce qui ne doit JAMAIS être inventé ni modifié sur l'image. */
  neverInvent: string[];
  /** Photo de référence du produit disponible (détourage valide) : condition de toute image du produit. */
  hasReference: boolean;
};

export function productIdentity(p: Pick<Project, "product" | "catalog">, opts: { hasReference?: boolean } = {}): ProductIdentity {
  const pr = p.product;
  const confirmed = pr.facts.filter((f) => f.status === "confirmed");
  const dim = confirmed.find((f) => /dimension|taille|size|format|contenance|volume|capacit|poids|weight/i.test(`${f.key} ${f.label}`));
  const unknown = pr.facts.filter((f) => f.status === "unknown").map((f) => f.label);
  return {
    name: pr.name,
    category: resolveProductCategory(pr),
    shape: pr.visual?.shape ?? null,
    colors: (pr.visual?.colors ?? []).filter((c) => c.share >= 0.08).map((c) => c.name || c.hex),
    materials: pr.visual?.materials ?? [],
    dimensions: dim ? dim.value : null,
    features: confirmed.filter((f) => f !== dim).map((f) => `${f.label} : ${f.value}`).slice(0, 10),
    labelText: pr.visual?.labelText ?? [],
    hasLogo: !!pr.visual?.hasLogo,
    neverInvent: [
      "shape",
      "colour",
      "logo",
      "label and packaging text",
      "proportions",
      "components",
      ...unknown.map((u) => `${u} (inconnu)`),
      ...pr.claimsToAvoid.slice(0, 6),
    ],
    hasReference: !!opts.hasReference,
  };
}
