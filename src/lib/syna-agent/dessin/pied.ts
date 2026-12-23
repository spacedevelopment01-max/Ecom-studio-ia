/**
 * LE PIED DE PAGE SUIT LE SITE (23 décembre 2026). Les pieds du Studio sont écrits pour une boutique bien remplie : « Toute la
 * boutique » n'a pas de sens pour un seul produit, ni « Suivre ma commande » pour un plombier. Leurs liens sont refaits d'après les
 * pages qui existent vraiment, avec leur nom ; la ligne du paiement n'a sa place qu'en boutique. Sans IA ; le rédacteur les redit
 * ensuite avec la voix de la marque.
 */
export type PageDuPied = { key: string; label: string };
type Lien = [mots: string, vers: string];

const esc = (s: string) => s.replace(/&(?!\w+;)/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const lien = ([mots, vers]: Lien, classe = "") => `<a${classe ? ` class="${classe}"` : ""} href="#" onclick="return false"${vers ? ` data-go="${vers}"` : ""}>${esc(mots)}</a>`;

/** Ce que le site propose, ce qui sert à le joindre, ce qui est dû par la loi : seulement les pages qu'il a. */
export function liensDuPied(pages: readonly PageDuPied[], boutique: boolean): { offre: Lien[]; aide: Lien[]; clair: Lien[] } {
  const de = (k: string) => pages.find((p) => (k === "product" ? /^product(?:-|$)/.test(p.key) : p.key === k));
  const si = (mots: string, k: string, vers = k): Lien[] => (de(k) ? [[mots, vers]] : []), nomme = (...cles: string[]): Lien[] => cles.flatMap((k) => { const p = de(k); return p ? [[p.label, p.key] as Lien] : []; });
  const legal = (mots: string, volet: string) => si(mots, "legal", `legal:${volet}`);
  return {
    offre: [...(boutique ? (de("shop") ? si("Toute la boutique", "shop") : nomme("product")) : nomme("carte", "prestations", "biens", "realisations")), ...si("Notre histoire", "about"), ...si("Le journal", "journal")],
    aide: [...(boutique ? [] : nomme("reservation", "devis", "visite")), ...si("Questions fréquentes", "aide"), ...(boutique ? si("Suivre ma commande", "aide") : []), ...si("Nous écrire", "contact")],
    clair: [...legal("Mentions légales", "mentions"), ...legal(boutique ? "Conditions de vente" : "Conditions générales", "cgv"), ...legal("Confidentialité", "confidentialite"), ["Gérer mes cookies", ""]],
  };
}

/** Un pied du Studio accordé aux pages de ce site ; un pied sans liste de liens est rendu tel quel. */
export function piedDuSite(html: string, pages: readonly PageDuPied[], boutique: boolean): string {
  const l = liensDuPied(pages, boutique), colonne = (titre: string, liens: Lien[]) => (liens.length ? `<div><b>${titre}</b>${liens.map((x) => lien(x, "tn-l")).join("")}</div>` : "");
  let out = html.replace(/(<nav class="tn-cols">)[\s\S]*?(<\/nav>)/, (_m, a: string, b: string) => `${a}${colonne(boutique ? "La boutique" : "Découvrir", l.offre)}${colonne(boutique ? "L'aide" : "Nous joindre", l.aide)}${colonne("En clair", l.clair)}${b}`);
  // Les liens sur une ligne : une boutique bien remplie, une aide et un contact ne sont pas ceux de tout le monde.
  if (/class="tn-p-liens"[^>]*>[\s\S]*?data-go="shop"/.test(out)) {
    const garde = l.clair.filter(([mots]) => mots === "Mentions légales" || (mots === "Conditions de vente" && /Conditions de vente/.test(out)));
    out = out.replace(/(<nav class="tn-p-liens"[^>]*>)[\s\S]*?(<\/nav>)/, (_m, a: string, b: string) => `${a}${[...l.offre, ...l.aide.filter(([mots]) => mots !== "Suivre ma commande"), ...garde].map((x) => lien(x)).join("")}${b}`);
  }
  // Un métier de services n'encaisse pas sur son site : aucune ligne de paiement à remplir.
  return boutique ? out : out.replace(/<li data-tn-cle="paiement">[\s\S]*?<\/li>/, "").replace(/<span data-tn-paiements>[\s\S]*?<\/span>/, "");
}

/** Le même pied avec une page de plus : son lien rejoint ce que le site propose, avant l'aide et les mentions. Ses mots à lui ne bougent pas. */
export function piedAvecLaPage(html: string, p: { cle: string; nom: string }): string {
  if (html.includes(`data-go="${p.cle}"`)) return html;
  // Un pied en colonnes : la première est celle de ce qu'il propose.
  const colonnes = html.replace(/(<nav class="tn-cols"[^>]*>\s*<div\b[^>]*>)([\s\S]*?)(<\/div>)/, (_m, a: string, dedans: string, b: string) => `${a}${dedans}${lien([p.nom, p.cle], "tn-l")}${b}`);
  if (colonnes !== html) return colonnes;
  // Un pied sur une ligne : juste avant l'aide, le contact ou les mentions.
  return html.replace(/(<nav class="tn-p-liens"[^>]*>)([\s\S]*?)(<\/nav>)/, (_m, a: string, dedans: string, b: string) => {
    const i = dedans.search(/<a\b[^>]*data-go="(?:aide|contact|legal)\b/), ou = i < 0 ? dedans.length : i;
    return `${a}${dedans.slice(0, ou)}${lien([p.nom, p.cle])}${dedans.slice(ou)}${b}`;
  });
}
/** Le même pied sans aucun lien vers une page que le site n'a plus. */
export const piedSansLaPage = (html: string, cle: string): string => html.replace(new RegExp(`<a\\b[^>]*data-go="${cle}"[^>]*>[\\s\\S]*?</a>`, "g"), "");
