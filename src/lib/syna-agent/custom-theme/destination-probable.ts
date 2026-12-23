/**
 * UN BOUTON NE MÈNE JAMAIS NULLE PART (23 décembre 2026). Le rédacteur dit où mène chaque bouton qu'il écrit ; quand il en oublie un, « Voir le
 * fauteuil » ramenait à l'accueil, jusque dans la boutique Shopify. Le Studio lit alors ses mots : ils annoncent la page ; sinon, il mène là où
 * l'on achète (une boutique) ou là où l'on demande (une entreprise de services). Un réseau social, une langue ou une marque de paiement
 * gardent leur silence : ce n'est pas au Studio de les inventer.
 */
/** Ce que les mots d'un bouton annoncent, et les pages qui y répondent, la meilleure d'abord. */
const ANNONCES: [RegExp, string[]][] = [
  [/mes achats/i, ["shop", "product", "home"]],
  [/accueil|\bhome\b/i, ["home"]],
  [/cookies?\b/i, ["legal:cookies"]], [/mentions? l[ée]gales?/i, ["legal:mentions"]], [/conditions|\bcgv\b/i, ["legal:cgv"]], [/confidentialit|vie priv[ée]e|donn[ée]es personnelles/i, ["legal:confidentialite"]], [/r[ée]tractation|rembours/i, ["legal:retours", "aide"]],
  [/\bpanier\b/i, ["cart"]], [/mon compte|se connecter|mes commandes/i, ["compte"]],
  [/rendez-vous|r[ée]serv|cr[ée]neau|une table/i, ["reservation", "rendez-vous", "devis", "contact"]],
  [/visite/i, ["visite", "reservation", "contact"]],
  [/\bdevis\b|estimation|chiffr/i, ["devis", "contact"]],
  [/suivre|livraison|retours?\b|[ée]changes?|questions?|\baide\b|\bfaq\b/i, ["aide", "contact"]],
  [/contact|[ée]cri(?:s|vez|re)\b|appel|joindre|parl(?:er|ons)|demander?\b|nous trouver/i, ["contact", "devis", "aide"]],
  [/histoire|qui (?:nous )?sommes|qui je suis|[àa] propos|notre d[ée]marche|savoir-faire|coulisses/i, ["about", "journal"]],
  [/journal|\bblog\b|articles?\b|lire la suite|en lire/i, ["journal", "about"]],
  [/r[ée]alisations?|chantiers?|avant.{0,6}apr[èe]s/i, ["realisations", "prestations"]],
  [/\bbiens?\b|annonces?\b|louer|acheter un/i, ["biens", "shop"]], [/\bcarte\b|\bmenus?\b|\bplats?\b/i, ["carte"]],
  [/prestations?|services?\b|tarifs?|nos prix/i, ["prestations", "devis"]],
];
/** Ce que le Studio n'invente pas : un réseau, une langue, un moyen de paiement. */
const AILLEURS = /^(?:instagram|facebook|tiktok|pinterest|youtube|linkedin|snapchat|whatsapp|twitter|x|threads|fran[çc]ais|english|fr|en|visa|mastercard|paypal|apple pay|google pay|klarna)$/i;

