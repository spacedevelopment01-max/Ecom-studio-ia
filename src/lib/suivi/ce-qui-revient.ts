/**
 * CE QUE SES CLIENTS DEMANDENT (engagement 16 de la référence, partie 14 ; 23 décembre 2026) : ce qui revient dans les demandes de
 * son site, ses devis et les avis qu'il a collés, avec les messages d'origine en preuve. « Rien de supposé : un sujet cité une seule
 * fois n'est pas présenté comme une tendance. » Un sujet compte donc à partir de deux personnes différentes : quelqu'un qui écrit
 * deux fois reste une seule personne, et le devis tiré d'une demande ne la compte pas deux fois.
 *
 * Trouvés par le code, sans aucun appel à l'IA : un produit ou une prestation qu'il vend, ce qu'on lui réclame et qu'il ne vend pas,
 * un lieu, un genre de question (les délais, la livraison…) et un problème signalé. Les messages ne sont jamais recopiés dans le point du
 * mois : on y garde leurs numéros, et ils se relisent dans la boîte des demandes. Un message effacé à la demande de quelqu'un
 * l'est donc vraiment.
 */
import { all, json } from "../db";
import { chiffres as chiffresDeGestion } from "../gestion/store";
import { L } from "../i18n-server";
import { listProducts } from "../products/catalog";
import type { Project } from "../projects";
import { rdvSource } from "../rendez-vous";
import { trierDemande } from "./demandes";
import { bornesDuMois, moisDecale } from "./mois";

type Genre = "demande" | "devis" | "avis";
export type MessageLu = { id: string; genre: Genre; /** Qui, pour ne compter chacun qu'une fois. */ personne: string; qui: string; texte: string; lieux: string[]; at: number; /** Une demande de prix : « combien » n'y est pas une question qui revient. */ devis: boolean };
export type Sujet = { cle: string; /** `absent` : on le lui demande, et il ne le vend pas. */ genre: "offre" | "absent" | "lieu" | "question" | "reproche"; nom: string; personnes: number; messages: string[]; propose: string; demande: string };
export type CeQuiRevient = { /** Combien de messages ont été relus. */ lus: number; sujets: Sujet[] };
export type SujetVu = Omit<Sujet, "messages"> & { messages: { id: string; genre: Genre; qui: string; texte: string; at: number }[]; /** Ceux qui ont été effacés depuis. */ effaces: number };

const sans = <T,>(f: () => T, sinon: T): T => { try { return f(); } catch { return sinon; } };
const plat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’'`-]/g, " ").replace(/\s+/g, " ").trim();
const racine = (m: string) => m.replace(/[sx]$/, "");
const motsDe = (s: string) => (plat(s).match(/[a-z]{3,}/g) ?? []).map((m) => ({ mot: m, racine: racine(m) }));

// ------------------------------------------------------------------------------------------------ les messages du mois
const COORDONNEE = /^(email|e-?mail|phone|telephone|tel|portable|mobile|name|nom|prenom|first_?name|last_?name)$/i, LIEU = /^(ville|city|commune|lieu)$/i, ADRESSE = /^(adresse|address|code_?postal|zip)$/i;
const chercher = (f: Record<string, string>, re: RegExp) => Object.entries(f).filter(([k, v]) => re.test(k) && String(v ?? "").trim()).map(([, v]) => String(v).trim());
/** Ce qui n'est pas un lieu, même après « à » ou « en » : un mois, un jour, une fête, un réseau. */
const PAS_UN_LIEU = /^(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|noel|paques|toussaint|nouvel an|bientot|bonjour|merci|madame|monsieur|instagram|facebook|google|internet|whatsapp|tiktok|pinterest|francais|anglais|urgence|france|domicile|partir|propos)\b/;
/** Les lieux d'un texte : « 13100 Aix-en-Provence », « à Lyon », « en Belgique », « dans le Var ». Un nom sans majuscule n'est pas deviné. */
export function lieuxDe(texte: string): string[] {
  const nom = "\\p{Lu}[\\p{L}'’]+(?:[ -](?:en|sur|sous|les?|la|de|du|des|d['’]|l['’]|\\p{Lu}[\\p{L}'’]+))*", out: string[] = [];
  for (const m of texte.matchAll(new RegExp(`\\b\\d{5}[ ,]+(${nom})`, "gu"))) out.push(m[1]);
  for (const m of texte.matchAll(new RegExp(`(?<![\\p{L}])(?:[àÀ]|en|vers|sur|près d[e'’]|autour d[e'’]|jusqu['’]à|dans l(?:e|a|es|['’])) ?(${nom})`, "gu"))) out.push(m[1]);
  // « à Lyon ou en Belgique » : un petit mot resté au bout ne fait pas partie du nom.
  return out.map((x) => x.replace(/[ -](?:en|sur|sous|les?|la|de|du|des|d['’]|l['’])$/u, "").trim()).filter((x) => x.length > 2 && !PAS_UN_LIEU.test(plat(x)));
}

