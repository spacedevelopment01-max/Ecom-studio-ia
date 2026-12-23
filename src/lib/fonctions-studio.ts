/**
 * LES FONCTIONS DU STUDIO QUI S'ALLUMENT (22 décembre 2026) : une seule liste, lue par l'écran Administration › Fonctions.
 * Chaque ligne garde le réglage que le code lit déjà ; rien ici ne change un état de départ. Lire la liste n'écrit rien :
 * seul un geste de l'administrateur, confirmé, allume ou éteint.
 */
import { getJsonSetting, getSetting, setJsonSetting, setSetting } from "./settings";
import { ALLUMEES_PAR_DEFAUT, FONCTIONS_DU_SUIVI, suiviAllume, type FonctionDuSuivi } from "./suivi/reglages";
import { BUILT_STEPS, etapesOuvertes, stepReady } from "./syna-agent/journey";

type Mots = [string, string];
/** « libre » : aucun coût d'IA. « client » : compté sur le budget d'IA du client. */
type Fonction = { cle: string; groupe: "suivi" | "etapes" | "methodes"; nom: Mots; aide: Mots; cout: "libre" | "client" };

const SUIVI: Record<FonctionDuSuivi, Omit<Fonction, "cle" | "groupe">> = {
  assistante: { nom: ["Assistante sur le site du client", "Assistant on the customer's site"], aide: ["Elle se présente comme une IA et répond aux visiteurs d'après la fiche vérifiée ; sinon elle transmet la question.", "It introduces itself as an AI and answers visitors from the verified file; otherwise it passes the question on."], cout: "client" },
  demandes: { nom: ["Tri des demandes reçues", "Sorting of requests"], aide: ["Chaque demande du site est rangée, résumée, avec une réponse prête à compléter et à envoyer.", "Each request from the site is sorted and summarised, with a reply ready to complete and send."], cout: "libre" },
  envoiGeste: { nom: ["Répondre par SMS ou WhatsApp", "Reply by text or WhatsApp"], aide: ["Un bouton ouvre le téléphone du client avec la réponse déjà écrite ; elle est aussi copiée, prête à coller. Rien ne part sans son appui.", "A button opens the customer's phone with the reply already written; it is also copied, ready to paste. Nothing is sent without their tap."], cout: "libre" },
  studioPhoto: { nom: ["Contrôle des photos et du produit", "Photo and product check"], aide: ["Une photo trop sombre ou floue est signalée ; le produit créé est comparé au vrai.", "A dark or blurry photo is flagged; the created product is compared with the real one."], cout: "libre" },
  ficheGoogle: { nom: ["Fiche Google et réponses aux avis", "Google profile and review replies"], aide: ["SINA guide le client geste par geste et écrit une réponse à chaque avis qu'il colle.", "SINA guides the customer step by step and writes a reply to each review they paste."], cout: "client" },
  devis: { nom: ["Signature des devis en ligne", "Online quote signature"], aide: ["Le client de votre client lit le devis, écrit « bon pour accord » et signe ; la preuve est gardée.", "Your customer's client reads the quote, writes their agreement and signs; the proof is kept."], cout: "libre" },
  carnet: { nom: ["Carnet de clients", "Client book"], aide: ["Sépare les messages de relation et les offres, selon l'accord de chaque personne.", "Separates relationship messages and offers, according to each person's consent."], cout: "libre" },
  brasDroit: { nom: ["Le bras droit : droit, impôts, comptes", "The right hand: law, tax, accounts"], aide: ["SINA donne la règle générale et la page officielle, jamais un conseil personnel, et dit quel professionnel consulter.", "SINA gives the general rule and the official page, never personal advice, and says which professional to see."], cout: "client" },
  journee: { nom: ["« Ta journée est prête »", "“Your day is ready”"], aide: ["Sur le tableau de bord : ce qu'il y a à publier aujourd'hui, prêt à copier, et les demandes d'hier.", "On the dashboard: what to post today, ready to copy, and yesterday's requests."], cout: "libre" },
  pointDuMois: { nom: ["Le mot de SINA dans le point du mois", "SINA's note in the monthly report"], aide: ["Le point du mois est toujours là, avec les vrais chiffres. Allumé : SINA y ajoute un bilan et trois conseils. Un appel à l'IA par projet abonné et par mois.", "The monthly report is always there, with the real figures. On: SINA adds a summary and three tips. One AI call per subscribed project per month."], cout: "client" },
};
const ETAPES: Record<number, { nom: Mots; aide: Mots; cout: "libre" | "client" }> = {
  9: { nom: ["Étape des publications", "Posts step"], aide: ["SINA crée les publications en images et les fait valider.", "SINA creates image posts and has them approved."], cout: "client" },
  10: { nom: ["Étape des publicités", "Ads step"], aide: ["SINA prépare les campagnes ; elle n'engage aucune dépense de diffusion.", "SINA prepares the campaigns; it never commits any ad spend."], cout: "client" },
  11: { nom: ["Étape du calendrier", "Calendar step"], aide: ["SINA place les publications acceptées sur 7, 30 ou 90 jours.", "SINA schedules approved posts over 7, 30 or 90 days."], cout: "libre" },
  12: { nom: ["Étape des articles de blog", "Blog articles step"], aide: ["SINA écrit les articles, les fait relire puis valider.", "SINA writes the articles, has them reviewed and then approved."], cout: "client" },
  13: { nom: ["Étape du rangement", "File tidy-up step"], aide: ["SINA range les fichiers du projet dans leurs dossiers.", "SINA files the project's documents into folders."], cout: "libre" },
};
const METHODES: Record<string, { nom: Mots; aide: Mots; cout: "client" }> = {
  "sina.planche.envrai": { nom: ["La planche en vrai", "The real brand board"], aide: ["Après le choix, chaque image de la planche est refaite en haute définition. Nouveaux projets seulement.", "After the choice, each image of the board is remade in high definition. New projects only."], cout: "client" },
  "sina.publications.methode": { nom: ["La méthode validée des publications", "The approved posts method"], aide: ["Chaque publication est créée avec la méthode des essais du 24 novembre.", "Each post is created with the method from the 24 November trials."], cout: "client" },
  "sina.retour": { nom: ["SINA parle la première au retour", "SINA speaks first on return"], aide: ["Après deux jours de silence, elle dit où vous en étiez et la chose la plus utile à faire.", "After two days of silence, she says where you were and the most useful thing to do."], cout: "client" },
};

