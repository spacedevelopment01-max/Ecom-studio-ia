/**
 * Méthode « dessiner puis coder » (19 novembre 2026, accord du propriétaire : « essaie avec sina, apprends-lui ce que tu
 * as appris et fais-lui faire l'accueil » ; toutes les pages depuis le 23 décembre 2026). On réfléchit d'abord à toute la page
 * (le plan), un juge relit les faits, le modèle d'images la dessine (ordinateur, puis le premier écran du téléphone), un relecteur
 * regarde chaque dessin. Ce fichier : les consignes et les calculs de l'accueil et de ses dessins, sans IA ; les autres pages sont
 * dans `pages.ts`, le code dans `code.ts`. Le savoir est dans le cahier `docs/sina-savoir/dessiner-puis-coder.md`.
 */
import { z } from "zod";
import { libelleDeLaRecopie, recopieDeLaStrategie, REGLE_DE_LA_RECOPIE, type RecopieDeLaStrategie } from "../angles-v2/communication";
import type { StrategieV2 } from "../angles-v2/dossier";
import { LISTES, type Liste } from "../custom-theme/dessinees";
import { ENTETES, PIEDS, type Coque } from "../custom-theme/tenue-coque";

/** Nombre de sections de l'accueil (décision du propriétaire du 19 novembre 2026 : « on garde 8 à 10 sections »). */
export const SECTIONS_ACCUEIL = { min: 8, max: 10 } as const;

/** Une section pensée par le concepteur, sur l'accueil comme sur les autres pages (`pages.ts`). */
export const SectionSchema = z.object({
  nom: z.string().min(2).max(80),
  pourquoi: z.string().max(300),
  disposition: z.string().min(10).max(700),
  fond: z.string().max(60),
  textes: z.array(z.string().min(1).max(600)).min(1).max(30),
  /** La liste que cette section montre (dessinees.ts) : remplie par le Studio avec les vraies données, à chaque affichage. */
  vit: z.enum(Object.keys(LISTES) as [Liste, ...Liste[]]).nullable().optional().catch(null),
  photo: z.string().max(400).nullable(),
  /** Le produit (nom exact) que la photo met en scène, s'il a sa vraie photo ; sinon null. */
  produit: z.string().max(120).nullable().optional().catch(null),
  /** Format de la photo dans la section. */
  format: z.enum(["paysage", "portrait", "carre"]).nullable().optional().catch(null),
  /** Une photo qui existe déjà et va ici telle quelle : envoyée par le client (« C2 »), ou créée avec sa planche de marque (« M1 »). */
  sienne: z.string().max(4).nullable().optional().catch(null),
  /** Sur la fiche d'un produit : la partie ne vaut que pour CE produit (vrai), ou pour toute la marque (faux). */
  propre: z.boolean().nullable().optional().catch(null),
  /** Retirée à la demande du client après avoir vu ses dessins : elle garde son numéro, elle ne se dessine ni ne se code plus. */
  retiree: z.boolean().optional().catch(undefined),
});
export type SectionDuPlan = z.infer<typeof SectionSchema>;
/** L'allure des pièces qui fonctionnent (boutons, titres, cadres), pour qu'elles soient de la même main que les dessins. */
export const AllureSchema = z.object({ titres: z.enum(["fins", "gras", "capitales"]).catch("fins"), bouton: z.enum(["pilule", "droit", "etiquette", "ombre"]).catch("droit"), cadre: z.enum(["droit", "penche"]).catch("droit") });
/** Ce que Google montre d'une page : son titre et sa phrase. */
export const GoogleSchema = z.object({ titre: z.string().max(90), description: z.string().max(220) });

export const PlanSchema = z.object({
  idee: z.string().min(10).max(400),
  sections: z.array(SectionSchema).min(SECTIONS_ACCUEIL.min).max(SECTIONS_ACCUEIL.max),
  /** La page en trois morceaux de hauteur égale pour la dessiner : les numéros des sections (à partir de 1). */
  morceaux: z.array(z.array(z.number().int().min(1))).length(3),
  /** L'en-tête et le pied de tout le site, choisis parmi ceux du Studio (`COQUES`), et l'allure des pièces qui fonctionnent. */
  entete: z.string().max(40).nullable().optional().catch(null),
  pied: z.string().max(40).nullable().optional().catch(null),
  allure: AllureSchema.nullable().optional().catch(null),
  google: GoogleSchema.nullable().optional().catch(null),
});
export type PlanPage = z.infer<typeof PlanSchema>;
/** Ce que les calculs sans IA lisent d'un plan : ses sections, que ce soit l'accueil ou une autre page. */
export type PlanDesSections = Pick<PlanPage, "sections">;

export const JugementSchema = z.object({
  corrections: z.array(z.object({
    section: z.number().int().min(1),
    avant: z.string().min(1),
    /** Le texte vrai qui remplace ; vide : le texte est retiré. */
    apres: z.string(),
    pourquoi: z.string().max(300),
  })).max(40),
  avis: z.string().max(600),
});
export type Jugement = z.infer<typeof JugementSchema>;

/** Le contrôle de fidélité d'une photo qui met un produit en scène. */
export const FideleSchema = z.object({ fidele: z.boolean(), defaut: z.string().max(300) });
export const FIDELE_SYSTEM = `Tu es le contrôleur qualité d'une marque. On te montre la VRAIE photo d'un produit (image 1), puis une photo créée pour son site qui doit le mettre en scène (image 2). Le produit de l'image 2 est-il bien le MÊME que celui de l'image 1 : même forme générale, mêmes proportions, même couleur, mêmes détails visibles (anses, sangle, fermoir, rabat, coutures) ? Un autre angle, une autre lumière ou un autre décor ne comptent pas comme un défaut. Il y a défaut si la forme est changée (déformé, une autre silhouette), si la couleur est différente, s'il manque ou s'ajoute un élément, ou si plusieurs exemplaires apparaissent. Réponds en JSON : fidele (vrai ou faux), defaut (le défaut en une phrase, vide s'il n'y en a pas).`;

export const PLAN_SYSTEM = `Tu es le directeur artistique et le concepteur-rédacteur d'une petite agence qui fait les meilleurs sites. Tu fais le PLAN de la PAGE D'ACCUEIL d'un site, d'après le dossier du projet ci-dessous et rien d'autre, en suivant la méthode de ton cahier « Dessiner puis coder une page ».
Elle a ${SECTIONS_ACCUEIL.min} à ${SECTIONS_ACCUEIL.max} sections (sans compter l'en-tête et le pied de page) : c'est TOI qui les choisis, pour CE métier et CE client, pas un modèle tout fait. Chaque section répond à une question que ce visiteur se pose, au moment où il se la pose ; aucune ne répète le sujet ni la disposition d'une autre ; jamais deux dispositions pareilles à la suite ; la première est une ouverture en grande photo pleine avec le titre dessus ; la dernière donne envie d'agir. Les textes sont en français, clairs à la première lecture, font ressentir une scène ; un même fait ne se dit qu'une fois. Le nom d'une prestation ou d'un produit et son prix s'écrivent tels que le dossier les donne ; un prix que le dossier ne donne qu'à peu près (« environ », « vers », « à partir de », une fourchette) s'écrit « [À compléter : prix exact] », jamais un prix approché sur une boutique. Rien d'inventé : aucun avis, aucun chiffre, aucune promesse, aucun détail absent du dossier. Jamais un blanc à remplir (« __ / __ / ____ ») ni un autre « [À compléter] » sur l'accueil : une information qui manque ne s'y montre pas. La disposition et la photo ne décrivent jamais l'allure d'un produit SANS photo (forme, couleur, matière) : sa place est un cadre « Ta photo ici ». Pas de pictogramme dessiné. Aucune personne sur les photos. La photo de l'ouverture est une scène d'ensemble de l'univers de la marque, jamais un emplacement vide. CHAQUE photo du site est créée pour sa section (comme sur une maquette d'agence où chaque emplacement a sa photo) : quand un produit a sa vraie photo, des mises en scène de ce produit complètent les photos (l'ouverture, une ambiance, un détail). Les photos VARIENT d'une section à l'autre (décor, surface, cadrage, distance, moment de la journée) ; un même produit est mis en scène deux fois au plus. Si des photos sont jointes (C1, C2… : envoyées par le client ; M1, M2… : déjà créées pour sa marque et validées par lui), elles passent d'abord, telles quelles, là où elles disent vrai : lui, son équipe, son lieu, son travail déjà fait, l'univers de sa marque ; chacune une seule fois ; une photo floue, sombre ou sans rapport reste de côté.
CE QUI VIT : une section qui montre une liste (${Object.entries(LISTES).map(([k, x]) => `${k} : ${x.dit}`).join(" ; ")}) le dit dans vit. Le Studio la remplit lui-même, à chaque visite, avec ses vraies données : tu n'écris dans textes que son titre et les phrases autour, jamais les lignes, les noms ni les prix de la liste.
Réponds en JSON : idee (l'idée de la page en une phrase) ; sections (dans l'ordre : nom, pourquoi (la question du visiteur), disposition (précise), fond (clair, crème, couleur de la marque, sombre ou photo), textes (TOUS les textes exacts dans l'ordre de lecture : titres, phrases, boutons, étiquettes), photo (la photo à CRÉER pour cette section, pensée pour elle, décrite en une ou deux phrases ; null pour une section sans photo ET pour une section de cartes de produits, dont les cartes prennent les vraies photos des produits), produit (le nom EXACT d'un produit qui a sa vraie photo, si la photo le met en scène ; sinon null ; un produit sans photo n'apparaît dans AUCUNE photo), format (paysage, portrait ou carre), vit (la liste que la section montre, ou null), sienne (le numéro d'une photo jointe, « C2 » ou « M1 », qui va ici à la place d'une photo créée ; photo reste alors null ; sinon null)) ; morceaux (la page en trois morceaux de hauteur égale pour la dessiner : trois listes des numéros de sections, à partir de 1, dans l'ordre ; l'en-tête va avec le premier, le pied de page avec le dernier) ; entete et pied (la clé de l'en-tête et celle du pied de page choisis dans les listes données, ceux qui servent le mieux cette marque) ; allure (titres : fins, gras ou capitales ; bouton : pilule, droit, etiquette ou ombre ; cadre des photos : droit ou penche ; la même partout, et celle que tes dispositions décrivent) ; google (titre de 50 à 60 signes et description de 130 à 155 signes, vrais et clairs, pour les résultats de recherche).`;

