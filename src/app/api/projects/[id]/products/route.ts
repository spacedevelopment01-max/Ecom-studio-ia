/**
 * Produits du Studio (onglet « Catalogue », mission #190) : liste, création, modification, ordre, archivage.
 * Première lecture : reprise des produits que la boutique montre déjà (aucune donnée inventée, aperçu inchangé).
 * Le projet doit appartenir au compte connecté ; photos prises dans les médias de CE projet uniquement.
 */
import { siteDuClient } from "@/lib/syna-agent/custom-theme/site-du-client";
import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { HttpError } from "@/lib/auth";
import { one, tx } from "@/lib/db";
import { comparaison, noterPreuve, preuvesDesPrix } from "@/lib/products/prix-prouve";
import { estAlimentaire, manquePourVendre } from "@/lib/products/infos-obligatoires";
import { L } from "@/lib/i18n-server";
import { currentTheme } from "@/lib/projects";
import { archiveProduct, createProduct, getProduct, linksOf, listProducts, moveProduct, productPatchSchema, seedFromTheme, setVariantStock, updateProduct, variantPatchSchema, PRODUCT_STATUSES, type StudioProduct } from "@/lib/products/catalog";
import { listStores } from "@/lib/products/sync";

export const runtime = "nodejs";

const variantPatch = variantPatchSchema.extend({ options: z.array(z.string().max(60)).max(3) });
const productInput = productPatchSchema.extend({ handle: z.string().max(80).optional(), status: z.enum(PRODUCT_STATUSES).optional(), variants: z.array(variantPatch).max(500).optional() });

const MOIS = 30 * 86_400_000;
/** Prix barré : la preuve donnée par le client, et le plus bas que le Studio a lui-même noté ces 30 derniers jours. */
function barre(projectId: string, p: StudioProduct, preuves: ReturnType<typeof preuvesDesPrix>) {
  const cmp = comparaison(p), pr = preuves[p.id];
  const vu = one<{ n: number | null }>("SELECT MIN(previous) n FROM syna_price_changes WHERE project_id=? AND product_id=? AND changed_at>?", projectId, p.id, Date.now() - MOIS)?.n ?? null;
  return { prouve: cmp != null && !!pr && pr.compareAt === cmp, plusBas: pr && pr.compareAt === cmp ? pr.plusBas : null, vu };
}
function sesFiches(projectId: string): Record<string, string> {
  try { return Object.fromEntries((siteDuClient(projectId)?.pages ?? []).flatMap((x) => (x.product ? [[x.product, x.key]] : []))); } catch { return {}; }
}
function view(projectId: string, archives = false) {
  const spec = currentTheme(projectId)?.spec;
  const links = linksOf(projectId);
  const preuves = preuvesDesPrix(projectId);
  seedFromTheme(projectId, spec);
  const products = listProducts(projectId, { includeArchived: archives }).map((p) => ({
    ...p,
    barre: barre(projectId, p, preuves),
    manque: manquePourVendre(p.data),
    aliment: estAlimentaire(p.data),
    images: p.data.images.map((i) => ({ ...i, url: `/api/files/${i.assetId}?thumb=1` })),
    links: links.filter((l) => l.kind === "product" && l.local_id === p.id).map((l) => ({ platform: l.platform, store: l.store, remoteId: l.remote_id, syncedAt: l.synced_at })),
  }));
  return {
    services: spec?.store.business === "services",
    apercu: !!spec,
    // Le site monté par SINA : la page où chaque produit a sa fiche, pour y aller d'un geste.
    fiches: sesFiches(projectId),
    products,
    stores: listStores(projectId),
    // Mises en page de fiche produit du thème installé (« product » commune, « product.<suffixe> » propres).
    templates: Object.keys(spec?.templates ?? {}).filter((t) => t === "product" || t.startsWith("product.")).map((t) => (t === "product" ? "" : t.slice(8))),
  };
}

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  return ok(view(p.id, new URL(req.url).searchParams.has("archives")));
});

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  const { plusBas30, ...b } = await body(req, productInput.extend({ plusBas30: z.number().int().min(0).nullable().optional() }));
  const product = createProduct(p.id, b);
  prouver(p.id, product, plusBas30);
  return ok({ product, ...view(p.id) }, { status: 201 });
});

/** Le client a dit son prix le plus bas des 30 derniers jours : c'est lui que le site barre. */
function prouver(projectId: string, p: StudioProduct, plusBas: number | null | undefined) {
  const cmp = comparaison(p);
  if (cmp != null && plusBas != null) noterPreuve(projectId, p.id, { compareAt: cmp, plusBas, at: Date.now(), mots: L("Donné par le client dans la fiche du produit.", "Given by the client in the product page.") });
}

/** Modification d'une fiche, de son ordre, de son état, ou du stock d'une variante. */
export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  const b = await body(req, z.object({
    id: z.string(),
    version: z.number().int().optional(),
    product: productInput.optional(),
    move: z.enum(["up", "down"]).optional(),
    archive: z.boolean().optional(),
    /** Prix le plus bas pratiqué les 30 jours d'avant la promotion, en centimes. */
    plusBas30: z.number().int().min(0).nullable().optional(),
    /** Fabricant et sécurité : recopiés sur tous les produits qui n'en ont pas encore. */
    securitePartout: z.boolean().optional(),
    stock: z.object({ variant: z.string(), value: z.number().int().min(-100_000).max(10_000_000).nullable() }).optional(),
  }));
  // Une fiche peut aussi modifier le stock dans ses variantes : aucun contournement par le formulaire complet.
  if ((b.product || b.stock) && b.version === undefined) throw new HttpError(428, L("La version de cette fiche est requise : rechargez le catalogue.", "This listing version is required: reload the catalog."), "product_version_required");
  return tx(() => {
    const current = getProduct(p.id, b.id);
    if (b.version !== undefined && b.version !== current.version) throw new HttpError(409, L("Ce produit a été modifié entre-temps : rechargez la fiche.", "This product was changed in the meantime: reload it."), "stale_product");
    if (b.stock && !current.variants.some(v => v.id === b.stock!.variant)) throw new HttpError(404, L("Variante introuvable dans cette fiche.", "Variant not found in this listing."));
    if (b.product) updateProduct(p.id, b.id, { ...b.product, version: b.version });
    if (b.product) prouver(p.id, getProduct(p.id, b.id), b.plusBas30);
    if (b.securitePartout) {
      const s = getProduct(p.id, b.id).data.securite;
      // Le fabricant seulement : la référence et les avertissements restent ceux de chaque produit.
      if (s) for (const x of listProducts(p.id)) if (x.id !== b.id && !x.data.securite?.fabricant) updateProduct(p.id, x.id, { securite: { ...s, reference: x.data.securite?.reference ?? "", avertissements: x.data.securite?.avertissements ?? "" } });
    }
    if (b.stock) setVariantStock(p.id, b.stock.variant, b.stock.value);
    if (b.move) moveProduct(p.id, b.id, b.move);
    if (b.archive) archiveProduct(p.id, b.id);
    // Sorti des archives : en brouillon, le client le remet en vente quand il veut.
    if (b.archive === false && current.status === "archived") updateProduct(p.id, b.id, { status: "draft" });
    return ok(view(p.id));
  });
});
