import { clientIp, rateTake } from "@/lib/rate-limit";
import { resilier } from "@/lib/sites/resiliation";

export const runtime = "nodejs";

/** « Notification de la résiliation » : enregistre la demande, envoie la confirmation datée, puis la montre. */
export async function POST(req: Request, ctx: { params: Promise<{ pid: string }> }) {
  const { pid } = await ctx.params;
  const back = (q: string) => new Response(null, { status: 303, headers: { location: `/resilier/${encodeURIComponent(pid)}?${q}` } });
  const form = await req.formData().catch(() => null), lu = (k: string) => String(form?.get(k) ?? "");
  if (!form) return back(`erreur=${encodeURIComponent("Formulaire illisible.")}`);
  if (lu("site_web")) return back("recu=0");
  if (!rateTake([{ key: `resilier:${clientIp(req)}`, max: 10, windowMs: 3600_000 }, { key: `resilier:p:${pid}`, max: 200, windowMs: 3600_000 }])) return back(`erreur=${encodeURIComponent("Trop d'envois : réessayez dans une heure.")}`);
  const r = await resilier(pid, { nom: lu("nom"), contrat: lu("contrat"), email: lu("email"), date: lu("date") });
  return r.ok ? back(`recu=${r.at}&confirme=${r.confirme ? 1 : 0}`) : back(`erreur=${encodeURIComponent(r.erreur)}`);
}
