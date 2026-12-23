/**
 * TOUTES LES AUTRES PAGES DU SITE, DESSINÉES COMME L'ACCUEIL (23 décembre 2026). Ses mots : « créer des images du thème et
 * toutes les pages et une fois validé, les coder ». L'accueil validé, le concepteur pense d'un coup toutes les autres pages, un
 * juge relit chaque fait, puis chacune est dessinée dans l'allure de l'accueil. Ce fichier : quelles pages, ce que chacune doit
 * donner à son visiteur, les consignes et les calculs sans IA. Le code des pages est dans `code.ts`, les tâches dans `job.ts` et
 * `site.ts`.
 *
 * Ce qui fonctionne (acheter, filtrer, réserver, demander un devis) est une pièce du Studio, posée à sa place et habillée par la
 * marque : elle se dessine avec le reste, elle ne se recode jamais. Les pages pratiques (panier, compte, mentions, page
 * introuvable) sont faites par le Studio, sans dessin à payer. Après l'envoi d'un formulaire, le mot « bien reçu » s'affiche à sa place.
 */
import { z } from "zod";
import { constructionsOf } from "../custom-theme/tenue";
import { blocSansPhoto, decrireSections, GoogleSchema, PRIX_A_COMPLETER, SectionSchema, type Identite, type PlanDesSections, type PlanPage, type ProduitDuDessin, type SectionDuPlan, type Vivants } from "./methode";

// ---------------------------------------------------------------- quelles pages

/** Une page que SINA dessine : ce que son visiteur vient y chercher, combien de parties, et la pièce qui y fonctionne. */
export type PageADessiner = {
  cle: string; nom: string; attend: string;
  /** Parties dessinées, sans compter la pièce qui fonctionne. */
  parties: { min: number; max: number };
  /** Dessins de la page (un dessin tient trois ou quatre parties sans rien tasser). */
  dessins: 1 | 2;
  /** Photos créées au plus sur cette page. */
  photos: number;
  /** La pièce qui fonctionne : celles qui conviennent, posée après tant de parties dessinées. */
  piece: { ids: readonly string[]; apres: number } | null;
};
/** Une page pratique, faite par le Studio : ses pièces, sans dessin. */
export type PagePrete = { cle: string; nom: string; pieces: readonly string[] };
/** Ce qui décide des pages : le métier, et ce que le client a vraiment. */
export type Metier = { boutique: boolean; produits: number; /** Le nom du produit, quand il n'en vend qu'un : c'est lui que dit le menu, jamais « Fiche produit ». */ produitSeul?: string | null; biens: number; plats: number; realisations: number; /** Ses clients prennent rendez-vous (sinon ils demandent un devis). */ rendezVous: boolean };

/** À partir de ce nombre de vraies réalisations en photo, elles ont leur page. */
export const REALISATIONS_MIN = 3;
const page = (cle: string, nom: string, attend: string, parties: [number, number], dessins: 1 | 2, photos: number, piece: PageADessiner["piece"] = null): PageADessiner => ({ cle, nom, attend, parties: { min: parties[0], max: parties[1] }, dessins, photos, piece });

