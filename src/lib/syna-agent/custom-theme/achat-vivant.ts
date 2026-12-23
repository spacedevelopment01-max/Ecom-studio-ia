/**
 * LE BLOC D'ACHAT D'UN SITE DESSINÉ (23 décembre 2026) : le nom, la famille et la phrase du produit viennent de sa fiche, dans l'aperçu
 * comme en boutique ; un produit ajouté demain a donc tout de suite une vraie page. `phrase` : écrite pour lui ; sans elle, le début de
 * sa description.
 */
const esc = (s: string) => s.replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const achatVivant = (html: string, phrase?: string | null): string => html
  .replace(/<small>[\s\S]*?<\/small>(?=\s*<h1)/, `<small data-dz-genre></small>`).replace(/<h1>[\s\S]*?<\/h1>/, `<h1 data-dz-nom></h1>`)
  .replace(/(<h1 data-dz-nom><\/h1>[\s\S]*?)<p>[\s\S]*?<\/p>/, (_m, avant: string) => `${avant}<p data-dz-phrase>${phrase?.trim() ? esc(phrase.trim()) : ""}</p>`).replace(/<div class="tn-option">[\s\S]*?<\/div>/, "");
/** Dans l'aperçu : le nom, la famille et la phrase du produit affiché. */
export const remplirAchat = (html: string, d: { nom?: string | null; genre?: string | null; phrase?: string | null }): string => html
  .replace(/<h1 data-dz-nom><\/h1>/, `<h1>${esc(d.nom?.trim() || "Le produit")}</h1>`).replace(/<small data-dz-genre><\/small>/, d.genre?.trim() ? `<small>${esc(d.genre.trim())}</small>` : "")
  .replace(/<p data-dz-phrase>([\s\S]*?)<\/p>/, (_m, ecrite: string) => (ecrite ? `<p>${ecrite}</p>` : d.phrase?.trim() ? `<p>${esc(d.phrase.trim())}</p>` : ""));
/** En boutique : lus sur le produit de la page, à chaque visite. */
export const achatEnBoutique = (html: string): string => html
  .replace(/<h1 data-dz-nom><\/h1>/, "<h1>{{ product.title }}</h1>").replace(/<small data-dz-genre><\/small>/, "{%- if product.type != blank -%}<small>{{ product.type }}</small>{%- endif -%}")
  .replace(/<p data-dz-phrase>([\s\S]*?)<\/p>/, (_m, ecrite: string) => (ecrite ? `<p>${ecrite}</p>` : "{%- if product.description != blank -%}<p>{{ product.description | strip_html | truncate: 240 }}</p>{%- endif -%}"));
