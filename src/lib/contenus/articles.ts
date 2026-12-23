/**
 * Les articles du blog sur le site du client : ceux qu'il a marqués prêts (ou publiés) se lisent dans l'aperçu et sur le
 * site hébergé par le Studio, sous « /blogs/journal ». Un brouillon n'y paraît jamais. Le thème enregistré n'est pas modifié.
 */
import { all, json } from "../db";
import { sanitizeBlogHtml } from "../blog-html";
import type { ThemeSpec } from "../theme/spec";

type Ligne = { id: string; title: string; slug: string; excerpt: string; body_html: string; tags: string; cover_asset_id: string | null; mime: string | null; meta_title: string; meta_description: string; created_at: number };
export const CHEMIN_DU_JOURNAL = "/blogs/journal";

export function withArticles(spec: ThemeSpec, projectId: string, o: { /** Un article ouvert depuis l'éditeur, même en brouillon : aperçu privé seulement. */ brouillon?: string | null } = {}): ThemeSpec {
  const rows = all<Ligne>("SELECT a.id, a.title, a.slug, a.excerpt, a.body_html, a.tags, a.meta_title, a.meta_description, a.created_at, (SELECT x.id FROM assets x WHERE x.id=a.cover_asset_id AND x.deleted_at IS NULL) cover_asset_id, (SELECT x.mime FROM assets x WHERE x.id=a.cover_asset_id) mime FROM blog_articles a WHERE a.project_id=? AND a.deleted_at IS NULL AND (a.status!='draft' OR a.slug=?) ORDER BY a.created_at DESC LIMIT 60", projectId, o.brouillon ?? "");
  if (!rows.length) return spec;
  const files = { ...spec.files };
  const articles = rows.map((r) => {
    // Un PNG part en WebP : la même photo à l'œil, dix fois moins lourde pour qui la lit sur son téléphone.
    const image = r.cover_asset_id ? `es-article-${r.cover_asset_id}.${r.mime === "image/png" || r.mime === "image/webp" ? "webp" : "jpg"}` : null;
    if (image) files[image] = r.cover_asset_id!;
    return { id: r.id, title: r.title, handle: r.slug, excerpt: r.excerpt, content: sanitizeBlogHtml(r.body_html), tags: json<string[]>(r.tags, []), image, publishedAt: r.created_at, seo: { title: r.meta_title, description: r.meta_description } };
  });
  // Le journal se trouve depuis le menu, sauf si le client (ou son thème) y mène déjà.
  const menus = { ...spec.store.menus }, principal = menus["main-menu"];
  const mene = Object.values(menus).some((m) => JSON.stringify(m.links ?? []).includes("/blogs"));
  if (principal && !mene) menus["main-menu"] = { ...principal, links: [...principal.links, { title: spec.language === "en" ? "Blog" : "Journal", url: CHEMIN_DU_JOURNAL }] };
  return { ...spec, files, store: { ...spec.store, menus, articles } };
}
