/**
 * UN ATELIER D'ESSAI POUR LE SITE DESSINÉ (aucune IA, aucun envoi) : deux marques inventées pour les essais, une boutique de vaisselle et
 * une élagueuse, et des spécialistes imités sur place. Le « modèle de code » lit la vraie demande du Studio (ses parties, ses textes, ses
 * photos, ses listes) et rend du HTML comme le ferait le vrai : ce qui est essayé, c'est tout le reste.
 */
import type { AppelMesure } from "@/lib/ai/llm";
import type { PlanPage, SectionDuPlan } from "@/lib/syna-agent/dessin/methode";

export const S = (nom: string, disposition: string, fond: string, textes: string[], o: Partial<SectionDuPlan> = {}): SectionDuPlan => ({ nom, pourquoi: "Ce que le visiteur se demande ici.", disposition, fond, textes, photo: null, ...o });

/** L'accueil de la boutique inventée : neuf sections, chacune sa disposition. */
export const PLAN_BOUTIQUE: PlanPage = {
  idee: "Une table qu'on met pour de vrai, même un mardi.",
  sections: [
    S("L'ouverture", "ouverture en grande photo pleine, le titre en bas à gauche", "photo", ["La table du dimanche, tous les jours.", "Des assiettes en grès, tournées pour servir et pas pour dormir dans un buffet.", "Voir la vaisselle"], { photo: "Une longue table de bois dressée le soir, assiettes en grès, lumière rasante.", format: "paysage" }),
    S("Les pièces du moment", "quatre cartes de produits côte à côte sous un titre", "clair", ["Les pièces du moment", "Prises en main tous les jours, elles se patinent avec toi."], { vit: "produits" }),
    S("L'atelier", "photo haute à gauche, texte à droite", "doux", ["La terre, l'eau, vingt minutes.", "Le grès est battu, centré, monté, puis il sèche avant sa première cuisson.", "Entrer dans l'atelier"], { photo: "De la terre humide sur un tour, éclaboussures, lumière du matin.", format: "portrait" }),
    S("Une seule matière", "grand texte centré, sans photo", "couleur de la marque", ["Une seule matière, le grès.", "Il garde la soupe chaude, il supporte le four, il se cogne sans bruit."]),
    S("Le geste du soir", "photo large, une phrase courte dessous", "clair", ["Poser, servir, rester à table."], { photo: "Une assiette creuse fumante posée près d'une fenêtre, la nuit dehors.", format: "paysage" }),
    S("Pour offrir", "texte à gauche, photo carrée à droite", "clair", ["Un bol, et c'est déjà un cadeau.", "Il part emballé dans du papier, avec un mot si tu en écris un.", "Choisir un bol"], { photo: "Un bol en papier de soie sur une étagère claire.", format: "carre" }),
    S("Avant de commander", "questions en volets, une colonne étroite", "doux", ["Avant de commander", "Ça passe au lave-vaisselle ?", "Oui, toutes les pièces.", "Et si une pièce arrive cassée ?", "Une photo suffit : elle est remplacée."]),
    S("La main derrière", "photo sombre et texte clair côte à côte", "sombre", ["Une potière, un four, une pièce à la fois.", "Tout sort du même atelier.", "Lire son histoire"], { photo: "Un four entrouvert, des pièces encore tièdes, l'atelier dans l'ombre.", format: "paysage" }),
    S("Mettre la table", "photo pleine assombrie, texte centré", "photo", ["Ce soir, on met la table ?", "Choisir mes assiettes"], { photo: "Des bols empilés près d'une fenêtre, le jour baisse.", format: "paysage" }),
  ],
  morceaux: [[1, 2, 3], [4, 5, 6], [7, 8, 9]], entete: "logo-centre", pied: "grand-nom", allure: { titres: "fins", bouton: "droit", cadre: "droit" }, google: { titre: "Vaisselle en grès tournée à la main, pour tous les jours", description: "Assiettes, bols et carafes en grès, tournés un par un, faits pour servir tous les jours." },
};
/** L'accueil de l'élagueuse inventée. */
export const PLAN_SERVICES: PlanPage = {
  idee: "Un arbre qu'on soigne avant de le couper.",
  sections: [
    S("L'ouverture", "ouverture en grande photo pleine, le titre en bas à gauche", "photo", ["Votre arbre a encore de belles années.", "Taille douce, soin et abattage quand il n'y a pas d'autre choix.", "Demander un devis"], { photo: "Un grand chêne vu d'en bas, une corde de travail dans les branches, lumière du matin.", format: "paysage" }),
    S("Les prestations", "liste des prestations en lignes, prix à droite", "clair", ["Ce que je fais", "Chaque arbre demande une taille à lui."], { vit: "prestations" }),
    S("Regarder d'abord", "photo haute à gauche, texte à droite", "doux", ["Je regarde d'abord.", "Le tronc, le houppier, ce qui l'entoure. La taille vient après."], { photo: "Une écorce de près, de la mousse, une scie posée au pied de l'arbre.", format: "portrait" }),
    S("Une taille douce", "grand texte centré, sans photo", "couleur de la marque", ["Une taille douce se voit à peine.", "L'arbre garde sa forme, le jardin retrouve la lumière."]),
    S("Le chantier", "photo large, une phrase courte dessous", "clair", ["Le soir, il ne reste que l'arbre."], { photo: "Une pelouse nette sous un grand arbre, des branches rangées en fagots.", format: "paysage" }),
    S("Où je travaille", "grand titre et villes en ligne", "clair", ["Autour de chez vous"], { vit: "villes" }),
    S("Avant le devis", "questions en volets, une colonne étroite", "doux", ["Avant le devis", "Le bois reste-t-il chez moi ?", "Il est débité, rangé, ou emporté : vous choisissez."]),
    S("Me demander de passer", "photo pleine assombrie, texte centré", "photo", ["Un arbre vous inquiète ?", "Me demander de passer"], { photo: "Un grand arbre seul dans un pré, ciel bas.", format: "paysage" }),
  ],
  morceaux: [[1, 2, 3], [4, 5], [6, 7, 8]], entete: "services", pied: "services", allure: { titres: "gras", bouton: "droit", cadre: "droit" }, google: { titre: "Élagueuse : taille douce et soin des arbres", description: "Taille douce, soin et abattage d'arbres, avec un devis après une visite sur place." },
};

