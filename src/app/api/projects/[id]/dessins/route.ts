/**
 * Les dessins du site d'un client, page par page (dessin/etat.ts), pour l'onglet Boutique : où il en est, ce qu'il a sous les yeux, ce
 * qu'il a demandé de changer. Lecture seule, sans IA. null : rien n'est encore dessiné.
 */
import { ownedProject, requireUser } from "@/lib/auth";
import { handle } from "@/lib/http";
import type { Ctx } from "@/lib/route-helpers";
import { ajoutEnAttente, dessinsMontres, nomDeLAjout, siteDessine, tempsSuivant } from "@/lib/syna-agent/dessin/etat";

export const runtime = "nodejs";

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  ownedProject(user, id);
  const s = siteDessine(id);
  if (!s) return Response.json(null);
  // Son site est construit et une page ou une partie de plus l'attend : c'est elle qu'il regarde.
  const ajout = ajoutEnAttente(s);
  return Response.json({ temps: tempsSuivant(s), at: Math.max(s.accueil.at, s.pages?.at ?? 0, ajout?.at ?? 0, ...s.retouches.map((x) => x.at)), ajout: ajout ? { genre: ajout.genre, cle: ajout.page.cle, nom: ajout.genre === "page" ? ajout.page.nom : ajout.page.sections[0]?.nom ?? nomDeLAjout(ajout), page: ajout.page.nom } : null, images: dessinsMontres(s, ajout ? "ajout" : undefined).map((x) => ({ href: x.href, label: x.label, appareil: x.appareil, page: x.nom, defauts: x.defauts })), changements: s.retouches.slice(-5).map((x) => x.mots) });
});
