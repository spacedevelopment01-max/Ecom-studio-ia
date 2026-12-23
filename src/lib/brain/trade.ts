/**
 * Registre métier canonique du Project Brain (phase 2.0, lecture seule : il n'est encore branché sur aucun moteur).
 *
 * Organisation compacte et composable, sans liste géante :
 *  1. métiers canoniques (CORE) : quelques dizaines de métiers fréquents, chacun avec ses alias (expression FR/EN) ;
 *  2. combinaisons déclarées (« plâtrier peintre » = plâtrier + peintre) ;
 *  3. repli par secteur (SECTOR_FALLBACK) quand aucun métier canonique ne correspond ;
 *  4. repli générique : le libellé saisi par le client, avec les concepts négatifs communs.
 * Un métier inconnu fonctionne donc toujours ; aucune entrée n'est nécessaire avant que le studio le comprenne.
 *
 * Les requêtes de photos suivent ACTION + MÉTIER + ENVIRONNEMENT (jamais un mot seul comme « mur » ou « texture »).
 * Les concepts négatifs servent au tri, au contrôle qualité et aux exclusions des sources qui les acceptent :
 * ils ne sont pas collés tels quels dans chaque requête.
 */
import type { SymbolKind } from "../media/logo";
import { auDebut, motsNus } from "../mots";
import { SECTORS, type SectorId } from "../project-types";

export type TradeSource = "core" | "combo" | "sector" | "generic";

export type TradeProfile = {
  /** Identifiant canonique (« plasterer_painter ») ; « a+b » pour une composition non déclarée ; « sector:<id> » ou « generic ». */
  id: string;
  labels: { fr: string; en: string };
  sector: SectorId | null;
  /** D'où vient la compréhension : métier canonique, combinaison, repli secteur, repli générique. */
  source: TradeSource;
  /** Métiers canoniques reconnus, dans l'ordre du texte. */
  parts: string[];
  /** Gestes du métier (anglais, vocabulaire des banques d'images et des modèles). */
  actions: string[];
  visuals: { positive: string[]; negative: string[] };
  /** Requêtes de photos libres : ACTION + MÉTIER + ENVIRONNEMENT. */
  search: { queries: string[]; negative: string[] };
  icons: { keywords: string[]; avoid: string[] };
  symbol: SymbolKind | null;
};

type CoreTrade = {
  id: string;
  fr: string;
  en: string;
  sector: SectorId;
  /** Alias FR/EN, sur un texte en minuscules sans accents. */
  match: RegExp;
  /**
   * Alias sur le texte AVEC accents, quand l'accent distingue le métier d'un autre mot (« maçon » ≠ la ville de
   * « Mâcon » : sans accents, les deux s'écrivent « macon »). Remplace alors `match`.
   */
  matchAccented?: RegExp;
  /** Ce que le mot veut dire d'autre : « artiste peintre » n'est pas un peintre en bâtiment (texte sans accents). */
  sauf?: RegExp;
  actions: string[];
  positive: string[];
  negative?: string[];
  queries: string[];
  icons: string[];
  iconAvoid?: string[];
  symbol: SymbolKind | null;
};

/** Concepts hors sujet pour tout métier : décor seul, matière seule, objet isolé, photo de banque générique. */
export const GLOBAL_NEGATIVES = ["empty room", "bare wall", "wall texture", "background texture", "isolated object", "generic handshake", "office stock photo"];