/** Toutes les demandes, les devis et les avis collés entre deux instants, prêts à être comparés. */
export function messagesLus(p: Pick<Project, "id">, a: number, b: number): MessageLu[] {
  const out: MessageLu[] = [], vues = new Set<string>();
  const cle = (email?: string | null, tel?: string | null, nom?: string | null, sinon = "") => (email?.trim().toLowerCase() || (tel ?? "").replace(/\D/g, "").replace(/^33/, "0") || plat(nom ?? "") || sinon);
  try {
    for (const r of all<{ id: string; fields: string; email: string | null; created_at: number; kind: string | null }>("SELECT id,fields,email,created_at,kind FROM site_requests WHERE project_id=? AND created_at>=? AND created_at<? ORDER BY created_at DESC", p.id, a, b)) {
      const f = json<Record<string, string>>(r.fields, {}), texte = Object.entries(f).filter(([k]) => !COORDONNEE.test(k) && !LIEU.test(k) && !ADRESSE.test(k)).map(([, v]) => String(v ?? "").trim()).filter(Boolean).join(" · ");
      // Une inscription à ses articles n'est pas une demande.
      if (/^inscription a vos articles/.test(plat(f.subject ?? ""))) continue;
      vues.add(r.id);
      const qui = [f.prenom ?? f.first_name, f.nom ?? f.last_name ?? f.name].filter(Boolean).join(" ").trim();
      out.push({ id: r.id, genre: "demande", personne: cle(r.email ?? f.email, f.phone ?? f.telephone ?? f.tel, qui, r.id), qui, texte, at: r.created_at, devis: trierDemande(f, r.kind === "devis" ? "devis" : "contact").case === "devis", lieux: [...chercher(f, LIEU), ...chercher(f, ADRESSE).flatMap(lieuxDe), ...lieuxDe(texte)] });
    }
  } catch { /* aucun site : aucune demande */ }
  try {
    for (const { id, valeur: d } of chiffresDeGestion(p.id).documents) {
      const at = Date.parse(`${d.date}T12:00:00Z`);
      if (d.type !== "devis" || !d.numero || at < a || at >= b || (d.demande && vues.has(d.demande))) continue;
      out.push({ id, genre: "devis", personne: cle(d.client.email, d.client.telephone, d.client.nom, id), qui: d.client.nom, texte: [d.objet, ...d.lignes.map((l) => l.libelle)].join(" · "), at, devis: true, lieux: lieuxDe(`${d.livraison || d.client.adresse}`.replace(/\n/g, ", ")).slice(0, 1) });
    }
  } catch { /* aucun devis */ }
  try {
    for (const r of all<{ id: string; auteur: string; avis: string; created_at: number }>("SELECT id,auteur,avis,created_at FROM fiche_google_reponses WHERE project_id=? AND created_at>=? AND created_at<?", p.id, a, b))
      out.push({ id: r.id, genre: "avis", personne: cle(null, null, r.auteur, r.id), qui: r.auteur, texte: r.avis, at: r.created_at, devis: false, lieux: [] });
  } catch { /* aucun avis collé */ }
  return out;
}