/** Un geste, pas un chemin : la boutique, le formulaire ou le compte s'en chargent (ajouter au panier, envoyer, payer, fermer…). */
const GESTE = /^(?:ajouter|acheter maintenant|commander|passer commande|valider|payer|paiement|envoyer|recevoir|s['’]inscrire|je m['’]inscris|m['’]inscrire|ok$|(?:re)?chercher|me connecter|cr[ée]er (?:un|mon) compte|mot de passe|appliquer|retirer|supprimer|modifier|fermer|suivante?$|pr[ée]c[ée]dente?$|refuser|accepter|tout accepter|copier|partager|imprimer|t[ée]l[ée]charger|send|submit|add to|buy now|checkout|close|next$|previous$)(?![\p{L}])/iu;
/** Un numéro de téléphone, une adresse e-mail, un site ou un itinéraire (il ouvre la vraie carte) : déjà une destination. */
const COORDONNEE = /^\+?[\d\s().-]{8,}$|@|^(?:https?:|www\.)|itin[ée]raire/i;

/** `null` : ses mots ne disent rien que le Studio sache servir (un réseau social, un geste, un téléphone). */
export function destinationProbable(texte: string, pages: readonly string[]): string | null {
  const mots = texte.trim();
  if (!mots || AILLEURS.test(mots) || GESTE.test(mots) || COORDONNEE.test(mots)) return null;
  const a = (k: string) => (k.startsWith("legal:") ? pages.includes("legal") : pages.includes(k));
  for (const [rx, cibles] of ANNONCES) { if (!rx.test(mots)) continue; const la = cibles.find(a); if (la) return la; }
  // Rien d'annoncé : la page où l'on achète, sinon celle où l'on demande.
  const produit = pages.find((k) => /^product(?:-|$)/.test(k));
  return ["shop", ...(produit ? [produit] : []), "biens", "carte", ...(/^(?:voir|d[ée]couvrir|tout|nos|toutes)\b/i.test(mots) ? ["prestations"] : []), "devis", "reservation", "visite", "contact", "prestations"].find((k) => pages.includes(k)) ?? null;
}

const DECODE: Record<string, string> = { "&amp;": "&", "&#39;": "'", "&#x27;": "'", "&quot;": '"', "&nbsp;": " ", "&rsquo;": "’", "&eacute;": "é", "&egrave;": "è", "&agrave;": "à" };
/** Les liens d'une pièce qui n'ont pas d'adresse, par leurs mots (comme l'aperçu et l'export les lisent). */
export function liensSansAdresse(html: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
    // Le téléphone, l'itinéraire et la croix d'une fenêtre ont déjà leur rôle : le Studio les remplit lui-même.
    if (!/href="#"/.test(m[1]) || /\sdata-(?:go="|tn-(?:tel|itineraire|fermer)\b)/.test(m[1])) continue;
    const texte = m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/[→↗]/g, "").trim();
    if (texte) { out.add(texte); out.add(texte.replace(/&(?:#?\w+);/g, (x) => DECODE[x] ?? x).replace(/\s+/g, " ").trim()); }
  }
  return [...out];
}

/**
 * Un lien vers une page que ce site n'a pas (« Prendre rendez-vous » sans page de rendez-vous, « Le journal » sans journal) ne faisait rien
 * au clic. Dans la liste d'un pied de page, il s'en va ; ailleurs, il prend la page que ses mots annoncent. L'en-tête n'est pas concerné :
 * son menu est calculé depuis les pages du site.
 */
export function sansLiensMorts(html: string, pages: readonly string[]): string {
  const existe = (to: string) => { const k = to.split(":")[0]; return pages.includes(k) || k === "p" || k === "article" || (k === "product" && pages.some((p) => /^product/.test(p))); };
  let retire = false;
  const out = html.replace(/<(a|button)\b([^>]*\sdata-go="([^"]*)"[^>]*)>([\s\S]*?)<\/\1>/g, (m, tag: string, attrs: string, to: string, dedans: string) => {
    if (existe(to)) return m;
    const mots = dedans.replace(/<[^>]+>/g, " ").replace(/&(?:#?\w+);/g, (x) => DECODE[x] ?? " ").replace(/[→↗]/g, "").replace(/\s+/g, " ").trim(), boutique = to.split(":")[0] === "shop";
    if (/class="[^"]*\btn-l\b/.test(attrs) && !boutique) { retire = true; return ""; }
    const ou = destinationProbable(mots, pages) ?? (boutique ? destinationProbable("Voir", pages) : null);
    return ou ? `<${tag}${attrs.replace(/\sdata-go="[^"]*"/, ` data-go="${ou}"`)}>${dedans}</${tag}>` : m;
  });
  // Une colonne vidée de ses liens ne garde pas son titre seul.
  return retire ? out.replace(/<div>\s*<b>[^<]*<\/b>\s*<\/div>/g, "") : out;
}