/** Les pages de SON site : celles qui se dessinent, dans l'ordre du menu, puis les pages pratiques. Sans IA. */
export function pagesDuSite(m: Metier): { dessinees: PageADessiner[]; pretes: PagePrete[] } {
  const about = page("about", "À propos", "Savoir qui est derrière la marque, comment c'est fait et pourquoi ; sentir quelqu'un de vrai, pas une entreprise sans visage.", [4, 6], 2, 3);
  const contact = page("contact", "Contact", "Écrire ou appeler sans chercher, savoir comment et quand la réponse viendra, trouver l'adresse et les horaires quand il y en a. Une des parties porte le formulaire (nom, e-mail, message).", [2, 4], 1, 1);
  const aide = (sujets: string) => page("aide", "Questions", `Avoir sa réponse tout de suite, sans écrire : ${sujets}. Les questions qui se posent vraiment, chacune avec une réponse vraie du dossier ; une question sans réponse dans le dossier n'y est pas.`, [2, 4], 1, 1);
  const pratiques: PagePrete[] = [{ cle: "legal", nom: "Informations légales", pieces: ["tn-legal"] }, { cle: "404", nom: "Page introuvable", pieces: ["tn-404"] }];
  if (m.boutique) return {
    dessinees: [
      ...(m.produits > 1 ? [page("shop", "La boutique", "Voir tout ce qui se vend d'un coup d'œil, trouver vite le bon produit, comprendre lequel est fait pour lui.", [2, 3], 1, 1, { ids: ["tn-catalogue"], apres: 1 })] : []),
      page("product", m.produitSeul ? (m.produitSeul.length <= 26 ? m.produitSeul : "Le produit") : "Fiche produit", "Se décider : à quoi ressemble vraiment CE produit, ce qu'il change, sa taille, sa matière, comment il s'utilise et s'entretient, ce qui rassure avant de payer.", [6, 8], 2, 3, { ids: ["tn-achat"], apres: 0 }),
      about, contact, aide("la commande, la livraison, les retours, le paiement, l'usage et l'entretien"),
    ],
    pretes: [{ cle: "cart", nom: "Panier", pieces: ["tn-panier"] }, { cle: "compte", nom: "Mon compte", pieces: ["tn-compte"] }, ...pratiques],
  };
  const offre = m.biens ? page("biens", "Nos biens", "Trouver vite les biens qui lui conviennent, avec leur prix et leur ville, et savoir comment se passe la suite.", [2, 3], 1, 1, { ids: ["tn-recherche-biens", "tn-biens"], apres: 1 })
    : m.plats ? page("carte", "La carte", "Avoir faim : ce qui se mange ici, à quel prix, et l'esprit de la cuisine.", [2, 4], 2, 2, { ids: ["tn-carte"], apres: 1 })
      : page("prestations", "Prestations", "Comprendre ce qui est proposé, pour qui, combien ça coûte, combien de temps ça prend, et choisir. Une des parties montre toutes les prestations (vit : prestations).", [6, 8], 2, 3);
  const demande = m.biens ? page("visite", "Demander une visite", "Demander à visiter un bien en moins d'une minute, en sachant ce qui se passe ensuite.", [1, 3], 1, 1, { ids: ["tn-bien-visite"], apres: 1 })
    : m.plats ? page("reservation", "Réserver", "Réserver sa table en moins d'une minute, avec les horaires et l'adresse sous les yeux.", [1, 3], 1, 1, { ids: ["tn-reserver-table"], apres: 1 })
      : m.rendezVous ? page("reservation", "Prendre rendez-vous", "Demander son rendez-vous en moins d'une minute, en sachant ce qui se passe ensuite.", [1, 3], 1, 1, { ids: ["tn-rdv-complet", "tn-rdv", "tn-inscription", "tn-disponibilites"], apres: 1 })
        : page("devis", "Demander un devis", "Expliquer son besoin en moins d'une minute, en sachant ce qui se passe ensuite.", [1, 3], 1, 1, { ids: ["tn-devis", "tn-rdv"], apres: 1 });
  return {
    dessinees: [offre, ...(m.realisations >= REALISATIONS_MIN ? [page("realisations", "Réalisations", "Voir de ses yeux le travail déjà fait. Une des parties montre toutes ses vraies réalisations (vit : realisations).", [2, 4], 1, 0)] : []),
      demande, about, contact, aide("comment ça se passe, les délais, les prix, le paiement, l'annulation, les déplacements")],
    pretes: [...(m.biens ? [{ cle: "bien", nom: "Un bien", pieces: ["tn-bien-galerie", "tn-bien-caracteristiques", "tn-bien-description", "tn-bien-energie", "tn-bien-quartier", "tn-bien-frais", "tn-bien-visite"] }] : []), ...pratiques],
  };
}
/** Une page de plus, que le client demande : son nom au menu, ses mots, et la page du menu sous laquelle elle se range. */
export type PageVoulue = { cle: string; nom: string; quoi: string; sous?: string | null };
/** Les clés que le Studio garde pour ses propres pages : une page de plus n'en prend jamais une. */
const CLES_DU_STUDIO = /^(?:home|shop|product.*|cart|compte|legal|404|about|contact|aide|prestations|realisations|carte|biens?|reservation|devis|visite|journal|article|recherche|resultats|commande|merci|arrivee.*)$/;
/** La clé d'une page de plus, tirée de son nom, jamais déjà prise. */
export function cleDUnePage(nom: string, prises: readonly string[]): string {
  const base = nom.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32).replace(/-+$/, "") || "page";
  let cle = CLES_DU_STUDIO.test(base) ? `page-${base}` : base;
  for (let i = 2; prises.includes(cle); i++) cle = `${CLES_DU_STUDIO.test(base) ? "page-" : ""}${base}-${i}`;
  return cle;
}
/** Une page de plus, pensée et dessinée comme les autres. `parties` : ce que son plan a gardé, une fois pensé. */
export const pageEnPlus = (v: PageVoulue, parties?: number): PageADessiner => page(v.cle, v.nom, `Ce que le client a demandé, avec ses mots : « ${v.quoi.replace(/\s+/g, " ").trim().slice(0, 900)} ». Son visiteur y trouve toute la réponse, et de quoi aller plus loin.`, [3, 7], (parties ?? 5) > 3 ? 2 : 1, 3);
/** Les pages où l'on demande quelque chose (une table, un rendez-vous, un devis, une visite) : leur nom est aussi celui du bouton de l'en-tête. */
export const PAGES_DE_DEMANDE = ["reservation", "devis", "visite"] as const;
export const demandeDuMenu = (pages: readonly PageADessiner[], boutique: boolean): string | null => (boutique ? null : pages.find((p) => (PAGES_DE_DEMANDE as readonly string[]).includes(p.cle))?.nom ?? null);
/** Les pages du menu, telles que le dessinateur les écrit dans l'en-tête. */
export const menuDessine = (pages: readonly PageADessiner[], boutique: boolean): string[] => pages.filter((p) => !(boutique && p.cle === "product" && pages.some((x) => x.cle === "shop"))).map((p) => p.nom).slice(0, 6);

// ---------------------------------------------------------------- le plan de toutes les pages

export const PlanDUnePageSchema = z.object({
  cle: z.string().max(40),
  idee: z.string().min(5).max(400),
  /** La pièce qui fonctionne et sa façon : « tn-achat:grandes-photos ». */
  facon: z.string().max(80).nullable().optional().catch(null),
  sections: z.array(SectionSchema).min(1).max(9),
  google: GoogleSchema.nullable().optional().catch(null),
});
export type PlanDUnePage = z.infer<typeof PlanDUnePageSchema>;
export const PlanDesPagesSchema = z.object({ pages: z.array(PlanDUnePageSchema).min(1).max(10) });

