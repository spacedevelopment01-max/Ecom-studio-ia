/**
 * UN ARTICLE EN LIGNE, OU RETIRÉ (22 décembre 2026) : une seule façon de faire, pour l'onglet Blog et pour SINA. Sur le site hébergé
 * par le Studio, le site public est remis à jour dans le même geste ; une boutique le reçoit dans son blog Shopify, ou le montre
 * sur l'aperçu de son site tant qu'elle n'est pas reliée. Rien d'incomplet ne part ; un raté rend à l'article son état.
 */
import { HttpError } from "../auth";
import { json, now, run } from "../db";
import { L } from "../i18n-server";
import { CHEMIN_DU_JOURNAL } from "../contenus/articles";
import { pushBlogArticle } from "../integrations/shopify";
import { boutiqueDuProjet } from "../integrations/boutique-du-projet";
import { PermanentError } from "../jobs";
import { getAsset } from "../library";
import { loadProject } from "../projects";
import { isPublicAppUrl, publicMediaUrl } from "../public-url";
import { publishSite, siteFreshness } from "../sites/publish";
import { livePublication } from "../sites/store";
import { articleView, blogPlanReason, blogTitleFor, getArticle, placeholders, sanitizeBlogHtml, stripTags, type ArticleView, type BlogRow } from "./blog";

const dit = (fr: string, en: string, code?: string) => new HttpError(409, L(fr, en), code);
function article(projectId: string, id: string): BlogRow {
  const a = getArticle(projectId, id);
  if (!a) throw new HttpError(404, L("Article introuvable.", "Post not found."));
  if (a.deleted_at) throw dit("Cet article est dans la corbeille : restaurez-le d'abord.", "This post is in the trash: restore it first.");
  return a;
}

/** Le montrer sur le site hébergé par le Studio (remis à jour aussitôt), ou sur l'aperçu d'une boutique ; ou l'en retirer. */
export async function articleSurLeSite(projectId: string, userId: string, articleId: string, o: { visible: boolean; avecLesAutres?: boolean }): Promise<{ article: ArticleView; enLigne: boolean; url: string | null }> {
  if (o.visible) { const non = blogPlanReason(userId, projectId); if (non) throw new HttpError(402, non); }
  // Une boutique est en ligne chez sa plateforme : ici, l'article se montre seulement sur l'aperçu de son site.
  const boutique = loadProject(projectId).business !== "services", a = article(projectId, articleId);
  if (o.visible) {
    if (stripTags(a.body_html).length < 40) throw dit("Écrivez d'abord votre article : il est encore presque vide.", "Write your post first: it's still almost empty.");
    const trous = placeholders(`${a.title}\n${a.excerpt}\n${a.body_html}`);
    if (trous.length) throw dit(`Complétez d'abord ce qui est marqué « [À compléter : …] » (${trous.length}).`, `First complete what is marked "[To complete: …]" (${trous.length}).`);
  }
  if (boutique && a.published_url) throw dit("Cet article est déjà en ligne sur votre boutique : retirez-le depuis Shopify ou avec « Retirer du blog ».", "This post is already live on your store: remove it from Shopify or with “Remove from blog”.");
  const live = boutique ? null : livePublication(projectId), avant = { status: a.status, url: a.published_url };
  // D'autres changements du site attendent : ils partiraient avec l'article, le client le décide.
  if (live && siteFreshness(projectId).themeChanged && !o.avecLesAutres) throw dit("Votre site a d'autres changements qui ne sont pas encore en ligne. Ils partiront en même temps que l'article.", "Your site has other changes that aren't live yet. They will go live with the post.", "autres_changements");
  const poser = (status: string, url: string | null) => run("UPDATE blog_articles SET status=?, published_url=?, updated_at=? WHERE id=?", status, url, now(), a.id);
  const vue = () => articleView(getArticle(projectId, a.id)!);
  poser(o.visible ? "ready" : "draft", null);
  if (!live) return { article: vue(), enLigne: false, url: null };
  try {
    const pub = await publishSite(projectId, userId), url = `${pub.origin.replace(/\/$/, "")}${CHEMIN_DU_JOURNAL}/${a.slug}`;
    if (o.visible) poser("published", url);
    return { article: vue(), enLigne: true, url: o.visible ? url : null };
  } catch (e) {
    // Le site n'a pas pu être remis à jour : l'article retrouve son état, rien n'est annoncé à tort.
    poser(avant.status, avant.url);
    throw e;
  }
}

/** L'envoyer dans le blog de la boutique Shopify reliée : en ligne, en brouillon, ou retiré du blog public (`retirer`). */
export async function articleSurShopify(projectId: string, userId: string, articleId: string, o: { publier: boolean; retirer?: boolean }): Promise<{ article: ArticleView; url: string; hasCover: boolean; coverSent: boolean }> {
  const p = loadProject(projectId), a = article(projectId, articleId);
  // Repasser en brouillon un article en ligne le retire du blog public : seulement sur demande explicite.
  if (!o.publier && a.published_url && !o.retirer) throw dit("Cet article est en ligne : l'envoyer en brouillon le retirerait de votre blog. Utilisez « Mettre à jour sur Shopify », ou « Retirer du blog » pour le dépublier.", "This post is live: sending it as a draft would remove it from your blog. Use “Update on Shopify”, or “Remove from blog” to unpublish it.");
  const c = boutiqueDuProjet(userId, projectId);
  if (!c) throw dit("Connectez votre boutique Shopify dans l'onglet Connexions, ou exportez l'article.", "Connect your Shopify store in the Connections tab, or export the post.");
  const trous = placeholders(`${a.title}\n${a.excerpt}\n${a.body_html}`);
  if (o.publier && trous.length) throw dit(`Complétez d'abord ${trous.length} passage(s) « [À compléter : …] » : un article publié ne doit rien contenir d'incomplet. Vous pouvez l'envoyer en brouillon.`, `First fill in ${trous.length} “[To complete: …]” passage(s): a published post must not contain anything incomplete. You can send it as a draft.`);
  const cover = a.cover_asset_id ? getAsset(a.cover_asset_id) : undefined, photo = cover && !cover.deleted_at ? cover : undefined;
  const ext = photo?.mime === "image/png" ? "png" : photo?.mime === "image/webp" ? "webp" : "jpg";
  const imageUrl = photo && isPublicAppUrl() ? publicMediaUrl(photo.id, ext, 24 * 3600) : null;
  try {
    const r = await pushBlogArticle(c, {
      ref: a.platform_ref, title: a.title, handle: a.slug, bodyHtml: sanitizeBlogHtml(a.body_html),
      summary: a.excerpt ? `<p>${a.excerpt.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>` : "",
      tags: json<string[]>(a.tags, []), author: p.brand?.name ?? p.name, metaTitle: a.meta_title, metaDescription: a.meta_description,
      imageUrl, imageAlt: a.title, publish: o.publier, blogTitle: blogTitleFor(a.language),
    });
    run("UPDATE blog_articles SET platform_ref = ?, published_url = ?, status = ?, updated_at = ? WHERE id = ?", r.ref, o.publier ? r.url : null, o.publier ? "published" : a.status === "published" ? "ready" : a.status, now(), a.id);
    return { article: articleView(getArticle(projectId, a.id)!), url: r.url, hasCover: !!a.cover_asset_id, coverSent: !!imageUrl };
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(e instanceof PermanentError ? 409 : 502, (e as Error).message || L("Shopify n'a pas répondu. Réessayez dans un instant.", "Shopify didn't respond. Please try again in a moment."));
  }
}
