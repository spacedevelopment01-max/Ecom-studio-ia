import { handle } from "@/lib/http";
import { HttpError } from "@/lib/auth";
import { currentTheme, themeVersion } from "@/lib/projects";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { saveAsset } from "@/lib/library";
import { L, uiLang } from "@/lib/i18n-server";
import { requirePlan } from "@/lib/plan-gates";
import { defautDuCatalogue, shopifyProductsCsv, wooProductsCsv } from "@/lib/theme/catalog-export";
import { CMS_PLATFORMS } from "@/lib/cms-v2/export";
import { exportAndRecord } from "@/lib/cms-v2/record";
import type { CmsPlatform } from "@/lib/cms-v2/types";
import { forbiddenMedia } from "@/lib/cms-v2/checks";
import { withContenus } from "@/lib/contenus";
import { withStudioProducts } from "@/lib/products/catalog";
import { siteATelecharger } from "@/lib/sites/a-jour";

export const runtime = "nodejs";

/**
 * Export de la version affichée (CMS Engine V2) — mêmes gabarits que l'aperçu. Chaque export est contrôlé (Quality
 * Gate « cms_export_v2 », verdict enregistré), rangé dans « Exports de thèmes » avec son numéro de version (une
 * nouvelle génération n'écrase jamais la précédente). Un export REFUSÉ n'est pas proposé au téléchargement.
 * `version=du-jour` : son site tel qu'il est aujourd'hui, avec ses prix du jour (le lien de la conversation ne garde pas un vieux numéro).
 */
export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  requirePlan(user, p.id);
  const u = new URL(req.url).searchParams;
  const platform = u.get("platform") ?? "shopify";
  const jour = u.get("version") === "du-jour" ? siteATelecharger(p.id) : null, version = jour ? jour.versionId : u.get("version");
  if (jour?.manque.length) throw new HttpError(422, L(`Ton site a changé, et il lui manque encore : ${jour.manque.slice(0, 3).join(" ; ")}. Ouvre-le dans son onglet : tout ce qui manque y est listé.`, `Your site has changed and still needs: ${jour.manque.slice(0, 3).join("; ")}. Open it in its tab: everything missing is listed there.`));
  const saved = version ? themeVersion(p.id, version) : currentTheme(p.id);
  if (!saved) throw new HttpError(404, L("Aucune boutique à exporter.", "No store to export."));
  // Biens immobiliers (onglet « Biens ») et produits du Studio (onglet « Catalogue ») : joints à l'export avec leurs
  // photos ; le thème enregistré reste inchangé.
  const v = { ...saved, spec: withStudioProducts(withContenus(saved.spec, p.id), p.id) };
  if (platform === "shopify-csv" || platform === "woocommerce-csv") {
    const blocked = forbiddenMedia(v.spec, p.id);
    if (blocked.forbidden.size || blocked.foreign.length) throw new HttpError(422, L("Votre liste de produits contient une image refusée ou venue d'un autre projet : remplacez-la, puis recommencez.", "Your product list contains an image that was rejected or belongs to another project: replace it, then try again."));
    let csv: Buffer;
    try { csv = Buffer.from("﻿" + (platform === "shopify-csv" ? shopifyProductsCsv(v.spec) : wooProductsCsv(v.spec)), "utf8"); }
    catch (error) {
      const pourquoi = defautDuCatalogue(error, v.spec, uiLang());
      if (pourquoi) throw new HttpError(422, pourquoi);
      throw error;
    }
    const fname = `${v.spec.store.shopName.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}-${L("produits", "products")}-${platform === "shopify-csv" ? "shopify" : "woocommerce"}.csv`;
    await saveAsset({ projectId: p.id, userId: user.id, data: csv, name: fname, mime: "text/csv", kind: "document", role: "theme-export", folderKey: "shop.exports", origin: "export", meta: { platform, themeVersion: v.version.number } });
    return new Response(new Uint8Array(csv), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fname)}` } });
  }
  if (!CMS_PLATFORMS.includes(platform as CmsPlatform)) throw new HttpError(400, L("Plateforme inconnue.", "Unknown platform."));
  const pf = platform as CmsPlatform;
  const r = await exportAndRecord({ id: p.id, userId: user.id }, { spec: v.spec, number: v.version.number, id: v.version.id }, pf, uiLang()).catch((error: unknown) => {
    const pourquoi = defautDuCatalogue(error, v.spec, uiLang());
    if (pourquoi) throw new HttpError(422, pourquoi);
    throw error;
  });
  if (r.verdict === "REJECTED") {
    throw new HttpError(422, L(`${r.message} Le détail est noté dans le journal du Studio ; demandez à SINA de le corriger.`, `${r.message} The details are in the Studio's log; ask SINA to fix it.`));
  }
  const name = r.name;
  return new Response(new Uint8Array(r.zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
      "X-Theme-Fingerprint": r.fingerprint,
      "X-ES-Verdict": r.verdict,
      "X-ES-Scope": r.scope ?? "none",
    },
  });
});
