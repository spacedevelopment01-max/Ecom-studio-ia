/**
 * UN ARTICLE SUR SON SITE, DEPUIS LA CONVERSATION (22 décembre 2026). SINA écrivait les articles et ne pouvait ni les montrer ni les
 * retirer : le client devait trouver l'onglet Blog. Les mêmes règles et la même fonction que cet onglet : rien d'incomplet ne part,
 * le site public est remis à jour dans le même geste, une boutique reliée reçoit l'article dans son blog Shopify. Aucune IA.
 */
import { createHash } from "node:crypto";
import { z } from "zod";
import { HttpError } from "../../auth";
import { articleSurLeSite, articleSurShopify } from "../../engine/article-en-ligne";
import { articleView, getArticle, listArticles } from "../../engine/blog";
import { L } from "../../i18n-server";
import { boutiqueDuProjet } from "../../integrations/boutique-du-projet";
import { siteFreshness } from "../../sites/publish";
import { livePublication } from "../../sites/store";
import type { AgentTool, ToolContext } from "../types";
import { project } from "./common";

const args = z.object({ action: z.enum(["voir", "montrer", "retirer"]).default("voir"), articleId: z.string().min(1).max(40).optional() }).strict();
type Args = z.infer<typeof args>;
const ETAT: Record<string, [string, string]> = { draft: ["brouillon", "draft"], ready: ["prêt, pas encore en ligne", "ready, not online yet"], published: ["en ligne", "online"] };
/** D'autres changements de son site partiraient avec l'article : la carte le dit avant son accord. */
const autres = (pid: string, business: string) => business === "services" && !!livePublication(pid) && siteFreshness(pid).themeChanged;
const boutiqueReliee = (ctx: ToolContext, pid: string, business: string) => business !== "services" && !!boutiqueDuProjet(ctx.user.id, pid);

const enLigneTool: AgentTool<Args> = {
  name: "blog.enligne", module: "blog", kind: "write", needsProject: true, natif: true, sensitive: (a) => a.action !== "voir",
  description: "Les articles de son site. voir : la liste, avec l'état de chacun. montrer : met un article en ligne (son site, ou le blog de sa boutique Shopify reliée). retirer : l'enlève, il reste gardé en brouillon.",
  args,
  confirmationState: (ctx, a) => { const p = project(ctx), x = a.articleId ? getArticle(p.id, a.articleId) : null; return createHash("sha256").update(JSON.stringify([a, x?.updated_at ?? null, livePublication(p.id)?.id ?? null, autres(p.id, p.business)])).digest("hex"); },
  preview: (ctx, a) => {
    const p = project(ctx), titre = (a.articleId && getArticle(p.id, a.articleId)?.title) || L("ton article", "your post");
    if (a.action === "retirer") return L(`Retirer l'article « ${titre} » : tes visiteurs ne le verront plus. Il reste gardé en brouillon.`, `Take down the post “${titre}”: your visitors will no longer see it. It stays saved as a draft.`);
    const ou = boutiqueReliee(ctx, p.id, p.business) ? L("dans le blog de ta boutique Shopify", "on your Shopify store's blog") : L("sur ton site", "on your site");
    return L(`Montrer l'article « ${titre} » ${ou}.${autres(p.id, p.business) ? " Les autres changements de ton site, pas encore en ligne, partiront avec lui." : ""}`, `Show the post “${titre}” ${ou}.${autres(p.id, p.business) ? " The other changes to your site that aren't live yet will go with it." : ""}`);
  },
  run: async (ctx, a) => {
    const p = project(ctx), liste = listArticles(p.id).map(articleView);
    if (a.action === "voir") return {
      ok: true, summary: liste.length ? L(`${liste.length} article(s), ${liste.filter((x) => x.status === "published").length} en ligne.`, `${liste.length} post(s), ${liste.filter((x) => x.status === "published").length} online.`) : L("Aucun article pour l'instant.", "No post yet."),
      data: liste.slice(0, 40).map((x) => ({ articleId: x.id, titre: x.title, etat: L(...ETAT[x.status]), ...(x.publishedUrl ? { adresse: x.publishedUrl } : {}), mots: x.words, ...(x.placeholders ? { aCompleter: x.placeholders } : {}), ...(x.qcNotes.length ? { aVerifier: x.qcNotes.slice(0, 4) } : {}) })),
      ...(liste.length ? {} : { hint: "Propose-lui trois ou quatre sujets utiles à ses clients (blog.topics)." }),
    };
    const art = a.articleId ? liste.find((x) => x.id === a.articleId) : null;
    if (!art) return { ok: false, internal: true, summary: "Article introuvable.", hint: "action:\"voir\" donne la liste et les articleId." };
    const montrer = a.action === "montrer", shopify = boutiqueReliee(ctx, p.id, p.business);
    try {
      const r = shopify && (montrer || art.onShopify)
        ? await articleSurShopify(p.id, ctx.user.id, art.id, { publier: montrer, retirer: !montrer }).then((x) => ({ enLigne: true, url: montrer ? x.url : null }))
        : await articleSurLeSite(p.id, ctx.user.id, art.id, { visible: montrer, avecLesAutres: true });
      const lu = articleView(getArticle(p.id, art.id)!), change = { module: "blog", object: art.title, summary: montrer ? L("montré sur le site", "shown on the site") : L("retiré du site", "taken off the site"), before: art.status, after: lu.status, verified: montrer ? lu.status !== "draft" : lu.status !== "published" };
      if (!montrer) return { ok: true, summary: L(`« ${art.title} » n'est plus visible. Il reste dans tes brouillons.`, `“${art.title}” is no longer visible. It stays in your drafts.`), changes: [change] };
      return {
        ok: true, data: { adresse: r.url }, changes: [change],
        summary: r.enLigne ? L(`« ${art.title} » est en ligne${r.url ? ` : ${r.url}` : ""}.`, `“${art.title}” is online${r.url ? `: ${r.url}` : ""}.`) : L(`« ${art.title} » est prêt : on le voit déjà sur l'aperçu de ton site.`, `“${art.title}” is ready: it already shows on your site's preview.`),
        hint: r.enLigne ? "Donne-lui l'adresse, et propose de l'annoncer dans une publication." : p.business === "services" ? "Il partira avec son site : propose-lui de le mettre en ligne (site.enligne)." : "Ses visiteurs le verront une fois sa boutique reliée (onglet Connexions), ou s'il recopie le texte dans son blog.",
      };
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
      return { ok: false, internal: true, summary: e.message, hint: "Dis-lui ce qui manque avec tes mots, règle-le avec lui (studio.apply corrige un article), puis recommence." };
    }
  },
};

export const blogEnLigneTools: AgentTool[] = [enLigneTool as AgentTool];