const CORE: CoreTrade[] = [
  {
    // Lieu de loisir : l'univers (décors, cadenas, énigmes) se photographie très bien sans joueurs.
    id: "escape_game",
    fr: "escape game",
    en: "escape room",
    sector: "evenementiel",
    match: /escape ?(game|room)|salles? d.?enigmes?|jeux? d.?evasion|room escape|jeu d.?enquete grandeur nature/,
    actions: ["solving puzzles", "searching for clues", "opening a padlock", "team challenge"],
    positive: ["themed escape room interior with props", "padlocks and old keys on a wooden chest", "vintage clock and mysterious decor", "puzzle and riddle objects on a table"],
    negative: ["office stock photo", "empty white room"],
    queries: ["escape room", "escape room puzzle", "padlock old key", "vintage keys", "treasure chest", "mystery puzzle", "old clock vintage", "secret door", "detective magnifying glass", "hourglass", "riddle", "labyrinth"],
    icons: ["key", "lock", "puzzle", "clock"],
    iconAvoid: ["office"],
    symbol: "key",
  },
  {
    id: "plasterer",
    fr: "plâtrier",
    en: "plasterer",
    sector: "batiment",
    match: /pl[a]tr|plaquist|placo|\bstaffeur|\benduit|\bstuc|plasterer|drywall/,
    actions: ["plastering", "skim coating", "drywall installation", "jointing", "sanding"],
    positive: ["craftsman applying plaster", "drywall installation in a room under renovation", "smooth wall finishing", "interior renovation site"],
    negative: ["brick wall", "stone wall", "exterior facade", "construction crane"],
    queries: ["plasterer applying skim coat to interior wall", "drywall installer fixing plasterboard ceiling", "plasterer smoothing plaster with trowel"],
    icons: ["trowel", "ruler", "paint", "brush"],
    iconAvoid: ["wall", "bricks"],
    symbol: "brush",
  },
  {
    id: "painter",
    fr: "peintre en bâtiment",
    en: "interior painter",
    sector: "batiment",
    match: /peintre|peinture|painter|decorateur peintre/,
    sauf: /artistes? peintre|peintre (?:portrait|paysag|aquarell|animalier|d.art|sur )|peintures? (?:a l.huile|acrylique|artistique|sur (?:toile|porcelaine|soie|verre))|aquarell|(?:cours|ateliers?|stages?) (?:de |d.)(?:dessin|peinture|arts?)|portraitiste|painting (?:class|lesson)|fine art|oil paint|face paint|maquillage/,
    actions: ["painting", "wall preparation", "filling", "masking", "finishing"],
    positive: ["painter rolling paint on an interior wall", "decorator preparing a wall before painting", "freshly painted living room", "clean renovation work"],
    negative: ["art painting", "canvas painting", "isolated paint can", "graffiti", "brick wall", "artist", "canvas", "acrylic", "abstract", "fluid art", "palette knife", "easel", "watercolor", "model", "miniature", "airplane", "aircraft", "hobby", "toy", "figure"],
    queries: ["painter painting interior wall with roller", "decorator preparing wall before painting", "house painter painting living room ceiling"],
    icons: ["paint", "brush", "roller"],
    iconAvoid: ["palette", "wall", "bricks"],
    symbol: "brush",
  },
  {
    id: "mason",
    fr: "maçon",
    en: "mason",
    sector: "batiment",
    match: /\bmason|bricklay/,
    matchAccented: /maçon|\bmason|bricklay/,
    actions: ["bricklaying", "concrete work", "foundation work"],
    positive: ["mason laying bricks on a building site", "builder pouring concrete"],
    queries: ["mason laying bricks on building site", "builder pouring concrete foundation"],
    icons: ["bricks", "trowel", "building"],
    symbol: "house",
  },
  {
    id: "electrician",
    fr: "électricien",
    en: "electrician",
    sector: "batiment",
    match: /electricien|electricite|electrician|electrical/,
    actions: ["wiring", "electrical panel installation", "lighting installation"],
    positive: ["electrician working on an electrical panel", "electrician installing lighting in a home"],
    negative: ["lightning storm", "power lines landscape"],
    queries: ["electrician wiring electrical panel in home", "electrician installing ceiling light"],
    icons: ["bolt", "plug", "bulb"],
    symbol: "bolt",
  },
  {
    id: "plumber",
    fr: "plombier",
    en: "plumber",
    sector: "batiment",
    // Un plombier raconte souvent ce qu'il répare sans écrire « plombier » ; une fuite de toiture reste au couvreur.
    match: /plombier|plomberie|chauffagist|sanitaire|plumb|fuites? d.?eau|\b(?:reparation|recherche|detection|depannage) (?:et (?:reparation|recherche|detection) )?(?:de |des |d.)?fuites?\b(?! (?:de |du |en |sur )?(?:la )?toit)|debouchage|chauffe.?eau|chaudiere|robinetterie/,
    actions: ["pipe fitting", "boiler repair", "bathroom installation"],
    positive: ["plumber repairing pipes under a sink", "heating engineer servicing a boiler"],
    negative: ["water drop macro", "swimming pool"],
    queries: ["plumber repairing pipes under kitchen sink", "heating engineer servicing boiler"],
    icons: ["droplet", "tool", "pipe"],
    symbol: "drop",
  },
  {
    id: "carpenter",
    fr: "menuisier",
    en: "carpenter",
    sector: "batiment",
    match: /menuis|charpent|ebenist|carpent|joiner|woodwork/,
    actions: ["woodworking", "joinery", "furniture making", "installing doors"],
    positive: ["carpenter working wood in a workshop", "joiner installing a wooden door"],
    negative: ["forest", "log pile"],
    queries: ["carpenter working wood in workshop", "joiner installing wooden door in home"],
    icons: ["hammer", "saw", "ruler"],
    symbol: "wrench",
  },
  {
    id: "tiler",
    fr: "carreleur",
    en: "tiler",
    sector: "batiment",
    match: /carrel|tiler|tiling/,
    actions: ["tiling", "grouting", "floor laying"],
    positive: ["tiler laying floor tiles", "craftsman grouting bathroom tiles"],
    negative: ["tile pattern texture"],
    queries: ["tiler laying floor tiles in bathroom", "craftsman grouting wall tiles"],
    icons: ["layout-grid", "ruler"],
    symbol: "house",
  },
  {
    id: "roofer",
    fr: "couvreur",
    en: "roofer",
    sector: "batiment",
    match: /couvreu|toitur|zingu|roofer|roofing/,
    actions: ["roofing", "tile replacement", "gutter repair"],
    positive: ["roofer working on a tiled roof"],
    queries: ["roofer repairing tiled roof", "roofer installing roof tiles"],
    icons: ["home", "ladder"],
    symbol: "house",
  },
  {
    id: "gardener",
    fr: "paysagiste",
    en: "landscape gardener",
    sector: "batiment",
    match: /paysagis|(?:amenagements?|architectes?) paysag|jardinier|jardinage|(?:entretien|creation|amenagement|conception|tonte)s? (?:et (?:entretien|creation|amenagement) )?(?:de |du |des |d.)?(?:vos |votre |la |le )?(?:jardins?|espaces? verts?|pelouses?|gazon|terrains?)|jardins? et |espaces? verts?|elagu|taille de haies|gardener|gardening|landscap/,
    actions: ["garden design", "hedge trimming", "lawn care", "planting"],
    positive: ["landscape gardener trimming a hedge", "gardener planting in a garden"],
    queries: ["landscape gardener trimming hedge", "gardener planting flowers in garden"],
    icons: ["plant", "leaf", "tree"],
    symbol: "leaf",
  },
  {
    id: "hairdresser",
    fr: "coiffeur",
    en: "hairdresser",
    sector: "bienetre",
    match: /coiffeu|coiffure|barbier|hairdress|barber|hair salon/,
    actions: ["haircut", "hair colouring", "styling"],
    positive: ["hairdresser cutting a client's hair in a salon"],
    negative: ["wig on mannequin"],
    queries: ["hairdresser cutting client hair in salon", "barber trimming beard"],
    icons: ["scissors", "comb"],
    symbol: "scissors",
  },
  {
    id: "beautician",
    fr: "esthéticienne",
    en: "beautician",
    sector: "bienetre",
    match: /estheticien|soins? esthetiques?|instituts? de (?:beaute|soins?|bien.?etre)|beautician|beauty salon|nails?\b|ongles?\b|onglerie|manucur|massage|spa\b|epilation|soins? du visage/,
    sauf: /chirurg|medecine esthetique|massages? (?:canins?|equins?|cardiaque)|esthetique (?:auto|canin)/,
    actions: ["facial treatment", "massage", "manicure"],
    positive: ["beautician giving a facial treatment", "therapist giving a massage"],
    queries: ["beautician giving facial treatment in spa", "therapist giving relaxing massage"],
    icons: ["sparkles", "flower"],
    symbol: "drop",
  },
  {
    id: "physiotherapist",
    fr: "kinésithérapeute",
    en: "physiotherapist",
    sector: "sante",
    match: /kinesither|kine\b|physio|physical therap/,
    actions: ["physiotherapy session", "rehabilitation exercises", "manual therapy"],
    positive: ["physiotherapist treating a patient's shoulder"],
    negative: ["hospital corridor", "pills"],
    queries: ["physiotherapist treating patient shoulder", "patient doing rehabilitation exercise with therapist"],
    icons: ["stretching", "heartbeat"],
    symbol: "wave",
  },
  {
    id: "osteopath",
    fr: "ostéopathe",
    en: "osteopath",
    sector: "sante",
    match: /osteopath/,
    actions: ["manual therapy"],
    positive: ["osteopath treating a patient's back"],
    negative: ["hospital corridor", "pills"],
    queries: ["osteopath treating patient back", "manual therapy session with patient"],
    icons: ["stretching", "heartbeat"],
    symbol: "wave",
  },
  {
    id: "coach",
    fr: "coach sportif",
    en: "personal trainer",
    sector: "coaching",
    // « Coach de vie », « coach scolaire » : ses mots à lui, jamais une salle de sport.
    match: /coach(?:ing)?s? (?:sportif|sportive|sport|fitness|running|minceur|musculation)|personal trainer|preparat\w* physique|fitness|musculation|remise en forme|crossfit/,
    actions: ["personal training", "workout coaching"],
    positive: ["personal trainer coaching a client"],
    queries: ["personal trainer coaching client workout", "fitness coach training client outdoors"],
    icons: ["barbell", "run"],
    symbol: "bolt",
  },
  {
    id: "photographer",
    fr: "photographe",
    en: "photographer",
    sector: "evenementiel",
    match: /photograph/,
    actions: ["photo shoot", "event photography", "portrait session"],
    positive: ["photographer shooting a portrait session"],
    queries: ["photographer shooting portrait session", "event photographer at wedding"],
    icons: ["camera", "aperture"],
    symbol: "orbit",
  },
  // Restaurant distinct du traiteur : un restaurant n'est pas un service de buffet (libellé montré à l'IA et au client).
  {
    id: "restaurant",
    fr: "restaurant",
    en: "restaurant",
    sector: "restauration",
    match: /restaurants?\b|restaurat(?:eur|rice)s?\b(?! (?:et \w+ )?(?:de |d.|du |des |en ))|restauration\b(?: (?:rapide|traditionnelle|gastronomique|collective|de (?:rue|nuit))| ?$|(?! (?:et \w+ )?(?:de |d.|du |des |en )))|bistro|brasserie|cantine|cuisine (?:du (?:marche|monde|terroir|jour)|de (?:saison|marche|rue|bistrot)|vegeta|vegan|traditionnelle|gastronomique|maison\b)/,
    actions: ["cooking", "plating", "serving guests"],
    positive: ["chef plating dishes in a restaurant kitchen", "guests enjoying a meal in a restaurant"],
    queries: ["chef plating dishes in restaurant kitchen", "people enjoying a meal in a cosy restaurant"],
    negative: ["cartoon", "3d", "street food", "raw meat", "fast food", "ufo", "alien", "anime"],
    icons: ["chef-hat", "tools-kitchen"],
    symbol: "cup",
  },
  {
    id: "caterer",
    fr: "traiteur",
    en: "caterer",
    sector: "restauration",
    match: /traiteur|cuisinier\b|chef (?:cuisinier|a domicile)|caterer|catering|private chef/,
    actions: ["cooking", "plating", "catering service"],
    positive: ["chef plating dishes in a kitchen", "caterer serving a buffet"],
    queries: ["chef plating dishes in professional kitchen", "caterer serving buffet at event"],
    icons: ["chef-hat", "tools-kitchen"],
    symbol: "cup",
  },
  {
    id: "accountant",
    fr: "expert-comptable",
    en: "accountant",
    sector: "conseil",
    match: /comptab|accountant|bookkeep/,
    actions: ["client meeting", "advisory", "document review"],
    positive: ["advisor meeting a client in an office"],
    queries: ["advisor meeting client in office", "accountant reviewing documents with client"],
    icons: ["calculator", "briefcase"],
    symbol: "key",
  },
  {
    id: "lawyer",
    fr: "avocat",
    en: "lawyer",
    sector: "conseil",
    match: /avocate?s?\b|cabinet juridique|lawyer|attorney|solicitor/,
    sauf: /avocats? (?:bio|frais|murs?|toast)/,
    actions: ["client meeting", "advisory", "document review"],
    positive: ["advisor meeting a client in an office"],
    negative: ["gavel"],
    queries: ["lawyer meeting client in office", "lawyer reviewing documents at desk"],
    icons: ["scale", "briefcase"],
    symbol: "key",
  },
  {
    id: "notary",
    fr: "notaire",
    en: "notary",
    sector: "conseil",
    match: /notair|notary/,
    actions: ["client meeting", "advisory", "document review"],
    positive: ["advisor meeting a client in an office"],
    negative: ["gavel"],
    queries: ["notary signing documents with client", "advisor meeting client in office"],
    icons: ["scale", "briefcase"],
    symbol: "key",
  },
  {
    id: "realtor",
    fr: "agent immobilier",
    en: "real estate agent",
    sector: "immobilier",
    match: /immobili|real estate|realtor/,
    sauf: /diagnosti\w* (?:immobili|technique)|photograph\w* immobili|travaux immobili|home staging/,
    actions: ["property visit", "handing over keys"],
    positive: ["real estate agent showing a home to buyers"],
    queries: ["real estate agent showing house to couple", "agent handing keys to new homeowners"],
    icons: ["home", "key"],
    symbol: "key",
  },
  {
    id: "mechanic",
    fr: "mécanicien",
    en: "car mechanic",
    sector: "domicile",
    match: /garag|mecanicien|mecanique auto|carross|mechanic|auto repair|body shop/,
    sauf: /portes? (?:de |du |sectionnelles? de )?garage|garage a velos?|mecanicien\w* (?:velo|cycle|bateau|marine|agricole)/,
    actions: ["car repair", "bodywork", "car painting"],
    positive: ["mechanic repairing a car engine in a garage"],
    queries: ["mechanic repairing car engine in garage", "body shop technician painting car"],
    icons: ["car", "tool"],
    symbol: "car",
  },
  {
    id: "cleaner",
    fr: "agent d'entretien",
    en: "cleaning service",
    sector: "domicile",
    match: /menages?\b|nettoyage|cleaning|cleaner/,
    sauf: /nettoyage (?:et \w+ )?(?:de |des |du |d.)?(?:la |vos |votre |l.)?(?:interieur |exterieur )?(?:toit|facade|terrasse|auto|voiture|vehicul|canape|tapis|matelas|gouttiere|panneau)|dry cleaning|car clean/,
    actions: ["home cleaning", "office cleaning"],
    positive: ["cleaner cleaning a bright living room"],
    queries: ["professional cleaner cleaning living room", "cleaning service team in office"],
    icons: ["spray", "bucket"],
    symbol: "spark",
  },
];

