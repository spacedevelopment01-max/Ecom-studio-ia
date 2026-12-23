import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { accepter, annulerLInvitation, defaire, inviter } from "@/lib/ciel/ponts";

export const runtime = "nodejs";

const projectId = z.string().min(1).max(64);
const Geste = z.discriminatedUnion("geste", [
  z.object({ geste: z.literal("inviter"), projectId }).strict(),
  z.object({ geste: z.literal("annuler"), projectId }).strict(),
  z.object({ geste: z.literal("accepter"), projectId, code: z.string().min(1).max(40) }).strict(),
  z.object({ geste: z.literal("defaire"), projectId, pont: z.string().min(1).max(64) }).strict(),
]);

/** Les ponts de lumière entre partenaires : inviter, annuler son invitation, accepter celle d'un autre, défaire. Toujours depuis SON projet. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(), g = await body(req, Geste);
  if (g.geste === "inviter") return ok({ invitation: inviter(user.id, g.projectId) });
  if (g.geste === "accepter") return ok(accepter(user.id, g.projectId, g.code));
  if (g.geste === "annuler") annulerLInvitation(user.id, g.projectId); else defaire(user.id, g.projectId, g.pont);
  return ok({ fait: true });
});
