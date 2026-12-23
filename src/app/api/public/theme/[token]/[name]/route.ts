import { verifyMedia } from "@/lib/public-url";
import { themeVersion } from "@/lib/projects";
import { cmsExport } from "@/lib/cms-v2/export";
import { libraryLoader } from "@/lib/theme/loader";
import { one } from "@/lib/db";
import { withAccessScope } from "@/lib/access-scope";
import { withContenus } from "@/lib/contenus";
import { withStudioProducts } from "@/lib/products/catalog";

export const runtime = "nodejs";

/**
 * ZIP du thème téléchargé par Shopify lors de l'installation (lien signé, valable 1 h) : l'export Shopify du CMS
 * Engine V2 (adaptation à la plateforme, médias refusés exclus) — le même que celui contrôlé avant l'envoi : ses textes
 * obligatoires, ses contenus, son catalogue et son badge du moment. Avant le 23 décembre 2026, la version enregistrée partait
 * brute, sans le lien « Renoncer au contrat ici ».
 */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const v = verifyMedia(token);
  if (!v || v.kind !== "theme") return new Response("Lien expiré", { status: 403 });
  const [projectId, versionId] = v.ref.split(":");
  const t = themeVersion(projectId, versionId);
  if (!t) return new Response("Introuvable", { status: 404 });
  const owner = one<{ user_id: string }>("SELECT user_id FROM projects WHERE id=?", projectId);
  if (!owner) return new Response("Introuvable", { status: 404 });
  const { zip } = await withAccessScope({ userId: owner.user_id, projectId }, () => cmsExport("shopify", withStudioProducts(withContenus(t.spec, projectId), projectId), libraryLoader, { projectId }));
  return new Response(new Uint8Array(zip), { headers: { "Content-Type": "application/zip", "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
