import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { ownedProject, requireUser } from "@/lib/auth";
import { L } from "@/lib/i18n-server";
import { relierAppShopify } from "@/lib/integrations/shopify-app";

/** Relie la boutique Shopify du client par SON application (Client ID et Client secret) ; dit les droits qui manquent. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const b = await body(req, z.object({ shop: z.string().min(3).max(120), clientId: z.string().min(4).max(200), clientSecret: z.string().min(4).max(400), projectId: z.string().max(80).optional() }));
  if (b.projectId) ownedProject(user, b.projectId);
  const r = await relierAppShopify(user.id, b.projectId ?? null, b);
  return ok({
    connectionId: r.connectionId, manque: r.manque,
    message: r.manque.length
      ? L(`Votre boutique est reliée, mais il manque ${r.manque.length > 1 ? "des droits" : "un droit"} : ${r.manque.map((m) => `« ${m.droit} » (pour ${m.pourquoi})`).join(", ")}. Cochez-${r.manque.length > 1 ? "les" : "le"} dans Access, puis Release, et reliez de nouveau.`, `Store linked, but permissions are missing: ${r.manque.map((m) => m.droit).join(", ")}. Tick them in Access, press Release, then link again.`)
      : L("Votre boutique est reliée : le Studio peut y installer votre thème, vos produits, vos pages et vos menus.", "Your store is linked."),
  });
});
