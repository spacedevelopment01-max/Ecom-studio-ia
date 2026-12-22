import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { PROVIDER_IDS } from "@/lib/ai/config";
import { checkProviderAccess } from "@/lib/ai/provider-access";

const input = z.object({ provider: z.enum(PROVIDER_IDS) }).strict();

/** Utilise uniquement la clé déjà enregistrée, sans accepter d'adresse ou de clé du navigateur. */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const { provider } = await body(req, input);
  return ok(await checkProviderAccess(provider));
});
