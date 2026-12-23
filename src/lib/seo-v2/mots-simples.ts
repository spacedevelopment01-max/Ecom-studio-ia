/**
 * LES CONTRÔLES D'UN TEXTE, DITS AU CLIENT (23 décembre 2026). Le moteur parle de « titre SEO », de « H1 » et de « méta-description » ; ces mots
 * restent les siens (journaux, consignes de l'IA). À l'écran, on dit ce qui ne va pas et ce que ça change.
 */
const MOTS: [RegExp, string][] = [
  [/^titre H1 absent$/i, "la page n'a pas de grand titre"],
  [/^(\d+) titres H1 \(un seul attendu\)$/i, "la page a $1 grands titres : gardez-en un seul"],
  [/^intertitre H3 « (.+) » sans H2 au-dessus$/i, "le petit titre « $1 » est placé avant son grand titre"],
  [/^titre SEO ou méta-description absent$/i, "il manque le titre ou le résumé que Google affiche"],
  [/^titre SEO de (\d+) caractères \((\d+) visés\)$/i, "le titre affiché par Google est un peu long : $1 signes, $2 conseillés"],
  [/^méta-description de (\d+) caractères \((\d+) visés\)$/i, "le résumé affiché par Google est un peu long : $1 signes, $2 conseillés"],
  [/^mot-clé « (.+) » répété (\d+) fois \(.*\)$/i, "« $1 » revient $2 fois : c'est trop, le texte sonne faux"],
  [/^mot-clé « (.+) » absent du texte et du titre$/i, "« $1 », ce que vos clients tapent, n'est ni dans le titre ni dans le texte"],
  [/^texte trop proche de « (.+) » \((\d+) %\)$/i, "ce texte ressemble trop à un autre de votre site"],
  [/^caractéristique fausse : /i, "à corriger, ce n'est pas ce que vous avez dit : "],
  [/^caractéristique non confirmée : /i, "vous ne l'avez pas confirmé : "],
  [/^affirmation non confirmée : /i, "à prouver ou à retirer : "],
  [/^information commerciale non confirmée : /i, "vous ne l'avez pas confirmé : "],
  [/^affirmation à éviter : /i, "vous avez demandé de ne pas l'écrire : "],
  [/^source ou statistique non fournie : /i, "un chiffre ou une source que vous n'avez pas donnés : "],
  [/^formule creuse : /i, "une formule toute faite, à remplacer : "],
  [/^lien vers une page inconnue : /i, "un lien qui ne mène nulle part : "],
  [/^bouton vers une page inconnue : /i, "un bouton qui ne mène nulle part : "],
  [/^à compléter : preuves \(.*$/i, "vos preuves manquent (garanties, labels, certifications) : si vous en avez, dites-les à SINA"],
  [/^à compléter : détails des prestations \(.*$/i, "vos prestations manquent de détails (matériaux, étapes, délais) : dites-les à SINA"],
  [/^à compléter : caractéristiques confirmées du produit \(.*$/i, "les caractéristiques du produit manquent (dimensions, matières, contenance) : dites-les à SINA"],
];
export function enMotsSimples(controle: string): string {
  for (const [si, dit] of MOTS) if (si.test(controle)) return controle.replace(si, dit);
  return controle;
}