export const FONCTIONS: Fonction[] = [
  ...(Object.keys(FONCTIONS_DU_SUIVI) as FonctionDuSuivi[]).map((k) => ({ cle: `suivi.${k}`, groupe: "suivi" as const, ...SUIVI[k] })),
  ...BUILT_STEPS.map((n) => ({ cle: `etape.${n}`, groupe: "etapes" as const, ...ETAPES[n] })),
  ...Object.entries(METHODES).map(([cle, f]) => ({ cle, groupe: "methodes" as const, ...f })),
];

/** La planche en vrai est la suite normale d'une marque choisie (« une fois que le client a choisi sa planche, SINA doit lui refaire […] en vrai ») : allumée au départ. */
const METHODES_AU_DEPART: ReadonlySet<string> = new Set(["sina.planche.envrai"]);

export function fonctionAllumee(cle: string): boolean {
  if (cle.startsWith("suivi.")) return suiviAllume(cle.slice(6) as FonctionDuSuivi);
  if (cle.startsWith("etape.")) return stepReady(Number(cle.slice(6)));
  return getJsonSetting<unknown>(cle, METHODES_AU_DEPART.has(cle)) === true;
}

/** Le carnet se tient tout seul dans Gestion : ce réglage n'est lu nulle part, son bouton ne changerait rien. */
export const TOUJOURS_LA: ReadonlySet<string> = new Set(["suivi.carnet"]);

export const fonctionsDuStudio = () => FONCTIONS.map((f) => ({ ...f, allumee: TOUJOURS_LA.has(f.cle) || fonctionAllumee(f.cle), fixe: TOUJOURS_LA.has(f.cle), depart: TOUJOURS_LA.has(f.cle) || METHODES_AU_DEPART.has(f.cle) || f.cle.startsWith("etape.") || (f.cle.startsWith("suivi.") && ALLUMEES_PAR_DEFAUT.has(f.cle.slice(6) as FonctionDuSuivi)), choisie: f.cle.startsWith("suivi.") ? getSetting(f.cle) != null : fonctionAllumee(f.cle) }));

/** Allume ou éteint une fonction de la liste (false si elle n'y est pas ou ne se règle pas). */
export function reglerFonction(cle: string, allumer: boolean): boolean {
  if (!FONCTIONS.some((f) => f.cle === cle) || TOUJOURS_LA.has(cle)) return false;
  if (cle.startsWith("suivi.")) setSetting(cle, allumer ? "1" : "0");
  else if (cle.startsWith("etape.")) {
    const n = Number(cle.slice(6)), ouvertes = new Set<number>(etapesOuvertes());
    if (allumer) ouvertes.add(n); else ouvertes.delete(n);
    setJsonSetting("sina.etapes_ouvertes", [...ouvertes].sort((a, b) => a - b));
  } else setJsonSetting(cle, allumer);
  return true;
}
