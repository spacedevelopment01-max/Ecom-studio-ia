import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { checkBytePlusAccess } from "@/lib/ai/byteplus-access";
import { activeProviderKey } from "@/lib/ai/config";
import { agentsReadable } from "@/lib/ai/openai-agents";
import { usesOpenAIAgents } from "@/lib/syna-agent/models";
import { pingAnthropic } from "@/lib/ai/llm";
import { pingProvider } from "@/lib/ai/media-providers";
import { pingStock } from "@/lib/stock/photos";
import { L } from "@/lib/i18n-server";

/** Vérifie réellement une clé (appel minimal au fournisseur). */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const b = await body(req, z.object({ provider: z.enum(["anthropic", "openai", "google", "fal", "alibaba", "pexels", "pixabay", "byteplus"]) }));
  if (b.provider === "byteplus") return ok(await checkBytePlusAccess());
  try {
    const msg = b.provider === "anthropic" ? await pingAnthropic("claude-haiku-4-5").then((r) => L(`Clé acceptée par Anthropic (${r.model}, sans génération facturée)`, `Key accepted by Anthropic (${r.model}, no billed generation)`)) : b.provider === "pexels" || b.provider === "pixabay" ? await pingStock(b.provider) : await pingProvider(b.provider);
    if (b.provider === "openai" && usesOpenAIAgents()) {
      const key = activeProviderKey("openai");
      if (!key || !(await agentsReadable(key))) return ok({ ok: false, message: L(
        "Astra figure dans le catalogue. La lecture des agents est refusée. Vérifie le droit api.agents.read.",
        "Astra is listed. Agent access was denied. Check api.agents.read permission.") });
      return ok({ ok: true, message: L(
        "Astra est disponible et la lecture des agents est autorisée. Aucune génération lancée. La première réponse de SINA vérifiera les droits d’écriture.",
        "Astra is listed and agent read access is enabled. No generation started. SINA’s first reply will check write access.") });
    }
    return ok({ ok: true, message: msg });
  } catch (e) {
    return ok({ ok: false, message: (e as Error).message });
  }
});