/** Ce qui vaut pour toute page que SINA pense, une page de plus comprise (`ajout.ts`). */
export const REGLES_DU_PLAN = {
  vit: `CE QUI VIT : une partie qui montre une liste (produits, prestations, plats, biens, réalisations, horaires, villes, avis, réseaux) le dit dans vit. Le Studio la remplit lui-même avec ses vraies données : tu n'écris dans textes que son titre et les phrases autour, jamais les lignes, les noms ni les prix de la liste.`,
  textes: `LES TEXTES sont en français, clairs à la première lecture pour quelqu'un qui ne connaît ni la marque ni le métier ; ils font ressentir une scène ; aucune phrase vide. Le nom d'une prestation ou d'un produit et son prix s'écrivent tels que le dossier les donne. Rien d'inventé : aucun avis, aucun chiffre, aucun délai, aucune garantie, aucun service, aucun détail absent du dossier. Jamais « [À compléter] » ni un blanc à remplir : ce que le dossier ne dit pas ne se promet pas et ne s'écrit pas. Un formulaire donne ses étiquettes de champ et son bouton dans textes.`,
  photos: `LES PHOTOS sont créées pour leur partie, toutes différentes entre elles et de celles de l'accueil (décor, surface, cadrage, distance, moment de la journée) ; pas plus que le nombre permis par page ; aucune personne ; un produit n'apparaît que s'il a sa vraie photo (son nom exact dans produit). Si des photos sont jointes (C1, C2… : envoyées par le client ; M1, M2… : déjà créées pour sa marque), elles passent d'abord, telles quelles, là où elles disent vrai (lui, son équipe, son lieu, son travail) : sienne porte alors leur numéro et photo reste null ; une photo déjà prise par l'accueil ne revient pas. Beaucoup de parties vivent très bien sans photo : un grand texte, une liste, un tableau, des volets.`,
  jamais: "Aucun pictogramme dessiné, aucune photo dans une arche.",
} as const;
export const PLAN_PAGES_SYSTEM = `Tu es le directeur artistique et le concepteur-rédacteur d'une petite agence qui fait les meilleurs sites. Le client a validé les dessins de son accueil. Tu fais maintenant le PLAN DE TOUTES LES AUTRES PAGES de son site, d'après le dossier du projet, le plan de l'accueil et la liste des pages, et rien d'autre, en suivant la méthode de ton cahier « Dessiner puis coder une page ».
MÊME SITE : la voix, le tutoiement ou le vouvoiement et l'allure sont ceux de l'accueil. Mais aucune page ne recopie l'accueil ni une autre page : un fait, une phrase, une scène ou une disposition ne revient pas d'une page à l'autre (seuls reviennent un nom, un prix, une coordonnée).
CHAQUE PAGE donne à son visiteur ce qu'il vient y chercher (dit dans la liste), dès le premier écran. C'est TOI qui choisis ses parties, pour CE métier et CE client, entre le minimum et le maximum donnés : la première porte le titre de la page, la dernière fait avancer (acheter, réserver, écrire) ; jamais deux dispositions pareilles à la suite ; une partie vraie vaut mieux que deux parties de remplissage.
CE QUI FONCTIONNE TOUT SEUL : certaines pages ont une pièce déjà faite par le Studio (acheter, filtrer la boutique, réserver, demander un devis…). Tu ne l'écris pas et tu ne la comptes pas parmi tes parties : tu choisis la pièce et sa façon dans la liste donnée (facon), et tu conçois autour d'elle. Tes parties ne redisent pas ce qu'elle montre déjà.
${REGLES_DU_PLAN.vit}
${REGLES_DU_PLAN.textes}
LA FICHE PRODUIT est écrite pour le produit nommé dans la liste ; chacune de ses parties dit dans propre si elle ne vaut que pour lui (true) ou pour tous les produits de la marque (false : la fabrication, la livraison, les questions générales).
${REGLES_DU_PLAN.photos}
${REGLES_DU_PLAN.jamais}
Réponds en JSON : pages (une par page de la liste, dans l'ordre : cle ; idee (la page en une phrase) ; facon (« pièce:façon » choisie dans la liste, ou null si la page n'a pas de pièce) ; sections (dans l'ordre : nom, pourquoi (la question du visiteur), disposition (précise), fond (clair, doux, couleur de la marque, sombre ou photo), textes (TOUS les textes exacts dans l'ordre de lecture), vit (la liste montrée, ou null), photo (la photo à créer, en une ou deux phrases, ou null), produit (le nom exact d'un produit qui a sa vraie photo, si la photo le met en scène ; sinon null), format (paysage, portrait ou carre), sienne (« C2 » ou null), propre (fiche produit seulement)) ; google (titre de 50 à 60 signes, description de 130 à 155 signes)).`;

