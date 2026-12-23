/**
 * Les dessins du site d'un client, page par page (dessin/etat.ts), pour l'onglet Boutique : où il en est, ce qu'il a sous les yeux, ce
 * qu'il a demandé de changer. Lecture seule, sans IA. null : rien n'est encore dessiné.
 */
import { ownedProject, requireUser } from "@/lib/auth";
import { handle } from "@/lib/http";
import type { Ctx } from "@/lib/route-helpers";
import { dessinsMontres, siteDessine, tempsSuivant } from "@/lib/syna-agent/dessin/etat";

export const runtime = "nodejs";

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  ownedProject(user, id);
  const s = siteDessine(id);
  if (!s) return Response.json(null);
  return Response.json({ temps: tempsSuivant(s), at: Math.max(s.accueil.at, s.pages?.at ?? 0, ...s.retouches.map((x) => x.at)), images: dessinsMontres(s).map((x) => ({ href: x.href, label: x.label, appareil: x.appareil, page: x.nom, defauts: x.defauts })), changements: s.retouches.slice(-5).map((x) => x.mots) });
});