// ------------------------------------------------------------------------------------------------ ce qu'il vend
/** Des mots que presque tous les noms de produits portent : ils ne disent pas de quoi on parle. */
const FAIBLES = new Set("avec sans pour les des une aux par sur chez vos nos votre notre son ses mon mes pose mise remise service prestation forfait formule pack lot offre produit article modele taille format grand grande petit petite mini maxi simple complet complete nouveau nouvelle couleur noir noire blanc blanche rouge bleu bleue vert verte rose gris grise jaune beige naturel naturelle fait faite main mesure maison jour heure semaine mois prix tarif devis demande commande livraison client personne homme femme enfant bebe euro travail travaux projet atelier boutique site photo information renseignement bonjour merci deux trois quatre cinq six dix douze premier premiere bon bonne beau belle tout toute tous toutes plus moins tres bien autre meme".split(" ").map(racine));
/** Ce qu'il vend, par son nom : ses produits, ses prestations, ses plats. */
export function offresDe(p: Pick<Project, "id" | "business" | "services">): string[] {
  const produits = (() => { try { return p.business === "services" ? [] : listProducts(p.id).map((x) => x.data.title); } catch { return []; } })();
  const plats = (() => { try { return all<{ title: string }>("SELECT title FROM carte_items WHERE project_id=? AND status!='archived'", p.id).map((x) => x.title); } catch { return []; } })();
  return [...new Set([...produits, ...(p.services?.services ?? []).map((s) => s.name), ...plats].map((x) => x?.trim()).filter((x): x is string => !!x))];
}
type Trouve = Omit<Sujet, "propose" | "demande">;
const gens = (l: MessageLu[]) => new Set(l.map((m) => m.personne)).size;

export function sujetsDeLOffre(messages: MessageLu[], offres: string[]): Trouve[] {
  const noms = offres.map((nom) => ({ nom, mots: new Map(motsDe(nom).filter((m) => !FAIBLES.has(m.racine)).map((m) => [m.racine, m.mot])) })), lus = messages.map((m) => ({ m, mots: new Set(motsDe(m.texte).map((x) => x.racine)) }));
  const tous = new Set(noms.flatMap((o) => [...o.mots.keys()]));
  let pistes = [...tous].map((r) => ({ r, offres: noms.filter((o) => o.mots.has(r)), dans: lus.filter((x) => x.mots.has(r)).map((x) => x.m) }))
    // « yoga » dans une boutique de yoga, « cuir » chez un maroquinier : le mot du métier n'apprend rien.
    .filter((x) => gens(x.dans) >= 2 && x.offres.length <= offres.length / 2)
    .sort((a, b) => gens(b.dans) - gens(a.dans) || a.offres.length - b.offres.length || b.r.length - a.r.length);
  const out: Trouve[] = [];
  while (pistes.length && out.length < 4) {
    const [x] = pistes, prises = new Set(x.dans.map((m) => m.id)), siennes = new Set(x.offres.map((o) => o.nom));
    // Un seul produit porte ce mot : c'est de lui qu'on parle. Plusieurs : on dit le mot, sans choisir à leur place.
    out.push({ cle: `offre:${x.r}`, genre: "offre", nom: x.offres.length === 1 ? x.offres[0].nom : accent(x.offres[0].nom, x.r), personnes: gens(x.dans), messages: x.dans.map((m) => m.id) });
    pistes = pistes.filter((y) => y !== x && !y.offres.every((o) => siennes.has(o.nom)) && !y.dans.every((m) => prises.has(m.id)));
  }
  return out;
}
/** Le mot tel qu'il s'écrit dans son catalogue, avec ses accents. */
const accent = (nom: string, r: string) => nom.match(/[\p{L}]{3,}/gu)?.find((m) => racine(plat(m)) === r)?.toLowerCase() ?? r;

