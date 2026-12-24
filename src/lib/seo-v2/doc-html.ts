/** Le rendu d'un document texte (`doc.ts`), sans rien du serveur : la même mise en page pour l'export, le site et l'aperçu de l'éditeur. */
import type { ContentDoc } from "./types";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Adresse de lien acceptée : interne (« / ») ou https. Jamais javascript:, data:, etc. */
export const safeUrl = (u: string | null | undefined) => !!u && (/^\/(?!\/)[^\s]*$/.test(u) || /^https:\/\/[^\s]+$/.test(u));

/** Marques en ligne → HTML échappé (aucune autre balise ne passe). */
export function inlineHtml(text: string): string {
  let s = esc(text);
  s = s.replace(/\[([^\]]+)\]\(([^\s()]*(?:\([^\s()]*\))?[^\s()]*)\)/g, (_m, t: string, u: string) => (safeUrl(u.replace(/&amp;/g, "&")) ? `<a href="${u}">${t}</a>` : t));
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  return s;
}

export function toHtml(doc: Pick<ContentDoc, "blocks">): string {
  const out: string[] = [];
  let faqOpen = false;
  for (const b of doc.blocks) {
    if (b.kind !== "faq" && faqOpen) {
      out.push("</div>");
      faqOpen = false;
    }
    switch (b.kind) {
      case "h1":
      case "h2":
      case "h3":
        out.push(`<${b.kind}>${inlineHtml(b.text)}</${b.kind}>`);
        break;
      case "p":
        out.push(`<p>${inlineHtml(b.text)}</p>`);
        break;
      case "ul":
      case "ol":
        out.push(`<${b.kind}>${b.items.map((i) => `<li>${inlineHtml(i)}</li>`).join("")}</${b.kind}>`);
        break;
      case "faq":
        if (!faqOpen) {
          out.push('<div class="faq">');
          faqOpen = true;
        }
        out.push(`<details><summary>${inlineHtml(b.q)}</summary><p>${inlineHtml(b.a)}</p></details>`);
        break;
      case "cta":
        out.push(b.url && safeUrl(b.url) ? `<p class="cta"><a href="${esc(b.url)}">${esc(b.text)}</a></p>` : `<p class="cta">${esc(b.text)}</p>`);
        break;
    }
  }
  if (faqOpen) out.push("</div>");
  return out.join("\n");
}
