/** La description d'un produit, lue et écrite en texte simple : le client ne voit jamais de code. */
const lis = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, "'").replace(/&amp;/g, "&");
export function enTexte(html: string): string {
  if (!/[<&]/.test(html)) return html;
  return lis(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/\s*\n\s*/g, " ").replace(/<li[^>]*>\s*/gi, "\n- ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|h[1-6]|div|ul|ol)>/gi, "\n\n").replace(/<[^>]+>/g, "")).replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
export function enHtml(texte: string): string {
  const e = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return texte.replace(/\r/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((b) => {
    const out: string[] = []; let liste: string[] = [], para: string[] = [];
    const vide = () => { if (para.length) out.push(`<p>${para.join("<br>")}</p>`); if (liste.length) out.push(`<ul>${liste.map((x) => `<li>${x}</li>`).join("")}</ul>`); para = []; liste = []; };
    for (const l of b.split("\n")) { const m = /^\s*[-•]\s+(.*)$/.exec(l); if (m ? para.length : liste.length) vide(); if (m) liste.push(e(m[1])); else para.push(e(l.trim())); }
    vide();
    return out.join("");
  }).join("");
}