export const PAR_PAGE_ESSAI: Record<string, SectionDuPlan[]> = {
  shop: [S("Toute la vaisselle", "grand titre à gauche, une phrase à droite", "doux", ["Toute la vaisselle", "Des pièces qui vont ensemble sans se ressembler."]), S("Bien choisir", "trois lignes de texte entre deux filets", "clair", ["Une assiette plate pour le quotidien.", "Une creuse pour l'hiver.", "Un bol pour tout le reste."]), S("Une question ?", "bandeau de texte centré avec un bouton", "couleur de la marque", ["Tu hésites entre deux pièces ?", "Nous écrire"])],
  product: [
    S("En main", "photo haute à gauche, texte à droite", "clair", ["Elle tient toute seule dans la main.", "Le bord est épais, il garde la trace des doigts."], { photo: "L'assiette plate posée sur une table de bois, une fourchette à côté.", produit: "Assiette plate", format: "portrait", propre: true }),
    S("Sa taille", "trois chiffres en grand sur une ligne", "doux", ["Sa taille", "26 cm de large", "Une part pour un vrai repas"], { propre: true }),
    S("Au quotidien", "grand texte centré, sans photo", "couleur de la marque", ["Four, micro-ondes, lave-vaisselle.", "Elle est faite pour servir."], { propre: true }),
    S("Comment elle est faite", "texte à gauche, photo carrée à droite", "clair", ["Tournée, séchée, cuite deux fois.", "Chaque pièce passe entre les mêmes mains."], { photo: "Des pièces crues alignées sur une planche de séchage.", format: "carre", propre: false }),
    S("Avant de commander", "questions en volets, une colonne étroite", "doux", ["Avant de commander", "Quand vais-je la recevoir ?", "Dès qu'elle est emballée, elle part."], { propre: false }),
    S("Avec elle", "cartes de produits côte à côte", "clair", ["Avec elle, sur la table"], { vit: "produits", propre: false }),
  ],
  about: [S("Qui tourne", "photo haute à gauche, texte à droite", "clair", ["Une potière, et c'est tout.", "Elle a commencé par des bols, pour elle."], { photo: "Un tablier accroché près d'une porte d'atelier, de la terre sèche dessus.", format: "portrait" }), S("Le temps", "grand texte centré, sans photo", "sombre", ["Une pièce demande des jours.", "On ne les compte pas."]), S("Le four", "photo large, une phrase courte dessous", "clair", ["Deux cuissons, puis on ouvre."], { photo: "La porte d'un four ouverte, des assiettes empilées dedans.", format: "paysage" }), S("La suite", "bandeau de texte centré avec un bouton", "couleur de la marque", ["Le mieux, c'est encore de la prendre en main.", "Voir la vaisselle"])],
  contact: [S("Écrire", "titre et coordonnées à gauche, formulaire à droite", "clair", ["Une question, une commande à part ?", "La réponse vient de l'atelier.", "Ton nom", "Ton e-mail", "Ton message", "Envoyer"]), S("Venir", "photo large, une phrase courte dessous", "doux", ["L'atelier se visite sur rendez-vous."], { photo: "La façade d'un atelier, une porte bleue, des pots dehors.", format: "paysage" })],
  aide: [S("Les questions", "questions en volets, une colonne étroite", "clair", ["Les questions qu'on nous pose", "Ça passe au four ?", "Oui, sans choc de température.", "Les couleurs changent-elles ?", "Elles vivent un peu, comme toute terre cuite."]), S("Pas trouvé ?", "bandeau de texte centré avec un bouton", "doux", ["Ta réponse n'est pas là ?", "Nous écrire"])],
  prestations: [S("Ce que je fais", "grand titre à gauche, une phrase à droite", "doux", ["Ce que je fais", "Et ce que je ne fais pas sans raison."]), S("Toutes les prestations", "liste des prestations en lignes, prix à droite", "clair", ["Les tailles et les soins"], { vit: "prestations" }), S("La taille douce", "photo haute à gauche, texte à droite", "clair", ["Couper peu, au bon endroit.", "L'arbre cicatrise mieux et garde sa forme."], { photo: "Une coupe nette sur une branche, sciure claire.", format: "portrait" }), S("L'abattage", "grand texte centré, sans photo", "sombre", ["On ne coupe qu'en dernier recours.", "Et on vous dit pourquoi."]), S("Après", "texte à gauche, photo carrée à droite", "clair", ["Le bois, les branches, la sciure.", "Tout est rangé avant de partir."], { photo: "Des bûches rangées contre un mur de pierre.", format: "carre" }), S("On en parle ?", "bandeau de texte centré avec un bouton", "couleur de la marque", ["Un doute sur un arbre ?", "Demander un devis"])],
  devis: [S("Demander un devis", "grand titre à gauche, une phrase à droite", "doux", ["Dites-moi quel arbre.", "Je viens le voir avant de vous donner un prix."])],
  reservation: [S("Prendre rendez-vous", "grand titre à gauche, une phrase à droite", "doux", ["Dites-moi quand.", "Je vous rappelle pour fixer l'heure."])],
};
/** Le plan des autres pages, d'après la vraie liste donnée par le Studio. */
export const planDesPages = (prompt: string, parPage: Record<string, SectionDuPlan[]> = PAR_PAGE_ESSAI) => ({ pages: [...prompt.matchAll(/cle « ([\w-]+) », page « ([^»]+) »/g)].map(([, cle, nom]) => ({ cle, idee: `La page « ${nom} », claire dès le premier écran.`, facon: /façons possibles \(facon\) : ([\w-]+:[\w-]+)/.exec(prompt.slice(prompt.indexOf(`cle « ${cle} »`)))?.[1] ?? null, sections: parPage[cle] ?? parPage.aide, google: { titre: `${nom}, tout ce qu'il faut savoir`, description: `Tout ce que vous cherchez sur la page ${nom}, dit simplement et sans détour.` } })) });

