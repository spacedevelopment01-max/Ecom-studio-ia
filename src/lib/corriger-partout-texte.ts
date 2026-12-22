/** Applique une correction aux seuls TEXTES d'un code de page : jamais dans une balise, un style, un script ou un commentaire. */
export function propagateTo(html: string, change: (texte: string) => string): string {
  return html.replace(/<(style|script|template)\b[^>]*>[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->|<[^>]*>|[^<]+/gi, (bout) => {
    if (bout[0] !== "<") return change(bout);
    // Un lien « appeler » ou « écrire » suit la coordonnée affichée.
    if (/^<a\b/i.test(bout)) return bout.replace(/(href=")(tel:|mailto:)([^"?]+)/gi, (_m, a, b, v) => a + b + (b.toLowerCase() === "tel:" ? change(v).replace(/[\s.()-]/g, "") : change(v)));
    return bout;
  });
}