/** Combinaisons fréquentes déclarées une fois (identifiant et libellés propres). */
const COMBOS: { parts: string[]; id: string; fr: string; en: string }[] = [{ parts: ["plasterer", "painter"], id: "plasterer_painter", fr: "plâtrier peintre", en: "plasterer / interior painter" }];

/** Repli par secteur : concepts sûrs quand aucun métier canonique ne correspond. */
const SECTOR_FALLBACK: Partial<Record<SectorId, { actions: string[]; positive: string[]; queries: string[]; icons: string[]; symbol: SymbolKind | null }>> = {
  batiment: { actions: ["renovation work", "installation", "repair"], positive: ["craftsman working on an interior renovation"], queries: ["craftsman working on interior renovation", "tradesman repairing home interior"], icons: ["tool", "home"], symbol: "house" },
  bienetre: { actions: ["treatment", "care session"], positive: ["professional giving a treatment to a client"], queries: ["professional giving wellness treatment to client"], icons: ["sparkles"], symbol: "drop" },
  sante: { actions: ["consultation", "care session"], positive: ["practitioner with a patient"], queries: ["practitioner consulting patient in practice"], icons: ["heartbeat"], symbol: "wave" },
  coaching: { actions: ["coaching session"], positive: ["coach with a client"], queries: ["coach working with client"], icons: ["run"], symbol: "bolt" },
  conseil: { actions: ["client meeting", "advisory"], positive: ["advisor meeting a client"], queries: ["advisor meeting client in office"], icons: ["briefcase"], symbol: "key" },
  restauration: { actions: ["cooking", "service"], positive: ["chef cooking in a kitchen"], queries: ["chef cooking in professional kitchen"], icons: ["chef-hat"], symbol: "cup" },
  immobilier: { actions: ["property visit"], positive: ["agent showing a home"], queries: ["real estate agent showing home"], icons: ["home"], symbol: "key" },
  formation: { actions: ["teaching", "workshop"], positive: ["trainer teaching a small group"], queries: ["trainer teaching small group workshop"], icons: ["school"], symbol: "spark" },
  evenementiel: { actions: ["event service"], positive: ["professional working at an event"], queries: ["professional working at private event"], icons: ["confetti"], symbol: "spark" },
  domicile: { actions: ["home service"], positive: ["professional helping at home"], queries: ["professional providing home service"], icons: ["home"], symbol: "house" },
  agence: { actions: ["client workshop", "design work"], positive: ["team working with a client"], queries: ["agency team working with client"], icons: ["device-laptop"], symbol: "orbit" },
};