const DEMANDE_UN = /(?:(?:avez|auriez|faites|feriez|vendez|proposez|fabriquez|posez|r[ée]alisez|r[ée]parez)[- ]vous (?:aussi |encore |toujours |[ée]galement |peut-[êe]tre )?|\bje (?:re)?cherche |\bje (?:voudrais|souhaite|souhaiterais|aimerais|veux) (?:acheter |commander |avoir |trouver |offrir )?)(?:des |du |de la |de l['’]|une? |d['’])([\p{L}-]{4,})/giu;
/** Ce qu'on peut chercher chez n'importe qui : ce n'est pas un produit qui lui manque. */
const PAS_UN_PRODUIT = new Set("information renseignement precision devis estimation tarif prix rendez rendez-vous rdv creneau disponibilite place reponse conseil avis photo catalogue boutique magasin adresse numero horaire stock taille idee question personne artisan artisane professionnel professionnelle specialiste plombier electricien menuisier peintre macon carreleur couvreur paysagiste jardinier coiffeur coiffeuse estheticienne photographe traiteur fleuriste coach avocat entreprise solution aide chose modele exemple echantillon facture remboursement retour echange commande livraison date jour moment delai possibilite reduction promotion remise code carte site cadeau produit article service prestation".split(" ").map((x) => racine(plat(x))));
/** `metier` : ce que l'on sait de son activité. « Je cherche un plombier », chez un plombier, ne lui apprend rien. */
export function sujetsAbsents(messages: MessageLu[], offres: string[], metier = ""): Trouve[] {
  const vendus = new Set([...offres, metier].flatMap((o) => motsDe(o).map((m) => m.racine))), par = new Map<string, { noms: string[]; dans: MessageLu[] }>();
  for (const m of messages) {
    if (m.genre !== "demande") continue;
    for (const [, mot] of m.texte.matchAll(DEMANDE_UN)) {
      const r = racine(plat(mot));
      if (vendus.has(r) || FAIBLES.has(r) || PAS_UN_PRODUIT.has(r)) continue;
      const x = par.get(r) ?? { noms: [], dans: [] };
      x.noms.push(mot.toLowerCase()); if (!x.dans.includes(m)) x.dans.push(m); par.set(r, x);
    }
  }
  return [...par].filter(([, x]) => gens(x.dans) >= 2).map(([r, x]): Trouve => ({ cle: `absent:${r}`, genre: "absent", nom: leplusdit(x.noms), personnes: gens(x.dans), messages: x.dans.map((m) => m.id) })).sort((a, b) => b.personnes - a.personnes).slice(0, 2);
}
/** L'écriture la plus fréquente ; à égalité, la plus longue (« Aix-en-Provence » plutôt que « Aix en provence »). */
const leplusdit = (noms: string[]) => [...noms].sort((a, b) => noms.filter((y) => y === b).length - noms.filter((y) => y === a).length || b.length - a.length)[0];

// ------------------------------------------------------------------------------------------------ les lieux
/** `annonces` : sa zone et son adresse, telles qu'il les a écrites. On lui demande sa propre ville : ça ne lui apprend rien. */
export function sujetsDeLieu(messages: MessageLu[], annonces = ""): Trouve[] {
  const par = new Map<string, { noms: string[]; dans: MessageLu[] }>(), siens = ` ${plat(annonces)} `;
  for (const m of messages) for (const cle of new Set(m.lieux.map(plat))) { if (siens.includes(` ${cle} `) || siens.includes(` ${cle},`)) continue; const x = par.get(cle) ?? { noms: [], dans: [] }; x.noms.push(m.lieux.find((l) => plat(l) === cle)!); x.dans.push(m); par.set(cle, x); }
  return [...par].filter(([, x]) => gens(x.dans) >= 2).map(([cle, x]): Trouve => ({ cle: `lieu:${cle}`, genre: "lieu", nom: leplusdit(x.noms), personnes: gens(x.dans), messages: x.dans.map((m) => m.id) })).sort((a, b) => b.personnes - a.personnes).slice(0, 2);
}

