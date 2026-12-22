/** L'article sur le site hébergé par le Studio : le montrer, ou le retirer. Le site public est remis à jour dans le même geste. */
import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { HttpError } from "@/lib/auth";
import { now, run } from "@/lib/db";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { L } from "@/lib/i18n-server";
import { loadProject } from "@/lib/projects";
import { articleView, placeholders, stripTags } from "@/lib/engine/blog";
import { CHEMIN_DU_JOURNAL } from "@/lib/contenus/articles";
import { publishSite, siteFreshness } from "@/lib/sites/publish";
import { livePublication } from "@/lib/sites/store";
import { articleOf, gateBlogPlan } from "../../gate";

export const runtime = "nodejs";
export const maxDuration = 300;

export const POST = handle(async (req: Request, ctx: Ctx<{ id: string; aid: string }>) => {
  const { user, project: p } = await projectFromCtx(ctx), { aid } = await ctx.params;
  const b = await body(req, z.object({ visible: z.boolean(), avecLesAutres: z.boolean().optional() }));
  if (b.visible) gateBlogPlan(user.id, p.id);
  // Une boutique est en ligne chez sa plateforme : ici, l'article se montre seulement sur l'aperçu de son site.
  const boutique = loadProject(p.id).business !== "services";
  const a = articleOf(p.id, aid);
  if (a.deleted_at) throw new HttpError(409, L("Cet article est dans la corbeille : restaurez-le d'abord.", "This post is in the trash: restore it first."));
  if (b.visible) {
    if (stripTags(a.body_html).length < 40) throw new HttpError(409, L("Écrivez d'abord votre article : il est encore presque vide.", "Write your post first: it's still almost empty."));
    const trous = placeholders(`${a.title}\n${a.excerpt}\n${a.body_html}`);
    if (trous.length) throw new HttpError(409, L(`Complétez d'abord ce qui est marqué « [À compléter : …] » (${trous.length}).`, `First complete what is marked "[To complete: …]" (${trous.length}).`));
  }
  if (boutique && a.published_url) throw new HttpError(409, L("Cet article est déjà en ligne sur votre boutique : retirez-le depuis Shopify ou avec « Retirer du blog ».", "This post is already live on your store: remove it from Shopify or with “Remove from blog”."));
  const live = boutique ? null : livePublication(p.id), avant = { status: a.status, url: a.published_url };
  // D'autres changements du site attendent : ils partiraient avec l'article, le client le décide.
  const f = siteFreshness(p.id);
  if (live && f.themeChanged && !b.avecLesAutres) throw new HttpError(409, L("Votre site a d'autres changements qui ne sont pas encore en ligne. Ils partiront en même temps que l'article.", "Your site has other changes that aren't live yet. They will go live with the post."), "autres_changements");
  const poser = (status: string, url: string | null) => run("UPDATE blog_articles SET status=?, published_url=?, updated_at=? WHERE id=?", status, url, now(), a.id);
  if (!live) {
    poser(b.visible ? "ready" : "draft", null);
    return ok({ article: articleView(articleOf(p.id, aid)), enLigne: false });
  }
  poser(b.visible ? "ready" : "draft", null);
  try {
    const pub = await publishSite(p.id, user.id), url = `${pub.origin.replace(/\/$/, "")}${CHEMIN_DU_JOURNAL}/${a.slug}`;
    if (b.visible) poser("published", url);
    return ok({ article: articleView(articleOf(p.id, aid)), enLigne: true, url: b.visible ? url : null });
  } catch (e) {
    // Le site n'a pas pu être remis à jour : l'article retrouve son état, rien n'est annoncé à tort.
    poser(avant.status, avant.url);
    throw e;
  }
});