export const norm = motsNus;
const uniq = <T,>(a: T[]) => [...new Set(a)];
const LUS = CORE.map((c) => ({ c, sans: auDebut(c.match), avec: c.matchAccented ? auDebut(c.matchAccented) : null }));

/** Métiers canoniques présents dans le texte, dans l'ordre d'apparition. */
function coreMatches(text: string): CoreTrade[] {
  const t = norm(text);
  const raw = text.toLowerCase();
  return LUS.map(({ c, sans, avec }) => ({ c, i: c.sauf?.test(t) ? -1 : avec ? raw.search(avec) : t.search(sans) }))
    .filter((x) => x.i >= 0)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.c);
}

/**
 * Comprend le métier à partir du texte (catégorie, nom de l'activité, prestations) et du secteur déjà détecté.
 * Déterministe, sans IA. Ne renvoie jamais « rien » : repli secteur puis repli générique.
 */
export function resolveTrade(text: string, sector?: SectorId | null): TradeProfile {
  const found = coreMatches(text);
  if (found.length) {
    const ids = found.map((c) => c.id);
    const combo = COMBOS.find((k) => k.parts.length === ids.length && k.parts.every((p) => ids.includes(p)));
    // Requêtes alternées (une par métier d'abord), comme les recherches actuelles par métier.
    const queries: string[] = [];
    for (let i = 0; i < Math.max(...found.map((c) => c.queries.length)); i++) for (const c of found) if (c.queries[i]) queries.push(c.queries[i]);
    const negatives = uniq([...found.flatMap((c) => c.negative ?? []), ...GLOBAL_NEGATIVES]);
    return {
      id: combo?.id ?? ids.join("+"),
      labels: combo ? { fr: combo.fr, en: combo.en } : { fr: found.map((c) => c.fr).join(" · "), en: found.map((c) => c.en).join(" / ") },
      sector: found[0].sector ?? sector ?? null,
      source: combo ? "combo" : "core",
      parts: ids,
      actions: uniq(found.flatMap((c) => c.actions)),
      visuals: { positive: uniq(found.flatMap((c) => c.positive)), negative: negatives },
      search: { queries: uniq(queries), negative: negatives },
      icons: { keywords: uniq(found.flatMap((c) => c.icons)), avoid: uniq(found.flatMap((c) => c.iconAvoid ?? [])) },
      symbol: found[0].symbol,
    };
  }
  // Le métier tel qu'il l'écrit : la première des lignes jointes par `tradeText`, jamais coupée au milieu d'un mot.
  const label = (text.trim().split(/[,.;\n]| · /)[0]?.trim() ?? "").replace(/^(.{0,80})(?:\s.*)?$/su, "$1").slice(0, 80);
  const fb = sector ? SECTOR_FALLBACK[sector] : undefined;
  if (fb) {
    const s = SECTORS.find((x) => x.id === sector)!;
    return {
      id: `sector:${sector}`,
      labels: { fr: label || s.label, en: s.labelEn },
      sector: sector!,
      source: "sector",
      parts: [],
      actions: fb.actions,
      visuals: { positive: fb.positive, negative: GLOBAL_NEGATIVES },
      // Le libellé du client garde la précision du métier ; le secteur apporte un environnement sûr.
      search: { queries: uniq([...(label ? [`${label} professional at work`] : []), ...fb.queries]), negative: GLOBAL_NEGATIVES },
      icons: { keywords: fb.icons, avoid: [] },
      symbol: fb.symbol,
    };
  }
  return {
    id: "generic",
    labels: { fr: label, en: label },
    sector: sector ?? null,
    source: "generic",
    parts: [],
    actions: [],
    visuals: { positive: label ? [`${label} professional at work`] : [], negative: GLOBAL_NEGATIVES },
    search: { queries: label ? [`${label} professional at work`, `${label} working with a client`] : [], negative: GLOBAL_NEGATIVES },
    icons: { keywords: [], avoid: [] },
    symbol: null,
  };
}