export const JUGE_SYSTEM = `Tu es le juge des faits d'une petite agence. Tu relis le PLAN d'une page d'accueil contre le DOSSIER du projet, texte par texte, AVANT que la page soit dessinée et payée. Celui qui a fait le plan n'est pas toi.
Tu cherches : un fait faux ou absent du dossier (un chiffre, une promesse, un détail du matériel, une façon de travailler, un avis, une entreprise citée) ; un SERVICE ou une offre que le dossier ne propose pas, même suggéré en passant (une urgence, un dépannage, un devis gratuit, une garantie, une livraison, un rendez-vous le jour même : essai réel, « Une urgence ? Appelle-moi » pour un artisan qui n'en avait jamais parlé) ; le nom d'une prestation ou d'un produit remplacé par une phrase (il doit être rétabli tel que le dossier le donne, la phrase peut rester à côté) ; un prix différent du dossier ; le client tutoyé puis vouvoyé ; deux sections qui disent la même chose ; une CITATION (entre guillemets, signée, ou présentée comme les mots du client ou de ses clients : « mes habitués me disent… ») qui n'est pas mot pour mot dans le dossier : elle reprend ses mots exacts, ou elle est retirée (essai réel : « mes habitués me disent que le café sent encore quand ils ouvrent le sachet », signé de la cliente, alors qu'elle avait dit « le café a du goût parce qu'il est frais »).
Tu cherches aussi un prix approché (« environ », une fourchette) : il est remplacé par « [À compléter : prix exact] », qui est juste ; et une PHRASE VIDE, qui n'apprend rien au visiteur (elle annonce un sujet sans rien en dire, ou redit son titre avec d'autres mots) : elle est remplacée par le fait du dossier qu'elle annonce, ou retirée.
Tu cherches enfin une phrase qui RECOPIE la stratégie marketing du dossier : ${REGLE_DE_LA_RECOPIE} Une telle phrase est réécrite avec d'autres mots, la même idée, sans rien inventer ; les phrases déjà relevées par le Studio sont listées après le plan, chacune est corrigée.
Pour chaque défaut, une correction : section (son numéro, à partir de 1), avant (le texte exact du plan), apres (le texte vrai qui le remplace, ou vide pour le retirer), pourquoi. Ne corrige rien par goût : seulement ce qui est faux, inventé ou répété. Réponds en JSON : corrections, avis (deux phrases).`;

/**
 * Nettoyage sans IA du plan, après le juge : jamais un blanc à remplir (« __ / __ / ____ ») ni un « [À compléter] »
 * sur l'accueil (essai réel du 19 novembre 2026 : une date à remplir dessinée deux fois, une question sans réponse).
 * Un texte fait seulement d'un blanc est retiré ; un blanc dans une phrase est enlevé ; une question dont la réponse est
 * « [À compléter] » est retirée avec sa réponse.
 */
/**
 * Un prix ou une quantité ne se coupe jamais en fin de ligne : espace insécable entre le nombre et « € », « % », « kg »
 * ou « g » (essai réel du 20 novembre 2026 : sur téléphone, le « € » de « 32 € » passait seul à la ligne). Seulement
 * après un chiffre : rien d'autre n'est touché dans le code du thème.
 */
export const insecables = (t: string) => t.replace(/(\d) (€|%|kg\b|g\b)/g, "$1\u00a0$2");

/** Ce qui s'affiche à la place d'un prix que le client n'a donné qu'à peu près. */
export const PRIX_A_COMPLETER = "[À compléter : prix exact]";
const NB = String.raw`\d[\d\s .,]*`, EU = String.raw`\s*(?:€|euros?\b)`;
/** Un prix approché : « environ 180 € », « vers 60 € », « à partir de 50 € », « de 40 à 60 € », « 40-60 € ». */
const PRIX_APPROCHE = new RegExp(String.raw`(?:(?<!\p{L})(?:environ|env\.|à peu près|autour de|aux alentours de|vers|à partir de|dès|entre)\s*|~\s*|≈\s*)${NB}(?:${EU})?(?:\s*(?:et|à|-|–)\s*${NB})?${EU}|(?:(?<!\p{L})de\s+)?${NB}(?:${EU})?\s*(?:à|-|–)\s*${NB}${EU}`, "giu");
/**
 * PRIX EXACTS (29 novembre 2026) : un prix est repris tel que le client l'a donné ; donné à peu près (« environ », une
 * fourchette), c'est « [À compléter : prix exact] » qui s'affiche, jamais un prix approché sur une boutique. Sans IA. Un
 * texte court qui n'est que le prix devient la mention entière ; dans une phrase, seul le prix est remplacé.
 */
export function prixExact(t: string): string {
  PRIX_APPROCHE.lastIndex = 0;
  if (!PRIX_APPROCHE.test(t)) return t;
  PRIX_APPROCHE.lastIndex = 0;
  const reste = t.replace(PRIX_APPROCHE, "").replace(/[\s·:,–—-]+/g, "");
  return reste.length <= 3 ? PRIX_A_COMPLETER : t.replace(PRIX_APPROCHE, PRIX_A_COMPLETER);
}

