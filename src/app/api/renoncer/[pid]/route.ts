import { langueDesClients } from "@/lib/projects";
import { clientIp, rateTake } from "@/lib/rate-limit";
import { confirmerRetractation } from "@/lib/sites/retractation";

export const runtime = "nodejs";

/** « Confirmer la rétractation » : enregistre la déclaration, envoie l'accusé daté, puis montre la confirmation. */
export async function POST(req: Request, ctx: { params: Promise<{ pid: string }> }) {
  const { pid } = await ctx.params, t = (fr: string, en: string) => (langueDesClients(pid) === "en" ? en : fr);
  const back = (q: string) => new Response(null, { status: 303, headers: { location: `/renoncer/${encodeURIComponent(pid)}?${q}` } });
  const form = await req.formData().catch(() => null);
  if (!form) return back(`erreur=${encodeURIComponent(t("Formulaire illisible.", "This form couldn't be read."))}`);
  if (String(form.get("site_web") ?? "")) return back("recu=0");
  const lu = (k: string) => String(form.get(k) ?? "").slice(0, 201), d = { nom: lu("nom"), commande: lu("commande"), email: lu("email") };
  // Un refus rend ce que l'acheteur a écrit : sans cela, tout était à retaper.
  const refus = (erreur: string) => back(String(new URLSearchParams({ erreur, ...d })));
  if (!rateTake([{ key: `renoncer:${clientIp(req)}`, max: 10, windowMs: 3600_000 }, { key: `renoncer:p:${pid}`, max: 200, windowMs: 3600_000 }])) return refus(t("Trop d'envois : réessayez dans une heure.", "Too many requests: try again in an hour."));
  const r = await confirmerRetractation(pid, d);
  return r.ok ? back(`recu=${r.at}&accuse=${r.accuse ? 1 : 0}`) : refus(r.erreur);
}
