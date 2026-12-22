import { studioCodespaceUrl } from "@/lib/codespace";
import { validCodespaceRequest } from "@/lib/codespace-request";
import { fail, handle, ok } from "@/lib/http";

// Même trajet que le formulaire, sans identifiant, écriture ni tentative de connexion.
export const POST = handle(async (req: Request) => {
  const origin = studioCodespaceUrl();
  if (!origin) return fail(404, "Not found");
  if (!validCodespaceRequest(req, origin)) return fail(403, "Formulaire à recharger.", "request_origin");
  return ok();
});
