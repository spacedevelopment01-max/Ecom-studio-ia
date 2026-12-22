import { NextResponse } from "next/server";
import { handle, safeInternalPath } from "@/lib/http";
import { HttpError, ownedProject, requireUser } from "@/lib/auth";
import { authorizeUrl, createState, providerConfig, PROVIDER_INFO, type ProviderKey } from "@/lib/social/oauth";
import { L } from "@/lib/i18n-server";

export const GET = handle(async (req: Request, ctx: { params: Promise<{ provider: string }> }) => {
  const user = await requireUser();
  const { provider } = await ctx.params;
  if (!(provider in PROVIDER_INFO)) throw new HttpError(404, L("Le Studio ne connaît pas ce service.", "The Studio doesn't know this service."));
  const p = provider as ProviderKey;
  if (!providerConfig(p).configured) throw new HttpError(409, L(`La connexion à ${PROVIDER_INFO[p].label} n'est pas encore ouverte dans le Studio.`, `The connection to ${PROVIDER_INFO[p].label} isn't open in the Studio yet.`));
  const u = new URL(req.url).searchParams;
  const projectId = u.get("project");
  if (projectId) ownedProject(user, projectId);
  let extra: string | undefined;
  if (p === "shopify") {
    const shop = (u.get("shop") ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    const full = shop.endsWith(".myshopify.com") ? shop : `${shop}.myshopify.com`;
    if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(full)) throw new HttpError(400, L("L'adresse de la boutique n'est pas correcte (exemple : ma-boutique.myshopify.com).", "The shop address isn't correct (example: my-shop.myshopify.com)."));
    extra = full;
  }
  const s = createState(user.id, p, projectId, safeInternalPath(u.get("redirect"), projectId ? `/studio/${projectId}/connexions` : "/studio"), extra);
  return NextResponse.redirect(authorizeUrl(p, s, extra));
});