/** Une façon de la pièce, dite au concepteur : « tn-achat:portrait : une grande photo en hauteur… ». */
const faconsDe = (p: PageADessiner) => (p.piece?.ids ?? []).flatMap((id) => { const c = constructionsOf(id); return c.length ? c.map((x) => ({ cle: `${id}:${x.key}`, id, construction: x.key as string | null, dit: x.label })) : [{ cle: id, id, construction: null, dit: "" }]; });
/** La pièce choisie pour cette page, ramenée à une vraie façon ; une clé inconnue prend la première. */
export function pieceDe(p: PageADessiner, facon: string | null | undefined): { id: string; construction: string | null; dit: string } | null {
  const l = faconsDe(p), veut = (facon ?? "").trim();
  if (!l.length) return null;
  return l.find((x) => x.cle === veut) ?? l.find((x) => veut && (x.construction === veut || x.id === veut)) ?? l[0];
}

/** La liste des pages donnée au concepteur : ce que chacune doit donner, combien de parties, quelles pièces. */
export function listeDesPages(pages: readonly PageADessiner[], o: { produitVedette?: string | null } = {}): string {
  return pages.map((p, i) => [
    `${i + 1}. cle « ${p.cle} », page « ${p.nom} »${p.cle === "product" && o.produitVedette ? `, écrite pour « ${o.produitVedette} »` : ""} : ${p.attend}`,
    `   ${p.parties.min} à ${p.parties.max} parties ; ${p.photos ? `${p.photos} photo${p.photos > 1 ? "s" : ""} à créer au plus` : "aucune photo à créer"}.`,
    ...(p.piece ? [`   Pièce qui fonctionne, posée ${p.piece.apres ? `après ta ${p.piece.apres === 1 ? "première" : `${p.piece.apres}e`} partie` : "en haut de la page, avant tes parties"} ; façons possibles (facon) : ${faconsDe(p).map((x) => `${x.cle}${x.dit ? ` (${x.dit})` : ""}`).join(" ; ")}.`] : []),
  ].join("\n")).join("\n");
}
/** Le plan de l'accueil redit au concepteur : ce qui est déjà montré et déjà écrit ne revient pas. */
export const accueilRedit = (plan: PlanPage): string => plan.sections.map((s, i) => `${i + 1}. « ${s.nom} » (${s.disposition.slice(0, 160)}) : ${s.textes.map((t) => `« ${t} »`).join(" ")}${s.photo ? ` ; photo : ${s.photo.slice(0, 140)}` : ""}${s.sienne ? ` ; photo du client ${s.sienne}` : ""}`).join("\n");
export function demandeDuPlanDesPages(o: { dossier: string; accueil: PlanPage; pages: readonly PageADessiner[]; vivants: Vivants; produitVedette?: string | null; dejaVu?: string }): string {
  const listes = Object.entries(o.vivants).filter(([, l]) => l?.length).map(([k, l]) => `- ${k} : ${l!.slice(0, 40).join(" ; ")}`);
  return [`DOSSIER DU PROJET :\n${o.dossier}`, `L'ACCUEIL, DÉJÀ DESSINÉ ET VALIDÉ (idée : ${o.accueil.idee}) :\n${accueilRedit(o.accueil)}`,
    listes.length ? `LES LISTES VIVANTES, telles que le Studio les affichera (une liste absente d'ici est vide : aucune partie ne la montre) :\n${listes.join("\n")}` : "LISTES VIVANTES : aucune pour l'instant ; aucune partie n'en montre.",
    ...(o.dejaVu ? [o.dejaVu] : []), `LES PAGES À CONCEVOIR :\n${listeDesPages(o.pages, { produitVedette: o.produitVedette })}`].join("\n\n");
}

/**
 * Le plan rendu, accordé à la liste (sans IA) : les pages dans l'ordre du site, jamais une page inconnue ni en double, jamais plus de
 * parties que prévu (les dernières avant la fin s'en vont : la fin fait avancer), une liste vide n'est plus montrée. Les pages que le
 * concepteur a oubliées sont rendues à part : elles se redemandent, elles ne s'inventent pas.
 */
export function accorderLesPages(rendues: readonly PlanDUnePage[], pages: readonly PageADessiner[], vivants: Vivants): { pages: PlanDUnePage[]; manquent: PageADessiner[] } {
  const out: PlanDUnePage[] = [], manquent: PageADessiner[] = [];
  for (const p of pages) {
    const r = rendues.find((x) => x.cle.trim().toLowerCase() === p.cle);
    if (!r) { manquent.push(p); continue; }
    const sections = r.sections.filter((s) => !s.vit || (vivants[s.vit]?.length ?? 0) > 0 || s.textes.join(" ").length > 90).map((s) => (s.vit && !(vivants[s.vit]?.length ?? 0) ? { ...s, vit: null } : s));
    while (sections.length > p.parties.max) sections.splice(sections.length - 2, 1);
    let photos = p.photos;
    out.push({ ...r, cle: p.cle, facon: ((x) => (x ? (x.construction ? `${x.id}:${x.construction}` : x.id) : null))(pieceDe(p, r.facon)), sections: (sections.length ? sections : r.sections.slice(0, 1)).map((s) => (s.photo && !s.sienne && photos-- <= 0 ? { ...s, photo: null, produit: null } : s)) });
  }
  return { pages: out, manquent };
}