/** Ce qu'il ajoute à son site, pensé d'après la vraie demande du Studio : une page de quatre parties, ou une seule partie. */
export const planDeLAjout = (prompt: string, o: { sous?: string | null; apres?: number | null } = {}) => {
  const page = /À PENSER : UNE PAGE DE PLUS/.test(prompt), nom = /qu'il appelle « ([^»]+) »/.exec(prompt)?.[1] ?? (page ? "Les ateliers" : "La livraison");
  return page ? {
    compris: `J'ajoute une page « ${nom} » : ce qu'on y fait, et comment venir.`, nom, idee: "Venir mettre les mains dans la terre.", sous: o.sous ?? null, apres: null,
    sections: [
      S("Le samedi matin", "grand titre à gauche, une phrase à droite", "doux", ["Le samedi, l'atelier est ouvert.", "Trois heures pour tourner sa première tasse."]),
      S("Ce qu'on y fait", "photo haute à gauche, texte à droite", "clair", ["On commence par une boule de terre.", "Puis le tour, puis l'eau."], { photo: "Une boule de terre sur un tour, des bols crus derrière.", format: "portrait" }),
      S("Avant de venir", "questions en volets, une colonne étroite", "doux", ["Avant de venir", "Faut-il savoir tourner ?", "Non, tout se montre sur place."]),
      S("Venir", "bandeau de texte centré avec un bouton", "couleur de la marque", ["Une place samedi ?", "Écrire à l'atelier"]),
    ],
    google: { titre: "Atelier poterie du samedi matin, tournez votre tasse", description: "Trois heures à l'atelier, le samedi matin : une boule de terre, un tour, et votre première tasse." },
  } : {
    compris: "J'ajoute une partie sur la livraison, là où on se la demande.", nom, idee: "Savoir quand ça arrive.", sous: null, apres: o.apres ?? null,
    sections: [S("La livraison", "texte à gauche, photo carrée à droite", "clair", ["Ça part de l'atelier.", "Chaque pièce voyage calée dans du papier."], { photo: "Un carton ouvert, des bols calés dans du papier froissé.", format: "carre" })], google: null,
  };
};

