/**
 * OÙ SERT CE FICHIER (22 décembre 2026). Avant de mettre une photo à la corbeille, le client lit où elle est utilisée : ses
 * publications, ses produits, son site, ses articles, son logo. La réponse vient de ce qui est enregistré aujourd'hui, et non
 * d'une liste tenue à part (`asset_usages` en oubliait : un site refait, un produit, un article). Aucune écriture ici.
 */
import { ensureProductTables } from "@/lib/products/catalog";
import { all, one } from "./db";
import { L, uiLang } from "./i18n-server";
import { currentTheme, type Project } from "./projects";
import { sectionSchema } from "./theme/spec";

export type OuIlSert = { type: "publication" | "produit" | "site" | "marque" | "article" | "publicite"; label: string; /** Page du projet où l'on va le changer. */ page: string; /** Publication déjà partie : son histoire se garde. */ parti?: boolean };
/** L'identifiant d'un fichier est unique : le trouver dans ce qui est enregistré suffit. */
const contient = (x: string | null | undefined, id: string) => !!x && x.includes(id);

export function ouSertLeFichier(p: Pick<Project, "id">, assetId: string): OuIlSert[] {
  if (!/^[\w-]{6,64}$/.test(assetId)) return [];
  ensureProductTables();
  const out: OuIlSert[] = [], motif = `%${assetId.replace(/_/g, "\\_")}%`;
  for (const r of all<{ id: string; title: string; caption: string; status: string }>("SELECT id, title, caption, status FROM posts WHERE project_id=? AND status!='cancelled' AND media LIKE ? ESCAPE '\\' ORDER BY scheduled_at DESC LIMIT 30", p.id, motif))
    out.push({ type: "publication", label: (r.title || r.caption).trim().slice(0, 70) || L("Sans titre", "Untitled"), page: `publications?ouvrir=${r.id}#publications`, ...(["published", "publishing"].includes(r.status) ? { parti: true } : {}) });
  for (const r of all<{ data_json: string }>("SELECT data_json FROM studio_products WHERE project_id=? AND data_json LIKE ? ESCAPE '\\' LIMIT 20", p.id, motif)) {
    let nom = ""; try { nom = String((JSON.parse(r.data_json) as { title?: string }).title ?? ""); } catch { /* le nom manque, l'usage reste vrai */ }
    out.push({ type: "produit", label: nom || L("Produit", "Product"), page: "catalogue" });
  }
  const projet = one<{ product_json: string; brand_json: string; spec: string | null }>("SELECT p.product_json, p.brand_json, v.spec FROM projects p LEFT JOIN theme_versions v ON v.id=p.current_theme_version_id AND v.project_id=p.id WHERE p.id=?", p.id);
  if (contient(projet?.product_json, assetId) && !out.some((x) => x.type === "produit")) out.push({ type: "produit", label: L("Votre produit", "Your product"), page: "produit" });
  const surMesure = one<{ value: string }>("SELECT value FROM memory WHERE project_id=? AND kind='artifact' AND key='syna.custom_theme' AND state='active' LIMIT 1", p.id)?.value;
  if (contient(surMesure, assetId) || contient(projet?.spec, assetId)) out.push({ type: "site", label: L("Votre site", "Your website"), page: "boutique" });
  if (contient(projet?.brand_json, assetId) || one("SELECT 1 FROM asset_usages WHERE asset_id=? AND target_type='brand'", assetId)) out.push({ type: "marque", label: L("Votre marque", "Your brand"), page: "marque" });
  for (const r of all<{ title: string }>("SELECT title FROM blog_articles WHERE project_id=? AND deleted_at IS NULL AND (cover_asset_id=? OR body_html LIKE ? ESCAPE '\\') LIMIT 10", p.id, assetId, motif)) out.push({ type: "article", label: r.title || L("Article", "Article"), page: "blog" });
  for (const r of all<{ name: string }>("SELECT name FROM campaigns WHERE project_id=? AND (brief LIKE ? ESCAPE '\\' OR plan LIKE ? ESCAPE '\\') LIMIT 10", p.id, motif, motif)) out.push({ type: "publicite", label: r.name || L("Publicité", "Ad"), page: "publicites" });
  return out;
}

/** Les parties de son site où ce fichier peut se poser : visibles, pas verrouillées, avec une place pour une image (ou une vidéo). Les autres refusaient. */
export function ouPoserLeFichier(p: Pick<Project, "id">, genre: string): { template: string; section: string; name: string }[] {
  const spec = genre === "image" || genre === "video" ? currentTheme(p.id)?.spec : null;
  if (!spec || spec.imported) return [];
  return ["index", "product", "page.about"].flatMap((template) => (spec.templates[template]?.order ?? []).flatMap((section) => {
    const s = spec.templates[template].sections[section];
    if (!s || s.disabled || spec.locks.includes(`${template}:${section}`)) return [];
    const schema = sectionSchema(spec, s.type, uiLang());
    return schema?.settings.some((x) => x.id === `${genre}_asset`) ? [{ template, section, name: schema.name }] : [];
  }));
}