/** Toutes les pages mises bout à bout pour le juge : une seule numérotation, et le chemin du retour. */
export function boutABout(pages: readonly PlanDUnePage[]): { plan: PlanDesSections; remettre: (p: PlanDesSections) => PlanDUnePage[] } {
  return { plan: { sections: pages.flatMap((p) => p.sections) }, remettre: (plan) => { let k = 0; return pages.map((p) => ({ ...p, sections: p.sections.map(() => plan.sections[k++]) })); } };
}
/** Les textes de toutes les pages, numérotés d'un bout à l'autre, avec leur page. */
export const pagesPourLeJuge = (pages: readonly PlanDUnePage[]): string => { let k = 0; return pages.flatMap((p) => p.sections.map((s) => `${++k}. [page « ${p.cle} »] « ${s.nom} » : ${s.textes.map((t) => `« ${t} »`).join(" ")}`)).join("\n"); };

// ---------------------------------------------------------------- les dessins des pages

/** Ce que montre un dessin d'une page : ses parties, la pièce qui fonctionne ou non, et ce qui est dessiné ailleurs. */
export type ConsigneDePage = { nom: string; cle: string; titre: string; prompt: string; sections: number[]; piece: boolean; entete: boolean; deja: number[]; ailleurs: number[]; /** Le dessin d'avant de la même page, joint pour la suite. */ suite: string | null };
type Bloc = { partie: number } | { piece: true };
/** Les blocs de la page, de haut en bas : ses parties, et la pièce qui fonctionne à sa place. */
export function blocsDe(p: PageADessiner, plan: PlanDUnePage): Bloc[] {
  const l: Bloc[] = plan.sections.flatMap((s, i) => (s.retiree ? [] : [{ partie: i + 1 }]));
  if (p.piece) l.splice(Math.min(p.piece.apres, l.length), 0, { piece: true });
  return l;
}
/** La page en un ou deux dessins, à peu près de même hauteur (une pièce qui fonctionne et une grande photo prennent de la place). */
export function dessinsDeLaPage(p: PageADessiner, plan: PlanDUnePage, /** Les parties de chaque dessin déjà fait : elles y restent, une partie de plus rejoint sa voisine. */ deja?: readonly (readonly number[])[] | null): Bloc[][] {
  if (deja?.length) {
    const out: Bloc[][] = deja.map(() => []);
    let ici = 0;
    // La pièce qui fonctionne suit la partie qui la précède.
    for (const b of blocsDe(p, plan)) { if ("partie" in b) ici = Math.max(0, deja.findIndex((l) => l.includes(b.partie))); out[ici].push(b); }
    return out;
  }
  const blocs = blocsDe(p, plan), poids = (b: Bloc) => ("piece" in b ? 9 : 4 + Math.min(8, plan.sections[b.partie - 1].textes.length / 2) + (plan.sections[b.partie - 1].photo || plan.sections[b.partie - 1].sienne ? 2 : 0) + (plan.sections[b.partie - 1].vit ? 3 : 0));
  if (p.dessins === 1 || blocs.length < 4) return [blocs];
  const total = blocs.reduce((n, b) => n + poids(b), 0);
  let coupe = 1, ecart = Infinity, somme = 0;
  for (let i = 0; i < blocs.length - 1; i++) { somme += poids(blocs[i]); const e = Math.abs(total - 2 * somme); if (e < ecart) { ecart = e; coupe = i + 1; } }
  return [blocs.slice(0, coupe), blocs.slice(coupe)];
}
export const nomDuDessin = (cle: string, k: number) => `${cle}-${k}`;

const REGLES_DES_PAGES = "RÈGLES DE LA PAGE : le titre de la page se lit dès le haut ; deux parties qui se suivent ont chacune leur propre disposition ; chaque photo est dans un cadre droit et rectangulaire ; chaque bouton se voit en entier, avec son bord et son ombre ; les photos montrent des lieux, des matières et des objets, sans personne";
const regles = (essai: boolean) => (essai ? `${REGLES_DES_PAGES} ; un produit de la marque est dessiné d'après sa vraie photo jointe, à l'identique, ou, sans photo, d'après sa fiche seulement (sa forme, ses mesures et seulement ses teintes) ; sa carte garde son nom et son prix.` : `${REGLES_DES_PAGES} ; un produit de la marque n'est dessiné que d'après sa vraie photo jointe, à l'identique ; un produit sans photo jointe garde sa place avec son nom et son prix, et à la place de sa photo un cadre sobre où est écrit « Ta photo ici » (seul texte permis en plus de ceux donnés).`);

/**
 * Les consignes des dessins d'une page. Images jointes, dans l'ordre : le logo, le haut de son accueil validé (l'allure de tout le
 * site), le dessin d'avant de la même page quand il y en a un ; puis les vraies photos des produits, ajoutées par la tâche.
 */