// ---------------------------------------------------------------- le « modèle de code »
export const FEUILLE_ESSAI = `:root{--marge:clamp(20px,5vw,72px);--espace:clamp(60px,9vw,128px)}
.partie{padding:var(--espace) var(--marge)}
.cadre{max-width:1220px;margin:0 auto}
.titre{font-size:clamp(32px,4.6vw,64px);line-height:1.04}
.chapo{font-size:clamp(17px,1.4vw,20px);max-width:52ch}
.bouton{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:14px 30px;background:var(--tn-encre);color:var(--tn-fond);font-weight:600;justify-self:start}
.clair{background:var(--tn-fond);color:var(--tn-encre)}
.fond-doux{background:var(--tn-doux)}.fond-marque{background:var(--tn-accent);color:var(--tn-sur-accent)}.fond-sombre{background:var(--tn-encre);color:var(--tn-fond)}
.fond-marque .bouton,.fond-sombre .bouton{background:var(--tn-fond);color:var(--tn-encre)}
.mots{display:grid;gap:20px;align-content:center}
@media (max-width:600px){.bouton{width:100%}}`;
type PartieDemandee = { n: number; nom: string; disposition: string; fond: string; textes: string[]; liste: string | null; photos: string[] };
/** Les parties demandées, relues dans la vraie demande du Studio. */
export const partiesDemandees = (prompt: string): PartieDemandee[] => prompt.split("\n").flatMap((l) => { const m = /^(\d+)\. « ([^»]+) » — disposition : (.*?) — fond : (.*?) — textes, dans l'ordre : (.*?)( — montre la liste « (\w+) »[^—]*)?( — photos? : ([P\d, ]+)| — sans photo)$/.exec(l); return m ? [{ n: Number(m[1]), nom: m[2], disposition: m[3], fond: m[4], textes: [...m[5].matchAll(/« ([\s\S]*?) »(?= «|$)/g)].map((x) => x[1]), liste: m[7] ?? null, photos: m[9]?.split(", ") ?? [] }] : []; });
const estBouton = (t: string) => t.length < 34 && !/[.?]$/.test(t);
const vers = (t: string) => (/devis/i.test(t) ? "devis" : /écrire|passer/i.test(t) ? "contact" : /histoire|atelier/i.test(t) ? "about" : "shop");
export function codeDeLaPage(prompt: string, o: { h1?: boolean; oublier?: number; ajouter?: string } = {}) {
  const connues = [...(/DESTINATIONS \(data-go\) : ([^\n]*)/.exec(prompt)?.[1] ?? "").matchAll(/(?:^| ; )([\w:-]+) \(/g)].map((x) => x[1]), prise = /h1 est déjà porté/.test(prompt);
  const ou = (t: string) => [vers(t), ...(vers(t) === "shop" ? ["product"] : []), "contact"].find((x) => connues.includes(x)) ?? "contact", lien = (t: string, cls = "bouton") => `<a class="${cls}" data-go="${ou(t)}">${t}</a>`;
  return partiesDemandees(prompt).filter((p) => p.n !== o.oublier).map((p, i) => {
    const h = i === 0 && !prise ? "h1" : "h2", [titre, ...reste] = p.textes, fond = /sombre/.test(p.fond) ? " fond-sombre" : /couleur/.test(p.fond) ? " fond-marque" : /doux/.test(p.fond) ? " fond-doux" : "";
    const suite = reste.map((t) => (estBouton(t) ? lien(t) : `<p class="chapo">${t}</p>`)).join("") + (o.ajouter && i === 0 ? `<p>${o.ajouter}</p>` : ""), img = p.photos.map((x) => `<img data-photo="${x}" alt="${p.nom}">`).join("");
    if (/ouverture en grande photo|photo pleine/.test(p.disposition)) return { section: p.n, html: `<section class="pleine">${img}<div class="dessus${/centré/.test(p.disposition) ? " au-centre" : ""}"><${h} class="titre">${titre}</${h}>${suite.replace(/class="bouton"/g, `class="bouton clair"`)}</div></section>`, css: `.pleine{min-height:min(${i ? 62 : 88}svh,${i ? 620 : 860}px);display:grid;align-items:end;color:#fff;background:var(--tn-encre)}.pleine>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.62)}.dessus{position:relative;display:grid;gap:20px;justify-items:start;padding:80px var(--marge) clamp(36px,6vw,84px)}.au-centre{justify-items:center;text-align:center;align-content:center;min-height:inherit}.au-centre .bouton{justify-self:center}` };
    if (/questions en volets/.test(p.disposition)) return { section: p.n, html: `<section class="partie${fond}"><div class="cadre etroit"><${h} class="titre">${titre}</${h}>${Array.from({ length: Math.ceil(reste.length / 2) }, (_x, k) => `<details${k ? "" : " open"}><summary>${reste[2 * k]}</summary><p>${reste[2 * k + 1] ?? ""}</p></details>`).join("")}</div></section>`, css: `.etroit{max-width:820px}.titre{margin-bottom:28px}details{border-top:1px solid color-mix(in srgb,currentColor 22%,transparent)}summary{padding:20px 0;font-family:var(--f-title);font-size:20px}details p{padding:0 0 22px}` };
    if (/formulaire/.test(p.disposition)) return { section: p.n, html: `<section class="partie"><div class="cadre deux"><div class="mots"><${h} class="titre">${titre}</${h}><p class="chapo">${reste[0]}</p><p><a data-info="telephone"></a></p><p><a data-info="email"></a></p></div><form data-formulaire="contact"><label>${reste[1]}<input name="nom" required></label><label>${reste[2]}<input type="email" name="email" required></label><label>${reste[3]}<textarea name="message" required></textarea></label><button type="submit" class="bouton">${reste[4]}</button></form></div></section>`, css: `.deux{display:grid;gap:40px}form{display:grid;gap:18px}label{display:grid;gap:8px;font-weight:600}@media (min-width:860px){.deux{grid-template-columns:1fr 1fr;gap:80px}}` };
    if (p.liste) {
      const carte = p.liste === "produits" ? `<a class="carte" data-modele><span class="vue"><img data-champ="photo" alt=""></span><b data-champ="nom"></b><span data-champ="prix"></span></a>` : p.liste === "prestations" ? `<div class="ligne" data-modele><div><b data-champ="nom"></b><p data-champ="texte"></p></div><span data-champ="prix"></span></div>` : `<span class="ville" data-modele data-champ="nom"></span>`;
      return { section: p.n, html: `<section class="partie${fond}"><div class="cadre"><div class="mots tete"><${h} class="titre">${titre}</${h}>${suite}</div><div class="${p.liste === "produits" ? "grille" : "lignes"}" data-liste="${p.liste}" data-max="8">${carte}</div></div></section>`, css: `.tete{margin-bottom:36px}.grille{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:18px}.carte{display:grid;gap:6px;align-content:start}.vue{display:block;aspect-ratio:4/5;overflow:hidden;background:var(--tn-doux);margin-bottom:8px}.vue img{width:100%;height:100%;object-fit:cover}.lignes{display:grid}.ligne{display:flex;justify-content:space-between;gap:24px;padding:20px 0;border-top:1px solid color-mix(in srgb,currentColor 20%,transparent)}.ville{padding:8px 0;font-size:20px}@media (min-width:900px){.grille{grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:28px}}` };
    }
    if (p.photos.length) return { section: p.n, html: `<section class="partie${fond}"><div class="cadre ${/phrase courte dessous/.test(p.disposition) ? "large" : `deux${/photo carrée à droite|à droite, photo/.test(p.disposition) || /^texte à gauche/.test(p.disposition) ? " inverse" : ""}`}">${img}<div class="mots"><${h} class="titre">${titre}</${h}>${suite}</div></div></section>`, css: `.deux{display:grid;gap:32px;align-items:center}.deux img{width:100%;aspect-ratio:${/haute/.test(p.disposition) ? "4/5" : /carrée/.test(p.disposition) ? "1/1" : "3/2"};object-fit:cover}.large{display:grid;gap:28px}.large img{width:100%;aspect-ratio:16/9;object-fit:cover}@media (min-width:860px){.deux{grid-template-columns:1.05fr .95fr;gap:88px}.inverse img{order:2}}` };
    return { section: p.n, html: `<section class="partie${fond}"><div class="cadre mots centre"><${h} class="titre">${titre}</${h}>${suite}</div></section>`, css: `.centre{justify-items:center;text-align:center;max-width:900px}.centre .bouton{justify-self:center}` };
  });
}

/** Répond à la place de tous les spécialistes. `surprises` : ce qu'un essai veut voir arriver (un refus, un oubli, une phrase inventée). */
export function repondre(plan: PlanPage, surprises: { dessinRefuse?: string; photoRefusee?: string; oublier?: [string, number]; inventer?: [string, string]; regard?: (page: string) => { partie: number; quoi: string; corriger: string }[]; pagesOubliees?: string[]; retouche?: unknown; /** Ce que le juge des faits corrige. */ juge?: (cle: string, prompt: string) => { section: number; avant: string; apres: string; pourquoi: string }[]; /** Ce que le concepteur pense d'un ajout. */ ajout?: unknown; /** Les autres pages de CETTE marque inventée (sinon celles de la vaisselle et de l'élagueuse). */ pages?: Record<string, SectionDuPlan[]>; /** Ce que le rédacteur met dans les pièces qui fonctionnent. */ mot?: string } = {}) {
  const appels: { cle: string; prompt: string }[] = [], vus = new Set<string>(), pageDe = (p: string) => /^PAGE « ([^»]+) »/m.exec(p)?.[1] ?? "";
  const reponse = (m: AppelMesure): unknown => {
    const cle = m.promptKey ?? "", prompt = m.prompt ?? "", une = (k: string) => { if (vus.has(k)) return false; vus.add(k); return true; };
    if (m.refus) return undefined;
    appels.push({ cle, prompt });
    if (cle === "syna-dessin-plan-1") return plan;
    if (/^syna-dessin-juge/.test(cle)) return { corrections: surprises.juge?.(cle, prompt) ?? [], avis: "Tout est vrai." };
    if (cle === "syna-dessin-relecture-1") return { defauts: surprises.dessinRefuse && prompt.includes(surprises.dessinRefuse) && une("dessin") ? [{ regle: "texte", detail: "Le titre est mal écrit." }] : [], avis: "Fidèle au plan." };
    if (cle === "syna-dessin-plan-pages-1") { const l = planDesPages(prompt, surprises.pages); return surprises.pagesOubliees && une("pages") ? { pages: l.pages.filter((x) => !surprises.pagesOubliees!.includes(x.cle)) } : l; }
    if (cle === "syna-dessin-photo-relecture-1") return surprises.photoRefusee && une("photo") ? { note: 3, fidele: true, grave: true, defauts: [surprises.photoRefusee], avis: "À refaire." } : { note: 9, fidele: true, grave: false, defauts: [], avis: "Juste et belle." };
    if (cle === "syna-dessin-planche-1") return { refus: [], avis: "Une vraie série." };
    if (cle === "syna-dessin-code-accueil-1") return { feuille: FEUILLE_ESSAI, parties: codeDeLaPage(prompt, { ...(surprises.oublier?.[0] === "Accueil" ? { oublier: surprises.oublier[1] } : {}), ...(surprises.inventer?.[0] === "Accueil" ? { ajouter: surprises.inventer[1] } : {}) }), notes: "Rien de particulier." };
    if (cle === "syna-dessin-code-page-1" || cle === "syna-dessin-corriger-1") { const nom = pageDe(prompt), code = cle.endsWith("page-1"); return { parties: codeDeLaPage(prompt, { ...(code && surprises.oublier?.[0] === nom ? { oublier: surprises.oublier[1] } : {}), ...(code && surprises.inventer?.[0] === nom ? { ajouter: surprises.inventer[1] } : {}) }), notes: "Rien de particulier." }; }
    if (cle === "syna-dessin-mots-1") return { mots: [...prompt.matchAll(/^(\S+) \[[^\]]+\] CONSIGNE : (.*)$/gm)].filter(([, , t]) => !/^Nom |^Une? (?:première|deuxième|troisième)|genre du produit|format choisi/i.test(t)).map(([, id]) => ({ id, texte: surprises.mot ?? "Le grès, tous les jours." })) };
    if (cle === "syna-dessin-regard-1") return { note: 8, defauts: (surprises.regard?.(pageDe(prompt)) ?? []).map((d) => ({ ecran: "les deux", ...d })), avis: "Fidèle aux dessins." };
    if (cle === "syna-dessin-fiches-1") return { fiches: [...prompt.matchAll(/^- handle « ([^»]+) », « ([^»]+) »/gm)].map(([, handle, titre]) => ({ handle, textes: [...prompt.matchAll(/^ {2}(\d+\.\d+) : (.*)$/gm)].filter(([, , t]) => /toute seule|Four, micro/.test(t)).map(([, id]) => ({ id, texte: `${titre} : à prendre en main.` })), retirer: [2], google: { titre: `${titre} en grès, tourné à la main`, description: `${titre} en grès tourné à la main, fait pour servir tous les jours, dans l'atelier.` } })) };
    if (cle === "syna-dessin-retouche-1") return surprises.retouche;
    if (cle === "syna-dessin-ajout-1") return typeof surprises.ajout === "function" ? surprises.ajout(prompt) : surprises.ajout ?? planDeLAjout(prompt);
    throw new Error(`appel inattendu : ${cle}`);
  };
  return { appels, reponse };
}