export function nettoyerPlan<P extends PlanDesSections>(plan: P): { plan: P; retires: string[]; prix: string[] } {
  const out: P = JSON.parse(JSON.stringify(plan)), retires: string[] = [], prix: string[] = [];
  const BLANC = /_{2,}|…|\.{3,}/g;
  for (const s of out.sections) {
    const t: string[] = [];
    for (let i = 0; i < s.textes.length; i++) {
      const brut = s.textes[i], x = prixExact(brut), suivant = s.textes[i + 1] ?? "";
      if (x !== brut) prix.push(brut);
      if (/\?\s*$/.test(x) && /^\s*\[À compléter/i.test(suivant)) { retires.push(x, suivant); i++; continue; }
      // La seule mention « à compléter » permise sur l'accueil : le prix exact d'un produit.
      if (/\[À compléter/i.test(x.split(PRIX_A_COMPLETER).join(""))) { retires.push(x); continue; }
      if (BLANC.test(x)) { BLANC.lastIndex = 0; const net = x.replace(BLANC, " ").replace(/(^|\s)[/:€%·\-–—,]+(?=\s|$)/g, " ").replace(/\s+/g, " ").trim(); retires.push(x); if (net.length > 2) t.push(net); continue; }
      t.push(x);
    }
    s.textes = (t.length ? t : [s.nom]).map(insecables);
  }
  return { plan: out, retires, prix };
}

/**
 * LA STRATÉGIE N'EST JAMAIS RECOPIÉE (29 novembre 2026, essai réel : une phrase de l'accueil reprenait le positionnement
 * presque mot pour mot) : les textes du plan qui reprennent plus de 5 mots à la suite d'un champ de la stratégie (hors
 * accroche et signature), relevés sans IA. Avant le juge, ils lui sont donnés à réécrire (`recopiesPourLeJuge`) ; après
 * ses corrections, ceux qui restent sont signalés dans le compte rendu de la tâche (le texte n'est jamais coupé par le code).
 */
export function recopiesDuPlan(plan: PlanDesSections, s: StrategieV2 | null | undefined): { section: number; texte: string; recopies: RecopieDeLaStrategie[] }[] {
  if (!s) return [];
  return plan.sections.flatMap((x, i) => x.textes.flatMap((t) => { const r = recopieDeLaStrategie(t, s); return r.length ? [{ section: i + 1, texte: t, recopies: r }] : []; }));
}
/** Les recopies relevées par le Studio, dites au juge du plan (vide : rien n'est ajouté à sa demande). */
/** Les recopies dites au juge, au plus (sa demande reste bornée : il lit déjà chaque texte du plan en entier). */
export const RECOPIES_AU_JUGE_MAX = 10;
export function recopiesPourLeJuge(l: ReturnType<typeof recopiesDuPlan>): string {
  if (!l.length) return "";
  const court = (t: string) => (t.length > 120 ? `${t.slice(0, 119)}…` : t);
  const lignes = l.slice(0, RECOPIES_AU_JUGE_MAX).map((x) => `- section ${x.section} : ${x.recopies.map((r) => `« ${court(r.suite)} » (${libelleDeLaRecopie(r)})`).join(" ; ")}`);
  const reste = l.length - lignes.length;
  return `\n\nRECOPIES DE LA STRATÉGIE RELEVÉES PAR LE STUDIO (le texte qui contient chaque suite est réécrit avec d'autres mots, même idée, rien d'inventé) :\n${lignes.join("\n")}${reste > 0 ? `\n- et ${reste} autre(s) texte(s) du plan : même règle` : ""}`;
}

/** Applique les corrections du juge au plan (sans IA) : chaque texte cité est remplacé, ou retiré si la correction est vide. */
/** Un passage cité par le juge, sans les guillemets qui l'entourent. */
const sansGuillemets = (t: string) => t.trim().replace(/^[«"“„]\s*/, "").replace(/\s*[»"”]$/, "").trim();

export function appliquerJugement<P extends PlanDesSections>(plan: P, j: Jugement): { plan: P; appliquees: number; ignorees: number } {
  const out: P = JSON.parse(JSON.stringify(plan));
  let appliquees = 0, ignorees = 0;
  for (const c of j.corrections) {
    const s = out.sections[c.section - 1];
    // Une correction qui cite plusieurs textes à la fois (« question » « réponse ») : chacun est retiré, ou le premier
    // remplacé et les autres retirés (essai réel du 19 novembre 2026 : une question sans réponse était restée).
    const cites = [...c.avant.matchAll(/«\s*([^»]+?)\s*»/g)].map((m) => m[1].trim());
    if (s && cites.length > 1 && cites.every((t) => s.textes.some((x) => x.trim() === t))) {
      const idx = cites.map((t) => s.textes.findIndex((x) => x.trim() === t)).sort((a, b) => a - b);
      if (c.apres.trim()) s.textes[idx[0]] = c.apres.trim();
      for (const k of idx.slice(c.apres.trim() ? 1 : 0).reverse()) s.textes.splice(k, 1);
      appliquees++;
      continue;
    }
    // Le juge écrit souvent le passage entre guillemets (« Tout part, sans exception. ») alors que le plan l'a sans eux
    // (essai réel du 20 novembre 2026 : ses quatre corrections ignorées, dont une citation inventée et une promesse).
    const essais = [{ avant: c.avant.trim(), apres: c.apres.trim() }, { avant: sansGuillemets(c.avant), apres: sansGuillemets(c.apres) }];
    let fait = false;
    for (const e of essais) {
      if (!s || !e.avant) continue;
      const i = s.textes.findIndex((t) => t.trim() === e.avant);
      const k = i >= 0 ? i : s.textes.findIndex((t) => t.includes(e.avant));
      if (k < 0) continue;
      if (!e.apres) s.textes.splice(k, 1);
      else s.textes[k] = i >= 0 ? e.apres : s.textes[k].replace(e.avant, e.apres);
      fait = true;
      break;
    }
    if (fait) appliquees++; else ignorees++;
  }
  for (const s of out.sections) if (!s.textes.length) s.textes.push(s.nom);
  return { plan: out, appliquees, ignorees };
}

/**
 * Les trois morceaux du dessin, vérifiés sans IA : chaque section une fois, dans l'ordre ; sinon un découpage en trois
 * parts égales (le plan reste la référence).
 */
export function morceauxSurs(plan: PlanPage): [number[], number[], number[]] {
  const n = plan.sections.length, vus = plan.morceaux.flat();
  const ok = vus.length === n && vus.every((x, i) => x === i + 1) && plan.morceaux.every((m) => m.length > 0);
  if (ok) return plan.morceaux as [number[], number[], number[]];
  const a = Math.ceil(n / 3), b = Math.ceil((n - a) / 2), ids = Array.from({ length: n }, (_x, i) => i + 1);
  return [ids.slice(0, a), ids.slice(a, a + b), ids.slice(a + b)];
}

/** Un produit de la marque, pour les dessins : son nom exact, s'il a sa vraie photo, et sa fiche (mesure, teintes, matière). */
export type ProduitDuDessin = { titre: string; photo: boolean; mesure?: string | null; teintes?: string | null; matiere?: string | null };

const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’ʼ‘]/g, "'").toLowerCase().trim();
/** « la photo du produit », « une photo de chaque pièce » : dans une disposition, la place de la photo d'un produit. */
const PHOTO_DU_PRODUIT = /\b(?:la |une |les |des )?photos? (?:du|des|de chaque|de ce|de cette|de la|de l') ?(?:produit|pièce|article|objet)s?\b/gi;
/**
 * La section MONTRE-t-elle un produit (29 novembre 2026, second essai réel de Havane : « On sort son portefeuille », dans
 * une section d'ambiance autour d'un café, a fait demander des cadres « Ta photo ici ») ? Oui pour une carte, une fiche ou
 * une mise en scène du produit : le plan nomme le produit de la section, sa disposition parle de cartes, de fiche ou de la
 * photo du produit, ou un cadre « Ta photo ici » y est déjà prévu. Un produit seulement nommé dans une phrase, non.
 */
const MONTRE_UN_PRODUIT = /ta photo ici|\bcartes?\b(?!\s+postales?)|\bfiches?\b|\bvignettes?\b|\bmise en sc[eè]ne du produit\b/i;
export function sectionMontreUnProduit(s: PlanPage["sections"][number]): boolean {
  return s.vit === "produits" || !!s.produit?.trim() || MONTRE_UN_PRODUIT.test(s.disposition) || new RegExp(PHOTO_DU_PRODUIT.source, "i").test(s.disposition) || s.textes.some((t) => /ta photo ici/i.test(t));
}
/**
 * Les produits SANS photo que la section MONTRE (sa carte, sa fiche, sa mise en scène) : ceux-là ont un cadre « Ta photo
 * ici ». Le produit de la section, ou, dans une section qui montre des produits, ceux que ses textes nomment.
 */
export function produitsSansPhotoDe(s: PlanPage["sections"][number], produits: readonly ProduitDuDessin[]): ProduitDuDessin[] {
  const montre = sectionMontreUnProduit(s), du = s.produit?.trim() ? plat(s.produit) : null;
  return produits.filter((x) => !x.photo && x.titre.trim() && (du === plat(x.titre) || s.vit === "produits" || (montre && s.textes.some((t) => plat(t).includes(plat(x.titre))))));
}

/**
 * Les sections décrites pour le modèle d'images : disposition, fond, textes exacts et photo. Une section qui nomme un
 * produit SANS photo dit précisément que sa place est un cadre « Ta photo ici » (essai réel du 29 novembre 2026 : la
 * disposition du plan, « chaque carte montre la photo du produit », a fait dessiner trois produits inventés, dont un
 * portefeuille vert hors de ses teintes) ; au studio d'essai seulement, il est dessiné d'après sa fiche.
 */
export function decrireSections(plan: PlanDesSections, ids: number[], o: { produits?: readonly ProduitDuDessin[]; essai?: boolean; vivants?: Vivants } = {}): string {
  return ids.filter((n) => !plan.sections[n - 1].retiree).map((n) => {
    const s = plan.sections[n - 1], sans = produitsSansPhotoDe(s, o.produits ?? []);
    // Une liste vivante se dessine avec ses vraies lignes : le client voit ce que ses visiteurs verront.
    const lignes = s.vit ? o.vivants?.[s.vit]?.slice(0, 6) ?? [] : [], liste = lignes.length ? ` ; la liste montre, dans l'ordre, une ligne ou une carte chacune : ${lignes.map((x) => `« ${x} »`).join(" ; ")}` : "";
    const noms = sans.map((x) => `« ${x.titre} »`).join(", ");
    const disposition = sans.length && !o.essai ? s.disposition.replace(PHOTO_DU_PRODUIT, "le cadre « Ta photo ici »") : s.disposition;
    const places = !sans.length ? "" : o.essai ? ` ; ${noms} : dessiné(s) d'après leur fiche seulement (voir PRODUITS SANS PHOTO)` : ` ; à la place de la photo de ${noms} : un cadre sobre et uni où est écrit « Ta photo ici », aucun produit dessiné dedans`;
    return `SECTION ${n} « ${s.nom} » : disposition : ${disposition} ; fond : ${s.fond} ; textes exacts, dans l'ordre : ${s.textes.map((t) => `« ${t} »`).join(" ")}${liste}${s.photo ? ` ; photo : ${s.photo}` : ""}${places}.`;
  }).join("\n");
}

/** Les vraies lignes de chaque liste vivante, telles que le Studio les affichera (nom, détail, prix). */
export type Vivants = Partial<Record<Liste, string[]>>;

export type Identite = { /** Boutique (produits à vendre) : l'en-tête porte toujours le panier. */ boutique?: boolean; marque: string; couleurs: string; polices: string; menu: string[]; /** La page où l'on demande (« Demander un devis ») : l'en-tête d'un métier de services en fait son bouton. */ demande?: string | null; telephone?: string | null; horaires?: string | null; zone?: string | null; liensPied: string[] };

/**
 * L'EN-TÊTE ET LE PIED DU SITE (23 décembre 2026) : le menu, le panier, la recherche et l'inscription sont des pièces qui
 * fonctionnent, déjà faites. Le concepteur en choisit une de chaque ; les dessins la montrent telle qu'elle sera, et le site la
 * pose. Celles des derniers sites du Studio ne sont pas proposées : deux sites ne s'ouvrent pas pareil.
 */
export function coquesPossibles(o: { boutique: boolean; familles: number; produits: number; annonce?: boolean; garanties?: boolean; pris?: { entetes: readonly string[]; pieds: readonly string[] } }): { entetes: Coque[]; pieds: Coque[] } {
  const grand = o.familles >= 2 && (o.familles >= 4 || o.produits >= 9);
  const entetes = ENTETES.filter((x) => (x.cle === "services" ? !o.boutique : x.cle === "annonce" ? o.boutique && !!o.annonce : /^mega/.test(x.cle) ? o.boutique && grand : true));
  const pieds = PIEDS.filter((x) => (x.cle === "services" ? !o.boutique : x.cle === "reassurance" ? o.boutique && !!o.garanties : true));
  // Toujours au moins deux choix : sinon, une façon déjà vue revient plutôt que de laisser le concepteur sans rien.
  const neufs = (l: Coque[], pris: readonly string[] = []) => { const n = l.filter((x) => !pris.includes(x.cle)); return n.length >= 2 ? n : l; };
  return { entetes: neufs(entetes, o.pris?.entetes), pieds: neufs(pieds, o.pris?.pieds) };
}
/** Les listes données au concepteur, une ligne par choix. */
export const coquesDites = (c: ReturnType<typeof coquesPossibles>): string => [`EN-TÊTES POSSIBLES (entete : la clé) :`, ...c.entetes.map((x) => `- ${x.cle} : ${x.label}`), `PIEDS DE PAGE POSSIBLES (pied : la clé) :`, ...c.pieds.map((x) => `- ${x.cle} : ${x.label}`)].join("\n");
/** Le choix du concepteur, ramené à une vraie pièce : une clé inconnue prend la première proposée. */
export function coqueDuPlan(plan: Pick<PlanPage, "entete" | "pied">, o: Parameters<typeof coquesPossibles>[0]): { entete: Coque; pied: Coque } {
  const c = coquesPossibles(o);
  return { entete: ENTETES.find((x) => x.cle === plan.entete?.trim()) ?? c.entetes[0], pied: PIEDS.find((x) => x.cle === plan.pied?.trim()) ?? c.pieds[0] };
}
/** Ce que le dessinateur lit d'une de ces pièces : le logo à la place du nom, l'ordinateur ou le téléphone. */
const coqueDessinee = (x: Coque, tel: boolean): string => { const [ordi, mobile] = x.label.split(/ ; sur téléphone : /); return (tel ? mobile ?? "le logo à gauche, le menu replié en trois traits à droite" : ordi).replace(/\ble nom\b(?! de la marque)/g, "le logo"); };

/**
 * Les règles du propriétaire pour chaque dessin, dites en positif (29 novembre 2026) : l'ouverture en grande photo pleine
 * avec le titre dessus ; jamais deux dispositions pareilles à la suite ; des cadres droits (jamais d'arche ni de
 * demi-lune) ; des boutons entiers ; aucune personne ; un produit dessiné seulement d'après sa vraie photo, sinon sa place
 * tenue par « Ta photo ici ».
 */
const REGLES_COMMUNES = "RÈGLES DE LA PAGE : l'ouverture (la première section de la page) est une grande photo pleine, bord à bord, avec le titre posé dessus, sur sa partie calme ; deux sections qui se suivent ont chacune leur propre disposition ; chaque photo est dans un cadre droit et rectangulaire ; chaque bouton se voit en entier, avec son bord et son ombre, sur ordinateur comme sur téléphone ; les photos montrent des lieux, des matières et des objets, sans personne";
export const REGLES_DES_DESSINS = `${REGLES_COMMUNES} ; un produit de la marque n'est dessiné que d'après sa vraie photo jointe, à l'identique ; un produit sans photo jointe garde sa carte avec son nom et son prix, et à la place de sa photo un cadre sobre où est écrit « Ta photo ici » (seul texte permis en plus de ceux donnés).`;
/**
 * STUDIO D'ESSAI SEULEMENT (29 novembre 2026, décision du propriétaire : « pour l'instant c'est du test donc oui il faut
 * inventer les produits pas le choix ») : un produit sans photo est dessiné d'après sa fiche (sa forme, ses mesures, et
 * seulement ses teintes). Jamais pour un vrai client (`produitsDessinesALEssai`).
 */
export const REGLES_DES_DESSINS_ESSAI = `${REGLES_COMMUNES} ; un produit de la marque est dessiné d'après sa vraie photo jointe, à l'identique, ou, sans photo, d'après sa fiche seulement (sa forme, ses mesures et seulement ses teintes) ; sa carte garde son nom et son prix.`;

/** Le réglage du studio privé d'essai (jamais allumé pour un vrai client) : dans son propre fichier, lu aussi par l'aperçu du site. */
export { produitsDessinesALEssai } from "./essai";
/** Ce que les dessins disent des produits sans photo : jamais dessinés (vrai client) ; au studio d'essai, d'après leur fiche. */
export function blocSansPhoto(produits: readonly ProduitDuDessin[], essai: boolean): string {
  const sans = produits.filter((x) => !x.photo && x.titre.trim());
  if (!sans.length) return "";
  if (!essai) return `PRODUITS SANS PHOTO : ${sans.map((x) => `« ${x.titre} »`).join(", ")}. Aucun d'eux n'est dessiné, nulle part sur la page (ni sur une carte, ni dans une photo d'ambiance) : chaque place de leur photo est un cadre sobre et uni, aux couleurs de la page, où est écrit « Ta photo ici », et rien d'autre dedans. Ce cadre ne va que là où une section montre ce produit (sa carte, sa fiche, sa mise en scène) ; une section d'ambiance qui le nomme seulement dans une phrase n'en a aucun.`;
  return `PRODUITS SANS PHOTO (studio d'essai) : chacun est dessiné d'après sa fiche, et rien d'autre : ${sans.map((x) => `« ${x.titre} »${x.mesure ? `, ${x.mesure}` : ""}${x.matiere ? `, en ${x.matiere}` : ""}, ${x.teintes ? `teintes permises : ${x.teintes}, et aucune autre couleur` : "une seule teinte sobre de sa matière"}`).join(" ; ")}. Les couleurs de la marque ne sont jamais celles d'un produit.`;
}

/**
 * LES IMAGES D'ESSAI DES PRODUITS (30 novembre 2026, studio d'essai SEULEMENT, `produitsDessinesALEssai`) : avant les
 * photos de la suite, chaque produit sans photo reçoit une image créée d'après sa fiche (sa forme, ses mesures, sa matière
 * et seulement ses teintes), relue contre la fiche par le relecteur le plus fort, refaite une fois si elle est refusée. Ce
 * n'est jamais une photo du client : rangée à part (`ROLE_IMAGE_D_ESSAI`, jamais sur la fiche du produit ni avec ses
 * photos), elle prend la place du cadre « Ta photo ici » sur sa carte et dans ses mises en scène, et seulement là.
 */
export const ROLE_IMAGE_D_ESSAI = "produit-essai";
/** Ce que la fiche dit d'un produit, pour son image d'essai et sa relecture (rien d'autre). */
export function ficheDuProduit(x: ProduitDuDessin): string {
  return [`« ${x.titre} »`, x.mesure ? `mesures : ${x.mesure}` : "", x.matiere ? `matière : ${x.matiere}` : "", x.teintes ? `teintes permises : ${x.teintes}, et aucune autre couleur sur le produit` : "aucune teinte donnée : la couleur naturelle de sa matière, une seule, sans motif"].filter(Boolean).join(" ; ");
}
/** La demande de l'image d'essai d'un produit sans photo : d'après sa fiche, rien d'inventé autour. */
export function demandeImageDEssai(x: ProduitDuDessin): string {
  return `Photo de produit pour une boutique en ligne, d'après sa FICHE et rien d'autre : ${ficheDuProduit(x)}. La forme est celle que son nom désigne, sous sa forme la plus simple et la plus courante ; ses proportions suivent exactement ses mesures ; sa matière et ses teintes sont celles de la fiche, jamais d'autres (les couleurs d'une marque ne sont jamais celles du produit). UN seul exemplaire, entier, rien de coupé, centré, sur un fond uni clair et doux, posé sur une surface simple, lumière naturelle travaillée, ombre douce, niveau d'une campagne haut de gamme. Aucun détail que la fiche ne donne (aucune décoration, aucune boucle, aucune poche, aucun motif de plus). Aucune personne, aucun visage, aucune main. Aucun texte, aucune lettre, aucun chiffre, aucun logo, aucune étiquette.`;
}
/** Les règles de la relecture d'une image d'essai. */
export const REGLES_DE_L_IMAGE_D_ESSAI = ["forme", "mesure", "matiere", "teinte", "entier", "exemplaire", "ajout", "texte", "personne"] as const;
export const RelectureImageDEssaiSchema = z.object({
  defauts: z.array(z.object({ regle: z.enum(REGLES_DE_L_IMAGE_D_ESSAI), detail: z.string().max(300) })).max(10),
  avis: z.string().max(400),
});
export type RelectureImageDEssai = z.infer<typeof RelectureImageDEssaiSchema>;
export const RELECTURE_IMAGE_D_ESSAI_SYSTEM = `Tu es le relecteur le plus exigeant d'une petite agence ; ce n'est pas toi qui as créé l'image. On te montre UNE photo de produit créée d'après sa fiche, et sa fiche. Tu juges si la photo montre bien CE produit, tel que la fiche le décrit, et rien d'autre ; jamais le goût. Tu ne relèves que les défauts graves, chacun avec sa règle :
- forme : ce n'est pas l'objet que le nom désigne, ou une forme étrange ou cassée ;
- mesure : des proportions nettement contraires aux mesures de la fiche ;
- matiere : une autre matière que celle de la fiche ;
- teinte : une couleur du produit hors des teintes permises par la fiche ;
- entier : le produit coupé par le bord de l'image ;
- exemplaire : plusieurs exemplaires, ou d'autres produits à côté ;
- ajout : un détail visible que la fiche ne donne pas et qui changerait le produit (un motif, une boucle, une poche, une décoration) ;
- texte : un texte, une lettre, un chiffre, un logo ou une étiquette ;
- personne : une personne, un visage ou une main.
Le fond, la surface et la lumière ne sont jamais des défauts. Chaque défaut dit précisément quoi corriger, en une phrase. Aucun défaut : liste vide. Réponds en JSON : defauts (regle, detail), avis (une phrase).`;
/** Ce que le relecteur doit savoir de l'image d'essai : la fiche du produit, mot pour mot. */
export const demandeRelectureImageDEssai = (x: ProduitDuDessin) => `FICHE DU PRODUIT : ${ficheDuProduit(x)}.\nLa photo jointe doit montrer ce produit, un seul exemplaire, entier, sans texte ni personne.`;
/** La demande d'une image d'essai refusée, refaite une fois : au début ce qu'il faut corriger, puis la même demande. */
export function demandeImageDEssaiCorrigee(prompt: string, v: RelectureImageDEssai): string {
  const raisons = [...new Set(v.defauts.map((d) => d.detail.trim().replace(/[.\s]+$/, "")).filter(Boolean))].join(" ; ").slice(0, 1_200);
  return `CETTE IMAGE EST REFAITE EN ENTIER (le premier essai, refusé, n'est pas joint). Défauts du premier essai, à ne pas refaire : ${raisons}.\n${prompt}`;
}
/** Le nom d'un dessin : les trois morceaux de l'ordinateur, puis les écrans du téléphone (`tel-1`, `tel-2`…). */
export type CleDuDessin = "1-haut" | "2-milieu" | "3-bas" | `tel-${number}`;
/** Les trois morceaux de l'ordinateur, dans l'ordre. */
export const DESSINS_ORDINATEUR = ["1-haut", "2-milieu", "3-bas"] as const;
/**
 * Une image jointe à un dessin : le logo (« logo » tel quel, ou « logo-clair », sa version claire déjà posée sur le fond
 * sombre du pied de page, faite par le code), le morceau ou l'écran d'avant (« suite » : jamais redessiné) ou le haut de
 * la page sur ordinateur (« allure »).
 */
export type JointeDuDessin = { cle: "logo" | "logo-clair" | CleDuDessin; role: "logo" | "suite" | "allure" };
export type ConsigneDuDessin = {
  nom: CleDuDessin; refs: JointeDuDessin[]; prompt: string;
  /** Format de l'image : l'ordinateur en 2:3 ; un écran de téléphone en 9:16, à la largeur d'un téléphone. */
  aspect: "2:3" | "9:16"; appareil: "ordinateur" | "telephone";
  /**
   * Les sections de CE dessin (et seulement elles) ; celles DÉJÀ dessinées avant lui dans la même version (`deja`), et
   * toutes celles dessinées dans un autre dessin de la même version (`ailleurs`, avant comme après).
   */
  sections: number[]; deja: number[]; ailleurs: number[]; entete: "ordinateur" | "telephone" | null; pied: boolean;
  /** Pour un écran du téléphone : son numéro et le nombre d'écrans. */
  ecran?: { n: number; sur: number };
};

/** Le nombre d'écrans du téléphone pour un accueil (premier écran : en-tête et ouverture ; dernier : appel final et pied). */
export const ECRANS_DU_TELEPHONE = { min: 4, max: 6 } as const;
/**
 * LES ÉCRANS DU TÉLÉPHONE QUI SONT DESSINÉS (30 novembre 2026, décision du propriétaire, « Oui ») : UN SEUL, le premier
 * (l'en-tête du téléphone et l'ouverture), pour montrer l'allure. Le modèle d'images rate presque toujours l'empilement
 * sur téléphone (cinq écrans refusés sur six à l'essai réel havane-3) et le Studio vérifie de toute façon le téléphone sur
 * le site codé, à 390 px. La répartition en écrans (`ecransDuTelephone`) et les règles du téléphone (vraie taille, une
 * colonne) restent, pour cet écran.
 */
export const ECRANS_DESSINES = 1;
/** Une section « lourde » (beaucoup de textes, comme des cartes de produits empilées) : seule sur son écran. */
export const TEXTES_D_UNE_SECTION_LOURDE = 8;
/**
 * LE TÉLÉPHONE ÉCRAN PAR ÉCRAN (29 novembre 2026, avis du propriétaire sur les dessins du téléphone : « On est loin d'un
 * rendu téléphone » ; toute la page tassée dans une image, des textes minuscules, des parties côte à côte). Réparti par le
 * code d'après le plan, sans IA : le premier écran porte l'ouverture (avec l'en-tête), le dernier l'appel final (avec le pied
 * de page) ; entre les deux, une ou deux sections par écran, dans l'ordre, jamais une section coupée entre deux écrans ;
 * une section lourde est seule sur son écran ; au plus six écrans, le moins possible ensuite (chaque écran est un dessin
 * payé), puis les paires les plus légères.
 */
export function ecransDuTelephone(plan: Pick<PlanPage, "sections">): number[][] {
  const n = plan.sections.length;
  if (n <= 2) return Array.from({ length: n }, (_x, i) => [i + 1]);
  const milieu = Array.from({ length: n - 2 }, (_x, i) => i + 2);
  const textes = (k: number) => plan.sections[k - 1].textes.length, lourde = (k: number) => textes(k) >= TEXTES_D_UNE_SECTION_LOURDE;
  const poids = (k: number) => textes(k) + (plan.sections[k - 1].photo ? 3 : 0);
  const place = ECRANS_DU_TELEPHONE.max - 2;
  let meilleur: { parts: number[][]; cle: number[] } | null = null;
  const essayer = (i: number, parts: number[][]) => {
    if (parts.length > place) return;
    if (i === milieu.length) {
      const paires = parts.filter((x) => x.length === 2);
      const cle = [paires.filter((x) => x.some(lourde)).length, parts.length, Math.max(0, ...paires.map((x) => poids(x[0]) + poids(x[1])))];
      const k = meilleur ? cle.findIndex((v, i) => v !== meilleur!.cle[i]) : -1;
      if (!meilleur || (k >= 0 && cle[k] < meilleur.cle[k])) meilleur = { parts, cle };
      return;
    }
    essayer(i + 1, [...parts, [milieu[i]]]);
    if (i + 1 < milieu.length) essayer(i + 2, [...parts, [milieu[i], milieu[i + 1]]]);
  };
  essayer(0, []);
  // Plus de huit sections au milieu (jamais avec un plan de 8 à 10 sections) : deux par écran, dans l'ordre.
  const trouve = meilleur as { parts: number[][] } | null;
  const parts = trouve ? trouve.parts : Array.from({ length: Math.ceil(milieu.length / 2) }, (_x, i) => milieu.slice(2 * i, 2 * i + 2));
  return [[1], ...parts, [n]];
}

/**
 * Les consignes des dessins : trois morceaux pour l'ordinateur, puis le téléphone écran par écran (`ecransDuTelephone`).
 * Chaque dessin reçoit SES sections du plan et seulement elles ; le morceau ou l'écran d'avant lui est joint pour la
 * continuité, jamais pour être redessiné (essai réel du 29 novembre 2026 : les dessins qui recevaient les morceaux d'avant
 * « à reproduire fidèlement » recommençaient par l'ouverture et les produits). Chaque écran du téléphone est UN écran tel
 * qu'on le voit en tenant le téléphone (9:16, 390 points de large), à la taille réelle des textes, sans cadre d'appareil ;
 * il reçoit l'écran d'avant (« suite ») et le haut de la page sur ordinateur (« allure »). Le logo joint est posé tel quel,
 * en entier ; dans le pied de page, il est joint déjà clair sur le fond sombre (essai réel du 29 novembre 2026 : sur le
 * téléphone et dans le pied, le logo redessiné en clair avait perdu sa ligne sous le nom).
 */
export function consignesDessins(plan: PlanPage, id: Identite, o: { produits?: readonly ProduitDuDessin[]; essai?: boolean; vivants?: Vivants; /** Les lignes écrites sous le nom dans le logo (sa phrase), si on les connaît. */ ligneDuLogo?: readonly string[] } = {}): ConsigneDuDessin[] {
  const [m1, m2, m3] = morceauxSurs(plan);
  const regles = o.essai ? REGLES_DES_DESSINS_ESSAI : REGLES_DES_DESSINS;
  const sansPhoto = blocSansPhoto(o.produits ?? [], !!o.essai);
  const decrire = (ids: number[]) => decrireSections(plan, ids, o);
  const noms = (ids: number[]) => ids.map((n) => `${n} « ${plan.sections[n - 1].nom} »`).join(", ");
  const ligne = o.ligneDuLogo?.map((x) => x.trim()).filter(Boolean) ?? [];
  const entier = `en ENTIER, avec TOUTES ses lignes, y compris la petite ligne sous le nom${ligne.length ? ` (${ligne.map((x) => `« ${x} »`).join(" puis ")})` : ""}, assez grand pour qu'elle reste lisible, même sur le téléphone ; jamais réduit au seul nom`;
  const logoDit = (logo: "logo" | "logo-clair" | false) => logo === "logo"
    ? `Le LOGO fourni (image 1) est posé tel quel, ${entier}, sans aucun mot ajouté, retiré ou changé, sans aucune ligne de texte en plus autour de lui ; sur un fond sombre, en version claire.`
    : logo === "logo-clair"
      ? `Le LOGO fourni (image 1) est DÉJÀ dans sa version claire, sur le fond sombre du pied de page : il est posé tel quel dans le pied de page, ${entier}, sans aucun mot ajouté, retiré ou changé, sans aucune ligne de texte en plus autour de lui.`
      : "AUCUN logo ni en-tête dans ce morceau.";
  const commun = (logo: "logo" | "logo-clair" | false) => `MAQUETTE DE SITE INTERNET de la marque « ${id.marque} ». Rendu d'une capture d'écran nette et plate, SANS navigateur, sans écran, sans appareil autour, sans perspective. Niveau des meilleurs sites.
IDENTITÉ : ${id.couleurs}. ${id.polices}. ${logoDit(logo)}
Écrire EXACTEMENT les textes donnés, en français avec leurs accents, et aucun autre texte. Aucune personne, aucun visage, aucune main. Aucun pictogramme. Chaque photo différente.
${regles}${sansPhoto ? `\n${sansPhoto}` : ""}
IDÉE DE LA PAGE : ${plan.idee}`;
  const tete = ENTETES.find((x) => x.cle === plan.entete), bas = PIEDS.find((x) => x.cle === plan.pied);
  // L'en-tête d'un métier de services porte son bouton : la page où l'on demande n'y est pas redite dans le menu.
  const bouton = tete?.cle === "services" ? id.demande ?? null : null, menu = id.menu.filter((x) => x !== bouton);
  const entete = `EN-TÊTE : ${tete ? coqueDessinee(tete, false) : "le logo à gauche"} ; le menu ${menu.map((x) => `« ${x} »`).join(" ")}${id.telephone ? ` ; « ${id.telephone} »` : ""}${bouton ? ` ; le bouton « ${bouton} »` : ""}${id.boutique ? " ; à droite, l'icône du PANIER (un sac ou un panier simple, avec un petit nombre d'articles) et l'icône du compte" : " ; aucun panier ni icône de compte (rien ne s'achète en ligne)"}.`;
  const enteteTel = `EN-TÊTE DU TÉLÉPHONE, en haut de l'écran, ${bouton ? "sur deux lignes" : "sur une seule ligne"} : ${tete && tete.cle === "logo-centre" ? `le menu replié en trois traits à gauche, le logo au centre${id.boutique ? ", l'icône du PANIER à droite" : ""}` : `le logo à gauche ; à droite${id.boutique ? " l'icône du PANIER, puis" : ""} le menu replié en trois traits${bouton ? ` ; juste dessous, une deuxième ligne avec ${id.telephone ? `« ${id.telephone} » à gauche et ` : ""}le bouton « ${bouton} »${id.telephone ? " à droite" : ""}` : ""}`} ; aucun lien du menu écrit en toutes lettres${id.boutique ? "" : ", aucun panier"}.`;
  const pied = (tel: boolean) => `PIED DE PAGE sur fond sombre${tel ? ", en une seule colonne, chaque élément sous le précédent" : ""}${bas ? ` (${coqueDessinee(bas, false)})` : ""} : le logo en version claire${id.telephone ? `, « ${id.telephone} »` : ""}${id.horaires ? `, « ${id.horaires} »` : ""}${id.zone ? `, « ${id.zone} »` : ""}, liens ${id.liensPied.map((x) => `« ${x} »`).join(" ")}.`;
  const fin = (ids: number[], suite: number[], quoi = "L'image") => `${quoi} s'arrête nettement à la fin de la section ${ids[ids.length - 1]}${suite.length ? ` ; les sections ${noms(suite)} sont dessinées dans une autre image : aucune n'apparaît ici` : ""}.`;
  const deja = (n: number, ids: number[], quoi: string) => `L'image ${n} est ${quoi}, DÉJÀ dessiné : elle sert seulement à garder la même largeur, les mêmes marges, les mêmes polices et la même allure ; aucune de ses sections n'est redessinée ici (déjà dessinées : ${noms(ids)}).`;
  const tous = [...m1, ...m2, ...m3];
  const ordinateur: ConsigneDuDessin[] = [
    { nom: "1-haut", refs: [{ cle: "logo", role: "logo" }], aspect: "2:3", appareil: "ordinateur", sections: m1, deja: [], ailleurs: [...m2, ...m3], entete: "ordinateur", pied: false,
      prompt: `${commun("logo")}\nVue ORDINATEUR, pleine largeur. CE MORCEAU : LE HAUT DE LA PAGE, de haut en bas :\n${entete}\n${decrire(m1)}\n${fin(m1, [...m2, ...m3])}` },
    { nom: "2-milieu", refs: [{ cle: "1-haut", role: "suite" }], aspect: "2:3", appareil: "ordinateur", sections: m2, deja: m1, ailleurs: [...m1, ...m3], entete: null, pied: false,
      prompt: `${commun(false)}\nVue ORDINATEUR. CE MORCEAU : LA SUITE DE LA MÊME PAGE. ${deja(1, m1, "le haut de la page")} Ce morceau COMMENCE directement par la section ${m2[0]}, sans en-tête. De haut en bas, seulement :\n${decrire(m2)}\n${fin(m2, m3)}` },
    { nom: "3-bas", refs: [{ cle: "logo-clair", role: "logo" }, { cle: "2-milieu", role: "suite" }], aspect: "2:3", appareil: "ordinateur", sections: m3, deja: [...m1, ...m2], ailleurs: [...m1, ...m2], entete: null, pied: true,
      prompt: `${commun("logo-clair")}\nVue ORDINATEUR. CE MORCEAU : LA FIN DE LA MÊME PAGE. ${deja(2, [...m1, ...m2], "le morceau d'avant de la page")} AUCUN en-tête en haut : il COMMENCE directement par la section ${m3[0]} ; le logo ne va QUE dans le pied de page. De haut en bas, seulement :\n${decrire(m3)}\n${pied(false)}` },
  ];
  // Seuls les premiers écrans sont dessinés (`ECRANS_DESSINES` : le premier, en-tête et ouverture) ; le reste du
  // téléphone est vérifié sur le site codé, à 390 px.
  const ecrans = ecransDuTelephone({ sections: tous.map((n) => plan.sections[n - 1]) }).slice(0, ECRANS_DESSINES);
  const telephone = ecrans.map((ids, k): ConsigneDuDessin => {
    // Le dernier écran (appel final et pied de page) n'est dessiné que si toute la page tient sur les écrans dessinés.
    const avant = ecrans.slice(0, k).flat(), apres = tous.filter((x) => !avant.includes(x) && !ids.includes(x));
    const premier = k === 0, dernier = k === ecrans.length - 1 && !apres.length;
    const logo = premier ? "logo" as const : dernier ? "logo-clair" as const : false;
    const refs: JointeDuDessin[] = [...(logo ? [{ cle: logo, role: "logo" as const }] : []), ...(premier ? [] : [{ cle: `tel-${k}` as CleDuDessin, role: "suite" as const }]), { cle: "1-haut", role: "allure" }];
    const n = (cle: JointeDuDessin["cle"]) => refs.findIndex((r) => r.cle === cle) + 1;
    const lesSections = ids.length > 1 ? "ces deux sections, une seule fois chacune, dans l'ordre" : "cette section, une seule fois";
    return { nom: `tel-${k + 1}`, refs, aspect: "9:16", appareil: "telephone", sections: ids, deja: avant, ailleurs: [...avant, ...apres], entete: premier ? "telephone" : null, pied: dernier, ecran: { n: k + 1, sur: ecrans.length },
      prompt: [
        commun(logo),
        `${ecranDuTelephone(k + 1, ecrans.length)}`,
        `${premier ? "" : `${deja(n(`tel-${k}`), avant, "l'écran d'avant sur le même téléphone")} `}L'image ${n("1-haut")} est le haut de la même page sur ORDINATEUR, DÉJÀ dessiné : jointe seulement pour les couleurs, les polices et l'allure des photos ; sa mise en page en colonnes n'est jamais reprise et aucune de ses sections n'est redessinée ici, sauf ${ids.length > 1 ? "celles" : "celle"} de cet écran.`,
        premier ? enteteTel : `AUCUN en-tête : l'écran COMMENCE directement par la section ${ids[0]}.`,
        `${premier ? "Puis " : ""}EXACTEMENT ${lesSections}${dernier ? ", puis le pied de page" : ""} :`,
        decrire(ids),
        dernier ? pied(true) : `L'écran s'arrête nettement en bas, à la fin de la section ${ids[ids.length - 1]} ou au milieu d'elle${apres.length ? ` ; les sections ${noms(apres)} ne sont pas sur cet écran : aucune n'apparaît ici` : ""}.`,
      ].join("\n") };
  });
  return [...ordinateur, ...telephone];
}

/**
 * UN ÉCRAN DU TÉLÉPHONE, à sa vraie taille (29 novembre 2026, « On est loin d'un rendu téléphone ») : l'image EST l'écran,
 * sans cadre (l'écran du Studio le pose dans un téléphone) ; le texte courant vers 16 points sur 390 de large ; tout
 * empilé en une colonne, sauf une rangée de petits boutons ou de pastilles ; rien de tassé pour faire tenir une section.
 */
export const ecranDuTelephone = (n: number, sur: number) => `Vue TÉLÉPHONE : UN SEUL ÉCRAN de téléphone (${sur === 1 ? "le premier écran de la page, celui qu'on voit en arrivant" : `écran ${n} sur ${sur}`}), tel qu'on le voit en tenant le téléphone : l'image EST l'écran, à la largeur d'un téléphone (390 points), sans cadre ni bord de téléphone autour, sans barre d'état, jamais plusieurs écrans. TAILLE RÉELLE : le texte courant fait environ 16 points sur les 390 de large (à peu près un vingt-cinquième de la largeur de l'image), lisible sans zoomer ; les titres sont grands ; les boutons prennent toute la largeur ou presque et font au moins 44 points de haut. TOUT EST EMPILÉ EN UNE SEULE COLONNE, sans exception : chaque photo prend toute la largeur ; un grand chiffre, son texte et sa photo l'un sous l'autre ; une phrase et son bouton l'un sous l'autre ; le nom, la mesure, le prix et le bouton d'une carte l'un sous l'autre ; jamais deux ou trois colonnes côte à côte ; seule une rangée de petits boutons ou de pastilles peut tenir sur une ligne. Rien n'est tassé ni réduit pour faire tenir une section : si elle est plus haute que l'écran, l'écran s'arrête nettement en bas, au milieu d'elle.`;

/**
 * LA RELECTURE DE CHAQUE DESSIN (29 novembre 2026) : le relecteur le plus fort, qui n'a pas dessiné, regarde le dessin et
 * le logo joint, contre ce que le dessin devait montrer. Il juge l'exécution, jamais le goût ; seuls les défauts graves.
 */
export const REGLES_DE_LA_RELECTURE = ["produit", "telephone", "sections", "logo", "prix", "texte", "ouverture", "arche", "bouton", "personne"] as const;
export const RelectureDessinSchema = z.object({
  defauts: z.array(z.object({ regle: z.enum(REGLES_DE_LA_RELECTURE), detail: z.string().max(300) })).max(20),
  avis: z.string().max(400),
});
export type RelectureDessin = z.infer<typeof RelectureDessinSchema>;
export const RELECTURE_DESSIN_SYSTEM = `Tu es le relecteur le plus exigeant d'une petite agence ; ce n'est pas toi qui as dessiné. On te montre UN dessin de la page d'accueil d'un site (image 1) et le logo de la marque (image 2), avec ce que ce dessin devait montrer. Tu juges l'exécution, jamais le goût, et tu ne relèves que les défauts graves, chacun avec sa règle :
- produit : un produit de la marque dessiné alors qu'il n'a pas de vraie photo et doit avoir à sa place un cadre « Ta photo ici » ; un cadre « Ta photo ici » manquant là où la liste des sections en met un (une carte, une fiche, une mise en scène de ce produit), et jamais ailleurs : dans une section d'ambiance qui nomme seulement le produit dans une phrase, l'absence de cadre n'est pas un défaut ; ou, quand la demande permet de le dessiner d'après sa fiche, une forme, une mesure ou une teinte hors de sa fiche ; ou un produit qui a sa vraie photo dessiné autrement ;
- telephone : un dessin de téléphone qui n'est pas UN seul écran tel qu'on le voit en tenant le téléphone (plusieurs écrans, un cadre de téléphone, une page d'ordinateur ou une page entière tassée dans l'écran) ; des textes trop petits pour un vrai téléphone (le texte courant nettement plus petit qu'environ un vingt-cinquième de la largeur de l'image, c'est-à-dire 16 points sur 390) ; TOUTE ligne à plusieurs colonnes, deux blocs ou plus côte à côte (un grand chiffre à côté de son texte ou de sa photo, une phrase à côté de son bouton, le nom d'une carte à côté de sa mesure, de son prix ou de son bouton, deux cartes côte à côte), sauf une rangée de petits boutons ou de pastilles ; ou, quand il est demandé, sans l'en-tête du téléphone (logo et menu replié en trois traits) ;
- sections : une section de la liste manquante ; une section qui n'est pas dans la liste de ce dessin, surtout une section DÉJÀ dessinée avant lui, même en partie (sa photo, son titre ou son bouton) ; une section dessinée deux fois ; un en-tête ou un pied de page en trop ;
- logo : le logo dessiné n'est pas le logo joint (un mot ou une ligne ajouté, retiré ou changé, une autre forme), ou un logo foncé sur un fond sombre ;
- prix : un prix écrit autrement que dans les textes attendus (un prix approché, une fourchette, un autre montant) ;
- texte : un texte faux, mal écrit ou ajouté, ou une phrase qui ne dit rien au visiteur ;
- ouverture : quand la demande le dit, la première section n'est pas une grande photo pleine avec son titre posé dessus ;
- arche : une photo dans une arche ou une demi-lune ;
- bouton : un bouton coupé (son bord ou son ombre hors de l'image ou caché) ;
- personne : une personne, un visage ou une main.
Les petits textes illisibles à taille normale ne comptent pas ; une coupure nette en bas ou en haut de l'image, là où le morceau ou l'écran s'arrête, n'est pas un défaut. Chaque défaut dit précisément quoi corriger et où, en une phrase, sans jamais citer un numéro d'image (dis « le logo joint »). Aucun défaut : liste vide. Réponds en JSON : defauts (regle, detail), avis (une phrase).`;

/** Ce que le relecteur doit savoir d'un dessin : ses sections, celles déjà dessinées ou dessinées ailleurs, l'en-tête, le logo, les produits. */
export function demandeDeRelecture(plan: PlanPage, c: ConsigneDuDessin, o: { produits?: readonly ProduitDuDessin[]; essai?: boolean; vivants?: Vivants } = {}): string {
  const noms = (ids: number[]) => ids.map((n) => `${n} « ${plan.sections[n - 1].nom} »`).join(", ");
  const produits = o.produits ?? [];
  const apres = c.ailleurs.filter((n) => !c.deja.includes(n));
  return [
    `DESSIN : vue ${c.appareil === "telephone" ? `TÉLÉPHONE, UN seul écran${c.ecran ? (c.ecran.sur === 1 ? " (le premier écran de la page)" : ` (écran ${c.ecran.n} sur ${c.ecran.sur})`) : ""}, à la taille réelle d'un téléphone (texte courant vers 16 points sur 390 de large), tout empilé en une seule colonne` : "ORDINATEUR"}, morceau ${c.nom}.`,
    `EN-TÊTE : ${c.entete === "telephone" ? "celui du téléphone (le logo à gauche, le menu replié en trois traits à droite)" : c.entete === "ordinateur" ? "celui de l'ordinateur (le logo, le menu, à droite le panier s'il y a des produits)" : "AUCUN"} ; PIED DE PAGE : ${c.pied ? "oui, logo clair sur fond sombre" : "AUCUN"}.`,
    `SECTIONS ATTENDUES, dans l'ordre, chacune une seule fois, avec leurs textes exacts :\n${decrireSections(plan, c.sections, o)}`,
    ...(c.deja.length ? [`SECTIONS DÉJÀ DESSINÉES dans les dessins d'avant, qui ne doivent JAMAIS être ici, même en partie (sa photo, son titre ou son bouton) : ${noms(c.deja)}.`] : []),
    ...(apres.length ? [c.appareil === "telephone" ? `SECTIONS QUI NE SONT PAS SUR CET ÉCRAN, qui ne doivent PAS être ici : ${noms(apres)}.` : `SECTIONS DESSINÉES DANS UN AUTRE DESSIN, qui ne doivent PAS être ici : ${noms(apres)}.`] : []),
    `OUVERTURE : ${c.sections.includes(1) ? "la section 1 est une grande photo pleine avec son titre posé dessus" : "ce dessin ne la contient pas : la règle ne s'applique pas"}.`,
    `LOGO : le logo joint, posé tel quel, en entier avec toutes ses lignes, sans mot ajouté ni retiré.`,
    `PRODUITS : ${produits.length ? produits.map((x) => `« ${x.titre} » ${x.photo ? "a sa vraie photo (dessiné à l'identique d'elle)" : o.essai ? `sans photo : dessiné d'après sa fiche seulement${x.mesure ? `, ${x.mesure}` : ""}${x.teintes ? `, teintes permises : ${x.teintes}` : ""}` : "SANS photo : jamais dessiné, sa place est un cadre « Ta photo ici » seulement là où la liste des sections le dit"}`).join(" ; ") : "aucun produit"}.`,
    ...(produits.some((x) => !x.photo) && !o.essai ? [`CADRES « Ta photo ici » : seulement dans les sections ci-dessus qui en mettent un (une carte, une fiche ou une mise en scène du produit) ; une section d'ambiance qui nomme un produit dans une phrase n'en a pas, et leur absence n'y est jamais un défaut.`] : []),
    `PRIX : tels qu'écrits dans les textes attendus ; « ${PRIX_A_COMPLETER} » est juste.`,
  ].join("\n");
}

/**
 * Un défaut écrit par le relecteur, pour le dessinateur : sans les numéros d'image du relecteur (pour lui, l'image 2 est
 * le logo ; pour le dessinateur, l'image 2 est un autre dessin). Essai réel du 29 novembre 2026 : « poser le logo complet
 * de l'image 2 » a fait recopier au dessinateur le logo tronqué de l'écran d'avant.
 */
export const sansNumeroDImage = (t: string) => t
  .replace(/\blogo( complet| entier)? (?:de|dans) l['’]image 2\b/gi, "logo joint$1").replace(/\bcelui (?:de|dans) l['’]image 2\b/gi, "le logo joint")
  .replace(/\b(?:de|dans) l['’]image 2\b/gi, "du logo joint").replace(/\(image 2\)/gi, "(le logo joint)").replace(/\bl['’]image 2\b/gi, "le logo joint")
  .replace(/\b(?:de|dans) l['’]image 1\b/gi, "de ce dessin").replace(/\bl['’]image 1\b/gi, "ce dessin");

/**
 * La consigne d'un dessin refusé, refait une fois : au début, les défauts du premier essai, puis la même consigne. Le
 * premier essai n'est pas joint : le dessin est refait en entier (essai réel du 29 novembre 2026 : « Corrige uniquement…
 * garde tout le reste à l'identique », sans le dessin refusé sous les yeux, a fait retoucher le morceau d'avant joint, et
 * le milieu de l'ordinateur a recommencé par l'ouverture). Les sections déjà dessinées sont redites : jamais reprises.
 */
export function consigneCorrigee(prompt: string, v: RelectureDessin, o: { deja?: string; premiere?: number } = {}): string {
  const raisons = [...new Set(v.defauts.map((d) => sansNumeroDImage(d.detail.trim()).replace(/[.\s]+$/, "")).filter(Boolean))].join(" ; ").slice(0, 1_500);
  const jamais = o.deja ? ` Les images jointes ne sont ni corrigées ni recopiées : aucune des sections déjà dessinées (${o.deja}) n'apparaît ici, même en partie ; le dessin COMMENCE directement par la section ${o.premiere}.` : "";
  return `CE DESSIN EST REFAIT EN ENTIER, d'après la consigne qui suit (le premier essai, refusé, n'est pas joint). Défauts du premier essai, à ne pas refaire : ${raisons}.${jamais}\n${prompt}`;
}

/** Nom court et sûr d'une marque pour les noms de fichiers (« Bécane » → « becane »). */
export const slugMarque = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "marque";
