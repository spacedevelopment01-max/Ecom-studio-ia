/**
 * Les contenus propres à un métier (22 décembre 2026) : « Biens », « Carte » et « Réalisations » suivent ce que FAIT le
 * client, plus le thème de son site. Avant, un restaurateur dont SINA avait créé le site n'avait pas d'onglet « Carte ».
 *
 * Lu dans ses mots à lui (métier, nom, résumé, prestations), sans IA. Une boutique de produits n'a pas ces onglets, sauf si
 * elle a déjà des contenus. Fonctions pures, partagées par l'écran et le serveur.
 */
export type ContenusDuMetier = { biens: boolean; carte: boolean; realisations: boolean };

const propre = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ");
/** Vend ou loue des biens ; ni le diagnostic, ni la photo, ni le ménage de biens immobiliers. */
const BIENS = /\bagences? immobilieres?\b|\bagent(?:e|s)? immobili|\bmandataires? (?:en )?immobili|\bconseill\w+ (?:en )?immobili|\btransactions? immobili|\bgestion locative\b|\bpromot\w+ immobili|\bchasseu\w+ (?:d )?(?:appartements?|immobili)|\breal estate|\brealtor|^immobilier\b|\bventes? et locations? (?:de|d) (?:maisons?|appartements?|biens?)/;
const CARTE = /\brestaurants?\b|\brestaurat(?:eur|rice)s?\b(?! (?:de |d |du |des |en ))|\brestauration (?:rapide|traditionnelle|gastronomique|collective|de rue)|\brestauration\b(?! (?:et \w+ )?(?:de |d |du |des |en ))|\bbistrots?\b|\bbistros?\b|\bbrasseries?\b|\bpizzeri|\bcreperi|\bfood ?trucks?\b|\bcamions? (?:a )?pizzas?\b|\bsalons? de the\b|\btraiteurs?\b|\bcoffee ?shops?\b|\bbars? a (?:vins?|tapas|jus|cocktails?)\b|\bcantines?\b|\bauberges?\b|\btables? d hotes?\b|\bsnacks?\b|\bkebabs?\b|\brotisseri|\bguinguettes?\b|\bcatering\b/;
const REALISATIONS = /\bartisan|\bbatiment\b|\btravaux\b|\brenovation|\bchantiers?\b|\bplomb|\bchauffag|\belectrici|\bmacon|\bmenuisi|\bcharpent|\bcouvreu|\bpeintre|\bplatri|\bcarrel|\bpaysagis|\bjardinier|\bebenis|\bserruri|\bferronni|\bmetalli|\bpiscinist|\bcuisinist|\barchitect|\bdecorat|\btapissi|\bphotograph|\bvideast|\bgraphist|\bdesigner|\bwebdesign|\bagence (?:web|de communication|digitale|numerique|de creation)|\btatou|\bfleurist|\bwedding planner|\borganisat\w+ (?:de|d) (?:mariages?|evenements?)|\bcontractor|\bplumber|\bcarpenter|\blandscap|\bbuilder/;

export function contenusDuMetier(p: { business?: "products" | "services"; texte: string; direction?: string | null; deja?: Partial<Record<keyof ContenusDuMetier, boolean>> }): ContenusDuMetier {
  const t = propre(p.texte), s = p.business === "services", d = p.direction ?? "", deja = p.deja ?? {};
  return {
    biens: d === "maison-horizon" || !!deja.biens || (s && BIENS.test(t)),
    carte: d === "table-saison" || !!deja.carte || (s && CARTE.test(t)),
    realisations: d === "rive" || d === "aplat" || d === "phase" || !!deja.realisations || (s && REALISATIONS.test(t)),
  };
}
