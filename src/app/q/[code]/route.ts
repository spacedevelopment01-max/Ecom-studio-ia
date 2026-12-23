/**
 * L'ADRESSE D'UN CODE IMPRIMÉ (23 décembre 2026, engagement 14) : elle renvoie vers le site du moment, et compte le passage sans rien savoir de
 * la personne (ni adresse, ni traceur). Le renvoi n'est jamais gardé en mémoire par le téléphone : si le site change d'adresse, le code suit.
 * Un site éteint ne laisse pas la personne devant une erreur : elle lit comment joindre l'entreprise, avec ce qui est écrit sur le papier.
 */
import { one } from "@/lib/db";
import { contrast } from "@/lib/color";
import { pick } from "@/lib/i18n";
import { cibleDuCode, compterPassage, projetDuCode } from "@/lib/imprimes/code";
import { projectPlan } from "@/lib/project-billing";
import { loadProject } from "@/lib/projects";
import { aCompter } from "@/lib/sites/visites";
import { companyOf } from "@/lib/syna-agent/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const entetes = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff" };
function page(status: number, titre: string, corps: string, o: { fond?: string; encre?: string; lang?: string } = {}) {
  const html = `<!doctype html><html lang="${o.lang ?? "fr"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titre)}</title><style>body{margin:0;min-height:100dvh;display:grid;place-items:center;font:17px/1.55 system-ui,sans-serif;background:${o.fond ?? "#fff"};color:${o.encre ?? "#171717"}}main{max-width:26rem;padding:2.5rem 1.5rem;text-align:center}h1{font-size:1.9rem;line-height:1.15;margin:0 0 .75rem}a{display:block;margin:.6rem 0;padding:.9rem 1.2rem;border:1.5px solid currentColor;border-radius:999px;color:inherit;font-weight:600;text-decoration:none;overflow-wrap:anywhere}</style><main>${corps}</main></html>`;
  return new Response(html, { status, headers: { ...entetes, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'" } });
}

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }): Promise<Response> {
  const x = projetDuCode((await ctx.params).code), rangee = x && one<{ archived: number; hidden: number }>("SELECT archived, hidden FROM projects WHERE id=?", x.projectId);
  if (!x || !rangee) return page(404, "Code inconnu", "<h1>Ce code n'est plus utilisé.</h1><p>This code is no longer in use.</p>");
  const cible = cibleDuCode(x.projectId), ferme = !!rangee.archived || !!rangee.hidden;
  // Son site chez nous est éteint sans forfait ou une fois le projet rangé ; une adresse à lui reste bonne dans tous les cas.
  if (cible && (cible.sorte === "donnee" || (!ferme && (cible.sorte === "rendez-vous" || projectPlan(x.projectId))))) {
    if (aCompter(req)) { try { compterPassage(x.projectId, x.support); } catch { /* compte perdu, la personne arrive quand même */ } }
    return new Response(null, { status: 302, headers: { ...entetes, Location: `${cible.adresse}${cible.assistante ? "#assistante" : ""}` } });
  }
  if (ferme) return page(404, "Code inconnu", "<h1>Ce code n'est plus utilisé.</h1><p>This code is no longer in use.</p>");
  const p = loadProject(x.projectId), c = companyOf(p.id), lang = p.settings.language === "en" ? "en" : "fr", t = (fr: string, en: string) => pick(lang, fr, en), nom = p.brand?.name?.trim() || p.name;
  const telephone = c.phone || (p.business === "services" ? p.services.phone : ""), email = c.email || (p.business === "services" ? p.services.email : "");
  const liens = [telephone && `<a href="tel:${esc(telephone.replace(/[^\d+]/g, ""))}">${esc(telephone)}</a>`, email && `<a href="mailto:${esc(email)}">${esc(email)}</a>`].filter(Boolean).join("");
  const pal = p.brand?.palette, sur = (h?: string) => /^#[0-9a-f]{6}$/i.test(h ?? ""), marque = sur(pal?.light) && sur(pal?.dark) && contrast(pal!.light, pal!.dark) >= 7 ? { fond: pal!.light, encre: pal!.dark } : {};
  return page(200, nom, `<h1>${esc(nom)}</h1><p>${t("Notre site n'est pas en ligne en ce moment.", "Our site is not online at the moment.")}${liens ? ` ${t("Vous pouvez nous joindre ici :", "You can reach us here:")}` : ""}</p>${liens}`, { ...marque, lang });
}
