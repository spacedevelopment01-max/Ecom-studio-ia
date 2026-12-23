/**
 * LES TEXTES D'UN SITE DE SINA, PAGE PAR PAGE (23 décembre 2026). Wix et Squarespace n'acceptent pas l'import d'un site : le client le refait
 * à la main avec un dossier. Les pièces de SINA sont du code ; ce fichier en tire ce qu'on lit et ce qu'on voit (titres, phrases, boutons et où
 * ils mènent, photos), dans l'ordre de la page.
 */
const ENTITES: Record<string, string> = { "&nbsp;": " ", "&amp;": "&", "&quot;": '"', "&#39;": "'", "&rsquo;": "’", "&lt;": "<", "&gt;": ">", "&eacute;": "é", "&egrave;": "è", "&agrave;": "à" };
const net = (x: string) => x.replace(/<[^>]+>/g, " ").replace(/\(\s*\)/g, " ").replace(/&(?:#?\w+);/g, (m) => ENTITES[m] ?? " ").replace(/\s+/g, " ").replace(/\s+([,.])/g, "$1").trim();

/** Où mène un lien de la boutique, dit en clair. */
export function versOu(href: string, pages: { handle: string; title: string }[]): string | null {
  const h = href.replace(/\{\{\s*routes\.(\w+)\s*\}\}/g, (_m, r: string) => (r === "root_url" ? "/" : `/${r}/`)).trim();
  if (/^tel:/.test(h)) return "appelle votre téléphone";
  if (/^mailto:/.test(h)) return "écrit à votre adresse e-mail";
  if (/^https?:/.test(h)) return h;
  const page = /pages\/([\w-]+)/.exec(h)?.[1];
  if (page) return `page « ${pages.find((p) => p.handle === page)?.title ?? page} »`;
  if (/products\//.test(h) || /product\.url/.test(h)) return "fiche produit";
  if (/collection/.test(h)) return "boutique";
  if (/cart/.test(h)) return "panier";
  if (/account/.test(h)) return "compte client";
  if (/blogs\//.test(h)) return "journal";
  if (/search/.test(h)) return "recherche";
  return h === "/" || !h ? "accueil" : h.startsWith("#") ? null : h;
}

/** Ce qu'on lit et ce qu'on voit dans une pièce, ligne par ligne, prêt à recopier. */
export function lignesDePiece(liquid: string, pages: { handle: string; title: string }[] = []): string[] {
  let h = liquid
    .replace(/\{%-?\s*(schema|stylesheet|javascript|comment|style)\s*-?%\}[\s\S]*?\{%-?\s*end\1\s*-?%\}/g, "")
    .replace(/<(style|script|svg|template)\b[\s\S]*?<\/\1>/g, "")
    // Ce qui ne s'affiche qu'à certains moments (épuisé, message envoyé, prix barré) n'est pas un texte de la page.
    .replace(/\{%-?\s*unless\s+product\.available\s*-?%\}(?:(?!\{%-?\s*(?:end)?unless)[\s\S])*?\{%-?\s*endunless\s*-?%\}/g, "")
    .replace(/\{%-?\s*if\s+(?:form\.|tn_v\.compare_at_price)[^%]*%\}(?:(?!\{%-?\s*(?:end)?if)[\s\S])*?\{%-?\s*endif\s*-?%\}/g, "")
    // Une photo de ses Fichiers, par son nom dans le dossier.
    .replace(/<(\w+)\b[^>]*\{\{\s*'(tn-[\w.-]+)'\s*\|\s*asset_url[^>]*>/g, (_m, tag: string, f: string) => `\n[[photo ${f}]]\n<${tag}>`)
    // Ce que la boutique remplit elle-même : dit en une ligne, jamais recopié en code.
    .replace(/\{%-?\s*for\s+(\w+)\s+in\s+([\w.[\]'"-]+)[\s\S]*?\{%-?\s*endfor\s*-?%\}/g, (_m, v: string) => `\n[[${/product/.test(v) ? "vos produits : photo, nom et prix de chacun" : /item/.test(v) ? "les articles du panier" : /collection/.test(v) ? "vos familles de produits" : /article/.test(v) ? "vos articles de blog" : "boucle"}]]\n`)
    .replace(/\{\{[^}]*product[^}]*price[^}]*\}\}/g, "[prix du produit]").replace(/\{\{\s*product\.title[^}]*\}\}/g, "[nom du produit]");
  // Les boutons et les liens, avec leur destination.
  h = h.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/g, (_m, attrs: string, dedans: string) => {
    const mots = net(dedans.replace(/\{[%{][\s\S]*?[%}]\}/g, "").replace(/\[\[[^\]]*\]\]/g, "")), ou = versOu(/href="([^"]*)"/.exec(attrs)?.[1] ?? "", pages);
    const photos = [...dedans.matchAll(/\[\[photo [\w.-]+\]\]/g)].map((x) => x[0]).join("\n");
    return `\n${photos}\n${mots ? `[[${/class="[^"]*\btn-bt\b/.test(attrs) ? "bouton" : "lien"} « ${mots} »${ou ? ` → ${ou}` : ""}]]` : ""}\n`;
  }).replace(/<button\b[^>]*>([\s\S]*?)<\/button>/g, (_m, d: string) => { const x = net(d.replace(/\{[%{][\s\S]*?[%}]\}/g, "")); return x ? `\n[[bouton « ${x} »]]\n` : "\n"; });
  h = h.replace(/\{%[\s\S]*?%\}/g, "").replace(/\{\{[\s\S]*?\}\}/g, "")
    .replace(/<(h[1-4])\b[^>]*>([\s\S]*?)<\/\1>/g, (_m, _t: string, d: string) => { const x = net(d.replace(/<br\s*\/?>/g, " ")); return x ? `\n[[titre ${x}]]\n` : "\n"; })
    .replace(/<\/(?:p|li|div|tr|figcaption|figure|summary|details|address|blockquote|small|dt|dd|label|section|td|th|ul|ol|table|form|option)>/g, "\n").replace(/<br\s*\/?>/g, "\n");
  const out: string[] = [];
  for (const brut of h.split("\n")) {
    const special = [...brut.matchAll(/\[\[([\s\S]*?)\]\]/g)].map((m) => m[1].trim()), reste = net(brut.replace(/\[\[[\s\S]*?\]\]/g, " "));
    if (reste && /[\p{L}\d]/u.test(reste)) out.push(reste);
    for (const x of special) { if (x === "boucle") continue; out.push(x.startsWith("titre ") ? `**${x.slice(6)}**` : x.startsWith("photo ") ? `(photo : medias/${x.slice(6)})` : `(${x})`); }
  }
  return out.filter((x, i) => x !== out[i - 1]);
}