/** Texte métier d'un projet : catégorie, nom de l'activité et prestations (même base que les tables actuelles). */
export function tradeText(p: { product: { category?: string; name?: string; summary?: string }; services?: { services?: { name: string }[] } }): string {
  return [p.product.category, p.product.name, p.product.summary, ...(p.services?.services ?? []).map((s) => s.name)].filter(Boolean).join(" · ");
}

type AMetier = { product: { category?: string; name?: string; summary?: string; sector?: SectorId | null }; services?: { services?: { name: string }[] } };
/** Un intitulé qui ne nomme aucun métier (« Artisan », « Travaux ») : ses prestations disent alors ce qu'il fait. */
const VAGUE = /^(?:artisan\w*|entreprise|societe|prestataire|independant\w*|auto-?entrepreneu\w*|(?:multi-?)?services?|travaux|batiment|renovation|bricol\w*|depannage|entretien|reparations?)(?: (?:du batiment|a domicile|generale?|divers|tous? \w+|et .*|de .*))?$/;
const reconnu = (t: TradeProfile) => t.source === "core" || t.source === "combo";
/**
 * Le métier d'un projet. Ce qu'il écrit en titre décide ; ses prestations, seulement si le titre ne nomme aucun métier ; sa présentation,
 * en dernier : « fleuriste pour les restaurants » n'est pas un restaurant.
 */