// ------------------------------------------------------------------------------------------------ les questions
type Question = {
  cle: string; re: RegExp; nom: [string, string]; propose: [string, string];
  /** Ce qui change pour une entreprise de services : d'autres mots à reconnaître, une autre proposition, ou rien du tout. */
  services?: { re?: RegExp; propose?: [string, string] } | false; reproche?: boolean;
};
const SUR_LE_SITE: [string, string] = ["Écris la réponse bien en vue sur ton site : on n'aura plus à te la demander.", "Write the answer in plain sight on your site: people won't have to ask any more."];
// « Je n'ai pas été déçue », « aucune réclamation » : un compliment.
const DECU = "(?<!\\b(?:pas|jamais|plus|sans|rien) (?:ete |du tout |vraiment |etre )*)\\bdecue?s?\\b|(?<!\\b(?:aucune|sans|pas de) )\\breclamation|(?<!\\bpas )\\bmecontent|(?<!\\bpas )\\binsatisfait|\\bpas (?:du tout )?(?:content|contente|satisfait|satisfaite)s?\\b|\\bpas de (?:reponse|nouvelles)\\b|\\bpersonne ne (?:repond|me repond|rappelle)\\b";
const QUESTIONS: Question[] = [
  // Chez un artisan, « le robinet est cassé » est une commande, pas un reproche : ses mots à lui parlent du travail rendu.
  { cle: "probleme", reproche: true, re: new RegExp(`${DECU}|\\b(?:recue?s?|arrivee?s?) (?:tout |toute |deja |en |completement )?(?:casse|abime|defectu|vide|morceau)|\\b(?:abimee?s?|cassee?s?|defectueu(?:x|se|ses))\\b|\\b(?:pas|jamais|rien) (?:encore )?(?:ete )?(?:recue?s?|arrivee?s?|conformes?)\\b|\\bne (?:marche|fonctionne)(?:nt)? (?:pas|plus)\\b|\\bretard de livraison`), services: { re: new RegExp(`${DECU}|\\bmal (?:fait|finie?|posee?)s?\\b|\\bmalfacons?\\b|\\bjamais (?:venue?|rappelee?|revenue?)\\b`) },
    nom: ["un problème signalé", "a problem reported"], propose: ["Réponds d'abord à chacun, puis cherchons la cause ensemble.", "Answer each of them first, then let's find the cause together."] },
  { cle: "livraison", re: /\blivr(?:ez|aisons?|er|ent|ees?)\b|\bfrais de port\b|\bexpedi|\bcolis\b/, nom: ["la livraison", "delivery"], propose: SUR_LE_SITE },
  { cle: "delais", re: /\bdelais?\b|\bcombien de temps\b|\bquand (?:pourr|pouvez|serai|sera|seri|arriv)|\bavant (?:noel|la fin|samedi|dimanche)\b/, nom: ["tes délais", "your lead times"], propose: SUR_LE_SITE },
  { cle: "stock", re: /\b(?:encore|toujours|a nouveau|de nouveau) (?:disponibles?|en stock|en vente)\b|\ben stock\b|\brupture\b|\breassort/, nom: ["ce qui est encore disponible", "what's still available"], propose: ["Tiens tes stocks à jour dans ton catalogue : ta boutique le dira toute seule.", "Keep your stock up to date in your catalogue: your store will say it by itself."], services: { propose: ["Retire de ton site ce qui n'est plus disponible : on ne te le demandera plus.", "Take what's no longer available off your site: people will stop asking."] } },
  { cle: "tailles", re: /\btailles?\b|\bdimensions?\b|\bepaisseurs?\b|\blongueurs?\b|\blargeurs?\b|\bpointures?\b/, nom: ["les tailles et les dimensions", "sizes and dimensions"], propose: ["Écris-les en haut de chaque fiche : c'est la première chose qu'on cherche.", "Write them at the top of each product page: it's the first thing people look for."], services: false },
  { cle: "prix", re: /\bcombien (?:ca |cela )?cout|\btarifs?\b|\bprix\b|\bcombien pour\b/, nom: ["tes prix", "your prices"], propose: SUR_LE_SITE },
  { cle: "horaires", re: /\bhoraires?\b|\bouverte?s? (?:le|les|ce|demain|a)\b|\bfermee?s? (?:le|les|a)\b|\bquelle heure\b/, nom: ["tes horaires", "your opening hours"], propose: SUR_LE_SITE },
  { cle: "zone", re: /\bvous (?:vous )?deplac|\bdeplacez vous\b|\bintervenez\b|\bzone d intervention\b/, nom: ["l'endroit où tu te déplaces", "where you travel to"], propose: ["Écris ta zone sur ton site, ville par ville.", "Write your area on your site, town by town."] },
  { cle: "rendez-vous", re: /\brendez vous\b|\brdv\b|\bcreneaux?\b|\breserver\b|\breservations?\b/, nom: ["un rendez-vous", "an appointment"], propose: ["Ouvre la réservation en ligne : ils prendront leur créneau sans t'attendre.", "Open online booking: they'll pick their slot without waiting for you."] },
  { cle: "retours", re: /\bretours?\b|\bretourner\b|\bechang(?:e|er)\b|\brembours/, nom: ["les retours et les échanges", "returns and exchanges"], propose: SUR_LE_SITE, services: false },
  { cle: "composition", re: /\ballerg|\bingredients?\b|\bcomposition\b|\bvegane?s?\b|\bsans gluten\b|\bbio\b/, nom: ["la composition", "what it's made of"], propose: ["Écris-la sur chaque fiche, mot pour mot.", "Write it on each product page, word for word."], services: { propose: ["Écris-la sur ton site, mot pour mot.", "Write it on your site, word for word."] } },
  { cle: "sur-mesure", re: /\bpersonnalis|\bsur mesure\b|\bgravure|\bgraver\b|\bbroder/, nom: ["le sur mesure", "made to measure"], propose: ["Dis sur ton site ce que tu fais sur mesure, avec un exemple.", "Say on your site what you make to measure, with an example."] },
  { cle: "cadeau", re: /\bcadeaux?\b|\boffrir\b/, nom: ["un cadeau à offrir", "a gift to give"], propose: ["Montre une idée cadeau : une publication, et une place sur ton site.", "Show a gift idea: a post, and a spot on your site."] },
  { cle: "paiement", re: /\bplusieurs fois\b|\bfacilites? de paiement\b|\bpayer (?:en|par)\b|\bmoyens? de paiement\b/, nom: ["la façon de payer", "how to pay"], propose: SUR_LE_SITE },
];
/** Les questions sont dans les messages ; un reproche se lit aussi dans un avis (« livraison rapide » n'est pas une question). */
export function sujetsDeQuestion(messages: MessageLu[], services = false): (Trouve & { q: Question })[] {
  const lus = messages.map((m) => ({ m, t: plat(m.texte) }));
  return QUESTIONS.flatMap((q) => {
    if (services && q.services === false) return [];
    const re = (services && q.services && q.services.re) || q.re, dans = lus.filter((x) => (x.m.genre === "demande" || (q.reproche && x.m.genre === "avis")) && re.test(x.t) && !(q.cle === "prix" && x.m.devis)).map((x) => x.m);
    return gens(dans) >= 2 ? [{ q, cle: `question:${q.cle}`, genre: (q.reproche ? "reproche" : "question") as Sujet["genre"], nom: L(...q.nom), personnes: gens(dans), messages: dans.map((m) => m.id) }] : [];
  });
}

