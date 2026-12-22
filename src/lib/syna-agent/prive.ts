/**
 * CE QUI RESTE ENTRE LUI ET SINA (22 décembre 2026). Il lui confie sa marge, son objectif, le nom de son fournisseur, un souci de santé : elle s'en
 * sert pour le conseiller, et rien de tout cela n'arrive à ceux qui écrivent ou dessinent. SINA le marque elle-même (genre « prive ») ; ce qui suit
 * rattrape ce qu'elle aurait noté comme un simple fait. Volontairement étroit : « crédit d'impôt », « petits budgets » ou « tes objectifs » sont des
 * arguments de vente pour beaucoup de métiers, pas des confidences.
 */
const SUJET = /^(?:(?:ma|mon|mes|sa|son|ses|la|le|les) )?(?:marges?|objectifs?(?: (?:du mois|de ventes?|de chiffre|de l'annee|mensuels?|annuels?))?|budgets?(?: (?:pub|publicite|publicitaire|marketing|du mois|de depart|mensuel))?|chiffre d'affaires|tresorerie|fournisseurs?|prix d'achat|prix de revient|cout de revient|salaire|sante|vie privee|situation (?:personnelle|financiere))$/;
const DIT = new RegExp([
  "marges?", "chiffre d'affaires", "prix (?:d'achat|de revient|fournisseur)", "couts? (?:de revient|d'achat)", "(?:mon|mes|nos|notre) benefices?", "benefices? nets?", "(?:ma|notre) (?:rentabilite|tresorerie)", "dettes?", "(?:mon|un) (?:emprunt|decouvert)",
  "(?:mon|notre) objectif [^.]{0,60}\\d[^.]*", "(?:mon|notre) budget", "budget (?:pub|publicite|publicitaire|marketing)", "(?:mon|notre) fournisseur", "(?:mes|nos) (?:impots?|salaires?|cotisations?)", "mon salaire", "urssaf",
  "je (?:me )?(?:gagne|verse|degage)", "(?:je suis|je vis|j'etais|je touche)[^.]{0,20} (?:chomage|rsa)", "(?:ma maladie|je suis malade|arret maladie|ma depression)", "mon divorce|je divorce|je suis en (?:plein )?divorce", "mots? de passe", "iban",
].map((x) => `(?:${x})`).join("|").replace(/^/, "(?<![a-z])(?:").replace(/$/, ")(?![a-z])"));
const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
export const estPrive = (sujet: string, dit = ""): boolean => SUJET.test(plat(sujet)) || DIT.test(plat(`${sujet} : ${dit}`));