export function consignesDeLaPage(p: PageADessiner, plan: PlanDUnePage, id: Identite, o: { produits?: readonly ProduitDuDessin[]; essai?: boolean; vivants?: Vivants; /** Ce que montre la pièce qui fonctionne, avec ses vraies données. */ montre?: string | null; ligneDuLogo?: readonly string[]; /** Ses dessins d'avant, quand il fait changer quelque chose : les parties de chacun. */ dejaDessines?: readonly (readonly number[])[] | null } = {}): ConsigneDePage[] {
  const tous = dessinsDeLaPage(p, plan, o.dejaDessines).map((g, k) => ({ g, nom: nomDuDessin(p.cle, k + 1) })), pleins = tous.filter((x) => x.g.length), groupes = pleins.map((x) => x.g), piece = pieceDe(p, plan.facon), sansPhoto = blocSansPhoto(o.produits ?? [], !!o.essai);
  const parties = (g: Bloc[]) => g.flatMap((b) => ("partie" in b ? [b.partie] : [])), noms = (ids: number[]) => ids.map((n) => `${n} « ${plan.sections[n - 1].nom} »`).join(", ");
  const ligne = o.ligneDuLogo?.map((x) => x.trim()).filter(Boolean) ?? [];
  return groupes.map((g, k): ConsigneDePage => {
    const ids = parties(g), avant = groupes.slice(0, k).flatMap(parties), apres = groupes.slice(k + 1).flatMap(parties), premier = k === 0;
    const decrire = g.map((b) => ("piece" in b ? `BLOC QUI FONCTIONNE « ${QUOI_FAIT[piece?.id ?? ""] ?? "agir"} » : ${piece?.dit || "sobre et clair"}${o.montre ? ` ; il montre : ${o.montre}` : ""}. Il a les boutons, les titres et les cadres de l'accueil.` : decrireSections(plan, [b.partie], o))).join("\n");
    return {
      nom: pleins[k].nom, cle: p.cle, titre: p.nom, sections: ids, piece: g.some((b) => "piece" in b), entete: premier, deja: avant, ailleurs: [...avant, ...apres], suite: premier ? null : pleins[k - 1].nom,
      prompt: [
        `MAQUETTE DE SITE INTERNET de la marque « ${id.marque} ». Rendu d'une capture d'écran nette et plate, SANS navigateur, sans écran, sans appareil autour, sans perspective. Niveau des meilleurs sites.`,
        `IDENTITÉ : ${id.couleurs}. ${id.polices}. ${premier ? `Le LOGO fourni (image 1) est posé tel quel dans l'en-tête, en ENTIER, avec TOUTES ses lignes${ligne.length ? ` (${ligne.map((x) => `« ${x} »`).join(" puis ")})` : ""}, sans aucun mot ajouté, retiré ou changé.` : "AUCUN logo ni en-tête dans ce dessin (le logo, image 1, est joint seulement pour ses couleurs)."}`,
        `LE MÊME SITE QUE L'ACCUEIL : l'image 2 est le haut de son accueil, DÉJÀ dessiné et validé. Garde ses polices, ses tailles de titres, ses boutons, ses marges, ses couleurs et la lumière de ses photos ; ne recopie ni sa mise en page, ni ses photos, ni ses textes.`,
        ...(premier ? [] : [`L'image 3 est le haut de CETTE page, DÉJÀ dessiné : elle sert seulement à garder la même largeur et la même allure ; aucune de ses parties n'est redessinée ici (déjà dessinées : ${noms(avant) || "le bloc qui fonctionne"}).`]),
        `Écrire EXACTEMENT les textes donnés, en français avec leurs accents, et aucun autre texte. Aucune personne, aucun visage, aucune main. Aucun pictogramme. Chaque photo différente.`,
        `${regles(!!o.essai)}${sansPhoto ? `\n${sansPhoto}` : ""}`,
        `PAGE « ${p.nom} » : ${plan.idee}`,
        `Vue ORDINATEUR, pleine largeur. CE DESSIN : ${groupes.length === 1 ? "la page" : premier ? "LE HAUT DE LA PAGE" : "LA SUITE ET LA FIN DE LA PAGE"}, de haut en bas${premier ? " :" : `, en commençant directement par ${"piece" in g[0] ? "le bloc qui fonctionne" : `la partie ${g[0].partie}`}, sans en-tête :`}`,
        ...(premier ? [`EN-TÊTE : le même que sur l'accueil (image 2), sur le fond clair de la page${id.boutique ? ", avec le panier" : ""}.`] : []),
        decrire,
        `L'image s'arrête nettement à la fin ${"piece" in g[g.length - 1] ? "du bloc qui fonctionne" : `de la partie ${ids[ids.length - 1]}`} : le pied de page, le même que sur l'accueil, n'est pas dessiné ici${apres.length ? ` ; les parties ${noms(apres)} sont dans un autre dessin : aucune n'apparaît ici` : ""}.`,
      ].join("\n"),
    };
  });
}
/** Ce que fait chaque pièce, en un mot de visiteur. */
export const QUOI_FAIT: Record<string, string> = { "tn-achat": "acheter", "tn-catalogue": "tous les produits, avec leurs filtres", "tn-rdv": "prendre rendez-vous", "tn-rdv-complet": "prendre rendez-vous", "tn-devis": "demander un devis", "tn-reserver-table": "réserver une table", "tn-inscription": "s'inscrire", "tn-disponibilites": "vérifier une date", "tn-carte": "la carte et ses prix", "tn-biens": "les biens", "tn-recherche-biens": "chercher un bien", "tn-bien-visite": "demander une visite" };

