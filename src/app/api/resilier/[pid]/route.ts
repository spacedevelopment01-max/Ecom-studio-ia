import { langueDesClients } from "@/lib/projects";
import { clientIp, rateTake } from "@/lib/rate-limit";
import { resilier } from "@/lib/sites/resiliation";

export const runtime = "nodejs";

/** « Notification de la résiliation » : enregistre la demande, envoie la confirmation datée, puis la montre. */
export async function POST(req: Request, ctx: { params: Promise<{ pid: string }> }) {
  const { pid } = await ctx.params, t = (fr: string, en: string) => (langueDesClients(pid) === "en" ? en : fr);
  const back = (q: string) => new Response(null, { status: 303, headers: { location: `/resilier/${encodeURIComponent(pid)}?${q}` } });
  const form = await req.formData().catch(() => null), lu = (k: string) => String(form?.get(k) ?? "").slice(0, 201);
  if (!form) return back(`erreur=${encodeURIComponent(t("Formulaire illisible.", "This form couldn't be read."))}`);
  if (lu("site_web")) return back("recu=0");
  const d = { nom: lu("nom"), contrat: lu("contrat"), email: lu("email"), date: lu("date") };
  // Un refus rend ce que l'abonné a écrit : sans cela, tout était à retaper.
  const refus = (erreur: string) => back(String(new URLSearchParams({ erreur, ...d })));
  if (!rateTake([{ key: `resilier:${clientIp(req)}`, max: 10, windowMs: 3600_000 }, { key: `resilier:p:${pid}`, max: 200, windowMs: 3600_000 }])) return refus(t("Trop d'envois : réessayez dans une heure.", "Too many requests: try again in an hour."));
  const r = await resilier(pid, d);
  return r.ok ? back(`recu=${r.at}&confirme=${r.confirme ? 1 : 0}`) : refus(r.erreur);
}