// ------------------------------------------------------------------------------------------------ réunis
/** Ce qui revient entre deux instants : un reproche d'abord, puis ce que le plus de personnes ont dit. Cinq sujets au plus. */
export function ceQuiRevient(p: Project, a: number, b: number): CeQuiRevient {
  const messages = messagesLus(p, a, b), services = p.business === "services";
  if (messages.length < 2) return { lus: messages.length, sujets: [] };
  const offres = offresDe(p), metier = [p.name, p.product?.name, p.product?.category, p.product?.summary].filter(Boolean).join(" ");
  const offre = sujetsDeLOffre(messages, offres).map((x): Sujet => ({
    ...x, propose: services ? L("Mets-la en avant : une publication, et une place en haut de ton site.", "Put it forward: a post, and a spot at the top of your site.") : L("Mets-le en avant : une publication, et une place en haut de ta boutique.", "Put it forward: a post, and a spot at the top of your store."),
    demande: L(`Plusieurs personnes m'ont parlé de « ${x.nom} » ces derniers temps. Prépare une publication dessus, et dis-moi comment mieux le montrer sur mon site.`, `Several people have asked me about “${x.nom}” lately. Prepare a post about it, and tell me how to show it better on my site.`),
  }));
  const absent = sujetsAbsents(messages, offres, metier).map((x): Sujet => ({
    ...x, propose: services ? L("Ce n'est pas dans tes prestations : si tu sais le faire, on l'ajoute ; sinon, dis-le sur ton site.", "It isn't among your services: if you can do it, let's add it; if not, say so on your site.") : L("Ce n'est pas dans ton catalogue : si tu peux en vendre, on l'ajoute ; sinon, dis-le sur ta boutique.", "It isn't in your catalogue: if you can sell it, let's add it; if not, say so on your store."),
    demande: L(`Plusieurs personnes me demandent « ${x.nom} », que je ne propose pas. Est-ce que ça vaut le coup de l'ajouter ?`, `Several people ask me for “${x.nom}”, which I don't offer. Is it worth adding?`),
  }));
  const lieu = sujetsDeLieu(messages, `${p.services?.area ?? ""}, ${p.services?.address ?? ""}`).map((x): Sujet => ({
    ...x, propose: services ? L("Écris-le sur ton site, parmi les endroits où tu interviens.", "Write it on your site, among the places you cover.") : L("Dis clairement sur ta boutique si tu livres là-bas.", "Say clearly on your store whether you deliver there."),
    demande: services ? L(`Plusieurs demandes parlent de ${x.nom} : si j'y interviens, écris-le sur mon site.`, `Several requests mention ${x.nom}: if I cover it, write it on my site.`) : L(`Plusieurs demandes parlent de ${x.nom} : aide-moi à dire clairement si j'y livre.`, `Several requests mention ${x.nom}: help me say clearly whether I deliver there.`),
  }));
  const ouvert = sans(() => rdvSource(p.id)?.section.settings?.booking_mode === "live", false);
  const questions = sujetsDeQuestion(messages, services).map(({ q, ...x }): Sujet => ({
    ...x,
    propose: q.cle === "rendez-vous" && ouvert ? L("La réservation est ouverte, mais on te le demande encore : mettons son bouton plus en vue.", "Booking is open, but people still ask you: let's make its button more visible.") : L(...((services && q.services && q.services.propose) || q.propose)),
    demande: q.reproche ? L("Plusieurs clients m'ont signalé un problème : aide-moi à répondre à chacun, puis à trouver d'où ça vient.", "Several customers reported a problem: help me answer each one, then find where it comes from.") : L(`Plusieurs personnes me posent la même question (${x.nom.replace(/\btes\b/, "mes").replace(/\btu te déplaces\b/, "je me déplace")}) : aide-moi à y répondre sur mon site.`, `Several people ask me the same question (${x.nom.replace(/\byour\b/, "my").replace(/\byou travel\b/, "I travel")}): help me answer it on my site.`),
  }));
  const rang = { reproche: 0, absent: 1, offre: 1, question: 1, lieu: 2 } as const;
  return { lus: messages.length, sujets: [...absent, ...offre, ...questions, ...lieu].sort((x, y) => rang[x.genre] - rang[y.genre] || y.personnes - x.personnes).slice(0, 5) };
}