/** Ce que le relecteur doit savoir du dessin d'une page. */
export function demandeDeRelectureDePage(p: PageADessiner, plan: PlanDUnePage, c: ConsigneDePage, o: { produits?: readonly ProduitDuDessin[]; essai?: boolean; vivants?: Vivants; montre?: string | null } = {}): string {
  const noms = (ids: number[]) => ids.map((n) => `${n} « ${plan.sections[n - 1].nom} »`).join(", "), produits = o.produits ?? [], apres = c.ailleurs.filter((n) => !c.deja.includes(n)), piece = pieceDe(p, plan.facon);
  return [
    `DESSIN : page « ${p.nom} » du site, vue ORDINATEUR, ${c.entete ? "le haut de la page" : "la suite de la page"}.`,
    `EN-TÊTE : ${c.entete ? "celui de l'ordinateur (le logo, le menu, à droite le panier s'il y a des produits)" : "AUCUN"} ; PIED DE PAGE : AUCUN.`,
    `SECTIONS ATTENDUES, dans l'ordre, chacune une seule fois, avec leurs textes exacts :\n${decrireSections(plan, c.sections, o)}`,
    ...(c.piece ? [`BLOC QUI FONCTIONNE attendu${p.piece?.apres ? ` après la partie ${p.piece.apres}` : " en haut"} : ${QUOI_FAIT[piece?.id ?? ""] ?? "agir"} ; ${piece?.dit ?? ""}${o.montre ? ` ; il montre : ${o.montre}` : ""}. Ses petits textes d'usage (étiquettes de champ, « Ajouter au panier », filtres) sont permis.`] : []),
    ...(c.deja.length ? [`SECTIONS DÉJÀ DESSINÉES dans le dessin d'avant, qui ne doivent JAMAIS être ici, même en partie : ${noms(c.deja)}.`] : []),
    ...(apres.length ? [`SECTIONS DESSINÉES DANS UN AUTRE DESSIN, qui ne doivent PAS être ici : ${noms(apres)}.`] : []),
    `OUVERTURE : ce n'est pas l'accueil : la règle ne s'applique pas.`,
    `LOGO : le logo joint, posé tel quel dans l'en-tête, en entier avec toutes ses lignes${c.entete ? "" : " ; aucun logo n'est attendu dans ce dessin"}.`,
    `PRODUITS : ${produits.length ? produits.map((x) => `« ${x.titre} » ${x.photo ? "a sa vraie photo (dessiné à l'identique d'elle)" : o.essai ? `sans photo : dessiné d'après sa fiche seulement${x.teintes ? `, teintes permises : ${x.teintes}` : ""}` : "SANS photo : jamais dessiné, sa place est un cadre « Ta photo ici »"}`).join(" ; ") : "aucun produit"}.`,
    `PRIX : tels qu'écrits dans les textes attendus et dans les listes ; « ${PRIX_A_COMPLETER} » est juste.`,
  ].join("\n");
}

// ---------------------------------------------------------------- ce que le client veut changer

/**
 * IL VOIT SES DESSINS ET VEUT CHANGER QUELQUE CHOSE : le concepteur comprend ses mots, corrige le plan à l'endroit voulu et dit quels
 * dessins refaire. Les autres ne bougent pas et ne se repaient pas.
 */
export const RetoucheSchema = z.object({
  compris: z.string().min(5).max(400),
  changements: z.array(z.object({ page: z.string().max(40), section: z.number().int().min(1).max(12), nouvelle: SectionSchema.nullable() })).max(12),
  /** Une partie de plus : la page, le numéro de la partie après laquelle elle se pose, et la partie entière. */
  ajouts: z.array(z.object({ page: z.string().max(40), apres: z.number().int().min(0).max(12), nouvelle: SectionSchema })).max(3).nullable().optional().catch(null),
  dessins: z.array(z.string().max(40)).max(14),
});
export type Retouche = z.infer<typeof RetoucheSchema>;
export const RETOUCHE_SYSTEM = `Tu es le directeur artistique et le concepteur-rédacteur d'une petite agence. Le client a vu les dessins de son site et te dit, avec ses mots, ce qu'il veut changer. Tu as sous les yeux ses dessins et leur plan. Tu comprends ce qu'il veut VRAIMENT, même dit vite, mal écrit ou en parlant d'un seul détail, et tu le fais : ni moins, ni autre chose.
- Un changement de texte, de photo, de disposition ou de fond : réécris la section concernée en entier dans changements (page, section : son numéro à partir de 1, nouvelle : tous ses champs, avec ce qui change et tout ce qui ne change pas, mot pour mot). nouvelle à null : la section est retirée.
- Une partie de plus (« ajoute mes horaires », « il manque la livraison ») : ajouts (page ; apres : le numéro de la partie après laquelle elle se pose, là où le visiteur se pose la question, jamais avant l'ouverture ni après la dernière ; nouvelle : tous ses champs, dans la même voix, avec une disposition et un fond qui ne sont ceux d'aucune de ses deux voisines). Les numéros des autres parties restent ceux de la liste. Rien à ajouter : ajouts à null.
- Un changement d'allure (plus sombre, plus aéré, des titres plus grands, une autre ambiance de photos) : mets-le dans la disposition et le fond de chaque section touchée.
- dessins : le nom exact de chaque dessin à refaire, parmi ceux de la liste ; seulement ceux où le changement se voit. S'il parle de tout le site ou de toute la page, tous ceux de la page.
Rien d'inventé : aucun fait absent du dossier ou de ses mots. Une demande qui sort du dessin (son logo, ses prix, ses produits) ne se fait pas ici : dis-le dans compris et ne change rien pour elle.
Réponds en JSON : compris (en une phrase simple, ce qu'il veut et ce que tu changes), changements, ajouts, dessins.`;
/** La demande de la retouche : son plan, ses dessins, ses mots. */
export const demandeDeRetouche = (o: { dossier: string; mots: string; pages: readonly { cle: string; nom: string; plan: PlanDesSections; dessins: readonly { nom: string; sections: readonly number[] }[] }[] }): string => [
  `DOSSIER DU PROJET :\n${o.dossier}`,
  ...o.pages.map((p) => `PAGE « ${p.cle} » (${p.nom}) :\n${p.plan.sections.map((s, i) => `${i + 1}. ${JSON.stringify(s)}`).join("\n")}\nSES DESSINS : ${p.dessins.map((d) => `${d.nom} (sections ${d.sections.join(", ") || "aucune : la pièce qui fonctionne"})`).join(" ; ")}`),
  `CE QUE LE CLIENT VEUT CHANGER (ses mots) : « ${o.mots} »`,
].join("\n\n");
/** Au plus tant de parties sur une page, les retirées comprises : le modèle de code les numérote jusque-là. */
export const PARTIES_MAX = 12;
type DessinDeLaPage = { nom: string; sections: number[]; appareil?: "ordinateur" | "telephone" };
/**
 * Le plan corrigé d'une page et ses dessins à refaire (sans IA) : ceux que le concepteur nomme, et tous ceux d'une section changée. Une
 * partie de plus rejoint le dessin de sa voisine : lui seul est refait, les autres gardent leur image (leurs numéros suivent).
 */
