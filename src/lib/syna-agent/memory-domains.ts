/** Index de lecture. Une catégorie suggérée ne confirme ni un fait ni une intention. */
export const DOMAINS = [
  "entreprise",
  "offre",
  "commerce",
  "clientele",
  "marketing",
  "identite",
  "communication",
  "creations",
  "resultats",
  "relation",
] as const;
export type Domain = (typeof DOMAINS)[number];
export const DOMAIN_LABELS: Record<Domain, [string, string]> = {
  entreprise: ["Entreprise", "Business"],
  offre: ["Produits et services", "Products and services"],
  commerce: ["Prix et conditions", "Pricing and terms"],
  clientele: ["Clientèle", "Customers"],
  marketing: ["Stratégie marketing", "Marketing strategy"],
  identite: ["Identité visuelle", "Visual identity"],
  communication: ["Voix et communication", "Voice and messaging"],
  creations: ["Créations et fichiers", "Work and files"],
  resultats: ["Performances", "Performance"],
  relation: ["Relation et décisions", "Relationship and decisions"],
};
export const PHASE_DOMAINS: Record<number, Domain[]> = {
  0: ["entreprise", "offre"],
  1: ["entreprise", "clientele"],
  2: ["identite", "communication"],
  3: ["marketing", "clientele"],
  4: ["offre", "commerce"],
  5: ["creations", "offre", "identite"],
  6: ["creations", "entreprise"],
  7: ["communication", "resultats"],
  8: ["marketing", "resultats"],
  9: ["creations"],
};
const topics: Record<Domain, RegExp> = {
  entreprise: /\b(entreprise|atelier|fondat|histoire|metier|horaire|zone|secteur|societe|equipe|contact|company|business)/,
  offre:
    /\b(produit|composition|ingredient|gamme|prestation|service|format|parfum|matiere|variante|reference|catalogue|product|offre)/,
  commerce:
    /\b(prix|tarif|cout|panier|marge|euro|remise|vente|livraison|soldes|pack|lot|promo|abonnement|devis|cost|price|discount)|[€$£]/,
  clientele: /\b(client|cible|persona|audien|objection|besoin|public\b|customer)/,
  marketing:
    /\b(angle|argument|concurrent|campagne|positionnement|objectif|strategie|marketing|promesse|difference|acquisition|campaign)/,
  identite: /\b(photo|logo|palette|image|couleur|typograph|police|style|identite|charte|visuel|design|brand|colour|color)/,
  communication: /\b(ton\b|voix|tutoi|vouvoi|discours|mots?\b|legende|slogan|vocabulaire|expression|langage|ecri|tone|copywriting)/,
  creations:
    /\b(theme|creati|fichier|site|video|reel|story|stories|pub|post|calendrier|reseau|instagram|facebook|tiktok|galerie|web|asset)/,
  resultats:
    /\b(statist|chiffre|analys|resultat|performance|marche\b|meilleur|fonctionn|audimat|vue|clic|engagement|portee|conversion|roi\b|reach|view|click|metric)/,
  relation:
    /\b(decision|reprise|repren|suiv|dernier|refus|valid|choix|chang|corrig|retour|bilan|preference|ou en|rappel|suite|prochaine|resume|progress|recap)/,
};
const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function topicsFor(text: string): Domain[] {
  const clean = normalize(text);
  return DOMAINS.filter((d) => topics[d].test(clean));
}
type Note = {
  sujet: string;
  value: string;
  genre?: string;
  portee?: string;
  domaine?: Domain;
  decision?: boolean;
  at: number;
  corrigeLe?: number;
};
export function domainOf(n: Note): Domain {
  if (n.domaine && DOMAINS.includes(n.domaine)) return n.domaine;
  return topicsFor(n.sujet)[0] ?? topicsFor((n.portee ?? "") + " " + n.value)[0] ?? (n.genre === "fait" ? "entreprise" : "relation");
}

/** Seulement pour la conversation. Les moteurs de création conservent leur fiche complète. */
export function relevantNotes<N extends Note>(notes: N[], text: string, phase: number, priority: (note: N) => number = () => 0): N[] {
  if (notes.length <= 8 && notes.reduce((a, n) => a + n.value.length, 0) <= 4600) return notes;
  const terms = new Set(normalize(text).match(/[a-z0-9]{4,}/g) ?? []);
  const topics = topicsFor(text);
  const score = (n: N) => {
    const domain = domainOf(n);
    const words = new Set(normalize(n.sujet + " " + n.value).match(/[a-z0-9]{4,}/g) ?? []);
    const hits = [...terms].filter((w) => words.has(w)).length;
    return (
      priority(n) +
      (n.genre === "refuse" ? 9 : 0) +
      (n.decision ? 6 : 0) +
      (n.corrigeLe ? 4 : 0) +
      (topics.includes(domain) ? 5 : 0) +
      (PHASE_DOMAINS[phase]?.includes(domain) ? 2 : 0) +
      Math.min(hits, 4) * 4
    );
  };
  const ranked = notes
    .map((n) => ({ n, score: score(n) }))
    .sort((a, b) => b.score - a.score || (b.n.corrigeLe ?? b.n.at) - (a.n.corrigeLe ?? a.n.at));
  let budget = 4800;
  const selected = new Set<N>();
  for (const { n, score } of ranked) {
    const size = n.sujet.length + n.value.length + 80;
    if (size > budget || selected.size >= 16 || (!score && selected.size >= 4)) continue;
    selected.add(n);
    budget -= size;
  }
  return notes.filter((n) => selected.has(n));
}

export function businessAdvice(sector: string, services: boolean, items: number): string {
  const text = normalize(sector);
  if (/\b(plomb|chauffag|serrur|depann|electricien|artisan du batiment)/.test(text))
    return "Pour une intervention locale, privilégie la zone desservie, les frais de déplacement et le contact. Ne promets aucun délai non confirmé.";
  if (/\b(restaurant|pizzer|traiteur|bistrot|cafe\b)/.test(text))
    return "Pour la restauration, vérifie les horaires, le menu et la réservation ou le retrait. Ne déduis aucun allergène.";
  if (/\b(coiff|salon|institut|estheti|massage|barbier)/.test(text))
    return "Pour un rendez-vous, distingue durée, prix par prestation et disponibilité réelle. Vérifie le moyen de réservation.";
  if (/\b(confit|chocol|miel|aliment|boulange|patiss|epicerie|fromage)/.test(text))
    return "Pour l’alimentaire, distingue parfums, poids, ingrédients et provenance. Utilise uniquement les mentions fournies, y compris pour les labels.";
  if (services) return "Pour une prestation, distingue périmètre, durée, tarif ou devis et prise de contact.";
  return items > 1
    ? "Distingue produits, variantes, prix et photos de chaque référence. Vérifie la cible avant tout changement global."
    : "Relie le bénéfice à une caractéristique confirmée. Vérifie le prix, les options et les conditions de livraison.";
}