export function tradeOf(p: AMetier): TradeProfile {
  const sector = p.product.sector ?? null, titre = [p.product.category, p.product.name].filter((x) => x?.trim()).join(" · "), prestations = (p.services?.services ?? []).map((s) => s.name).filter(Boolean).join(" · ");
  const t = resolveTrade(titre, sector);
  if (reconnu(t)) return t;
  if (!titre || VAGUE.test(norm(titre.split(" · ")[0].trim()))) {
    const s = resolveTrade(prestations, sector);
    if (reconnu(s)) return s;
    if (!titre) return resolveTrade(p.product.summary ?? "", sector);
  }
  return t;
}

/** Un geste (« Réparation de fuites ») se cherche au nom de celui qui le fait. */
const GESTE = /^(?:reparations?|poses?|entretiens?|installations?|creations?|depannages?|nettoyages?|renovations?|recherches?|fabrications?|travaux|services?|prestations?|soins?)\b/;
/** Ce que ses clients tapent : son intitulé s'il est court (« Onglerie », « Barbier »), sinon le nom du métier reconnu. */
export function metierCherche(p: AMetier, lang: "fr" | "en" | "es" = "fr"): string {
  // La ville se cherche à part : « Plombier à Tours » donnait « plombier à tours tours ».
  const dit = (p.product.category ?? "").trim().replace(/\s+(?:à|au|aux|en|sur|dans|in|near)\s+(?:l[ae]s?\s+)?\p{Lu}.*$/u, ""), t = tradeOf(p);
  if (lang === "fr" && dit && dit.split(/\s+/).length <= 3 && !(reconnu(t) && GESTE.test(norm(dit)))) return dit;
  return (reconnu(t) ? (lang === "en" ? t.labels.en : t.labels.fr) : dit || t.labels.fr).trim();
}

export const coreTradeIds = () => CORE.map((c) => c.id);

/**
 * Toutes les expressions anglaises du registre susceptibles d'entrer dans une consigne d'images (gestes, scènes,
 * interdits, replis par secteur). Sert au contrôle de la traduction française (`trade-fr.ts`).
 */
export const tradePromptExpressions = (): string[] =>
  uniq([
    ...CORE.flatMap((c) => [...c.actions, ...c.positive, ...(c.negative ?? [])]),
    ...Object.values(SECTOR_FALLBACK).flatMap((f) => (f ? [...f.actions, ...f.positive] : [])),
    ...GLOBAL_NEGATIVES,
  ]);