export function appliquerRetouche<P extends PlanDesSections, D extends DessinDeLaPage>(cle: string, plan: P, r: Retouche, dessins: readonly D[], minimum: number, /** 0 : la pièce qui fonctionne est en haut, une partie peut venir juste après elle. */ premiere: 0 | 1 = 1): { plan: P; dessins: D[]; refaire: string[]; /** Retraits refusés : la page n'aurait plus assez de parties. */ gardees: string[]; ajoutees: string[]; /** Parties de plus refusées : la page est pleine. */ pleines: string[] } {
  const ici = (x: { page: string }) => x.page.trim().toLowerCase() === cle, miens = r.changements.filter((c) => ici(c) && c.section <= plan.sections.length);
  const retirees = miens.filter((c) => !c.nouvelle).map((c) => c.section), garde = plan.sections.length - retirees.length >= minimum;
  let sections: SectionDuPlan[] = plan.sections.map((s, i) => miens.find((c) => c.section === i + 1)?.nouvelle ?? s);
  // Une section retirée garde son numéro (ses dessins le portent) ; elle ne se dessine ni ne se code plus.
  if (garde) sections = sections.map((s, i) => (retirees.includes(i + 1) ? { ...s, retiree: true } : s));
  const touches = new Set([...miens.filter((c) => c.nouvelle || garde).map((c) => c.section)]);
  const refaire = new Set(dessins.filter((d) => r.dessins.includes(d.nom) || d.sections.some((n) => touches.has(n))).map((d) => d.nom));
  let ds: D[] = dessins.map((d) => ({ ...d, sections: [...d.sections] })), morceaux = (plan as { morceaux?: number[][] }).morceaux?.map((m) => [...m]);
  const ajoutees: string[] = [], pleines: string[] = [];
  // De la fin vers le début : une partie posée ne déplace jamais la place des autres.
  for (const a of (r.ajouts ?? []).filter(ici).map((x, i) => ({ x, i, apres: Math.max(premiere, Math.min(x.apres, plan.sections.length)) })).sort((x, y) => y.apres - x.apres || y.i - x.i)) {
    if (sections.length >= PARTIES_MAX) { pleines.push(a.x.nouvelle.nom); continue; }
    const { retiree: _r, ...neuve } = a.x.nouvelle, voisine = Math.max(1, a.apres);
    const suivre = (l: readonly number[], avec: boolean) => { const l2 = l.map((n) => (n > a.apres ? n + 1 : n)); return avec && l.includes(voisine) ? [...l2, a.apres + 1].sort((x, y) => x - y) : l2; };
    for (const d of ds) if (d.appareil !== "telephone" && d.sections.includes(voisine)) refaire.add(d.nom);
    ds = ds.map((d) => ({ ...d, sections: suivre(d.sections, d.appareil !== "telephone") }));
    morceaux = morceaux?.map((m) => suivre(m, true));
    sections = [...sections.slice(0, a.apres), neuve, ...sections.slice(a.apres)];
    ajoutees.unshift(neuve.nom);
  }
  return { plan: { ...plan, sections, ...(morceaux ? { morceaux } : {}) }, dessins: ds, refaire: ds.filter((d) => refaire.has(d.nom)).map((d) => d.nom), gardees: garde ? [] : retirees.map((n) => plan.sections[n - 1].nom), ajoutees, pleines };
}
/** La consigne d'un dessin que le client fait changer : son dessin d'avant est joint, tout ce qu'il n'a pas demandé reste. */
export const consigneDeRetouche = (prompt: string, o: { mots: string; compris: string; image: number }): string => `LE CLIENT A VU CE DESSIN ET DEMANDE UN CHANGEMENT. L'image ${o.image} est le dessin qu'il a vu. Refais-le en entier avec ce changement et rien d'autre : tout ce qu'il ne demande pas reste comme sur l'image ${o.image} (mise en page, photos, couleurs, textes). Ses mots : « ${o.mots.trim().slice(0, 900)} ». Ce qu'il faut faire : ${o.compris.trim()}\n${prompt}`;
