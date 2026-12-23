/** Un imprimé qui sort : le fichier de l'imprimeur, l'image à envoyer, la vignette d'une mise en page, ou le code seul. Une adresse simple, qu'un téléphone sait télécharger. */
import { handle } from "@/lib/http";
import { HttpError } from "@/lib/auth";
import { L } from "@/lib/i18n-server";
import { apercu, codeSeul, composer, demandeSchema, fichierPourImprimer, imageAEnvoyer, type Fichier } from "@/lib/imprimes";
import { requirePlan } from "@/lib/plan-gates";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";

export const runtime = "nodejs";

const rendre = (f: Fichier, joindre = true) => new Response(new Uint8Array(f.data), { headers: { "Content-Type": f.mime, "Content-Length": String(f.data.length), "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox", ...(joindre ? { "Content-Disposition": `attachment; filename="${f.nom}"` } : {}) } });
export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx), q = new URL(req.url).searchParams, format = q.get("format");
  // Le code se regarde dans l'écran, et se télécharge.
  if (format === "code") return rendre(await codeSeul(p.id, "svg"), false);
  requirePlan(user, p.id);
  if (format === "code-svg" || format === "code-image") return rendre(await codeSeul(p.id, format === "code-svg" ? "svg" : "image"));
  const illisible = () => new HttpError(400, L("Ce lien est incomplet. Rouvrez vos imprimés, puis recommencez.", "This link is incomplete. Reopen your prints, then try again."));
  let lue: unknown;
  try { lue = JSON.parse(q.get("d") ?? ""); } catch { throw illisible(); }
  const d = demandeSchema.safeParse(lue);
  if (!d.success || !p.brand) throw illisible();
  const c = await composer(p.id, d.data, { oublier: q.get("moment") === "1" });
  if (format === "pdf") return rendre(await fichierPourImprimer(p.id, c));
  if (format === "image") return rendre(await imageAEnvoyer(p.id, c));
  const vues = await apercu(c, 60), v = vues[Number(q.get("face")) || 0] ?? vues[0];
  return rendre({ data: Buffer.from(v.svg), mime: "image/svg+xml", nom: "apercu.svg" }, false);
});