/**
 * Pour le point du mois. Un petit commerce reçoit peu de messages : quand le mois seul ne montre rien, on regarde les trois derniers
 * (et c'est dit), en ne gardant que ce qui a encore été demandé ce mois-ci : un vieux sujet ne revient pas de mois en mois.
 */
export function ceQuiRevientDuMois(p: Project, month: string): CeQuiRevient & { mois: 1 | 3 } {
  const tz = p.settings.timezone || "Europe/Paris", [a, b] = bornesDuMois(month, tz), ici = ceQuiRevient(p, a, b);
  if (ici.sujets.length) return { ...ici, mois: 1 };
  const neufs = new Set(messagesLus(p, a, b).map((m) => m.id)), large = neufs.size ? ceQuiRevient(p, bornesDuMois(moisDecale(month, -2), tz)[0], b) : ici;
  const sujets = large.sujets.filter((s) => s.messages.some((x) => neufs.has(x)));
  return sujets.length ? { lus: large.lus, sujets, mois: 3 } : { ...ici, mois: 1 };
}

/** Les mêmes sujets avec leurs messages d'origine, relus à l'instant : ce qui a été effacé ne se relit pas. */
export function avecLesMessages(p: Pick<Project, "id">, r: CeQuiRevient): SujetVu[] {
  const lus = new Map(messagesLus(p, 0, Number.MAX_SAFE_INTEGER).map((m) => [m.id, m]));
  return r.sujets.map(({ messages, ...s }) => { const l = messages.map((x) => lus.get(x)).filter((m): m is MessageLu => !!m); return { ...s, messages: l.map(({ id, genre, qui, texte, at }) => ({ id, genre, qui, texte: texte.length > 400 ? `${texte.slice(0, 397)}…` : texte, at })), effaces: messages.length - l.length }; });
}
